begin;

create extension if not exists pgcrypto with schema extensions;
create schema memory_private;
revoke all on schema memory_private from public, anon, authenticated;
grant usage on schema memory_private to authenticated;

-- One season per installation. Without a schedule every access window is closed.
create table public.memory_schedule (
  singleton boolean primary key default true check (singleton),
  questions jsonb not null default '{
    "placeTypes": ["school","work","cafe","restaurant","park","gathering","online","other"]
  }' check (questions ? 'placeTypes' and jsonb_typeof(questions->'placeTypes') = 'array'
            and jsonb_array_length(questions->'placeTypes') > 0),
  closes_at timestamptz not null,
  opens_at timestamptz not null check (opens_at >= closes_at),
  matched_at timestamptz,
  expires_at timestamptz not null check (expires_at > opens_at)
);
alter table public.memory_schedule enable row level security;
revoke all on public.memory_schedule from public, anon, authenticated;
grant select on public.memory_schedule to anon, authenticated;
create policy schedule_read on public.memory_schedule for select to anon, authenticated using (true);

create function public.memory_config() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
      'state', case
        when now() < closes_at then 'collecting'
        when now() >= expires_at then 'expired'
        when now() < opens_at or matched_at is null then 'sealed'
        else 'open' end,
      'questions', questions || '{"type":"A","occupationTypes":["student","job"],"ageRelations":["older","same","younger"]}'::jsonb,
      'closes_at', closes_at, 'opens_at', opens_at,
      'expires_at', expires_at, 'server_time', now()
    ) from public.memory_schedule
  ), '{"state":"disabled"}'::jsonb);
$$;
revoke all on function public.memory_config() from public, anon, authenticated;
grant execute on function public.memory_config() to anon, authenticated;

create table public.memory_letters (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  answers jsonb not null,
  adult boolean not null check (adult),
  processing boolean not null check (processing),
  reconnect boolean not null check (reconnect),
  sealed_at timestamptz not null default clock_timestamp()
);
alter table public.memory_letters enable row level security;
revoke all on public.memory_letters from public, anon, authenticated;
grant select, delete on public.memory_letters to authenticated;

create policy read_own on public.memory_letters for select to authenticated using (
  owner_id = (select auth.uid()) and exists (
    select from public.memory_schedule where clock_timestamp() < expires_at
  )
);
create policy withdraw on public.memory_letters for delete to authenticated
  using (owner_id = (select auth.uid()));

create table memory_private.match_key (
  singleton boolean primary key default true check (singleton),
  secret bytea not null default extensions.gen_random_bytes(32)
);
insert into memory_private.match_key default values;

create table memory_private.a_facts (
  owner_id uuid primary key references public.memory_letters on delete cascade,
  self_token bytea not null,
  partner_token bytea not null,
  place_token bytea not null,
  started_at date not null,
  duration_months integer not null,
  partner_birthday text not null
);
alter table memory_private.match_key enable row level security;
alter table memory_private.a_facts enable row level security;
revoke all on memory_private.match_key, memory_private.a_facts from public, anon, authenticated;

create function memory_private.require_fields(obj jsonb, fields text[]) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(obj) is distinct from 'object' then
    raise exception 'Expected object' using errcode = '22023';
  end if;
  if not (obj ?& fields) or (obj - fields) <> '{}'::jsonb then
    raise exception 'Missing or unknown field' using errcode = '22023';
  end if;
end;
$$;

create function memory_private.clean(value jsonb, limit_chars integer) returns text
language plpgsql immutable set search_path = '' as $$
declare
  cleaned text := btrim(regexp_replace(normalize(value #>> '{}', NFKC), '[[:space:]]+', ' ', 'g'));
begin
  if jsonb_typeof(value) is distinct from 'string' or length(cleaned) not between 1 and limit_chars
     or cleaned ~ '[[:cntrl:]]' then
    raise exception 'Invalid text field' using errcode = '22023';
  end if;
  return cleaned;
end;
$$;

create function memory_private.mask_name(name text) returns text
language sql immutable set search_path = '' as $$
  select case when length(name) = 1 then '*' else left(name, 1) || '**' end;
$$;

create function memory_private.token(parts text[], secret bytea) returns bytea
language sql immutable set search_path = '' as $$
  select extensions.hmac(convert_to(to_jsonb(parts)::text, 'UTF8'), secret, 'sha256');
$$;

revoke all on all functions in schema memory_private from public, anon, authenticated;

create function memory_private.seal_a(answers jsonb, adult boolean, processing boolean, reconnect boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  choices jsonb;
  mine jsonb := answers->'self';
  other jsonb := answers->'partner';
  place jsonb := answers->'meetingPlace';
  relation jsonb := answers->'relationship';
  person jsonb;
  my_name text;
  other_name text;
  age text := other->>'ageRelation';
  inverse_age text;
  birthday text := other->>'birthday';
  started date;
  months integer;
  secret bytea;
begin
  if me is null then raise insufficient_privilege; end if;
  select questions into choices from public.memory_schedule
    where clock_timestamp() < closes_at and matched_at is null for share;
  if not found then raise exception 'Registration closed' using errcode = '42501'; end if;
  if octet_length(answers::text) > 8192 then
    raise exception 'Answers too long' using errcode = '22023';
  end if;
  if (adult and processing and reconnect) is not true then
    raise exception 'All confirmations required' using errcode = '22023';
  end if;

  perform memory_private.require_fields(answers, array['type','self','partner','meetingPlace','relationship']);
  perform memory_private.require_fields(mine, array['name','occupation']);
  perform memory_private.require_fields(other, array['name','occupation','ageRelation','birthday']);
  perform memory_private.require_fields(place, array['type','detail']);
  perform memory_private.require_fields(relation, array['startedAt','durationYears','durationMonths']);
  if answers->>'type' is distinct from 'A' or jsonb_typeof(place->'type') <> 'string'
     or ((choices->'placeTypes') ? (place->>'type')) is not true then
    raise exception 'Invalid relationship or meeting place' using errcode = '22023';
  end if;
  foreach person in array array[mine, other] loop
    perform memory_private.require_fields(person->'occupation', array['type','name']);
    if (person#>>'{occupation,type}' in ('student','job')) is not true then
      raise exception 'Invalid occupation type' using errcode = '22023';
    end if;
  end loop;
  my_name := memory_private.clean(mine->'name', 80);
  other_name := memory_private.clean(other->'name', 80);
  inverse_age := case age when 'older' then 'younger' when 'younger' then 'older' when 'same' then 'same' end;
  if inverse_age is null then raise exception 'Invalid relative age' using errcode = '22023'; end if;

  if (relation->>'startedAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and
      birthday ~ '^[0-9]{2}-[0-9]{2}$') is not true then
    raise exception 'Invalid date format' using errcode = '22023';
  end if;
  begin
    started := (relation->>'startedAt')::date;
    perform ('2000-' || birthday)::date;
  exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'Invalid calendar date' using errcode = '22023';
  end;
  if started > (now() at time zone 'UTC')::date
     or jsonb_typeof(relation->'durationYears') <> 'number'
     or jsonb_typeof(relation->'durationMonths') <> 'number'
     or relation->>'durationYears' !~ '^[0-9]{1,4}$'
     or relation->>'durationMonths' !~ '^([0-9]|1[01])$' then
    raise exception 'Invalid start or duration' using errcode = '22023';
  end if;
  months := 12 * (relation->>'durationYears')::integer + (relation->>'durationMonths')::integer;

  select k.secret into strict secret from memory_private.match_key k;
  insert into public.memory_letters(owner_id, answers, adult, processing, reconnect)
    values (me, jsonb_build_object('type','A',
      'self', jsonb_build_object('name', memory_private.mask_name(my_name)),
      'partner', jsonb_build_object('name', memory_private.mask_name(other_name))
    ), adult, processing, reconnect);

  -- Encode each person's age relative to the other so reciprocal answers reverse the two tokens.
  insert into memory_private.a_facts(owner_id, self_token, partner_token, place_token,
                                    started_at, duration_months, partner_birthday)
  values (me,
    memory_private.token(array['person', lower(my_name), mine#>>'{occupation,type}',
      lower(memory_private.clean(mine#>'{occupation,name}', 120)), inverse_age], secret),
    memory_private.token(array['person', lower(other_name), other#>>'{occupation,type}',
      lower(memory_private.clean(other#>'{occupation,name}', 120)), age], secret),
    memory_private.token(array['place', place->>'type', lower(memory_private.clean(place->'detail', 160))], secret),
    started, months, birthday);
end;
$$;
revoke all on function memory_private.seal_a(jsonb, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function memory_private.seal_a(jsonb, boolean, boolean, boolean) to authenticated;

create function public.seal_memory(answers jsonb, adult boolean, processing boolean, reconnect boolean)
returns void language sql security invoker set search_path = '' as $$
  select memory_private.seal_a(answers, adult, processing, reconnect);
$$;
revoke all on function public.seal_memory(jsonb, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.seal_memory(jsonb, boolean, boolean, boolean) to authenticated;

create table memory_private.rooms (
  id uuid primary key default gen_random_uuid(),
  first_id uuid not null references public.memory_letters on delete cascade,
  second_id uuid not null references public.memory_letters on delete cascade,
  check (first_id <> second_id),
  first_yes boolean not null default false,
  second_yes boolean not null default false,
  closed boolean not null default false,
  messages jsonb not null default '[]'
);
create unique index first_member on memory_private.rooms(first_id);
create unique index second_member on memory_private.rooms(second_id);
alter table memory_private.rooms enable row level security;
revoke all on memory_private.rooms from public, anon, authenticated;

create table memory_private.reports (
  room_id uuid primary key references memory_private.rooms on delete cascade,
  by_first boolean not null,
  reason text not null check (reason in ('wrong_match', 'unwanted', 'other')),
  created_at timestamptz not null default clock_timestamp()
);
alter table memory_private.reports enable row level security;
revoke all on memory_private.reports from public, anon, authenticated;

-- Serialize the cutoff with in-flight submissions and withdrawals. Never re-pair a closed room.
create function memory_private.assign_pairs() returns integer
language plpgsql set search_path = '' as $$
declare
  created integer;
begin
  update public.memory_schedule set matched_at = clock_timestamp()
    where closes_at <= clock_timestamp() and clock_timestamp() < expires_at
      and matched_at is null;
  if not found then return 0; end if;

  lock table public.memory_letters in share row exclusive mode;
  insert into memory_private.rooms(first_id, second_id)
    select members[1], members[2] from (
      select array_agg(owner_id order by owner_id) as members
      from memory_private.a_facts
      group by place_token, started_at, duration_months,
               least(self_token, partner_token), greatest(self_token, partner_token)
      having count(*) = 2 and count(distinct self_token) = 2
    ) as candidates;
  get diagnostics created = row_count;
  return created;
end;
$$;
revoke all on function memory_private.assign_pairs() from public, anon, authenticated;

create function memory_private.exchange(action text, expected uuid, preset text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  room memory_private.rooms;
  is_first boolean;
  unavailable constant jsonb := '{"state":"unavailable"}';
begin
  select * into room from memory_private.rooms
    where me in (first_id, second_id) for update;
  if not found or room.closed or not exists (
    select from public.memory_schedule where matched_at is not null and opens_at <= clock_timestamp() and clock_timestamp() < expires_at
  ) then
    return unavailable;
  end if;

  is_first := me = room.first_id;
  if action <> 'read' and expected is distinct from room.id then
    return unavailable;
  end if;
  case action
    when 'read' then null;
    when 'reject', 'block', 'report' then
      if action = 'report' then
        if preset is null or preset not in ('wrong_match', 'unwanted', 'other') then
          raise exception 'Invalid report reason';
        end if;
        insert into memory_private.reports(room_id, by_first, reason)
          values (room.id, is_first, preset);
      end if;
      update memory_private.rooms set closed = true, messages = '[]' where id = room.id;
      return unavailable;
    when 'accept' then
      update memory_private.rooms set
        first_yes = first_yes or is_first,
        second_yes = second_yes or not is_first
      where id = room.id returning * into room;
    when 'send' then
      if not (room.first_yes and room.second_yes)
         or preset is null or preset not in ('hello', 'thanks', 'winter')
         or jsonb_array_length(room.messages) >= 100 then
        raise exception 'Message unavailable';
      end if;
      update memory_private.rooms set
        messages = messages || jsonb_build_object('first', is_first, 'code', preset)
      where id = room.id returning * into room;
    else raise exception 'Unknown action';
  end case;

  if room.first_yes and room.second_yes then
    return jsonb_build_object('room', room.id, 'state', 'connected', 'messages', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'mine', (msg->>'first')::boolean = is_first, 'code', msg->>'code'
      ) order by n), '[]'::jsonb)
      from jsonb_array_elements(room.messages) with ordinality as m(msg, n)
    ));
  end if;
  return jsonb_build_object('room', room.id, 'state',
    case when (is_first and room.first_yes) or (not is_first and room.second_yes)
      then 'waiting' else 'candidate' end);
end;
$$;
revoke all on function memory_private.exchange(text, uuid, text) from public, anon, authenticated;
grant execute on function memory_private.exchange(text, uuid, text) to authenticated;

create function public.memory_room(action text default 'read', expected uuid default null, preset text default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select memory_private.exchange(action, expected, preset);
$$;
revoke all on function public.memory_room(text, uuid, text) from public, anon, authenticated;
grant execute on function public.memory_room(text, uuid, text) to authenticated;

create function memory_private.purge_expired() returns void
language sql set search_path = '' as $$
  delete from public.memory_letters
    where exists (select from public.memory_schedule where expires_at <= clock_timestamp());
$$;
revoke all on function memory_private.purge_expired() from public, anon, authenticated;

commit;

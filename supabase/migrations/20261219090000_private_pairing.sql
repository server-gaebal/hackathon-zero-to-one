begin;

-- Refuse to discard an existing season or backdate a consent version.
lock table public.memory_letters, memory_private.a_facts in access exclusive mode;
do $$
begin
  if exists (select from public.memory_letters) or exists (select from memory_private.a_facts) then
    raise exception 'Migrate before accepting any letters';
  end if;
end;
$$;

alter table memory_private.a_facts
  drop column started_at,
  drop column duration_months,
  drop column partner_birthday;
alter table public.memory_letters add column consent_version text not null;
alter table memory_private.reports add column status text not null default 'pending'
  check (status in ('pending', 'reviewed', 'dismissed'));

-- Counters outlive a letter withdrawal for one minute. Deleting the account clears them.
create table memory_private.action_limits (
  owner_id uuid references auth.users(id) on delete cascade,
  action text check (action in ('seal', 'send')),
  started_at timestamptz not null,
  used integer not null,
  primary key(owner_id, action)
);
alter table memory_private.action_limits enable row level security;
revoke all on memory_private.action_limits from public, anon, authenticated;

create function memory_private.count_action(actor uuid, operation text, max_per_minute integer)
returns void language plpgsql set search_path = '' as $$
declare
  cutoff timestamptz := clock_timestamp() - interval '1 minute';
begin
  insert into memory_private.action_limits as counters(owner_id, action, started_at, used)
    values (actor, operation, clock_timestamp(), 1)
  on conflict (owner_id, action) do update set
    started_at = case when counters.started_at <= cutoff then excluded.started_at else counters.started_at end,
    used = case when counters.started_at <= cutoff then 1 else counters.used + 1 end
  where counters.started_at <= cutoff or counters.used < max_per_minute;
  if not found then raise exception 'Rate limit exceeded'; end if;
end;
$$;
revoke all on function memory_private.count_action(uuid, text, integer) from public, anon, authenticated;

create or replace function memory_private.seal_a(answers jsonb, adult boolean, processing boolean, reconnect boolean)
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
  started date;
  months integer;
  secret bytea;
begin
  if me is null or auth.jwt() #>> '{app_metadata,provider}' is distinct from 'google' then
    raise insufficient_privilege using message = 'Google account required';
  end if;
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
  perform memory_private.require_fields(other, array['name','occupation','ageRelation']);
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

  if (relation->>'startedAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') is not true then
    raise exception 'Invalid date format' using errcode = '22023';
  end if;
  begin
    started := (relation->>'startedAt')::date;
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

  perform memory_private.count_action(me, 'seal', 3);
  select k.secret into strict secret from memory_private.match_key k;
  insert into public.memory_letters(owner_id, answers, adult, processing, reconnect, consent_version)
    values (me, jsonb_build_object('type','A',
      'self', jsonb_build_object('name', memory_private.mask_name(my_name)),
      'partner', jsonb_build_object('name', memory_private.mask_name(other_name)),
      'meetingPlace', jsonb_build_object('type', place->>'type')
    ), adult, processing, reconnect, '2026-12-19');

  -- Encode each person's age relative to the other so reciprocal answers reverse the two tokens.
  insert into memory_private.a_facts(owner_id, self_token, partner_token, place_token)
  values (me,
    memory_private.token(array['person', lower(my_name), mine#>>'{occupation,type}',
      lower(memory_private.clean(mine#>'{occupation,name}', 120)), inverse_age], secret),
    memory_private.token(array['person', lower(other_name), other#>>'{occupation,type}',
      lower(memory_private.clean(other#>'{occupation,name}', 120)), age], secret),
    memory_private.token(array['place', place->>'type', lower(memory_private.clean(place->'detail', 160)),
      to_char(started, 'YYYY-MM-DD'), months::text], secret));
end;
$$;

create or replace function memory_private.assign_pairs() returns integer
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
      group by place_token,
               least(self_token, partner_token), greatest(self_token, partner_token)
      having count(*) = 2 and count(distinct self_token) = 2
    ) as candidates;
  get diagnostics created = row_count;
  return created;
end;
$$;

create or replace function memory_private.exchange(action text, expected uuid, preset text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  room memory_private.rooms;
  is_first boolean;
  unavailable constant jsonb := '{"state":"unavailable"}';
begin
  if me is null or auth.jwt() #>> '{app_metadata,provider}' is distinct from 'google' then
    raise insufficient_privilege using message = 'Google account required';
  end if;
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
      if action = 'report' then return unavailable || '{"reported":true}'::jsonb; end if;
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
      perform memory_private.count_action(me, 'send', 10);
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

create or replace function memory_private.purge_expired() returns void
language sql set search_path = '' as $$
  delete from memory_private.action_limits where started_at <= now() - interval '1 minute';
  delete from public.memory_letters
    where exists (select from public.memory_schedule where expires_at <= clock_timestamp());
$$;

commit;

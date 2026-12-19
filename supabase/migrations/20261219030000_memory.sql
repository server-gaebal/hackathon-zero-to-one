begin;

create schema memory_private;
revoke all on schema memory_private from public, anon, authenticated;
grant usage on schema memory_private to authenticated;

-- One season per installation. Without a schedule every access window is closed.
create table public.memory_schedule (
  singleton boolean primary key default true check (singleton),
  questions jsonb not null default '{
    "year": ["early","middle","recent"],
    "season": ["spring","summer","fall","winter"],
    "place": ["cafe","park","shop"],
    "scene": ["rain","train","photo"]
  }' check (jsonb_typeof(questions) = 'object' and questions <> '{}'::jsonb),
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
      'questions', questions, 'closes_at', closes_at, 'opens_at', opens_at,
      'expires_at', expires_at, 'server_time', now()
    ) from public.memory_schedule
  ), '{"state":"disabled"}'::jsonb);
$$;
revoke all on function public.memory_config() from public, anon, authenticated;
grant execute on function public.memory_config() to anon, authenticated;

create function memory_private.valid_choices(answers jsonb, questions jsonb) returns boolean
language sql immutable strict set search_path = '' as $$
  select jsonb_typeof(answers) = 'object'
    and (answers - array(select jsonb_object_keys(questions))) = '{}'::jsonb
    and not exists (
      select from jsonb_each(questions) q
      where jsonb_typeof(q.value) is distinct from 'array'
        or jsonb_typeof(answers -> q.key) is distinct from 'string'
        or not (q.value ? (answers ->> q.key))
    );
$$;
revoke all on function memory_private.valid_choices(jsonb, jsonb) from public, anon, authenticated;
grant execute on function memory_private.valid_choices(jsonb, jsonb) to authenticated;

create table public.memory_letters (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 2048),
  adult boolean not null check (adult),
  processing boolean not null check (processing),
  reconnect boolean not null check (reconnect),
  sealed_at timestamptz not null default clock_timestamp()
);
alter table public.memory_letters enable row level security;
revoke all on public.memory_letters from public, anon, authenticated;
grant select, delete on public.memory_letters to authenticated;
grant insert (answers, adult, processing, reconnect)
  on public.memory_letters to authenticated;

create policy seal on public.memory_letters for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists (
    select from public.memory_schedule
    where clock_timestamp() < closes_at and matched_at is null
      and memory_private.valid_choices(answers, questions)
  )
);
create policy read_own on public.memory_letters for select to authenticated using (
  owner_id = (select auth.uid()) and exists (
    select from public.memory_schedule where clock_timestamp() < expires_at
  )
);
create policy withdraw on public.memory_letters for delete to authenticated
  using (owner_id = (select auth.uid()));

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
  lock table public.memory_letters in share row exclusive mode;
  update public.memory_schedule set matched_at = clock_timestamp()
    where closes_at <= clock_timestamp() and clock_timestamp() < expires_at
      and matched_at is null;
  if not found then return 0; end if;

  insert into memory_private.rooms(first_id, second_id)
    select members[1], members[2] from (
      select array_agg(owner_id order by owner_id) as members
      from public.memory_letters
      group by answers having count(*) = 2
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

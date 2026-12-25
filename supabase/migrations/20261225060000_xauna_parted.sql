-- Functions replaced here keep the permissions they were given in 20261223150000_xauna.sql.
begin;

-- Who ended a connection with whom. It outlives both marks, so registering again cannot
-- bring the same two together, and it goes with the season or with either account.
create table xauna_private.parted (
  owner_id uuid not null references auth.users(id) on delete cascade,
  other_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  primary key (owner_id, other_id)
);
create index parted_other on xauna_private.parted(other_id);
alter table xauna_private.parted enable row level security;
revoke all on xauna_private.parted from public, anon, authenticated, service_role;

-- Takes the other account's row, so call it before locking a bucket, mark or room: the
-- same order as deleting that account. A deleted account leaves nothing to keep apart.
create function xauna_private.part(mark xauna_private.marks) returns void
language sql set search_path = '' as $$
  with other as materialized (select u.id from auth.users u where u.id = mark.met_owner for key share)
  insert into xauna_private.parted(owner_id, other_id, expires_at)
    select mark.owner_id, other.id, mark.expires_at from other
    on conflict (owner_id, other_id) do update set expires_at = excluded.expires_at;
$$;
revoke all on function xauna_private.part(xauna_private.marks) from public, anon, authenticated, service_role;

-- The one mark that fits, or NULL when nobody or more than one does. Paired marks still
-- count as possible people: arrival order must not decide who it was. Someone I turned
-- down no longer counts for me, so a wrong person does not keep the right one away.
-- Someone who turned me down still counts while their mark is here: otherwise a third
-- person who knows the same answers could take that place. Blocking that account lifts it.
create or replace function xauna_private.only_fit(me xauna_private.marks, both_dates boolean) returns uuid
language sql stable set search_path = '' as $$
  select case when count(*) = 1 then (array_agg(x.id))[1] end from (
    select m.id from xauna_private.marks m
    where m.bucket = me.bucket and not m.paused and m.expires_at > clock_timestamp()
      and xauna_private.mirrors(me, m, both_dates) and not xauna_private.is_blocked(me.owner_id, m.owner_id)
      and not exists (select from xauna_private.parted p where p.owner_id = me.owner_id and p.other_id = m.owner_id)
    -- A second one settles the question, so there is no need to look further.
    limit 2) x;
$$;

-- Deleting a connected mark ends the connection too.
create or replace function public.xauna_mark(action text default 'read', expected uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := xauna_private.require_member(action = 'read');
  target xauna_private.marks;
begin
  if action = 'read' then return xauna_private.mark_view(me); end if;
  if action is null or action not in ('pause','resume','delete') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;

  select * into target from xauna_private.marks where owner_id = me;
  if not found then
    if action = 'delete' and expected is null then delete from xauna_private.ended where owner_id = me; end if;
    return xauna_private.mark_view(me);
  end if;
  if expected is distinct from target.id then
    raise exception 'Mark changed' using errcode = '40001';
  end if;
  -- Before any other lock: it takes the other account's row.
  if action = 'delete' and xauna_private.is_connected(target.id) then perform xauna_private.part(target); end if;
  perform xauna_private.lock_bucket(target.bucket);

  if action = 'delete' then
    delete from xauna_private.marks where id = target.id;
  elsif action = 'pause' then
    update xauna_private.marks set paused = true
      where id = target.id and not paired and expires_at > clock_timestamp();
  else
    -- Each resume compares again, so it could be used to probe like registering.
    perform xauna_private.count_action(me, 'resume', 20, interval '1 hour');
    update xauna_private.marks set paused = false
      where id = target.id and paused and not paired and expires_at > clock_timestamp();
    if found then perform xauna_private.try_match(target.id); end if;
  end if;
  return xauna_private.mark_view(me);
end;
$$;

-- As before, and turning someone down or leaving is remembered.
create or replace function public.xauna_room(action text default 'read', expected uuid default null, content text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := xauna_private.require_member(action in ('read','seen'));
  room xauna_private.rooms;
  mine xauna_private.marks;
  other xauna_private.marks;
  is_first boolean;
  my_seen bigint;
  unavailable constant jsonb := '{"state":"unavailable"}';
begin
  if action is null or action not in ('read','seen','accept','cancel','send','reject','leave','block','report') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  select * into mine from xauna_private.marks where owner_id = me;
  if not found then return unavailable; end if;
  if action in ('block','report') then
    -- The mark stands in for its room, which an ended chat no longer shows.
    if mine.met_owner is null or (expected in (mine.met_room, mine.id)) is not true then return unavailable; end if;
    if action = 'report' and (content in ('wrong_match','unwanted','other')) is not true then
      raise exception 'Invalid report reason' using errcode = '22023';
    end if;
    -- These rows refer to the other account too. Lock it before the room, for the
    -- same reason as in require_member. A deleted account leaves nothing to block.
    perform from auth.users where id = mine.met_owner for key share;
    if found then
      if action = 'report' then
        insert into xauna_private.reports(reporter_id, reported_id, reason)
          select me, mine.met_owner, content where not exists (
            select from xauna_private.reports r where r.reporter_id = me and r.reported_id = mine.met_owner);
      end if;
      insert into xauna_private.blocks(owner_id, blocked_id) values (me, mine.met_owner) on conflict do nothing;
    end if;
    update xauna_private.rooms set closed = true where id = mine.met_room;
    delete from xauna_private.messages where room_id = mine.met_room;
    return unavailable || '{"blocked":true}';
  end if;
  -- Before any other lock: it takes the other account's row.
  if action in ('reject','leave') and expected = mine.met_room then perform xauna_private.part(mine); end if;
  if action = 'accept' then
    -- Nobody may join the bucket while the pair is checked again below. Same order as
    -- in try_match: bucket, marks, room.
    perform xauna_private.lock_bucket(mine.bucket);
    perform from xauna_private.marks m
      where m.id in (select unnest(array[r.first_id, r.second_id]) from xauna_private.rooms r
        where mine.id in (r.first_id, r.second_id))
      order by m.id for update;
  end if;
  select * into room from xauna_private.rooms where mine.id in (first_id, second_id) for update;
  if not found or room.closed then return unavailable; end if;
  is_first := room.first_id = mine.id;
  select * into other from xauna_private.marks
    where id = case when is_first then room.second_id else room.first_id end;
  if not found or least(mine.expires_at, other.expires_at) <= clock_timestamp() then return unavailable; end if;
  if action <> 'read' and expected is distinct from room.id then return unavailable; end if;

  -- Someone else who fits may have registered since. Then nobody can tell who was meant,
  -- so both go back to comparing and rematch() looks again.
  if action = 'accept' and not (room.first_yes and room.second_yes)
     and (xauna_private.only_fit(mine, true) is distinct from other.id
       or xauna_private.only_fit(other, true) is distinct from mine.id) then
    delete from xauna_private.rooms where id = room.id;
    update xauna_private.marks set paired = false, met_owner = null, met_room = null
      where id in (mine.id, other.id);
    return unavailable;
  end if;

  if action = 'accept' then
    update xauna_private.rooms set first_yes = first_yes or is_first, second_yes = second_yes or not is_first
      where id = room.id returning * into room;
  elsif action = 'cancel' and not (room.first_yes and room.second_yes) then
    update xauna_private.rooms set first_yes = first_yes and not is_first, second_yes = second_yes and is_first
      where id = room.id returning * into room;
  elsif action = 'send' then
    if not (room.first_yes and room.second_yes) then
      raise exception 'Chat not open' using errcode = '42501';
    end if;
    if content is null or char_length(content) > 300 or content !~ '[^[:space:]]'
       or translate(content, chr(10), '') ~ '[[:cntrl:]]' then
      raise exception 'Invalid message' using errcode = '22023';
    end if;
    perform xauna_private.count_action(me, 'send', 20, interval '1 minute');
    insert into xauna_private.messages(room_id, from_first, body) values (room.id, is_first, btrim(content));
  elsif action in ('reject','leave') then
    update xauna_private.rooms set closed = true where id = room.id;
    delete from xauna_private.messages where room_id = room.id;
    return unavailable;
  end if;

  if not (room.first_yes and room.second_yes) then
    return jsonb_build_object('room', room.id, 'kind', mine.kind, 'state',
      case when (is_first and room.first_yes) or (not is_first and room.second_yes) then 'waiting' else 'candidate' end);
  end if;
  if action = 'seen' then
    select coalesce(max(id), 0) into my_seen from xauna_private.messages where room_id = room.id;
    update xauna_private.rooms set
      first_seen = case when is_first then my_seen else first_seen end,
      second_seen = case when is_first then second_seen else my_seen end
      where id = room.id returning * into room;
  end if;
  my_seen := case when is_first then room.first_seen else room.second_seen end;
  return jsonb_build_object('room', room.id, 'kind', mine.kind, 'state', 'connected',
    -- No end time: it would tell when the other person registered.
    'unread', (select count(*) from xauna_private.messages m
      where m.room_id = room.id and m.from_first <> is_first and m.id > my_seen),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'mine', t.from_first = is_first, 'body', t.body, 'at', t.created_at) order by t.id), '[]'::jsonb)
      from (select * from xauna_private.messages m where m.room_id = room.id order by m.id desc limit 200) t));
end;
$$;

create or replace function xauna_private.purge() returns void
language plpgsql set search_path = '' as $$
begin
  -- Owners are locked first, as in require_member. An account that is being deleted
  -- is skipped: its marks go with it.
  with owners as materialized (
    select u.id from auth.users u
    where u.id in (select m.owner_id from xauna_private.marks m where m.expires_at <= clock_timestamp())
    for key share skip locked
  ), gone as (
    delete from xauna_private.marks where expires_at <= clock_timestamp() and owner_id in (select id from owners)
    returning owner_id, expires_at
  )
  insert into xauna_private.ended(owner_id, ended_at) select owner_id, expires_at from gone
    on conflict (owner_id) do update set ended_at = excluded.ended_at;
  delete from xauna_private.ended where ended_at < now() - interval '30 days';
  delete from xauna_private.parted where expires_at <= clock_timestamp();
  delete from xauna_private.action_limits where started_at < now() - interval '1 day';
  delete from xauna_private.orders where paid_at is null and created_at < now() - interval '90 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days'
    and jobid in (select jobid from cron.job where jobname in ('xauna-purge','xauna-rematch'));
end;
$$;

commit;

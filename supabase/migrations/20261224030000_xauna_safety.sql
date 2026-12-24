-- Functions replaced here keep the permissions they were given in 20261223150000_xauna.sql.
begin;

-- Reading also changes rows, so it takes the account's row first like every other action.
create or replace function xauna_private.require_member(count_read boolean default false) returns uuid
language plpgsql set search_path = '' as $$
declare
  me uuid := xauna_private.active_member();
begin
  if me is null then raise insufficient_privilege using message = 'Active Google session required'; end if;
  perform from auth.users where id = me for key share;
  if not found then raise insufficient_privilege using message = 'Active Google session required'; end if;
  if count_read then
    perform xauna_private.count_action(me, 'read', 120, interval '1 minute');
  end if;
  return me;
end;
$$;

-- Whoever ends the chat first must not keep the other person from blocking or reporting.
-- A chat opens only while the two still fit nobody else.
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
    -- These rows refer to the other account too. Lock it before the room, for the
    -- same reason as in require_member.
    perform from auth.users u
      where u.id in (select m.owner_id from xauna_private.rooms r
        join xauna_private.marks m on m.id in (r.first_id, r.second_id)
        where mine.id in (r.first_id, r.second_id))
      for key share;
  end if;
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
  if not found or (room.closed and action not in ('block','report')) then return unavailable; end if;
  is_first := room.first_id = mine.id;
  select * into other from xauna_private.marks
    where id = case when is_first then room.second_id else room.first_id end;
  if not found or least(mine.expires_at, other.expires_at) <= clock_timestamp() then return unavailable; end if;
  -- An ended chat no longer shows its room, so its mark can stand in for it.
  if action <> 'read' and expected is distinct from room.id
     and not (action in ('block','report') and expected is not distinct from mine.id) then return unavailable; end if;

  -- Someone else who fits may have registered since. Then nobody can tell who was meant,
  -- so both go back to comparing and rematch() looks again.
  if action = 'accept' and not (room.first_yes and room.second_yes)
     and (xauna_private.only_fit(mine, true) is distinct from other.id
       or xauna_private.only_fit(other, true) is distinct from mine.id) then
    delete from xauna_private.rooms where id = room.id;
    update xauna_private.marks set paired = false where id in (mine.id, other.id);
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
  elsif action in ('reject','leave','block','report') then
    if action = 'report' then
      if content is null or content not in ('wrong_match','unwanted','other') then
        raise exception 'Invalid report reason' using errcode = '22023';
      end if;
      insert into xauna_private.reports(reporter_id, reported_id, reason)
        select me, other.owner_id, content where not exists (
          select from xauna_private.reports r where r.reporter_id = me and r.reported_id = other.owner_id);
    end if;
    if action in ('block','report') then
      insert into xauna_private.blocks(owner_id, blocked_id) values (me, other.owner_id) on conflict do nothing;
    end if;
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

-- One address the mail server refuses must not hold up everyone behind it.
alter table xauna_private.alerts add column failed_at timestamptz;

create or replace function xauna_private.take_alert() returns text
language sql set search_path = '' security definer as $$
  with ready as (
    select a.mark_id, xauna_private.mail_address(m.owner_id) as email
      from xauna_private.alerts a join xauna_private.marks m on m.id = a.mark_id
    where m.paired and m.expires_at > clock_timestamp() and a.sent_at is null and a.muted_at is null
      and (a.failed_at is null or a.failed_at < clock_timestamp() - interval '1 day')
      and xauna_private.mail_address(m.owner_id) is not null
    order by m.created_at, a.mark_id
    limit 1 for update of a skip locked
  )
  update xauna_private.alerts a set sent_at = clock_timestamp()
    from ready where a.mark_id = ready.mark_id returning ready.email;
$$;

-- Called in the transaction of take_alert() when the mail server refused that recipient.
-- Tried again a day later: a wrong sender setting can also look like a refused recipient.
create function xauna_private.defer_alert(recipient text) returns void
language sql set search_path = '' security definer as $$
  update xauna_private.alerts a set sent_at = null, failed_at = clock_timestamp()
    from xauna_private.marks m
    where m.id = a.mark_id and a.sent_at >= transaction_timestamp()
      and xauna_private.mail_address(m.owner_id) = recipient;
$$;
revoke all on function xauna_private.defer_alert(text) from public, anon, authenticated, service_role;

commit;

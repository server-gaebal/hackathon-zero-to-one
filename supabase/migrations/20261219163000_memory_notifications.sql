begin;

-- -1: unseen match, 0: match opened, 1: chat opened, 1+n: read through message n.
-- Messages are append-only until a room closes. Never copy them to an inbox.
alter table memory_private.rooms
  add column first_seen smallint not null default -1 check (first_seen between -1 and 101),
  add column second_seen smallint not null default -1 check (second_seen between -1 and 101);
alter table memory_private.demo_mailboxes
  add column a_seen smallint not null default -1 check (a_seen between -1 and 101),
  add column b_seen smallint not null default -1 check (b_seen between -1 and 101);

create function memory_private.reset_demo_seen() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.a_seen := -1;
  new.b_seen := -1;
  return new;
end;
$$;
revoke all on function memory_private.reset_demo_seen() from public, anon, authenticated;
create trigger reset_demo_seen before update of room_id on memory_private.demo_mailboxes
  for each row when (old.room_id is distinct from new.room_id)
  execute function memory_private.reset_demo_seen();

-- A separate endpoint keeps the existing email preference RPC unchanged.
create function public.memory_inbox_feed(
  mode text, actor text, expected uuid default null, seen integer default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := memory_private.require_member(true);
  unavailable constant jsonb := '{"state":"unavailable"}';
  room uuid;
  is_first boolean;
  accepted boolean;
  connected boolean;
  history jsonb;
  last_seen integer;
  total integer := 0;
  unread integer := 0;
begin
  if mode = 'paired' and actor = 'A' then
    select r.id, r.first_id = me,
           case when r.first_id = me then r.first_yes else r.second_yes end,
           r.first_yes and r.second_yes, r.messages,
           case when r.first_id = me then r.first_seen else r.second_seen end
      into room, is_first, accepted, connected, history, last_seen
      from memory_private.rooms r
      where me in (r.first_id, r.second_id) and not r.closed
        and exists (select from public.memory_schedule where clock_timestamp() < expires_at)
      for update;
  elsif mode = 'demo' and actor in ('A','B') then
    select d.room_id, actor = any(d.accepted), cardinality(d.accepted) = 2, d.messages,
           case when actor = 'A' then d.a_seen else d.b_seen end
      into room, accepted, connected, history, last_seen
      from memory_private.demo_mailboxes d
      where d.owner_id = me and d.expires_at > clock_timestamp()
      for update;
  else
    raise invalid_parameter_value using message = 'Invalid notification mode or actor';
  end if;

  if room is null or (seen is not null and expected is distinct from room) then
    return unavailable;
  end if;
  if connected then total := jsonb_array_length(history); end if;

  -- Ignore duplicate, out-of-order and future acknowledgments, even across tabs.
  if seen > last_seen and seen <= (case when connected then total + 1 else 0 end) then
    if mode = 'paired' then
      update memory_private.rooms set
        first_seen = case when is_first then seen else first_seen end,
        second_seen = case when is_first then second_seen else seen end
      where id = room;
    else
      update memory_private.demo_mailboxes set
        a_seen = case when actor = 'A' then seen else a_seen end,
        b_seen = case when actor = 'B' then seen else b_seen end
      where owner_id = me;
    end if;
    last_seen := seen;
  end if;

  if total > 0 and last_seen <= total then
    select count(*) into unread
      from jsonb_array_elements(history) with ordinality as items(msg, pos)
      where pos + 1 > last_seen and
        case when mode = 'paired' then (msg->>'first')::boolean <> is_first
             else msg->>'sender' <> actor end;
  end if;

  return jsonb_build_object(
    'state', case when connected then 'connected' when accepted then 'waiting' else 'candidate' end,
    'room', room, 'count', total, 'unread', unread,
    'matchNew', last_seen < 0, 'chatNew', connected and last_seen < 1
  );
end;
$$;
revoke all on function public.memory_inbox_feed(text,text,uuid,integer) from public, anon, authenticated;
grant execute on function public.memory_inbox_feed(text,text,uuid,integer) to authenticated;

commit;

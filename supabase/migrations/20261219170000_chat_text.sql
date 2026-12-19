begin;

-- Legacy messages keep their localized phrase codes. New messages use text:<body>.
create function memory_private.valid_chat_message(value text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(value in ('hello','thanks','winter') or
    (left(value, 5) = 'text:' and char_length(value) between 6 and 305
      and substr(value, 6) ~ '[^[:space:]]' and value !~ '[[:cntrl:]]'), false);
$$;
revoke all on function memory_private.valid_chat_message(text) from public, anon, authenticated;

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
    select from public.memory_schedule where clock_timestamp() < expires_at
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
         or not memory_private.valid_chat_message(preset)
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

create or replace function memory_private.demo_mailbox(command jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
  actor text := command->>'actor';
  peer text := case actor when 'A' then 'B' else 'A' end;
  action text := coalesce(command->>'action','read');
  expected text := command->>'expected';
  preset text := command->>'preset';
  box memory_private.demo_mailboxes%rowtype;
  result jsonb := '{"state":"unavailable"}';
  duplicate boolean := false;
begin
  if account is null or command->>'owner' is distinct from account::text
      or auth.jwt() #>> '{app_metadata,provider}' is distinct from 'google' then
    raise insufficient_privilege using message = 'Google account required';
  end if;
  if actor is null or actor not in ('A','B') or action not in
      ('read','seal','delete','release','accept','reject','block','report','send') then
    raise invalid_parameter_value using message = 'Invalid mailbox command';
  end if;

  if action = 'seal' then
    if not (command @> '{"adult":true,"processing":true,"reconnect":true}')
      or jsonb_typeof(command->'fingerprint') is distinct from 'string'
      or command->>'fingerprint' !~ '^[a-f0-9]{64}$'
      or coalesce(command->>'self','') !~ '^([*]|[^[:cntrl:][:space:]][*][*])$'
      or coalesce(command->>'partner','') !~ '^([*]|[^[:cntrl:][:space:]][*][*])$'
      or coalesce(command->>'place','') not in
        ('school','work','introduction','gathering','online','cafe','restaurant','park','other') then
      raise invalid_parameter_value using message = 'Invalid seal';
    end if;
    -- The upsert locks even an initially empty mailbox before checking the slot.
    insert into memory_private.demo_mailboxes(owner_id) values (account)
      on conflict (owner_id) do update set owner_id = excluded.owner_id
      returning * into box;
  else
    select * into box from memory_private.demo_mailboxes where owner_id = account for update;
    if not found then
      if action in ('delete','release') then
        raise invalid_parameter_value using message = 'Missing letter';
      end if;
      return jsonb_build_object('letters','{}'::jsonb,'released',false,'room',result);
    end if;
  end if;

  if action = 'seal' then
    duplicate := box.letters ? actor;
    if not duplicate then
      box.letters := box.letters || jsonb_build_object(actor,jsonb_build_object(
        'id',gen_random_uuid(),'self',command->>'self','partner',command->>'partner',
        'place',command->>'place','sealedAt',clock_timestamp()));
      box.fingerprints := box.fingerprints || jsonb_build_object(actor,command->>'fingerprint');
    end if;
  elsif action in ('delete','release') then
    if expected is null or expected is distinct from (box.letters->actor->>'id') then
      raise invalid_parameter_value using message = 'Letter changed';
    end if;
    if action = 'delete' then
      box.letters := box.letters - actor;
      box.fingerprints := box.fingerprints - actor;
      box.released := false;
      box.room_id := null;
    elsif not (box.letters ? peer) or command->>'other' is distinct from (box.letters->peer->>'id') then
      raise invalid_parameter_value using message = 'Peer letter changed';
    elsif not box.released then
      -- A closed room remains released. A second release cannot reopen it.
      box.released := true;
      if box.fingerprints->>'A' = box.fingerprints->>'B' then
        box.room_id := gen_random_uuid();
      end if;
    end if;
  elsif action <> 'read' then
    if box.room_id is null or expected is distinct from box.room_id::text then
      return jsonb_build_object('letters',box.letters,'released',box.released,'room',result);
    end if;
    if action = 'accept' then
      if not actor = any(box.accepted) then
        box.accepted := array_append(box.accepted,actor);
      end if;
    elsif action = 'send' then
      if cardinality(box.accepted) <> 2 or jsonb_array_length(box.messages) >= 100
          or not memory_private.valid_chat_message(preset) then
        raise invalid_parameter_value using message = 'Cannot send';
      end if;
      box.messages := box.messages || jsonb_build_object('sender',actor,'code',preset);
    else
      if action = 'report' then
        if preset is null or preset not in ('wrong_match','unwanted','other') then
          raise invalid_parameter_value using message = 'Invalid report';
        end if;
        result := result || '{"reported":true}';
      end if;
      box.room_id := null;
    end if;
  end if;

  if action <> 'read' and not duplicate then
    if box.letters = '{}' then
      delete from memory_private.demo_mailboxes where owner_id = account;
    else
      if box.room_id is null then
        box.accepted := '{}';
        box.messages := '[]';
      end if;
      update memory_private.demo_mailboxes set
        letters = box.letters, fingerprints = box.fingerprints, released = box.released,
        room_id = box.room_id, accepted = box.accepted, messages = box.messages
      where owner_id = account;
    end if;
  end if;

  if box.room_id is not null then
    if cardinality(box.accepted) = 2 then
      select jsonb_build_object('state','connected','room',box.room_id,'messages',
        coalesce(jsonb_agg(jsonb_build_object('mine',m->>'sender' = actor,'code',m->>'code')
          order by pos),'[]'::jsonb))
        into result from jsonb_array_elements(box.messages) with ordinality as items(m,pos);
    else
      result := jsonb_build_object('room',box.room_id,'state',
        case when actor = any(box.accepted) then 'waiting' else 'candidate' end);
    end if;
  end if;
  return jsonb_build_object('letters',box.letters,'released',box.released,'room',result,'duplicate',duplicate);
end;
$$;

commit;

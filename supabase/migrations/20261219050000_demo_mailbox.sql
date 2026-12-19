begin;

-- A and B are two synthetic roles controlled by one Google account.
create table memory_private.demo_mailboxes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  letters jsonb not null default '{}',
  fingerprints jsonb not null default '{}',
  released boolean not null default false,
  room_id uuid,
  accepted text[] not null default '{}',
  messages jsonb not null default '[]'
);
alter table memory_private.demo_mailboxes enable row level security;
revoke all on memory_private.demo_mailboxes from public, anon, authenticated;

create function public.demo_mailbox(command jsonb) returns jsonb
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
          or preset is null or preset not in ('hello','thanks','winter') then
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
revoke all on function public.demo_mailbox(jsonb) from public, anon, authenticated;
grant execute on function public.demo_mailbox(jsonb) to authenticated;

commit;

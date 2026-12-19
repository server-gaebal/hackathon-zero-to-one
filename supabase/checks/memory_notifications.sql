begin;
set local plpgsql.check_asserts = on;

do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  person uuid;
  pair_id uuid := gen_random_uuid();
  demo_id uuid := gen_random_uuid();
  room uuid;
  channel text;
  actor_b text;
  claims_a jsonb := jsonb_build_object('sub',a,'session_id',a,'app_metadata','{"provider":"google"}'::jsonb);
  claims_b jsonb := jsonb_build_object('sub',b,'session_id',b,'app_metadata','{"provider":"google"}'::jsonb);
  peer_claims jsonb;
  unavailable constant jsonb := '{"state":"unavailable"}';
  candidate jsonb;
  chat jsonb;
begin
  if exists (select from public.memory_schedule) or exists (select from public.memory_letters) then
    raise exception 'Use an empty memory schema';
  end if;
  assert not has_function_privilege('anon','public.memory_inbox_feed(text,text,uuid,integer)','execute');
  assert not has_function_privilege('authenticated','memory_private.reset_demo_seen()','execute');
  foreach person in array array[a,b] loop
    insert into auth.users(id) values (person);
    insert into auth.sessions(id,user_id,created_at) values (person,person,now());
    insert into public.memory_letters(owner_id,answers,adult,processing,reconnect,consent_version)
      values (person,'{}',true,true,true,'2026-12-19');
  end loop;
  insert into public.memory_schedule(closes_at,opens_at,expires_at)
    values (now()+interval '1 hour',now()+interval '2 hours',now()+interval '1 day');

  set local role authenticated;
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.jwt.claims',(claims_a - 'session_id')::text,true);
  begin
    perform public.memory_inbox_feed('paired','A');
    raise exception 'Missing session accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims',claims_a::text,true);
  assert public.memory_inbox_feed('paired','A') = unavailable;
  assert public.memory_inbox_feed('demo','A') = unavailable;
  begin
    perform public.memory_inbox_feed('paired','B');
    raise exception 'Invalid actor accepted';
  exception when invalid_parameter_value then null;
  end;
  reset role;

  insert into memory_private.rooms(id,first_id,second_id) values (pair_id,a,b);
  insert into memory_private.demo_mailboxes(owner_id,released,room_id,letters)
    values (a,true,demo_id,'{"A":{},"B":{}}');
  foreach channel in array array['paired','demo'] loop
    room := case when channel = 'paired' then pair_id else demo_id end;
    peer_claims := case when channel = 'paired' then claims_b else claims_a end;
    actor_b := case when channel = 'paired' then 'A' else 'B' end;
    candidate := jsonb_build_object('room',room,'state','candidate','count',0,'unread',0,
      'matchNew',true,'chatNew',false);
    set local role authenticated;
    perform set_config('request.jwt.claims',claims_a::text,true);
    assert public.memory_inbox_feed(channel,'A') = candidate;
    assert public.memory_inbox_feed(channel,'A',null,0) = unavailable;
    assert public.memory_inbox_feed(channel,'A',gen_random_uuid(),0) = unavailable;
    assert public.memory_inbox_feed(channel,'A',room,1) = candidate;
    assert public.memory_inbox_feed(channel,'A',room,0) = candidate || '{"matchNew":false}';
    if channel = 'paired' then
      perform public.memory_room('accept',room);
    else
      perform public.demo_mailbox(jsonb_build_object('owner',a,'actor','A','action','accept','expected',room));
    end if;
    assert public.memory_inbox_feed(channel,'A') = candidate || '{"state":"waiting","matchNew":false}';
    perform set_config('request.jwt.claims',peer_claims::text,true);
    -- The peer cannot distinguish one-sided acceptance from an untouched match.
    assert public.memory_inbox_feed(channel,actor_b) = candidate;
    if channel = 'paired' then
      perform public.memory_room('accept',room);
    else
      perform public.demo_mailbox(jsonb_build_object('owner',a,'actor','B','action','accept','expected',room));
    end if;
    assert public.memory_inbox_feed(channel,actor_b) = candidate || '{"state":"connected","chatNew":true}';
    chat := candidate || '{"state":"connected","matchNew":false}';
    assert public.memory_inbox_feed(channel,actor_b,room,1) = chat;
    -- Two messages from the peer, separated by a reply from A.
    for i in 1..3 loop
      perform set_config('request.jwt.claims',(case when i=2 then claims_a else peer_claims end)::text,true);
      if channel = 'paired' then
        perform public.memory_room('send',room,'hello');
      else
        perform public.demo_mailbox(jsonb_build_object('owner',a,'actor',case when i=2 then 'A' else 'B' end,
          'action','send','expected',room,'preset','hello'));
      end if;
    end loop;
    assert public.memory_inbox_feed(channel,actor_b) = chat || '{"count":3,"unread":1}';
    perform set_config('request.jwt.claims',claims_a::text,true);
    assert public.memory_inbox_feed(channel,'A') = chat || '{"count":3,"unread":2,"chatNew":true}';
    assert public.memory_inbox_feed(channel,'A',room,2) = chat || '{"count":3,"unread":1}';
    assert public.memory_inbox_feed(channel,'A',room,0) = chat || '{"count":3,"unread":1}';
    assert public.memory_inbox_feed(channel,'A',room,5) = chat || '{"count":3,"unread":1}';
    assert public.memory_inbox_feed(channel,'A',room,4) = chat || '{"count":3}';
    perform set_config('request.jwt.claims',peer_claims::text,true);
    assert public.memory_inbox_feed(channel,actor_b) = chat || '{"count":3,"unread":1}';
    reset role;
  end loop;

  set local role authenticated;
  perform set_config('request.jwt.claims',claims_b::text,true);
  assert public.memory_inbox_feed('demo','A') = unavailable;
  reset role;
  update memory_private.demo_mailboxes set room_id = gen_random_uuid(), accepted = '{}', messages = '[]'
    where owner_id = a returning room_id into room;
  set local role authenticated;
  perform set_config('request.jwt.claims',claims_a::text,true);
  assert public.memory_inbox_feed('demo','A',demo_id,0) = unavailable;
  assert public.memory_inbox_feed('demo','A') = candidate || jsonb_build_object('room',room);
  assert public.memory_inbox_feed('demo','B') = candidate || jsonb_build_object('room',room);
  reset role;
  update public.memory_schedule set closes_at=now()-interval '3 hours', opens_at=now()-interval '2 hours',
    expires_at=now()-interval '1 hour';
  update memory_private.demo_mailboxes set expires_at=now()-interval '1 hour' where owner_id=a;
  set local role authenticated;
  assert public.memory_inbox_feed('paired','A') = unavailable;
  assert public.memory_inbox_feed('demo','A') = unavailable;
  reset role;
  update public.memory_schedule set expires_at=now()+interval '1 hour';
  update memory_private.demo_mailboxes set expires_at=now()+interval '1 hour',room_id=null where owner_id=a;
  update memory_private.rooms set closed=true where id=pair_id;
  set local role authenticated;
  assert public.memory_inbox_feed('paired','A') = unavailable;
  assert public.memory_inbox_feed('demo','A') = unavailable;
  reset role;
end;
$test$;

rollback;

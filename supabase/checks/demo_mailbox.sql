begin;
set local plpgsql.check_asserts = on;

do $test$
declare
  account uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
  claims jsonb := jsonb_build_object('sub',account,'session_id',account,'app_metadata',jsonb_build_object('provider','google'));
  a jsonb := jsonb_build_object('owner',account,'actor','A');
  b jsonb := a || '{"actor":"B"}';
  seal jsonb := jsonb_build_object('action','seal','consentVersion','2026-12-19','self','김**','partner','이**','place','cafe',
    'fingerprint',repeat('a',64),'adult',true,'processing',true,'reconnect',true);
  letter jsonb;
  release_pair jsonb;
  room jsonb;
  state jsonb;
  invalid jsonb;
begin
  assert not has_function_privilege('anon','public.demo_mailbox(jsonb)','execute');
  assert not has_table_privilege('authenticated','memory_private.demo_mailboxes','select,insert,update,delete');
  insert into auth.users(id) values (account),(outsider);
  insert into auth.sessions(id,user_id,created_at) values(account,account,now()),(outsider,outsider,now());
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',account::text,true);
  perform set_config('request.jwt.claims',(claims - 'app_metadata')::text,true);
  begin
    perform public.demo_mailbox(a);
    raise exception 'Missing Google provider accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims',claims::text,true);
  assert public.demo_mailbox(a)->'letters' = '{}';
  foreach invalid in array array[
    '{"self":"김가람"}'::jsonb, '{"fingerprint":"invalid"}', '{"adult":false}', '{"processing":null}',
    '{"reconnect":"true"}', '{"place":"unlisted"}', '{"actor":"C"}'
  ] loop
    begin
      perform public.demo_mailbox(a || seal || invalid);
      raise exception 'Invalid seal accepted';
    exception when invalid_parameter_value then null;
    end;
  end loop;
  state := public.demo_mailbox(a || seal);
  assert state->'released' = 'false' and state->'room' = '{"state":"unavailable"}';
  letter := state #> '{letters,A}';
  assert letter ?& array['id','self','partner','place','sealedAt'];
  assert letter - array['id','sealedAt'] = '{"self":"김**","partner":"이**","place":"cafe"}';
  state := public.demo_mailbox(a || seal || '{"place":"school"}');
  assert state->'duplicate' = 'true' and state #> '{letters,A}' = letter;

  perform set_config('request.jwt.claim.sub',outsider::text,true);
  perform set_config('request.jwt.claims',(claims || jsonb_build_object('sub',outsider,'session_id',outsider))::text,true);
  assert public.demo_mailbox(a || jsonb_build_object('owner',outsider))->'letters' = '{}';
  begin
    perform public.demo_mailbox(a);
    raise exception 'Cross-account read allowed';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',account::text,true);
  perform set_config('request.jwt.claims',claims::text,true);
  assert public.demo_mailbox(a) #> '{letters,A}' = letter;
  state := public.demo_mailbox(b || seal);
  assert state->'released' = 'true' and state #>> '{room,state}' = 'candidate';
  assert public.demo_mailbox(a)->'room' = state->'room';
  release_pair := a || jsonb_build_object('action','release','expected',letter->>'id',
    'other',state #>> '{letters,B,id}');
  assert public.demo_mailbox(release_pair)->'room' = state->'room';
  assert state #>> '{room,state}' = 'candidate';
  -- Mailboxes saved before automatic matching may already contain both letters.
  reset role;
  update memory_private.demo_mailboxes set released = false, room_id = null where owner_id = account;
  set local role authenticated;
  state := public.demo_mailbox(a);
  assert state->'released' = 'true' and state #>> '{room,state}' = 'candidate';
  room := jsonb_build_object('expected',state #>> '{room,room}');
  assert public.demo_mailbox(a || room || '{"action":"accept"}') #>> '{room,state}' = 'waiting';
  begin
    perform public.demo_mailbox(a || room || '{"action":"send","preset":"hello"}');
    raise exception 'Chat before mutual consent';
  exception when invalid_parameter_value then null;
  end;
  assert public.demo_mailbox(b || room || '{"action":"accept"}') #>> '{room,state}' = 'connected';
  assert public.demo_mailbox(a) #>> '{room,state}' = 'connected';
  begin
    perform public.demo_mailbox(a || room || jsonb_build_object('action','send','preset','text:' || repeat('가',301)));
    raise exception 'Oversized chat message accepted';
  exception when invalid_parameter_value then null;
  end;
  assert public.demo_mailbox(a || room || '{"action":"send","preset":"hello"}') #> '{room,messages}'
    = '[{"mine":true,"code":"hello"}]';
  assert public.demo_mailbox(b) #> '{room,messages}' = '[{"mine":false,"code":"hello"}]';
  assert public.demo_mailbox(b || room || '{"action":"send","preset":"text:잘 지냈어? 🎄"}') #> '{room,messages}'
    = '[{"mine":false,"code":"hello"},{"mine":true,"code":"text:잘 지냈어? 🎄"}]';
  assert public.demo_mailbox(a) #> '{room,messages}'
    = '[{"mine":true,"code":"hello"},{"mine":false,"code":"text:잘 지냈어? 🎄"}]';
  assert public.demo_mailbox(b || room || '{"action":"block"}')->'room' = '{"state":"unavailable"}';
  assert public.demo_mailbox(b)->'room' = '{"state":"unavailable"}';
  assert public.demo_mailbox(a || room || '{"action":"send","preset":"hello"}')->'room' = '{"state":"unavailable"}';
  reset role;
  assert (select messages = '[]' and room_id is null from memory_private.demo_mailboxes where owner_id = account);
  set local role authenticated;
  assert public.demo_mailbox(release_pair)->'room' = '{"state":"unavailable"}';
  assert public.demo_mailbox(a)->'room' = '{"state":"unavailable"}';
  begin
    perform public.demo_mailbox(a || room || '{"action":"delete"}');
    raise exception 'Stale ID deleted letter';
  exception when invalid_parameter_value then null;
  end;
  state := public.demo_mailbox(a || jsonb_build_object('action','delete','expected',letter->>'id'));
  assert state->'released' = 'false' and not (state->'letters' ? 'A');
  state := public.demo_mailbox(a || seal || jsonb_build_object('fingerprint',repeat('b',64)));
  assert state->'released' = 'true' and state->'room' = '{"state":"unavailable"}';
  perform public.demo_mailbox(a || jsonb_build_object('action','delete','expected',state #>> '{letters,A,id}'));
  perform public.demo_mailbox(b || jsonb_build_object('action','delete','expected',state #>> '{letters,B,id}'));
  reset role;
  assert not exists (select from memory_private.demo_mailboxes where owner_id = account);
  -- A fresh account can decline after the other role accepts.
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  perform set_config('request.jwt.claims',(claims || jsonb_build_object('sub',outsider,'session_id',outsider))::text,true);
  a := a || jsonb_build_object('owner',outsider);
  b := b || jsonb_build_object('owner',outsider);
  perform public.demo_mailbox(a || seal);
  state := public.demo_mailbox(b || seal);
  assert state #>> '{room,state}' = 'candidate';
  room := jsonb_build_object('expected',state #>> '{room,room}');
  assert public.demo_mailbox(a || room || '{"action":"accept"}') #>> '{room,state}' = 'waiting';
  assert public.demo_mailbox(b || room || '{"action":"reject"}')->'room' = '{"state":"unavailable"}';
  assert public.demo_mailbox(a)->'room' = '{"state":"unavailable"}';
  assert public.demo_mailbox(b || room || '{"action":"accept"}')->'room' = '{"state":"unavailable"}';
  reset role;
end;
$test$;

rollback;

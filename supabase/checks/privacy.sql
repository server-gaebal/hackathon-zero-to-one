begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  me uuid := gen_random_uuid();
  other_account uuid := gen_random_uuid();
  session uuid := gen_random_uuid();
  claims jsonb := jsonb_build_object('sub', me, 'session_id', session, 'app_metadata', '{"provider":"google"}'::jsonb);
  letter jsonb := jsonb_build_object('owner',me,'actor','A','action','seal','consentVersion','2026-12-19','self','김**','partner','이**',
    'place','cafe','fingerprint',repeat('a',64),'adult',true,'processing',true,'reconnect',true);
begin
  assert not has_table_privilege('anon','public.demo_entries','select');
  assert not has_any_column_privilege('authenticated','public.demo_entries','insert');
  assert not has_any_column_privilege('anon','public.demo_entries','insert');
  assert not has_function_privilege('anon','public.delete_my_account(uuid)','execute');
  assert not has_function_privilege('authenticated','memory_private.demo_mailbox(jsonb)','execute');
  insert into auth.users(id) values(me),(other_account);
  insert into auth.sessions(id,user_id) values(session,me);
  perform set_config('request.jwt.claim.sub',me::text,true);
  perform set_config('request.jwt.claims',(claims - 'session_id')::text,true);
  set local role authenticated;
  begin
    perform public.delete_my_account(me);
    raise exception 'Missing session allowed';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims',claims::text,true);
  begin
    perform public.delete_my_account(other_account);
    raise exception 'Unexpected account deleted';
  exception when insufficient_privilege then null;
  end;
  perform public.demo_mailbox(letter);
  reset role;
  assert exists(select from memory_private.demo_mailboxes where owner_id=me and consent_version='2026-12-19'
    and expires_at between now()+interval '29 days' and now()+interval '31 days');
  update memory_private.demo_mailboxes set expires_at=now()-interval '1 minute' where owner_id=me;
  set local role authenticated;
  assert public.demo_mailbox(letter-'action')->'letters' = '{}';
  perform public.demo_mailbox(letter);
  reset role;
  update memory_private.demo_mailboxes set expires_at=now()-interval '1 minute' where owner_id=me;
  perform memory_private.clean_mailboxes();
  assert not exists(select from memory_private.demo_mailboxes where owner_id=me);
  set local role authenticated;
  perform public.demo_mailbox(letter);
  perform public.delete_my_account(me);
  reset role;
  assert not exists(select from auth.users where id=me);
  assert exists(select from auth.users where id=other_account);
  assert not exists(select from auth.sessions where user_id=me);
  assert not exists(select from memory_private.demo_mailboxes where owner_id=me);
end;
$test$;
rollback;

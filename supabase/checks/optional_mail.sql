begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  person uuid;
  seal timestamptz := now() - interval '1 day';
  google jsonb := '{"app_metadata":{"provider":"google"}}';
begin
  if exists (select from public.memory_schedule) or exists (select from public.memory_letters) then
    raise exception 'Use an empty memory schema';
  end if;
  assert not has_function_privilege('anon','public.memory_notifications(uuid,timestamptz,boolean,text)','execute');
  assert not has_function_privilege('authenticated','memory_private.take_mail()','execute');
  assert not has_table_privilege('authenticated','memory_private.mail_preferences','select,insert,update,delete');

  insert into public.memory_schedule(closes_at,opens_at,expires_at)
    values (now()+interval '1 hour', now()+interval '2 hours', now()+interval '1 day');
  assert public.memory_config()->>'mail_enabled' = 'false';
  foreach person in array array[a,b,c] loop
    insert into auth.users(id,email,email_confirmed_at) values (person,person||'@example.invalid',now());
    insert into auth.sessions(id,user_id,created_at) values(person,person,now());
    insert into auth.identities(user_id, provider, provider_id, identity_data)
      values (person,'google',person::text,jsonb_build_object('sub',person,'email',person||'@example.invalid'));
    insert into public.memory_letters(owner_id,answers,adult,processing,reconnect,consent_version,sealed_at)
      values (person,'{}',true,true,true,'2026-12-19',seal);
  end loop;
  perform set_config('request.jwt.claim.sub','',true);
  set local role authenticated;
  perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',a,'session_id',a))::text,true);
  assert not public.memory_notifications(a,seal);
  begin
    perform public.memory_notifications(a,seal,true,'ko');
    raise exception 'Enabled while disabled';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.memory_schedule set mail_enabled=true;
  set local role authenticated;
  begin
    perform public.memory_notifications(b,seal,true,'ko');
    raise exception 'Wrong owner';
  exception when insufficient_privilege then null; end;
  begin
    perform public.memory_notifications(a,now(),true,'ko');
    raise exception 'Stale seal';
  exception when insufficient_privilege then null; end;
  foreach person in array array[a,b,c] loop
    perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',person,'session_id',person))::text,true);
    assert public.memory_notifications(person,seal,true,'ja');
    assert public.memory_notifications(person,seal);
  end loop;
  reset role;
  assert not exists (select from memory_private.take_mail());
  update public.memory_schedule set mail_enabled=false;
  set local role authenticated;
  assert not public.memory_notifications(c,seal,false);
  reset role;
  update memory_private.mail_preferences set opted_in_at=now()-interval '1 hour';
  update public.memory_schedule set closes_at=now(),opens_at=now(),matched_at=now();
  assert not exists (select from memory_private.take_mail());
  update public.memory_schedule set mail_enabled=true;
  update auth.users set email_confirmed_at=null where id=b;
  delete from auth.identities where user_id=a;
  assert not exists (select from memory_private.take_mail());
  update auth.users set email_confirmed_at=now() where id=b;
  begin
    assert (select recipient=b||'@example.invalid' and language='ja' from memory_private.take_mail());
    raise exception sqlstate 'ZX001';
  exception when sqlstate 'ZX001' then null; end;
  assert (select recipient=b||'@example.invalid' from memory_private.take_mail());
  assert not exists (select from memory_private.take_mail());
  insert into memory_private.rooms(first_id,second_id,first_yes) values (a,b,true);
  assert not exists (select from memory_private.take_mail());
  update memory_private.rooms set second_yes=true;
  update public.memory_schedule set expires_at=now(), opens_at=now()-interval '1 second', closes_at=now()-interval '1 second';
  assert not exists (select from memory_private.take_mail());
  update public.memory_schedule set expires_at=now()+interval '1 day';
  update memory_private.rooms set closed=true;
  assert not exists (select from memory_private.take_mail());
  update memory_private.rooms set closed=false;
  assert (select recipient=b||'@example.invalid' from memory_private.take_mail());
  assert not exists (select from memory_private.take_mail());
  insert into auth.identities(user_id, provider, provider_id, identity_data)
    values (a,'google',a::text,jsonb_build_object('sub',a,'email',a||'@example.invalid'));
  assert (select recipient=a||'@example.invalid' from memory_private.take_mail());
  assert not exists (select from memory_private.take_mail());
  delete from public.memory_letters;
  assert not exists (select from memory_private.mail_preferences);
end;
$test$;
rollback;

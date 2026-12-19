begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  person uuid;
  order_a uuid;
  order_b uuid;
  order_c uuid;
  seal timestamptz := now() - interval '1 day';
  google jsonb := '{"app_metadata":{"provider":"google"}}';
begin
  if exists (select from public.memory_schedule) or exists (select from public.memory_letters) then
    raise exception 'Use an empty memory schema';
  end if;
  assert not has_function_privilege('anon','public.memory_notifications(uuid,timestamptz,boolean,text)','execute');
  assert not has_function_privilege('authenticated','memory_private.take_mail()','execute');
  assert not has_table_privilege('authenticated','memory_private.mail_preferences','select,insert,update,delete');

  assert not has_function_privilege('anon','public.memory_alert_order(uuid,timestamptz,text)','execute');
  assert not has_function_privilege('anon','public.memory_alert_status(uuid,timestamptz)','execute');
  assert not has_function_privilege('anon','public.memory_alert_confirmable(uuid,uuid)','execute');
  assert not has_function_privilege('authenticated','public.memory_alert_settle(uuid,uuid,integer,text)','execute');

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
    insert into memory_private.a_facts(owner_id,self_token,partner_token,place_token)
      values (person,uuid_send(person),uuid_send(gen_random_uuid()),uuid_send(person));
  end loop;
  perform set_config('request.jwt.claim.sub','',true);
  set local role authenticated;
  perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',a,'session_id',a))::text,true);
  assert public.memory_alert_status(a,seal) = 'unavailable';
  begin
    perform public.memory_alert_order(a,seal,'ko');
    raise exception 'Purchased with mail disabled';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.memory_schedule set mail_enabled=true;
  insert into memory_private.mail_preferences(owner_id,language) values (a,'ko');
  set local role authenticated;
  assert not public.memory_notifications(a,seal);
  assert public.memory_alert_status(a,seal) = 'available';
  begin
    perform public.memory_alert_order(b,seal,'ko');
    raise exception 'Wrong owner';
  exception when insufficient_privilege then null; end;
  begin
    perform public.memory_alert_order(a,now(),'ko');
    raise exception 'Stale seal';
  exception when insufficient_privilege then null; end;
  begin
    perform public.memory_notifications(a,seal,true,'ko');
    raise exception 'Free subscription';
  exception when insufficient_privilege then null; end;

  order_a := public.memory_alert_order(a,seal,'ko');
  assert public.memory_alert_order(a,seal,'ko') = order_a;
  assert public.memory_alert_confirmable(a,order_a);
  assert not public.memory_notifications(a,seal);
  perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',b,'session_id',b))::text,true);
  assert not public.memory_alert_confirmable(b,order_a);
  order_b := public.memory_alert_order(b,seal,'ja');
  perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',c,'session_id',c))::text,true);
  order_c := public.memory_alert_order(c,seal,'en');
  reset role;

  set local role service_role;
  assert not public.memory_alert_settle(order_a,b,990,'key-a');
  assert not public.memory_alert_settle(order_a,a,1,'key-a');
  assert not public.memory_alert_settle(order_a,a,990,'');
  assert public.memory_alert_settle(order_a,a,990,'key-a');
  assert not public.memory_alert_settle(order_a,a,990,'different');
  assert not public.memory_alert_settle(order_b,b,990,'key-a');
  reset role;
  assert not exists (select from memory_private.take_mail());
  set local role authenticated;
  perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',a,'session_id',a))::text,true);
  assert public.memory_alert_status(a,seal) = 'active';
  assert public.memory_alert_confirmable(a,order_a);
  assert public.memory_notifications(a,seal);
  assert not public.memory_notifications(a,seal,false);
  reset role;
  assert public.memory_alert_settle(order_a,a,990,'key-a');
  insert into memory_private.rooms(first_id,second_id) values (a,b);
  update memory_private.a_facts set paired=true where owner_id in (a,b);
  assert not exists (select from memory_private.take_mail());

  set local role authenticated;
  assert public.memory_alert_status(a,seal) = 'paused';
  perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',b,'session_id',b))::text,true);
  assert public.memory_alert_status(b,seal) = 'unavailable';
  begin
    perform public.memory_alert_order(b,seal,'ko');
    raise exception 'Purchased after matching';
  exception when insufficient_privilege then null; end;
  assert public.memory_alert_confirmable(b,order_b);
  reset role;
  assert public.memory_alert_settle(order_b,b,990,'key-b');

  update public.memory_schedule set mail_enabled=false;
  assert not exists (select from memory_private.take_mail());
  update public.memory_schedule set mail_enabled=true;
  update auth.users set email_confirmed_at=null where id=b;
  assert not exists (select from memory_private.take_mail());
  update auth.users set email_confirmed_at=now() where id=b;
  begin
    assert (select recipient=b||'@example.invalid' and language='ja' from memory_private.take_mail());
    raise exception sqlstate 'ZX001';
  exception when sqlstate 'ZX001' then null; end;
  assert (select recipient=b||'@example.invalid' from memory_private.take_mail());
  update memory_private.rooms set first_yes=true, second_yes=true;
  assert not exists (select from memory_private.take_mail());
  set local role authenticated;
  assert public.memory_alert_status(b,seal) = 'sent';
  begin
    perform public.memory_notifications(b,seal,true,'ja');
    raise exception 'Sent alert reactivated';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',a,'session_id',a))::text,true);
  assert public.memory_notifications(a,seal,true,'ko');
  reset role;
  delete from auth.identities where user_id=a;
  assert not exists (select from memory_private.take_mail());
  insert into auth.identities(user_id,provider,provider_id,identity_data)
    values (a,'google',a::text,jsonb_build_object('sub',a,'email',a||'@example.invalid'));
  update memory_private.rooms set closed=true;
  assert not exists (select from memory_private.take_mail());
  update memory_private.rooms set closed=false;
  update public.memory_schedule set expires_at=now(), opens_at=now()-interval '1 second', closes_at=now()-interval '1 second';
  assert not exists (select from memory_private.take_mail());
  update public.memory_schedule set expires_at=now()+interval '1 day';
  assert (select recipient=a||'@example.invalid' from memory_private.take_mail());
  assert not exists (select from memory_private.take_mail());
  update public.memory_schedule set closes_at=now()+interval '1 hour', opens_at=now()+interval '2 hours';
  update memory_private.a_facts set paired=true where owner_id=c;
  set local role authenticated;
  perform set_config('request.jwt.claims', (google || jsonb_build_object('sub',c,'session_id',c))::text,true);
  assert public.memory_alert_status(c,seal) = 'unavailable';
  assert not public.memory_alert_confirmable(c,order_c);
  reset role;
  delete from public.memory_letters;
  assert not exists (select from memory_private.mail_preferences);
  assert not public.memory_alert_settle(order_c,c,990,'key-c');
end;
$test$;
rollback;

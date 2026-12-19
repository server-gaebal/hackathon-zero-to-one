begin;
set local plpgsql.check_asserts = on;

do $test$
declare
  me uuid := gen_random_uuid();
  other_account uuid := gen_random_uuid();
  session_id uuid := gen_random_uuid();
  claims jsonb := jsonb_build_object('sub',me,'session_id',session_id,'app_metadata','{"provider":"google"}'::jsonb);
begin
  assert not has_function_privilege('anon','public.memory_profile_gender(uuid)','execute');
  assert not has_function_privilege('anon','public.set_memory_profile_gender(uuid,text)','execute');
  assert not has_table_privilege('authenticated','memory_private.profile_genders','select,insert,update,delete');
  assert not has_table_privilege('anon','memory_private.profile_genders','select,insert,update,delete');

  insert into auth.users(id) values(me),(other_account);
  insert into auth.sessions(id,user_id,created_at) values(session_id,me,now());
  perform set_config('request.jwt.claim.sub','',true);
  perform set_config('request.jwt.claims',claims::text,true);
  set local role authenticated;

  assert public.memory_profile_gender(me) is null;
  assert public.set_memory_profile_gender(me,'male') = 'male';
  assert public.memory_profile_gender(me) = 'male';
  assert public.set_memory_profile_gender(me,'female') = 'female';
  begin
    perform public.set_memory_profile_gender(me,'unknown');
    raise exception 'Unsupported choice accepted';
  exception when invalid_parameter_value then null;
  end;
  assert public.memory_profile_gender(me) = 'female';
  begin
    perform public.memory_profile_gender(other_account);
    raise exception 'Read accepted for a different account';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_memory_profile_gender(other_account,'male');
    raise exception 'Update accepted for a different account';
  exception when insufficient_privilege then null;
  end;
  assert public.set_memory_profile_gender(me,null) is null;
  assert public.memory_profile_gender(me) is null;
  assert public.set_memory_profile_gender(me,'female') = 'female';

  perform set_config('request.jwt.claims',(claims - 'app_metadata')::text,true);
  begin
    perform public.memory_profile_gender(me);
    raise exception 'Missing Google identity accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims',claims::text,true);
  reset role;
  delete from auth.sessions where id=session_id;
  set local role authenticated;
  begin
    perform public.set_memory_profile_gender(me,null);
    raise exception 'Revoked session changed the profile';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.memory_profile_gender(me);
    raise exception 'Revoked session read the profile';
  exception when insufficient_privilege then null;
  end;
  reset role;
  insert into auth.sessions(id,user_id,created_at) values(session_id,me,now());
  set local role authenticated;
  assert public.memory_profile_gender(me) = 'female';
  perform public.delete_my_account(me);
  reset role;
  assert not exists(select from memory_private.profile_genders where owner_id=me);
end;
$test$;
rollback;

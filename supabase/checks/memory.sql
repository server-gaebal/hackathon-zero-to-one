begin;
set local plpgsql.check_asserts = on;

do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  d uuid := gen_random_uuid();
  e uuid := gen_random_uuid();
  f uuid := gen_random_uuid();
  person uuid;
  answers_a jsonb := '{"year":"recent", "season":"fall", "place":"park", "scene":"rain"}';
  pair_id uuid;
begin
  if exists (select from public.memory_schedule) or exists (select from public.memory_letters) then
    raise exception 'Run this check only on an empty memory schema';
  end if;
  assert public.memory_config() ->> 'state' = 'disabled';
  assert not has_table_privilege('anon','public.memory_letters','SELECT');
  assert not has_function_privilege('anon','public.memory_room(text,uuid,text)','EXECUTE');
  assert not has_function_privilege('authenticated','memory_private.assign_pairs()','EXECUTE');
  assert not has_table_privilege('authenticated','memory_private.rooms','SELECT');
  assert not has_column_privilege('authenticated','public.memory_letters','owner_id','INSERT');

  insert into auth.users(id) values (a),(b),(c),(d),(e),(f),(outsider);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin
    insert into public.memory_letters(answers,adult,processing,reconnect)
      values (answers_a,true,true,true);
    raise exception 'Registration allowed without schedule';
  exception when insufficient_privilege then null;
  end;
  reset role;
  insert into public.memory_schedule(closes_at, opens_at, expires_at)
    values (now() + interval '1 hour', now() + interval '1 day', now() + interval '2 days');
  set local role anon;
  assert public.memory_config() ->> 'state' = 'collecting';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin
    insert into public.memory_letters(answers,adult,processing,reconnect)
      values (answers_a,true,false,true);
    raise exception 'Missing consent allowed';
  exception when check_violation then null;
  end;
  begin
    insert into public.memory_letters(answers,adult,processing,reconnect)
      values (answers_a || '{"extra":"not allowed"}',true,true,true);
    raise exception 'Free text allowed';
  exception when insufficient_privilege then null;
  end;
  assert not memory_private.valid_choices(answers_a - 'year',public.memory_config()->'questions');
  assert not memory_private.valid_choices(answers_a || '{"year":"anything"}', public.memory_config()->'questions');
  foreach person in array array[a,b,c,d,e,f,outsider] loop
    perform set_config('request.jwt.claim.sub',person::text,true);
    insert into public.memory_letters(answers,adult,processing,reconnect)
      values (case when person in (a,b) then answers_a
                   when person in (c,d) then answers_a || '{"place":"shop"}'
                   else answers_a || '{"place":"cafe"}' end,true,true,true);
    assert (select count(*) = 1 from public.memory_letters);
  end loop;
  reset role;
  perform memory_private.purge_expired();
  assert (select count(*) = 7 from public.memory_letters);
  assert memory_private.valid_choices('{"theme":"pine","day":"night"}',
    '{"theme":["pine","snow"],"day":["night"]}');
  assert memory_private.assign_pairs() = 0;
  update public.memory_schedule set closes_at = now() - interval '2 hours';
  assert memory_private.assign_pairs() = 2;
  assert memory_private.assign_pairs() = 0;
  assert public.memory_config() ->> 'state' = 'sealed';
  select id into strict pair_id from memory_private.rooms where a in (first_id,second_id);

  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin
    insert into public.memory_letters(answers,adult,processing,reconnect)
      values (answers_a,true,true,true);
    raise exception 'Late registration allowed';
  exception when insufficient_privilege then null;
  end;
  assert public.memory_room('accept',pair_id) = '{"state":"unavailable"}'::jsonb;
  reset role;
  update public.memory_schedule set opens_at = now() - interval '1 hour';

  set local role authenticated;
  assert public.memory_config() ->> 'state' = 'open';
  assert public.memory_room() = jsonb_build_object('state','candidate','room',pair_id);
  assert public.memory_room('accept',gen_random_uuid())->>'state' = 'unavailable';
  assert public.memory_room('accept',pair_id)->>'state' = 'waiting';
  assert public.memory_room('accept',pair_id)->>'state' = 'waiting';
  begin
    perform public.memory_room('send',pair_id,'hello');
    raise exception 'Unilateral connection allowed';
  exception when raise_exception then
    if sqlerrm <> 'Message unavailable' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',b::text,true);
  assert public.memory_room()->>'state' = 'candidate';
  assert public.memory_room('accept',pair_id)->>'state' = 'connected';
  begin
    perform public.memory_room('send',pair_id,'custom');
    raise exception 'Unlisted preset allowed';
  exception when raise_exception then
    if sqlerrm <> 'Message unavailable' then raise; end if;
  end;
  assert public.memory_room('send',pair_id,'hello')->'messages' = '[{"mine":true,"code":"hello"}]'::jsonb;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  assert public.memory_room('send',pair_id,'hello')->>'state' = 'unavailable';
  delete from public.memory_letters where owner_id = a;
  assert not found;

  perform set_config('request.jwt.claim.sub',a::text,true);
  assert public.memory_room()->'messages' = '[{"mine":false,"code":"hello"}]'::jsonb;
  reset role;
  update public.memory_schedule set expires_at = now() - interval '1 minute';
  set local role authenticated;
  assert public.memory_config()->>'state' = 'expired';
  assert public.memory_room() = '{"state":"unavailable"}'::jsonb;
  assert public.memory_room('send',pair_id,'hello')->>'state' = 'unavailable';
  reset role;
  update public.memory_schedule set expires_at = now() + interval '1 day';
  set local role authenticated;
  assert public.memory_room()->>'state' = 'connected';
  assert public.memory_room('block',pair_id)->>'state' = 'unavailable';
  reset role;
  assert (select messages = '[]'::jsonb and closed from memory_private.rooms where id = pair_id);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',b::text,true);
  assert public.memory_room('accept',pair_id)->>'state' = 'unavailable';
  delete from public.memory_letters where owner_id = b;
  reset role;
  assert not exists (select from memory_private.rooms where id = pair_id);

  set local role authenticated;
  perform set_config('request.jwt.claim.sub',c::text,true);
  assert public.memory_room('report',(public.memory_room()->>'room')::uuid,'wrong_match')->>'state' = 'unavailable';
  reset role;
  assert (select count(*) = 1 from memory_private.reports);
  assert memory_private.assign_pairs() = 0;
  update public.memory_schedule set expires_at = now() - interval '1 minute';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  assert public.memory_room()->>'state' = 'unavailable';
  assert not exists (select from public.memory_letters);
  reset role;
  perform memory_private.purge_expired();
  assert not exists (select from public.memory_letters);
  assert not exists (select from memory_private.rooms);
  assert not exists (select from memory_private.reports);
end;
$test$;
rollback;

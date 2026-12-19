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
  g uuid := gen_random_uuid();
  h uuid := gen_random_uuid();
  person uuid;
  payload jsonb;
  summary jsonb;
  answers_a jsonb := '{
    "type":"A",
    "self":{"name":"김가람","birthday":"12-25","occupation":{"type":"student","name":"가상학교"}},
    "partner":{"name":"이봄날","occupation":{"type":"job","name":"작가"},"ageRelation":"older","birthday":"02-29"},
    "meetingPlace":{"type":"cafe","detail":"가상점"},
    "relationship":{"startedAt":"2023-04-12","durationYears":1,"durationMonths":2}
  }';
  answers_b jsonb := answers_a || jsonb_build_object(
    'self', (answers_a->'partner') - 'ageRelation',
    'partner', (answers_a->'self') || '{"ageRelation":"younger","birthday":"12-25"}'::jsonb
  );
  pair_id uuid;
  x memory_private.a_facts;
  y memory_private.a_facts;
begin
  if exists (select from public.memory_schedule) or exists (select from public.memory_letters) then
    raise exception 'Run this check only on an empty memory schema';
  end if;
  assert public.memory_config() ->> 'state' = 'disabled';
  assert not has_table_privilege('anon','public.memory_letters','SELECT');
  assert not has_function_privilege('anon','public.memory_room(text,uuid,text)','EXECUTE');
  assert not has_function_privilege('authenticated','memory_private.assign_pairs()','EXECUTE');
  assert not has_table_privilege('authenticated','memory_private.rooms','SELECT');
  assert not has_table_privilege('authenticated','memory_private.match_key','SELECT');
  assert not has_table_privilege('authenticated','memory_private.a_facts','SELECT');
  assert not has_any_column_privilege('authenticated','public.memory_letters','INSERT');
  assert not has_function_privilege('anon','public.seal_memory(jsonb,boolean,boolean,boolean)','EXECUTE');

  insert into auth.users(id) values (a),(b),(c),(d),(e),(f),(outsider),(g),(h);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin
    perform public.seal_memory(answers_a,true,true,true);
    raise exception 'Registration allowed without schedule';
  exception when insufficient_privilege then null;
  end;
  reset role;
  insert into public.memory_schedule(closes_at, opens_at, expires_at)
    values (now() + interval '1 hour', now() + interval '1 day', now() + interval '2 days');
  set local role anon;
  assert public.memory_config() ->> 'state' = 'collecting';
  assert public.memory_config() #>> '{questions,type}' = 'A';
  assert public.memory_config() #> '{questions,placeTypes}' ? 'cafe';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin
    perform public.seal_memory(answers_a,true,false,true);
    raise exception 'Missing consent allowed';
  exception when invalid_parameter_value then null;
  end;
  foreach payload in array array[
    answers_a #- '{self,name}',
    answers_a #- '{self,birthday}',
    answers_a #- '{partner,birthday}',
    jsonb_set(answers_a,'{self,birthday}','"1997-12-25"'),
    jsonb_set(answers_a,'{self,birthday}','"04-31"'),
    jsonb_set(answers_a,'{self,occupation,name}','" "'),
    jsonb_set(answers_a,'{relationship,durationYears}','null'),
    answers_a #- '{self,occupation,name}',
    jsonb_set(answers_a,'{partner,occupation,name}','"  "'),
    answers_a #- '{meetingPlace,detail}',
    jsonb_set(answers_a,'{partner,ageRelation}','"unknown"'),
    jsonb_set(answers_a,'{relationship,startedAt}','"2023-02-29"'),
    jsonb_set(answers_a,'{relationship,durationMonths}','12'),
    jsonb_set(answers_a,'{partner,birthday}','"02-30"'),
    answers_a || '{"extra":"not allowed"}',
    jsonb_set(answers_a,'{self,extra}','true')
  ] loop
    begin
      perform public.seal_memory(payload,true,true,true);
      raise exception 'Invalid input accepted';
    exception when invalid_parameter_value then null;
    end;
  end loop;
  for person, payload in values
    (a, answers_a), (b, answers_b),
    (c, jsonb_set(answers_a,'{partner,ageRelation}','"same"')),
    (d, jsonb_set(answers_b,'{partner,ageRelation}','"same"')),
    (e, jsonb_set(answers_a,'{meetingPlace,type}','"park"')),
    (f, jsonb_set(answers_b,'{meetingPlace,type}','"park"')),
    (outsider, jsonb_set(answers_b,'{meetingPlace,type}','"park"')),
    (g, jsonb_set(answers_a,'{meetingPlace,detail}','"다른점"')),
    (h, jsonb_set(jsonb_set(answers_b,'{meetingPlace,detail}','"다른점"'),'{partner,ageRelation}','"older"'))
  loop
    -- Separate the four cohorts by date so only e/f/outsider compete.
    if person in (c,d) then
      payload := jsonb_set(payload,'{relationship,startedAt}','"2022-05"');
    elsif person in (e,f,outsider) then
      payload := jsonb_set(payload,'{relationship,startedAt}','"2021-06-01"');
      if person = outsider then
        -- A reciprocal rival still blocks e/f even with zero matching birthdays.
        payload := jsonb_set(payload,'{self,birthday}','"01-01"');
        payload := jsonb_set(payload,'{partner,birthday}','"01-02"');
      end if;
    elsif person in (g,h) then
      payload := jsonb_set(payload,'{relationship,startedAt}','"2020-06-01"');
    elsif person = b then
      payload := jsonb_set(payload,'{relationship,startedAt}','"2023-04-15"');
      payload := jsonb_set(payload,'{relationship,durationMonths}','3');
    end if;
    perform set_config('request.jwt.claim.sub',person::text,true);
    perform public.seal_memory(payload,true,true,true);
    select answers into strict summary from public.memory_letters;
    assert summary::text !~ '김가람|이봄날|작가|가상학교|가상점|다른점|birthday|12-25|02-29';
    if person = a then
      assert summary #>> '{self,name}' = '김**';
      assert summary #>> '{partner,name}' = '이**';
    end if;
  end loop;
  reset role;
  perform memory_private.purge_expired();
  assert (select count(*) = 9 from public.memory_letters);
  select * into strict x from memory_private.a_facts where owner_id = a;
  select * into strict y from memory_private.a_facts where owner_id = b;
  assert x.self_birth = y.partner_birth and x.partner_birth = y.self_birth;
  assert x.duration_months = 14 and x.started_at = date '2023-04-12';
  assert memory_private.red_score(x,y) = 97.8;
  y.started_at := x.started_at;
  y.duration_months := x.duration_months;
  assert memory_private.red_score(x,y) = 100;
  y.self_birth := x.self_birth;
  assert memory_private.red_score(x,y) = 85;
  y.partner_birth := x.partner_birth;
  assert memory_private.red_score(x,y) = 70;
  y.duration_months := null;
  assert memory_private.red_score(x,y) = 65;
  assert not has_function_privilege('authenticated',
    'memory_private.red_score(memory_private.a_facts,memory_private.a_facts)','EXECUTE');
  assert memory_private.assign_pairs() = 0;
  update public.memory_schedule set closes_at = now() - interval '2 hours';
  assert memory_private.assign_pairs() = 2;
  assert memory_private.assign_pairs() = 0;
  assert public.memory_config() ->> 'state' = 'sealed';
  select id into strict pair_id from memory_private.rooms where a in (first_id,second_id) and b in (first_id,second_id);
  assert exists (select from memory_private.rooms where c in (first_id,second_id) and d in (first_id,second_id));
  assert (select count(*) = 2 from memory_private.rooms);

  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  begin
    perform public.seal_memory(answers_a,true,true,true);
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
  assert not exists (select from memory_private.a_facts where owner_id = b);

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
  assert not exists (select from memory_private.a_facts);
end;
$test$;
rollback;

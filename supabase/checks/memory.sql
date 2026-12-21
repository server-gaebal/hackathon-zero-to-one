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
  late_duplicate uuid := gen_random_uuid();
  different_date uuid := gen_random_uuid();
  different_duration uuid := gen_random_uuid();
  ambiguous uuid := gen_random_uuid();
  different_role uuid := gen_random_uuid();
  different_name uuid := gen_random_uuid();
  different_place uuid := gen_random_uuid();
  gap_a uuid := gen_random_uuid();
  gap_b uuid := gen_random_uuid();
  gap_c uuid := gen_random_uuid();
  gap_d uuid := gen_random_uuid();
  person uuid;
  payload jsonb;
  summary jsonb;
  answers_a jsonb := '{
    "type":"A",
    "self":{"name":"김가람","occupation":{"type":"student"}},
    "partner":{"name":"이봄날","occupation":{"type":"job"},"ageRelation":"older"},
    "meetingPlace":{"type":"cafe"},
    "relationship":{"startedAt":"2023-04","durationYears":1,"durationMonths":2}
  }';
  answers_b jsonb := answers_a || jsonb_build_object(
    'self', (answers_a->'partner') - 'ageRelation',
    'partner', (answers_a->'self') || '{"ageRelation":"younger"}'::jsonb
  );
  google jsonb := '{"app_metadata":{"provider":"google"}}';
  pair_id uuid;
begin
  if exists (select from public.memory_schedule) or exists (select from public.memory_letters) then
    raise exception 'Run this check only on an empty memory schema';
  end if;
  assert public.memory_config() ->> 'state' = 'disabled';
  assert not has_table_privilege('anon','public.memory_letters','SELECT');
  assert not has_function_privilege('anon','public.memory_room(text,uuid,text)','EXECUTE');
  assert to_regprocedure('memory_private.assign_pairs()') is null;
  assert not exists (select from cron.job where jobname = 'merry-post-match');
  assert to_regprocedure('memory_private.pair_group(bytea,bytea,bytea)') is null;
  assert not has_function_privilege('authenticated','memory_private.match_sealed_letter()','EXECUTE');
  assert not has_table_privilege('authenticated','memory_private.rooms','SELECT');
  assert not has_table_privilege('authenticated','memory_private.reports','SELECT');
  assert not has_table_privilege('authenticated','memory_private.action_limits','SELECT');
  assert not has_table_privilege('authenticated','memory_private.match_key','SELECT');
  assert not has_table_privilege('authenticated','memory_private.a_facts','SELECT');
  assert not has_any_column_privilege('authenticated','public.memory_letters','INSERT');
  assert not has_function_privilege('anon','public.seal_memory(jsonb,boolean,boolean,boolean)','EXECUTE');

  foreach person in array array[a,b,c,d,e,f,outsider,g,h,late_duplicate,different_date,different_duration,
    ambiguous,different_role,different_name,different_place,gap_a,gap_b,gap_c,gap_d] loop
    insert into auth.users(id) values (person);
    insert into auth.sessions(id,user_id,created_at) values(person,person,now());
  end loop;
  perform set_config('request.jwt.claim.sub','',true);
  set local role authenticated;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',a,'session_id',a))::text,true);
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
  assert public.memory_config() #> '{questions,ageGapMax}' is null;
  assert public.memory_config() #> '{questions,matchVersion}' = '2'::jsonb;
  assert public.memory_config() #> '{questions,placeTypes}' ? 'introduction';
  assert public.memory_config() #>> '{questions,type}' = 'A';
  assert public.memory_config() #> '{questions,placeTypes}' ? 'cafe';
  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',a)::text,true);
  begin
    perform public.seal_memory(answers_a,true,true,true);
    raise exception 'Missing Google provider accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',a,'session_id',a))::text,true);
  begin
    perform public.seal_memory(answers_a,true,false,true);
    raise exception 'Missing consent allowed';
  exception when invalid_parameter_value then null;
  end;
  foreach payload in array array[
    jsonb_set(answers_a,'{partner,ageGap}','2'),
    answers_a #- '{self,name}',
    answers_a #- '{self,occupation,type}',
    jsonb_set(answers_a,'{partner,occupation,name}','"작가"'),
    jsonb_set(answers_a,'{partner,occupation,type}','"unknown"'),
    jsonb_set(answers_a,'{meetingPlace,detail}','"가상점"'),
    jsonb_set(answers_a,'{meetingPlace,type}','"unknown"'),
    jsonb_set(answers_a,'{relationship,startedAt}','"2023-01-01"'),
    jsonb_set(answers_a,'{relationship,startedAt}','"2023-13"'),
    jsonb_set(answers_a,'{relationship,startedAt}','"0000-11"'),
    jsonb_set(answers_a,'{relationship,startedAt}','"9999-01"'),
    jsonb_set(answers_a,'{partner,ageRelation}','"unknown"'),
    jsonb_set(answers_a,'{relationship,startedAt}','"2023-02-29"'),
    jsonb_set(answers_a,'{relationship,durationMonths}','12'),
    jsonb_set(answers_a,'{partner,birthday}','"02-29"'),
    answers_a || '{"extra":"not allowed"}',
    jsonb_set(answers_a,'{self,extra}','true')
  ] loop
    begin
      perform public.seal_memory(payload,true,true,true);
      raise exception 'Invalid input accepted';
    exception when invalid_parameter_value then null;
    end;
  end loop;
  for i in 1..3 loop
    perform public.seal_memory(answers_a,true,true,true);
    delete from public.memory_letters;
  end loop;
  begin
    perform public.seal_memory(answers_a,true,true,true);
    raise exception 'Repeated seals allowed';
  exception when raise_exception then
    if sqlerrm <> 'Rate limit exceeded' then raise; end if;
  end;
  reset role;
  update memory_private.action_limits set started_at = now() - interval '2 minutes' where owner_id = a;
  perform memory_private.purge_expired();
  assert not exists (select from memory_private.action_limits where owner_id = a);
  set local role authenticated;
  for person, payload in values
    (a, answers_a),
    -- Each near miss is otherwise a valid reciprocal letter for a.
    (different_date, jsonb_set(answers_b,'{relationship,startedAt}','"2023-05"')),
    (different_duration, jsonb_set(answers_b,'{relationship,durationMonths}','5')),
    (different_role, jsonb_set(answers_b,'{partner,occupation,type}','"job"')),
    (different_name, jsonb_set(answers_b,'{partner,name}','"김가연"')),
    (different_place, jsonb_set(answers_b,'{meetingPlace,type}','"other"')),
    (b, answers_b),
    -- 11 vs 13 months matches. 14 vs 11 does not.
    (gap_a, answers_a || '{"meetingPlace":{"type":"introduction"},"relationship":{"startedAt":"2023-04","durationYears":0,"durationMonths":11}}'::jsonb),
    (gap_b, answers_b || '{"meetingPlace":{"type":"introduction"},"relationship":{"startedAt":"2023-04","durationYears":1,"durationMonths":1}}'::jsonb),
    (gap_c, jsonb_set(answers_a,'{meetingPlace,type}','"school"')),
    (gap_d, answers_b || '{"meetingPlace":{"type":"school"},"relationship":{"startedAt":"2023-04","durationYears":0,"durationMonths":11}}'::jsonb),
    -- A later duplicate cannot displace a previously created pair.
    (late_duplicate, answers_b),
    -- The same tolerance applies when the second duration is shorter.
    (c, jsonb_set(answers_a,'{partner,ageRelation}','"same"')),
    (d, jsonb_set(jsonb_set(answers_b,'{partner,ageRelation}','"same"'),'{relationship,durationMonths}','0')),
    -- Two identical sides arrive first. The third letter must not break the tie.
    (f, jsonb_set(answers_b,'{meetingPlace,type}','"park"')),
    (outsider, jsonb_set(answers_b,'{meetingPlace,type}','"park"')),
    (e, jsonb_set(answers_a,'{meetingPlace,type}','"park"')),
    -- The new letter sees only e, but e has multiple eligible partners.
    (ambiguous, jsonb_set(jsonb_set(answers_b,'{meetingPlace,type}','"park"'),'{relationship,durationMonths}','4')),
    (g, jsonb_set(answers_a,'{meetingPlace,type}','"online"')),
    (h, jsonb_set(jsonb_set(answers_b,'{meetingPlace,type}','"online"'),'{partner,ageRelation}','"older"'))
  loop
    perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',person,'session_id',person))::text,true);
    perform public.seal_memory(payload,true,true,true);
    select answers into strict summary from public.memory_letters;
    assert summary->'matchVersion' = '2'::jsonb;
    assert summary::text !~ 'ageGap|김가람|이봄날|occupation|duration|startedAt|detail';
    if person = a then
      assert public.memory_room() = '{"state":"unavailable"}'::jsonb;
      assert summary #>> '{self,name}' = '김**';
      assert summary #>> '{partner,name}' = '이**';
      assert summary #>> '{meetingPlace,type}' = 'cafe';
      assert (select consent_version = '2026-12-21' and adult and processing and reconnect
              from public.memory_letters);
    elsif person = b then
      assert public.memory_config()->>'state' = 'collecting';
      assert public.memory_room()->>'state' = 'candidate';
      pair_id := (public.memory_room()->>'room')::uuid;
    end if;
  end loop;
  reset role;
  perform memory_private.purge_expired();
  assert (select count(*) = 20 from public.memory_letters);
  assert (select bool_and(to_jsonb(fact) - array['owner_id','self_token','partner_token','place_token','paired','duration_tokens'] = '{}')
          from memory_private.a_facts fact);
  assert exists (select from memory_private.rooms where id = pair_id
    and a in (first_id,second_id) and b in (first_id,second_id));
  assert exists (select from memory_private.rooms where c in (first_id,second_id) and d in (first_id,second_id));
  assert exists (select from memory_private.rooms where gap_a in (first_id,second_id) and gap_b in (first_id,second_id));
  assert (select count(*) = 3 from memory_private.rooms);

  set local role authenticated;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',a,'session_id',a))::text,true);
  assert public.memory_config() ->> 'state' = 'collecting';
  assert public.memory_room() = jsonb_build_object('state','candidate','room',pair_id);
  reset role;
  update auth.sessions set not_after = now() - interval '1 minute' where id = a;
  set local role authenticated;
  assert not exists (select from public.memory_letters);
  delete from public.memory_letters where owner_id = a;
  assert not found;
  begin
    perform public.memory_room('accept',pair_id);
    raise exception 'Expired session could join room';
  exception when insufficient_privilege then null;
  end;
  reset role;
  update auth.sessions set not_after = null where id = a;
  set local role authenticated;
  assert exists (select from public.memory_letters where owner_id = a);
  assert public.memory_room('accept',gen_random_uuid())->>'state' = 'unavailable';
  assert public.memory_room('accept',pair_id)->>'state' = 'waiting';
  assert public.memory_room('accept',pair_id)->>'state' = 'waiting';
  begin
    perform public.memory_room('send',pair_id,'hello');
    raise exception 'Unilateral connection allowed';
  exception when raise_exception then
    if sqlerrm <> 'Message unavailable' then raise; end if;
  end;

  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',b,'session_id',b))::text,true);
  assert public.memory_room()->>'state' = 'candidate';
  assert public.memory_room('accept',pair_id)->>'state' = 'connected';
  begin
    perform public.memory_room('send',pair_id,'custom');
    raise exception 'Unlisted preset allowed';
  exception when raise_exception then
    if sqlerrm <> 'Message unavailable' then raise; end if;
  end;
  assert public.memory_room('send',pair_id,'hello')->'messages' = '[{"mine":true,"code":"hello"}]'::jsonb;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',outsider,'session_id',outsider))::text,true);
  assert public.memory_room('send',pair_id,'hello')->>'state' = 'unavailable';
  delete from public.memory_letters where owner_id = a;
  assert not found;

  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',a,'session_id',a))::text,true);
  assert public.memory_room()->'messages' = '[{"mine":false,"code":"hello"}]'::jsonb;
  reset role;
  update public.memory_schedule set closes_at = now() - interval '2 hours';
  set local role authenticated;
  assert public.memory_config()->>'state' = 'open';
  assert public.memory_room()->>'state' = 'connected';
  begin
    perform public.seal_memory(answers_a,true,true,true);
    raise exception 'Late registration allowed';
  exception when insufficient_privilege then null;
  end;
  reset role;
  update public.memory_schedule set opens_at = now() - interval '1 hour', expires_at = now() - interval '1 minute';
  set local role authenticated;
  assert public.memory_config()->>'state' = 'expired';
  assert public.memory_room() = '{"state":"unavailable"}'::jsonb;
  assert public.memory_room('send',pair_id,'hello')->>'state' = 'unavailable';
  reset role;
  update public.memory_schedule set closes_at = now() + interval '1 hour',
    opens_at = now() + interval '2 hours', expires_at = now() + interval '1 day';
  set local role authenticated;
  assert public.memory_room()->>'state' = 'connected';
  assert public.memory_room('send',pair_id,'text:잘 지냈어? 🎄')->'messages'
    = '[{"mine":false,"code":"hello"},{"mine":true,"code":"text:잘 지냈어? 🎄"}]'::jsonb;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',b,'session_id',b))::text,true);
  assert public.memory_room()->'messages'
    = '[{"mine":true,"code":"hello"},{"mine":false,"code":"text:잘 지냈어? 🎄"}]'::jsonb;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',a,'session_id',a))::text,true);
  -- The reply above used the first of the ten allowed messages.
  for i in 1..9 loop
    assert public.memory_room('send',pair_id,'thanks')->>'state' = 'connected';
  end loop;
  begin
    perform public.memory_room('send',pair_id,'thanks');
    raise exception 'Excessive messages allowed';
  exception when raise_exception then
    if sqlerrm <> 'Rate limit exceeded' then raise; end if;
  end;
  assert public.memory_room('block',pair_id)->>'state' = 'unavailable';
  reset role;
  assert (select messages = '[]'::jsonb and closed from memory_private.rooms where id = pair_id);
  set local role authenticated;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',late_duplicate,'session_id',late_duplicate))::text,true);
  assert public.memory_room()->>'state' = 'unavailable';
  delete from public.memory_letters where owner_id = late_duplicate;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',b,'session_id',b))::text,true);
  assert public.memory_room() = '{"state":"unavailable"}'::jsonb;
  assert public.memory_room('send',pair_id,'hello') = '{"state":"unavailable"}'::jsonb;
  assert public.memory_room('accept',pair_id)->>'state' = 'unavailable';
  delete from public.memory_letters where owner_id = b;
  -- Withdrawing and re-sealing cannot reconnect to the other person's old letter.
  perform public.seal_memory(answers_b,true,true,true);
  assert public.memory_room()->>'state' = 'unavailable';
  delete from public.memory_letters where owner_id = b;
  reset role;
  assert not exists (select from memory_private.rooms where id = pair_id);
  assert not exists (select from memory_private.a_facts where owner_id = b);

  set local role authenticated;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',gap_a,'session_id',gap_a))::text,true);
  assert public.memory_room('reject',(public.memory_room()->>'room')::uuid)->>'state' = 'unavailable';
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',gap_b,'session_id',gap_b))::text,true);
  assert public.memory_room()->>'state' = 'unavailable';
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',c,'session_id',c))::text,true);
  assert public.memory_room('report',(public.memory_room()->>'room')::uuid,'wrong_match')
      = '{"state":"unavailable","reported":true}'::jsonb;
  assert public.memory_room()->>'state' = 'unavailable';
  reset role;
  assert (select count(*) = 1 from memory_private.reports where status = 'pending' and reason = 'wrong_match');
  update memory_private.reports set status = 'reviewed';
  assert found;
  update public.memory_schedule set closes_at = now() - interval '2 hours',
    opens_at = now() - interval '1 hour', expires_at = now() - interval '1 minute';
  set local role authenticated;
  perform set_config('request.jwt.claims',(google || jsonb_build_object('sub',a,'session_id',a))::text,true);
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

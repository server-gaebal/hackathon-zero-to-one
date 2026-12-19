-- Run on an empty season after structured_places. No data is retained.
begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  payload jsonb := '{
    "type":"A",
    "self":{"name":"김가람","birthday":"12-25","occupation":{"type":"student","name":"가상학교"}},
    "partner":{"name":"이봄날","occupation":{"type":"job","name":"작가"},"ageRelation":"older","birthday":"02-29"},
    "relationship":{"startedAt":"2023-04-12","durationYears":1,"durationMonths":2}
  }';
  place jsonb;
  uid uuid := gen_random_uuid();
  x memory_private.a_facts;
  y memory_private.a_facts;
  expected integer;
begin
  if exists (select from public.memory_schedule) or exists (select from public.memory_letters) then
    raise exception 'Run only on an empty memory schema';
  end if;
  assert not has_function_privilege('authenticated',
    'memory_private.place_score(memory_private.a_facts,memory_private.a_facts)','EXECUTE');
  insert into public.memory_schedule(closes_at, opens_at, expires_at)
    values (now()+interval '1 hour', now()+interval '2 hours', now()+interval '1 day');
  insert into auth.users(id) values (uid);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',uid::text,true);
  assert public.memory_config() #> '{questions,placeTypes}' ? 'bar';
  foreach place in array array[
    '{"type":"cafe","detail":"혼합","region":"홍대"}'::jsonb,
    '{"type":"cafe","name":"  "}'::jsonb,
    '{"type":"bar","branch":"역점"}'::jsonb,
    '{"type":"school","name":"학교"}'::jsonb,
    '{"type":"bar","region":null}'::jsonb,
    '{"type":"cafe","name":1}'::jsonb,
    '{"type":"bar","extra":"추가"}'::jsonb,
    jsonb_build_object('type','cafe','name',repeat('a',161))
  ] loop
    begin
      perform public.seal_memory(payload || jsonb_build_object('meetingPlace',place),true,true,true);
      raise exception 'Invalid structured place accepted';
    exception when invalid_parameter_value then null;
    end;
  end loop;
  perform public.seal_memory(payload || '{"meetingPlace":{"type":"cafe","region":"서울 홍대","name":"가상 CAFE","branch":"역점"}}'::jsonb,true,true,true);
  assert (select not (answers ? 'meetingPlace') and answers::text !~ '홍대|CAFE|역점' from public.memory_letters);
  reset role;
  select * into strict x from memory_private.a_facts where owner_id = uid;
  assert x.place_structured and x.place_region_token is not null and x.place_name_token is not null and x.place_branch_token is not null;
  for place, expected in values
    ('{"type":"cafe","region":"서울홍대","name":"가상cafe","branch":"역점"}'::jsonb,5),
    ('{"type":"cafe","region":"서울홍대","name":"가상cafe"}'::jsonb,5),
    ('{"type":"cafe","region":"서울홍대","name":"가상cafe","branch":"대학점"}'::jsonb,3),
    ('{"type":"cafe","region":"서울홍대","name":"다른집"}'::jsonb,3),
    ('{"type":"cafe","region":"서울홍대"}'::jsonb,3),
    ('{"type":"cafe","region":"서울강남","name":"가상cafe"}'::jsonb,1),
    ('{"type":"cafe","name":"가상cafe"}'::jsonb,1),
    ('{"type":"bar","region":"서울홍대"}'::jsonb,2),
    ('{"type":"bar","region":"서울홍대","name":"가상cafe"}'::jsonb,4),
    ('{"type":"other","region":"모름","name":"기억이 안 나요"}'::jsonb,0),
    ('{"type":"work"}'::jsonb,0),
    ('{"type":"restaurant"}'::jsonb,0),
    ('{"type":"cafe","detail":"가상CAFE"}'::jsonb,0)
  loop
    uid := gen_random_uuid();
    insert into auth.users(id) values (uid);
    set local role authenticated;
    perform set_config('request.jwt.claim.sub',uid::text,true);
    perform public.seal_memory(payload || jsonb_build_object('meetingPlace',place),true,true,true);
    reset role;
    select * into strict y from memory_private.a_facts where owner_id = uid;
    assert memory_private.place_score(x,y) = expected;
    assert memory_private.place_score(y,x) = expected;
    assert memory_private.red_score(x,x) - memory_private.red_score(x,y) = 5 - expected;
    if place->>'type' in ('other','work','restaurant') then
      assert memory_private.place_score(y,y) = 1;
    elsif place ? 'detail' then
      assert memory_private.place_score(y,y) = 5 and not y.place_structured;
    end if;
  end loop;
end;
$test$;
rollback;

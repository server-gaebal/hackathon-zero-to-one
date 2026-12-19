-- Deterministic regression fixture, not an estimate of real-world accuracy.
begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  uid uuid;
  n int;
  k int;
  mine jsonb;
  partner jsonb;
  left_person jsonb;
  right_person jsonb;
  started date;
  created int;
begin
  if exists (select from public.memory_schedule) or exists (select from public.memory_letters) then
    raise exception 'Run only on an empty memory schema';
  end if;
  insert into public.memory_schedule(closes_at, opens_at, expires_at)
    values (now()+interval '1 hour', now()+interval '2 hours', now()+interval '1 day');

  -- 400 pairs (1..800), then 100 competing and 100 independent submissions.
  for n in 1..1000 loop
    uid := lpad(n::text,32,'0')::uuid;
    insert into auth.users(id) values (uid);
    k := case when n <= 800 then (n+1)/2 else n-800 end;
    started := date '2018-01-01' + k*4;
    left_person := jsonb_build_object('name','김가' || chr(44032+k),'birthday','02-29',
      'occupation',jsonb_build_object('type','student','name','가상학교' || k));
    right_person := jsonb_build_object('name','이가' || chr(44032+k),'birthday','12-25',
      'occupation',jsonb_build_object('type','job','name','직업' || k));
    if n <= 800 and n%2 = 0 then
      mine := right_person;
      partner := left_person || '{"ageRelation":"younger"}'::jsonb;
      -- For 100 pairs tolerate both a date error and one incorrect birthday.
      if k between 101 and 200 then
        started := started + 7;
        partner := partner || '{"birthday":"02-28"}'::jsonb;
      end if;
      -- 50 score exactly 80, and 50 score 77 after a date error.
      if k between 201 and 300 then
        mine := mine || '{"birthday":"12-24"}'::jsonb;
        partner := partner || '{"birthday":"02-28"}'::jsonb;
        if k > 250 then started := started + 1; end if;
      end if;
      -- 50 exceed 80 but fail reciprocal name confirmation.
      if k between 301 and 350 then mine := mine || '{"name":"박다른"}'::jsonb; end if;
    else
      mine := left_person;
      partner := right_person || '{"ageRelation":"older"}'::jsonb;
      if n > 900 then started := started - 1000; end if;
    end if;
    set local role authenticated;
    perform set_config('request.jwt.claim.sub',uid::text,true);
    perform public.seal_memory(jsonb_build_object(
      'type','A','self',mine,'partner',partner,
      'meetingPlace',jsonb_build_object('type','school','detail','장소' || k),
      'relationship',jsonb_build_object('startedAt',started,'durationYears',1,'durationMonths',2)
    ), true,true,true);
    reset role;
  end loop;
  assert (select count(*) = 1000 from memory_private.a_facts);
  update public.memory_schedule set closes_at = now()-interval '1 hour';
  created := memory_private.assign_pairs();
  assert created = 200, format('Expected 200 rooms, got %s',created);
  for k in 1..400 loop
    assert (exists (select from memory_private.rooms
      where first_id = lpad((2*k-1)::text,32,'0')::uuid
        and second_id = lpad((2*k)::text,32,'0')::uuid))
      = (k between 101 and 250 or k > 350), format('Incorrect assignment for pair %s',k);
  end loop;
  assert memory_private.assign_pairs() = 0;
  raise notice '1000 letters, % expected pairs, no incorrect rooms', created;
end;
$test$;
rollback;

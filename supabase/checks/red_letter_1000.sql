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
      -- Both birthdays wrong, even with every other answer correct.
      if k between 201 and 300 then
        mine := mine || '{"birthday":"12-24"}'::jsonb;
        partner := partner || '{"birthday":"02-28"}'::jsonb;
        if k > 250 then started := started + 1; end if;
      end if;
      -- High score but failed reciprocal name confirmation.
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
  -- 351/352: both birthdays, 45 + 5 age + 4 date + 4 duration = 58 or 56.5.
  update memory_private.a_facts set self_role = partner_role, partner_role = self_role,
    place_token = self_token, started_at = started_at + 8,
    duration_months = duration_months + case when owner_id = lpad('702',32,'0')::uuid then 1 else 2 end
    where owner_id in (lpad('702',32,'0')::uuid,lpad('704',32,'0')::uuid);
  -- 353/354: one birthday, 30 + 30 roles + 7.2 date + 4 duration = 71.2 or 69.7.
  update memory_private.a_facts set self_birth = partner_birth, age_direction = 0,
    place_token = self_token, started_at = started_at + 7,
    duration_months = duration_months + case when owner_id = lpad('706',32,'0')::uuid then 1 else 2 end
    where owner_id in (lpad('706',32,'0')::uuid,lpad('708',32,'0')::uuid);
  -- Non-reciprocal distractors do not block a genuine pair.
  update memory_private.a_facts set self_token = partner_token
    where owner_id = lpad('801',32,'0')::uuid;
  update public.memory_schedule set closes_at = now()-interval '1 hour';
  created := memory_private.assign_pairs();
  assert created = 149, format('Expected 149 rooms, got %s',created);
  for k in 1..400 loop
    assert (exists (select from memory_private.rooms
      where first_id = lpad((2*k-1)::text,32,'0')::uuid
        and second_id = lpad((2*k)::text,32,'0')::uuid))
      = (k in (1,351,353) or k between 101 and 200 or k > 354), format('Incorrect assignment for pair %s',k);
  end loop;
  assert memory_private.assign_pairs() = 0;
  raise notice '1000 letters, % expected pairs, no incorrect rooms', created;
end;
$test$;
rollback;

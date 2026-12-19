begin;
set local plpgsql.check_asserts = on;

do $test$
declare
  query_vec extensions.vector := array[1,0] || array_fill(0, array[382]);
  zero_vec extensions.vector := array_fill(0, array[384]);
  short_vec extensions.vector := '[1,0]';
  matches text[];
begin
  assert not has_table_privilege('anon','memory_private.place_vectors','SELECT,INSERT,UPDATE,DELETE');
  assert not has_table_privilege('authenticated','memory_private.place_vectors','SELECT,INSERT,UPDATE,DELETE');
  assert not has_table_privilege('service_role','memory_private.place_vectors','SELECT,INSERT,UPDATE,DELETE');
  assert not has_function_privilege('service_role','public.search_place_vectors(extensions.vector)','EXECUTE');
  assert (select relrowsecurity from pg_class where oid = 'memory_private.place_vectors'::regclass);

  begin
    insert into memory_private.place_vectors values ('brand', '테스트', '영벡터', zero_vec);
    raise exception 'Accepted a zero vector';
  exception when check_violation then null;
  end;

  insert into memory_private.place_vectors(kind, label, alias, embedding) values
    ('building', '테스트건물', '원래이름', array[3,4] || array_fill(0, array[382])),
    ('building', '테스트건물', '다른표기', query_vec),
    ('region', '테스트건물', '지명', array[4,3] || array_fill(0, array[382]));
  insert into memory_private.place_vectors(kind, label, alias, embedding)
    select 'brand', '테스트지점' || n, '지점' || n, array[0,1] || array_fill(0, array[382])
    from generate_series(1,15) n;

  set local role anon;
  select array_agg(p.alias order by p.ord) into matches
    from public.search_place_vectors(query_vec) with ordinality p(kind,label,alias,similarity,ord);
  assert cardinality(matches) = 12;
  assert matches[1:2] = array['다른표기','지명'];
  assert not ('원래이름' = any(matches));
  assert not exists (select from public.search_place_vectors(null));
  assert not exists (select from public.search_place_vectors(zero_vec));
  assert not exists (select from public.search_place_vectors(short_vec));

  set local role authenticated;
  assert (select abs(p.similarity - 0.8) < 0.00001
    from public.search_place_vectors(query_vec) p
    where p.kind = 'region' and p.label = '테스트건물');
  reset role;
end;
$test$;
rollback;

begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  caller text;
begin
  foreach caller in array array['anon','authenticated','service_role'] loop
    assert not has_table_privilege(caller,'memory_private.place_vectors','SELECT,INSERT,UPDATE,DELETE');
    assert not has_function_privilege(caller,'public.search_place_vectors(extensions.vector)','EXECUTE');
  end loop;
  assert (select relrowsecurity from pg_class where oid = 'memory_private.place_vectors'::regclass);
end;
$test$;
rollback;

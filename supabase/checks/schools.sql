begin;
set local plpgsql.check_asserts = on;
do $test$
declare
  primary_school text;
  another_school text;
begin
  assert (select count(*) >= 13000 from memory_private.school_directory);
  assert not has_table_privilege('anon','memory_private.school_directory','SELECT');
  assert not has_table_privilege('authenticated','memory_private.school_directory','SELECT');
  set local role anon;
  assert (select match_name from public.search_schools(' 한 성 대 ') limit 1) = '한성대학교';
  assert (select name from public.search_schools('서울대') limit 1) = '서울대학교';
  assert (select name from public.search_schools('한성여고') limit 1) = '한성여자고등학교';
  assert (select name from public.search_schools('한양대 erica') limit 1) = '한양대학교(ERICA)';
  assert (select count(*) from public.search_schools('서울', max_results=>100)) = 20;
  assert (select count(*) from public.search_schools('서울')) = 8;
  assert not exists (select from public.search_schools('한'));
  assert not exists (select from public.search_schools('%_'));
  assert not exists (select from public.search_schools('한성대학교', '고등학교'));
  set local role authenticated;
  select match_name into strict primary_school from public.search_schools('가람초','초등학교','고양');
  select match_name into strict another_school from public.search_schools('가람초','초등학교','진주');
  assert primary_school <> another_school;
  assert primary_school = (select match_name from public.search_schools('가람초등학교', area=>'고양시') limit 1);
  reset role;
end;
$test$;
rollback;

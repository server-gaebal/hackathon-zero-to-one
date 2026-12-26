-- 배포 후 점검용입니다. 읽기만 하는 SELECT 한 문장이라 운영 DB의 SQL Editor에서 실행해도 됩니다.
-- 모든 줄의 ok가 true여야 합니다. "설정값" 줄은 detail을 눈으로 확인하세요.
with
roles(role) as (values ('anon'), ('authenticated'), ('service_role')),
expected_tables(name) as (values ('settings'), ('match_key'), ('marks'), ('ended'), ('rooms'), ('messages'),
  ('blocks'), ('reports'), ('orders'), ('alerts'), ('action_limits'), ('postcards'), ('postcard_flags'), ('postcard_server'),
  ('parted'), ('future_profiles'), ('future_votes'), ('future_lines'), ('insights')),
tables as (
  select c.oid, c.relname::text as name, c.relrowsecurity as rls
  from pg_class c where c.relnamespace = 'xauna_private'::regnamespace and c.relkind = 'r'
),
expected_grants(role, signature) as (values
  ('anon', 'xauna_config()'),
  ('anon', 'xauna_postcards(text,text,text,jsonb)'),
  ('authenticated', 'xauna_config()'),
  ('authenticated', 'xauna_dashboard()'),
  ('authenticated', 'xauna_future_x(text,jsonb)'),
  ('authenticated', 'xauna_register(jsonb,boolean,boolean,text)'),
  ('authenticated', 'xauna_mark(text,uuid)'),
  ('authenticated', 'xauna_room(text,uuid,text)'),
  ('authenticated', 'xauna_alert(uuid,boolean)'),
  ('authenticated', 'xauna_alert_order(uuid)'),
  ('authenticated', 'xauna_alert_confirmable(uuid)'),
  ('service_role', 'xauna_monitor_counts()'),
  ('service_role', 'xauna_insight(uuid,uuid,text,jsonb,uuid,text,text,text,uuid,text)'),
  ('service_role', 'xauna_alert_settle(uuid,uuid,integer,text)')
),
functions as (
  select p.oid, p.prosecdef, p.proconfig, n.nspname = 'xauna_private' as private,
    p.proname || '(' || replace(oidvectortypes(p.proargtypes), ', ', ',') || ')' as signature
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'xauna_private' or (n.nspname = 'public' and p.proname like 'xauna\_%')
),
actual_grants as (
  select r.role, f.signature from functions f cross join roles r
  where has_function_privilege(r.role, f.oid, 'execute')
),
grant_differences as (
  (select '빠짐 ' || role || ' ' || signature as difference
    from (select * from expected_grants except select * from actual_grants) missing)
  union all
  (select '초과 ' || role || ' ' || signature
    from (select * from actual_grants except select * from expected_grants) extra)
),
results(position, item, problems, detail) as (
  select 1, '테이블 19개', (select string_agg(name, ', ') from (
    (select name from expected_tables except select name from tables)
    union all (select name from tables except select name from expected_tables)) d), null
  union all
  select 2, '모든 테이블에 RLS 적용', (select string_agg(name, ', ') from tables where not rls), null
  union all
  select 3, 'API 역할에 스키마와 테이블 권한 없음', concat_ws(', ',
    (select string_agg(role || ' schema', ', ') from roles where has_schema_privilege(role, 'xauna_private', 'usage,create')),
    (select string_agg(role || ' ' || name, ', ') from tables cross join roles
      where has_table_privilege(role, oid, 'select,insert,update,delete,truncate,references,trigger')
        or has_any_column_privilege(role, oid, 'select,insert,update,references'))), null
  union all
  select 4, '함수 실행 권한', (select string_agg(difference, ', ' order by difference) from grant_differences), null
  union all
  select 5, '권한 상승 함수의 search_path 고정', (select string_agg(signature, ', ') from functions
    where prosecdef and not coalesce(proconfig @> array['search_path=""'], false)), null
  union all
  select 6, '비교용 비밀 키', case when (select count(*) from xauna_private.match_key where length(secret) = 32) = 1
    then null else '없음' end, null
  union all
  -- to_jsonb lets a missing active column count as active.
  select 7, '매시간 삭제·재비교·엽서 정리 작업', (select string_agg(name, ', ') from (values ('xauna-purge'), ('xauna-rematch'), ('xauna-postcards')) job(name)
    where (select count(*) from cron.job j where j.jobname = name
      and coalesce(to_jsonb(j)->>'active', 'true') = 'true') <> 1), null
  union all
  select 8, '두 생년월일 필수', case when exists (select from pg_constraint
    where conrelid = 'xauna_private.marks'::regclass and conname = 'marks_both_tokens' and convalidated)
    then null else '20261224150000_xauna_both_births.sql 미적용' end, null
  union all
  select 9, '설정값', case when count(*) = 1 then null else '설정 행 없음' end,
    max(format('등록 %s · 알림 %s · 가격 %s원', case when registration_open then '열림' else '닫힘' end,
      case when alerts_open then '열림' else '닫힘' end, alert_price))
    from xauna_private.settings
)
select item, coalesce(problems, '') = '' as ok, coalesce(nullif(problems, ''), detail, '') as detail
from results order by position;

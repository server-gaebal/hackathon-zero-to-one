# 빨간 편지 배포·운영 가이드

[API와 입력 예시](README.md) · [스키마와 ERD](SCHEMA.md)

관리자가 가상 데이터로 한 시즌을 검증하는 절차다. GitHub Pages 배포는 프론트만 갱신한다. 아래 작업은 DB 소유자가 별도로 수행한다. **현재 마이그레이션에는 자동 배정·삭제 예약이 없다.** 일정만 등록해도 두 작업이 실행되지는 않는다.

## 1. 적용 대상 확인

저장소 루트에서 연결된 Supabase 프로젝트가 의도한 테스트 대상인지 확인한다. 기존 프로젝트는 복구 가능한 백업을 먼저 확인한다.

| 순서 | 마이그레이션 | 적용 내용 |
| --- | --- | --- |
| 1 | [20260725000000](migrations/20260725000000_create_demo_entries.sql) | 공개 데모 게시판. 빨간 편지 데이터를 여기에 넣지 않는다 |
| 2 | [20261219030000](migrations/20261219030000_memory.sql) | 일정·편지·방·신고·내부 키, RLS와 RPC 생성 |
| 3 | [20261219040000](migrations/20261219040000_red_letter_scoring.sql) | 양방향 생일, 별도 비교값, 날짜 오차와 80점 배정 적용 |
| 4 | [20261219050000](migrations/20261219050000_demo_mailbox.sql) | Google 계정별 데모 편지함 |
| 5 | [20261219051000](migrations/20261219051000_school_search.sql) | 비공개 학교 목록과 로그인 전 검색 RPC |
| 6 | [20261219060000](migrations/20261219060000_school_data.sql) | 전국 학교 목록 적재. [검색 가이드](SCHOOLS.md) 참조 |
| 7 | [20261219070000](migrations/20261219070000_conservative_red_matching.sql) | 보수형 배점 및 생일별 기준 적용. 기존 방은 재배정하지 않음 |
| 8 | [20261219080000](migrations/20261219080000_structured_places.sql) | [장소 표준화](PLACES.md)와 술집 유형 추가. 새 폼보다 먼저 적용 |

**2번까지 이미 적용한 환경**에서는 다음 쿼리로 기존 비교 데이터 유무를 확인한다. 신규 빈 DB에는 아직 테이블이 없다.

```sql
select exists (select 1 from memory_private.a_facts) as has_registrations;
```

true면 새 마이그레이션을 보류한다. 이전 입력에는 본인 생일이 없고 이미 계산한 비교값을 분리할 수 없다. 3번은 데이터가 남아 있으면 예외를 내고 전체 변경을 롤백한다. 테스트를 위해 기존 편지를 삭제하지 않는다. 별도 빈 프로젝트에서 검증하거나 기존 시즌의 정상 만료 정리가 끝난 뒤 적용한다.

연결된 대상에서 아래 순서로 진행한다. dry run 목록에서 예상한 마이그레이션만 있는지 확인한 뒤 적용한다.

```sh
npm run db:push:dry
npm run db:push
```

이후 프론트 연동 시 `npm run db:types`는 `src/types/database.types.ts`를 덮어쓰므로 생성 결과와 Git diff를 확인한다. 새 요청에는 본인과 상대의 생일이 모두 있어야 한다. 구버전 폼은 `22023`을 받는다.

## 2. 적용 결과 확인

다음 조회들은 이름·생일·키를 반환하지 않는다. DB 소유자 세션에서 실행한다.

```sql
select table_schema, table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'memory_private'
   or (table_schema = 'public' and table_name in ('memory_schedule','memory_letters'))
order by table_schema, table_name, ordinal_position;

select count(*) = 1 as has_one_key from memory_private.match_key;

select
  has_function_privilege('anon','public.memory_config()','EXECUTE') as config_ok,
  has_function_privilege('authenticated','public.seal_memory(jsonb,boolean,boolean,boolean)','EXECUTE') as seal_ok,
  not has_table_privilege('authenticated','memory_private.a_facts','SELECT') as private_ok,
  not has_function_privilege('authenticated','memory_private.assign_pairs()','EXECUTE') as assign_ok;
```

비교 테이블에서 `self_birth`와 `partner_birth`가 모두 bytea이고 이전 `partner_birthday`가 없는지 확인한다. 나머지 점검은 모두 true여야 한다.

## 3. 접수 전에 검증

일정과 편지가 없는 **로컬 테스트 DB에서만** 실행한다. 테스트는 가상 Auth 계정을 만들고 SQL 마지막에 롤백한다. 오류로 중단된 세션은 ROLLBACK 후 원인을 점검한다. 일반 `npm test`와 별도다.

```sh
psql "$LOCAL_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/checks/schools.sql
psql "$LOCAL_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/checks/memory.sql
psql "$LOCAL_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/checks/red_letter_1000.sql
```

| 검증 | 통과 기준 |
| --- | --- |
| [기본 흐름](checks/memory.sql) | 필수 키, 02-29, 잘못된 날짜·기간, 소유권, 중복 후보, 공개 전 접근, 동의·차단·신고·철회·만료 검증 후 롤백 |
| [1,000명](checks/red_letter_1000.sql) | 400쌍 중 경쟁 99쌍, 양방향 생일 오류 100쌍, 점수 미달 2쌍, 이름 불일치 50쌍을 보류. 예상한 149쌍의 ID가 모두 일치하고 단독 200명은 미배정 |
| [장소 분리](checks/places.sql) | 입력 검증, 장소별 부분점수, 지점 충돌, 구버전 호환과 원문 비노출 |

두 번째 검사는 예상 결과를 미리 정한 회귀 테스트다. 실제 이용자 매칭률이나 오매칭률을 추정할 수 없다.

## 4. 한 시즌 운영 순서

### 접수 시작

[API 문서의 실습 일정](README.md#개발용-검증)은 삽입 즉시 접수를 열고 10분 후 마감, 11분 후 공개한다. 실제 행사 일정은 시간대가 포함된 값을 사용한다. 예를 들어 한국 시각 2026년 12월 19일 오후 8시는 `2026-12-19T20:00:00+09:00`이다. 마감과 공개 사이에 배정 실행·점검 시간을 둔다.

```sql
select public.memory_config() ->> 'state' as state,
       clock_timestamp() as db_time;
select closes_at, matched_at, opens_at, expires_at from public.memory_schedule;
```

| 단계 | 기대 상태 | 확인할 작업 |
| --- | --- | --- |
| 일정 없음 | disabled | 접수 전에 일정 한 행 설정 |
| 마감 전 | collecting | 두 가상 계정이 서로 반대로 답한 이름·생일·학교/직업·나이 관계로 등록 |
| 마감 후 | sealed | 배정 작업 실행. 공개 시각이 지나도 미배정이면 sealed 유지 |
| 배정 완료 후 공개 시각 도달 | open | 각 계정의 memory_room() 호출 및 양측 동의 확인 |
| 만료 시각 도달 | expired | 접근 차단 확인 후 아래 만료 정리 실행 |

### 마감 후 한 번 배정

```sql
select memory_private.assign_pairs() as created_rooms;
```

마감 시각 이상, 만료 시각 미만에 실행한다. 반환값은 이번 실행에서 만든 방 수다. 0이면 먼저 `matched_at`을 확인한다. NULL이면 일정과 DB 시각을 확인하고, 값이 있으면 배정 절차는 완료됐다. 트랜잭션 오류 시 전체 롤백되므로 상태를 확인한 후 재시도한다. 배정이 완료된 뒤에는 `matched_at`을 임의로 비우거나 방을 직접 추가하지 않는다.

### 배정·동의 확인

```sql
select
  (select count(*) from public.memory_letters) as letters,
  (select count(*) from memory_private.a_facts) as facts,
  count(*) as rooms,
  count(*) filter (where not closed and first_yes and second_yes) as connected,
  count(*) filter (where not closed and not (first_yes and second_yes)) as pending,
  count(*) filter (where closed) as closed_rooms
from memory_private.rooms;

with members as (
  select first_id as member from memory_private.rooms
  union all
  select second_id from memory_private.rooms
)
select count(*) - count(distinct member) as duplicate_members from members;
```

정상적인 봉인 흐름에서는 letters와 facts가 같고 duplicate_members는 0이다. rooms에는 닫힌 방도 포함한다. connected는 상호 동의한 열린 방 수다. 메시지를 주고받았다는 뜻은 아니다.

### 만료 정리

**아래 호출은 만료된 시즌의 모든 편지와 연결된 비교값·방·대화·신고를 삭제한다.** 보존 정책과 대상 DB를 확인한 뒤에만 실행한다.

```sql
select memory_private.purge_expired();
```

배정·동의 확인 쿼리를 다시 실행해 편지, 비교값, 방이 0인지 확인한다. 만료 전이라면 삭제되지 않는다. 만료 후에도 일정과 비밀 키, Auth 계정은 남는다. 새 시즌을 자동으로 열거나 과거 이력을 분리하는 기능은 없다.

## 5. 장애 대응

| 증상 | 확인 순서 |
| --- | --- |
| 봉인 22023 | 두 birthday가 MM-DD인지, 학교명·직업명과 장소 상세가 있는지, 필수 동의 세 개가 true인지 확인. answers의 JSONB 텍스트 환산 크기 상한은 8,192바이트 |
| 봉인 23505 | 본인 편지를 조회해 중복 제출인지 확인. 자동 삭제·재등록 금지 |
| 봉인 42501 | 인증 세션, 마감, 배정 완료 여부 확인 |
| 방이 unavailable | 공개 일정과 직전 room UUID 확인. 후보 부재·차단·거절 등을 상대에게 구분해 전달하지 않음 |
| Message unavailable | 상호 동의, 허용 코드, 방당 100건 한도 확인 |
| 이전 버전으로 복구 필요 | 접수와 예약 작업을 멈추고 DB 변경 전 백업을 별도 환경에서 검증. Git 되돌리기만으로 DB는 복원되지 않음 |

운영 로그에는 요청 본문 대신 오류 코드, 작업 시각, 집계 건수만 남긴다. 실제 이용자 접수 전에는 [남은 운영 준비](README.md#실제-사용자-접수-전)를 검토한다.

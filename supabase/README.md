# 기억 매칭 API

가상 데이터로 두 사용자 흐름을 검증하는 Supabase 백엔드입니다. 일정이 없으면 `memory_config()`는 `disabled`를 반환하고 편지 접수가 닫힙니다. 기존 공개 게시판 `demo_entries`는 사용하지 않습니다.

Google 편지함은 `migrations/`의 20261219190000_place_vectors.sql까지 순서대로 적용합니다. [학교 목록 검색](SCHOOLS.md)은 공개 참고 데이터를 사용합니다. 팀의 [빨간 편지 점수 실험](rehearsal/README.md)은 로컬용입니다. 이 프로젝트에 적용하지 마세요.

## 비슷한 장소 찾기

사용자가 검색을 누르면 앱 서버가 장소명만 받아 [multilingual-e5-small](https://huggingface.co/Xenova/multilingual-e5-small)로 384차원 벡터를 만듭니다. Supabase의 `search_place_vectors`는 이 벡터로 공개 장소 목록을 검색합니다. 검색어와 검색 벡터를 테이블에 저장하지 않습니다. 사용자가 직접 고른 표기만 입력란에 반영하며 유사도 점수는 편지 매칭에 쓰지 않습니다.

1. [pgvector 마이그레이션](migrations/20261219190000_place_vectors.sql)을 적용합니다. [권한과 정렬 검증](checks/place_vectors.sql)은 빈 테스트 DB에서 실행합니다.
2. 저장소 루트에서 `npm run places:model`로 고정된 버전의 모델을 받아 체크섬을 검증합니다. Vercel 빌드는 이 단계를 자동으로 실행합니다.
3. `node scripts/places/catalog.mjs > places.sql`로 공개 장소와 별칭을 변환합니다. 대상 DB를 확인하고 관리자 권한으로 `psql -v ON_ERROR_STOP=1 -1 -f places.sql`을 실행합니다. HTTP로 적용할 경우 한 요청에 SQL 문 4개 이하로 나눕니다. 생성한 파일은 커밋하지 않습니다.
4. 로컬에서는 서버 프로세스에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`를 설정하고 `npm run dev`를 실행합니다. 카페 세부 정보에서 `스벅 홍대2호점`을 검색하면 지점이 유지되는지 확인할 수 있습니다.

목록 재실행은 같은 종류·표준명·별칭의 벡터를 갱신합니다. 삭제한 별칭은 DB에서도 별도로 정리합니다. 모델을 바꾸면 같은 버전으로 전체 목록을 다시 생성해야 합니다.

## X우체국 앱 내 알림

[알림 마이그레이션](migrations/20261219163000_memory_notifications.sql)을 UI 배포 전에 적용합니다. 빈 테스트 DB에서 [알림 검증](checks/memory_notifications.sql)을 실행하면 두 계정과 한 계정 데모의 읽음 처리, 종료, 만료를 확인할 수 있습니다.

`memory_inbox_feed(mode, actor, expected, seen)`는 로그인한 사용자의 현재 매칭과 대화 상태, 메시지 수 및 미확인 건수를 반환합니다. 두 계정 모드는 `paired`와 `A`, 데모는 `demo`와 현재 역할을 보냅니다. 조회할 때는 마지막 두 인수를 생략합니다. 읽음 처리 시에는 표시된 방 ID와 [읽은 위치](SCHEMA.md)를 함께 보냅니다. 이 기능은 이메일 신청이나 결제를 발생시키지 않습니다.

## 접근 제한

편지 접근 시 JWT의 Google 제공자, 회원 ID와 세션 ID를 현재 유효한 `auth.sessions` 행과 대조합니다. `delete_my_account`는 해당 세션이 생성된 지 5분 이내일 때만 실행합니다. 토큰 갱신으로 이 시간은 연장되지 않습니다.

계정별로 `demo_mailbox`, `memory_room`의 read와 `memory_inbox_feed` 호출, 이메일 알림 설정 조회·주문 생성·확인을 합쳐 분당 120회까지 허용합니다. 만료된 집계는 매시간 정리됩니다. 이 한도는 차단·신고·철회, 테이블 직접 조회와 공개 학교 검색에는 적용하지 않습니다. 직접 편지 조회에는 소유자와 세션을 확인하는 RLS 정책이 적용됩니다.

## 재방문용 데모 편지함

현재 화면은 `supabase.rpc('demo_mailbox', {command})`로 같은 계정의 가상 참여자 A와 B를 조회합니다. 아래 실제 사용자 간 매칭 일정과 독립적으로 동작합니다. 계정마다 한 개의 전용 편지함을 사용합니다. `memory_private.demo_mailboxes`는 클라이언트가 직접 읽거나 변경할 수 없습니다.

- 모든 요청에는 Google 인증 세션에서 확인한 `owner`와 `actor`(A 또는 B)를 넣습니다. 서버는 JWT 사용자와 대조합니다. `read`는 저장된 편지 요약과 현재 역할의 매칭·대화 상태를 반환합니다.
- `seal`은 성인 확인과 두 동의, 마스킹한 이름, 장소 유형, 계정별 비교값을 받습니다. 중복 요청은 저장된 편지를 반환합니다. 원문과 생일은 전송하지 않습니다. 봉인 요청은 `consentVersion`에 `2026-12-19`를 포함합니다.
- 두 편지가 있으면 봉인과 조회에서 자동으로 비교합니다. `release`는 구버전 호환용입니다. `delete`의 `expected`는 내 편지 ID입니다. 대화 변경 시에는 `expected`에 방 ID를 보냅니다. 차단한 방은 재접속해도 닫혀 있습니다.
- `supabase/checks/demo_mailbox.sql`은 테스트 데이터를 만든 뒤 롤백합니다. 실제 계정 간 매칭에 이 데모 함수를 사용하지 마세요.

## 실제 매칭 화면별 호출

| 작업 | Supabase JS 호출 | 결과 |
| --- | --- | --- |
| 시작 | `supabase.rpc('memory_config')` | 로그인 전에도 호출할 수 있습니다. |
| 봉인 | `supabase.rpc('seal_memory', payload)` | 인증된 계정마다 한 통만 등록합니다. |
| 재방문 | `supabase.from('memory_letters').select('answers,sealed_at').maybeSingle()` | 본인 편지 또는 null을 반환합니다. |
| 결과 | `supabase.rpc('memory_room')` | 아래 상태 중 하나를 반환합니다. |
| 응답 | `supabase.rpc('memory_room', {action, expected: room, preset})` | 변경 후 상태를 반환합니다. |
| 철회 | `supabase.from('memory_letters').delete().eq('owner_id', user.id)` | 본인 편지와 연결된 방, 대화, 신고를 삭제합니다. |

모든 호출에서 먼저 `error`를 확인하세요. 호출 실패와 미연결을 구분하세요. 브라우저에는 공개 키만 사용합니다. 인증 후 사용자 ID는 Supabase Auth 세션에서 가져옵니다. Google 인증만 허용합니다.

### 일정과 질문

일정이 있으면 `state`, `questions`, `server_time`, `closes_at`, `opens_at`, `expires_at`이 내려옵니다. 시각은 시간대가 있는 ISO 문자열입니다. `opens_at`은 구버전 호환용입니다. 조회 가능 여부는 서버 응답을 따르세요.

| state | 동작 |
| --- | --- |
| disabled | 접수 전입니다. 편지를 봉인할 수 없습니다. |
| collecting | 봉인하고 현재 매칭을 바로 확인할 수 있습니다. |
| open | 접수가 끝났고 만료 전까지 조회와 대화가 가능합니다. |
| expired | 시즌이 끝났고 편지와 방을 읽을 수 없습니다. |

### A유형 · 사귀고 헤어진 사이

봉인은 `supabase.rpc('seal_memory', payload)`로만 호출합니다. `memory_letters`에 직접 쓰는 권한은 없습니다. 아래는 가상 데이터 예시입니다. 성인 확인, 정보 처리, 재연결 의사를 각각 사용자에게 확인한 후 전송하세요. 세 값 모두 참이어야 합니다.

```json
{
  "answers": {
    "type": "A",
    "self": {
      "name": "김가람",
      "occupation": { "type": "student", "name": "가상학교" }
    },
    "partner": {
      "name": "이봄날",
      "occupation": { "type": "job", "name": "작가" },
      "ageRelation": "older"
    },
    "meetingPlace": { "type": "cafe", "detail": "가상점" },
    "relationship": {
      "startedAt": "2023-04-12",
      "durationYears": 1,
      "durationMonths": 2
    }
  },
  "adult": true,
  "processing": true,
  "reconnect": true
}
```

| 순서 | answers 경로 | 필수 입력 |
| --- | --- | --- |
| Q1 | self.name, partner.name | 본인과 상대 이름 각 1~80자. 입력 원문은 본인에게도 다시 반환하지 않습니다. |
| Q2 | meetingPlace.type, meetingPlace.detail | `questions.placeTypes`에서 유형을 선택하고 세부 장소 1~160자를 입력합니다. |
| Q3 | self.occupation, partner.occupation | 두 사람 각각 `type`과 `name`이 필요합니다. `student`는 당시 학교명, `job`은 당시 직업명 1~120자입니다. |
| Q4 | partner.ageRelation | 나를 기준으로 상대가 연상이면 `older`, 동갑이면 `same`, 연하면 `younger`입니다. |
| Q4 | partner.ageGap | 선택 항목입니다. `memory_config()`의 `questions.ageGapMax`가 99일 때 연상·연하에 한해 1~99 정수를 보냅니다. 동갑이거나 모르면 필드를 생략합니다. |
| Q5 | relationship.startedAt | 연인이 된 날짜 `YYYY-MM-DD`입니다. 시간대 변환 없이 전송합니다. UTC 기준 미래 날짜는 거부합니다. |
| Q6 | relationship.durationYears, relationship.durationMonths | 0 이상 정수 년과 0~11 정수 개월을 받습니다. 1년 2개월은 총 14개월로 비교합니다. 한 달 미만은 둘 다 0으로 전송합니다. |

`memory_config()`가 반환하는 `questions`에서 유형과 선택지 코드 목록을 확인하세요. 기본 장소 코드는 `school`, `work`, `cafe`, `restaurant`, `park`, `gathering`, `online`, `other`입니다. 모든 키가 필수이며 목록 밖의 키는 거부합니다. 문자열 길이는 유니코드 NFKC 정규화와 공백 정리 후 계산합니다.

성공 시 반환 본문이 없습니다. `error.code`가 `22023`이면 입력과 동의, `42501`이면 인증과 접수 상태, `23505`이면 기존 편지를 확인하세요. 재방문 조회의 `answers`에는 아래 요약만 남습니다. 한 글자 이름은 `*`로 가립니다.

```json
{"type":"A","self":{"name":"김**"},"partner":{"name":"이**"},"meetingPlace":{"type":"cafe"}}
```

### 비교 기준과 보관

- 나이 차이는 양쪽이 같은 값을 입력하거나 둘 다 생략해야 일치합니다. 이전 편지는 생략으로 처리합니다.
- 이름·직업 또는 학교·나이 방향과 차이를 각 사람별로 묶어 서버의 비공개 키로 HMAC을 계산합니다. 장소 유형과 세부 장소도 비교용 값으로 변환합니다. 해당 텍스트 원문은 테이블에 남기지 않습니다. 요청 본문을 URL, 분석 이벤트, 로그에 기록하지 마세요.
- 본인과 상대가 서로 뒤바뀌어야 합니다. 연상은 연하와, 동갑은 동갑과 대응합니다. 장소 유형과 정규화한 세부 장소, 시작일, 총 개월 수가 모두 같아야 합니다.
- 웹에서 새 편지를 봉인할 때 [장소 정규화 함수](../src/christmas/meetingPlace.ts)가 등록된 건물 별칭과 일부 층수 표기를 정리합니다. 같은 유형의 `그린팩토리`, `그린 팩토리 2층`, `NAVER Green Factory`는 모두 `그린팩토리`로 비교합니다. 지점명과 건물 번호는 유지합니다. 온라인·모임·지인 소개에는 건물 규칙을 적용하지 않습니다.
- 두 계정 모드에서는 웹이 정리한 값을 `seal_memory`에 전달합니다. 한 계정 데모에서는 같은 규칙을 비교값 생성 전에 적용합니다. 기존 편지는 원문이 없어 일괄 변환할 수 없으므로, 예전 표기로 봉인한 편지와 새 편지가 일치하지 않을 수 있습니다.
- 서로 구분되는 두 사람의 답변이 한 쌍만 있을 때 후보로 배정합니다. 봉인 시점에 같은 방향으로 작성했거나 해당 조합의 등록이 세 건 이상이면 새로 연결하지 않습니다. 기존 쌍은 유지하며, 상대가 삭제해도 이미 배정됐던 편지를 재배정하지 않습니다.
- 시작일과 총 개월 수는 장소와 함께 HMAC 입력에만 사용합니다. 일자·기간 원문은 저장하지 않습니다. 상대 생일 키는 거부합니다.


### 결과와 대화

- `{"state":"unavailable"}`은 후보 없음, 거절, 차단, 철회, 만료를 구분하지 않습니다. 구체적인 이유나 상대의 참여 여부를 표시하지 마세요.
- `candidate`는 내 결정 전, `waiting`은 내가 동의하고 기다리는 상태입니다. 둘 다 `room`을 포함합니다. 미응답이면 연결되지 않습니다.
- `connected`에서만 `messages`가 내려옵니다. 예시는 `{"state":"connected","room":"…","messages":[{"mine":true,"code":"hello"}]}`입니다. 발신자 ID는 노출하지 않습니다.
- 상태를 바꿀 때 직전 응답의 `room` UUID를 `expected`에 넣습니다. 공유 URL에는 넣지 마세요. 상태가 바뀌었는지 확인하려면 결과를 다시 조회합니다.

| action | preset | 효과 |
| --- | --- | --- |
| accept | 생략 | 양쪽이 독립적으로 동의하면 대화를 엽니다. |
| send | `text:` + 본문(1~300자) | 방당 최대 100개까지 전송합니다. 기존 hello, thanks, winter 코드도 지원합니다. |
| reject, block | 생략 | 방을 닫고 대화를 지웁니다. |
| report | wrong_match, unwanted, other 중 하나 | 사유를 비공개로 기록하고 방을 닫고 대화를 지웁니다. |

## 개발용 검증

1. 빈 로컬 Supabase에 마이그레이션을 적용합니다.
2. DB 소유자로 [검증 SQL](checks/memory.sql)을 실행합니다. 일정이 없는 DB에서 가상 사용자들을 만들어 검증하고 롤백합니다.
3. 두 브라우저로 확인할 때는 테스트 계정 두 개와 아래 실습 일정을 사용합니다. 서버 설정을 바꿀 수 있는 DB 소유자가 SQL을 실행합니다.

```sql
insert into public.memory_schedule(closes_at, opens_at, expires_at)
values (now() + interval '10 minutes', now() + interval '11 minutes', now() + interval '1 day');
```

장소 선택지는 첫 등록 전에 일정의 `questions.placeTypes`에서 정하세요. 이 버전은 DB당 한 시즌만 지원합니다.

4. 두 계정에서 본인과 상대의 이름·직업을 뒤집고 연상·연하도 반대로 지정해 가상 편지를 봉인합니다. 두 번째 봉인 트랜잭션에서 후보를 연결합니다.
5. 첫 번째 계정의 편지함을 다시 열고 두 계정에서 각각 동의합니다. 한쪽이 철회하면 다른 쪽에서도 방이 닫히는지 확인합니다.
6. 만료 시 조회가 차단됩니다. 매시 7분 `merry-post-expiry`가 `memory_private.clean_mailboxes()`를 호출해 만료된 데모 편지함, 시즌 편지와 지난 요청 집계를 삭제합니다. DB 소유자는 `cron.job_run_details`에서 최근 7일간 해당 작업의 성공 여부를 확인할 수 있습니다.
7. [데모](checks/demo_mailbox.sql) 및 [탈퇴와 만료](checks/privacy.sql) 검증도 실행합니다. 탈퇴는 활성 Google 세션에서 `supabase.rpc('delete_my_account', { expected_owner: user.id })`를 호출합니다. 인증 계정 삭제와 관련 데이터 정리는 한 트랜잭션에서 실행됩니다.

### 요청 제한과 신고 검토

- 계정당 1분 구간에 봉인 3회, 문장 전송 10회까지 성공할 수 있습니다. 초과 시 `P0001` 오류를 반환합니다. 전체 HTTP 요청 횟수와 인증 시도 제한은 별도입니다.
- 두 계정 시연의 신고는 대화 종료와 함께 비공개 `memory_private.reports`에 기록합니다. 운영자는 DB에서 `status = 'pending'`을 검토하고 해당 `room_id`의 상태를 `reviewed` 또는 `dismissed`로 변경합니다. 기본 데모에서 신고는 화면 동작만 시연합니다.

## 실제 사용자 접수 전

가상 데이터로만 시연합니다. 정보 일치만으로 실제 관계를 확인할 수 없습니다. 이름, 학교 등 상대방 정보 수집과 보관의 필요성 및 동의 절차를 검토하세요. 실제 접수 전 오매칭 평가, 인증·복구, 요청 폭주 방어, 신고 처리와 보존 정책, 예약 작업 실패 알림을 준비하세요. `memory_private`는 Data API에 노출하지 않습니다. 현재 신고는 해당 방이 삭제되면 함께 지워집니다.

## 성별 설정

활성 Google 세션에서 `memory_profile_gender(expected_owner)`로 본인 설정을 읽고 `set_memory_profile_gender(expected_owner, selected_gender)`로 변경합니다. `male` 또는 `female`만 저장합니다. 명시적인 `null`은 설정을 삭제합니다. 미설정 시에는 행이 없으며, 탈퇴하면 계정과 함께 삭제됩니다. [검증 SQL](checks/profile_gender.sql)은 타 계정 접근, 세션 만료와 삭제 동작을 확인합니다.

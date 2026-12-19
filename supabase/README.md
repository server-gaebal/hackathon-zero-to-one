# 기억 매칭 API

가상 데이터로 두 사용자 흐름을 검증하는 Supabase 백엔드입니다. 일정이 없으면 `memory_config()`는 `disabled`를 반환하고 편지 접수가 닫힙니다. 기존 공개 게시판 `demo_entries`는 사용하지 않습니다.

- [DB 설계서와 ERD](SCHEMA.md) — 테이블, 컬럼, 접근 권한, 후보 판정과 삭제 범위
- [배포와 운영 가이드](OPERATIONS.md) — 마이그레이션, 1,000명 검증, 배정과 만료 정리
- [학교·직군 로컬 검색](SCHOOLS.md) — Q2 학교 첫 만남·Q3 정적 JSON, 학교명 추천, 직군 선택

## 재방문용 데모 편지함

현재 화면은 `supabase.rpc('demo_mailbox', {command})`로 같은 계정의 가상 참여자 A와 B를 조회합니다. 아래 실제 사용자 간 매칭 일정과 독립적으로 동작합니다. 계정마다 한 개의 전용 편지함을 사용합니다. `memory_private.demo_mailboxes`는 클라이언트가 직접 읽거나 변경할 수 없습니다.

- 모든 요청에는 Google 인증 세션에서 확인한 `owner`와 `actor`(A 또는 B)를 넣습니다. 서버는 JWT 사용자와 대조합니다. `read`는 저장된 편지 요약과 공개 여부, 현재 역할의 대화 상태를 반환합니다.
- `seal`은 성인 확인과 두 동의, 마스킹한 이름, 장소 유형, 계정별 비교값을 받습니다. 중복 요청은 저장된 편지를 반환합니다. 원문과 생일은 전송하지 않습니다.
- `release`에는 내 편지 ID와 상대 역할 편지 ID, `delete`에는 내 편지 ID가 필요합니다. `expected`는 내 편지 ID, `other`는 다른 역할의 편지 ID입니다. 대화 변경 시에는 `expected`에 방 ID를 보냅니다. 차단한 방은 재접속해도 닫혀 있습니다.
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

모든 호출에서 먼저 `error`를 확인하세요. 호출 실패와 미연결을 구분하세요. 브라우저에는 공개 키만 사용합니다. 인증 후 사용자 ID는 Supabase Auth 세션에서 가져옵니다. 익명 로그인은 별도의 프로젝트 설정입니다.

### 일정과 질문

일정이 있으면 `state`, `questions`, `server_time`, `closes_at`, `opens_at`, `expires_at`이 내려옵니다. 시각은 시간대가 있는 ISO 문자열입니다. 표시만 사용자 시간대로 바꾸고 허용 여부는 서버 응답을 따르세요.

| state | 동작 |
| --- | --- |
| disabled | 접수 전입니다. 소원 카드만 제공할 수 있습니다. |
| collecting | 봉인할 수 있습니다. |
| sealed | 마감 후 배정 또는 공개를 기다립니다. |
| open | 배정이 끝났고 결과를 확인할 수 있습니다. |
| expired | 시즌이 끝났고 편지와 방을 읽을 수 없습니다. |

### A유형 · 사귀고 헤어진 사이

봉인은 `supabase.rpc('seal_memory', payload)`로만 호출합니다. `memory_letters`에 직접 쓰는 권한은 없습니다. 아래는 가상 데이터 예시입니다. 성인 확인, 정보 처리, 재연결 의사를 각각 사용자에게 확인한 후 전송하세요. 세 값 모두 참이어야 합니다.

```json
{
  "answers": {
    "type": "A",
    "self": {
      "name": "김가람",
      "birthday": "12-25",
      "occupation": { "type": "student", "name": "가상학교" }
    },
    "partner": {
      "name": "이봄날",
      "occupation": { "type": "job", "name": "작가" },
      "ageRelation": "older",
      "birthday": "02-29"
    },
    "meetingPlace": { "type": "cafe", "region": "서울 홍대입구역", "name": "가상카페" },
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
| Q2 | meetingPlace | 유형 필수. 카페·술집·식당·직장·기타는 지역과 상호 등 선택 입력. [장소 표준화 규칙](PLACES.md) 참고. |
| Q3 | self.occupation, partner.occupation | 두 사람 각각 `type`과 `name`이 필요합니다. `student`는 당시 학교명, `job`은 당시 직업명 1~120자입니다. |
| Q4 | partner.ageRelation | 나를 기준으로 상대가 연상이면 `older`, 동갑이면 `same`, 연하면 `younger`입니다. |
| Q5 | relationship.startedAt | 연인이 된 날짜 `YYYY-MM-DD` 또는 일자를 모르면 `YYYY-MM`을 받습니다. 시간대 변환 없이 전송합니다. UTC 기준 미래 날짜는 거부합니다. |
| Q6 | relationship.durationYears, relationship.durationMonths | 0 이상 정수 년과 0~11 정수 개월을 받습니다. 1년 2개월은 총 14개월로 저장합니다. 한 달 미만은 둘 다 0, 기억나지 않으면 둘 다 null로 전송합니다. |
| Q7 | self.birthday, partner.birthday | 본인·상대 생일 모두 `MM-DD` 필수입니다. 02-29는 허용하고 출생 연도는 거부합니다. |

`memory_config()`가 반환하는 `questions`에서 유형과 선택지 코드 목록을 확인하세요. 기본 장소 코드는 `school`, `work`, `cafe`, `bar`, `restaurant`, `park`, `gathering`, `online`, `other`입니다. Q2의 선택 필드 외에는 모든 키가 필수이며 목록 밖의 키는 거부합니다. 문자열 길이는 유니코드 NFKC 정규화와 공백 정리 후 계산합니다.

성공 시 반환 본문이 없습니다. `error.code`가 `22023`이면 입력과 동의, `42501`이면 인증과 접수 상태, `23505`이면 기존 편지를 확인하세요. 재방문 조회의 `answers`에는 아래 요약만 남습니다. 한 글자 이름은 `*`로 가립니다.

```json
{"type":"A","self":{"name":"김**"},"partner":{"name":"이**"}}
```

### 비교 기준과 보관

이전 버전은 본인 생일을 받지 않아 기존 봉인 데이터를 변환할 수 없습니다. 신규 DB 또는 시즌 종료 후 정상 만료 정리를 완료한 DB에 적용하세요. 비교 데이터가 있으면 새 마이그레이션 전체를 중단합니다. 프론트에서 `self.birthday`를 추가한 뒤 등록을 여세요.

이름은 원문으로 입력합니다. 세 글자 이상은 첫 글자와 끝 글자만 남기고 가운데를 별표 하나로 바꿔 비교합니다. 두 글자 이하는 전체를 비교합니다. 본인 조회 화면은 기존처럼 더 강하게 마스킹합니다. 이름 비교값, 양쪽 생일, 학교·직업, 장소는 서버 전용 키로 만든 HMAC만 저장합니다. 요청 본문을 URL, 분석 이벤트, 로그에 기록하지 마세요. 교제 시작일·일자 생략 여부·기간·나이 방향은 비공개 테이블에서만 사용합니다.

| 항목 | 점수 |
| --- | --- |
| 이름 | 본인과 상대가 반대편 응답과 일치하는 방향마다 7.5점 |
| 생일 | 월일 일치 방향마다 15점 |
| 학교·직업 | 유형과 명칭이 모두 일치하는 방향마다 15점. 포괄 직군과 세부 직업 간 부분점수 없음 |
| 장소 | 구조화 입력은 유형 1점, 지역 2점, 같은 지역 내 상호 2점. 명시한 지점이 서로 다르면 상호 0점. 기존 상세형끼리는 완전 일치 5점 |
| 상대 나이 | 연상과 연하 또는 동갑과 동갑이면 5점. 둘 다 연상이나 둘 다 연하면 제외 |
| 시작일 | 동일 10점, 차이 1~3일 8.8점, 4~7일 7.2점, 8~31일 4점. 한쪽이라도 일자를 생략하면 같은 연월일 때만 7.2점 |
| 기간 | 동일 5점, 차이 1개월 4점, 2~3개월 2.5점. 모르면 0점 |

1. 마감 후 DB 소유자가 `select memory_private.assign_pairs();`를 실행합니다. 재실행 시 이미 배정했다면 0을 반환합니다.
2. 시작일 차이 31일 이내이고 나이 방향이 모순되지 않으며 서로 다른 두 이름 비교값이 양방향으로 일치해야 후보가 됩니다. 생일과 점수로 거르기 전에 양쪽 모두 후보가 한 명인지 확인합니다.
3. 생일이 양방향 일치하면 58점 이상, 한 방향만 일치하면 71점 이상에서 방을 만듭니다. 양방향 불일치는 제외합니다. 점수는 신원 확인 수단으로 쓰지 마세요.
4. 공개 시각 이후 `memory_room`에서 연결 의사를 다시 확인합니다. 클라이언트에 점수·후보 목록·원문은 반환하지 않습니다. 철회와 만료 삭제 시 비교 데이터도 제거합니다.

### 결과와 대화

- `{"state":"unavailable"}`은 공개 전, 후보 없음, 거절, 차단, 철회, 만료를 구분하지 않습니다. 구체적인 이유나 상대의 참여 여부를 표시하지 마세요.
- `candidate`는 내 결정 전, `waiting`은 내가 동의하고 기다리는 상태입니다. 둘 다 `room`을 포함합니다. 미응답이면 연결되지 않습니다.
- `connected`에서만 `messages`가 내려옵니다. 예시는 `{"state":"connected","room":"…","messages":[{"mine":true,"code":"hello"}]}`입니다. 발신자 ID는 노출하지 않습니다.
- 상태를 바꿀 때 직전 응답의 `room` UUID를 `expected`에 넣습니다. 공유 URL에는 넣지 마세요. 상태가 바뀌었는지 확인하려면 결과를 다시 조회합니다.

| action | preset | 효과 |
| --- | --- | --- |
| accept | 생략 | 양쪽이 독립적으로 동의하면 대화를 엽니다. |
| send | hello, thanks, winter 중 하나 | 방당 최대 100개까지 정해진 문장을 전송합니다. |
| reject, block | 생략 | 방을 닫고 대화를 지웁니다. |
| report | wrong_match, unwanted, other 중 하나 | 사유를 비공개로 기록하고 방을 닫고 대화를 지웁니다. |

## 개발용 검증

1. 빈 로컬 Supabase에 마이그레이션을 적용합니다.
2. DB 소유자로 [검증 SQL](checks/memory.sql)을 실행합니다. 일정이 없는 DB에서 가상 사용자 9명을 만들어 검증하고 롤백합니다. 이어서 [1,000명 회귀 테스트](checks/red_letter_1000.sql)를 실행하세요. 정답 400쌍 중 경쟁 99쌍, 양방향 생일 오류 100쌍, 점수 미달 2쌍, 이름 불일치 50쌍을 보류하고 나머지 149쌍의 ID를 확인합니다. 단독 200명은 배정되지 않아야 합니다.
3. 두 브라우저로 확인할 때는 테스트 계정 두 개와 아래 실습 일정을 사용합니다. 서버 설정을 바꿀 수 있는 DB 소유자가 SQL을 실행합니다.

```sql
insert into public.memory_schedule(closes_at, opens_at, expires_at)
values (now() + interval '10 minutes', now() + interval '11 minutes', now() + interval '1 day');
```

장소 선택지는 첫 등록 전에 일정의 `questions.placeTypes`에서 정하세요. 이 버전은 DB당 한 시즌만 지원합니다.

4. 두 계정에서 본인과 상대의 이름·생일·직업을 뒤집고 연상·연하도 반대로 지정해 가상 편지를 봉인합니다. 마감 후 DB 소유자가 `select memory_private.assign_pairs();`를 실행합니다. 재실행해도 다시 배정하지 않습니다.
5. 공개 후 두 계정에서 결과를 확인하고 각각 동의합니다. 한쪽이 철회하면 다른 쪽에서도 방이 닫히는지 확인합니다.
6. 만료 후 DB 소유자가 `select memory_private.purge_expired();`를 실행합니다. 만료 시 조회부터 차단되며 실제 삭제에는 작업 실행이 필요합니다.

## 실제 사용자 접수 전

가상 데이터로만 시연합니다. 정보 일치만으로 실제 관계를 확인할 수 없습니다. 이름, 학교, 생일 등 상대방 정보 수집과 보관의 필요성 및 동의 절차를 검토하세요. 실제 접수 전 오매칭 평가, 인증·복구, 요청 제한, 신고 처리와 보존 정책, 배정·만료 삭제 예약 및 실패 알림을 준비하세요. `memory_private`는 Data API에 노출하지 않습니다. 현재 신고는 해당 방이 삭제되면 함께 지워집니다.

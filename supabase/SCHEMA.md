> 이 문서는 [로컬 빨간 편지 실험](rehearsal/README.md) 전용입니다. Google 편지함은 [현재 서버 안내](README.md)를 따릅니다. 운영 프로젝트에 실험 SQL을 적용하지 마세요.

# 빨간 편지 DB 설계서

[호출 규격과 배점](rehearsal/API.md) · [배포와 운영](OPERATIONS.md)

대상은 **A형, 사귀고 헤어진 사이**다. 한 계정이 편지 한 통을 봉인하면 DB는 본인에게 보여 줄 요약과 매칭에 쓸 비교값을 분리해 저장한다. 마감 후 배정 작업이 두 사람의 동의를 기다리는 방을 만든다. 상대의 계정 ID나 점수는 클라이언트에 전달하지 않는다.

기준 버전은 [기본 스키마](migrations/20261219030000_memory.sql)에 [교차 검증 마이그레이션](rehearsal/20261219040000_red_letter_scoring.sql)부터 [장소 분리](rehearsal/20261219080000_structured_places.sql)까지 적용한 상태다. 같은 이름의 함수는 나중 마이그레이션의 정의가 유효하다. 초록 편지와 템플릿 게시판 `public.demo_entries`는 이 흐름에 참여하지 않는다.

[학교·직군 추천](SCHOOLS.md)은 브라우저에서 정적 JSON을 검색한다. 기존 학교 참조 테이블과 조회 RPC도 남아 있다. 아래 매칭 테이블과 외래 키로 연결하지 않고, 선택한 표준값만 기존 학교명 입력으로 전달한다.

## 테이블 관계

```mermaid
erDiagram
    AUTH_USERS ||--o| MEMORY_LETTERS : "owner_id"
    MEMORY_LETTERS ||--o| A_FACTS : "owner_id"
    MEMORY_LETTERS ||--o| ROOMS : "first_id"
    MEMORY_LETTERS ||--o| ROOMS : "second_id"
    ROOMS ||--o| REPORTS : "room_id"
    MEMORY_SCHEDULE {
        boolean singleton PK
        timestamptz closes_at
        timestamptz opens_at
        timestamptz matched_at
        timestamptz expires_at
    }
    MATCH_KEY {
        boolean singleton PK
        bytea secret
    }
```

선은 실제 외래 키를 나타낸다. 일정과 비밀 키는 각각 최대 한 행이며 함수가 조회한다. 편지에 시즌 ID가 없어 **DB 하나에서 한 시즌만 운영**한다. 방의 두 선은 서로 다른 두 사람을 뜻한다.

## 데이터 사전

별도 표시가 없으면 모든 열은 `NOT NULL`이다. 아래 외래 키에는 모두 `ON DELETE CASCADE`가 적용된다.

### public.memory_schedule · 일정

| 열 | 타입 | 제약과 의미 |
| --- | --- | --- |
| singleton | boolean | PK, 기본 true, true만 허용 |
| questions | jsonb | 비어 있지 않은 placeTypes 배열 필수. 기본 9개 코드는 [API 문서](rehearsal/API.md) 참조 |
| closes_at | timestamptz | 이 시각부터 등록 불가, 배정 가능 |
| opens_at | timestamptz | closes_at 이상. 배정이 끝나고 이 시각을 지나야 결과 조회 가능 |
| matched_at | timestamptz | NULL 허용. 첫 배정 트랜잭션이 기록하는 시각. 생성된 방이 0개여도 기록 |
| expires_at | timestamptz | opens_at 초과. 이 시각부터 본인 편지 조회 및 방 접근 차단 |

별도 접수 시작 열은 없다. 마감 전 일정을 넣으면 즉시 접수한다. 일정 전체는 비로그인 사용자도 읽을 수 있으므로 `questions`에 내부 정보를 넣지 않는다.

### public.memory_letters · 본인용 봉인 기록

| 열 | 타입 | 제약과 의미 |
| --- | --- | --- |
| owner_id | uuid | PK, FK → auth.users.id. 서버가 auth.uid()를 사용 |
| answers | jsonb | A형 코드와 본인·상대의 표시용 이름만 저장 |
| adult | boolean | true만 허용. 성인임을 확인한 응답 |
| processing | boolean | true만 허용. 정보 처리 동의 |
| reconnect | boolean | true만 허용. 재연결 의사. 이후 방에서 두 사람이 별도로 동의 |
| sealed_at | timestamptz | 기본 clock_timestamp() |

봉인 RPC가 같은 트랜잭션에서 편지와 비교값을 각각 한 행 저장한다. 한쪽이 실패하면 둘 다 저장되지 않는다. 원문 재조회·수정 API는 없다. 마감 전에는 본인 편지를 삭제하고 새로 봉인할 수 있다.

### memory_private.a_facts · 매칭 입력값

| 열 | 타입 | 입력과 변환 |
| --- | --- | --- |
| owner_id | uuid | PK, FK → public.memory_letters.owner_id |
| self_token, partner_token | bytea | 각자 name을 비교용으로 마스킹한 뒤 HMAC |
| self_birth, partner_birth | bytea | 각각 필수인 birthday의 MM-DD를 HMAC. 02-29 허용 |
| self_role, partner_role | bytea | 각각 occupation.type과 학교명 또는 직업명인 occupation.name을 묶어 HMAC |
| place_token | bytea | 구조형은 유형, 상세형은 유형과 detail을 묶어 HMAC |
| place_structured | boolean | 구조형 여부. 기존 행은 false |
| place_region_token / place_name_token / place_branch_token | bytea, nullable | [지역·상호·지점](PLACES.md)별 HMAC. 미입력은 NULL |
| age_direction | smallint | partner.ageRelation이 older면 +1, same이면 0, younger면 −1 |
| started_at | date | relationship.startedAt. 일자가 없으면 해당 월 1일을 저장 |
| month_only | boolean | YYYY-MM 입력만 true. 실제 1일과 구분 |
| duration_months | integer | NULL 허용. 년 × 12 + 개월. 한 달 미만은 0, 두 입력이 모두 null이면 미상 |

**입력 예시**에서 김가람이 이봄날을 등록하면 요약에는 `김**`, `이**`가 보인다. 비교에는 `김*람`, `이*날`을 사용한다. 한 글자 이름은 화면에서 `*`로 표시하고 두 글자 이하의 이름은 전체를 비교에 사용한다. 입력 단계에서 미리 가린 이름을 보내면 비교값이 달라질 수 있다.

텍스트는 NFKC 정규화와 공백 정리 후 비교용으로 소문자화한다. 학교 약칭·오탈자·동의어는 자동 보정하지 않는다. 이전 버전의 `partner_birthday` 열은 삭제됐다. 출생 연도와 점수, 후보 목록을 저장하는 열은 없다.

### memory_private.match_key · 비교 키

| 열 | 타입 | 제약과 의미 |
| --- | --- | --- |
| singleton | boolean | PK, 기본 true, true만 허용 |
| secret | bytea | 초기 마이그레이션에서 생성한 난수 32바이트 |

`token()`은 용도별 접두어와 값을 배열로 묶어 HMAC-SHA256을 계산한다. 동일한 입력의 일치 여부가 드러나므로 비교값도 비공개로 취급한다. 등록 중 키를 교체하면 이전 값과 비교가 끊긴다. 키를 브라우저, 로그, 이슈에 복사하지 않는다.

### memory_private.rooms · 후보와 익명 대화

| 열 | 타입 | 제약과 의미 |
| --- | --- | --- |
| id | uuid | PK, 기본 gen_random_uuid() |
| first_id, second_id | uuid | 각각 FK → public.memory_letters.owner_id. 두 값은 달라야 함 |
| first_yes, second_yes | boolean | 각각 기본 false. 각 당사자가 accept를 호출하면 본인 값만 true |
| closed | boolean | 기본 false. 거절·차단·신고 시 true |
| messages | jsonb | 기본 빈 배열. 방당 최대 100건, 허용된 문구 코드만 추가 |

`first_member`와 `second_member`는 각각 한 열에 걸린 고유 인덱스다. 같은 사람이 서로 다른 열에 중복 등장하는 경우까지 DB 제약이 막지는 않는다. `assign_pairs()`가 양쪽 열을 합쳐 후보 수를 검사하므로 방을 직접 INSERT하지 않는다.

내부 메시지 `{"first":true,"code":"hello"}`는 첫 번째 참여자에게 `{"mine":true,"code":"hello"}`로, 두 번째 참여자에게는 `mine=false`로 전달된다. 직접 입력한 메시지는 `code`에 `text:` 접두사와 본문을 저장한다. 이전 문장 코드는 그대로 읽는다.

### X우체국 알림 읽음 상태

`rooms.first_seen`과 `rooms.second_seen`은 두 계정의 읽은 위치를 각각 기록한다. `demo_mailboxes.a_seen`과 `demo_mailboxes.b_seen`은 한 계정의 가상 역할별로 분리되며 방 ID 변경 시 초기화된다. 모두 smallint이고 기본값은 -1이다.

| 값 | 의미 |
| --- | --- |
| -1 | 새 매칭을 열지 않음 |
| 0 | 매칭을 확인함 |
| 1 | 대화가 열린 것을 확인함 |
| 1 + n | 메시지 n개까지 확인함 |

서버는 같은 방에서 현재 메시지 범위 안에 있는 더 큰 값만 기록한다. 새 메시지 수에는 상대가 보낸 것만 포함한다. 대화 종료 또는 만료 후에는 알림을 반환하지 않는다.

### memory_private.reports · 신고

| 열 | 타입 | 제약과 의미 |
| --- | --- | --- |
| room_id | uuid | PK, FK → memory_private.rooms.id. 방당 최대 1건 |
| by_first | boolean | 첫 번째 참여자가 신고했는지 표시 |
| reason | text | wrong_match, unwanted, other 중 하나 |
| created_at | timestamptz | 기본 clock_timestamp() |

신고하면 방이 닫히고 메시지가 비워진다. 신고 사유는 방이 삭제될 때 함께 삭제된다. 별도 증거 보존 기능은 없다.

## 권한과 실행 경로

| 대상 | anon | authenticated | DB 소유자 작업 |
| --- | --- | --- | --- |
| memory_schedule, memory_config() | 조회 | 조회 | 일정 설정 |
| memory_letters | 불가 | 만료 전 본인 조회, 본인 삭제 | 만료 정리 |
| seal_memory(), memory_room() | 불가 | 실행 | 검증 |
| memory_private 테이블 4개 | 불가 | 직접 접근 불가 | 배정·운영 |
| place_component(), place_score(), red_score(), assign_pairs(), purge_expired() | 불가 | 불가 | 내부 계산·배정·삭제 |

여섯 테이블 모두 RLS가 켜져 있다. 공개 RPC는 호출자 권한으로 실행한다. 인증 역할은 내부 스키마 사용 및 `seal_a()`, `exchange()` 실행 권한을 가진다. 두 내부 함수는 소유자 권한으로 실행하며 세션 사용자와 일정, 방 소속을 확인한다. `memory_private`를 Data API 노출 목록에 추가하지 않는다.

## 판정 순서와 경계 사례

1. 마감 뒤 만료 전에 일정의 `matched_at`을 한 번 기록하고 편지 테이블을 잠근다. 등록은 일정 행에 공유 잠금을 잡아 배정과 순서를 맞춘다.
2. UUID 순서로 각 쌍을 한 번만 비교한다. 시작일 차이가 31일을 넘거나 두 사람이 모두 상대를 연상 또는 모두 연하라고 답하면 제외한다.
3. 서로 다른 두 이름 비교값이 양방향으로 일치하는 쌍만 모은다. 한쪽이라도 후보가 여러 명이면 모두 보류한다. 생일이나 점수가 부족한 후보도 이때 포함한다.
4. [배점표](rehearsal/API.md)에 따라 생일이 양방향 일치하면 58점 이상, 한 방향만 일치하면 71점 이상일 때 방을 만든다. 소수점은 반올림하지 않는다.
5. 결과 공개 이후에도 각자 동의해야 메시지를 주고받을 수 있다. 서버는 이름·생일 일치만으로 실제 신원을 확정하지 않는다.

| 가상 사례 | 판정 |
| --- | --- |
| 나머지 만점, 시작일 3일 차이와 기간 1개월 차이 | 97.8점. 후보 조건 충족 시 배정 |
| 나머지 만점, 양방향 생일 불일치 | 70점. 제외 |
| 생일 양방향 일치, 58점 | 후보 조건 충족 시 배정 |
| 생일 한 방향 일치, 69.7점 | 71점 미만이므로 제외 |
| A–B 100점, A–C는 이름 한 방향 불일치 | C는 A의 후보에서 제외. B에게도 다른 후보가 없으면 A–B 배정 |

## 삭제 범위

- 본인 편지 삭제 시 해당 비교값과 해당 방, 방에 속한 대화·신고가 함께 삭제된다. 상대의 편지와 비교값은 남는다.
- Auth 계정 삭제 시 해당 사용자의 편지부터 같은 삭제 경로가 적용된다.
- 거절·차단·신고는 방을 닫고 메시지를 비운다. 편지와 비교값은 유지된다.
- 만료는 조회를 차단한다. [만료 정리](OPERATIONS.md)를 실행해야 모든 편지가 삭제된다. 일정과 키, Auth 계정은 남는다.

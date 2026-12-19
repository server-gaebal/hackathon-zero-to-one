# 기억 매칭 API

가상 데이터로 두 사용자 흐름을 검증하는 Supabase 백엔드입니다. 일정이 없으면 `memory_config()`는 `disabled`를 반환하고 편지 접수가 닫힙니다. 기존 공개 게시판 `demo_entries`는 사용하지 않습니다.

## 화면별 호출

| 작업 | Supabase JS 호출 | 결과 |
| --- | --- | --- |
| 시작 | `supabase.rpc('memory_config')` | 로그인 전에도 호출할 수 있습니다. |
| 봉인 | `supabase.from('memory_letters').insert(letter)` | 인증된 계정마다 한 통만 등록합니다. |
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

질문은 `questions`의 모든 키와 각 키의 허용 코드 배열로 구성합니다. 예시 기본값은 아래와 같습니다. 번역한 문장 대신 코드를 전송하세요.

| 키 | 코드 |
| --- | --- |
| year | early, middle, recent |
| season | spring, summer, fall, winter |
| place | cafe, park, shop |
| scene | rain, train, photo |

아래는 동의 완료 후 보낼 예시입니다. 각 동의는 사용자 선택으로 받습니다. 이름, 연락처, 자유 문장, 상대방 ID를 보내지 마세요.

```json
{
  "answers": {"year":"recent","season":"fall","place":"park","scene":"rain"},
  "adult": true,
  "processing": true,
  "reconnect": true
}
```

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
2. DB 소유자로 [검증 SQL](checks/memory.sql)을 실행합니다. 일정이 없는 DB에서 가상 사용자 7명을 만들어 검증하고 롤백합니다.
3. 두 브라우저로 확인할 때는 테스트 계정 두 개와 아래 실습 일정을 사용합니다. 서버 설정을 바꿀 수 있는 DB 소유자가 SQL을 실행합니다.

```sql
insert into public.memory_schedule(closes_at, opens_at, expires_at)
values (now() + interval '10 minutes', now() + interval '11 minutes', now() + interval '1 day');
```

질문을 바꾸려면 첫 등록 전에 일정의 `questions`에 새 코드 배열을 지정하세요. 이 버전은 DB당 한 시즌만 지원합니다.

4. 두 계정에서 같은 코드 조합으로 가상 편지를 봉인합니다. 마감 후 DB 소유자가 `select memory_private.assign_pairs();`를 실행합니다. 모든 코드가 일치하는 등록이 정확히 두 건일 때만 배정합니다. 재실행해도 다시 배정하지 않습니다.
5. 공개 후 두 계정에서 결과를 확인하고 각각 동의합니다. 한쪽이 철회하면 다른 쪽에서도 방이 닫히는지 확인합니다.
6. 만료 후 DB 소유자가 `select memory_private.purge_expired();`를 실행합니다. 만료 시 조회부터 차단되며 실제 삭제에는 작업 실행이 필요합니다.

## 실제 사용자 접수 전

기본 질문은 시연용입니다. 코드 일치만으로 실제 관계를 확인할 수 없습니다. 실제 접수 전 오매칭 평가, 인증·복구, 요청 제한, 신고 처리와 보존 정책, 배정·만료 삭제 예약 및 실패 알림을 준비하세요. `memory_private`는 Data API에 노출하지 않습니다. 현재 신고는 해당 방이 삭제되면 함께 지워집니다.

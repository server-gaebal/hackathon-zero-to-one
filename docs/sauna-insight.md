# X-AUNA 연애 풀이와 추천 이유

상세 사주에서 **연애 풀이 더 보기**를 누르면 연애 스타일, 애정 표현, 편안함, 속도, 반복 패턴 중 하나를 고를 수 있습니다. 손목키의 **나의 사주 → 지난 풀이 보관함 → 계정에 저장한 연애 풀이**에서 생일을 다시 입력하지 않고 주제별 최근 결과를 읽습니다. **미래의 X**에서는 현재 소개된 상대에게만 **추천 이유 더 보기**가 열립니다.

입장과 기본 사주는 게스트에게 그대로 열립니다. 새 풀이를 선택했을 때 Google 계정을 확인합니다. 로그인 취소, 생성 실패, 시간 초과에는 기본 연애운이나 기존 소개 문구로 돌아갑니다. 기존 무료 횟수와 결제 코드는 건드리지 않습니다. 연애 풀이와 추천 이유에는 별도 결제가 없습니다.

## 로컬에서 확인하기

`npm ci` 후 다음 명령을 실행합니다. 테스트는 임시 PGlite DB에 실제 마이그레이션을 적용합니다. Google 인증과 네트워크는 테스트 대역으로 처리합니다. 운영 계정이나 외부 모델 키가 필요 없습니다.

```sh
npm test
npm run lint
npm run build
```

브라우저에서 로그인부터 직접 확인하려면 Google 테스트 로그인이 설정된 별도 Supabase 프로젝트에 아래 마이그레이션을 적용합니다. `.env.local`에 다음 설정을 넣고 `npm run dev`를 실행합니다. Vite 개발·미리보기 서버와 Vercel 함수가 같은 요청 처리 코드를 사용합니다. 정적 파일만 호스팅하면 API가 실행되지 않습니다.

| 변수 | 설정 |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | 기존 공개 프로젝트 URL과 publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | 같은 프로젝트의 서버 전용 service_role JWT |
| `SAUNA_INSIGHT_PROVIDER` | 로컬 검증에는 `mock`. 비워 두면 새 생성은 꺼집니다. 저장된 개인 풀이의 보관함은 DB 설정만 있으면 열립니다. |
| `SAUNA_INSIGHT_MODEL` | 유료 호출 승인 후에만 공급자가 지원하는 모델 버전 ID를 고정합니다. |
| `OPENAI_API_KEY` 또는 `GEMINI_API_KEY` | 승인 후 선택한 공급자(`openai` 또는 `gemini`)의 키만 서버에 설정합니다. |

모의 응답을 운영 DB에 저장하지 마세요. 보관함은 버전에 관계없이 가장 최근에 저장한 개인 결과를 보여 줍니다. 키, 인증 헤더, 원문, 프롬프트, 채팅을 로그에 기록하지 마세요.

## 요청과 저장

`POST /api/sauna-insight`는 JSON과 `Authorization: Bearer <access_token>`을 받습니다. 성공하면 `{"text":"…"}`와 `Cache-Control: private, no-store`를 반환합니다.

| 용도 | 본문 예시 |
| --- | --- |
| 새 풀이 또는 동일 결과 | `{"topic":"style","facts":{"kind":"reading","stem":8,"season":2,"counts":[0,3,2,2,1]}}` |
| 보관함 읽기 | `{"topic":"style","replay":true}` |
| 현재 추천 이유 | `{"topic":"match","candidate":"<후보 UUID>"}` |

1. [Supabase Auth](https://supabase.com/docs/reference/javascript/auth-getuser)로 토큰과 Google 사용자를 확인합니다. 서버 전용 RPC가 [세션](https://supabase.com/docs/guides/auth/sessions) 소유자와 만료를 조회합니다. 클라이언트가 지정한 계정은 받지 않습니다.
2. 개인 주제는 `style`, `affection`, `comfort`, `tempo`, `pattern`입니다. 오행의 합은 시간 미상일 때 6, 시간 반영 시 8입니다. 일간의 오행도 분포에 들어 있어야 합니다. 임수의 바다 이미지와 최다 기운인 화를 구분하고 동률이면 모두 표시합니다.
3. 추천은 DB에서 현재 상위 30명을 먼저 정한 뒤 토큰을 대조합니다. 두 사람의 일간 관계, 보완 오행, 공통 관심사만 추립니다. 차단·정지·삭제·지나가기·순위 이탈 시 저장된 결과도 읽을 수 없습니다. 기존 `xauna_future_x`의 정렬이나 조건이 바뀌면 `xauna_insight`의 후보 조회도 함께 수정하고 `scripts/insight-db.test.mjs`를 실행합니다.
4. 계정, 주제, 정규화한 입력, 후보, 프롬프트 버전(`love-2`), 공급자와 모델 버전을 고유 키로 사용합니다. DB가 한 요청에만 30초 동안 생성 권한을 줍니다. 나머지는 결과를 기다립니다. 보관함은 개인 주제만 읽고 모델을 호출하지 않습니다.
5. `lovePrompt`의 system과 user만 모델에 전달합니다. 이름, 생일 원문, 성별, 계정·상대 식별자, 자유 입력, 대화, 점수는 모델 입력에서 제외합니다. 서버가 한국어 형식, 3~5문장, 120~240자, 금지 표현과 일부 사실 불일치를 검사합니다. 이 검사로 의미상 오류를 모두 걸러낼 수는 없습니다.
6. DB가 저장 직전에 권한, 입력, 생성 요청 ID와 만료를 다시 확인합니다. 저장된 문장만 일반 텍스트로 보여 줍니다. 계정 변경 시 응답과 표시 중인 문장을 버립니다. 생성 결과는 이전 대화나 브라우저 저장소에 남기지 않습니다.

계정당 1분에 요청 60회, 신규 생성 시도 10회로 제한합니다. 실패도 남용 방지용 시도 수에는 포함됩니다. 모델 대기는 8초, 서버 처리는 13초, 화면 대기는 16초입니다. 실패하면 자신의 예약만 해제합니다. 프로세스 중단 시 예약이 만료된 뒤 재시도합니다. 공급자가 응답했지만 DB 저장 전에 중단되면 다음 시도에서 외부 호출이 다시 발생할 수 있습니다.

## DB 적용과 되돌리기

PostgreSQL 15 이상이 필요합니다. 대상 프로젝트와 미적용 목록을 확인한 뒤 승인된 환경에만 적용합니다. 먼저 `20261226000000_xauna_future_x.sql`까지 적용되어 있어야 합니다. 아래 URL은 격리된 검증 DB용입니다.

```sh
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261226010000_xauna_insight.sql
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/xauna.sql
```

모든 점검 행의 `ok`가 참인지 확인합니다. 회원 탈퇴 시 본인 결과가 삭제됩니다. 소개를 삭제하면 해당 프로필과 연결된 추천 이유도 삭제됩니다.

신규 생성만 멈추려면 `SAUNA_INSIGHT_PROVIDER`를 비웁니다. DB를 되돌릴 때는 API와 보관함 요청을 먼저 중단하고 필요한 데이터를 백업합니다. 다음 SQL은 저장된 풀이와 예약, 관련 제한 기록을 삭제합니다. 기존 매칭과 계정은 유지됩니다. 마이그레이션 이력을 관리하는 환경은 후속 마이그레이션으로 반영합니다.

```sh
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/rollback/20261226010000_xauna_insight.sql
```

## 공급자 결정과 비용

현재 검증용 `mock:1`은 외부 호출이 없어 모델 비용이 0원입니다. [OpenAI Responses](https://developers.openai.com/api/reference/resources/responses/methods/create)와 [Gemini generateContent](https://ai.google.dev/api/generate-content) 어댑터는 테스트 응답으로 검증했습니다. 실제 모델은 미선정입니다.

호출 승인 후 두 경량 모델에 위 임수 예시와 다섯 주제의 동일한 프롬프트를 사용합니다. 응답 전문, 자연스러움, 개인화, 일간·분포 정확도, 감성, 반복 문장, 지연, 입력·출력 및 추가 과금 토큰을 기록합니다. 각 주제의 실측 사용량에 해당 모델의 단가를 곱해 합산한 값이 다섯 주제 최초 생성 비용입니다. 같은 이용량을 가정해 1,000명과 10,000명 비용을 계산하고, 추천 이유는 새 후보별 생성 수를 따로 반영합니다. 실제 비용과 품질은 아직 측정하지 않았습니다.

출시 전에 모델 버전과 예산, 요청 제한 수치, 저장 결과의 보존 기간을 확정합니다. 현재는 계정 탈퇴까지 개인 결과를 유지합니다.

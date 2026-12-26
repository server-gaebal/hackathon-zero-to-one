# X-AUNA 연애 사주와 추천 이유 개발 프롬프트

아래 블록을 개발 채팅에 복사하세요.

```text
x-mas-labs/hackathon-zero-to-one 저장소에서 X-AUNA 연애 사주 풀이와 ‘미래의 X’ 추천 이유에 LLM을 연결해 줘. feat/xauna-love-fortune 브랜치가 병합됐다면 최신 main에서 시작해. 별도 브랜치를 만들고 기존 작업을 보존해. 현재 제공되는 건 규칙 기반 풀이와 프롬프트 모음까지야. 모델과 공급자는 미정이야. 결정 전에는 테스트용 응답으로 검증하고 외부 호출과 운영 배포는 하지 마.

1. 먼저 아래 흐름과 실제 데이터 형태를 확인해.
- public/sauna/fortune.js의 elements, display, afterReading, library와 visit.js의 손목키 동선을 봐. 오행에서 바로 대청 입장, 상세 사주만 보고 입장, 사주를 보고 인연 등록하는 세 경로를 유지해. 게스트도 기존 풀이와 맵을 이용할 수 있어야 해.
- public/sauna/saju.js와 supabase/migrations/20261226000000_xauna_future_x.sql이 계산한 일간, 오행 분포, 후보 순위를 그대로 사용해. LLM은 설명만 맡아. 궁합 점수와 퍼센트는 노출하지 마.
- 상세 사주와 손목키에 ‘연애 풀이 더 보기’, public/sauna/future.js의 person에 ‘추천 이유 더 보기’를 선택지로 추가해. 사용자가 요청할 때만 생성해. 로그인 취소나 오류가 나면 원래 화면에서 계속할 수 있게 해. 기존 무료 횟수와 결제 상태를 변경하지 마.

2. server/love-prompts.ts의 lovePrompt(facts, topic)이 돌려주는 system과 user를 사용해. 30개 중 첫 공개 범위는 enabledReadings의 style, affection, comfort, tempo, pattern과 추천용 match야. 서버에서 허용 목록과 종류를 확인해.
- 예시 {"kind":"reading","stem":8,"season":2,"counts":[0,3,2,2,1]}. 일간 임수의 바다 이미지와 화가 가장 많은 분포를 함께 설명해. counts 순서는 목·화·토·금·수이고 출생 시간 미상은 합계 6, 반영 시 8이야. 동률과 시간 미상을 임의로 채우지 마.
- 예시 {"kind":"match","relation":"상생","element":null,"common":[1,7]}. 두 사람이 공유하는 음악과 산책으로 대화 시작을 제안해. 보완 기운이 없으면 지어내지 마.
- 한국어 해요체 3~5문장, 120~240자. 연애 장면 하나와 시도할 행동 하나를 담아. 운명, 재회 성공, 상대 속마음을 단정하지 마.

3. 서버에 POST /api/sauna-insight를 새로 만드는 안으로 시작해. 실제 배포 경로와 로컬 개발 서버 라우팅을 먼저 확인해.
- future.js의 loadMatch, src/SaunaMatch.tsx의 currentGoogleUser와 requireGoogle, src/christmas/pairing.ts의 authorization을 참고해. 서버에서 세션과 활성 회원 여부를 검증해. 요청 본문의 계정 ID를 신뢰하지 마.
- 추천은 후보 식별자만 받고 서버에서 현재 열람 권한과 차단·삭제 여부를 캐시 조회 전에도 확인해. 모델에는 검증된 facts만 전달해. 이름, 생년월일 원문, 채팅, 계정·후보 ID, 점수, 자유 입력을 보내지 마. 키는 서버 환경변수에만 두고 로그에서 원문과 토큰을 제외해.
- 계정, 주제, 정규화한 facts, promptVersion, 모델 버전으로 DB 캐시를 분리해. 동시 요청은 원자적으로 한 건만 선점하고 나머지는 결과를 재사용해. 실패한 작업은 만료 후 재시도할 수 있게 해. 회원 탈퇴 시 삭제하고 계정 전환 시 이전 응답이 보이지 않게 해.
- 타임아웃, 429, 빈 응답, 형식 오류에는 기존 풀이를 보여 줘. 실패를 성공으로 저장하지 마. 응답은 일반 텍스트로 렌더링해.

4. 테스트에서 비회원 호출 0회, 같은 계정 재열람·동시 요청 합계 1회, 계정 전환, 차단 후 캐시 접근 거부, 장애 복귀를 확인해. npm test, npm run lint, npm run build를 실행해. 변경 파일, 필요한 환경변수 이름, DB 적용 및 롤백 방법, 테스트 결과와 미결정 사항을 PR에 정리해. 모델 비교가 승인되면 같은 예시와 다섯 질문으로 한국어 품질, 지연, 실제 토큰 사용량과 계정당 비용을 비교해.
```

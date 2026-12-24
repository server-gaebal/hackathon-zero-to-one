# X-AUNA · 주파수 싸우나

[xauna.app](https://xauna.app)에서 로그인 없이 입장합니다. 로그인 콜백과 결제 API는 별도 경로에서 유지됩니다.

- `npm ci`와 `npm run dev`를 실행한 뒤 개발 서버의 `/`를 엽니다. `#hall`을 붙이면 중앙 대청에서 시작합니다.
- 게임은 `public/sauna`에 있습니다. Vite 시작 시 `scripts/sauna-assets.mjs`가 의존성에서 폰트, 아이콘과 Three.js를 복사합니다.
- `/api/sauna`는 같은 서버 인스턴스의 방문자에게 위치와 채팅을 중계합니다. 온기와 구매 기록은 브라우저에 저장합니다.
- 소식마루 엽서는 운영 환경에서 비공개 Vercel Blob에 저장합니다. 30일 지난 엽서는 조회에서 제외하며 다음 쓰기에서 정리합니다. 저장소를 연결하지 않은 로컬 개발 서버에서는 재시작 시 엽서가 초기화됩니다.

## 카메라

`public/sauna/camera.js`에서 캐릭터 눈높이부터 어깨 너머 카메라까지의 경로를 검사합니다. 방 크기나 출입구를 바꿀 때는 카메라 경계와 `tests/core/camera.test.ts`도 함께 확인하세요.

## 검증

`npm test`, `npm run lint`, `npm run build` 순으로 실행합니다. 배포 전 대청과 8개 방에서 화면 회전, 문 통과, 앉기와 일어서기를 확인합니다.

데이터베이스 권한을 변경하면 `supabase/checks/privacy.sql`로 브라우저 계정의 접근 범위를 검증합니다.

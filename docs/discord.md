# X-AUNA 디스코드 운영 알림

운영진 전용 비공개 채널을 사용한다. 닉네임, 채팅, 사주 입력값은 보내지 않는다. 인원이 적은 방의 집계로 개인의 활동을 짐작할 수 있으므로 공개 채널에는 연결하지 않는다.

## 알림 기준

- 1분마다 홈페이지와 게임 파일, 실시간 연결, DB 집계를 확인한다. 두 번 연속 실패하면 알리고 정상화되면 복구를 알린다. 홈페이지 번들이나 게임 메인 파일이 바뀌어도 알린다.
- 동접이 기본 20 이상으로 올라가면 알린다. 반복 알림은 15분간 제한한다. 접속 탭 기준이라 한 사람이 여러 번 잡힐 수 있다.
- 5분마다 재회·짝사랑·새 인연의 현재 연결 쌍 수를 비교한다. 순변화가 있을 때만 알린다. 그사이 성사와 해제가 상쇄될 수 있다.
- 시작 시와 매시 첫 점검에 방별 인원과 매칭 성사율을 요약한다. 한국 시간 오전 9시 이후 첫 보고에는 전날 GA4 활성·신규 사용자, 세션당 참여 시간과 62개 게임 이벤트 중 발생한 항목도 붙인다. GA4 수치는 수집에 동의한 이용자 기준이며 집계 지연이 있을 수 있다.
- GitHub 알림은 별도로 동작한다. 같은 저장소 PR 검사와 production 배포 상태 이벤트의 성공·실패를 알린다. 배포 상태 이벤트가 들어오지 않으면 파일 변경 감지만 가능하다.

## 연결 순서

1. [디스코드 개발자 포털](https://discord.com/developers/applications)에서 봇을 만들고 서버에 초대한다. 운영 채널 보기, 메시지 보내기, 링크 첨부 권한을 준다. 개발자 모드에서 채널 ID를 복사한다. [채널 웹후크](https://docs.discord.com/developers/resources/webhook) 하나로도 연결할 수 있다.
2. Node 22.13 이상에서 저장소 루트에 아래와 같이 설정 파일을 준비한다. 토큰, 웹후크 주소, 키 파일은 채팅·이슈·Git에 올리지 않는다.

```sh
npm ci
npm run discord:preview
(umask 077 && set -C && sed "s/^XAUNA_MONITOR_SECRET=$/XAUNA_MONITOR_SECRET=$(openssl rand -hex 32)/" scripts/discord/env.example > .env.discord)
```

3. .env.discord에 DISCORD_BOT_TOKEN과 DISCORD_CHANNEL_ID를 넣거나 DISCORD_WEBHOOK_URL만 채운다. XAUNA_ALERT_THRESHOLD는 원하는 동접 기준으로 수정한다. 실제 테스트 한 건은 `npm run discord -- --test`로 보낸다.
4. [PR #96](https://github.com/x-mas-labs/hackathon-zero-to-one/pull/96)의 20261227000000_xauna_dashboard.sql 다음에 20261227010000_xauna_monitor.sql을 적용하고 [DB 검증 절차](../supabase/README.md)를 따른다. Vercel Production에 위에서 생성된 XAUNA_MONITOR_SECRET을 동일하게 설정하고 모니터 서버 코드를 배포한다. 기존 VITE_SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY가 서버에 필요하다. 봇에 DB 키를 복사하거나 모니터 비밀키에 VITE_ 접두사를 붙이지 않는다.
5. 일일 보고가 필요하면 [GA4 Data API](https://developers.google.com/analytics/devguides/reporting/data/v1) 사용 설정 후 서비스 계정 이메일을 GA4 속성 뷰어로 추가한다. 작업 서버에 GA4_PROPERTY_ID로 숫자 속성 ID를, GA4_SERVICE_ACCOUNT_JSON으로 한 줄 JSON을 넣는다. G-로 시작하는 측정 ID는 조회에 쓸 수 없다.
6. GitHub 알림을 받으려면 워크플로가 main에 반영된 뒤 저장소 Settings → Secrets and variables → Actions에 3번에서 선택한 디스코드 설정만 같은 이름으로 등록한다.

## 상시 실행

`npm run discord -- --once`로 한 번 점검하고 채널에서 실제 집계 상태를 확인한다. 이후 상시 켜진 서버에서 `npm run discord` 또는 아래 Docker 방식 중 하나로 한 개만 실행한다.

```sh
docker build -f scripts/discord/Dockerfile -t xauna-discord .
docker run -d --restart unless-stopped --name xauna-discord --env-file .env.discord -v xauna-alerts:/opt/xauna/.xauna-discord xauna-discord
```

.xauna-discord/state.json에 이전 집계와 전송 시각을 저장한다. 삭제하면 첫 보고가 반복될 수 있다. 알림이 끊기면 작업 서버의 실행 상태와 로그, 채널 권한을 확인한다. 봇 자체가 중단되면 장애 알림도 중단된다.

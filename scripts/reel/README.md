# x-mas 웹 시연 영상

앱 루트에서 실행한다. Node.js와 FFmpeg, ffprobe가 필요하다. 로컬 Vite 서버를 사용하며 운영 환경 변수 없이 촬영한다.

```sh
npm ci
npm install --no-save --package-lock=false playwright@1.61.1
npx playwright install chromium
npm run dev -- --port 5472 --host 127.0.0.1 --strictPort
```

별도 터미널에서 같은 폴더를 연다.

```sh
node scripts/reel/shoot.cjs
node scripts/reel/edit.cjs
```

원본은 기본적으로 ../tmp/web-takes에 저장하고 무음 영상을 ../output/x-mas-web-demo.mp4로 내보낸다. TAKES와 OUT 환경 변수로 경로를 바꿀 수 있다. titles.json의 각 행은 장면 이름, 자막, 초 단위 길이다. 첫 장면 번호는 0이다. 한 장면만 다시 찍으려면 촬영 명령 끝에 번호를 붙인다. 편집 명령은 모든 장면을 합치고 길이와 비디오 스트림을 검사한다.

매칭과 채팅은 가상 참여자 시연이다. 각 장면은 별도 브라우저 컨텍스트에서 실행한다. 선물함은 예시 데이터로 채운다. 미니게임 없이 13개 장면을 촬영한다. 각 장면의 한글 요소에서 Chromium이 사용한 글꼴을 기록한다. 1920×960 화면 위에 120px 자막 영역을 추가해 1920×1080, 30fps로 출력한다.

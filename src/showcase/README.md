# x-mas 발표용 웹 앱

[GitHub Pages](https://winterflw.github.io/x-mas-showcase/)에서 우측 상단 **시연**을 누르면 11개 장면이 약 45초간 진행된다. 화면을 직접 누르면 자동 진행이 멈춘다. 상단 재생 버튼으로 이어서 보거나 목록에서 원하는 장면으로 이동한다. Esc로 종료한다.

첫눈은 앱에 포함된 영상을 사용한다. 기억 편지, 수락, 채팅과 소개팅은 가상 데이터이며 실제 매칭이나 결제, 이메일 발송은 수행하지 않는다. 시연용 상태는 장면을 나가면 초기화된다. 미니게임은 포함하지 않는다.

저장소 루트에서 `npm ci` 후 `npm run build:showcase`를 실행한다. `python3 -m http.server 5472 --bind 127.0.0.1 --directory dist/showcase`로 확인한다. 공개 페이지에는 [시연 전용 저장소](https://github.com/WinterFlw/x-mas-showcase)의 main 브랜치에 정적 결과물만 올린다. 일반 앱 빌드와 팀 저장소 main 브랜치 배포는 별개다.

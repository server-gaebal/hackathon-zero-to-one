# X-AUNA 이용 통계

## 연결

1. 팀 소유의 GA4 속성에서 웹 스트림을 만든다. 주소는 https://xauna.app, 시간대는 서울을 권장한다. [측정 ID 찾기](https://support.google.com/analytics/answer/12270356?hl=ko)
2. 스트림의 **향상된 측정**을 끈다. 자동 폼·클릭·주소 변경 추적이 게임 이벤트와 섞이지 않게 한다. 연결된 외부 태그와 사용자 제공 데이터 수집도 사용하지 않는다. [설정 항목](https://support.google.com/analytics/answer/9216061?hl=ko)
3. Vercel의 Production 환경에 VITE_GA4_MEASUREMENT_ID를 G-로 시작하는 웹 측정 ID로 지정한 후 다시 빌드한다. Pages를 쓸 때는 같은 이름의 저장소 변수를 사용한다. 비어 있으면 배너와 태그 모두 비활성화한다. 개발·미리보기에서는 비워두거나 별도 테스트 스트림만 쓴다.
4. 관리의 맞춤 정의에서 이벤트 범위 측정기준 room_name, play_mode와 이벤트 범위 측정항목 active_ms(밀리초)를 만든다. 핵심 이벤트 후보는 future_registered, reunion_saved, crush_saved다.
5. 새 브라우저에서 거절 시 Google 태그 요청이 없는지 확인한다. 동의 후 실시간 보고서에서 game_open, check_in, hall_enter를 확인한다. 아이스방과 편백방으로 이동한 뒤 room_enter와 room_time을 구분해 확인한다. 손목키에서 끈 뒤 다시 방문하면 태그를 로드하지 않아야 한다.

## 해석

동의한 브라우저만 집계한다. 첫 방문에서 배너를 지나친 경우 수집하지 않는다. 손목키에서 나중에 동의하면 그 시점부터 집계하고 이전 행동을 재전송하지 않는다. 철회는 이후 수집을 중단하며 이미 수집된 데이터 삭제와는 별개다. 활성 사용자 수는 실인원이나 실시간 동접자 수와 다르다.

- 유입은 세션 소스와 매체, 재방문은 코호트로 본다. 예시 링크는 https://xauna.app/?utm_source=instagram&utm_medium=social 이다. 일반 URL 쿼리와 해시는 제외하고 허용된 소스와 매체만 사용한다. 앱에서 출처를 숨기면 직접 방문으로 보일 수 있다.
- 게임 문서당 page_view 한 번을 직접 보낸다. 방을 바꿀 때는 페이지뷰를 늘리지 않는다. 첫 방문에는 동의 시점에 game_open이 찍히므로 동의 전 이탈은 보이지 않는다.
- 입장 분석은 사용자 기준 열린 퍼널로 본다. reception_view → nickname_confirm → key_received → check_in 흐름에서 별명 재사용과 건너뛰기를 별도 분리한다. 같은 탭에서 키를 복원하면 카운터를 다시 거치지 않는다. 방 링크로 직접 들어오면 hall_enter를 건너뛸 수 있다.
- 방 인기도는 room_name별 room_enter 사용자 수와 횟수를 구분한다. hall_enter는 대청 전용이다. room_time은 창 포커스 상실, 탭 숨김, 퇴장, 모드 변경 등으로 쪼개지는 구간이다. 방별 총 시간은 active_ms 합계, 방문 사용자당 시간은 그 합계를 해당 방 사용자 수로 나눈다. 구간 개수를 입장 수로 쓰지 않는다. 포커스가 있는 채로 자리를 비운 시간은 포함될 수 있다. 앱 강제 종료 시 마지막 구간이 누락될 수 있다.
- 인연 등록은 future_start 대비 future_registered 사용자 비율을 본다. 답변 수정과 중복 등록은 신규 완료에서 제외한다. 추천 대화 화면 열기는 실제 매칭 건수가 아니다. 서버 성사율과 동접자는 별도 집계가 필요하다.

## 게임 이벤트 사전

| 구간 | 이벤트 |
| --- | --- |
| 카운터 | game_open, reception_view, nickname_confirm, nickname_edit, guide_view, guide_skip, intro_skip, key_received, chart_skip, check_in |
| 사주 | chart_start, elements_view, elements_only, reading_view, reading_replay, reading_summary, insight_view |
| 인연 등록 | future_start, future_traits, future_ideal, future_preferences, future_registered |
| 추천과 보관 | suggestion_view, suggestion_chat, reunion_start, reunion_saved, crush_start, crush_saved |
| 이동과 휴식 | hall_enter, room_enter, room_time, wrist_open, check_out, map_open, plan_open, mode_solo, mode_together |
| 소리와 채팅 | music_off, music_on, volume_change, chat_global, chat_room, chat_rooftop, outfit_share |
| 간식 | egg_start, egg_complete, egg_eat, egg_share, sikhye_drink, sikhye_cheers |
| 상호작용 | wish_pour, postcard_publish, shop_purchase |
| 팝업 | board_open, closet_open, shop_open, help_open, rest_open, mailbox_open, fortune_open, future_open, memory_open |

room_name은 counter, hall, postcards, lounge, rooftop, reunion, crush, contact, release, luck, money, sleep, esteem, hinoki, ice 중 하나다. play_mode는 counter, solo, together다. 채팅은 본인이 보낸 메시지를 서버에서 돌려받을 때 센다. 함께 먹는 동작은 참여자별로 기록한다. 구체적인 취향, 입력값, 생년월일, 닉네임, 키 번호, 계정 ID, 대화, 사주 원문을 매개변수에 넣지 않는다. 이벤트를 추가할 때는 public/sauna/analytics.js의 고정 목록과 이 표를 함께 갱신한다.

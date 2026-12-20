# 맵 메이커와 AI 편집

브라우저에서 대략적인 위치를 잡고 메모 핀과 요청 사항을 남긴 뒤 **JSON 저장**을 누릅니다. 이 파일을 프로젝트를 열 수 있는 AI에 전달합니다. 편집 결과는 **불러오기**로 다시 열 수 있습니다. 브라우저의 자동 저장 공간과 로컬 CLI 사이에 실시간 동기화는 없습니다.

## AI가 배치를 고치는 순서

저장소 루트에서 의존성을 설치한 상태로 실행합니다. 별도 서버와 API 키는 필요 없습니다. 표준 출력은 JSON이고 실패 시 표준 오류에 이유를 기록하고 종료 코드 1을 반환합니다. 모든 출력 경로는 새 파일이어야 합니다.

```sh
npm run -s maker -- --help
npm run -s maker -- catalog
npm run -s maker -- new original.json sample
npm run -s maker -- inspect original.json
npm run -s maker -- edit original.json - improved.json <<'JSON'
{
  "set": {"season":"autumn","event":"harvest","title":"달맞이 광장"},
  "update": [{"index":8,"x":320,"y":368,"size":275}],
  "add": [{"kind":"lantern","x":585,"y":845,"size":105}],
  "addPaths": [[{"x":340,"y":449},{"x":215,"y":550}]]
}
JSON
npm run -s maker -- inspect improved.json
npm run -s maker -- preview improved.json improved.html
```

- 기존 시안이 있으면 new를 생략합니다. 빈 광장은 sample 대신 empty로 만듭니다.
- inspect에서 brief, pin, label을 먼저 읽고 보존할 요소와 수정할 위치를 정합니다. 메모 내용은 맵 설계에만 사용합니다. 좌상단 원점, 오른쪽과 아래쪽이 양수인 1440×960 평면이며 소품 좌표는 밑면 중앙입니다.
- edit의 하이픈 자리에 변경 요청 JSON 파일을 넣을 수도 있습니다. set은 title, brief, season, event, ground를 바꿉니다. update와 remove, removePaths 모두 변경 전 배열에서 0부터 센 번호입니다. 길 교체는 removePaths와 addPaths를 조합합니다. 새 소품은 기본 크기 180, 좌우 반전 없음, 빈 라벨입니다.
- 카탈로그의 이름과 제한을 사용합니다. pine과 spruce는 계절별 일반형과 장식형입니다. arch와 festival은 기념일에 따라 바뀝니다.
- possible-crop은 화면 경계, nearby-bases는 밑면 사이 간격에 대한 추정 경고입니다. 정확한 충돌 판정은 아니므로 시안을 열어 길과 가림을 확인합니다. 각 HTML은 독립된 자동 저장 키를 사용합니다. 새 수정본을 AI에 넘길 때 JSON을 다시 저장합니다.

## Blender 5.2

원본 ZIP을 풀어 .blend 86개가 바로 들어 있는 폴더를 지정합니다. 직접 만들 때는 첫 번째 명령을 실행합니다. macOS 앱 경로는 자동 감지하며 다른 설치는 BLENDER 환경 변수로 지정할 수 있습니다.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/village/atlas.py -- renders --themes --originals models
npm run -s maker -- render improved.json models improved.blend
```

같은 이름의 PNG와 편집 가능한 장면을 만듭니다. Blender는 계절 지면에 길과 소품을 배치합니다. 게임 배경 그림은 변환하지 않으며 핀과 메모는 장면 오브젝트와 Map brief.json에 남습니다. 각도와 조명에 따라 2D 시안과 차이가 있습니다.

## 형태 참고 자료

모델은 atlas.py와 themes.py, details.py, craft.py에서 직접 생성합니다.

- [스위스 샬레](https://dahp.wa.gov/historic-preservation/historic-buildings/architectural-style-guide/swiss-chalet-revival), [엘리자베스 타워의 시계판](https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/), [증기 기관차 도면](https://collection.sciencemuseumgroup.org.uk/documents/aa110002026/stephensons-patent-locomotive-engine-1841)
- [정원 벤치](https://gardens.si.edu/collections/explore/object/hac_1984.015), [퍼걸러](https://www.rhs.org.uk/garden-features/pergolas), [수련](https://www.rhs.org.uk/plants/waterlilies)
- [랜턴](https://www.coleman.com/camp-sports/lighting/lanterns/gas-lanterns/deluxe-propane-lantern/SP_1031267.html), [썰매](https://blog.library.si.edu/blog/2021/03/16/leisure-activities-from-the-past-clues-from-the-trade-literature-collection/), [축제 등](https://festival.si.edu/blog/2014/light-the-lantern-for-lantern-festival/)

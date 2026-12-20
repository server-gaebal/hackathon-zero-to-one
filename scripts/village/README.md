# 크리스마스 우체국

저장소 루트에서 `npm run dev`를 실행해 광장을 연다. 이전 예제 게시판은 `?board`로 열 수 있다. 광장에서 방향키, WASD, 클릭, 터치 드래그로 이동한다. 주민이나 건물을 누르거나 가까이 가서 E를 누르면 대화가 열린다.

## 열차와 광장

- 첫 방문 시 닉네임 입력 전에 첫눈 영상을 재생한다. 동작 줄이기 설정이나 광장 바로가기에서는 자동 재생을 건너뛴다. 마을 안내에서 소개를 다시 보고, 크리스마스역에서는 성탄 특급도 탈 수 있다. 미리보기 주소는 `?intro=snowfall`이다.
- `src/village/railway.ts`는 초 단위 재생 위치를 받아 입구, 승강장, 열차, 승하차, 포옹을 그린다. `RailwayIntro.tsx`가 재생, 정지, 건너뛰기와 광장 전환을 맡는다.
- `src/village/world.ts`는 광장과 캐릭터의 월드 좌표를 화면에 투영한다. `Village.tsx`는 캐릭터 선택, 주민 대화, 편지 보관과 카드 저장을 맡는다.
- 개발용 빨간 편지 시연은 `npm run letter`로 포트 5197에서 실행한다. 정적 배포와 단일 파일에서는 한 통만 브라우저에 저장한다. 편지를 실제로 발송하지 않는다.

## 오프라인 파일 만들기

```sh
node scripts/village/standalone.mjs dist-village.html
```

결과 HTML에는 이미지, 폰트와 라이선스가 들어 있다. 인터넷 없이 열 수 있다.

## 원본 장면 다시 렌더링하기

Blender 5.2와 cwebp를 사용했다. 웹 앱 실행에는 필요하지 않다. macOS에서는 아래의 blender 대신 Blender 앱 내부 실행 파일의 전체 경로를 사용하면 된다. 각 장면의 품질을 빠르게 검토하려면 final을 draft로 바꾸고 별도 폴더에 출력한다.

```sh
mkdir -p dist/art
for part in all sprites people rail embrace; do
  blender -b --factory-startup --python-exit-code 1 -P scripts/village/render.py -- "$part" final dist/art
done
for file in dist/art/*.png; do
  cwebp -quiet -q 91 "$file" -o "public/village/$(basename "$file" .png).webp"
done
```

광장과 승강장은 각각 27도, 17도 직교 카메라다. 레이어 크기나 카메라를 변경하면 렌더링 스크립트와 해당 장면의 웹 좌표를 함께 조정한다.

## 광장과 멀티플레이

- 크리스마스역 `/#post`, 중앙 광장 `/#common`, X우체국 `/#xpost`로 바로 입장할 수 있다. 상단 이동 메뉴나 길 끝 이정표를 이용한다. 중앙 광장의 분수를 누르면 소원 동전을 던진다.
- 모닥불 광장 `/#camp`, 눈사람 들판 `/#snow`, 재회의 정원 `/#garden`도 바로 입장할 수 있다. 이동 지도에는 여섯 장소가 모두 표시된다. 현재 위치를 다시 선택하면 지도가 닫힌다.
- 지도 미니어처는 저장소 루트에서 Blender 5.2와 cwebp로 `sh scripts/village/render-atlas.sh`를 실행해 갱신한다. macOS에서는 `BLENDER=/Applications/Blender.app/Contents/MacOS/Blender sh scripts/village/render-atlas.sh`를 사용한다. `plazas.ts`의 장소 ID와 `public/village/atlas-{id}.webp`가 일치해야 한다.
- 게임과 메이커가 공유하는 하트 랜턴, 코코아 잔, 선물 썰매는 `sh scripts/village/render-atlas.sh --themes --only winter-lantern,winter-cocoa,winter-sled`로 768px 투명 WebP 파일을 다시 생성한다. 작은 장식은 `details.py`에서 재질별 메시로 묶는다.
- `npm run dev` 또는 빌드 후 `npm run preview`에서 같은 주소를 두 브라우저로 열고 같은 광장에 들어가면 인원과 이동이 동기화된다. 실시간 통신 경로는 `/api/plaza`다. Vercel용 진입점은 `api/plaza.ts`다. 배포 시 저장소 루트에서 Vite 정적 자산과 Node 함수가 함께 제공되어야 한다.
- 월드 서버는 같은 프로세스에 연결된 사람끼리만 광장, 좌표, 캐릭터, 동작을 공유한다. 여러 인스턴스가 동시에 요청을 처리한다면 인스턴스 간 메시지를 공유할 별도 서비스가 필요하다. 편지 내용은 위치 서버로 보내지 않는다. 정적 파일만 올린 경우와 단일 HTML 파일은 혼자 플레이한다.
- 모닥불 배경은 render.py의 camp, camp-empty 모드로 각각 렌더링한다. 중앙 광장은 같은 인자 형식으로 square.py에 common 모드를 지정한다.

## X우체국, 눈사람 들판과 광고판

`/#xpost`는 실내 접수 창구로 연결된다. 이동 지도에는 빨간 우체통으로 표시한다. `/#snow`에서는 눈사람을 만들 수 있다. 아래 명령으로 배경, 인사 동작, 광고 이미지와 배경 썸네일을 갱신한다.

```sh
mkdir -p ../tmp/art
for scene in xpost postroom postroom-smile snowfield popo board posters; do
  blender -b --factory-startup -t 4 -P "scripts/village/${scene%-smile}.py" -- "$scene" final ../tmp/art
done
for image in xpost postroom postroom-smile snowfield popo ad-stand ad-yapp ad-goorm ad-zerocho ad-hyangro; do
  cwebp -q 91 "../tmp/art/$image.png" -o "public/village/$image.webp"
done
for place in xpost snowfield common camp-empty; do
  cwebp -resize 576 0 -q 84 "public/village/$place.webp" -o "public/village/map-$place.webp"
done
```

광장별 광고는 `src/village/promotions.ts`에서 지정한다. `poster`는 `public/village`의 WebP 파일 이름에서 확장자를 뺀 값이다. 그림은 왼쪽에 배치하고 오른쪽 45%는 이름과 설명이 들어가도록 비워 둔다. 같은 이미지가 광장 간판과 상세 창에 표시된다.

## X를 찾습니다

중앙 광장 시계탑 앞 게시판과 크리스마스역, X우체국의 사연 게시판 버튼으로 연다. 일반 글과 댓글은 브라우저에 보관한 임의의 키로 삭제한다. 같은 키로 다시 투표하면 취소되고 반대 방향으로 투표하면 기존 표가 옮겨간다. 추천순은 따봉 수에서 비추 수를 뺀 값으로 정렬한다. 예시 글과 댓글은 storySeeds.ts에서 관리한다.

- `/api/stories`는 한 서버의 메모리에서 방문자 글 40개, 사연당 댓글 30개까지 최대 24시간 보관한다. 다른 서버에 연결되거나 서버가 재시작하면 글이 보이지 않을 수 있다. 숨기기는 해당 브라우저에만 적용된다.
- 이동 메뉴의 소개팅은 `/api/dates`를 쓴다. 같은 서버에 동시 접속한 성인 데모 사용자끼리 조건이 맞고 서로 호감을 보내면 선택형 대화가 열린다. 전 연인 정보는 소개팅 서버에 전달하지 않는다.
- 오프라인 HTML에서는 예시 사연만 볼 수 있다. 온라인 기능은 Vite 개발 서버 또는 Vercel의 Node API가 필요하다.

## 재회의 정원과 기억 트리

마을 이동 메뉴, 게시판 사연 하단 또는 X우체국의 봉인한 편지에서 재회의 정원(`/#garden`)을 연다. 꽃 아치나 마음등 버튼을 누르면 짧은 문구를 선택하거나 최대 40자까지 직접 쓸 수 있다. 정원은 혼자 걷는 장면으로 선택한 문구는 저장하거나 상대에게 보내지 않는다.

설문에는 유효한 답변 수에 따라 `memory-tree-0.webp`부터 `memory-tree-6.webp`까지 표시한다. 정원과 장식별 트리의 Blender 렌더 명령은 각각 garden.py와 memory-tree.py 상단에 있다. 사연 게시판에 쓰이는 map-garden.webp는 정원 배경을 가로 576px로 축소한다.

## 포포 꾸미기

눈사람 만들기에서 2단은 눈 16개, 3단은 24개를 모은다. 마지막 눈을 모을 때 각각 `snow2`, `snow3`에 기록을 제출한다. 들판에서 직접 쌓는 게임은 `snow`를 사용한다. 순위표는 서버 인스턴스마다 별도로 유지되며 재시작 시 초기화된다. 꾸미기 시간은 포함하지 않는다. 기본 2단은 기존 `popo.webp`를 사용한다. 아래 명령으로 나머지 71가지 모자·목도리·표정 조합을 다시 만들 수 있다.

```sh
mkdir -p ../tmp/popo
for mode in wardrobe wardrobe3; do
  blender -b --factory-startup -t 6 --python-exit-code 1 -P scripts/village/popo.py -- "$mode" final ../tmp/popo
done
for file in ../tmp/popo/popo-*.png ../tmp/popo/popo3-*.png; do
  cwebp -q 89 "$file" -o "public/village/$(basename "$file" .png).webp"
done
```


## 역 지도와 소품 렌더링

역 바닥은 전경과 옛 우체통을 렌더 대상에서 제외한다. 이동 지도에는 전경을 포함한 별도 카메라 출력이 필요하므로 square.webp를 축소해 덮어쓰지 않는다. 아래 명령은 저장소 루트에서 실행한다.

```sh
mkdir -p dist/art
blender -b --factory-startup -t 6 --python-exit-code 1 -P scripts/village/render.py -- world final dist/art
cwebp -q 91 dist/art/square.png -o public/village/square.webp
cwebp -resize 576 0 -q 89 dist/art/map-square.png -o public/village/map-square.webp
blender -b --factory-startup -t 5 --python-exit-code 1 -P scripts/village/keepsakes.py -- keepsakes final dist/art
blender -b --factory-startup -t 4 --python-exit-code 1 -P scripts/village/memory-tree.py -- wish-tree final dist/art
cwebp -q 94 dist/art/wish-tree.png -o public/village/wish-tree.webp
for name in treat-soft treat-cocoa treat-gold treat-coal match-letter match-heart wish-lantern wish-coin post-desk robin; do
  cwebp -q 93 "dist/art/$name.png" -o "public/village/$name.webp"
done
```

소품 일부만 렌더링할 때는 keepsakes 대신 gifts(마시멜로, 매칭 소품, 동전) 또는 post(안내새, 우체통, 마음등)를 지정한다.

### 맵 메이커

개발 서버에서 `/?maker`를 열면 브라우저에 저장되는 배치 시안을 편집할 수 있다. 소품을 끌어 놓거나 선택한 뒤 화면을 누른다. 길은 드래그하고 메모 핀은 터치로 배치한다. 시안은 한 기기에 한 개만 자동 저장되므로 다른 시안으로 바꾸기 전 JSON을 내려받아 둔다. PNG에는 배치와 기획 문구가 함께 들어간다. 플레이 맵을 교체하거나 서버에 업로드하지 않는다.

계절마다 16종, 기념일과 기본 테마마다 2종의 소품이 있다. 계절 들판은 계절과 함께 바뀌고 기존 장소 사진은 겨울 배경을 유지한다. 소품의 기준점은 아래쪽 중앙이며 좌표계는 왼쪽 위에서 시작하는 1440 × 960이다.

```sh
node scripts/village/standalone.mjs Map-Maker.html --maker
sh scripts/village/render-atlas.sh --themes --originals /tmp/Models
blender -b --factory-startup --python-exit-code 1 -P scripts/village/assemble.py -- plan.json /tmp/Models draft.blend
```

Blender 5.2와 cwebp로 WebP와 편집용 원본을 생성한다. `--only event-white`처럼 이름을 지정하면 일치하는 소품만 다시 렌더링한다. 원본은 배포 폴더 밖의 새 디렉터리에 생성한다. 조립 스크립트는 새 파일명으로 실행한다. 경로와 배치물은 3D 초안으로 만들고 메모와 기획 문구는 Blender의 `Map brief.json` 텍스트에 보존한다. 기존 장소의 배경 사진은 입체로 복원하지 않는다. 실제 게임에 반영하기 전 조형물 사이 간격, 캐릭터 이동과 충돌 경계, 카메라 범위, 상호작용을 별도로 조정한다.

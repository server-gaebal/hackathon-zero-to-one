# 크리스마스 우체국

저장소 루트에서 `npm run dev`를 실행해 광장을 연다. 이전 예제 게시판은 `?board`로 열 수 있다. 광장에서 방향키, WASD, 클릭, 터치 드래그로 이동한다. 주민이나 건물을 누르거나 가까이 가서 E를 누르면 대화가 열린다.

## 열차와 광장

- 브라우저 탭에서 처음 방문하면 열차가 출발한다. 동작 줄이기를 설정한 경우 바로 광장으로 들어간다. 오른쪽 위 기차 버튼으로 선택한 캐릭터의 여정을 다시 볼 수 있다.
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

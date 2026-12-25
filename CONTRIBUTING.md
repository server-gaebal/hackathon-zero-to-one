# 팀 작업 시작하기

GitHub Issues에서 맡을 작업을 찾아 댓글을 남기세요. 새 작업은 작업 또는 버그 양식으로 등록하세요.

## 로컬에서 실행하기

- 쓰기 권한이 있으면 초대를 수락한 후 원본 저장소를 복제하세요.
- 쓰기 권한이 없으면 GitHub에서 **Fork**를 선택한 후 본인 포크를 복제하세요.

Node.js 버전은 [README](README.md#bootstrap)에서 확인하세요. 저장소 폴더에서 실행하세요. 브랜치 이름은 작업에 맞게 바꾸세요.

```bash
git switch -c feat/share-button
npm ci
npm run dev
```

Supabase 설정을 비워 두면 화면에 **Preview mode**가 표시됩니다. 운영 DB 없이 개발할 수 있습니다. `.env.local`은 커밋하지 마세요. 공개 이슈와 PR에는 개인정보나 비밀 키가 포함된 로그와 화면을 올리지 마세요.

## 변경 사항 보내기

1. 변경한 파일을 커밋하고 `git push -u origin HEAD`로 작업 브랜치를 올리세요.
2. 원본 저장소의 `main`을 대상으로 풀 리퀘스트(PR)를 여세요.
3. 관련 이슈와 확인 방법을 적으세요. 병합할 때 이슈를 닫으려면 본문에 `Closes #12`처럼 적으세요.
4. **PR checks** 결과를 확인하세요. 실패한 검사는 로컬에서 `npm test`, `npm run lint`, `npm run build` 중 해당 명령으로 재현하세요. **3D render**가 실패하면 `npx playwright install chromium`으로 브라우저를 한 번 받은 뒤 `npm run test:render`로 재현하세요.

PR에서는 미리보기 모드로 빌드합니다. `main`에 병합하면 GitHub Actions가 GitHub Pages에 자동 배포합니다.

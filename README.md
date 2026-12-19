# Hackathon Zero to One

## 크리스마스 기억 편지 시연

`npm ci` 후 `npm run dev`로 실행합니다. 가상의 두 참여자를 한 탭에서 번갈아 조작합니다. 새로고침하면 처음부터 시작합니다.

1. A로 **기억 남기기**를 선택하고 성인 확인 후 첫 질문에서 **예시 입력**을 누릅니다. 일곱 답변을 검토하고 두 가지 동의 후 봉인합니다.
2. **B로 전환하기**를 눌러 B의 예시로 같은 과정을 진행합니다. **데모 결과 공개하기**와 **편지 개봉하기**를 누릅니다.
3. B가 대화를 원해도 아직 메시지를 보낼 수 없습니다. 상단 A 버튼으로 바꿔 편지를 열고 동의하면 문장 선택형 대화가 열립니다. 차단 후 B로 전환해 양쪽 모두 닫혔는지 확인합니다.
4. 홈에서 **소원 카드 만들기**를 선택하면 기억 등록 없이 PNG를 저장하거나 공유할 수 있습니다.

### 구현 범위

- 실제 개인정보는 입력하지 마세요. `npm run dev`에서는 봉인 후 탭마다 다른 비교값만 로컬 개발 서버로 보내며, 두 참여자의 상태와 문장 코드를 최대 30분간 메모리에 둡니다. 신고도 시뮬레이션입니다. 정적 빌드에서는 같은 규칙을 브라우저 안에서 실행합니다. 두 방식 모두 실사용자 인증이나 Supabase 운영 데이터와 연결되지 않습니다.
- 시연용 공개 기준은 2026년 12월 25일 0시 KST입니다. 두 편지를 모두 봉인하면 데모 버튼으로 일찍 공개할 수 있습니다. 생일 모름은 데모에서만 허용합니다. 운영 전에는 [서버 계약](supabase/README.md)과 실제 일정을 확인하세요.
- `src/christmas/Christmas.tsx`의 `features`에서 기억 등록, 소원 카드, 프리미엄 엽서 미리보기를 각각 전환합니다. 프리미엄은 기본 숨김이며 결제는 없습니다.
- `theme.css`의 `.backdrop`과 BG01~BG05 선택자에서 배경을 바꿉니다. `Guide.tsx`의 `clips`에 모션 ID별 영상 경로를 넣습니다. 영상이 없거나 동작 줄이기를 설정하면 새 일러스트가 표시됩니다. `Questions.tsx`는 질문 7개의 공통 폼입니다.

아래는 기존 해커톤 템플릿 안내입니다. Supabase 게시판 예제는 현재 앱 진입점에서 사용하지 않습니다.

[팀 작업 시작하기 · 브랜치와 PR 안내](CONTRIBUTING.md)

## Bootstrap

Install the required Node version, then run the one-command bootstrap:

```bash
./scripts/init.sh
```

This installs the locked dependencies when `package-lock.json` is present. Supported versions are Node 20.19+, Node 22.13+, or Node 24+.

### Use this template or fork it

`Use this template` creates a new repository without this repository's commit history. Clone that new repository; its `origin` already points to your target repository.

A fork preserves its relationship to the source project and is better when you intend to contribute improvements back. Clone your fork; its `origin` already points to the fork. Add the source project as `upstream` only if you want to pull future changes:

```bash
git remote add upstream git@github.com:SOURCE_ORG/SOURCE_REPOSITORY.git
```

Only a local copy that has no `origin`—for example, an extracted archive—needs one added manually:

```bash
git remote add origin git@github.com:YOUR_ORG/YOUR_REPOSITORY.git
git branch -M main
git push -u origin main
```

## Connect a hosted Supabase project

Create a hosted project in the [Supabase dashboard](https://supabase.com/dashboard) first. You need the project's 20-character reference and its browser-safe publishable key. `./scripts/init.sh` installs the exact project-pinned Supabase CLI in `node_modules/.bin`; the connection command requires and invokes that local executable directly.

```bash
./scripts/connect-supabase.sh \
  --project-ref YOUR_20_CHARACTER_PROJECT_REF \
  --publishable-key sb_publishable_YOUR_BROWSER_KEY
npm run db:push
npm run db:types
```

The connection helper writes only these browser-facing values to `.env.local`:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

Never put a service-role key or another privileged credential in `VITE_*`: Vite includes those values in the browser build. A publishable key is safe to distribute only when Row Level Security (RLS) policies limit every table and operation to the intended audience. Review your schema and RLS policies before any public deployment.

The default migration is deliberately open for a disposable demo: any internet user can read and add demo rows, which can consume your project quota. Before retaining the project after the event, replace the demo policies or pause/delete the project. Never use the starter table for sensitive data.

## Run locally

```bash
npm run dev
npm test
npm run lint
npm run build
npm run preview
```

## Publish to GitHub Pages

Authenticate the GitHub CLI, then configure Pages and the two public repository variables:

```bash
gh auth login
./scripts/configure-pages.sh
```

Use preview-mode Pages setup when you want to enable workflow-based Pages before creating `.env.local` or repository variables:

```bash
./scripts/configure-pages.sh --preview
```

The helper does not push or trigger a deployment. Push `main`, or run **Deploy GitHub Pages** from the Actions tab. After a successful run, the deployed URL is usually:

```text
https://YOUR_ORG.github.io/YOUR_REPOSITORY/
```

For a repository owned by an organization, the organization must permit GitHub Pages and Actions deployments. The workflow reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from repository variables, never from GitHub secrets.

## Optional design-skill setup

The optional design skills are checked-in, pinned artifacts. Install them into the local agent directories with:

```bash
./scripts/install-design-skills.sh
```

The bundled `frontend-design` material retains its source license at `vendor/design-skills/frontend-design/LICENSE.txt`; its checksum is verified before installation. Treat generated design guidance as input for review, not production truth: audit accessibility, licensing, privacy, browser compatibility, and data handling before shipping.

## Troubleshooting

- **Node bootstrap fails:** install Node 20.19+, Node 22.13+, or Node 24+, then rerun `./scripts/init.sh`.
- **`gh` is not found or unauthenticated:** install the [GitHub CLI](https://cli.github.com/), then run `gh auth login` and verify with `gh auth status`.
- **Pages returns 404:** confirm Pages is enabled for the repository, the deployment succeeded on `main`, and wait briefly for GitHub's CDN. Re-run `./scripts/configure-pages.sh --preview` if the repository has no Pages site yet.
- **Supabase variables are missing in the hosted app:** run `./scripts/configure-pages.sh` after connecting Supabase, then redeploy. Confirm the repository variables have the two exact `VITE_SUPABASE_*` names.

For the timed demo sequence, see [the two-hour runbook](docs/TWO-HOUR-RUNBOOK.md).

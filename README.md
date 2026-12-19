# Hackathon Zero to One

Build one convincing, hosted demo in a single hackathon session. The project is a Vite + React app with an optional Supabase-backed demo flow and a GitHub Pages release path.

[팀 작업 시작하기 · 브랜치와 PR 안내](CONTRIBUTING.md)

## X-MAS 화면 기획

[화면 계획서 v1.3](docs/xmas/plan-v1.3.md) · [Stitch 제작 지시문](docs/xmas/stitch-v1.3.md)

## 빨간 편지 백엔드

- [프론트 연동과 매칭 규칙](supabase/README.md) — 봉인 입력 예시, 점수, 동의와 대화 상태
- [DB 설계서와 ERD](supabase/SCHEMA.md) — 테이블, 컬럼, 접근 권한, 후보 판정과 삭제 범위
- [배포와 운영 가이드](supabase/OPERATIONS.md) — 마이그레이션, 1,000명 검증, 배정과 만료 정리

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

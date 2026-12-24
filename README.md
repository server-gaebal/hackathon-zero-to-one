## X-AUNA · 주파수 싸우나

[xauna.app](https://xauna.app)에서 로그인 없이 입장합니다. 기존 우체국과 로그인 콜백, 결제 API는 별도 경로에서 유지됩니다.

- 기존 개발 명령인 `npm ci`와 `npm run dev`를 실행한 뒤 개발 서버의 `/sauna/index.html`을 엽니다. `#hall`을 붙이면 중앙 대청에서 시작합니다.
- 게임은 `public/sauna`에 있습니다. Vite 시작 시 `scripts/sauna-assets.mjs`가 의존성에서 폰트, 아이콘과 Three.js를 복사합니다.
- `/api/sauna`는 같은 서버 인스턴스의 방문자에게 위치와 채팅을 중계합니다. 온기와 구매 기록은 브라우저에 저장합니다.
- 소식마루 엽서는 운영 환경에서 비공개 Vercel Blob에 저장합니다. 30일 지난 엽서는 조회에서 제외하며 다음 쓰기에서 정리합니다. 저장소를 연결하지 않은 로컬 개발 서버에서는 재시작 시 엽서가 초기화됩니다.

# x-mas

혼자 시연할 때는 `/?demo=date`를 열거나 중앙 광장에서 **이동 → 소개팅**을 선택한 뒤 **가상 상대와 바로 매칭**을 누르세요. 가상 대화는 실제 매칭 대기열에 등록되지 않으며 이메일 발송과 결제가 없습니다.

X 재회 매칭은 `/?mailbox=memory`에서 시작합니다. 기본 데모는 한 계정에서 두 사람의 입장을 번갈아 시연합니다. 눈꽃 소개팅은 별도로 동작하며 `/?demo=date`에서 두 가지 1,100원 모의 결제와 양측 채팅 승인을 체험할 수 있습니다.

두 계정의 X 찾기는 두 사람의 이름, 첫 만남 유형, 각자의 학생·직장인 구분, 나이 관계와 교제 시작 연월을 비교합니다. 교제 기간은 최대 2개월 차이를 허용합니다. [매칭 기준과 기존 편지 안내](supabase/README.md#비교-기준과-보관)를 확인하세요.

## 익명 대화 시연

`/?chat`에서 가상 참여자 A와 B의 대화창을 함께 엽니다. 양쪽에 직접 입력해 Enter 또는 **전송**으로 대화할 수 있습니다. 이 화면의 메시지는 현재 탭에만 표시되며 새로고침하거나 대화를 종료하면 사라집니다.

## 크리스마스 기억 편지 시연

`npm ci` 후 `npm run dev`로 실행합니다. X우체국에서 **내 편지 → 매칭 편지함 열기**를 누르거나 `/?mailbox`로 접속합니다. 한 명의 테스터가 가상 참여자 A와 B를 번갈아 조작합니다. Google 계정 가입은 실제로 진행됩니다. 봉인한 편지 요약은 로그인한 계정의 Supabase 편지함에 저장됩니다. 로그인 상태에서 다시 접속하면 편지가 자동으로 열립니다. 로그아웃했거나 기기를 바꿨다면 홈에서 **Google로 내 편지 찾기**를 누르세요.

1. A로 **기억 남기기**를 선택하고 첫 질문에서 **예시 입력**을 누릅니다. 여섯 답변을 검토하고 답변 처리에 동의하고 성인 확인을 포함한 매칭 참여에 동의합니다. Google 가입 버튼을 누르고 새 창에서 인증하면 편지가 봉인됩니다. 기존 회원은 같은 버튼으로 로그인합니다.
2. **상대 입장에서 편지 쓰기**를 눌러 B의 예시로 같은 과정을 진행합니다. 두 편지가 맞으면 **연결 의사 선택하기**를 누릅니다.
3. B로 대화에 동의한 뒤 **상대 입장에서 보기**를 눌러 A로도 동의합니다. 두 대화창에서 각각 메시지를 입력하고 Enter 또는 **전송**을 누릅니다. **대화 종료**를 확인하면 양쪽 메시지가 삭제됩니다. 두 계정 모드에서는 각자 자기 창만 볼 수 있습니다.

### 구현 범위

- 실제 개인정보는 입력하지 마세요. Supabase의 계정별 데모 편지함에 마스킹한 이름, 장소 유형, 봉인 시각, 답변 비교값, 데모 연결 상태와 전송한 메시지 본문과 발신자 구분을 저장합니다. 질문 답변 원문은 저장하지 않으며 다시 표시할 수 없습니다.
- A와 B는 같은 계정 안에서만 비교합니다. 같은 역할로 다시 봉인하면 기존 편지를 보여 줍니다. 편지 철회는 해당 편지, 비교값과 연결된 대화를 지웁니다. 로그아웃은 서버에 저장된 편지를 지우지 않습니다.
- 이전 탭 전용 버전에서 작성한 편지는 이관할 수 없습니다. 기존 가입자도 저장된 편지가 없다면 처음 한 번은 다시 작성해야 합니다.
- 봉인 즉시 비교합니다. 편지함에 다시 오거나 **매칭 다시 확인**을 누르면 서버에서 현재 상태를 무료로 읽습니다. 생일은 입력받지 않습니다. 운영 전에는 [서버 계약](supabase/README.md)과 실제 일정을 확인하세요.
- `theme.css`의 `.backdrop`에서 배경을 바꿉니다. `Guide.tsx`의 `clips`에 모션 ID별 영상 경로를 넣습니다. 영상이 없거나 동작 줄이기를 설정하면 새 일러스트가 표시됩니다. `Questions.tsx`는 질문 6개의 공통 폼입니다.

### 시연 방법과 개인정보

마을은 기존 한국어 화면을 사용합니다. 마을에서 쓴 일반 편지는 이 기기에서 **내 편지 → 편지 삭제**로 지웁니다. 아래 안내는 별도의 Google 편지함에 적용됩니다. 개발용 빨간 편지 실험은 [로컬 시연 안내](supabase/rehearsal/README.md)를 참조하세요.

- 한국어, 영어, 일본어 중 홈에서 선택합니다. 링크에 `?mailbox&lang=en`, `?mailbox&lang=ja`, `?mailbox&lang=ko`를 붙여 해당 언어로 바로 열 수 있습니다.
- [처리방침](public/privacy.html)은 2026-12-21, [이용약관](public/terms.html)은 2026-12-19 버전입니다. 계정은 탈퇴할 때까지 유지됩니다. 기본 데모 편지함은 첫 봉인부터 30일 뒤 만료되며 매시간 정리합니다. 화면 아래 **회원 탈퇴**로 계정과 연결된 기록을 삭제할 수 있습니다.
- 별도 테스트 프로젝트에서만 `VITE_MEMORY_MODE=paired npm run dev`로 두 계정 시연을 실행합니다. [서버 실습 일정](supabase/README.md#개발용-검증)을 먼저 등록하고 두 브라우저 프로필에 서로 다른 계정으로 접속합니다. Vercel 운영 빌드에서는 두 계정 모드가 자동 적용됩니다. 운영 DB의 memory_config가 collecting일 때만 새 편지를 봉인할 수 있습니다. 동일 예시로 인한 오매칭을 줄이기 위해 운영 화면에서는 예시 자동 입력을 제공하지 않습니다.
- 실명이나 실제 관계를 입력하지 마세요. 두 계정 시연에서만 봉인 시 입력을 서버에서 비교값으로 변환합니다. 실제 사용자 접수 전 처리 근거, 운영자 연락처, 국외 처리와 보관 정책을 확정해야 합니다.

### 로그인 후 성별 설정

Google 로그인 또는 편지함 복원 후 저장된 값이 없으면 남성·여성을 선택하거나 **나중에**로 건너뛸 수 있습니다. 편지함 하단 **성별 설정**에서 변경·삭제합니다. 선택은 비공개이며 매칭, 캐릭터, 게시판과 연결하지 않습니다. 자동 안내는 같은 탭에서 건너뛰거나 설정을 지운 계정에 반복하지 않습니다.

### 운영 보안 설정

- `vercel.json`의 CSP는 이 사이트의 스크립트와 스타일만 허용합니다. Supabase 프로젝트 또는 운영 도메인을 변경하면 `connect-src`의 HTTPS 및 WSS 주소와 Google 콜백을 함께 갱신하세요.
- Vercel Firewall은 `/api/` 요청을 IP당 분당 360회로 제한합니다. 별도로 서버 인스턴스마다 광장 동시 연결은 IP당 24개, 전체 96개입니다. 점수 API는 IP당 분당 전체 240회, 등록 120회, 플레이어당 등록 20회까지입니다. 같은 네트워크에서는 한도를 공유합니다. 점수는 브라우저가 제출하므로 보상 판정에는 사용하지 마세요.
- 회원 탈퇴 시 팝업에서 기존 Google 계정을 다시 선택하고 5분 안에 확정합니다. 새 계정을 선택하면 가입 기록이 생길 수 있습니다. 원래 편지함은 바뀌지 않습니다.

### 이메일 알림

기본 데모에서 매칭 이메일 알림과 한마디 전문 열람은 각각 1,100원으로 표시하며 실제 결제나 이메일 발송은 없습니다. 소개팅 한마디는 최대 300자이며, 상호 호감이 확인되면 첫 10자만 전달합니다. 전문 열람 체험을 선택한 당사자에게만 나머지가 공개됩니다. 두 계정 모드에서 결제와 발송을 구성하면 로그인한 사용자가 편지 한 통에 대해 990원을 한 번 결제할 수 있습니다. 매칭이 생기면 확인된 Google 이메일로 한 번 알립니다. 매칭 확인과 대화는 계속 무료입니다. [발송 작업과 비공개 설정](scripts/mail/README.md)을 참조하세요. DB 동작은 빈 테스트 DB에서 [알림 검증 SQL](supabase/checks/optional_mail.sql)로 확인할 수 있습니다.

### Google 가입 설정

- Vercel의 `merry-post-demo` 프로젝트에 `xauna.app`을 연결합니다. HTTPS 연결을 확인한 뒤 Supabase Auth의 Site URL을 `https://xauna.app`으로 설정합니다. Redirect URLs에는 `https://xauna.app/?google=callback`과 `https://merry-post-demo.vercel.app/?google=callback`을 모두 등록합니다.
- Google Cloud의 웹 앱 OAuth 클라이언트에는 `https://<project-ref>.supabase.co/auth/v1/callback`을 리디렉션 URI로 등록합니다. 클라이언트 ID와 비밀 키는 Supabase Google 제공자 설정에만 입력합니다. 이메일, 전화번호, 익명 가입은 사용하지 않습니다.
- 로컬에서 인증하려면 개발용 Supabase 프로젝트의 공개 URL과 게시 가능 키를 `.env.local`에 설정하고 해당 프로젝트에 `http://localhost:5173/?google=callback`을 허용합니다. 설정이 없으면 질문만 확인할 수 있고 봉인은 차단됩니다.
- 팝업을 차단하거나 취소하면 같은 화면에서 다시 시도할 수 있습니다. 답변은 원래 창의 메모리에만 유지합니다. 공용 기기에서는 시연 후 로그아웃하세요.

아래는 기존 해커톤 템플릿 안내입니다. Supabase 게시판 예제는 현재 앱 진입점에서 사용하지 않습니다.

[팀 작업 시작하기 · 브랜치와 PR 안내](CONTRIBUTING.md)

## 빨간 편지 로컬 실험

- [기존 입력과 점수 규칙](supabase/rehearsal/API.md)
- [DB 설계서와 ERD](supabase/SCHEMA.md)
- [로컬 배정과 1,000명 검증](supabase/OPERATIONS.md)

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

The first migration created a public sample board. Migration `20261219100000_privacy.sql` revokes all browser access to `demo_entries`, including column-level insert grants. Apply every migration in order. Run `supabase/checks/privacy.sql` on a test database to verify the grants.

## Run locally

```bash
npm run dev
npm test
npm run lint
npm run build
npm run preview
```

## GitHub Pages for other forks only

x-mas deploys to Vercel from main. Leave the Pages workflow disabled for this repository.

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

## 광장 광고판

[광장별 광고 설정](src/village/promotions.ts)의 `placements`에서 중앙 광장(`common`), 모닥불 광장(`camp`), 눈사람 들판(`snow`)의 광고를 관리합니다. 중앙 광장의 `left`와 `right` 배열에 광고를 위에서 아래로 표시할 순서대로 넣으세요. 모닥불 광장과 눈사람 들판은 한쪽에 포스터 하나를 지정합니다. 한쪽 광고판을 숨기려면 해당 키를 생략하세요. 크리스마스역과 X우체국에는 광고판이 없습니다.

중앙 광장(`#common`)에는 왼쪽에 인프런과 YAPP, 오른쪽에 구름과 제로초TV가 보입니다. 각 칸을 누르면 해당 광고의 상세 창에 같은 썸네일이 크게 보입니다.

썸네일을 바꾸려면 [thumbnails](src/village/thumbnails)에 정사각형 이미지를 저장하고 `promotions.ts`에서 가져와 `thumbnail`에 지정하세요. 모닥불 광장과 눈사람 들판은 `poster`를 생략하면 `icon`을 표시합니다. 설정을 바꾼 뒤 다시 빌드하세요.

중앙 광장 시안에는 [인프런 앱 아이콘](https://cdn.inflearn.com/dist/icon-192x192.png), [YAPP GitHub 프로필](https://github.com/YAPP-Github), [구름 아이콘](https://www.goorm.io/goorm-avatar.png), [제로초TV 채널 프로필](https://www.youtube.com/channel/UCp-vBtwvBmDiGqjvLjChaJw)을 사용했습니다.

`inquiries`에 광장별 HTTPS 신청 폼 주소를 등록하면 광고 상세 창에 해당 광장 문의 링크가 생깁니다. 주소를 비워 두면 문의 링크를 숨깁니다. 광고판은 외부 이미지를 불러오지 않으며 사용자가 상세 창에서 링크를 선택할 때만 외부 사이트가 열립니다.

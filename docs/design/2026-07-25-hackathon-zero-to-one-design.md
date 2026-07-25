# Hackathon Zero-to-One Design

## Goal

Create a public GitHub template that gets a small team from clone to a
presentable, data-backed demo in two hours. The default path must work with
hosted Supabase and GitHub Pages without requiring Docker or machine-wide
configuration.

The repository will be published at:

`https://github.com/server-gaebal/hackathon-zero-to-one`

## Success criteria

- A participant can create a repository with **Use this template** or fork it,
  clone it, and run `./scripts/init.sh`.
- The default installer finishes without changing shell profiles or installing
  global binaries.
- `npm run dev` opens a polished sample screen even before Supabase is linked.
- A linked Supabase project provides a real read/create data path through
  `@supabase/supabase-js`.
- A push to `main` deploys the static app through the official GitHub Pages
  Actions workflow.
- Codex and Claude Code receive the same project-specific rapid-prototyping
  skill from one canonical source.
- `npm test` and `npm run build` work on the dependency-supported ranges:
  Node.js 20.19+, Node.js 22.13+, and Node.js 24+.

## Scope

### Included

- Vite, React, and TypeScript application
- A compact, replaceable single-screen demo board
- Responsive styling and accessible interaction states
- Supabase JavaScript SDK and a typed client
- Supabase CLI as an exact development dependency
- One SQL migration containing the sample table, RLS enablement, and minimum
  demo policies
- Hosted-first Supabase connection helper
- GitHub Pages deployment workflow and opt-in configuration helper
- Portable `init.sh`
- One canonical local rapid-UI skill installed for both Codex and Claude Code
- A pinned manifest and installer for recommended third-party design skills
- A two-hour runbook and troubleshooting guide

### Not included

- A local Supabase stack or mandatory Docker dependency
- Server-side rendering or GitHub Pages API routes
- Secret-key, service-role, billing, webhook, or administrator workflows
- Automated creation of a Supabase organization or project
- Machine-wide CLI installation, `.zshrc` changes, internal SSO, Appwrite, or
  internal Naver Pages integration
- A general-purpose component library or multi-page product shell

## Architecture

The application is a static Vite bundle hosted by GitHub Pages. Browser code
uses one `@supabase/supabase-js` client initialized from
`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. When those variables
are absent, the screen uses bundled example data and clearly labels itself as
preview mode; it must never crash because backend setup is incomplete.

Supabase schema changes live in `supabase/migrations/`. The CLI is invoked
through npm scripts so every participant uses the repository-pinned version.
The default workflow links to a hosted project, previews migrations with
`db push --dry-run`, applies them only through an explicit command, and then
regenerates `src/types/database.types.ts`.

GitHub Pages builds the same application with repository variables. These two
values are intentionally public build-time configuration. No privileged
Supabase credential is accepted by the frontend, installer, or Pages workflow.

## Repository layout

```text
.
├── .agents/
│   └── skills/hackathon-rapid-ui/SKILL.md
├── .claude/
│   └── skills/hackathon-rapid-ui/SKILL.md
├── .github/workflows/deploy-pages.yml
├── docs/
│   ├── TWO-HOUR-RUNBOOK.md
│   └── design/2026-07-25-hackathon-zero-to-one-design.md
├── scripts/
│   ├── init.sh
│   ├── connect-supabase.sh
│   ├── configure-pages.sh
│   └── install-design-skills.sh
├── skills/
│   ├── hackathon-rapid-ui/SKILL.md
│   └── skills.lock.json
├── src/
│   ├── features/demo-board/
│   ├── lib/supabase.ts
│   └── types/database.types.ts
├── supabase/migrations/
├── AGENTS.md
├── CLAUDE.md
├── README.md
└── package.json
```

`skills/hackathon-rapid-ui/SKILL.md` is the canonical project skill.
`init.sh` copies it to the Codex and Claude Code discovery directories. The
committed copies make the skill available immediately after using the GitHub
template; a verification test prevents those copies from drifting.

## Installer

The installer follows the useful structural patterns from
`cursorProjects/vibe-coding-base/scripts/init.sh`, but none of its provider or
company-specific behavior.

`./scripts/init.sh` will:

1. Enable strict shell behavior and resolve every path from the script
   directory.
2. Verify `git`, npm, and a supported runtime (Node.js 20.19+, Node.js 22.13+,
   and Node.js 24+).
3. Run `npm ci` when a lockfile exists.
4. Copy `.env.example` to `.env.local` only when `.env.local` is absent.
5. synchronize the canonical rapid-UI skill to `.agents/skills/` and
   `.claude/skills/`.
6. Run the test suite and production build.
7. Print the exact next commands for local development, Supabase connection,
   and Pages configuration.

It will not download arbitrary binaries, alter `PATH`, write a shell profile,
perform OAuth/SSO, or mutate a remote service. Re-running it must be safe and
must preserve the participant's existing `.env.local`.

Remote actions are separate and explicit:

- `connect-supabase.sh` authenticates and links the pinned CLI, validates a
  project reference, writes only browser-safe values to `.env.local`, and
  previews migrations. Applying migrations remains a separate npm command.
- `configure-pages.sh` requires authenticated `gh`, transfers only the two
  public Vite values into GitHub repository variables, and enables the
  workflow-based Pages source idempotently.

## Supabase data and security

The starter feature uses a small `demo_entries` table with a generated UUID,
title, short description, and creation timestamp. The sample screen reads
entries and can add one. The migration enables RLS and grants only the minimum
roles required by the sample.

The browser accepts:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The browser must never accept `sb_secret_*`, legacy `service_role`, a database
password, or a Supabase access token. The connection helper rejects obviously
privileged key forms. Documentation explains that a publishable key is not an
authorization boundary and that every exposed table requires RLS.

The sample policies are explicitly labeled demo policies so teams can replace
them before retaining real or sensitive data. Update and delete are omitted
from the starter UI and policy surface.

## UI and design-skill bundle

The default interface is one responsive screen with:

- a clear product proposition and live/preview status,
- a compact create form,
- a scannable card list,
- one useful summary statistic,
- deliberate empty, loading, success, and error states,
- keyboard focus, labels, contrast, reduced-motion support, and mobile layout.

The project skill forces a short zero-to-one loop: define the single demo
moment, choose one visual direction, build the critical path, apply an
accessibility checklist, and stop polishing when the presentation path works.
It also forbids generic AI visual habits such as excessive gradients, floating
cards without hierarchy, and decorative copy that obscures the demo.

Third-party skills are installed from a locked source manifest rather than
copy-pasted without provenance. The only default third-party skill is
Anthropic `frontend-design`, whose current marketplace audits pass and whose
purpose does not overlap the local rapid-UI skill.

Vercel `web-design-guidelines` is an optional QA skill because its upstream
form retrieves remote rules at execution time. Anthropic
`web-artifacts-builder` is optional when a team specifically needs a
single-file artifact. Impeccable is an alternative design system, not an
additive default. `ui-ux-pro-max` is excluded while its marketplace audit
contains a high-severity failure.

Every vendored snapshot records its upstream URL, exact commit, retrieval
date, file checksums, SPDX license, preserved notice, and audit result. If
redistribution permission or an immutable revision cannot be verified, the
repository provides a reviewed installation pointer instead of copying the
skill. Floating branches, `@latest`, and runtime rule fetching are forbidden
in the automatic default path.

## GitHub Pages

The Vite build uses a repository-aware base path and avoids history-based
routing. The starter stays single-screen, so direct refresh cannot land on an
unhandled route. The workflow:

1. checks out the repository,
2. installs the pinned Node.js/npm dependency graph,
3. runs tests and builds with repository variables,
4. uploads `dist` as a Pages artifact,
5. deploys through the `github-pages` environment.

The workflow requests only `contents: read`, `pages: write`, and
`id-token: write`. A failed test or build prevents deployment.

## Error handling

- Missing public Supabase configuration selects preview mode.
- Malformed configuration produces an actionable setup message without
  exposing values.
- Supabase request failures keep the current screen usable and show a retry
  action.
- Installer failures identify the failed stage and leave existing local files
  intact.
- Connection and Pages helpers stop before any remote mutation when
  prerequisites or credentials are missing.
- Migration application always has a visible dry-run step.

## Test strategy

Behavior tests cover:

- preview mode without environment variables,
- live client selection with valid public configuration,
- rejection of privileged key forms,
- loading, empty, success, and request-failure UI states,
- adding an entry through the public repository interface,
- preservation of an existing `.env.local` during repeated initialization,
- synchronization of the canonical Codex/Claude skill,
- installer failure for unsupported Node.js versions,
- Pages workflow permissions and absence of secret-key names,
- migration RLS and policy declarations.

Tests use the public interfaces and command exit status rather than internal
implementation details. Every behavior follows red, green, and refactor.
Final verification runs `npm test`, `npm run build`, a clean-copy installer
smoke test, and browser QA against the production build.

## Delivery

The initial implementation is developed on `feature/initial-harness`, reviewed,
and then merged into `main`. The public repository is created only for the
approved owner `server-gaebal`, pushed after verification, marked as a GitHub
template, and configured for public forking. The final handoff includes the
repository URL, Pages URL, template/fork instructions, and the exact two-hour
quick-start commands.

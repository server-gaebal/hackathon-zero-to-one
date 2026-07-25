import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const workflowPath = resolve(repositoryRoot, '.github/workflows/deploy-pages.yml')
const configurePagesScript = resolve(repositoryRoot, 'scripts/configure-pages.sh')

function workflowJobSection(workflow: string, jobName: string) {
  const jobsMarker = '\njobs:\n'
  const jobsStart = workflow.indexOf(jobsMarker)

  if (jobsStart === -1) {
    throw new Error('Workflow has no jobs section')
  }

  const jobs = workflow.slice(jobsStart + jobsMarker.length)
  const jobMarker = `  ${jobName}:\n`
  const jobStart = jobs.indexOf(jobMarker)

  if (jobStart === -1) {
    throw new Error(`Workflow has no ${jobName} job`)
  }

  const remainder = jobs.slice(jobStart)
  const nextJobOffset = remainder.slice(jobMarker.length).search(/^  [a-zA-Z0-9_-]+:\n/m)

  return nextJobOffset === -1
    ? remainder
    : remainder.slice(0, jobMarker.length + nextJobOffset)
}

function jobPermissions(job: string) {
  const permissionsMarker = '    permissions:\n'
  const permissionsStart = job.indexOf(permissionsMarker)

  if (permissionsStart === -1) {
    return []
  }

  const permissionLines = job
    .slice(permissionsStart + permissionsMarker.length)
    .split('\n')
  const permissionsEnd = permissionLines.findIndex((line) => !line.startsWith('      '))

  return permissionLines
    .slice(0, permissionsEnd === -1 ? permissionLines.length : permissionsEnd)
    .map((line) => line.trim())
}

describe('GitHub Pages workflow', () => {
  it('builds and deploys the Vite site with public repository variables only', () => {
    expect(existsSync(workflowPath)).toBe(true)

    const workflow = readFileSync(workflowPath, 'utf8')

    expect(workflow).toContain('branches: [main]')
    expect(workflow).toContain('workflow_dispatch:')
    expect(workflow).toContain('contents: read')
    expect(workflow).toContain('pages: write')
    expect(workflow).toContain('id-token: write')
    expect(workflow).toContain('cancel-in-progress: true')
    expect(workflow).toContain('actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1')
    expect(workflow).toContain('actions/setup-node@820762786026740c76f36085b0efc47a31fe5020')
    expect(workflow).toContain('actions/configure-pages@45bfe0192ca1faeb007ade9deae92b16b8254a0d')
    expect(workflow).toContain('actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9')
    expect(workflow).toContain('actions/deploy-pages@cd2ce8fcbc39b97be8ca5fce6e763baed58fa128')
    expect(workflow).toContain('node-version: 20.19.0')
    expect(workflow).toContain('cache: npm')
    expect(workflow).toContain('npm ci')
    expect(workflow).toContain('npm test')
    expect(workflow).toContain('npm run lint')
    expect(workflow).toContain('npm run build')
    expect(workflow).toContain('path: dist')
    expect(workflow).toContain('environment:')
    expect(workflow).toContain('url: ${{ steps.deployment.outputs.page_url }}')
    expect(workflow).toContain('VITE_SUPABASE_URL: ${{ vars.VITE_SUPABASE_URL }}')
    expect(workflow).toContain('VITE_SUPABASE_PUBLISHABLE_KEY: ${{ vars.VITE_SUPABASE_PUBLISHABLE_KEY }}')
    expect(workflow).not.toMatch(/secret|service[_-]?role|access[_-]?token/i)
  })

  it('grants each Pages job only its required permissions', () => {
    const workflow = readFileSync(workflowPath, 'utf8')
    const workflowHeader = workflow.slice(0, workflow.indexOf('\njobs:\n'))
    const buildJob = workflowJobSection(workflow, 'build')
    const deployJob = workflowJobSection(workflow, 'deploy')

    expect(workflowHeader).not.toMatch(/^permissions:/m)
    expect(jobPermissions(buildJob)).toEqual(['contents: read'])
    expect(jobPermissions(deployJob)).toEqual(['pages: write', 'id-token: write'])
  })
})

type PagesState = 'error' | 'existing' | 'missing'

function createPagesFixture(options: { envFile?: string; pages: PagesState; authenticated?: boolean }) {
  const fixture = mkdtempSync(resolve(tmpdir(), 'configure-pages-'))
  const bin = resolve(fixture, 'bin')
  const callsPath = resolve(fixture, 'gh-calls.txt')
  const repoViewCwdPath = resolve(fixture, 'gh-repo-view-cwd.txt')

  mkdirSync(bin)
  mkdirSync(resolve(fixture, 'scripts'), { recursive: true })
  cpSync(configurePagesScript, resolve(fixture, 'scripts/configure-pages.sh'))

  if (options.envFile) {
    writeFileSync(resolve(fixture, '.env.local'), options.envFile)
  }

  writeFileSync(
    resolve(bin, 'gh'),
    `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$GH_CALLS"
case "$1 $2" in
  'auth status')
    [[ "$GH_AUTHENTICATED" == 'true' ]]
    ;;
  'repo view')
    printf '%s\\n' "$PWD" > "$GH_REPO_VIEW_CWD"
    printf '%s\\n' 'octo-org/hackathon-demo'
    ;;
esac

if [[ "$1" == 'api' && "$*" == *' -X GET '* ]]; then
  case "$GH_PAGES" in
    existing)
      printf 'HTTP/2.0 200 OK\\r\\ncontent-type: application/json\\r\\n\\r\\n{}\\n'
      ;;
    missing)
      printf 'HTTP/2.0 404 Not Found\\r\\ncontent-type: application/json\\r\\n\\r\\n{}\\n'
      exit 1
      ;;
    error)
      printf 'HTTP/2.0 500 Internal Server Error\\r\\ncontent-type: application/json\\r\\n\\r\\n{}\\n'
      exit 1
      ;;
  esac
fi
`,
    { mode: 0o755 },
  )

  return { callsPath, fixture, bin, repoViewCwdPath }
}

function runConfigurePages(
  fixture: ReturnType<typeof createPagesFixture>,
  options: { cwd?: string; pages: PagesState; authenticated?: boolean; preview?: boolean },
) {
  return spawnSync(
    'bash',
    [resolve(fixture.fixture, 'scripts/configure-pages.sh'), ...(options.preview ? ['--preview'] : [])],
    {
      cwd: options.cwd ?? fixture.fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        GH_AUTHENTICATED: String(options.authenticated ?? true),
        GH_CALLS: fixture.callsPath,
        GH_PAGES: options.pages,
        GH_REPO_VIEW_CWD: fixture.repoViewCwdPath,
        PATH: `${fixture.bin}:${process.env.PATH}`,
      },
    },
  )
}

function callsFor(fixture: ReturnType<typeof createPagesFixture>) {
  return existsSync(fixture.callsPath) ? readFileSync(fixture.callsPath, 'utf8').trim().split('\n') : []
}

describe('configure-pages.sh', () => {
  it('exists before it can configure GitHub Pages', () => {
    expect(existsSync(configurePagesScript)).toBe(true)
  })

  it('resolves the repository from the project root when invoked from another repository', () => {
    const fixture = createPagesFixture({ pages: 'missing' })
    const callerRepository = mkdtempSync(resolve(tmpdir(), 'configure-pages-caller-'))
    mkdirSync(resolve(callerRepository, '.git'))

    try {
      const result = runConfigurePages(fixture, {
        cwd: callerRepository,
        pages: 'missing',
        preview: true,
      })

      expect(result.status).toBe(0)
      expect(realpathSync(readFileSync(fixture.repoViewCwdPath, 'utf8').trim())).toBe(
        realpathSync(fixture.fixture),
      )
    } finally {
      rmSync(callerRepository, { force: true, recursive: true })
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('checks only the active github.com authentication', () => {
    const fixture = createPagesFixture({ pages: 'missing' })

    try {
      const result = runConfigurePages(fixture, { pages: 'missing', preview: true })

      expect(result.status).toBe(0)
      expect(callsFor(fixture)[0]).toBe('auth status --active --hostname github.com')
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('stops after failed authentication before a mutation', () => {
    const fixture = createPagesFixture({ pages: 'missing', authenticated: false })

    try {
      const result = runConfigurePages(fixture, { pages: 'missing', authenticated: false })

      expect(result.status).not.toBe(0)
      expect(callsFor(fixture)).toEqual(['auth status --active --hostname github.com'])
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('requires .env.local before a live mutation', () => {
    const fixture = createPagesFixture({ pages: 'missing' })

    try {
      const result = runConfigurePages(fixture, { pages: 'missing' })

      expect(result.status).not.toBe(0)
      expect(callsFor(fixture)).not.toContainEqual(expect.stringMatching(/variable set|api -X (POST|PUT)/))
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('rejects a manually edited secret key before any remote mutation', () => {
    const secretKey = 'sb_secret_manual_edit'
    const fixture = createPagesFixture({
      envFile: `VITE_SUPABASE_URL=https://example.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=${secretKey}\n`,
      pages: 'missing',
    })

    try {
      const result = runConfigurePages(fixture, { pages: 'missing' })

      expect(result.status).not.toBe(0)
      expect(callsFor(fixture)).not.toContainEqual(expect.stringMatching(/variable set|api -X (POST|PUT)/))
      expect(`${result.stdout}${result.stderr}`).not.toContain(secretKey)
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('stops on a non-404 Pages lookup failure before any remote mutation', () => {
    const fixture = createPagesFixture({
      envFile: 'VITE_SUPABASE_URL=https://example.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_example\n',
      pages: 'error',
    })

    try {
      const result = runConfigurePages(fixture, { pages: 'error' })
      const calls = callsFor(fixture)

      expect(result.status).not.toBe(0)
      expect(calls).toContain('api --include -X GET repos/octo-org/hackathon-demo/pages')
      expect(calls).not.toContainEqual(expect.stringMatching(/variable set|api .*-X (POST|PUT)/))
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('uses preview to enable Pages without repository variables', () => {
    const fixture = createPagesFixture({ pages: 'missing' })

    try {
      const result = runConfigurePages(fixture, { pages: 'missing', preview: true })

      expect(result.status).toBe(0)
      expect(callsFor(fixture)).toContain('api --include -X GET repos/octo-org/hackathon-demo/pages')
      expect(callsFor(fixture)).toContain('api -X POST repos/octo-org/hackathon-demo/pages -f build_type=workflow')
      expect(callsFor(fixture)).not.toContainEqual(expect.stringContaining('variable set'))
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('sets only public variables and never prints their values', () => {
    const publishableKey = 'sb_publishable_do_not_print'
    const supabaseUrl = 'https://example.supabase.co'
    const fixture = createPagesFixture({
      envFile: `VITE_SUPABASE_URL=${supabaseUrl}\nVITE_SUPABASE_PUBLISHABLE_KEY=${publishableKey}\n`,
      pages: 'existing',
    })

    try {
      const result = runConfigurePages(fixture, { pages: 'existing' })

      expect(result.status).toBe(0)
      expect(callsFor(fixture).filter((call) => call.startsWith('variable set'))).toEqual([
        `variable set VITE_SUPABASE_URL --body ${supabaseUrl} --repo octo-org/hackathon-demo`,
        `variable set VITE_SUPABASE_PUBLISHABLE_KEY --body ${publishableKey} --repo octo-org/hackathon-demo`,
      ])
      expect(`${result.stdout}${result.stderr}`).not.toContain(supabaseUrl)
      expect(`${result.stdout}${result.stderr}`).not.toContain(publishableKey)
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('updates an existing Pages site to workflow builds', () => {
    const fixture = createPagesFixture({
      envFile: 'VITE_SUPABASE_URL=https://example.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_example\n',
      pages: 'existing',
    })

    try {
      const result = runConfigurePages(fixture, { pages: 'existing' })

      expect(result.status).toBe(0)
      expect(callsFor(fixture)).toContain('api -X PUT repos/octo-org/hackathon-demo/pages -f build_type=workflow')
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })
})

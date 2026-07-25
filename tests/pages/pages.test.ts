import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const workflowPath = resolve(repositoryRoot, '.github/workflows/deploy-pages.yml')
const configurePagesScript = resolve(repositoryRoot, 'scripts/configure-pages.sh')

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
})

function createPagesFixture(options: { envFile?: string; pages: 'existing' | 'missing'; authenticated?: boolean }) {
  const fixture = mkdtempSync(resolve(tmpdir(), 'configure-pages-'))
  const bin = resolve(fixture, 'bin')
  const callsPath = resolve(fixture, 'gh-calls.txt')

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
    printf '%s\\n' 'octo-org/hackathon-demo'
    ;;
  'api -X')
    if [[ "$3" == 'GET' && "$GH_PAGES" == 'missing' ]]; then
      exit 1
    fi
    ;;
esac
`,
    { mode: 0o755 },
  )

  return { callsPath, fixture, bin }
}

function runConfigurePages(
  fixture: ReturnType<typeof createPagesFixture>,
  options: { pages: 'existing' | 'missing'; authenticated?: boolean; preview?: boolean },
) {
  return spawnSync('bash', ['./scripts/configure-pages.sh', ...(options.preview ? ['--preview'] : [])], {
    cwd: fixture.fixture,
    encoding: 'utf8',
    env: {
      ...process.env,
      GH_AUTHENTICATED: String(options.authenticated ?? true),
      GH_CALLS: fixture.callsPath,
      GH_PAGES: options.pages,
      PATH: `${fixture.bin}:${process.env.PATH}`,
    },
  })
}

function callsFor(fixture: ReturnType<typeof createPagesFixture>) {
  return existsSync(fixture.callsPath) ? readFileSync(fixture.callsPath, 'utf8').trim().split('\n') : []
}

describe('configure-pages.sh', () => {
  it('exists before it can configure GitHub Pages', () => {
    expect(existsSync(configurePagesScript)).toBe(true)
  })

  it('stops after failed authentication before a mutation', () => {
    const fixture = createPagesFixture({ pages: 'missing', authenticated: false })

    try {
      const result = runConfigurePages(fixture, { pages: 'missing', authenticated: false })

      expect(result.status).not.toBe(0)
      expect(callsFor(fixture)).toEqual(['auth status'])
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

  it('uses preview to enable Pages without repository variables', () => {
    const fixture = createPagesFixture({ pages: 'missing' })

    try {
      const result = runConfigurePages(fixture, { pages: 'missing', preview: true })

      expect(result.status).toBe(0)
      expect(callsFor(fixture)).toContain('api -X GET repos/octo-org/hackathon-demo/pages')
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

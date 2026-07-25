import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const connectionScript = resolve(repositoryRoot, 'scripts/connect-supabase.sh')

function createFixture(options: { installCli?: boolean } = {}) {
  const fixture = mkdtempSync(resolve(tmpdir(), 'connect-supabase-'))
  const bin = resolve(fixture, 'bin')
  const callsPath = resolve(fixture, 'supabase-calls.txt')
  const npxCallsPath = resolve(fixture, 'npx-calls.txt')

  mkdirSync(resolve(fixture, 'scripts/lib'), { recursive: true })
  mkdirSync(bin)
  cpSync(connectionScript, resolve(fixture, 'scripts/connect-supabase.sh'))
  cpSync(resolve(repositoryRoot, 'scripts/lib/env-file.mjs'), resolve(fixture, 'scripts/lib/env-file.mjs'))
  symlinkSync(process.execPath, resolve(bin, 'node'))
  writeFileSync(
    resolve(bin, 'npx'),
    '#!/usr/bin/env bash\nprintf "%s\\n" "$*" >> "$NPX_CALLS"\n',
    { mode: 0o755 },
  )

  if (options.installCli ?? true) {
    mkdirSync(resolve(fixture, 'node_modules/.bin'), { recursive: true })
    writeFileSync(
      resolve(fixture, 'node_modules/.bin/supabase'),
      '#!/usr/bin/env bash\nprintf "supabase %s\\n" "$*" >> "$SUPABASE_CALLS"\n',
      { mode: 0o755 },
    )
  }

  return { bin, callsPath, fixture, npxCallsPath }
}

function runConnectionScript(fixture: ReturnType<typeof createFixture>, publishableKey: string) {
  return spawnSync(
    'bash',
    [
      './scripts/connect-supabase.sh',
      '--project-ref',
      'abcdefghijklmnopqrst',
      '--publishable-key',
      publishableKey,
    ],
    {
      cwd: fixture.fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        NPX_CALLS: fixture.npxCallsPath,
        PATH: `${fixture.bin}:${process.env.PATH}`,
        SUPABASE_CALLS: fixture.callsPath,
      },
    },
  )
}

describe('connect-supabase.sh', () => {
  it('exists before it can link a hosted project', () => {
    expect(existsSync(connectionScript)).toBe(true)
  })

  it('rejects privileged keys before invoking the Supabase CLI', () => {
    const fixture = createFixture()

    try {
      const result = runConnectionScript(fixture, 'sb_secret_not_for_browser')

      expect(result.status).not.toBe(0)
      expect(existsSync(fixture.callsPath)).toBe(false)
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('rejects an empty publishable-key suffix before invoking the Supabase CLI', () => {
    const fixture = createFixture()

    try {
      const result = runConnectionScript(fixture, 'sb_publishable_')

      expect(result.status).not.toBe(0)
      expect(existsSync(fixture.callsPath)).toBe(false)
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('requires the repository-pinned CLI without falling back to npx downloads', () => {
    const fixture = createFixture({ installCli: false })

    try {
      const result = runConnectionScript(fixture, 'sb_publishable_example')

      expect(result.status).not.toBe(0)
      expect(result.stderr).toContain('Run ./scripts/init.sh first.')
      expect(existsSync(fixture.callsPath)).toBe(false)
      expect(existsSync(fixture.npxCallsPath)).toBe(false)
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })

  it('links, previews, and writes only public browser values without printing the key', () => {
    const fixture = createFixture()
    const publishableKey = 'sb_publishable_example'

    try {
      const result = runConnectionScript(fixture, publishableKey)

      expect(result.status).toBe(0)
      expect(readFileSync(fixture.callsPath, 'utf8').trim().split('\n')).toEqual([
        'supabase login',
        'supabase link --project-ref abcdefghijklmnopqrst',
        'supabase db push --dry-run',
      ])
      expect(readFileSync(resolve(fixture.fixture, '.env.local'), 'utf8')).toBe(
        'VITE_SUPABASE_URL=https://abcdefghijklmnopqrst.supabase.co\n' +
          'VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_example\n',
      )
      expect(`${result.stdout}${result.stderr}`).not.toContain(publishableKey)
    } finally {
      rmSync(fixture.fixture, { force: true, recursive: true })
    }
  })
})

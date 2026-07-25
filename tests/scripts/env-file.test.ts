import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { upsertEnv } from '../../scripts/lib/env-file.mjs'

const envFileScript = resolve('scripts/lib/env-file.mjs')

describe('upsertEnv', () => {
  it('preserves comments and unrelated values while updating public Supabase values once', () => {
    const result = upsertEnv(
      [
        '# local development overrides',
        'KEEP_THIS=unchanged',
        'VITE_SUPABASE_URL=https://old-project.supabase.co',
        '',
      ].join('\n'),
      {
        VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
      },
    )

    expect(result).toBe(
      [
        '# local development overrides',
        'KEEP_THIS=unchanged',
        'VITE_SUPABASE_URL=https://abcdefghijklmnopqrst.supabase.co',
        'VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_example',
        '',
      ].join('\n'),
    )
    expect(result.match(/^VITE_SUPABASE_URL=/gm)).toHaveLength(1)
    expect(result.match(/^VITE_SUPABASE_PUBLISHABLE_KEY=/gm)).toHaveLength(1)
  })

  it('removes duplicate target values including a privileged trailing override', () => {
    const result = upsertEnv(
      [
        'VITE_SUPABASE_URL=https://old-project.supabase.co',
        'KEEP_THIS=unchanged',
        'VITE_SUPABASE_URL=https://stale-project.supabase.co',
        'VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_stale',
        'VITE_SUPABASE_PUBLISHABLE_KEY=sb_secret_trailing_override',
        '',
      ].join('\n'),
      {
        VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
      },
    )

    expect(result).toBe(
      [
        'VITE_SUPABASE_URL=https://abcdefghijklmnopqrst.supabase.co',
        'KEEP_THIS=unchanged',
        'VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_example',
        '',
      ].join('\n'),
    )
    expect(result).not.toContain('sb_secret_')
    expect(result.match(/^VITE_SUPABASE_URL=/gm)).toHaveLength(1)
    expect(result.match(/^VITE_SUPABASE_PUBLISHABLE_KEY=/gm)).toHaveLength(1)
  })
})

describe('env-file CLI permissions', () => {
  it('preserves a restrictive existing file mode during atomic replacement', () => {
    const fixture = mkdtempSync(resolve(tmpdir(), 'env-file-mode-'))
    const envPath = resolve(fixture, '.env.local')

    try {
      writeFileSync(envPath, 'UNRELATED_SECRET=keep\n')
      chmodSync(envPath, 0o600)

      execFileSync(
        process.execPath,
        [
          envFileScript,
          envPath,
          'VITE_SUPABASE_URL',
          'https://abcdefghijklmnopqrst.supabase.co',
        ],
        { stdio: 'pipe' },
      )

      expect(statSync(envPath).mode & 0o777).toBe(0o600)
      expect(readFileSync(envPath, 'utf8')).toContain('UNRELATED_SECRET=keep')
    } finally {
      rmSync(fixture, { force: true, recursive: true })
    }
  })

  it('creates a new local env file with owner-only permissions', () => {
    const fixture = mkdtempSync(resolve(tmpdir(), 'env-file-mode-'))
    const envPath = resolve(fixture, '.env.local')

    try {
      execFileSync(
        process.execPath,
        [
          envFileScript,
          envPath,
          'VITE_SUPABASE_URL',
          'https://abcdefghijklmnopqrst.supabase.co',
        ],
        { stdio: 'pipe' },
      )

      expect(statSync(envPath).mode & 0o777).toBe(0o600)
    } finally {
      rmSync(fixture, { force: true, recursive: true })
    }
  })
})

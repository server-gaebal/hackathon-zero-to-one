import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { validatePublicSupabaseEnv } from '../../scripts/validate-public-env.mjs'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const validatorPath = resolve(repositoryRoot, 'scripts/validate-public-env.mjs')

function environmentWithoutPublicSupabaseValues() {
  const environment = { ...process.env }
  delete environment.VITE_SUPABASE_URL
  delete environment.VITE_SUPABASE_PUBLISHABLE_KEY
  return environment
}

describe('public build environment gate', () => {
  it('accepts preview or a complete public configuration and rejects partial values', () => {
    expect(() => validatePublicSupabaseEnv({})).not.toThrow()
    expect(() =>
      validatePublicSupabaseEnv({
        VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
      }),
    ).not.toThrow()
    expect(() =>
      validatePublicSupabaseEnv({
        VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
      }),
    ).toThrow('Set both public Supabase values or leave both blank for preview mode.')
  })

  it('runs before both the Vite development server and production build', () => {
    const packageMetadata = JSON.parse(
      readFileSync(resolve(repositoryRoot, 'package.json'), 'utf8'),
    ) as { scripts: Record<string, string> }

    expect(existsSync(validatorPath)).toBe(true)
    expect(packageMetadata.scripts.dev).toBe(
      'npm run validate:public-env -- --mode development && vite',
    )
    expect(packageMetadata.scripts.build).toBe(
      'npm run validate:public-env -- --mode production && tsc -b && vite build',
    )
  })

  it('loads production env files and rejects a privileged trailing override without printing it', () => {
    const fixture = mkdtempSync(resolve(tmpdir(), 'public-env-validator-'))
    const marker = 'sb_secret_build_gate_marker'

    try {
      writeFileSync(
        resolve(fixture, '.env.local'),
        [
          'VITE_SUPABASE_URL=https://abcdefghijklmnopqrst.supabase.co',
          'VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_safe',
          '',
        ].join('\n'),
      )
      writeFileSync(
        resolve(fixture, '.env.production.local'),
        `VITE_SUPABASE_PUBLISHABLE_KEY=${marker}\n`,
      )

      const result = spawnSync(
        process.execPath,
        [validatorPath, '--root', fixture],
        {
          encoding: 'utf8',
          env: environmentWithoutPublicSupabaseValues(),
        },
      )

      expect(result.status).not.toBe(0)
      expect(`${result.stdout}${result.stderr}`).toContain(
        'VITE_SUPABASE_PUBLISHABLE_KEY must be a browser-safe publishable key.',
      )
      expect(`${result.stdout}${result.stderr}`).not.toContain(marker)
    } finally {
      rmSync(fixture, { force: true, recursive: true })
    }
  })

  it('stops npm build before a privileged repository variable reaches an artifact', () => {
    const marker = 'sb_secret_repository_variable_marker'
    const distDirectory = resolve(repositoryRoot, 'dist')

    try {
      rmSync(distDirectory, { force: true, recursive: true })
      const result = spawnSync('npm', ['run', 'build'], {
        cwd: repositoryRoot,
        encoding: 'utf8',
        env: {
          ...environmentWithoutPublicSupabaseValues(),
          VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
          VITE_SUPABASE_PUBLISHABLE_KEY: marker,
        },
      })
      const artifactText = existsSync(resolve(distDirectory, 'assets'))
        ? readdirSync(resolve(distDirectory, 'assets'))
            .filter((file) => file.endsWith('.js'))
            .map((file) => readFileSync(resolve(distDirectory, 'assets', file), 'utf8'))
            .join('\n')
        : ''

      expect(result.status).not.toBe(0)
      expect(`${result.stdout}${result.stderr}`).not.toContain(marker)
      expect(artifactText).not.toContain(marker)
    } finally {
      rmSync(distDirectory, { force: true, recursive: true })
    }
  })
})

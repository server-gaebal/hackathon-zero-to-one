import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const migrationPath = resolve(
  repositoryRoot,
  'supabase/migrations/20260725000000_create_demo_entries.sql',
)
const readmePath = resolve(repositoryRoot, 'README.md')
const gitignorePath = resolve(repositoryRoot, '.gitignore')

describe('demo entries migration', () => {
  it('creates the public demo table with read and insert-only RLS policies', () => {
    const sql = readFileSync(migrationPath, 'utf8')

    expect(sql).toContain('create table public.demo_entries')
    expect(sql).toContain('alter table public.demo_entries enable row level security')
    expect(sql).toContain('create policy "demo entries are readable"')
    expect(sql).toContain('for select')
    expect(sql).toContain('create policy "demo entries can be added"')
    expect(sql).toContain('for insert')
    expect(sql).toContain(
      'revoke all on table public.demo_entries from anon, authenticated',
    )
    expect(sql).toContain(
      'grant select on table public.demo_entries to anon, authenticated',
    )
    expect(sql).toContain(
      'grant insert (title, detail) on table public.demo_entries to anon, authenticated',
    )
    expect(sql).not.toMatch(/for\s+(?:update|delete)/i)
    expect(sql).not.toMatch(/grant\s+(?:update|delete)/i)
    expect(sql).not.toMatch(/sb_secret_|service_role|privileged[-_ ]key/i)
  })

  it('retires the sample board including the separate column grants', () => {
    const sql = readFileSync(resolve(repositoryRoot, 'supabase/migrations/20261219070000_privacy.sql'), 'utf8')
    expect(sql).toContain('revoke all on public.demo_entries from public, anon, authenticated')
    expect(sql).toContain('revoke insert (title, detail) on public.demo_entries from public, anon, authenticated')
    expect(readFileSync(readmePath, 'utf8')).toContain('supabase/checks/privacy.sql')
  })

  it('ignores local Supabase link and branch metadata', () => {
    const gitignore = readFileSync(gitignorePath, 'utf8')

    expect(gitignore).toMatch(/^supabase\/\.temp\/$/m)
    expect(gitignore).toMatch(/^supabase\/\.branches\/$/m)
  })
})

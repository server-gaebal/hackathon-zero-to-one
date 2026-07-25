import { describe, expect, it } from 'vitest'
import { upsertEnv } from '../../scripts/lib/env-file.mjs'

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

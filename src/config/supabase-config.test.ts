import { describe, expect, it } from 'vitest'
import { readSupabaseConfig } from './supabase-config'

describe('readSupabaseConfig', () => {
  it('uses preview mode when both public values are absent', () => {
    expect(readSupabaseConfig({})).toEqual({ mode: 'preview' })
  })

  it('accepts a Supabase URL and publishable key', () => {
    expect(
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
      }),
    ).toEqual({
      mode: 'live',
      url: 'https://abcdefghijklmnopqrst.supabase.co',
      publishableKey: 'sb_publishable_example',
    })
  })

  it('rejects a privileged key before client creation', () => {
    expect(
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_never_in_browser',
      }),
    ).toEqual({
      mode: 'invalid',
      message: 'Use an sb_publishable_ key in the browser.',
    })
  })

  it('rejects malformed or partial configuration', () => {
    expect(
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'not-a-url',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
      }),
    ).toEqual({
      mode: 'invalid',
      message: 'Set a valid https Supabase project URL.',
    })
  })
})

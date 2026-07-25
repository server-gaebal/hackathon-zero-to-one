export type PublicEnv = {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

export type SupabaseConfigState =
  | { mode: 'preview' }
  | { mode: 'live'; url: string; publishableKey: string }
  | { mode: 'invalid'; message: string }

export function readSupabaseConfig(env: PublicEnv): SupabaseConfigState {
  const url = env.VITE_SUPABASE_URL?.trim()
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!url && !publishableKey) return { mode: 'preview' }
  if (!url || !publishableKey) {
    return { mode: 'invalid', message: 'Set both public Supabase values.' }
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co')) {
      throw new Error('invalid')
    }
  } catch {
    return {
      mode: 'invalid',
      message: 'Set a valid https Supabase project URL.',
    }
  }

  if (!publishableKey.startsWith('sb_publishable_')) {
    return {
      mode: 'invalid',
      message: 'Use an sb_publishable_ key in the browser.',
    }
  }

  return { mode: 'live', url, publishableKey }
}

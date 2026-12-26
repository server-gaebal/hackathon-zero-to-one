import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadEnv } from 'vite'

export function validatePublicSupabaseEnv(env) {
  const url = env.VITE_SUPABASE_URL?.trim()
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!url && !publishableKey) return

  if (!url || !publishableKey) {
    throw new Error('Set both public Supabase values or leave both blank for preview mode.')
  }

  try {
    const parsed = new URL(url)
    const validProjectUrl =
      parsed.protocol === 'https:' &&
      parsed.username === '' &&
      parsed.password === '' &&
      /^[a-z0-9-]+\.supabase\.co$/.test(parsed.hostname) &&
      (parsed.pathname === '' || parsed.pathname === '/') &&
      parsed.search === '' &&
      parsed.hash === ''

    if (!validProjectUrl) throw new Error('invalid')
  } catch {
    throw new Error('VITE_SUPABASE_URL must be an https Supabase project URL.')
  }

  if (!/^sb_publishable_.+$/.test(publishableKey)) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY must be a browser-safe publishable key.',
    )
  }
}

function parseArguments(args) {
  let mode = 'production'
  let root = process.cwd()

  for (let index = 0; index < args.length; index += 2) {
    const flag = args[index]
    const value = args[index + 1]

    if (!value || (flag !== '--mode' && flag !== '--root')) {
      throw new Error(
        'Usage: validate-public-env.mjs [--mode <development|production>] [--root <path>]',
      )
    }

    if (flag === '--mode') {
      if (value !== 'development' && value !== 'production') {
        throw new Error('Mode must be development or production.')
      }
      mode = value
    } else {
      root = resolve(value)
    }
  }

  return { mode, root }
}

function main(args) {
  const { mode, root } = parseArguments(args)
  const env = loadEnv(mode, root, 'VITE_')
  validatePublicSupabaseEnv(env)
  if (env.VITE_GA4_MEASUREMENT_ID && !/^G-[A-Z0-9]{6,16}$/.test(env.VITE_GA4_MEASUREMENT_ID)) {
    throw new Error('VITE_GA4_MEASUREMENT_ID must be a G- web stream ID or blank.')
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Public environment validation failed.')
    process.exitCode = 1
  }
}

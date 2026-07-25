import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseConfigState } from '../config/supabase-config'
import type { Database } from '../types/database.types'

export function createSupabaseClient(
  config: Extract<SupabaseConfigState, { mode: 'live' }>,
): SupabaseClient<Database> {
  return createClient<Database>(config.url, config.publishableKey)
}

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../types/database.types'

type SchoolFilter = {
  level?: '초등학교' | '중학교' | '고등학교' | '대학' | '전문대학' | '대학원'
  area?: string
  signal?: AbortSignal
}

export async function searchSchools(
  client: SupabaseClient<Database>,
  input: string,
  filter: SchoolFilter = {},
) {
  const query = input.normalize('NFKC').trim()
  if (query.length > 120 || query.replace(/[\s().·-]+/g, '').length < 2) return []

  const request = client.rpc('search_schools', {
    query,
    school_level: filter.level,
    area: filter.area?.trim() || undefined,
    max_results: 8,
  })
  if (filter.signal) request.abortSignal(filter.signal)
  const { data, error } = await request
  if (error) throw error

  return data.map(({ name, level, region, match_name }) => ({
    name,
    level,
    region,
    occupation: { type: 'student' as const, name: match_name },
  }))
}

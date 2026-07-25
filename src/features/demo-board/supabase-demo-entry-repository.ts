import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../types/database.types'
import type { DemoEntryRepository } from './demo-entry'

export function createSupabaseDemoEntryRepository(
  client: SupabaseClient<Database>,
): DemoEntryRepository {
  return {
    async list() {
      const { data, error } = await client
        .from('demo_entries')
        .select('id, title, detail, created_at')
        .order('created_at', { ascending: false })

      if (error) throw error

      return data.map((entry) => ({
        id: entry.id,
        title: entry.title,
        detail: entry.detail,
        createdAt: entry.created_at,
      }))
    },
    async create(input) {
      const { data, error } = await client
        .from('demo_entries')
        .insert({ title: input.title, detail: input.detail })
        .select('id, title, detail, created_at')
        .single()

      if (error) throw error

      return {
        id: data.id,
        title: data.title,
        detail: data.detail,
        createdAt: data.created_at,
      }
    },
  }
}

import { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSupabaseClient } from './supabase'

describe('createSupabaseClient', () => {
  it('creates a typed browser client from live public configuration', () => {
    const client = createSupabaseClient({
      mode: 'live',
      url: 'https://abcdefghijklmnopqrst.supabase.co',
      publishableKey: 'sb_publishable_example',
    })

    expect(client).toBeInstanceOf(SupabaseClient)
  })
})

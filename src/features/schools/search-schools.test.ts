import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../types/database.types'
import { searchSchools } from './search-schools'

function setup() {
  const rpc = vi.fn()
  const client = { rpc } as unknown as SupabaseClient<Database>
  return { client, rpc }
}

describe('searchSchools', () => {
  it('skips incomplete input', async () => {
    const { client, rpc } = setup()
    expect(await searchSchools(client, ' 한 ')).toEqual([])
    expect(rpc).not.toHaveBeenCalled()
  })

  it('keeps the selected region in the sealed answer for ambiguous schools', async () => {
    const { client, rpc } = setup()
    const row = {
      name: '가람초등학교', level: '초등학교', region: '경기도 고양시',
      match_name: '가람초등학교 (경기도 고양시 초등학교)',
    }
    const abortSignal = vi.fn()
    rpc.mockReturnValue({ abortSignal, data: [row], error: null })
    const signal = new AbortController().signal
    const [result] = await searchSchools(client, ' 가람초 ', { area: '고양', level: '초등학교', signal })
    expect(abortSignal).toHaveBeenCalledWith(signal)
    expect(rpc).toHaveBeenCalledWith('search_schools', {
      query: '가람초', area: '고양', school_level: '초등학교', max_results: 8,
    })
    expect(result.occupation).toEqual({ type: 'student', name: row.match_name })
  })

  it('keeps network errors distinct from empty suggestions', async () => {
    const { client, rpc } = setup()
    rpc.mockResolvedValue({ data: null, error: new Error('unavailable') })
    await expect(searchSchools(client, '한성대')).rejects.toThrow('unavailable')
  })
})

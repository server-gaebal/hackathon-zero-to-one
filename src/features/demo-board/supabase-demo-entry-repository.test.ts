import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '../../types/database.types'
import { createSupabaseDemoEntryRepository } from './supabase-demo-entry-repository'

describe('createSupabaseDemoEntryRepository', () => {
  it('maps newest database rows to demo entries', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'frame-1',
          title: 'A sharp first frame',
          detail: 'Open with the outcome.',
          created_at: '2026-07-25T09:00:00.000Z',
        },
      ],
      error: null,
    })
    const select = vi.fn(() => ({ order }))
    const from = vi.fn(() => ({ select }))
    const client = { from } as unknown as SupabaseClient<Database>

    await expect(createSupabaseDemoEntryRepository(client).list()).resolves.toEqual([
      {
        id: 'frame-1',
        title: 'A sharp first frame',
        detail: 'Open with the outcome.',
        createdAt: '2026-07-25T09:00:00.000Z',
      },
    ])
    expect(from).toHaveBeenCalledWith('demo_entries')
    expect(select).toHaveBeenCalledWith('id, title, detail, created_at')
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false })
  })

  it('inserts a new moment and maps the saved database row', async () => {
    const single = vi.fn().mockResolvedValue({
      data: {
        id: 'build-1',
        title: 'A one-click result',
        detail: 'Show the value before the architecture.',
        created_at: '2026-07-25T10:00:00.000Z',
      },
      error: null,
    })
    const select = vi.fn(() => ({ single }))
    const insert = vi.fn(() => ({ select }))
    const from = vi.fn(() => ({ insert }))
    const client = { from } as unknown as SupabaseClient<Database>

    await expect(
      createSupabaseDemoEntryRepository(client).create({
        title: 'A one-click result',
        detail: 'Show the value before the architecture.',
      }),
    ).resolves.toEqual({
      id: 'build-1',
      title: 'A one-click result',
      detail: 'Show the value before the architecture.',
      createdAt: '2026-07-25T10:00:00.000Z',
    })
    expect(from).toHaveBeenCalledWith('demo_entries')
    expect(insert).toHaveBeenCalledWith({
      title: 'A one-click result',
      detail: 'Show the value before the architecture.',
    })
    expect(select).toHaveBeenCalledWith('id, title, detail, created_at')
    expect(single).toHaveBeenCalledOnce()
  })
})

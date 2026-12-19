import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { Notifications, useReadPosition } from './Notifications'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('./google', () => ({
  client: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'me' }, access_token: 'token' } } }),
    },
    rpc,
  },
}))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('counts only new items, marks the displayed snapshot and opens the room', async () => {
  const visit = vi.fn()
  const feed = { state: 'connected', room: 'id', count: 5, unread: 2, matchNew: true, chatNew: true }
  rpc.mockImplementation((_, args) => ({
    setHeader: () => ({
      data: args.seen === 6 ? { ...feed, unread: 0, matchNew: false, chatNew: false } : feed,
    }),
  }))
  render(<Notifications owner="me" actor="B" onVisit={visit} />)
  expect(await screen.findByLabelText('읽지 않은 소식 4개')).toBeVisible()
  expect(screen.queryByTitle('X우체국 알림')).toBeNull()
  expect(screen.getByText('새 메시지 2개')).toBeVisible()
  fireEvent.click(screen.getByText('모두 읽음 처리'))
  await screen.findByText('모두 읽었어요')
  expect(rpc).toHaveBeenLastCalledWith(
    'memory_inbox_feed',
    expect.objectContaining({ actor: 'B', expected: 'id', seen: 6 }),
  )
  fireEvent.click(screen.getByText('둘 다 수락해 대화가 열렸어요.'))
  expect(visit).toHaveBeenCalledOnce()
})

it('acknowledges a viewed chat without rendering a global notification control', async () => {
  rpc.mockClear().mockImplementation(() => ({ setHeader: () => ({ data: { state: 'unavailable' } }) }))
  const { rerender } = renderHook((viewed?: { expected: string; seen: number }) =>
    useReadPosition('me', 'A', viewed),
  )
  expect(rpc).not.toHaveBeenCalled()
  rerender({ expected: 'id', seen: 3 })
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith(
      'memory_inbox_feed',
      expect.objectContaining({ actor: 'A', expected: 'id', seen: 3 }),
    ),
  )
})

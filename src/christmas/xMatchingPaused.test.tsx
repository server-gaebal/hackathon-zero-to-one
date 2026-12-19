import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Christmas } from './Christmas'

const rpc = vi.hoisted(() => {
  vi.stubEnv('VITE_MEMORY_MODE', 'demo')
  return vi.fn()
})
vi.mock('./GenderSetting', () => ({ GenderSetting: () => null }))
vi.mock('../config/x-matching', () => ({ xMatchingEnabled: false }))
vi.mock('./Guide', () => ({ Guide: () => null }))
vi.mock('./google', () => ({
  client: { rpc },
  currentGoogleUser: async () => 'owner',
  onAccountChange: () => undefined,
}))

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  rpc.mockReset()
})

it('keeps memory writing local even for a signed-in visitor', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  history.replaceState(null, '', '/?mailbox=memory')
  render(<Christmas />)
  await screen.findByText('질문 1 / 6')
  expect(screen.getByRole('main')).toHaveTextContent('X 매칭 · 추후 예정')
  expect(rpc).not.toHaveBeenCalled()
})

it('keeps the archive accessible without reopening matching, alerts or chat', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  history.replaceState(null, '', '/?mailbox=inbox&open=room')
  rpc.mockResolvedValue({ data: {
    letters: { A: { id: 'one', self: '봄**', partner: '눈**', place: 'school', sealedAt: '2026-12-01T00:00:00Z' } },
    room: { state: 'connected', room: 'previous', messages: [] },
  } })
  render(<Christmas />)
  expect(await screen.findByText('봄** · 눈**')).toBeVisible()
  expect(screen.getByRole('main')).toHaveTextContent('X 매칭 · 추후 예정')
  expect(screen.getByText('편지 철회·삭제')).toBeEnabled()
  expect(screen.queryByRole('log')).toBeNull()
  expect(screen.queryByRole('button', { name: /매칭|대화 열기|상대 입장/ })).toBeNull()
  expect(rpc).toHaveBeenCalledTimes(1)
})

import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Christmas } from './Christmas'
import { exampleAnswers } from './Questions'
import { sealPaired } from './pairing'

const { rpc, from, user, session } = vi.hoisted(() => {
  vi.stubEnv('VITE_MEMORY_MODE', 'paired')
  return { rpc: vi.fn(), from: vi.fn(), user: vi.fn(), session: vi.fn() }
})
vi.mock('./Guide', () => ({ Guide: () => null }))
vi.mock('./google', () => ({
  client: { rpc, from, auth: { getSession: session } },
  currentGoogleUser: user, onAccountChange: () => undefined,
}))

afterEach(() => { cleanup(); vi.restoreAllMocks() })

const schedule = { opens_at: '2026-12-25T00:00:00Z', expires_at: '2027-01-01T00:00:00Z' }
const owner = 'first'
function account(id: string) {
  user.mockResolvedValue(id)
  session.mockResolvedValue({ data: { session: { user: { id }, access_token: 'session' } } })
}

it('keeps the independent card and closes memory participation without a schedule', async () => {
  user.mockResolvedValue(null)
  rpc.mockResolvedValue({ data: { state: 'disabled' } })
  render(<Christmas />)
  await screen.findByText('지금은 기억 접수 기간이 아니에요.')
  expect(screen.queryByRole('group', { name: '데모 참여자' })).toBeNull()
  expect(screen.getByText('기억 남기기')).toBeDisabled()
  expect(screen.getByText('소원 카드 만들기')).toBeEnabled()
})

it('only opens a returned account letter after the server confirms release and both choices', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  account(owner)
  const row = {
    owner_id: owner, sealed_at: '2026-12-22T00:00:00Z',
    answers: { self: { name: '김**' }, partner: { name: '이**' }, meetingPlace: { type: 'cafe' } },
  }
  const eq = vi.fn(() => ({ maybeSingle: () => ({ data: row }) }))
  from.mockReturnValue({ select: () => ({ eq }) })
  let state = 'sealed'
  const rooms = [{ state: 'candidate' }, { state: 'waiting' }, { state: 'connected', messages: [] }]
  rpc.mockImplementation(name => name === 'memory_config' ? { data: { ...schedule, state } }
    : { setHeader: () => ({ data: { room: 'room', ...rooms.shift() } }) })
  render(<Christmas />)
  await screen.findByText('김** · 이**')
  expect(eq).toHaveBeenCalledWith('owner_id', owner)
  expect(screen.queryByText('결과 보기')).toBeNull()
  state = 'open'
  for (const text of ['공개 상태 확인', '결과 보기', '편지 개봉하기', '대화를 원해요', '상태 확인하기']) {
    expect(screen.queryByText('익명 대화')).toBeNull()
    fireEvent.click(await screen.findByText(text))
  }
  await screen.findByText('익명 대화')
  expect(rpc).toHaveBeenCalledWith('memory_room', expect.objectContaining({ action: 'accept', expected: 'room' }))
})

it('does not seal answers under a different session', async () => {
  account('second')
  await expect(sealPaired(owner, exampleAnswers('A'))).rejects.toThrow()
  expect(rpc).not.toHaveBeenCalled()
})

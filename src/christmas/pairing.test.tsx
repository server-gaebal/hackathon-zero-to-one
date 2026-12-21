import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Christmas } from './Christmas'
import { exampleAnswers } from './Questions'
import { sealPaired } from './pairing'

vi.mock('./GenderSetting', () => ({ GenderSetting: () => null }))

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

const schedule = { expires_at: '2027-01-01T00:00:00Z' }
const owner = 'first'
function account(id: string) {
  user.mockResolvedValue(id)
  session.mockResolvedValue({ data: { session: { user: { id }, access_token: 'session' } } })
}

it('keeps letter recovery available without a schedule and offers no wish card', async () => {
  user.mockResolvedValue(null)
  rpc.mockResolvedValue({ data: { state: 'disabled' } })
  render(<Christmas />)
  await screen.findByText('지금은 기억 접수 기간이 아니에요.')
  expect(screen.queryByRole('group', { name: '데모 참여자' })).toBeNull()
  expect(screen.getByText('기억 남기기')).toBeDisabled()
  expect(screen.getByText('Google로 내 편지 찾기')).toBeEnabled()
  expect(screen.queryByText('소원 카드 만들기')).toBeNull()
})

it('rechecks during collection and requires a confirmed match and both choices before chat', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  account(owner)
  const row = {
    owner_id: owner, sealed_at: '2026-12-22T00:00:00Z',
    answers: { matchVersion: 2, self: { name: '김**' }, partner: { name: '이**' }, meetingPlace: { type: 'cafe' } },
  }
  const eq = vi.fn(() => ({ maybeSingle: () => ({ data: row }) }))
  from.mockReturnValue({ select: () => ({ eq }) })
  const state = 'collecting'
  const rooms = [null, { state: 'unavailable' }, { state: 'candidate' }, { state: 'waiting' }, { state: 'connected', messages: [] }]
  rpc.mockImplementation(name => name === 'memory_config' ? { data: { ...schedule, state } }
    : name === 'memory_inbox_feed' ? { setHeader: () => ({data:{state:'unavailable'}}) }
    : { setHeader: () => ({ data: { room: 'room', ...rooms.shift() } }) })
  render(<Christmas />)
  await screen.findByText('김** · 이**')
  expect(screen.queryByText('소원 카드 만들기')).toBeNull()
  expect(screen.getByText('공용 링크 복사')).toBeEnabled()
  expect(eq).toHaveBeenCalledWith('owner_id', owner)
  expect(screen.getByRole('alert')).toHaveTextContent('매칭 여부를 확인하지 못했어요.')
  expect(screen.queryByText('현재 매칭된 편지가 없어요.')).toBeNull()
  expect(screen.queryByText(/990원/)).toBeNull()
  fireEvent.click(screen.getByText('매칭 다시 확인'))
  expect(await screen.findByText('현재 매칭된 편지가 없어요.')).toBeVisible()
  expect(screen.queryByText('대화 수락')).toBeNull()
  fireEvent(window, new Event('online'))
  for (const text of ['연결 의사 선택하기', '대화 수락', '상태 확인하기']) {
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

it('sends only the chosen meeting category', async () => {
  account(owner)
  const input = exampleAnswers('A')
  input.meetingPlace = { type: 'work' }
  const row = {
    owner_id: owner, sealed_at: '2026-12-22T00:00:00Z',
    answers: { matchVersion: 2, self: { name: '김**' }, partner: { name: '이**' }, meetingPlace: { type: 'work' } },
  }
  from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: () => ({ data: row }) }) }) })
  rpc.mockReturnValue({ setHeader: () => ({ data: { state: 'unavailable' } }) })
  await sealPaired(owner, input)
  expect(rpc).toHaveBeenCalledWith('seal_memory', {
    answers: input,
    adult: true, processing: true, reconnect: true,
  })
})

it.each(['unavailable', 'connected'])('shows previous rules only for unmatched legacy letters (%s)', async state => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  account(owner)
  const row = {
    owner_id: owner, sealed_at: '2026-12-19T00:00:00Z',
    answers: { self: { name: '김**' }, partner: { name: '이**' }, meetingPlace: { type: 'cafe' } },
  }
  from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: () => ({ data: row }) }) }) })
  rpc.mockImplementation(name => name === 'memory_config' ? { data: { ...schedule, state: 'collecting' } }
    : { setHeader: () => ({ data: { room: 'room', state, messages: [] } }) })
  render(<Christmas />)
  await screen.findByText('김** · 이**')
  if (state === 'connected') {
    expect(screen.queryByText(/이전 매칭 기준/)).toBeNull()
    expect(screen.getByText('대화 열기')).toBeEnabled()
  } else {
    expect(screen.getByText(/이전 매칭 기준/)).toBeVisible()
    expect(screen.getByText('편지 철회·삭제')).toBeEnabled()
    expect(screen.queryByText(/자동으로 확인|매칭 이메일 알림|매칭 다시 확인/)).toBeNull()
  }
})

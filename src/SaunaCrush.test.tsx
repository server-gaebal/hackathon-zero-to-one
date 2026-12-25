import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const rpc = vi.hoisted(() => vi.fn())
const google = vi.hoisted(() => ({
  onAccountChange: vi.fn(), currentGoogleUser: vi.fn(), requireGoogle: vi.fn(), signOutGoogle: vi.fn(), cancelGoogle: vi.fn(),
  client: {
    rpc: (name: string, params: object) => {
      const request: object = Object.assign(rpc(name, params), { setHeader: () => request })
      return request
    },
  },
}))
vi.mock('./christmas/google', () => google)
vi.mock('./christmas/pairing', () => ({ authorization: async () => 'Bearer mine', readPaired: vi.fn(), readSeason: vi.fn() }))

const id = 'mark-1'
const mark = (state: string) => ({
  state, id, kind: 'crush', created_at: '2026-12-24T00:00:00Z',
  expires_at: '2027-01-23T00:00:00Z', server_time: '2026-12-24T00:00:00Z',
})
const draft = { kind: 'crush', placeType: 'cafe', place: '달빛 카페', selfBirth: '1998-03-14', peerBirth: '1997-11-02' } as const
let answers: Record<string, unknown[]>
/** The last answer for a call repeats. */
function answer(name: string, ...rows: unknown[]) { answers[name] = rows }
const click = (name: string) =>
  act(async () => { fireEvent.click(screen.getByRole('button', { name })) })
async function open() {
  const { Crush } = await import('./SaunaCrush')
  await act(async () => { render(<Crush close={() => {}} />) })
}

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('VITE_MEMORY_MODE', 'paired')
  answers = {}
  google.currentGoogleUser.mockResolvedValue('me')
  google.requireGoogle.mockResolvedValue('me')
  rpc.mockImplementation(async (name: string) => {
    const rows = answers[name]
    const row = rows.length > 1 ? rows.shift() : rows[0]
    return row instanceof Error ? { data: null, error: row } : { data: row, error: null }
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

it('stays closed outside production matching without asking the server', async () => {
  vi.stubEnv('VITE_MEMORY_MODE', 'demo')
  const { crushStatus } = await import('./SaunaCrush')
  expect(await crushStatus()).toEqual({ open: false })
  expect(rpc).not.toHaveBeenCalled()
})

it('reports whether registering is open and a feeling is already kept', async () => {
  answer('xauna_config', { registration_open: true, expires_at: '2027-01-10T00:00:00Z' })
  answer('xauna_mark', mark('comparing'))
  const { crushStatus } = await import('./SaunaCrush')
  expect(await crushStatus()).toEqual({ open: true, until: '2027-01-10T00:00:00Z', signedIn: true, owner: 'me', kept: true, ended: false })
  answer('xauna_mark', mark('ended'))
  expect(await crushStatus()).toMatchObject({ kept: false, ended: true })
})

it('replaces a finished feeling but never one that is still kept', async () => {
  answer('xauna_mark', mark('ended'))
  answer('xauna_register', mark('matched'))
  const { keepCrush } = await import('./SaunaCrush')
  expect(await keepCrush(draft, 'me')).toEqual({ duplicate: false, met: true })
  // Deleting first would lose the old one when the server refuses the new one.
  expect(rpc).not.toHaveBeenCalledWith('xauna_mark', { action: 'delete', expected: id })
  expect(rpc).toHaveBeenLastCalledWith('xauna_register', {
    mark: draft, old_enough: true, consent: true, consent_version: '2026-12-25',
  })
  rpc.mockClear()
  answer('xauna_mark', mark('paused'))
  expect(await keepCrush(draft, 'me')).toEqual({ duplicate: true, met: false })
  expect(rpc).toHaveBeenCalledTimes(1)
})

it('explains the daily limit in Korean', async () => {
  answer('xauna_mark', { state: 'none' })
  answer('xauna_register', Object.assign(new Error('Too many'), { code: 'XA429' }))
  const { keepCrush } = await import('./SaunaCrush')
  await expect(keepCrush(draft, 'me')).rejects.toThrow('하루에 다섯 번')
})

it('asks for the account before reading anything', async () => {
  google.currentGoogleUser.mockResolvedValue(null)
  await open()
  screen.getByRole('button', { name: 'Google로 로그인' })
  expect(rpc).not.toHaveBeenCalled()
})

it('pauses, resumes and deletes only after a confirmation', async () => {
  answer('xauna_mark', mark('comparing'), mark('paused'), mark('comparing'), { state: 'none' })
  await open()
  screen.getByText('시즌이 끝날 때까지 맡아요 · 30일 남음')
  await click('잠시 쉬기')
  await click('다시 비교하기')
  await click('맡긴 마음 지우기')
  expect(rpc).toHaveBeenCalledTimes(3)
  await click('마음 지우기')
  expect(rpc).toHaveBeenNthCalledWith(4, 'xauna_mark', { action: 'delete', expected: id })
  screen.getByText('아직 맡긴 마음이 없어요')
})

it('opens the chat only after accepting, and sends a line', async () => {
  answer('xauna_mark', mark('matched'))
  answer('xauna_room', { state: 'candidate', room: 'r', kind: 'crush' }, {
    state: 'connected', room: 'r', kind: 'crush', unread: 0,
    messages: [{ id: 1, mine: false, body: '언제부터였어?', at: '2026-12-24T00:00:00Z' }],
  })
  await open()
  expect(screen.queryByLabelText('메시지')).toBeNull()
  await click('대화하고 싶어요')
  expect(rpc).toHaveBeenLastCalledWith('xauna_room', { action: 'accept', expected: 'r', content: null })
  screen.getByText('언제부터였어?')
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: ' 안녕 ' } })
  await click('보내기')
  expect(rpc).toHaveBeenLastCalledWith('xauna_room', { action: 'send', expected: 'r', content: '안녕' })
  expect((screen.getByLabelText('메시지') as HTMLInputElement).value).toBe('')
})

it('reports with a reason and blocks, also after the other person ended the chat', async () => {
  const connected = { state: 'connected', room: 'r', kind: 'crush', unread: 0, messages: [] }
  answer('xauna_mark', mark('matched'), mark('ended'))
  answer('xauna_room', connected, { state: 'unavailable' }, { state: 'unavailable', blocked: true })
  await open()
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: '안녕' } })
  await click('보내기')
  screen.getByText('오늘의 마음은 여기까지')
  await click('차단·신고')
  expect((screen.getByRole('button', { name: '신고하고 차단하기' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByLabelText('원하지 않는 말을 해요'))
  await click('신고하고 차단하기')
  expect(rpc).toHaveBeenCalledWith('xauna_room', { action: 'report', expected: id, content: 'unwanted' })
  screen.getByText(/차단했어요/)
})

it('still offers blocking in a box opened after the chat ended', async () => {
  answer('xauna_mark', mark('ended'))
  answer('xauna_room', { state: 'unavailable', blocked: true })
  await open()
  await click('차단·신고')
  await click('신고 없이 차단하기')
  expect(rpc).toHaveBeenCalledWith('xauna_room', { action: 'block', expected: id, content: null })
  expect(screen.queryByRole('button', { name: '차단·신고' })).toBeNull()
})

it('says that ending keeps the two apart, and what to do when it was the wrong person', async () => {
  answer('xauna_mark', mark('matched'), mark('ended'))
  answer('xauna_room', { state: 'candidate', room: 'r', kind: 'crush' }, { state: 'unavailable' }, { state: 'unavailable', blocked: true })
  await open()
  await click('맡긴 마음 지우기')
  screen.getByText(/이번 시즌에는 다시 이어지지 않아요/)
  await click('그대로 두기')
  await click('지금은 대화하지 않을래요')
  screen.getByText(/이번 시즌에는 다시 이어지지 않아요/)
  await click('연결 끝내기')
  screen.getByText(/다시 맡기기 전에 차단해 주세요/)
  await click('맡긴 마음 지우기')
  expect(screen.queryByText(/이번 시즌에는 다시 이어지지 않아요/)).toBeNull()
  await click('그대로 두기')
  await click('차단·신고')
  await click('신고 없이 차단하기')
  expect(screen.queryByText(/다시 맡기기 전에 차단해 주세요/)).toBeNull()
})

it('does not claim a block that the server did not make', async () => {
  answer('xauna_mark', mark('ended'))
  answer('xauna_room', { state: 'unavailable' })
  await open()
  await click('차단·신고')
  await click('신고 없이 차단하기')
  expect(screen.getByRole('alert').textContent).toContain('다른 창에서 바뀐 내용')
  screen.getByRole('button', { name: '차단·신고' })
})

it('refuses to register for another account than the one that started', async () => {
  google.requireGoogle.mockResolvedValue('someone-else')
  const { keepCrush } = await import('./SaunaCrush')
  await expect(keepCrush(draft, 'me')).rejects.toThrow('계정이 바뀌었어요')
  expect(rpc).not.toHaveBeenCalled()
  answer('xauna_mark', { state: 'none' })
  answer('xauna_register', mark('comparing'))
  expect(await keepCrush(draft, null)).toEqual({ duplicate: false, met: false })
})

it('never carries an unsent line over to another chat', async () => {
  const chat = (room: string) => ({ state: 'connected', room, kind: 'crush', unread: 0, messages: [] })
  answer('xauna_mark', mark('matched'))
  answer('xauna_room', chat('first'), chat('second'))
  await open()
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: '첫 사람에게' } })
  await act(async () => { fireEvent(document, new Event('visibilitychange')) })
  await vi.waitFor(() => expect((screen.getByLabelText('메시지') as HTMLInputElement).value).toBe(''), 4000)
})

it('hides the chat as soon as the account changes in another tab', async () => {
  answer('xauna_mark', mark('matched'))
  answer('xauna_room', {
    state: 'connected', room: 'r', kind: 'crush', unread: 0, messages: [{ id: 1, mine: false, body: '비밀 이야기', at: '' }],
  })
  await open()
  screen.getByText('비밀 이야기')
  const changed = google.onAccountChange.mock.lastCall![0] as (id: string | null) => void
  await act(async () => changed('me'))
  screen.getByText('비밀 이야기')
  google.currentGoogleUser.mockResolvedValue(null)
  await act(async () => changed(null))
  expect(screen.queryByText('비밀 이야기')).toBeNull()
  screen.getByRole('button', { name: 'Google로 로그인' })
})

it('opens the box of the other account after a switch in another tab', async () => {
  answer('xauna_mark', mark('comparing'), mark('paused'))
  await open()
  screen.getByText('내가 남겨둔 마음')
  google.currentGoogleUser.mockResolvedValue('someone-else')
  await act(async () => (google.onAccountChange.mock.lastCall![0] as (id: string) => void)('someone-else'))
  await screen.findByText('잠시 쉬어도 괜찮아요')
})

const secret = { state: 'connected', room: 'r', kind: 'crush', unread: 0, messages: [{ id: 1, mine: false, body: '비밀 이야기', at: '' }] }
const changeAccount = (id: string | null) =>
  act(async () => (google.onAccountChange.mock.lastCall![0] as (id: string | null) => void)(id))

it('says the match is on hold when agreeing puts it back to comparing', async () => {
  answer('xauna_mark', mark('matched'), mark('comparing'))
  answer('xauna_room', { state: 'candidate', room: 'r', kind: 'crush' }, { state: 'unavailable' })
  await open()
  await click('대화하고 싶어요')
  screen.getByText('내가 남겨둔 마음')
  expect(screen.getByRole('alert').textContent).toContain('아직 이어 드릴 수 없어요')
})

it.each([[true, '썸을 맡길 수 있어요'], [false, '지금은 썸을 맡는 기간이 아니에요']])(
  'sends people to the counter only while registering is open: %s', async (registration_open, text) => {
    answer('xauna_config', { registration_open, expires_at: '2027-01-10T00:00:00Z' })
    answer('xauna_mark', { state: 'none' })
    await open()
    screen.getByText(text, { exact: false })
  })

it('does not carry a notice over to another account', async () => {
  answer('xauna_mark', mark('ended'), mark('ended'), mark('comparing'))
  answer('xauna_room', { state: 'unavailable', blocked: true })
  await open()
  await click('차단·신고')
  await click('신고 없이 차단하기')
  screen.getByText('차단했어요', { exact: false })
  google.currentGoogleUser.mockResolvedValue('someone-else')
  await changeAccount('someone-else')
  await screen.findByText('내가 남겨둔 마음')
  expect(screen.queryByText('차단했어요', { exact: false })).toBeNull()
})

it('ignores a first answer that arrives after signing out in another tab', async () => {
  let arrive = (_: unknown) => {}
  answer('xauna_mark', mark('matched'))
  rpc.mockImplementation((name: string) => name === 'xauna_mark'
    ? Promise.resolve({ data: mark('matched'), error: null })
    : new Promise(resolve => { arrive = resolve }))
  await open()
  await changeAccount(null)
  await act(async () => arrive({ data: secret, error: null }))
  expect(screen.queryByText('비밀 이야기')).toBeNull()
  screen.getByRole('button', { name: 'Google로 로그인' })
})

it('ignores the answer to a message sent before the account changed', async () => {
  answer('xauna_mark', mark('matched'))
  answer('xauna_room', { ...secret, messages: [] }, { ...secret, room: 'b', messages: [{ id: 2, mine: false, body: '새 계정의 대화', at: '' }] })
  await open()
  const reply = rpc.getMockImplementation()!
  let arrive = (_: unknown) => {}
  rpc.mockImplementation((name: string, params: { action?: string }) =>
    params.action === 'send' ? new Promise(resolve => { arrive = resolve }) : reply(name, params))
  fireEvent.change(screen.getByLabelText('메시지'), { target: { value: '안녕' } })
  await click('보내기')
  google.currentGoogleUser.mockResolvedValue('someone-else')
  await changeAccount('someone-else')
  await screen.findByText('새 계정의 대화')
  await act(async () => arrive({ data: secret, error: null }))
  expect(screen.queryByText('비밀 이야기')).toBeNull()
  screen.getByText('새 계정의 대화')
})

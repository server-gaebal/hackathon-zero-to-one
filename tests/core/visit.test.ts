import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { checkIn } from '../../public/sauna/visit.js'
import { chatAtDesk, keepMemory } from '../../public/sauna/intro.js'
import { conversation } from '../../public/sauna/talk.js'

vi.mock('../../public/sauna/counter.js', () => ({
  counter: () => ({ issue: vi.fn(), take: vi.fn(), close: vi.fn() }),
}))
function storage() {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}
let session: ReturnType<typeof storage>
let local: ReturnType<typeof storage>
beforeEach(() => {
  session = storage()
  local = storage()
  vi.stubGlobal('sessionStorage', session)
  vi.stubGlobal('localStorage', local)
  // Reduced motion shows each line at once.
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') }))
  document.body.innerHTML = '<div id="hud"></div><div id="load"></div>'
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const line = () => document.querySelector('.talkFull')?.textContent ?? ''
const heard = (text: string) => vi.waitFor(() => expect(line()).toContain(text))
async function next(text: string) {
  await heard(text)
  document.querySelector<HTMLElement>('.talkNext')!.click()
}
async function pick(label: string) {
  const button = await vi.waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('.talkReply button')].find(
      (b) => b.textContent === label,
    )
    expect(found, label + ' / ' + line()).toBeTruthy()
    return found!
  })
  button.click()
}
async function fill(values: Record<string, string>) {
  await vi.waitFor(() => {
    for (const name in values) expect(document.querySelector(`[name=${name}]`), name).toBeTruthy()
  })
  for (const name in values)
    document.querySelector<HTMLInputElement>(`[name=${name}]`)!.value = values[name]
}

it('asks for a name first, explains the sauna and hands over one key', async () => {
  const pending = checkIn({})
  await next('어서 와요')
  await next('처음 뵙는 분')
  await heard('뭐라고 불러')
  await pick('이렇게 불러 주세요')
  expect(document.querySelector('.talkError')!.textContent).toContain('한 글자라도')
  await fill({ name: '<b>봄날' })
  await pick('이렇게 불러 주세요')
  await heard('<b>봄날님!')
  await pick('네, 맞아요')
  await pick('네, 알려 주세요')
  for (const topic of ['걸어요', '여덟 개', 'E 키', '온기']) await next(topic)
  await heard('사물함 키예요')
  const key = /(\d+)번/.exec(line())![1].padStart(3, '0')
  expect(session.items.size).toBe(0)
  await pick('키 받기')
  await pick('그냥 쉬러 가기')
  await next('편히 쉬다')
  expect(await pending).toBe(key)
  expect(local.items.get('xauna.visitor.name')).toBe('<b>봄날')
  expect(await checkIn({})).toBe(key)
  expect(document.querySelector('#reception')).toBeNull()
})

it('lets a visitor skip straight in and greets a known one by name', async () => {
  const first = checkIn({})
  await heard('어서 와요')
  document.querySelector<HTMLElement>('.talkSkip')!.click()
  expect(await first).toMatch(/^\d{3}$/)
  session.items.clear()
  local.items.set('xauna.visitor.name', '봄날')
  const again = checkIn({})
  await pick('키 받기')
  await pick('그냥 쉬러 가기')
  await next('편히 쉬다')
  expect(await again).toMatch(/^\d{3}$/)
})

it('reads the saju without a login and never pushes matching on someone letting go', async () => {
  local.items.set('xauna.visitor.name', '봄날')
  const pending = checkIn({})
  await pick('키 받기')
  await pick('무료로 사주 보기')
  await pick('이제 잊고 싶어요')
  await next('많이 힘들었죠')
  await fill({ date: '19981332' })
  await pick('다 적었어요')
  expect(document.querySelector('.talkError')!.textContent).toContain('여덟 자리')
  await fill({ date: '19900515' })
  await pick('다 적었어요')
  await pick('몰라요')
  await pick('비워 두고 내 사주만 볼게요')
  await heard('햇볕에 데워진 바위')
  expect(document.querySelector('.omenCard')!.textContent).toContain('경오년 신사월 경진일')
  await next('햇볕에 데워진 바위')
  await next('늘 진심이었어요')
  await next('여름에 태어나서')
  await next('끊어 내기로 한 마음')
  await next('이 말만 가져가요')
  await next('편히 쉬다')
  await pending
  expect([...local.items.values(), ...session.items.values()].join()).not.toContain('1990')
})

async function answerAll() {
  await fill({ self: '김가람', partner: '이봄날' })
  await pick('다 적었어요')
  await pick('카페')
  await pick('학생')
  await heard('그 사람은요?')
  await pick('직장인')
  await pick('나보다 많아요')
  await fill({ month: '202304' })
  await pick('다 적었어요')
  await fill({ years: '1', months: '3' })
  await pick('다 적었어요')
  await pick('네, 맞아요')
}

it('sends the six answers only after both consents, and survives a failed sign-in', async () => {
  const seal = vi
    .fn()
    .mockRejectedValueOnce(new Error('Google 로그인을 취소했어요.'))
    .mockResolvedValue({ duplicate: false, met: true })
  const match = {
    matchStatus: async () => ({ open: true, kept: false, signedIn: false, until: '2027-01-10' }),
    keepMemory: seal,
    cancelMemory: vi.fn(),
  }
  const root = document.body.appendChild(document.createElement('div'))
  const done = keepMemory(conversation(root), '봄날', async () => match)
  await answerAll()
  await pick('Google로 로그인하고 맡기기')
  expect(seal).not.toHaveBeenCalled()
  async function agree() {
    await vi.waitFor(() => expect(document.querySelector('[name=processing]')).toBeTruthy())
    for (const box of document.querySelectorAll<HTMLInputElement>('[type=checkbox]')) box.checked = true
    await pick('Google로 로그인하고 맡기기')
  }
  await agree()
  await heard('취소했어요')
  await agree()
  await next('잘 맡아 둘게요')
  await next('똑같은 추억')
  await done
  expect(seal).toHaveBeenLastCalledWith({
    type: 'A',
    self: { name: '김가람', occupation: { type: 'student' } },
    partner: { name: '이봄날', occupation: { type: 'job' }, ageRelation: 'older' },
    meetingPlace: { type: 'cafe' },
    relationship: { startedAt: '2023-04', durationYears: 1, durationMonths: 3 },
  })
})

it('asks nothing when the memory box is closed, and stops when the desk panel closes', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  const closed = keepMemory(conversation(root), '봄날', async () => {
    throw new Error('offline')
  })
  await next('맡는 기간이 아니에요')
  await closed
  local.items.set('xauna.visitor.name', '봄날')
  const panel = document.body.appendChild(document.createElement('dialog'))
  const chat = chatAtDesk(root, panel)
  await heard('무엇을 도와드릴까요')
  panel.dispatchEvent(new Event('close'))
  await chat
})

it('looks back at earlier lines and answers without losing what is being typed', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  const talk = conversation(root)
  const flow = (async () => {
    await talk.say('첫 줄')
    await talk.choose('좋아하는 방은?', [[1, '재회'], [2, '행운'], [3, '숙면']])
    return talk.ask('이름은?', { fields: '<input name="name">', read: (f: HTMLFormElement) => ({ value: f.elements.namedItem('name') && (f.elements.namedItem('name') as HTMLInputElement).value }) })
  })()
  await next('첫 줄')
  await pick('행운')
  await fill({ name: '봄날' })
  const tap = (s: string) => document.querySelector<HTMLElement>(s)!.click()
  tap('.talkBack')
  const past = document.querySelector('.talkPast')!
  expect(past.textContent).toContain('좋아하는 방은?')
  expect(past.textContent).toContain('내 대답 · 행운')
  tap('.talkBack')
  expect(past.textContent).toBe('첫 줄')
  expect(document.querySelector<HTMLElement>('.talkBack')!.hidden).toBe(true)
  tap('.talkNow')
  expect(document.querySelector<HTMLElement>('.talkPast')!.hidden).toBe(true)
  await pick('다 적었어요')
  expect(await flow).toBe('봄날')
})

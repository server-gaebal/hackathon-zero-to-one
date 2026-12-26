import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { checkIn } from '../../public/sauna/visit.js'
import { chatAtDesk, keepMemory, readFortune } from '../../public/sauna/intro.js'
import { keepCrush } from '../../public/sauna/crushMemory.js'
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
  await pick('나중에 볼게요 · 바로 입장')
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
  await pick('나중에 볼게요 · 바로 입장')
  expect(await again).toMatch(/^\d{3}$/)
})

it('offers free elements without login and leaves the first reading unused on skip', async () => {
  local.items.set('xauna.visitor.name', '봄날')
  const pending = checkIn({})
  await pick('키 받기')
  await heard('먼저 내 오행')
  await pick('무료로 오행 보기')
  await fill({ date: '19981332' })
  expect(document.querySelector<HTMLInputElement>('.birthGender input:checked')!.value).toBe('')
  await pick('내 오행 보기')
  expect(document.querySelector('.talkError')!.textContent).toContain('여덟 자리')
  await fill({ date: '19900515' })
  await pick('내 오행 보기')
  await heard('무료 1회')
  expect(document.querySelector('.omenCard')!.textContent).toContain('햇볕에 데워진 바위')
  await pick('오행만 보고 대청 입장')
  await pending
  expect(local.items.has('xauna.readings.v1')).toBe(false)
  expect([...local.items.values(), ...session.items.values()].join()).not.toContain('1990')
})

it('keeps the selected gender out of local storage and shows only that answer in history', async () => {
  local.items.set('xauna.visitor.name', '봄날')
  const pending = checkIn({})
  await pick('키 받기')
  await heard('먼저 내 오행')
  await pick('무료로 오행 보기')
  await fill({ date: '19940111' })
  document.querySelector<HTMLInputElement>('.birthGender input[value="남성"]')!.click()
  await pick('내 오행 보기')
  await heard('무료 1회')
  document.querySelector<HTMLButtonElement>('.talkBack')!.click()
  const past = document.querySelector('.talkPast')!.textContent
  expect(past).toContain('남성')
  expect(past).not.toContain('여성')
  document.querySelector<HTMLButtonElement>('.talkSkip')!.click()
  await pending
  expect([...local.items.values(), ...session.items.values()].join()).not.toContain('남성')
})

it('offers matching after the reading and enters the hall directly without registration', async () => {
  local.items.set('xauna.visitor.name', '봄날')
  const pending = checkIn({})
  await pick('키 받기')
  await heard('먼저 내 오행')
  await pick('무료로 오행 보기')
  await fill({ date: '19940111' })
  await pick('내 오행 보기')
  await heard('기운을 채워 줄')
  expect(document.querySelector('.matchSteps')!.textContent).toContain('✓ 오행 확인')
  expect(answers()).not.toContain('내 오행과 어울리는 인연 찾기')
  await pick('상세 사주 지금 보기 · 첫 1회 무료')
  await heard('종합 사주 · 나의 기본 기질')
  expect(answers()).toEqual(['대청 바로 입장', '연애 풀이 더 보기 · 무료', '내 오행과 어울리는 인연 찾기'])
  await pick('대청 바로 입장')
  await pending
  expect(document.querySelector('#reception')).toBeNull()
  const [saved] = JSON.parse(local.items.get('xauna.readings.v1')!)
  expect(saved.notes.join('')).toContain('시주는 제외')
  expect(saved.notes.join('')).toContain('지장간 ·')
  expect(JSON.parse(local.items.get('xauna.readings.v1')!)).toHaveLength(1)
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
  const chat = chatAtDesk(root, panel, async () => boxes(false, false))
  await heard('무엇을 도와드릴까요')
  panel.dispatchEvent(new Event('close'))
  await chat
})

it.each([
  [false, false, []],
  [true, false, ['재회 · 추억 맡기기']],
  [false, true, ['썸 · 마음 맡기기']],
])('lists only the open boxes in the lobby: reunion %s, crush %s', async (reunion, crush, expected) => {
  local.items.set('xauna.visitor.name', '봄날')
  const root = document.body.appendChild(document.createElement('div'))
  const panel = Object.assign(new EventTarget(), { close: vi.fn() })
  const chat = chatAtDesk(root, panel, async () => boxes(reunion, crush))
  await heard('무엇을 도와드릴까요')
  expect(answers()).toEqual(['무료로 오행 보기', ...expected, '이용법 듣기', '이름 바꾸기', '다음에 올게요'])
  await pick('다음에 올게요')
  await chat
  expect(panel.close).toHaveBeenCalled()
})

it('keeps offering the open box when the other one is slow, and asks again later', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    local.items.set('xauna.visitor.name', '봄날')
    const root = document.body.appendChild(document.createElement('div'))
    const match = { ...boxes(true, true), crushStatus: vi.fn(() => new Promise<never>(() => {})) }
    const chat = chatAtDesk(root, Object.assign(new EventTarget(), { close: vi.fn() }), async () => match)
    await vi.advanceTimersByTimeAsync(5000)
    await heard('무엇을 도와드릴까요')
    expect(answers()).toContain('재회 · 추억 맡기기')
    expect(answers()).not.toContain('썸 · 마음 맡기기')
    match.crushStatus.mockImplementation(boxes(true, true).crushStatus as never)
    await pick('이름 바꾸기')
    await fill({ name: '여름' })
    await pick('이렇게 불러 주세요')
    await pick('네, 맞아요')
    await heard('더 도와드릴 게')
    expect(answers()).toContain('썸 · 마음 맡기기')
    await pick('다음에 올게요')
    await chat
  } finally {
    vi.useRealTimers()
  }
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

const boxes = (reunion: boolean, crush: boolean) => ({
  ...crushBox({ crushStatus: async () => ({ open: crush, kept: false, signedIn: true, owner: 'me', until: '2027-01-10' }) }),
  matchStatus: async () => ({ open: reunion, kept: false, signedIn: true, until: '2027-01-10' }),
})
/** Reads the saju up to the counselling question. */
async function readUp(partner: string | null) {
  await pick('다시 연락하고 싶어요')
  await next('몇 번이나 했겠어요')
  await fill({ date: '19980314' })
  await pick('다 적었어요')
  await pick('몰라요')
  if (partner) {
    await fill({ date: partner })
    await pick('다 적었어요')
  } else await pick('비워 두고 내 사주만 볼게요')
  const order: string[] = []
  while (!line().includes('더 궁금한 게')) {
    order.push(line())
    document.querySelector<HTMLElement>('.talkNext:not([hidden])')?.click()
    await new Promise((resolve) => setTimeout(resolve))
  }
  return order.join('\n')
}
const answers = () => [...document.querySelectorAll('.talkReply button')].map((button) => button.textContent)

it('reads me, then the other, then both, answers questions and offers both open boxes', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  const match = boxes(true, true)
  const done = readFortune(conversation(root), '봄날', async () => match)
  const told = await readUp('19971102')
  const [me, them, both] = ['봄날님은 ‘', '그 사람은 ‘', '사이'].map((text) => told.indexOf(text))
  expect(me).toBeGreaterThan(-1)
  expect(them).toBeGreaterThan(me)
  expect(both === -1 || both > them).toBe(true)
  await pick('연락은 어떻게 할까요?')
  await next('그 사람')
  await next('답이 없으면 거기서 멈춰요')
  await pick('언제가 좋은 날일까요?')
  await next('요일이 좋아 보여요')
  await next('재미로 고른 날')
  await pick('우리 잘될 확률은요?')
  await next('%!')
  await next('진짜 가능성은 저도 몰라요')
  await heard('또 궁금한 게')
  expect(answers()).toEqual(['연락하지 말랬어요', '이제 괜찮아요'])
  await pick('이제 괜찮아요')
  await next('맡겨 둘 수 있어요')
  await heard('맡겨 볼래요?')
  expect(answers()).toEqual(['재회 · 추억 맡기기', '썸 · 마음 맡기기', '안 맡기고 쉬러 가기'])
  await pick('썸 · 마음 맡기기')
  await next('아무것도 알리지 않아요')
  await pick('회사')
  await fill({ place: '달빛 회사' })
  await pick('다 적었어요')
  await heard('이렇게 맡아 둘까요')
  // Both birthdays came from the reading.
  expect(document.querySelector('.talkCard')!.textContent).toMatch(/1998\.03\.14.*1997\.11\.02.*1월 10일/)
  await pick('적은 내용 수정하기')
  await vi.waitFor(() => expect(document.querySelector<HTMLInputElement>('[name=self]')?.value).toBe('1998.03.14'))
  await fill({ peer: '19971103' })
  await pick('다 적었어요')
  await pick('회사')
  await fill({ place: '달빛 회사' })
  await pick('다 적었어요')
  await pick('네, 맞아요')
  await agree('비공개로 맡기기')
  await next('잘 맡아 둘게요')
  await next('마음 보관함')
  await done
  expect(match.keepCrush).toHaveBeenCalledExactlyOnceWith(
    { kind: 'crush', placeType: 'work', place: '달빛 회사', selfBirth: '1998-03-14', peerBirth: '1997-11-03' }, 'me')
})

it('ends without matching when the other person asked not to be contacted', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  const load = vi.fn()
  const done = readFortune(conversation(root), '봄날', load)
  await readUp(null)
  expect(answers()).not.toContain('우리 잘될 확률은요?')
  await pick('연락하지 말랬어요')
  await next('그대로 지켜 주는')
  await next('내려놓고 가요')
  await next('나부터 챙겨요')
  expect(await done).toBe(true)
  expect(load).not.toHaveBeenCalled()
})

it.each([
  [true, false, ['재회 · 추억 맡기기', '안 맡기고 쉬러 가기']],
  [false, true, ['썸 · 마음 맡기기', '안 맡기고 쉬러 가기']],
])('offers only the boxes that are open: reunion %s, crush %s', async (reunion, crush, expected) => {
  const root = document.body.appendChild(document.createElement('div'))
  const done = readFortune(conversation(root), '봄날', async () => boxes(reunion, crush))
  await readUp(null)
  await pick('이제 괜찮아요')
  await next('맡겨 둘 수 있어요')
  await heard('맡겨 볼래요?')
  expect(answers()).toEqual(expected)
  await pick('안 맡기고 쉬러 가기')
  await done
})

it.each([['closed', async () => boxes(false, false)], ['offline', async () => { throw new Error('offline') }]])(
  'never asks about matching while the boxes are %s', async (_, load) => {
    const root = document.body.appendChild(document.createElement('div'))
    const done = readFortune(conversation(root), '봄날', load)
    await readUp(null)
    await pick('이제 괜찮아요')
    await done
    expect(line()).not.toContain('맡겨')
  })

function crushBox(more = {}) {
  return {
    crushStatus: async () => ({ open: true, kept: false, signedIn: false, owner: 'me', until: '2027-01-10' }),
    keepCrush: vi.fn().mockResolvedValue({ duplicate: false, met: false }),
    searchPlaces: vi.fn().mockResolvedValue([{ value: '달빛고등학교', detail: '서울 · 고등학교' }]),
    cancelMemory: vi.fn(),
    ...more,
  }
}
async function agree(label = 'Google로 로그인하고 맡기기') {
  await vi.waitFor(() => expect(document.querySelector('[name=processing]')).toBeTruthy())
  for (const box of document.querySelectorAll<HTMLInputElement>('[type=checkbox]')) box.checked = true
  await pick(label)
}

it('keeps a crush with one place, both birthdays and both consents', async () => {
  const match = crushBox()
  const root = document.body.appendChild(document.createElement('div'))
  const done = keepCrush(conversation(root), async () => match)
  await next('아무것도 알리지 않아요')
  await fill({ self: '19980314' })
  await pick('다 적었어요')
  expect(document.querySelector('.talkError')!.textContent).toContain('그 사람 생년월일')
  await fill({ peer: '1997.11.2' })
  await pick('다 적었어요')
  await pick('학교')
  await fill({ place: ' \u200b\u3164' })
  await pick('다 적었어요')
  expect(document.querySelector('.talkError')!.textContent).toContain('이름을 적어')
  // One character here becomes three once it is normalized.
  await fill({ place: '㈜' + '가'.repeat(58) })
  await pick('다 적었어요')
  expect(document.querySelector('.talkError')!.textContent).toContain('60자')
  await fill({ place: '달빛고' })
  document.querySelector('[name=place]')!.dispatchEvent(new Event('input', { bubbles: true }))
  await vi.waitFor(() => expect(document.querySelector('datalist option')).toBeTruthy())
  expect(match.searchPlaces).toHaveBeenLastCalledWith('school', '달빛고')
  await fill({ place: '달빛고등학교' })
  await pick('다 적었어요')
  await heard('이렇게 맡아 둘까요')
  expect(document.querySelector('.memoryRows')!.textContent).toContain('달빛고등학교')
  await pick('네, 맞아요')
  await pick('Google로 로그인하고 맡기기')
  expect(match.keepCrush).not.toHaveBeenCalled()
  await agree()
  await next('잘 맡아 둘게요')
  await next('마음 보관함')
  await done
  expect(match.keepCrush).toHaveBeenCalledExactlyOnceWith(
    { kind: 'crush', placeType: 'school', place: '달빛고등학교', selfBirth: '1998-03-14', peerBirth: '1997-11-02' },
    'me',
  )
})

it('tells someone whose last connection ended when to block before starting again', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  const status = { open: true, kept: false, ended: true, signedIn: true, owner: 'me', until: '2027-01-10' }
  const done = keepCrush(conversation(root), async () => crushBox({ crushStatus: async () => status }))
  await next('아무것도 알리지 않아요')
  await next('마음 보관함에서 먼저 차단해 주세요')
  await pick('그 사람 생일을 몰라요')
  await next('알게 되면 다시 찾아와')
  await done
})

it('asks nothing about a crush while the box is closed or already used', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  for (const [status, text] of [
    [{ open: false }, '맡는 기간이 아니에요'],
    [{ open: true, kept: true }, '이미 맡긴 썸'],
  ] as const) {
    const done = keepCrush(conversation(root), async () => crushBox({ crushStatus: async () => status }))
    await next(text)
    await done
  }
})

it.each(['.talkReply button', '.talkNext'])('does not skip a line when a click on %s reaches the box late', async (pressed) => {
  const root = document.body.appendChild(document.createElement('div'))
  const talk = conversation(root)
  let ended = false
  const flow = (async () => {
    if (pressed === '.talkNext') await talk.say('첫 줄')
    else await talk.choose('첫 줄', [[1, '재회'], [2, '행운'], [3, '숙면']])
    await talk.say('다음 줄')
    ended = true
  })()
  await heard('첫 줄')
  const button = document.querySelector<HTMLElement>(pressed)!
  // A real click lets promises settle between the button and the box, so by the time
  // the box hears it the next line is already up. A synthetic one needs that spelled out.
  const late = new MouseEvent('click', { bubbles: true })
  Object.defineProperty(late, 'target', { value: button })
  button.click()
  await heard('다음 줄')
  document.querySelector('.talk')!.dispatchEvent(late)
  await new Promise(resolve => setTimeout(resolve))
  expect(ended).toBe(false)
  // Tapping the box itself still moves on.
  document.querySelector<HTMLElement>('.talkLine')!.click()
  await flow
})

it('takes a crush from the age of 14, and only with someone close in age while either is a minor', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-25T00:00:00+09:00') })
  try {
    const match = crushBox()
    const root = document.body.appendChild(document.createElement('div'))
    // The dates typed for a reading are checked too, not only the ones typed here.
    const done = keepCrush(conversation(root), async () => match, { self: '2012-12-26', peer: '2011-01-01' })
    await next('아무것도 알리지 않아요')
    await heard('만 14세')
    for (const [self, peer, error] of [
      ['20121226', '20110101', '만 14세'], ['20110101', '20121226', '만 14세'], ['20100101', '20070101', '두 살'], ['19970101', '20080101', '두 살'],
    ]) {
      await fill({ self, peer })
      await pick('다 적었어요')
      expect(document.querySelector('.talkError')!.textContent, `${self} ${peer}`).toContain(error)
    }
    await fill({ self: '20121225', peer: '20101231' })
    await pick('다 적었어요')
    await pick('학교')
    await fill({ place: '달빛\u0007고등학교' })
    await pick('다 적었어요')
    await pick('네, 맞아요')
    await vi.waitFor(() => expect(document.querySelector('.talkTerms')).toBeTruthy())
    expect(document.querySelector('.talkForm')!.textContent).toContain('만 14세 이상')
    await agree()
    await next('잘 맡아 둘게요')
    await next('마음 보관함')
    await done
    expect(match.keepCrush).toHaveBeenCalledExactlyOnceWith(
      { kind: 'crush', placeType: 'school', place: '달빛고등학교', selfBirth: '2012-12-25', peerBirth: '2010-12-31' }, 'me')
  } finally { vi.useRealTimers() }
})

it('keeps nothing when the other birthday is unknown', async () => {
  const match = crushBox()
  const root = document.body.appendChild(document.createElement('div'))
  const done = keepCrush(conversation(root), async () => match, { self: '1998-03-14', peer: null })
  await next('아무것도 알리지 않아요')
  await pick('그 사람 생일을 몰라요')
  await next('두 생일이 모두 있을 때만')
  await done
  expect(match.keepCrush).not.toHaveBeenCalled()
})

it('keeps independent free allowances and always-free love readings', async () => {
  const { rate } = await import('../../public/sauna/fortune.js')
  const history = [{ id: 'basic' }, { id: 'reunion' }, { id: 'love' }]
  expect(rate('basic', history)).toBe('추가 유료')
  expect(rate('reunion', history)).toBe('추가 유료')
  expect(rate('crush', history)).toBe('무료 1회 남음')
  expect(rate('love', history)).toBe('항상 무료')
  expect(rate('pair', history)).toBe('첫 상대 무료')
  for (const id of ['money', 'work', 'school']) expect(rate(id, [])).toBe('유료')
})

it('shows optional region only with a birth time and uses the selected correction on the card', async () => {
  local.items.set('xauna.visitor.name', '봄날')
  const pending = checkIn({})
  await pick('키 받기')
  await pick('무료로 오행 보기')
  await fill({ date: '20000101' })
  const time = document.querySelector<HTMLInputElement>('input[name=time]')!
  const region = document.querySelector<HTMLSelectElement>('select[name=region]')!
  expect(region.disabled).toBe(true)
  expect(region.options).toHaveLength(18)
  function changeTime(value: string) {
    time.value = value
    time.dispatchEvent(new Event('input'))
  }
  changeTime('01:28')
  expect(region.disabled).toBe(false)
  expect(region.value).toBe('')
  region.value = 'seoul'
  changeTime('')
  expect(region.disabled).toBe(true)
  expect(region.value).toBe('')
  changeTime('01:28')
  region.value = 'busan'
  await pick('내 오행 보기')
  await heard('무료 1회')
  const result = document.querySelector('.elementCard')!.textContent
  expect(result).toContain('부산 기준 · 보정 01:04')
  expect(result).toContain('토 3')
  await pick('오행만 보고 대청 입장')
  await pending
  expect([...local.items.values(), ...session.items.values()].join()).not.toMatch(/부산|busan/)
})

import { track } from './analytics.js'
import { npc } from './npc-lines.js'
import { elements } from './fortune.js'
import { conversation, Left } from './talk.js'
import { reading, readDate } from './saju.js'
import { picture } from './saju-art.js'
import { loadMatch } from './match.js'
import { contactTip, funChance, goodDay } from './advice.js'
import { isoDate, keepCrush } from './crushMemory.js'

const nameKey = 'xauna.visitor.name'
const safe = (text) =>
  String(text).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const clean = (text) => text.normalize('NFKC').trim().replace(/\s+/g, ' ')

export function visitorName() {
  try {
    return localStorage.getItem(nameKey) || ''
  } catch {
    return ''
  }
}
function remember(name) {
  try {
    localStorage.setItem(nameKey, name)
  } catch {
    // Private browsing can refuse storage. The name still works for this visit.
  }
}

async function askName(talk, line, current = '') {
  const editing = Boolean(current)
  for (;;) {
    const name = await talk.ask(line, {
      fields: `<label>이름이나 별명<input name="name" maxlength="12" value="${safe(current)}" placeholder="예: 봄날"></label><small>이 기기에만 저장돼요.</small>`,
      submit: npc('intro.askName.1'),
      read(form) {
        const value = clean(form.elements.name.value)
        return value ? { value } : { error: npc('intro.askName.2') }
      },
    })
    if (
      await talk.choose(npc('intro.askName.3', { name }), [
        [true, npc('intro.askName.4')],
        [false, npc('intro.askName.5'), true],
      ])
    ) {
      remember(name)
      track(editing ? 'nickname_edit' : 'nickname_confirm')
      return name
    }
    current = name
    line = npc('intro.askName.6')
  }
}

async function explain(talk) {
  const touch = matchMedia('(pointer: coarse)').matches
  await talk.say(
    touch
      ? npc('intro.explain.1')
      : npc('intro.explain.2'),
  )
  await talk.say(npc('intro.explain.3'))
  await talk.say(
    touch
      ? npc('intro.explain.4')
      : npc('intro.explain.5'),
  )
  await talk.say(npc('intro.explain.6'))
}

const feelings = [
  ['miss', npc('intro.feelings.1'), false, 'heart'],
  ['contact', npc('intro.feelings.2'), false, 'mail'],
  ['wonder', npc('intro.feelings.3'), false, 'eye'],
  ['settle', npc('intro.feelings.4'), false, 'droplet'],
  ['unsure', npc('intro.feelings.5'), true],
]
const hear = {
  miss: npc('intro.hear.1'),
  contact: npc('intro.hear.2'),
  wonder: npc('intro.hear.3'),
  settle: npc('intro.hear.4'),
  unsure: npc('intro.hear.5'),
}

const dateField = (label, hint) =>
  `<label>${label}<input name="date" inputmode="numeric" maxlength="12" placeholder="예: 19980314"></label><small>${hint}</small>`
function dateReader(form) {
  const value = readDate(form.elements.date.value)
  return value ? { value } : { error: npc('intro.dateReader.1') }
}

const omenCard = (art, title, note) =>
  `<figure class="omenCard">${art}<figcaption><strong>${title}</strong><small>${note}</small></figcaption></figure>`

async function askFeeling(talk, name) {
  const feeling = await talk.choose(npc('intro.askFeeling.1', { name }), feelings)
  await talk.say(hear[feeling])
  return feeling
}

async function fortune(talk, name) {
  const feeling = await askFeeling(talk, name)
  const birth = await talk.ask(npc('intro.fortune.1'), {
    fields: dateField('내 생년월일 · 양력', npc('intro.fortune.2')),
    read: dateReader,
  })
  const time = await talk.ask(npc('intro.fortune.3'), {
    fields: '<label>태어난 시간<input name="time" type="time"></label>',
    options: [['', npc('intro.fortune.4')]],
    read: (form) =>
      form.elements.time.value
        ? { value: form.elements.time.value }
        : { error: npc('intro.fortune.5') },
  })
  const partner = await talk.ask(npc('intro.fortune.6'), {
    fields: dateField('상대 생년월일 · 양력', npc('intro.fortune.7')),
    options: [[null, npc('intro.fortune.8')]],
    read: dateReader,
  })
  const { pillars, me, them, ...told } = reading(birth, time, partner, feeling)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  await talk.wait(
    npc('intro.fortune.9', { name }),
    new Promise((resolve) => setTimeout(resolve, still ? 0 : 2600)),
  )
  const date = pillars.map((p, i) => p.text + '년월일시'[i]).join(' ')
  talk.card(omenCard(picture(me), me.title, `${date} · 재미로 보는 사주`))
  await talk.say(npc('intro.fortune.10', { name, me_title: me.title }))
  await talk.say(told.heart)
  await talk.say(told.season)
  if (them) {
    talk.card(omenCard(picture(them), them.title, '재미로 보는 그 사람'))
    await talk.say(npc('intro.fortune.11', { them_title: them.title, told_theirSeason: told.theirSeason }))
    talk.card(omenCard(picture(me, them), `${me.title}, 그리고 ${them.title}`, '재미로 보는 두 사람'))
    await talk.say(told.pair)
    talk.card(omenCard(picture(me), me.title, `${date} · 재미로 보는 사주`))
  }
  await talk.say(told.comfort)
  await talk.say(npc('intro.fortune.12', { name, told_keepsake: told.keepsake }))
  talk.card()
  return { feeling, birth, partner }
}

// What the visitor asks after the reading. True when the other person asked not to be contacted:
// the conversation then ends there, without another word about reaching them.
async function counsel(talk, name, birth, partner) {
  const topics = [
    ['contact', npc('intro.counsel.1'), false, 'message-circle-heart'],
    ['day', npc('intro.counsel.2'), false, 'calendar-heart'],
    ...(partner ? [['chance', npc('intro.counsel.3'), false, 'dices']] : []),
    ['stop', npc('intro.counsel.4'), false, 'hand-heart'],
  ]
  let line = npc('intro.counsel.5')
  for (;;) {
    const topic = await talk.choose(line, [...topics, [false, npc('intro.counsel.6'), true]])
    if (!topic) return false
    if (topic === 'stop') {
      await talk.say(npc('intro.counsel.7'))
      await talk.say(npc('intro.counsel.8'))
      await talk.say(npc('intro.counsel.9', { name }))
      return true
    }
    if (topic === 'contact') {
      await talk.say(contactTip(partner))
      await talk.say(npc('intro.counsel.10'))
    }
    if (topic === 'day') {
      const { year, month, date } = goodDay(birth, partner)
      const when = new Date(Date.UTC(year, month - 1, date)).toLocaleDateString('ko', {
        month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC',
      })
      await talk.say(npc('intro.counsel.11', { when, whose: partner ? '두 사람의' : `${name}님의` }))
      await talk.say(npc('intro.counsel.12'))
    }
    if (topic === 'chance') {
      await talk.say(npc('intro.counsel.13', { chance: funChance(birth, partner) }))
      await talk.say(npc('intro.counsel.14'))
    }
    topics.splice(topics.findIndex(([key]) => key === topic), 1)
    line = npc('intro.counsel.15')
  }
}

const places = {
  school: '학교',
  work: '직장',
  introduction: '지인 소개',
  gathering: '모임',
  online: '온라인',
  cafe: '카페',
  restaurant: '식당',
  park: '공원',
  other: '기타',
}
const roles = { student: '학생', job: '직장인' }
const ages = { older: npc('intro.ages.1'), same: npc('intro.ages.2'), younger: npc('intro.ages.3') }

// Matching compares both people's answers, so each question asks for what the other can also know.
async function memories(talk, name) {
  const names = await talk.ask(npc('intro.memories.1'), {
    fields: `<label>내 이름<input name="self" maxlength="80" value="${safe(name)}"></label><label>그 사람 이름<input name="partner" maxlength="80"></label><small>베타 기간이라 가상 정보만 적어 주세요.</small>`,
    read(form) {
      const self = clean(form.elements.self.value)
      const partner = clean(form.elements.partner.value)
      return self && partner ? { value: { self, partner } } : { error: npc('intro.memories.2') }
    },
  })
  const place = await talk.choose(npc('intro.memories.3'), Object.entries(places))
  const mine = await talk.choose(npc('intro.memories.4'), Object.entries(roles))
  const theirs = await talk.choose(npc('intro.memories.5'), Object.entries(roles))
  const age = await talk.choose(npc('intro.memories.6'), Object.entries(ages))
  const startedAt = await talk.ask(npc('intro.memories.7'), {
    fields:
      '<label>시작한 연월<input name="month" inputmode="numeric" maxlength="9" placeholder="예: 202304"></label>',
    read(form) {
      const parts = /^(\d{4})\D*(\d{1,2})\D*$/.exec(form.elements.month.value.normalize('NFKC').trim())
      const value = parts && parts[1] + '-' + parts[2].padStart(2, '0')
      return value && /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(value) && value <= new Date().toISOString().slice(0, 7)
        ? { value }
        : { error: npc('intro.memories.8') }
    },
  })
  const length = await talk.ask(npc('intro.memories.9'), {
    fields:
      '<div class="talkPair"><label>년<input name="years" inputmode="numeric" maxlength="2" placeholder="0"></label><label>개월<input name="months" inputmode="numeric" maxlength="2" placeholder="0"></label></div>',
    read(form) {
      const parts = [form.elements.years.value.trim(), form.elements.months.value.trim()]
      if (!parts.some(Boolean) || !parts.every((v) => /^\d{0,2}$/.test(v)))
        return { error: npc('intro.memories.10') }
      return { value: Number(parts[0]) * 12 + Number(parts[1]) }
    },
  })
  return {
    type: 'A',
    self: { name: names.self, occupation: { type: mine } },
    partner: { name: names.partner, occupation: { type: theirs }, ageRelation: age },
    meetingPlace: { type: place },
    relationship: {
      startedAt,
      durationYears: Math.floor(length / 12),
      durationMonths: length % 12,
    },
  }
}

function memoryCard({ self, partner, meetingPlace, relationship }) {
  const rows = [
    ['두 사람', `${self.name} · ${partner.name}`],
    ['그때', `${roles[self.occupation.type]} · ${roles[partner.occupation.type]}`],
    ['나이', '그 사람이 ' + ages[partner.ageRelation]],
    ['처음 만난 곳', places[meetingPlace.type]],
    ['시작한 달', relationship.startedAt.replace('-', '년 ') + '월'],
    ['함께한 기간', `${relationship.durationYears}년 ${relationship.durationMonths}개월`],
  ]
  return `<dl class="memoryRows">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${safe(v)}</dd></div>`).join('')}</dl>`
}

const consent = (until, signedIn) => `<div class="talkTerms">
    <p>적은 답을 서버로 보내 알아볼 수 없는 비교값으로 바꿔요. 답 그대로는 저장하지 않아요. 가린 이름, 만난 곳, 비교값, 맡긴 시각, 동의 기록만 ${safe(until)}까지 보관해요. 사주에 적은 생일은 쓰지 않아요.</p>
    <p>맡기지 않아도 싸우나는 그대로 쓸 수 있어요. 이어져도 둘 다 좋다고 해야 대화가 열려요.</p>
    ${signedIn ? '' : '<p>처음 로그인하면 x-mas에 가입돼요. Google 계정 식별자, 이메일과 기본 프로필은 탈퇴할 때까지 보관해요.</p>'}
    <a href="/privacy.html" target="_blank" rel="noopener noreferrer">개인정보 처리방침</a> · <a href="/terms.html" target="_blank" rel="noopener noreferrer">이용약관</a>
  </div>
  <label class="talkCheck"><input type="checkbox" name="processing"><span>[필수] 추억 저장과 매칭을 위한 답변 처리에 동의해요.</span></label>
  <label class="talkCheck"><input type="checkbox" name="matching"><span>[필수] 성인이고, 가상 정보로 추억 매칭에 참여할게요.</span></label>`

export async function keepMemory(talk, name, load = loadMatch) {
  track('reunion_start')
  let match
  const status = await talk.wait(
    npc('intro.keepMemory.1'),
    load()
      .then((module) => {
        match = module
        return module.matchStatus()
      })
      .catch(() => ({ open: false })),
  )
  if (status.kept) {
    await talk.say(npc('intro.keepMemory.2'))
    return
  }
  if (!status.open) {
    await talk.say(npc('intro.keepMemory.3'))
    return
  }
  let answers
  do {
    talk.card()
    answers = await memories(talk, name)
    talk.card(memoryCard(answers))
  } while (
    !(await talk.choose(npc('intro.keepMemory.4'), [
      [true, npc('intro.keepMemory.5')],
      [false, npc('intro.keepMemory.6'), true],
    ]))
  )
  talk.card()
  const until = new Date(status.until).toLocaleDateString('ko', { month: 'long', day: 'numeric' })
  let line = npc('intro.keepMemory.7')
  for (;;) {
    const agreed = await talk.ask(line, {
      fields: consent(until, status.signedIn),
      submit: status.signedIn ? '비공개로 맡기기' : 'Google로 로그인하고 맡기기',
      options: [[false, '맡기지 않고 쉬러 가기']],
      read: (form) =>
        form.elements.processing.checked && form.elements.matching.checked
          ? { value: true }
          : { error: npc('intro.keepMemory.8') },
    })
    if (!agreed) return
    // The sign-in popup must open while this click is still active.
    const sealing = match.keepMemory(answers)
    try {
      const { duplicate, met } = await talk.wait(npc('intro.keepMemory.9'), sealing)
      if (!duplicate) track('reunion_saved')
      if (duplicate) await talk.say(npc('intro.keepMemory.10'))
      else await talk.say(npc('intro.keepMemory.11'))
      await talk.say(
        met
          ? npc('intro.keepMemory.12')
          : npc('intro.keepMemory.13'),
      )
      return
    } catch (error) {
      if (error instanceof Left) {
        match.cancelMemory()
        throw error
      }
      line = error.message || npc('intro.keepMemory.14')
    }
  }
}

// Which boxes take something new right now: true or false, or undefined when one did not
// answer in five seconds. Only an open one is offered, and a slow one never hides the other.
const openBoxes = (load) => {
  const match = load()
  const late = new Promise((resolve) => setTimeout(resolve, 5000))
  return Promise.all(
    ['matchStatus', 'crushStatus'].map((status) =>
      Promise.race([match.then((module) => module[status]()).then(({ open, kept }) => open && !kept), late])
        .catch(() => undefined),
    ),
  )
}
const boxChoices = ([reunion, crush]) => [
  ...(reunion ? [['reunion', '재회 · 추억 맡기기', false, 'heart']] : []),
  ...(crush ? [['crush', '썸 · 마음 맡기기', false, 'heart-handshake']] : []),
]

// True when the conversation should end here.
export async function readFortune(talk, name, load = loadMatch) {
  const { feeling, birth, partner } = await fortune(talk, name)
  if (feeling === 'settle') return
  if (await counsel(talk, name, birth, partner)) return true
  const boxes = boxChoices(await talk.wait(npc('intro.readFortune.1'), openBoxes(load)))
  if (!boxes.length) return
  await talk.say(npc('intro.readFortune.2'))
  const keep = await talk.choose(npc('intro.readFortune.3'), [
    ...boxes,
    [false, '안 맡기고 쉬러 가기', true],
  ])
  if (keep === 'reunion') await keepMemory(talk, name, load)
  if (keep === 'crush') await keepCrush(talk, load, { self: isoDate(birth), peer: partner && isoDate(partner) })
}

const offer = [
  [true, npc('intro.offer.1')],
  [false, '나중에 볼게요 · 바로 입장', true],
]

// The first visit: name, a short tour, the wrist key, then the free reading.
export async function welcome(root, { number, place, issue, take }) {
  const talk = conversation(root, { skip: npc('intro.welcome.1') })
  async function handKey(line) {
    issue()
    await talk.choose(line, [[true, npc('intro.handKey.1')]])
    take()
    track('key_received')
  }
  try {
    let name = visitorName()
    if (name) {
      await handKey(npc('intro.welcome.2', { name, number: Number(number) }))
    } else {
      await talk.say(npc('intro.welcome.3', { placeGreeting: place ? ` ${place}로 오셨군요.` : '' }))
      await talk.say(npc('intro.welcome.4'))
      name = await askName(talk, npc('intro.welcome.5'))
      if (
        await talk.choose(npc('intro.welcome.6', { name }), [
          [true, npc('intro.welcome.7')],
          [false, npc('intro.welcome.8'), true],
        ])
      ) {
        track('guide_view')
        await explain(talk)
      } else track('guide_skip')
      await handKey(npc('intro.welcome.9', { number: Number(number) }))
    }
    if (await talk.choose(npc('intro.welcome.10'), offer))
      await elements(talk, name)
    else track('chart_skip')
  } catch (error) {
    // Skipping is a choice, and a broken line must not lock anyone out of the sauna.
    if (error instanceof Left) track('intro_skip')
    if (!(error instanceof Left)) console.error(error)
  }
}

// Talking to the same attendant again from the lobby.
export async function chatAtDesk(root, panel, load = loadMatch) {
  const talk = conversation(root)
  panel.addEventListener('close', talk.leave, { once: true })
  try {
    let name = visitorName() || (await askName(talk, npc('intro.chatAtDesk.1')))
    let line = npc('intro.chatAtDesk.2', { name })
    let boxes
    for (;;) {
      // Keeping something, or signing in on the way, changes what is still open.
      if (!boxes || boxes.includes(undefined)) boxes = await talk.wait(npc('intro.chatAtDesk.3'), openBoxes(load))
      const pick = await talk.choose(line, [
        ['fortune', npc('intro.chatAtDesk.4'), false, 'sparkles'],
        ...boxChoices(boxes),
        ['guide', npc('intro.chatAtDesk.5'), false, 'compass'],
        ['name', npc('intro.chatAtDesk.6'), false, 'pen-line'],
        ['bye', npc('intro.chatAtDesk.7'), true],
      ])
      if (pick === 'bye') return panel.close()
      if (pick === 'fortune') { await elements(talk, name); return panel.close() }
      if (pick === 'reunion') await keepMemory(talk, name, load)
      if (pick === 'crush') await keepCrush(talk, load)
      if (['fortune', 'reunion', 'crush'].includes(pick)) boxes = undefined
      if (pick === 'guide') await explain(talk)
      if (pick === 'name') name = await askName(talk, npc('intro.chatAtDesk.8'), name)
      talk.card()
      line = npc('intro.chatAtDesk.9', { name })
    }
  } catch (error) {
    if (!(error instanceof Left)) {
      console.error(error)
      panel.close()
    }
  }
}

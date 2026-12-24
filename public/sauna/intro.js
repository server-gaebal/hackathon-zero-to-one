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
  for (;;) {
    const name = await talk.ask(line, {
      fields: `<label>이름이나 별명<input name="name" maxlength="12" value="${safe(current)}" placeholder="예: 봄날"></label><small>이 기기에만 저장돼요.</small>`,
      submit: '이렇게 불러 주세요',
      read(form) {
        const value = clean(form.elements.name.value)
        return value ? { value } : { error: '어떻게 부를지 한 글자라도 적어 주세요.' }
      },
    })
    if (
      await talk.choose(`${name}님! 이렇게 부르면 될까요?`, [
        [true, '네, 맞아요'],
        [false, '다시 적을래요', true],
      ])
    ) {
      remember(name)
      return name
    }
    current = name
    line = '그럼 다시, 뭐라고 불러 드릴까요?'
  }
}

async function explain(talk) {
  const touch = matchMedia('(pointer: coarse)').matches
  await talk.say(
    touch
      ? '왼쪽 아래 동그라미를 밀면 걸어요. 화면을 밀면 주위가 보여요.'
      : 'WASD나 방향키로 걸어요. 마우스로 화면을 끌면 주위가 보여요.',
  )
  await talk.say('로비에는 방이 여덟 개 있어요. 재회, 짝사랑, 행운처럼 방마다 주제가 달라요.')
  await talk.say(
    touch
      ? '방문 앞에 서면 입장 버튼이 떠요. 누르고 들어가서 자리에 앉아 쉬면 돼요.'
      : '방문 앞에 서서 E 키를 누르면 들어가요. 자리에 앉아 쉬면 돼요.',
  )
  await talk.say('오래 쉬면 온기가 쌓여요. 온기로 옷과 장식을 살 수 있어요!')
}

const feelings = [
  ['miss', '아직 그 사람이 그리워요', false, 'heart'],
  ['contact', '다시 연락하고 싶어요', false, 'mail'],
  ['wonder', '그 사람 마음이 궁금해요', false, 'eye'],
  ['settle', '이제 잊고 싶어요', false, 'droplet'],
  ['unsure', '잘 모르겠어요', true],
]
const hear = {
  miss: '그랬군요. 보고 싶은 마음은 참는다고 작아지지 않더라고요.',
  contact: '휴대폰을 들었다 놨다, 몇 번이나 했겠어요.',
  wonder: '그 사람도 가끔 내 생각을 할까, 그게 제일 궁금하죠.',
  settle: '그 말을 꺼내기까지 많이 힘들었죠. 잘 왔어요.',
  unsure: '이름 붙이기 어려운 마음도 있어요. 그대로 둬도 괜찮아요.',
}

const dateField = (label, hint) =>
  `<label>${label}<input name="date" inputmode="numeric" maxlength="12" placeholder="예: 19980314"></label><small>${hint}</small>`
function dateReader(form) {
  const value = readDate(form.elements.date.value)
  return value ? { value } : { error: '여덟 자리로 적어 주세요. 예: 19980314' }
}

const omenCard = (art, title, note) =>
  `<figure class="omenCard">${art}<figcaption><strong>${title}</strong><small>${note}</small></figcaption></figure>`

async function askFeeling(talk, name) {
  const feeling = await talk.choose(`${name}님, 요즘 어떤 마음이에요?`, feelings)
  await talk.say(hear[feeling])
  return feeling
}

async function fortune(talk, name) {
  const feeling = await askFeeling(talk, name)
  const birth = await talk.ask('제가 사주를 조금 볼 줄 알아요. 태어난 날을 알려 줄래요?', {
    fields: dateField('내 생년월일 · 양력', '이 기기에서 풀이할 때만 써요. 이어서 썸을 맡기면 미리 채워 드리고, 동의하기 전에는 보내지 않아요.'),
    read: dateReader,
  })
  const time = await talk.ask('태어난 시간도 알아요? 몰라도 괜찮아요.', {
    fields: '<label>태어난 시간<input name="time" type="time"></label>',
    options: [['', '몰라요']],
    read: (form) =>
      form.elements.time.value
        ? { value: form.elements.time.value }
        : { error: '시간을 고르거나 ‘몰라요’를 눌러 주세요.' },
  })
  const partner = await talk.ask('그 사람 생일도 함께 볼까요?', {
    fields: dateField('상대 생년월일 · 양력', '상대의 동의가 있을 때만 적어 주세요.'),
    options: [[null, '비워 두고 내 사주만 볼게요']],
    read: dateReader,
  })
  const { pillars, me, them, ...told } = reading(birth, time, partner, feeling)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  await talk.wait(
    `음… 잠깐만요. ${name}님이 태어난 날을 떠올려 볼게요.`,
    new Promise((resolve) => setTimeout(resolve, still ? 0 : 2600)),
  )
  const date = pillars.map((p, i) => p.text + '년월일시'[i]).join(' ')
  talk.card(omenCard(picture(me), me.title, `${date} · 재미로 보는 사주`))
  await talk.say(`아, 보여요. ${name}님은 ‘${me.title}’ 같은 사람이에요.`)
  await talk.say(told.heart)
  await talk.say(told.season)
  if (them) {
    talk.card(omenCard(picture(them), them.title, '재미로 보는 그 사람'))
    await talk.say(`그 사람은 ‘${them.title}’ 같은 사람이네요. ${told.theirSeason}`)
    talk.card(omenCard(picture(me, them), `${me.title}, 그리고 ${them.title}`, '재미로 보는 두 사람'))
    await talk.say(told.pair)
    talk.card(omenCard(picture(me), me.title, `${date} · 재미로 보는 사주`))
  }
  await talk.say(told.comfort)
  await talk.say(`${name}님, 오늘은 이 말만 가져가요. ${told.keepsake}`)
  talk.card()
  return { feeling, birth, partner }
}

// What the visitor asks after the reading. True when the other person asked not to be contacted:
// the conversation then ends there, without another word about reaching them.
async function counsel(talk, name, birth, partner) {
  const topics = [
    ['contact', '연락은 어떻게 할까요?', false, 'message-circle-heart'],
    ['day', '언제가 좋은 날일까요?', false, 'calendar-heart'],
    ...(partner ? [['chance', '우리 잘될 확률은요?', false, 'dices']] : []),
    ['stop', '연락하지 말랬어요', false, 'hand-heart'],
  ]
  let line = '더 궁금한 게 있어요? 하나 골라 보세요.'
  for (;;) {
    const topic = await talk.choose(line, [...topics, [false, '이제 괜찮아요', true]])
    if (!topic) return false
    if (topic === 'stop') {
      await talk.say('말해 줘서 고마워요. 그 말은 그대로 지켜 주는 게 좋아요.')
      await talk.say('연락하지 않는 것도 그 사람을 아끼는 방법이에요. 못다 한 말은 여기에 내려놓고 가요.')
      await talk.say(`${name}님 탓만은 아니에요. 오늘은 따뜻하게 쉬면서 나부터 챙겨요.`)
      return true
    }
    if (topic === 'contact') {
      await talk.say(contactTip(partner))
      await talk.say('한 번만 보내고, 답이 없으면 거기서 멈춰요. 그 사람에게도 시간이 필요하니까요.')
    }
    if (topic === 'day') {
      const { year, month, date } = goodDay(birth, partner)
      const when = new Date(Date.UTC(year, month - 1, date)).toLocaleDateString('ko', {
        month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC',
      })
      await talk.say(`${when}이 좋아 보여요. ${partner ? '두 사람의' : `${name}님의`} 기운과 가장 닮은 날이거든요.`)
      await talk.say('재미로 고른 날이에요. 마음이 편한 날이 제일 좋은 날이고요.')
    }
    if (topic === 'chance') {
      await talk.say(`두근두근… ${funChance(birth, partner)}%!`)
      await talk.say('두 사람의 사주로 만든 재미용 숫자예요. 그 사람의 마음이나 진짜 가능성은 저도 몰라요.')
    }
    topics.splice(topics.findIndex(([key]) => key === topic), 1)
    line = '또 궁금한 게 있어요?'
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
const ages = { older: '나보다 많아요', same: '동갑이에요', younger: '나보다 적어요' }

// Matching compares both people's answers, so each question asks for what the other can also know.
async function memories(talk, name) {
  const names = await talk.ask('두 사람 이름을 적어 주세요. 그 사람도 똑같이 적어야 이어져요.', {
    fields: `<label>내 이름<input name="self" maxlength="80" value="${safe(name)}"></label><label>그 사람 이름<input name="partner" maxlength="80"></label><small>베타 기간이라 가상 정보만 적어 주세요.</small>`,
    read(form) {
      const self = clean(form.elements.self.value)
      const partner = clean(form.elements.partner.value)
      return self && partner ? { value: { self, partner } } : { error: '두 사람의 이름을 모두 적어 주세요.' }
    },
  })
  const place = await talk.choose('둘이 처음 만난 곳은 어디였어요?', Object.entries(places))
  const mine = await talk.choose('그때 나는 학생이었어요, 직장인이었어요?', Object.entries(roles))
  const theirs = await talk.choose('그 사람은요?', Object.entries(roles))
  const age = await talk.choose('그 사람 나이는요?', Object.entries(ages))
  const startedAt = await talk.ask('몇 년 몇 월에 사귀기 시작했어요?', {
    fields:
      '<label>시작한 연월<input name="month" inputmode="numeric" maxlength="9" placeholder="예: 202304"></label>',
    read(form) {
      const parts = /^(\d{4})\D*(\d{1,2})\D*$/.exec(form.elements.month.value.normalize('NFKC').trim())
      const value = parts && parts[1] + '-' + parts[2].padStart(2, '0')
      return value && /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(value) && value <= new Date().toISOString().slice(0, 7)
        ? { value }
        : { error: '이번 달까지의 연월을 여섯 자리로 적어 주세요. 예: 202304' }
    },
  })
  const length = await talk.ask('얼마나 사귀었어요? 두 달 정도는 서로 달라도 괜찮아요.', {
    fields:
      '<div class="talkPair"><label>년<input name="years" inputmode="numeric" maxlength="2" placeholder="0"></label><label>개월<input name="months" inputmode="numeric" maxlength="2" placeholder="0"></label></div>',
    read(form) {
      const parts = [form.elements.years.value.trim(), form.elements.months.value.trim()]
      if (!parts.some(Boolean) || !parts.every((v) => /^\d{0,2}$/.test(v)))
        return { error: '함께한 기간을 숫자로 적어 주세요.' }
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
  let match
  const status = await talk.wait(
    '잠시만요, 확인해 볼게요.',
    load()
      .then((module) => {
        match = module
        return module.matchStatus()
      })
      .catch(() => ({ open: false })),
  )
  if (status.kept) {
    await talk.say('이미 맡긴 추억이 있어요. 왼쪽 위 손목키를 누르면 볼 수 있어요.')
    return
  }
  if (!status.open) {
    await talk.say('지금은 추억을 맡는 기간이 아니에요. 나중에 로비에서 저에게 다시 말을 걸어 주세요.')
    return
  }
  let answers
  do {
    talk.card()
    answers = await memories(talk, name)
    talk.card(memoryCard(answers))
  } while (
    !(await talk.choose('이렇게 맡아 둘까요?', [
      [true, '네, 맞아요'],
      [false, '처음부터 다시 적을래요', true],
    ]))
  )
  talk.card()
  const until = new Date(status.until).toLocaleDateString('ko', { month: 'long', day: 'numeric' })
  let line = '마지막이에요! 아래를 읽고 괜찮으면 맡겨 주세요.'
  for (;;) {
    const agreed = await talk.ask(line, {
      fields: consent(until, status.signedIn),
      submit: status.signedIn ? '비공개로 맡기기' : 'Google로 로그인하고 맡기기',
      options: [[false, '맡기지 않고 쉬러 가기']],
      read: (form) =>
        form.elements.processing.checked && form.elements.matching.checked
          ? { value: true }
          : { error: '두 항목을 확인해 주세요.' },
    })
    if (!agreed) return
    // The sign-in popup must open while this click is still active.
    const sealing = match.keepMemory(answers)
    try {
      const { duplicate, met } = await talk.wait('추억을 담고 있어요.', sealing)
      if (duplicate) await talk.say('이미 맡긴 추억이 있어요. 새로 적은 건 저장하지 않았어요.')
      else await talk.say('잘 맡아 둘게요! 그 사람에게 연락이 가지는 않아요.')
      await talk.say(
        met
          ? '어, 똑같은 추억을 맡긴 사람이 있어요! 왼쪽 위 손목키를 눌러 보세요.'
          : '똑같은 추억을 맡긴 사람이 오면, 손목키의 마음 보관함에서 알 수 있어요.',
      )
      return
    } catch (error) {
      if (error instanceof Left) {
        match.cancelMemory()
        throw error
      }
      line = error.message || '맡기지 못했어요. 잠시 후 다시 시도해 주세요.'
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
  const boxes = boxChoices(await talk.wait('잠시만요, 확인해 볼게요.', openBoxes(load)))
  if (!boxes.length) return
  await talk.say('그 사람을 향한 마음을 저한테 맡겨 둘 수 있어요. 그 사람도 맡기면 둘이 대화할 수 있게 이어 드려요. 이것도 무료예요.')
  const keep = await talk.choose('나만 맡기면 아무 일도 안 생겨요. 그 사람도 몰라요. 맡겨 볼래요?', [
    ...boxes,
    [false, '안 맡기고 쉬러 가기', true],
  ])
  if (keep === 'reunion') await keepMemory(talk, name, load)
  if (keep === 'crush') await keepCrush(talk, load, { self: isoDate(birth), peer: partner && isoDate(partner) })
}

const offer = [
  [true, '무료로 사주 보기'],
  [false, '그냥 쉬러 가기', true],
]

// The first visit: name, a short tour, the wrist key, then the free reading.
export async function welcome(root, { number, place, issue, take }) {
  const talk = conversation(root, { skip: '대화 건너뛰기' })
  async function handKey(line) {
    issue()
    await talk.choose(line, [[true, '키 받기']])
    take()
  }
  try {
    let name = visitorName()
    if (name) {
      await handKey(`${name}님, 다시 오셨네요! ${Number(number)}번 키 여기 있어요.`)
      if (await talk.choose('오늘도 무료로 사주를 봐 드릴 수 있어요. 어떻게 할까요?', offer))
        await readFortune(talk, name)
    } else {
      await talk.say(`어서 와요! 여기는 마음이 쉬어 가는 X-AUNA 싸우나예요.${place ? ` ${place}로 오셨군요.` : ''}`)
      await talk.say('저는 카운터를 지키는 양머리예요. 처음 뵙는 분 같은데…')
      name = await askName(talk, '뭐라고 불러 드릴까요?')
      if (
        await talk.choose(`반가워요, ${name}님! 싸우나 이용법을 알려 드릴까요?`, [
          [true, '네, 알려 주세요'],
          [false, '둘러보면서 익힐게요', true],
        ])
      )
        await explain(talk)
      await handKey(`자, ${Number(number)}번 사물함 키예요. 받아 주세요!`)
      if (await talk.choose('쉬기 전에 사주 봐 드릴까요? 무료예요. 로그인도 필요 없어요.', offer))
        await readFortune(talk, name)
    }
    await talk.say(`그럼 ${name}님, 편히 쉬다 가세요. 궁금한 게 있으면 로비에서 저를 찾아 주세요!`)
  } catch (error) {
    // Skipping is a choice, and a broken line must not lock anyone out of the sauna.
    if (!(error instanceof Left)) console.error(error)
  }
}

// Talking to the same attendant again from the lobby.
export async function chatAtDesk(root, panel, load = loadMatch) {
  const talk = conversation(root)
  panel.addEventListener('close', talk.leave, { once: true })
  try {
    let name = visitorName() || (await askName(talk, '그러고 보니 이름을 못 여쭤봤네요. 뭐라고 불러 드릴까요?'))
    let line = `${name}님, 무엇을 도와드릴까요?`
    let boxes
    for (;;) {
      // Keeping something, or signing in on the way, changes what is still open.
      if (!boxes || boxes.includes(undefined)) boxes = await talk.wait('잠시만요, 확인해 볼게요.', openBoxes(load))
      const pick = await talk.choose(line, [
        ['fortune', '무료로 사주 보기', false, 'sparkles'],
        ...boxChoices(boxes),
        ['guide', '이용법 듣기', false, 'compass'],
        ['name', '이름 바꾸기', false, 'pen-line'],
        ['bye', '다음에 올게요', true],
      ])
      if (pick === 'bye') return panel.close()
      if (pick === 'fortune' && (await readFortune(talk, name, load))) return panel.close()
      if (pick === 'reunion') await keepMemory(talk, name, load)
      if (pick === 'crush') await keepCrush(talk, load)
      if (['fortune', 'reunion', 'crush'].includes(pick)) boxes = undefined
      if (pick === 'guide') await explain(talk)
      if (pick === 'name') name = await askName(talk, '이제 뭐라고 불러 드릴까요?', name)
      talk.card()
      line = `${name}님, 더 도와드릴 게 있을까요?`
    }
  } catch (error) {
    if (!(error instanceof Left)) {
      console.error(error)
      panel.close()
    }
  }
}

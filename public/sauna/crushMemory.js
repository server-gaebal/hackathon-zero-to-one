import { track } from './analytics.js'
import { npc } from './npc-lines.js'
import { readDate } from './saju.js'
import { Left } from './talk.js'
import { loadMatch } from './match.js'

// The date a reading uses, in the form the server compares.
export const isoDate = ({ year, month, date }) =>
  [year, month, date].map((n) => String(n).padStart(2, '0')).join('-')
const safe = (text) => String(text).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const places = {
  school: '학교',
  work: '회사',
  cafe: '카페·알바',
  club: '동아리·모임',
  academy: '학원',
  other: '기타',
}

async function askPlace(talk, placeType, searchPlaces) {
  return talk.ask(npc('crushMemory.askPlace.1'), {
    fields: `<label>${places[placeType]} 이름<input name="place" list="crushPlaces" maxlength="60" placeholder="예: 달빛 카페 시청점"></label><datalist id="crushPlaces"></datalist><small>목록에 나오면 골라 주세요. 지점이 있으면 지점까지 적어요. 베타 기간이라 가상 정보만 적어 주세요.</small>`,
    prepare(form) {
      const { place } = form.elements
      const list = form.querySelector('datalist')
      // Suggestions only help two people write the same name. Any name is accepted.
      place.oninput = async () => {
        const text = place.value.trim()
        const found = await searchPlaces(placeType, text).catch(() => [])
        if (text !== place.value.trim()) return
        list.replaceChildren(...found.map(({ value, detail }) => new Option(detail ?? '', value)))
      }
    },
    read(form) {
      // Characters nobody can see are left out, as the server does.
      const seen = form.elements.place.value.normalize('NFKC').replace(/\p{Default_Ignorable_Code_Point}/gu, '')
      const value = seen.replace(/\s+/g, ' ').replace(/\p{Cc}/gu, '').trim()
      if (value.length > 60) return { error: npc('crushMemory.askPlace.2') }
      return value ? { value } : { error: npc('crushMemory.askPlace.3') }
    },
  })
}

// The same rule as ages_fit() on the server, with today in Korea.
function ageProblem({ self, peer }) {
  if (!self || !peer) return
  const [year, ...rest] = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10).split('-')
  const bornBefore = (age) => [year - age, ...rest].join('-')
  const younger = self > peer ? self : peer
  if (younger > bornBefore(14)) return npc('crushMemory.ageProblem.1')
  if (younger > bornBefore(19) && Math.abs(self.slice(0, 4) - peer.slice(0, 4)) > 2)
    return npc('crushMemory.ageProblem.2')
}

const birthText = (date) => date.replaceAll('-', '.')
const birthField = (name, label, value) =>
  `<label>${label} · 양력<input name="${name}" inputmode="numeric" maxlength="12" placeholder="예: 19980314" value="${value ? birthText(value) : ''}"></label>`

const askBirths = (talk, known) =>
  talk.ask(ageProblem(known) ?? npc('crushMemory.askBirths.1'), {
    fields: `${birthField('self', '내 생년월일', known.self)}${birthField('peer', '그 사람 생년월일', known.peer)}<small>베타 기간이라 가상 정보만 적어 주세요.</small>`,
    options: [[null, npc('crushMemory.askBirths.2')]],
    read(form) {
      const [self, peer] = ['self', 'peer'].map((name) => readDate(form.elements[name].value))
      if (!self || !peer) return { error: `${self ? '그 사람' : '내'} 생년월일을 여덟 자리로 적어 주세요. 예: 19980314` }
      const value = { self: isoDate(self), peer: isoDate(peer) }
      const error = ageProblem(value)
      return error ? { error } : { value }
    },
  })

const rowList = (rows) =>
  `<dl class="memoryRows">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${safe(v)}</dd></div>`).join('')}</dl>`
const summary = ({ placeType, place, selfBirth, peerBirth }, until) =>
  rowList([
    ['만나는 곳', `${places[placeType]} · ${place}`],
    ['내 생일', birthText(selfBirth)],
    ['그 사람 생일', birthText(peerBirth)],
    ['맡기는 기간', `시즌이 끝나는 ${until}까지`],
  ])

const consent = (until, signedIn) => `<div class="talkTerms">
    <p>적은 곳과 생년월일을 서버로 보내 알아볼 수 없는 비교값으로 바꿔요. 적은 내용 그대로는 저장하지 않아요. 비교값, 맡긴 시각과 기간, 동의 기록은 시즌이 끝나는 ${until}까지 보관해요. 사주 풀이 결과는 비교에 쓰지 않아요.</p>
    <p>이어져도 떠올린 그 사람인지는 확실하지 않아요. 둘 다 좋다고 해야 대화가 열려요. 이름, 학교, 연락처는 대화에 적지 마세요.</p>
    ${signedIn ? '' : '<p>처음 로그인하면 x-mas에 가입돼요. Google 계정 식별자, 이메일과 기본 프로필은 탈퇴할 때까지 보관해요.</p>'}
    <a href="/privacy.html" target="_blank" rel="noopener noreferrer">개인정보 처리방침</a> · <a href="/terms.html" target="_blank" rel="noopener noreferrer">이용약관</a>
  </div>
  <label class="talkCheck"><input type="checkbox" name="processing"><span>[필수] 만나는 곳과 두 사람의 생년월일을 비교값으로 바꿔 시즌이 끝날 때까지 저장하고, 썸을 맡긴 기존·신규 등록자와 비교하는 데 동의해요.</span></label>
  <label class="talkCheck"><input type="checkbox" name="matching"><span>[필수] 만 14세 이상이고, 낯선 사람과 대화가 열릴 수 있다는 걸 알아요.</span></label>`

// known: birth dates typed for a reading in this same conversation, as YYYY-MM-DD or nothing.
export async function keepCrush(talk, load = loadMatch, known = {}) {
  track('crush_start')
  let match
  const status = await talk.wait(
    npc('crushMemory.keepCrush.1'),
    load()
      .then((module) => {
        match = module
        return module.crushStatus()
      })
      .catch(() => ({ open: false })),
  )
  if (status.kept) {
    await talk.say(npc('crushMemory.keepCrush.2'))
    return
  }
  if (!status.open) {
    await talk.say(npc('crushMemory.keepCrush.3'))
    return
  }
  await talk.say(npc('crushMemory.keepCrush.4'))
  // Registering again replaces the ended one, and with it the only way to block that person.
  if (status.ended) {
    await talk.say(npc('crushMemory.keepCrush.5'))
  }
  const until = new Date(status.until).toLocaleDateString('ko', { month: 'long', day: 'numeric' })
  let draft
  let births = known
  do {
    talk.card()
    // The summary shows the dates from the reading, and changing it asks for them again.
    if (draft || !births.self || !births.peer || ageProblem(births)) births = await askBirths(talk, births)
    if (!births) {
      await talk.say(npc('crushMemory.keepCrush.6'))
      return
    }
    const placeType = await talk.choose(npc('crushMemory.keepCrush.7'), Object.entries(places))
    const place = await askPlace(talk, placeType, match.searchPlaces)
    draft = { kind: 'crush', placeType, place, selfBirth: births.self, peerBirth: births.peer }
    talk.card(summary(draft, until))
  } while (
    !(await talk.choose(npc('crushMemory.keepCrush.8'), [
      [true, npc('crushMemory.keepCrush.9')],
      [false, '적은 내용 수정하기', true],
    ]))
  )
  talk.card()
  let line = npc('crushMemory.keepCrush.10')
  for (;;) {
    const agreed = await talk.ask(line, {
      fields: consent(until, status.signedIn),
      submit: status.signedIn ? '비공개로 맡기기' : 'Google로 로그인하고 맡기기',
      options: [[false, '맡기지 않고 쉬러 가기']],
      read: (form) =>
        form.elements.processing.checked && form.elements.matching.checked
          ? { value: true }
          : { error: npc('crushMemory.keepCrush.11') },
    })
    if (!agreed) return
    // The sign-in popup must open while this click is still active.
    const keeping = match.keepCrush(draft, status.owner)
    try {
      const { duplicate, met } = await talk.wait(npc('crushMemory.keepCrush.12'), keeping)
      if (!duplicate) track('crush_saved')
      if (duplicate) await talk.say(npc('crushMemory.keepCrush.13'))
      else await talk.say(npc('crushMemory.keepCrush.14'))
      await talk.say(
        met
          ? npc('crushMemory.keepCrush.15')
          : npc('crushMemory.keepCrush.16'),
      )
      return
    } catch (error) {
      if (error instanceof Left) {
        match.cancelMemory()
        throw error
      }
      line = error.message || npc('crushMemory.keepCrush.17')
    }
  }
}

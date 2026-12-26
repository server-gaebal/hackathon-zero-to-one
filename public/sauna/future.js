import { track } from './analytics.js'
import { npc } from './npc-lines.js'
import { loadMatch } from './match.js'
import { showInsight } from './insight.js'
import { isoDate } from './crushMemory.js'
import { Left } from './talk.js'

export const localTest = () =>
  location.hostname === '127.0.0.1' && !!document.querySelector('meta[name="xauna-local-test"]')
const hobbies = ['영화', '음악', '운동', '여행', '맛집', '게임', '독서', '산책']
const dimensions = [
  ['가까워지는 속도', '적극적으로', '천천히'],
  ['연락', '자주 연락', '각자의 시간'],
  ['애정 표현', '말로 표현', '행동으로 표현'],
  ['갈등이 생기면', '먼저 공감', '함께 해결'],
  ['사람들과 있을 때', '외향적', '내향적'],
  ['데이트', '계획적으로', '즉흥적으로'],
]
const safe = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const select = (name, values, index) =>
  '<select name="' +
  name +
  '">' +
  values
    .map(
      (v, i) => '<option value="' + i + '" ' + (i === index ? 'selected' : '') + '>' + v + '</option>',
    )
    .join('') +
  '</select>'
const check = (name, text, on) =>
  '<label class="talkCheck"><input type="checkbox" name="' +
  name +
  '" ' +
  (on ? 'checked' : '') +
  '>' +
  text +
  '</label>'
const ageLabel = (n) => (n === 999 ? '제한 없음' : n + '살까지')
export function gapSummary(p) {
  return [
    p.younger && '연하 ' + ageLabel(p.younger),
    p.same && '동갑',
    p.older && '연상 ' + ageLabel(p.older),
  ]
    .filter(Boolean)
    .join(' · ')
}
function gapField(key, text, n) {
  return (
    '<div class="gapRow">' +
    check(key, text, n) +
    select(
      key + 'Limit',
      [...Array.from({ length: 20 }, (_, i) => ageLabel(i + 1)), '제한 없음'],
      n === 999 ? 20 : (n || 3) - 1,
    ) +
    '</div>'
  )
}
async function edit(talk, name, chart, old) {
  const birth = isoDate(chart.birth)
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)
  if (Number(today.replaceAll('-', '')) - Number(birth.replaceAll('-', '')) < 190000) {
    await talk.say(npc('future.edit.1'))
    return
  }
  if (!old) track('future_start')
  const p = old
    ? { ...old }
    : { name, word: '', gender: chart.gender, younger: 2, older: 5, same: true, hobbies: [] }
  p.name = name
  p.title = chart.me.title
  p.counts = chart.counts
  p.stem = chart.me.stem
  for (;;) {
    for (const key of ['traits', 'ideal']) {
      const self = key === 'traits'
      p[key] = await talk.ask(self ? npc('future.edit.2') : npc('future.edit.3'), {
        fields:
          dimensions
            .map(
              ([title, ...values], i) =>
                '<label>' +
                title +
                select('q' + i, [npc('future.edit.4'), ...values], (p[key]?.[i] ?? -1) + 1) +
                '</label>',
            )
            .join('') +
          (self
            ? '<label>나를 한 단어로 표현한다면? · 선택<input name="word" maxlength="10" placeholder="다정함" value="' +
              safe(p.word) +
              '"></label>'
            : ''),
        submit: '다음',
        options: [[null, '등록 그만두기']],
        read(form) {
          const value = dimensions.map((_, i) => Number(form.elements['q' + i].value) - 1)
          if (value.includes(-1)) return { error: npc('future.edit.5') }
          if (self) p.word = form.elements.word.value.trim().replace(/^#+/, '')
          return { value }
        },
      })
      if (!p[key]) return
      if (!old) track(self ? 'future_traits' : 'future_ideal')
    }
    const ok = await talk.ask(npc('future.edit.6'), {
      fields:
        '<small>공통 관심사 · 여러 개 선택 가능</small><div class="futureHobbies">' +
        hobbies.map((v, i) => check('h' + i, v, p.hobbies.includes(i))).join('') +
        '</div>' +
        (p.gender
          ? ''
          : '<label>나의 성별 · 이성을 소개해 드려요' +
            select('gender', [npc('future.edit.7'), '여성', '남성'], 0) +
            '</label>') +
        '<small>출생연도 기준 · 하나 이상 선택해 주세요.</small>' +
        gapField('younger', '연하', p.younger) +
        check('same', '동갑', p.same) +
        gapField('older', '연상', p.older),
      submit: '등록 전에 확인하기',
      options: [[false, '등록 그만두기']],
      prepare(form) {
        for (const k of ['younger', 'older']) {
          const box = form.elements[k],
            limit = form.elements[k + 'Limit']
          limit.setAttribute('aria-label', k === 'younger' ? '연하 최대 차이' : '연상 최대 차이')
          box.onchange = () => {
            limit.disabled = !box.checked
          }
          box.onchange()
        }
      },
      read(form) {
        const f = form.elements
        if (f.gender) {
          if (f.gender.value === '0') return { error: npc('future.edit.8') }
          p.gender = f.gender.value === '1' ? '여성' : '남성'
        }
        p.hobbies = hobbies.map((_, i) => i).filter((i) => f['h' + i].checked)
        for (const k of ['younger', 'older'])
          p[k] = f[k].checked
            ? f[k + 'Limit'].value === '20'
              ? 999
              : Number(f[k + 'Limit'].value) + 1
            : 0
        p.same = f.same.checked
        if (!gapSummary(p)) return { error: npc('future.edit.9') }
        return { value: true }
      },
    })
    if (!ok) return
    if (!old) track('future_preferences')
    const choice = await talk.ask(npc('future.edit.10'), {
      fields:
        '<div class="futureCard">공개 · ' +
        safe(p.name) +
        (p.word ? ' #' + safe(p.word) : '') +
        '<br>' +
        safe(p.title) +
        ' · ' +
        p.hobbies.map((i) => hobbies[i]).join(', ') +
        '</div>' +
        '<small>추천 조건 · ' +
        (p.gender === '여성' ? '남성' : '여성') +
        ' / ' +
        gapSummary(p) +
        '<br>만 19세 이상 확인을 위해 생일을 전송해요. 출생연도·성별·일간·오행·답변은 삭제할 때까지 추천에만 써요. 서로 원하면 대화가 열려요.</small>' +
        check('agree', npc('future.edit.11'), false),
      submit: localTest() ? '테스트 계정으로 등록' : '로그인하고 등록',
      options: [
        ['edit', '답변 수정'],
        [null, '그만두기'],
      ],
      read: (form) =>
        form.elements.agree.checked ? { value: 'save' } : { error: npc('future.edit.12') },
    })
    if (choice === 'edit') continue
    if (choice) return { profile: p, birth, consent: true }
    return
  }
}

async function account() {
  if (localTest()) {
    return {
      owner: 'local',
      request: async (cmd, payload) => {
        const res = await fetch('/__future', {
          method: 'POST',
          body: JSON.stringify({ cmd, payload }),
        })
        if (!res.ok) throw Error('request')
        return res.json()
      },
    }
  }
  const api = await loadMatch()
  let owner = await api.currentGoogleUser()
  return {
    get owner() { return owner },
    async request(cmd, payload) {
      if (!owner) owner = await api.requireGoogle()
      return api.futureRequest(owner, cmd, payload)
    },
  }
}

async function person(talk, state, peer, request, owner) {
  track('suggestion_view')
  const common = peer.hobbies.filter((i) => state.profile.hobbies.includes(i)).map((i) => hobbies[i])
  const element = '목화토금수'[peer.element]
  const relation = {
    합: npc('future.person.1'),
    상생: npc('future.person.2'),
    '같은 오행': npc('future.person.3'),
    상극: npc('future.person.4'),
  }[peer.relation]
  const blurb =
    peer.title +
    ' · ' +
    peer.hobbies.map((i) => hobbies[i]).join(', ') +
    '\n' +
    relation +
    ' ' +
    (element ? '내게 적은 ' + element + npc('future.person.5') : '') +
    (common.length ? '공통 관심사 · ' + common.join(', ') : npc('future.person.6'))
  const options = [
    ['insight', '추천 이유 더 보기'],
    ...(peer.lines
      ? [['chat', '서로 수락 · 대화 열기']]
      : peer.liked
        ? []
        : [['like', npc('future.person.7')]]),
    ['pass', '지나가기'],
    ['block', '차단'],
    ['report', '신고하고 차단'],
    [null, '목록으로', true],
  ]
  const token = peer.token
  let cmd
  do {
    talk.card('<div class="futureCard">' + safe(blurb) + '</div>')
    cmd = await talk.choose(peer.name + (peer.word ? ' #' + peer.word : ''), options)
    talk.card()
    if (cmd === 'insight') {
      const result = await showInsight(talk, { topic: 'match', candidate: token }, owner)
      if (result === 'denied') return request('load')
      if (result === 'fallback') await talk.say(npc('future.person.8') + blurb)
    }
  } while (cmd === 'insight')
  if (cmd !== 'chat') return cmd ? request(cmd, { token }) : state
  track('suggestion_chat')
  while (peer?.lines) {
    const body = await talk.ask(peer.name + '님과의 대화 · ' + peer.lines.length + '/100', {
      fields:
        '<div class="futureCard">' +
        (peer.lines
          .slice(-10)
          .map((l) => safe((l.mine ? '나' : peer.name) + ' · ' + l.body))
          .join('<br>') || npc('future.person.9')) +
        '</div><label>메시지<input name="line" maxlength="300"></label><small>대화는 서버에 저장돼요. 연락처 등 개인정보를 적지 마세요.</small>',
      submit: '보내기',
      options: [
        ['', '새로고침'],
        [null, '목록으로'],
      ],
      read: (form) =>
        peer.lines.length >= 100
          ? { error: npc('future.person.10') }
          : form.elements.line.value.trim()
            ? { value: form.elements.line.value.trim() }
            : { error: npc('future.person.11') },
    })
    if (body === null) break
    state = await request(body ? 'send' : 'load', { token, body })
    peer = state.people?.find((v) => v.token === token)
  }
  return state
}

export async function future(talk, name, getChart, beforeRegistration) {
  try {
    const api = await account()
    const request = (cmd, payload = {}) =>
      talk.wait(npc('future.future.1'), api.request(cmd, payload))
    let state = api.owner ? await request('load') : null
    if (
      !api.owner &&
      (await talk.choose(npc('future.future.2'), [
        ['new', '처음 등록하기'],
        ['load', '로그인하고 내 소개 확인하기'],
      ])) === 'load'
    )
      state = await request('load')
    if (!state) {
      const chart = await getChart()
      if (beforeRegistration && !(await beforeRegistration(chart))) return
      const data = await edit(talk, name, chart)
      if (!data) return
      await request('save', data)
      track('future_registered')
      return await talk.say(npc('future.future.3'))
    }
    while (state) {
      const people = state.people || []
      const cmd = await talk.choose(
        gapSummary(state.profile) +
          '\n' +
          (state.paused
            ? npc('future.future.4')
            : people.length
              ? npc('future.future.5')
              : npc('future.future.6')),
        [
          ...people.map((v) => [
            v,
            v.name + (v.lines ? ' · 대화 가능' : v.liked ? ' · 답변 대기' : ' · ' + v.title),
          ]),
          ['load', '새로고침'],
          ['edit', '내 답변 수정'],
          state.paused ? ['resume', '소개 재개'] : ['pause', '소개 잠시 멈추기'],
          ['delete', '등록 삭제'],
          [null, '대청으로', true],
        ],
      )
      if (!cmd) return
      if (typeof cmd === 'object') state = await person(talk, state, cmd, request, api.owner)
      else if (cmd === 'edit') {
        const data = await edit(talk, name, await getChart(), state.profile)
        if (data) state = await request('save', data)
      } else if (
        cmd !== 'delete' ||
        (await talk.choose(npc('future.future.7'), [
          [true, '삭제하기'],
          [false, '취소', true],
        ]))
      )
        state = await request(cmd)
    }
  } catch (error) {
    if (error instanceof Left) throw error
    talk.card()
    await talk.say(
      error.message === 'year'
        ? npc('future.future.8')
        : npc('future.future.9'),
    )
  }
}

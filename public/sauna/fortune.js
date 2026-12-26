import { track } from './analytics.js'
import { npc } from './npc-lines.js'
import { birthClock, regions } from './birth-clock.js'
import { readDate, reading, pillars } from './saju.js'
import { picture } from './saju-art.js'
import { future, localTest } from './future.js'
import { showInsight } from './insight.js'
import { conversation, Left } from './talk.js'
import { isoDate } from './crushMemory.js'
import { readingNotes, notesCard } from './saju-notes.js'

const topics = {
  basic: ['종합 사주', '나의 기본 기질', '마음을 돌보는 방법', '사람과 가까워지는 방식'],
  love: ['연애운', '나의 연애 스타일', '오늘의 연애운'],
  reunion: ['재회운', '우리 관계 돌아보기', '반복됐던 갈등', '다시 만난다면'],
  crush: ['짝사랑운', '내 마음 살펴보기', '첫 대화의 계기', '내 마음을 전할 때'],
  pair: ['두 사람 궁합', '우리의 궁합'],
  money: ['금전운', '소비 습관 돌아보기'],
  work: ['직업운', '몰입할 수 있는 환경'],
  school: ['학업운', '나의 공부 리듬'],
}
const key = 'xauna.readings.v1'
function records() {
  try {
    const items = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(items)
      ? items.filter((r) => r && Object.hasOwn(topics, r.id) && typeof r.code === 'string')
      : []
  } catch {
    return []
  }
}
export function rate(id, history) {
  if (id === 'love') return '항상 무료'
  if (['money', 'work', 'school'].includes(id)) return '유료'
  if (history.some((r) => r.id === id)) return '추가 유료'
  return id === 'pair' ? '첫 상대 무료' : '무료 1회 남음'
}

let current
let chartOwner, releaseOwner
function bindOwner(chart, api, owner) {
  if (current !== chart) return false
  if (chartOwner) {
    if (chartOwner === owner) return true
    resetVisitChart()
    return false
  }
  chartOwner = owner
  releaseOwner = api.onAccountChange(next => {
    if (current === chart && next !== owner) resetVisitChart()
  })
  return true
}
export function resetVisitChart() {
  releaseOwner?.()
  releaseOwner = chartOwner = undefined
  current = undefined
}
async function chart(talk, reset = false, matching = false) {
  if (current && !reset) return current
  track('chart_start')
  const { birth, time, gender, region } = await talk.ask(
    matching
      ? npc('fortune.chart.1')
      : npc('fortune.chart.2'),
    {
      fields: `<label>생년월일<input name="date" inputmode="numeric" maxlength="12" placeholder="예: 19980314"></label>
      <label>태어난 시간 · 모르면 비워 두세요<input name="time" type="time"></label>
      <div class="birthRegion" hidden>
        <label>태어난 지역 · 선택<select name="region" disabled>
          <option value="">모름 · 기본 보정</option>
          ${regions.map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}
        </select></label>
        <small>선택하면 기준 도시의 경도와 당시 한국 표준시·서머타임을 반영해요. 비워 두면 30분을 빼요.</small>
      </div>
      <fieldset class="birthGender">
        <legend>나의 성별 · 선택</legend>
        <div>
          <label><input type="radio" name="gender" value="여성"><span>여성</span></label>
          <label><input type="radio" name="gender" value="남성"><span>남성</span></label>
          <label><input type="radio" name="gender" value="" checked><span>나중에</span></label>
        </div>
      </fieldset>
      <small>성별은 인연을 찾을 때만 써요. 오행은 기기에서 계산하고 기본 풀이와 무료 횟수는 이 브라우저에 저장해요.</small>`,
      prepare(form) {
        if (current) {
          form.elements.date.value = isoDate(current.birth)
          form.elements.time.value = current.time
          form.elements.gender.value = current.gender
          form.elements.region.value = current.region
        }
        const syncRegion = () => {
          const hidden = !form.elements.time.value
          form.querySelector('.birthRegion').hidden = hidden
          form.elements.region.disabled = hidden
          if (hidden) form.elements.region.value = ''
        }
        form.elements.time.oninput = form.elements.time.onchange = syncRegion
        form.elements.region.onchange = () => {
          form.querySelector('.talkOption').scrollIntoView?.({ block: 'nearest' })
        }
        syncRegion()
      },
      submit: '내 오행 보기',
      read(form) {
        const birth = readDate(form.elements.date.value)
        if (!birth) return { error: npc('fortune.chart.3') }
        const time = form.elements.time.value
        const region = time && form.elements.region.value
        return { value: { birth, time, region, gender: form.elements.gender.value } }
      },
    },
  )
  const result = reading(birth, time, undefined, 'unsure', region)
  resetVisitChart()
  current = { ...result, birth, time, gender, region }
  // Older results lack the source chart. Refresh only an exact match after re-entry.
  const history = records()
  if (history.some((r) => r.code.startsWith('basic-0-'))) {
    const code = await readingCode(current, 'basic', 0)
    const saved = history.find((r) => r.code === code)
    const notes = readingNotes(current.detail)
    if (saved && (JSON.stringify(saved.notes) !== JSON.stringify(notes) || saved.text !== current.explanation.text)) {
      saved.notes = notes
      saved.text = current.explanation.text
      try {
        localStorage.setItem(key, JSON.stringify(history))
      } catch {
        // Keep the original history intact when storage is unavailable.
      }
    }
  }
  return current
}

function interpretation(c, id, i, partner) {
  const r = (feeling) => reading(c.birth, c.time, partner, feeling, c.region)
  const rhythm = [
    '새로운 시도를 반기는',
    '따뜻한 반응에서 힘을 얻는',
    '일상의 안정감을 아끼는',
    '분명한 기준을 좋아하는',
    '조용히 관찰하는',
  ][Math.floor(c.me.stem / 2)]
  const today = [
    npc('fortune.interpretation.1'),
    npc('fortune.interpretation.2'),
    npc('fortune.interpretation.3'),
    npc('fortune.interpretation.4'),
    npc('fortune.interpretation.5'),
  ]
  const day = Math.floor((Date.now() + 32400000) / 86400000)
  const guide = {
    basic: [c.explanation.text, c.comfort + ' ' + c.keepsake, c.heart + ' ' + r('contact').comfort],
    love: [
      c.heart + ' ' + r('wonder').comfort,
      r('contact').comfort + ' ' + today[(day + c.me.stem) % 5],
    ],
    reunion: [
      r('miss').comfort,
      npc('fortune.interpretation.6') + r('settle').comfort,
      npc('fortune.interpretation.7') + r('contact').comfort,
    ],
    crush: [
      r('wonder').comfort,
      npc('fortune.interpretation.8') + r('contact').comfort,
      npc('fortune.interpretation.9') + c.keepsake,
    ],
    pair: [partner ? r('unsure').pair : ''],
    money: [npc('fortune.interpretation.10')],
    work: [npc('fortune.interpretation.11')],
    school: [npc('fortune.interpretation.12')],
  }
  return (
    (['money', 'work', 'school'].includes(id) ? rhythm + npc('fortune.interpretation.13') : '') +
    guide[id][i]
  )
}
async function display(talk, item, save = false, choices) {
  let saved = true
  const line = item.title + '\n' + item.subject + '\n' + item.text
  const onReveal = () => {
    track(save ? 'reading_view' : 'reading_replay')
    if (!save) return
    try {
      const history = records()
      if (!history.some((r) => r.code === item.code))
        localStorage.setItem(key, JSON.stringify([...history, item]))
    } catch {
      saved = false
    }
  }
  const notes = Array.isArray(item.notes) && item.notes.every(n => typeof n === 'string')
  if (notes) talk.card((choices ? matchSteps(2) : '') + notesCard(item.notes))
  const choice = await (choices ? talk.choose(line, choices, onReveal) : talk.say(line, onReveal))
  if (notes) talk.card()
  if (!saved) await talk.say(npc('fortune.display.1'))
  return choice
}
async function readingCode(c, id, index, partner) {
  const parts = [isoDate(c.birth), c.time, partner ? isoDate(partner) : '']
  // Reuse previous purchases when the correction leaves all pillars unchanged.
  if (c.region) {
    const base = pillars(c.birth, c.time)
    if (c.pillars.some((p, i) => p.text !== base[i].text))
      parts.push(c.pillars.map((p) => p.text).join(''))
  }
  const raw = parts.join('|')
  return (
    id +
    '-' +
    index +
    '-' +
    Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))),
    ).join('.')
  )
}
async function openReading(talk, id, index, partner) {
  const c = await chart(talk)
  const code = await readingCode(c, id, index, partner)
  const history = records()
  const old = history.find((r) => r.code === code)
  if (old) {
    await display(talk, old)
    return true
  }
  const title = topics[id][0] + ' · ' + topics[id][index + 1]
  if (rate(id, history).includes('유료')) {
    if (!localTest()) {
      await talk.say(
        npc('fortune.openReading.1'),
      )
      return false
    }
    const pay = await talk.choose(title + npc('fortune.openReading.2'), [
      ['paid', '모의 결제하고 보기'],
      ['fail', '결제 실패 테스트'],
      [null, '취소', true],
    ])
    if (pay === 'fail') await talk.say(npc('fortune.openReading.3'))
    if (pay !== 'paid') return false
  }
  const subject = c.me.title + (partner ? ' × ' + reading(partner).me.title : '')
  await display(
    talk,
    {
      code, id, title, subject, text: interpretation(c, id, index, partner),
      notes: id === 'basic' && index === 0 ? readingNotes(c.detail) : undefined,
    },
    id !== 'love',
  )
  return true
}
const loveOption = ['insight', npc('fortune.loveOption.1')]
const hall = [false, npc('fortune.hall.1')]
const findMatch = [true, npc('fortune.findMatch.1'), true]
const afterReading = [hall, loveOption, findMatch]

async function loveReadings(talk, c) {
  const request = c
    ? { facts: { kind: 'reading', stem: c.me.stem, season: c.me.season, counts: c.counts } }
    : { replay: true }
  let question = !c
    ? npc('fortune.loveReadings.1')
    : npc('fortune.loveReadings.2')
  for (;;) {
    const topic = await talk.choose(question, [
      ['style', '나의 연애 스타일'],
      ['affection', '좋아하는 마음을 표현하는 방식'],
      ['comfort', '내가 편안함을 느끼는 연애'],
      ['tempo', '나에게 맞는 연애 속도'],
      ['pattern', '반복하기 쉬운 연애 패턴'],
      [null, npc('fortune.loveReadings.3'), true],
    ])
    if (!topic) return
    const result = c && current !== c ? 'denied' : await showInsight(
      talk, { topic, ...request }, undefined, c && ((api, owner) => bindOwner(c, api, owner)),
    )
    if (c && (current !== c || result === 'denied')) {
      resetVisitChart()
      await talk.say(npc('fortune.loveReadings.4'))
      return
    }
    if (result !== 'shown') {
      if (!c) return
      await talk.say(npc('fortune.loveReadings.5') + interpretation(c, 'love', 0))
      return
    }
    question = npc('fortune.loveReadings.6')
  }
}

async function nextStep(talk, c, choice) {
  if (choice !== 'insight') return choice
  await loveReadings(talk, c)
  return talk.choose(npc('fortune.nextStep.1'), [hall, findMatch])
}

function matchHint(c) {
  // Highlight one low element. Matching checks all five proportions.
  const index = c.counts.indexOf(Math.min(...c.counts))
  const element = ['나무(木)', '불(火)', '흙(土)', '금(金)', '물(水)'][index]
  return '부족한 ' + element + npc('fortune.matchHint.1')
}

function matchSteps(stage) {
  return (
    '<div class="matchSteps" aria-label="인연 찾기 순서">' +
    ['오행 확인', '사주 풀이', '인연 등록']
      .map(
        (label, i) =>
          '<span class="' +
          (i < stage ? 'done' : i === stage ? 'now' : '') +
          '">' +
          (i < stage ? '✓ ' : i + 1 + ' ') +
          label +
          '</span>',
      )
      .join('<b aria-hidden="true">›</b>') +
    '</div>'
  )
}

function elementCard(c) {
  return (
    '<figure class="omenCard elementCard">' +
    picture(c.me) +
    '<figcaption><strong>' +
    c.me.title +
    '</strong><small>일간 ' +
    c.explanation.dayName +
    ' · ' +
    c.explanation.seasonName +
    '</small><small>' +
    c.counts.map((n, i) => '목화토금수'[i] + ' ' + n).join('　') +
    '</small>' +
    (c.region ? '<small>' + birthClock(c.birth, c.time, c.region).label + '</small>' : '') +
    '</figcaption></figure>'
  )
}

async function preview(talk, c) {
  track('reading_summary')
  talk.card(elementCard(c) + matchSteps(1))
  const match = await talk.choose(
    '무료 사주 요약 · ' + c.me.title + '\n' + c.explanation.text,
    afterReading,
  )
  talk.card()
  return match
}

export async function elements(talk, name, reset = false) {
  const c = await chart(talk, reset)
  talk.card(elementCard(c) + matchSteps(1))
  const code = await readingCode(c, 'basic', 0)
  const basic = records().find((r) => r.code === code)
  const free = rate('basic', records()).includes('무료')
  const label = basic
    ? '지난 종합 사주 다시 보기 · 무료'
    : free
      ? '상세 사주 지금 보기 · 첫 1회 무료'
      : '무료 사주 요약 보기'
  track('elements_view')
  const read = await talk.choose(
    name +
      '님, 전체 오행에서는 ' +
      c.explanation.distribution +
      ' ' +
      matchHint(c) +
      (free ? npc('fortune.elements.1') : ''),
    [
      [true, label],
      [false, '오행만 보고 대청 입장', true],
    ],
  )
  talk.card()
  if (!read) return track('elements_only')
  talk.card(matchSteps(2))
  let match
  if (basic) match = await display(talk, basic, false, afterReading)
  else if (free) {
    const item = {
      code,
      id: 'basic',
      title: topics.basic[0] + ' · ' + topics.basic[1],
      subject: c.me.title,
      text: interpretation(c, 'basic', 0),
      notes: readingNotes(c.detail),
    }
    match = await display(talk, item, true, afterReading)
  } else match = await preview(talk, c)
  talk.card()
  if (await nextStep(talk, c, match)) await future(talk, name, () => chart(talk))
}

async function library(talk, name) {
  for (;;) {
    const history = records()
    const id = await talk.choose(npc('fortune.library.1'), [
      ['elements', '오행 · 사주 유형  /  항상 무료'],
      loveOption,
      ...Object.entries(topics).map(([id, [title]]) => [id, title + '  /  ' + rate(id, history)]),
      ['past', '지난 풀이 보관함 · 다시 보기 무료'],
      ...(current ? [['reset', '생일 다시 입력']] : []),
      [null, '대청으로', true],
    ])
    if (!id) return
    if (id === 'insight') {
      await loveReadings(talk, await chart(talk))
      continue
    }
    if (id === 'elements' || id === 'reset') return elements(talk, name, id === 'reset')
    const previous = history.filter((v) => id === 'past' || v.id === id)
    const options = previous.map((v, i) => [
      v,
      i + 1 + '. ' + v.title + ' · ' + v.subject + ' / 다시 보기 무료',
    ])
    if (id === 'past') {
      options.unshift(['replay', '계정에 저장한 연애 풀이'])
    } else {
      for (const [i, title] of topics[id].slice(1).entries()) {
        const code = current && id !== 'pair' ? await readingCode(current, id, i) : null
        if (
          id !== 'pair' &&
          previous.some((r) => (code ? r.code === code : r.title === topics[id][0] + ' · ' + title))
        )
          continue
        options.push([i, (id === 'pair' ? '상대 생일 입력' : title) + ' · ' + rate(id, history)])
      }
    }
    const pick = await talk.choose(
      id === 'past'
        ? npc('fortune.library.2')
        : topics[id][0] +
            ' · ' +
            (id === 'pair'
              ? npc('fortune.library.3')
              : id === 'love'
                ? npc('fortune.library.4')
                : npc('fortune.library.5')),
      [...options, [null, '목록으로', true]],
    )
    if (pick === null) continue
    if (pick === 'replay') {
      await loveReadings(talk)
      continue
    }
    if (typeof pick === 'object') {
      await display(talk, pick)
      continue
    }
    await chart(talk)
    const partner =
      id === 'pair'
        ? await talk.ask(npc('fortune.library.6'), {
            fields:
              '<label>상대 생년월일<input name="date" inputmode="numeric" placeholder="19980314"></label>',
            read(form) {
              const value = readDate(form.elements.date.value)
              return value ? { value } : { error: npc('fortune.library.7') }
            },
          })
        : undefined
    await openReading(talk, id, pick, partner)
  }
}
export async function wristService(panel, show, name, match) {
  show(match ? '미래의 X' : '나의 사주', '<div id="deskTalk"></div>')
  const talk = conversation(panel.querySelector('#deskTalk'))
  panel.addEventListener('close', talk.leave, { once: true })
  try {
    if (match)
      await future(
        talk,
        name,
        () => chart(talk, false, true),
        async (c) => nextStep(talk, c, await preview(talk, c)),
      )
    else await library(talk, name)
    panel.close()
  } catch (e) {
    if (!(e instanceof Left)) {
      console.error(e)
      panel.close()
    }
  }
}

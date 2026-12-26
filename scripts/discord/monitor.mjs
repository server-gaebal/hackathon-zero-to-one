import { message } from './send.mjs'

const rooms = [
  '재회',
  '짝사랑',
  '연락',
  '마음 정리',
  '행운',
  '금전운',
  '숙면',
  '자존감',
  '휴게실',
  '엽서',
  '옥상 족욕탕',
  '편백',
  '아이스',
  '대청',
]
const labels = { reunion: '재회', crush: '썸', future: '미래의 X' }
const integer = (n) => Number.isSafeInteger(n) && n >= 0
const sum = (nums) => nums.reduce((a, b) => a + b, 0)
const kst = (ms) => new Date(ms + 9 * 3600000).toISOString()
const min = 60000

// Rebuild a numeric-only report. Never forward server errors or unknown properties.
export function clean(raw) {
  let population = null,
    stats = null
  const p = raw?.population
  const valid = (arr) => Array.isArray(arr) && arr.length === rooms.length && arr.every(integer)
  if (
    p &&
    valid(p.together) &&
    valid(p.alone) &&
    integer(p.total) &&
    sum([...p.together, ...p.alone]) === p.total
  ) {
    population = {
      total: p.total,
      alone: sum(p.alone),
      counts: p.together.map((n, i) => n + p.alone[i]),
    }
  }
  if (
    Object.keys(labels).every((k) => {
      const v = raw?.stats?.[k]
      return v && [v.matched, v.pairs, v.registered].every(integer) && v.registered >= v.matched
    })
  )
    stats = Object.keys(labels).map((k) => {
      const { registered, matched, pairs } = raw.stats[k]
      return { name: labels[k], registered, matched, pairs }
    })
  return { population, stats }
}

function report({ population: p, stats }) {
  const lines = []
  if (p) {
    lines.push('**동접 ' + p.total + '탭**  ·  함께 ' + (p.total - p.alone) + '  ·  혼자 ' + p.alone)
    for (let i = 0; i < rooms.length; i += 4)
      lines.push(
        rooms
          .slice(i, i + 4)
          .map((r, j) => r + ' ' + p.counts[i + j])
          .join('  ·  '),
      )
  } else lines.push('접속 현황 조회 불가')
  lines.push('', '**현재 매칭 · 성사 인원 / 유효 등록자**')
  if (stats)
    for (const { name, registered, matched, pairs } of stats)
      lines.push(
        name +
          '　' +
          matched +
          ' / ' +
          registered +
          '명　' +
          (registered ? ((100 * matched) / registered).toFixed(1) + '%' : '집계 전') +
          '　' +
          pairs +
          '쌍',
      )
  else lines.push('매칭 현황 조회 불가')
  return lines.join('\n')
}

export function plan(previous, sample, now, threshold = 20) {
  const s = structuredClone(previous)
  const { population: p, stats } = sample
  const notes = []
  s.health ??= {}
  for (const [name, ok] of [
    ['운영 웹', !!sample.web],
    ['실시간 연결', !!p],
    ['DB 집계', !!stats],
  ]) {
    const failures = s.health[name] || 0
    if (ok && failures >= 2) notes.push(name + ' 복구')
    if (!ok && failures === 1) notes.push(name + ' 2회 연속 확인 실패')
    s.health[name] = ok ? 0 : failures + 1
  }
  if (sample.web) {
    if (s.web && s.web !== sample.web) notes.push('운영 앱 빌드 변경 감지')
    s.web = sample.web
  }
  if (p) {
    if (p.total >= threshold && !s.above && (!s.lastPeak || now - s.lastPeak >= 15 * min)) {
      notes.push('동접 ' + threshold + '탭 도달 · 현재 ' + p.total + '탭')
      s.lastPeak = now
    }
    s.above = p.total >= threshold
  }
  const slot = kst(now).slice(0, 13)
  const daily = Number(slot.slice(11)) >= 9 && s.daily !== slot.slice(0, 10)
  const hourly = s.slot !== slot
  if (stats) {
    const pairs = stats.map((v) => v.pairs)
    if (s.pairs && !hourly && !daily && now - s.pairAt >= 5 * min) {
      const changes = stats.flatMap((v, i) => {
        const d = v.pairs - s.pairs[i]
        return d ? [v.name + ' ' + (d > 0 ? '+' : '') + d + '쌍'] : []
      })
      if (changes.length) notes.push('현재 대화 쌍 증감 · ' + changes.join(' / '))
    }
    if (!s.pairs || daily || hourly || now - s.pairAt >= 5 * min) {
      s.pairs = pairs
      s.pairAt = now
    }
  }
  if (!daily && !hourly && !notes.length) return { state: s }
  s.slot = slot
  if (daily) s.daily = slot.slice(0, 10)
  const title = daily ? '아침 운영 리포트' : hourly ? '시간별 운영 현황' : '운영 알림'
  const body = [...notes, '', report(sample)].join('\n').trim()
  return {
    state: s,
    daily,
    payload: message(title, body, notes.some((v) => v.includes('실패')) ? 0xba3f25 : 0x20795c),
  }
}

export function demo() {
  return clean({
    population: {
      total: 25,
      together: [4, 1, 1, 0, 0, 0, 1, 1, 0, 2, 0, 1, 1, 8],
      alone: [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 1, 0],
    },
    stats: {
      reunion: { registered: 20, matched: 6, pairs: 3 },
      crush: { registered: 8, matched: 2, pairs: 1 },
      future: { registered: 40, matched: 16, pairs: 8 },
    },
  })
}

import { balance, command, gods } from './saju-balance.js'

// Korean hidden stems in 여기 / 중기 / 본기 order. A blank means no 중기.
// These describe the branches, never additional votes in the visible element counts.
const hidden = ['임 계','계신기','무병갑','갑 을','을계무','무경병','병기정','정을기','무임경','경 신','신정무','무갑임']
const entries = ['대설','소한','입춘','경칩','청명','입하','망종','소서','입추','백로','한로','입동']
const stems = '갑을병정무기경신임계'

// Cycle from the day element: peer, output, wealth, authority, resource.
export function tenGod(day, target) {
  const offset = (Math.floor(target / 2) - Math.floor(day / 2) + 5) % 5
  return gods[2 * offset + (day + target) % 2]
}

const groups = {
  천간합: ['갑기','을경','병신','정임','무계'],
  천간충: ['갑경','을신','병임','정계'],
  육합: ['자축','인해','묘술','진유','사신','오미'],
  지지충: ['자오','축미','인신','묘유','진술','사해'],
  반합: ['인오','오술','사유','유축','신자','자진','해묘','묘미'],
  삼합: ['인오술','사유축','신자진','해묘미'],
  방합: ['인묘진','사오미','신유술','해자축'],
}

// Keep repeated pair positions. A complete group includes all participating
// positions once and supersedes its own half combinations. No automatic 합화.
export function relations(pillars) {
  const result = []
  for (const [kind, sets] of Object.entries(groups)) {
    const key = kind.startsWith('천간') ? 'stem' : 'branch'
    for (const letters of sets) {
      const matches = [...letters].map(letter =>
        pillars.filter(p => p[key] === letter).map(p => p.position),
      )
      if (matches.some(list => !list.length)) continue
      if (letters.length === 3) {
        result.push({ kind, letters, positions: matches.flat() })
      } else {
        for (const a of matches[0])
          for (const b of matches[1]) result.push({ kind, letters, positions: [a, b] })
      }
    }
  }
  return result.filter(r => r.kind !== '반합' ||
    !result.some(t => t.kind === '삼합' && t.letters.includes(r.letters)))
}

export function analyzeChart(chart, season, interval) {
  const day = chart[2].stem
  const pillars = chart.map(({ stem, branch }, i) => {
    const inside = [...hidden[branch]].map((letter, j) => ({
      role: ['여기','중기','본기'][j],
      stem: letter,
      god: letter === ' ' ? null : tenGod(day, stems.indexOf(letter)),
    })).filter(h => h.god)
    return {
      position: ['연주','월주','일주','시주'][i],
      stem: stems[stem],
      branch: '자축인묘진사오미신유술해'[branch],
      stemGod: i === 2 ? null : tenGod(day, stem),
      branchGod: inside.at(-1).god,
      hidden: inside,
    }
  })
  // 월령 is the solar month branch and its main stem, not daily 사령.
  const main = pillars[1].hidden.at(-1)
  const month = {
    branch: pillars[1].branch,
    season: ['봄','여름','가을','겨울'][season],
    entry: entries[chart[1].branch],
    mainStem: main.stem,
    element: '목목화화토토금금수수'[stems.indexOf(main.stem)],
    god: main.god,
  }
  return {
    hourKnown: chart.length === 4, pillars, month, relations: relations(pillars),
    saryeong: command(chart[1].branch, pillars[1].hidden, interval),
    ...balance(pillars, Math.floor(day / 2)),
  }
}

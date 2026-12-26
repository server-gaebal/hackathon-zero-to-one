// 월률분야, https://nangwol.com/post/1045. Normalize each interval between
// successive KST 절입 minutes to 30 parts. 申 follows our existing 戊 table.
const divisions = [
  [10,20], [9,3,18], [7,7,16], [10,20], [9,3,18], [7,7,16],
  [9,10,11], [9,3,18], [7,7,16], [10,20], [9,3,18], [7,7,16],
]

export function command(branch, hidden, interval) {
  if (!interval) return null
  const { elapsed, duration } = interval
  if (elapsed < 0 || elapsed >= duration) return null
  let end = 0
  for (const [i, parts] of divisions[branch].entries()) {
    end += parts
    if (elapsed * 30 < end * duration) return { ...hidden[i] }
  }
  return null
}

// Eokbu model following @jaeyeonling/saju 0.1.0 with X-AUNA's existing
// hidden stems. Integer fifths avoid breaking ties through floating-point noise.
// 사령 is a separate reading of the month, not another vote in this model.
const groups = ['비겁','식상','재성','관성','인성']
export const gods = ['비견','겁재','식신','상관','편재','정재','편관','정관','편인','정인']
const weight = { 본기: 5, 중기: 2, 여기: 1 }

export function balance(pillars, dayElement) {
  const scores = [0,0,0,0,0]
  for (const p of pillars) {
    const factor = p.position === '월주' ? 2 : 1
    const add = (god, units) => {
      scores[Math.floor(gods.indexOf(god) / 2)] += factor * units
    }
    if (p.stemGod) add(p.stemGod, 5)
    for (const h of p.hidden) add(h.god, weight[h.role])
  }
  const [peer, output, wealth, power, resource] = scores
  const total = scores.reduce((a,b) => a+b)
  const support = (peer + resource) * 100
  const verdict = support >= 70 * total ? '극신강'
    : support >= 55 * total ? '신강'
    : support >= 45 * total ? '중화'
    : support >= 30 * total ? '신약' : '극신약'

  // Strong charts restrain peers/resources or channel a tie into output.
  // Otherwise prioritize authority, wealth, then output in case of ties.
  let target, reason
  if (support >= 55 * total) {
    if (peer > resource) [target, reason] = [3, '비겁 우세']
    else if (resource > peer) [target, reason] = [2, '인성 우세']
    else [target, reason] = [1, '비겁과 인성 균형']
  } else if (power >= Math.max(output, wealth)) {
    [target, reason] = [4, '관성 중심']
  } else if (wealth >= output) {
    [target, reason] = [0, '재성 중심']
  } else {
    [target, reason] = [4, '식상 중심']
  }
  return {
    strength: { method: '억부', verdict },
    yongsin: { method: '억부', element: '목화토금수'[(dayElement + target) % 5], group: groups[target], reason },
  }
}

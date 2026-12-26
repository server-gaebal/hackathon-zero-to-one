import { npc } from './npc-lines.js'
import { pillars } from './saju.js'

// What the attendant answers after a reading. All of it is entertainment made from the birth
// dates on this device: nothing here knows, or claims to know, what the other person feels.
const day = 86400000
const dayPillar = (birth) => pillars(birth)[2]

// The first of the next 21 days that shares the most elements with both birth days.
export function goodDay(birth, partner, now = new Date()) {
  const today = Math.floor((now.getTime() + 9 * 3600000) / day)
  const own = [birth, partner].filter(Boolean).map((one) => dayPillar(one).elements)
  let best
  for (let ahead = 1; ahead <= 21; ahead++) {
    const at = new Date((today + ahead) * day)
    const date = { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, date: at.getUTCDate() }
    const elements = dayPillar(date).elements
    const alike = own.flat().filter((element, i) => element === elements[i % 2]).length
    if (!best || alike > best.alike) best = { date, alike }
  }
  return best.date
}

// 30 to 90, always the same for the same two people whoever asks.
export function funChance(birth, partner) {
  const [low, high] = [birth, partner]
    .map(dayPillar)
    .map(({ stem, branch }) => stem * 12 + branch)
    .sort((a, b) => a - b)
  return 30 + ((low * 37 + high * 53) % 61)
}

// By the element of the one who will read the message.
const tips = [
  npc('advice.tips.1'),
  npc('advice.tips.2'),
  npc('advice.tips.3'),
  npc('advice.tips.4'),
  npc('advice.tips.5'),
]
export const contactTip = (partner) =>
  partner
    ? tips[dayPillar(partner).elements[0]]
    : npc('advice.contactTip.1')

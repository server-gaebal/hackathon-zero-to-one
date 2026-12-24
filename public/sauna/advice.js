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
  '그 사람은 재촉하지 않는 말에 마음을 열어요. ‘답은 천천히 줘도 돼’를 꼭 붙여 봐요.',
  '그 사람에게는 빙 돌리지 말고 밝고 짧게요. ‘문득 생각나서 연락했어’면 충분해요.',
  '그 사람에게는 깊은 얘기보다 안부가 먼저예요. ‘요즘 밥은 잘 챙겨 먹어?’처럼요.',
  '그 사람에게는 또렷한 말이 편해요. 하고 싶은 말을 한 가지만 골라 적어 봐요.',
  '그 사람에게는 함께 아는 기억 하나를 건네 봐요. ‘그 노래 들으니까 생각났어’처럼요.',
]
export const contactTip = (partner) =>
  partner
    ? tips[dayPillar(partner).elements[0]]
    : '누구에게나 편한 건 짧은 안부 한 줄이에요. 대답하기 쉬운 말 하나면 충분해요.'

export const treats = {
  soft: { name: '말랑 마시멜로', stars: '★', hint: '초록 칸 전에 꺼내기', sticker: '' },
  cocoa: { name: '초코 마시멜로', stars: '★★', hint: '초록 칸 가장자리', sticker: '' },
  gold: { name: '황금 마시멜로', stars: '★★★', hint: '초록 칸 한가운데', sticker: '별빛' },
  coal: { name: '숯덩이 마시멜로', stars: '앗!', hint: '초록 칸 지나기', sticker: '눈송이' },
}
export type Treat = keyof typeof treats
export const flavors = Object.keys(treats) as Treat[]
export const golden = 2.4,
  perfect = 3,
  endPerfect = 3.6,
  burnt = 4.2,
  timeout = 5.5
export function grade(seconds: number): Treat {
  if (seconds < golden) return 'soft'
  if (seconds >= burnt) return 'coal'
  return seconds >= perfect && seconds < endPerfect ? 'gold' : 'cocoa'
}

export function collection(): Treat[] {
  try {
    const saved = JSON.parse(localStorage.getItem('post.treats') || '[]')
    return flavors.filter((id) => Array.isArray(saved) && saved.includes(id))
  } catch {
    return []
  }
}
export function collect(id: Treat) {
  try {
    const ids = collection()
    if (!ids.includes(id)) localStorage.setItem('post.treats', JSON.stringify([...ids, id]))
    return true
  } catch {
    return false
  }
}

export type Letter = { kind: 'red' | 'green'; message: string; gift?: Treat }
export function sharedLetter(hash: string): Letter | null {
  if (!hash.startsWith('#gift=') || hash.length > 4000) return null
  const data = new URLSearchParams(hash.slice(1))
  const gift = flavors.find((id) => id === data.get('gift'))
  const message = data.get('message')
  const kind = data.get('kind')
  if (!gift || !message?.trim() || message.length > 240 || (kind !== 'red' && kind !== 'green'))
    return null
  return { kind, message, gift }
}
export function giftHash(letter: Letter) {
  if (!letter.gift) return ''
  return '#' + new URLSearchParams({ gift: letter.gift, kind: letter.kind, message: letter.message })
}

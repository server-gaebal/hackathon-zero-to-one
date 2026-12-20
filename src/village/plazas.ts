export const plazas = {
  post: '크리스마스역',
  common: '중앙 광장',
  xpost: 'X우체국',
  garden: '재회의 정원',
  camp: '모닥불 광장',
  snow: '눈사람 들판',
}

export type Plaza = keyof typeof plazas
export const activities: Record<Plaza, string> = {
  post: '첫눈 열차',
  common: '분수와 사연 게시판',
  xpost: '기억을 담은 편지',
  garden: '마음등 띄우기',
  camp: '마시멜로 굽기',
  snow: '눈사람 꾸미기',
}

export function plazaFromHash(hash: string): Plaza {
  const id = hash.slice(1)
  return Object.hasOwn(plazas, id) ? (id as Plaza) : 'post'
}

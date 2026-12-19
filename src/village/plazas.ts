export const plazas = {
  post: '크리스마스역',
  xpost: 'X우체국',
  common: '중앙 광장',
  garden: '재회의 정원',
  camp: '모닥불 광장',
  snow: '눈사람 들판',
}

export type Plaza = keyof typeof plazas
const comingSoon = new Set<Plaza>(['garden', 'camp', 'snow'])

export function isComingSoon(id: Plaza) {
  return comingSoon.has(id)
}

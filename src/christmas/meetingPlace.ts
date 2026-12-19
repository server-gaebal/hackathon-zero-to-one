import type { Answers } from './Questions'

type MeetingPlace = Answers['meetingPlace']

const buildingNames = new Map([
  ['그린팩토리', '그린팩토리'],
  ['네이버그린팩토리', '그린팩토리'],
  ['navergreenfactory', '그린팩토리'],
])

export function normalizeMeetingPlace(place: MeetingPlace): MeetingPlace {
  if (place.type === 'online' || place.type === 'gathering' || place.detail.startsWith('지인 소개 · ')) {
    return place
  }

  const detail = place.detail.normalize('NFKC').trim()
  const key = detail.replace(/\s+/g, '').toLowerCase()
  const building = buildingNames.get(key.replace(/(?:지하)?\d{1,2}층(?:카페)?$/, ''))
  if (building) return { ...place, detail: building }

  const named = /^(.{2,}(?:빌딩|타워|사옥))\s*(?:지하\s*)?\d{1,2}층$/u.exec(detail)
  return named ? { ...place, detail: named[1] } : place
}

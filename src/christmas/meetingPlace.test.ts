import { expect, it } from 'vitest'
import { normalizeMeetingPlace } from './meetingPlace'

it.each([
  '그린팩토리', '그린 팩토리', '그린팩토리2층', '그린팩토리 ２층 카페',
  '네이버 그린팩토리', 'NAVER Green Factory', '네이버 그린팩토리 지하 1층',
])('recognizes the building in %s', detail => {
  expect(normalizeMeetingPlace({ type: 'work', detail })).toEqual({ type: 'work', detail: '그린팩토리' })
})

it.each([
  ['work', '2층'], ['work', '회의실 2층'], ['work', '네이버 1784'],
  ['cafe', '그린팩토리 2층 별빛커피'], ['cafe', '그린팩토리 카페'], ['cafe', '하늘타워 2호점'],
  ['cafe', '그린팩토리 강남점'], ['restaurant', '그린팩토리 2층 식당'],
  ['other', '지인 소개 · 그린팩토리2층'], ['online', '그린팩토리2층'],
  ['gathering', '그린팩토리2층'], ['school', '본관 2층'],
] as const)('preserves %s detail %s', (type, detail) => {
  expect(normalizeMeetingPlace({ type, detail })).toEqual({ type, detail })
})

it('ignores the floor of a named building while retaining the building number', () => {
  expect(normalizeMeetingPlace({ type: 'work', detail: '하늘2타워 3층' }).detail).toBe('하늘2타워')
})

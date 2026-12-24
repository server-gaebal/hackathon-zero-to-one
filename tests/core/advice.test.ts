import { expect, it } from 'vitest'
import { contactTip, funChance, goodDay } from '../../public/sauna/advice.js'
import { pillars } from '../../public/sauna/saju.js'

const mine = { year: 1998, month: 3, date: 14 }
const theirs = { year: 1997, month: 11, date: 2 }

it('finds a good day within three weeks, starting tomorrow in Korea', () => {
  // Already December 25 in Korea.
  const now = new Date('2026-12-24T16:00:00Z')
  const found = goodDay(mine, theirs, now)
  const ahead = (Date.UTC(found.year, found.month - 1, found.date) - Date.UTC(2026, 11, 25)) / 86400000
  expect(ahead).toBeGreaterThanOrEqual(1)
  expect(ahead).toBeLessThanOrEqual(21)
  expect(goodDay(theirs, mine, now)).toEqual(found)
  const own = [mine, theirs].flatMap((birth) => pillars(birth)[2].elements)
  expect(pillars(found)[2].elements.some((element: number) => own.includes(element))).toBe(true)
  expect(goodDay(mine, null, now)).toBeTruthy()
})

it('gives both people the same playful number every time', () => {
  expect(funChance(mine, theirs)).toBe(funChance(theirs, mine))
  const seen = new Set<number>()
  for (let i = 0; i < 60; i++) {
    const at = new Date(Date.UTC(1990, 0, 1 + i))
    const value = funChance(mine, { year: 1990, month: at.getUTCMonth() + 1, date: at.getUTCDate() })
    expect(value).toBeGreaterThanOrEqual(30)
    expect(value).toBeLessThanOrEqual(90)
    seen.add(value)
  }
  expect(seen.size).toBeGreaterThan(20)
})

it('has a way to write to every kind of person, and to someone unknown', () => {
  const tips = new Set<string>()
  for (let i = 0; i < 10; i++) tips.add(contactTip({ year: 2000, month: 1, date: 1 + i }))
  expect(tips.size).toBe(5)
  expect(contactTip(null)).toBeTruthy()
})

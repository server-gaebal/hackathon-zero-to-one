import { calculateSaju, getSolarTermsByYear } from '@fullstackfamily/manseryeok'
import { expect, it } from 'vitest'
import { pillars, reading } from '../../public/sauna/saju.js'

it('switches both pillars at 17:27 KST on Ipchun 2024, independently of the hour correction', () => {
  const birth = { year: 2024, month: 2, date: 4 }
  const chart = (time: string) => pillars(birth, time).map((p: { text: string }) => p.text)
  expect(chart('17:23')).toEqual(['계묘', '을축', '무술', '경신'])
  expect(chart('17:26')).toEqual(['계묘', '을축', '무술', '경신'])
  expect(chart('17:27')).toEqual(['갑진', '병인', '무술', '경신'])
})

it('uses noon for unknown time on the four previously mismatched dates', () => {
  for (const [year, month, date, expected] of [
    [1916, 4, 5, '임진'], [1923, 12, 8, '계해'], [1988, 1, 6, '임자'], [2013, 10, 8, '임술'],
  ] as const) {
    const result = reading({ year, month, date })
    expect(result.pillars).toHaveLength(3)
    expect(result.pillars[1].text).toBe(expected)
    expect(result.counts.reduce((a: number, b: number) => a + b, 0)).toBe(6)
  }
})

it('matches all 1,812 KST year/month transitions one minute before, at and after entry', () => {
  const differences: string[] = []
  let checked = 0
  for (let year = 1900; year <= 2050; year++) {
    for (const t of getSolarTermsByYear(year)) {
      if (t.type !== 'jeolgi') continue
      for (const offset of [-1, 0, 1]) {
        const d = new Date(Date.UTC(year, t.month - 1, t.day, t.hour, t.minute + offset))
        const date = d.getUTCDate(), hour = d.getUTCHours(), minute = d.getUTCMinutes()
        const time = d.toISOString().slice(11, 16)
        const [y, m] = pillars({ year, month: t.month, date }, time)
        const ref = calculateSaju(year, t.month, date, hour, minute, { clock: 'kst-fixed' })
        if (y.text !== ref.yearPillar || m.text !== ref.monthPillar)
          differences.push(d.toISOString().slice(0, 16))
        checked++
      }
    }
  }
  expect(checked).toBe(5436)
  expect(differences).toEqual([])
})

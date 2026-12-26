import { calculateSaju } from '@fullstackfamily/manseryeok'
import { expect, it } from 'vitest'
import { birthClock, regions } from '../../public/sauna/birth-clock.js'
import { pillars, reading } from '../../public/sauna/saju.js'

const birth = { year: 2000, month: 1, date: 1 }

it('keeps the original defaults for unknown time or region', () => {
  expect(pillars(birth, '', 'busan')).toEqual(pillars(birth))
  expect(pillars(birth, '01:28', '')).toEqual(pillars(birth, '01:28'))
  expect(pillars(birth, '01:28', 'unknown')[3].text).toBe('임자')
  expect(reading(birth, '01:28', undefined, 'unsure', 'seoul').counts).toEqual([1, 2, 2, 0, 3])
  expect(reading(birth, '01:28', undefined, 'unsure', 'busan').counts).toEqual([1, 2, 3, 0, 2])
})

it('changes the day at local mean solar 23:00 and carries across midnight during DST', () => {
  for (const [region, before, after] of [['seoul', '23:31', '23:32'], ['busan', '23:23', '23:24']]) {
    expect(pillars(birth, before, region)[2].text).toBe('무오')
    expect(pillars(birth, after, region)[2].text).toBe('기미')
  }
  const summer = { year: 1988, month: 7, date: 1 }
  expect(pillars(summer, '00:31', 'seoul')[2].text).toBe('병진')
  expect(pillars(summer, '00:32', 'seoul')[2].text).toBe('정사')
  expect(birthClock(summer, '01:45', 'seoul').label).toContain('00:13')
})

it('compares solar terms by absolute instant, independently of birthplace', () => {
  // Dae-seol fell at 00:29 KST on Dec 8, then 23:59 on Dec 7 by Korea's UTC+8:30 clock.
  const old = { year: 1954, month: 12, date: 7 }
  expect(pillars(old, '23:58', 'seoul')[1].text).toBe('을해')
  expect(pillars(old, '23:59', 'seoul')[1].text).toBe('병자')
  const ipchun = { year: 2024, month: 2, date: 4 }
  for (const [id] of regions) {
    expect(pillars(ipchun, '17:26', id)[0].text).toBe('계묘')
    expect(pillars(ipchun, '17:27', id)[0].text).toBe('갑진')
  }
})

it('matches the Korea legal clock reference across standard time, DST, gaps and folds', () => {
  expect(regions).toHaveLength(17)
  const dates = [
    [1901, 1, 3, 11, 30], [1910, 4, 2, 8, 3], [1954, 12, 7, 23, 15],
    [1956, 7, 1, 14, 4], [1987, 10, 11, 2, 30], [1988, 5, 8, 2, 30],
    [1988, 7, 1, 1, 45], [1988, 10, 9, 3, 0], [2000, 1, 1, 1, 28],
  ]
  for (const [id, , longitude] of regions) {
    for (const [year, month, date, hour, minute] of dates) {
      const ref = calculateSaju(year, month, date, hour, minute, { clock: 'korea-legal', longitude: Number(longitude) })
      const chart = pillars({ year, month, date }, hour + ':' + minute, id)
      // The reference uses civil midnight, X-AUNA uses 23:00 local solar time.
      if (year === 1954) {
        expect(ref.correctedTime?.hour ?? hour).toBe(23)
        expect(chart.slice(0, 2).map((p: { text: string }) => p.text)).toEqual([ref.yearPillar, ref.monthPillar])
        expect(chart[2].text).toBe('무술')
        expect(chart[3].text).toBe('임자')
        continue
      }
      expect(chart.map((p: { text: string }) => p.text)).toEqual([
        ref.yearPillar, ref.monthPillar, ref.dayPillar, ref.hourPillar,
      ])
    }
  }
})

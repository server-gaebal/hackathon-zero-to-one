import { expect, it } from 'vitest'
import { pillars, readDate, reading } from '../../public/sauna/saju.js'
import { picture } from '../../public/sauna/saju-art.js'

const chart = (date: string, time?: string) =>
  pillars(readDate(date), time)
    .map((p: { text: string }) => p.text)
    .join(' ')

it('finds the four pillars of known dates', () => {
  expect(chart('20000101', '12:00')).toBe('기묘 병자 무오 무오')
  expect(chart('19900515', '10:00')).toBe('경오 신사 경진 신사')
  expect(chart('19900515')).toBe('경오 신사 경진')
})
it('changes the year at ipchun and the day at 23:30', () => {
  expect(chart('20240203')).toBe('계묘 을축 정유')
  expect(chart('20240205')).toBe('갑진 병인 기해')
  expect(chart('20240205', '23:29').split(' ')[2]).toBe('기해')
  expect(chart('20240205', '23:30').split(' ')[2]).toBe('경자')
})
it('reads flexible dates and refuses impossible or future ones', () => {
  expect(readDate('1998.3.14')).toEqual({ year: 1998, month: 3, date: 14 })
  const now = new Date('2026-12-24T00:00:00Z')
  for (const text of ['', '980314', '20230230', '18991231', '20270101'])
    expect(readDate(text, now)).toBeUndefined()
})
it('names the visitor after the day stem in the season of the birth month', () => {
  // 경 day in the snake month, then 정 day in the ox month.
  expect(reading(readDate('19900515')).me.title).toBe('햇볕에 데워진 바위')
  expect(reading(readDate('20240203')).me.title).toBe('겨울밤의 촛불')
})
it('answers each feeling differently and speaks of the pair only when asked', () => {
  const mine = readDate('19900515')
  const feelings = ['miss', 'contact', 'wonder', 'settle', 'unsure']
  expect(new Set(feelings.map((f) => reading(mine, '', undefined, f).comfort)).size).toBe(5)
  expect(reading(mine).pair).toBeUndefined()
  expect(reading(mine, '10:00', readDate('19911102')).pair).toBeTruthy()
})
it('has words and a picture for every day of a whole cycle', () => {
  for (let i = 0; i < 366; i++) {
    const at = new Date(Date.UTC(2000, 0, 1 + i))
    const birth = { year: 2000, month: at.getUTCMonth() + 1, date: at.getUTCDate() }
    const { me, them, heart, season, pair, comfort, keepsake } = reading(birth, '', { year: 1999, month: 5, date: 5 }, 'miss')
    for (const text of [me.title, heart, season, pair, comfort, keepsake]) expect(text).toBeTruthy()
    expect(picture(me, them)).not.toMatch(/undefined|NaN/)
  }
})

it('explains a water day stem in autumn even when fire is most frequent', () => {
  const result = reading(readDate('19801016'), '11:30')
  expect(result.me.title).toBe('깊은 가을 바다')
  expect(result.counts).toEqual([0, 3, 2, 2, 1])
  expect(result.explanation.dayName).toBe('임수(壬水)')
  expect(result.explanation.text).toContain('바다를 상징하는 임수')
  expect(result.explanation.text).toContain('화 기운이 3개로 가장 많아요')
  expect(result.explanation.text).toContain('뜨거운 열정')
})

it('describes ties without inventing a fourth pillar when time is unknown', () => {
  const result = reading(readDate('20000101'))
  expect(result.counts).toEqual([1, 2, 2, 0, 1])
  expect(result.explanation.distribution).toContain('화·토 기운이 각각 2개')
  expect(result.explanation.text).not.toContain('가장 많아요')
})

it('gives each stem and season its own portrait and preserves both portraits in a pair', () => {
  const portraits = new Set<string>()
  for (let stem = 0; stem < 10; stem++) {
    for (let season = 0; season < 4; season++) {
      const html = picture({ stem, season })
      expect(html).toContain(stem < 5 ? 'omen-1.webp' : 'omen-2.webp')
      expect(html).not.toMatch(/undefined|NaN/)
      portraits.add(html)
    }
  }
  expect(portraits.size).toBe(40)
  const sea = { stem: 8, season: 2 }
  expect(picture(sea, sea).match(/<image /g)).toHaveLength(2)
})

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

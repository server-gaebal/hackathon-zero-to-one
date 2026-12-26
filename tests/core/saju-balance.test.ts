import { getSolarTermsByYear } from '@fullstackfamily/manseryeok'
import { expect, it } from 'vitest'
import { readDate, reading } from '../../public/sauna/saju.js'
import { readingNotes } from '../../public/sauna/saju-notes.js'

it('changes command at the first eligible KST minute across all twelve solar months', () => {
  const entries = [2024, 2025].flatMap(year => getSolarTermsByYear(year)
    .filter(t => t.type === 'jeolgi')
    .map(t => Date.UTC(year, t.month - 1, t.day, t.hour, t.minute) / 60000))
  // January through December, including the December -> January rollover.
  const stems = ['계신기','무병갑','갑을','을계무','무경병','병기정','정을기','무임경','경신','신정무','무갑임','임계']
  const at = (minute: number) => {
    const iso = new Date(minute * 60000).toISOString()
    return reading(readDate(iso.slice(0, 10).replaceAll('-', '')), iso.slice(11, 16), undefined, 'unsure', 'seoul').detail.saryeong.stem
  }
  stems.forEach((sequence, i) => {
    const cuts = [[9,12],[7,14],[10],[9,12],[7,14],[9,19]][i % 6]
    // December has no middle stem.
    const boundaries = i === 11 ? [10] : cuts
    expect(at(entries[i])).toBe(sequence[0])
    boundaries.forEach((cut, j) => {
      const switchAt = entries[i] + Math.ceil((entries[i+1] - entries[i]) * cut / 30)
      expect(at(switchAt - 1)).toBe(sequence[j])
      expect(at(switchAt)).toBe(sequence[j+1])
    })
  })
})

it.each([
  ['06','극신약','토','관성 중심'],
  ['10','신약','수','식상 중심'],
  ['12','극신강','수','비겁 우세'],
  ['14','신강','수','인성 우세'],
  ['15','중화','화','관성 중심'],
])('uses the weighted eokbu result on February %s', (day, verdict, element, reason) => {
  const { detail } = reading(readDate('202402' + day), '12:00')
  expect(detail.strength).toEqual({ method: '억부', verdict })
  expect(detail.yongsin).toMatchObject({ method: '억부', element, reason })
})

it('keeps the monthly main stem separate and flags uncertain readings', () => {
  const d = reading(readDate('20240212')).detail
  expect(d.month.mainStem).toBe('갑')
  expect(d.saryeong).toEqual({ role: '중기', stem: '병', god: d.pillars[1].hidden[1].god })
  expect(readingNotes(d).join('')).toContain('정오 기준')
  expect(readingNotes(d).join('')).toContain('시주를 뺀')
  expect(reading(readDate('19000101')).detail.saryeong).toBeNull()
})

it('keeps exact cutoff and tie decisions stable with integer weights', () => {
  expect(reading(readDate('19010415'), '12:00').detail.strength.verdict).toBe('중화')
  expect(reading(readDate('19000316'), '12:00').detail.yongsin).toMatchObject({
    element: '화', reason: '관성 중심',
  })
})

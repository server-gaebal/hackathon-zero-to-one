import { expect, it } from 'vitest'
import { readDate, reading } from '../../public/sauna/saju.js'
import { relations, tenGod } from '../../public/sauna/saju-detail.js'
import { readingNotes } from '../../public/sauna/saju-notes.js'

it('reads the month from its main stem and keeps hidden stems out of matching counts', () => {
  const { detail, counts } = reading(readDate('19801016'), '11:30')
  expect(counts).toEqual([0, 3, 2, 2, 1])
  expect(detail.month).toEqual({
    branch: '술', season: '가을', entry: '한로', mainStem: '무', element: '토', god: '편관',
  })
  expect(detail.pillars[1].hidden).toEqual([
    { role: '여기', stem: '신', god: '정인' },
    { role: '중기', stem: '정', god: '정재' },
    { role: '본기', stem: '무', god: '편관' },
  ])
  expect(detail.pillars[2].stemGod).toBeNull()
  expect(detail.relations).toEqual([
    { kind: '천간충', letters: '병임', positions: ['월주', '일주'] },
    { kind: '천간충', letters: '병임', positions: ['시주', '일주'] },
    { kind: '반합', letters: '오술', positions: ['시주', '월주'] },
    { kind: '반합', letters: '오술', positions: ['시주', '일주'] },
  ])
})

it('honors the solar term even when the hour uses regional correction', () => {
  const at = (time: string) => reading(readDate('20240204'), time, undefined, 'unsure', 'seoul').detail
  expect(at('17:26').month).toMatchObject({ entry: '소한', branch: '축', mainStem: '기' })
  expect(at('17:27').month).toMatchObject({ entry: '입춘', branch: '인', mainStem: '갑' })
})

it('omits unknown hours and absent middle stems', () => {
  const { detail } = reading(readDate('20000101'))
  expect(detail.hourKnown).toBe(false)
  expect(detail.pillars).toHaveLength(3)
  expect(detail.pillars[1].hidden).toEqual([
    { role: '여기', stem: '임', god: '편재' },
    { role: '본기', stem: '계', god: '정재' },
  ])
  expect(readingNotes(detail).join('')).toContain('시주는 제외')
})

it('distinguishes polarity for all ten day stems', () => {
  for (let i = 0; i < 10; i++) {
    expect(tenGod(i, i)).toBe('비견')
    expect(tenGod(i, i ^ 1)).toBe('겁재')
    expect(new Set(Array.from({ length: 10 }, (_, j) => tenGod(i, j))).size).toBe(10)
  }
})

it('does not duplicate a complete group or count it again as half combinations', () => {
  const groups = (letters: string) =>
    relations([...letters].map((branch, position) => ({ position, branch, stem: '갑' })))
  expect(groups('해묘미묘')).toEqual([{ kind: '삼합', letters: '해묘미', positions: [0, 1, 3, 2] }])
  expect(groups('인묘진')).toEqual([{ kind: '방합', letters: '인묘진', positions: [0, 1, 2] }])
  expect(groups('인인오')).toHaveLength(2)
  expect(groups('자축오')).toHaveLength(2)
})

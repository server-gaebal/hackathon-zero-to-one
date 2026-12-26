import { expect, it } from 'vitest'
import { enabledReadings, lovePrompt, prompts, type Topic } from '../../server/love-prompts'

const reading = { kind: 'reading' as const, stem: 8, season: 2, counts: [0, 3, 2, 2, 1] }
const match = { kind: 'match' as const, relation: '상생' as const, element: null, common: [] }

it('renders every topic with the right facts and keeps the first release focused', () => {
  expect(enabledReadings).toEqual(['style', 'affection', 'comfort', 'tempo', 'pattern'])
  const outputs = (Object.keys(prompts) as Topic[]).map((topic) => {
    const facts = prompts[topic][0] === '미래의 X' ? match : reading
    const { user } = lovePrompt(facts, topic)
    expect(user).not.toContain('undefined')
    expect(user).toContain(facts === match ? '보완 기운 없음' : '일간 임수 바다 / 계절 가을 / 오행 목0 화3')
    return user
  })
  expect(new Set(outputs).size).toBe(30)
  expect(lovePrompt({ ...reading, counts: [2, 2, 1, 1, 0] }, 'style').user).toContain('태어난 시간 모름')
  expect(() => lovePrompt(reading, 'match')).toThrow('Topic mismatch')
  expect(() => lovePrompt(match, 'style')).toThrow('Topic mismatch')
})

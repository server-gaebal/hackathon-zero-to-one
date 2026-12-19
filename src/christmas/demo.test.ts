import { expect, it, vi } from 'vitest'
import { exampleAnswers } from './Questions'
import { requestRoom, sealLetter } from './demo'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('./google', () => ({ client: { rpc } }))

it('sends only masked summaries and compares reciprocal examples within one account', async () => {
  rpc.mockResolvedValue({ data: { letters: {}, released: false, room: { state: 'unavailable' } } })
  await sealLetter('one', 'A', exampleAnswers('A'))
  await sealLetter('one', 'B', exampleAnswers('B'))
  await sealLetter('two', 'A', exampleAnswers('A'))
  const different = exampleAnswers('B')
  different.partner.ageGap = 3
  await sealLetter('one', 'B', different)
  const [a, b, other, mismatch] = rpc.mock.calls.map(([, payload]) => payload.command)
  expect(a).toEqual({
    owner: 'one', actor: 'A', action: 'seal', self: '김**', partner: '이**', place: 'cafe',
    fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
    adult: true, processing: true, reconnect: true, consentVersion: '2026-12-19',
  })
  expect(a.fingerprint).toBe(b.fingerprint)
  expect(a.fingerprint).not.toBe(other.fingerprint)
  expect(a.fingerprint).not.toBe(mismatch.fingerprint)
})

it('keeps the viewer’s perspective when sending from the other demo panel', async () => {
  const messages = [{ mine: false, code: 'hello' }, { mine: true, code: 'text:새해 복 많이 받아!' }]
  const room = { state: 'connected', room: 'pair', messages }
  rpc.mockResolvedValue({ data: { letters: {}, room } })
  const result = await requestRoom('one', 'A', 'send', messages[1].code, 'pair', 'B')
  expect(rpc).toHaveBeenLastCalledWith('demo_mailbox', { command: {
    owner: 'one', actor: 'B', action: 'send', preset: messages[1].code, expected: 'pair',
  } })
  expect(result).toEqual({ ...room, messages: [
    { mine: true, code: 'hello' }, { mine: false, code: 'text:새해 복 많이 받아!' },
  ] })
  await expect(requestRoom('one', 'A', 'read', undefined, 'another')).rejects.toThrow()
})

it('matches the same building across floors but keeps different branches distinct', async () => {
  rpc.mockResolvedValue({ data: { letters: {}, room: { state: 'unavailable' } } })
  async function seal(actor: 'A' | 'B', detail: string) {
    const answers = exampleAnswers(actor)
    answers.meetingPlace = { type: 'work', detail }
    await sealLetter('one', actor, answers)
    return rpc.mock.lastCall![1].command.fingerprint
  }
  const original = await seal('A', '그린팩토리')
  expect(await seal('B', '그린팩토리2층')).toBe(original)
  expect(await seal('B', '네이버 그린 팩토리 2층 카페')).toBe(original)
  expect(await seal('B', '그린팩토리 2호점')).not.toBe(original)
})

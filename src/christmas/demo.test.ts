import { expect, it, vi } from 'vitest'
import { exampleAnswers } from './Questions'
import { sealLetter } from './demo'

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

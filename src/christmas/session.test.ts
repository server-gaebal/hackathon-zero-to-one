import { expect, it } from 'vitest'
import { createSession } from './session'

it('requires a matching pair, an explicit release and both consents, then closes for both', () => {
  const run = createSession()
  const a = { actor: 'A' } as const
  const b = { actor: 'B' } as const
  const fingerprint = 'a'.repeat(64)
  run({ ...a, action: 'seal', fingerprint })
  run({ ...b, action: 'seal', fingerprint: 'b'.repeat(64) })
  expect(run({ ...a, action: 'release' }).state).toBe('unavailable')
  run({ ...b, action: 'delete' })
  run({ ...b, action: 'seal', fingerprint })
  expect(run(a).state).toBe('unavailable')
  const match = run({ ...a, action: 'release' })
  if (match.state !== 'candidate') throw Error('missing candidate')
  const expected = match.room
  const send = { ...a, action: 'send', preset: 'hello', expected } as const
  expect(run({ ...a, action: 'accept', expected }).state).toBe('waiting')
  expect(() => run(send)).toThrow()
  expect(run({ ...b, action: 'accept', expected }).state).toBe('connected')
  run(send)
  expect(run(b)).toMatchObject({ messages: [{ mine: false, code: 'hello' }] })
  run({ ...b, action: 'block', expected })
  expect(run(send)).toEqual({ state: 'unavailable' })
  expect(run({ ...a, action: 'release' }).state).toBe('unavailable')
})

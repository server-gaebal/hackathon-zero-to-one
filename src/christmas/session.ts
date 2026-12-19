// One synthetic pair per tab. This is a demo, never an identity or production access check.
export type Actor = 'A' | 'B'
type Preset = 'hello' | 'thanks' | 'winter'
type Message = { sender: Actor; code: Preset }
export type Command = {
  actor: Actor
  action?: 'seal' | 'release' | 'delete' | 'accept' | 'send' | 'reject' | 'report' | 'block'
  expected?: string
  preset?: string
  fingerprint?: string
}

export function createSession() {
  const letters: Partial<Record<Actor, string>> = {}
  const accepted = new Set<Actor>()
  const messages: Message[] = []
  let room: string | undefined
  let released = false
  const unavailable = { state: 'unavailable' } as const
  function close() {
    room = undefined
    accepted.clear()
    messages.length = 0
  }

  return ({ actor, action, expected, preset, fingerprint }: Command) => {
    if (actor !== 'A' && actor !== 'B') throw Error('invalid actor')
    if (action === 'delete') {
      delete letters[actor]
      close()
      released = false
      return unavailable
    }
    if (action === 'seal') {
      if (!fingerprint || !/^[a-f0-9]{64}$/.test(fingerprint) || (letters[actor] && letters[actor] !== fingerprint)) throw Error('invalid seal')
      letters[actor] = fingerprint
      return unavailable
    }
    if (action === 'release' && !released && letters.A && letters.B) {
      released = true
      if (letters.A === letters.B) room = crypto.randomUUID()
    }
    if (!room || (action && action !== 'release' && expected !== room)) return unavailable
    if (action === 'report') {
      if (!preset || !['wrong_match', 'unwanted', 'other'].includes(preset)) throw Error('invalid report')
      close()
      return { ...unavailable, reported: true }
    }
    if (action === 'reject' || action === 'block') {
      close()
      return unavailable
    }
    if (action === 'accept') accepted.add(actor)
    if (action === 'send') {
      if (accepted.size !== 2 || messages.length >= 100 ||
        (preset !== 'hello' && preset !== 'winter' && preset !== 'thanks')) throw Error('cannot send')
      messages.push({ sender: actor, code: preset })
    }
    if (!accepted.has(actor)) return { state: 'candidate', room } as const
    if (accepted.size < 2) return { state: 'waiting', room } as const
    return { state: 'connected' as const, room, messages: messages.map(m => ({ mine: m.sender === actor, code: m.code })) }
  }
}

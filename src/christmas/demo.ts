import type { Answers } from './Questions'
import { createSession, type Actor, type Command } from './session'

const id = crypto.randomUUID()
const local = createSession()

// Reverse B into A's perspective. Q7 refers to different people and is never compared.
export async function comparisonKey(actor: Actor, input: Answers) {
  const { self, partner, meetingPlace: place, relationship: dates } = input
  const person = (p: typeof self) => [p.name, p.occupation.type, p.occupation.name]
  const people = [person(self), person(partner)]
  const age = { older: 1, younger: -1, same: 0 }[partner.ageRelation]
  const fields = [
    id, ...(actor === 'A' ? people : people.reverse()).flat(), String(actor === 'A' ? age : -age),
    place.type, place.detail, dates.startedAt, String(dates.durationYears * 12 + dates.durationMonths),
  ].map(v => v.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase())
  const data = new TextEncoder().encode(JSON.stringify(fields))
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

export async function request(command: Command): Promise<ReturnType<typeof local>> {
  if (!import.meta.env.DEV) return local(command)
  const response = await fetch('/__christmas', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, command }),
  })
  if (response.status === 410) {
    window.dispatchEvent(new Event('demo-expired'))
    throw Error('expired')
  }
  if (!response.ok) throw Error('demo request failed')
  return response.json()
}

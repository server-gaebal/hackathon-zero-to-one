import type { Json } from '../types/database.types'
import { client } from './google'
import { normalizeMeetingPlace } from './meetingPlace'
import { mask, type Answers, type places } from './Questions'
import { roomState, type Action, type RoomState } from './Room'

export type Actor = 'A' | 'B'
type Letter = {
  id: string
  self: string
  partner: string
  place: keyof typeof places
  sealedAt: string
}
export type Mailbox = {
  letters: Partial<Record<Actor, Letter>>
  room: RoomState | null
  duplicate?: boolean
}

// Use a stable per-account comparison, never a cross-account lookup.
async function comparisonKey(owner: string, actor: Actor, input: Answers) {
  const { self, partner, relationship: dates } = input
  const place = normalizeMeetingPlace(input.meetingPlace)
  const person = (p: typeof self) => [p.name, p.occupation.type, p.occupation.name]
  const people = [person(self), person(partner)]
  const age = { older: 1, younger: -1, same: 0 }[partner.ageRelation]
  const fields = [
    owner, ...(actor === 'A' ? people : people.reverse()).flat(), String(actor === 'A' ? age : -age),
    ...(partner.ageGap == null ? [] : [String(partner.ageGap)]),
    place.type, place.detail, dates.startedAt, String(dates.durationYears * 12 + dates.durationMonths),
  ].map(v => v.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase())
  const data = new TextEncoder().encode(JSON.stringify(fields))
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

async function run(command: Json, expectedRoom?: string) {
  if (!client) throw new Error('Supabase 설정을 확인해 주세요.')
  const { data, error } = await client.rpc('demo_mailbox', { command })
  if (error) throw error
  const box = data as Mailbox | null
  if (!box?.letters) throw new Error('편지함을 불러오지 못했어요.')
  return { ...box, room: roomState(box.room, expectedRoom) }
}

export function readMailbox(owner: string, actor: Actor) {
  return run({ owner, actor, action: 'read' })
}

// The matching consent includes adult confirmation. Sealing also requires processing consent and Google login.
export async function sealLetter(owner: string, actor: Actor, answers: Answers) {
  const { self, partner, meetingPlace } = answers
  const place = meetingPlace.type === 'other' && meetingPlace.detail.startsWith('지인 소개 · ')
    ? 'introduction' : meetingPlace.type
  return run({
    owner, actor, action: 'seal', self: mask(self.name), partner: mask(partner.name), place,
    fingerprint: await comparisonKey(owner, actor, answers),
    adult: true, processing: true, reconnect: true, consentVersion: '2026-12-19',
  })
}

export function deleteLetter(owner: string, actor: Actor, expected: string) {
  return run({ owner, actor, action: 'delete', expected })
}

export async function requestRoom(
  owner: string, viewer: Actor, action: Action | 'read' = 'read', text?: string,
  expected?: string, sender: Actor = viewer,
) {
  const actor = action === 'send' ? sender : viewer
  const { room } = await run({ owner, actor, action, preset: text, expected }, expected)
  if (actor === viewer || room.state !== 'connected') return room
  // The RPC returns 'mine' from the sender's perspective. Both panels share the viewer's timeline.
  return { ...room, messages: room.messages.map(message => ({ ...message, mine: !message.mine })) }
}

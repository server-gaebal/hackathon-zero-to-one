import type { Mailbox } from './demo'
import { client } from './google'
import { places, type Answers } from './Questions'
import type { Action, RoomState } from './Room'

export type Season =
  | { state: 'disabled'; opens_at?: never; expires_at?: never }
  | { state: 'collecting' | 'sealed' | 'open' | 'expired'; opens_at: string; expires_at: string; mail_enabled?: boolean; questions?: { ageGapMax?: number } }

export async function readSeason() {
  if (!client) throw new Error('Missing configuration')
  const { data, error } = await client.rpc('memory_config')
  if (error) throw error
  const season = data as Season | null
  if (season?.state === 'disabled') return season
  if (!season || !['collecting', 'sealed', 'open', 'expired'].includes(season.state)
    || !Number.isFinite(Date.parse(season.opens_at)) || !Number.isFinite(Date.parse(season.expires_at))) {
    throw new Error('Invalid schedule')
  }
  return season
}

// Pin RPCs to the account that opened this form, even if a different tab signs in.
async function authorization(owner: string) {
  const session = (await client?.auth.getSession())?.data.session
  if (!session || session.user.id !== owner) throw new Error('Account changed')
  return 'Bearer ' + session.access_token
}

export async function readPaired(owner: string): Promise<Mailbox> {
  if (!client) throw new Error('Missing configuration')
  const { data, error } = await client.from('memory_letters')
    .select('owner_id,answers,sealed_at').eq('owner_id', owner).maybeSingle()
  if (error) throw error
  const box: Mailbox = { letters: {}, released: false, room: { state: 'unavailable' } }
  if (!data) return box
  const summary = data.answers as {
    self: { name: string }; partner: { name: string }; meetingPlace: { type: keyof typeof places }
  }
  const masked = /^(?:\*|.\*\*)$/u
  const place = summary?.meetingPlace?.type
  if (data.owner_id !== owner || !Object.hasOwn(places, place)
    || !masked.test(summary.self?.name) || !masked.test(summary.partner?.name) || !Number.isFinite(Date.parse(data.sealed_at))) {
    throw new Error('Invalid letter')
  }
  box.letters.A = {
    id: data.sealed_at, sealedAt: data.sealed_at,
    self: summary.self.name, partner: summary.partner.name, place,
  }
  return box
}

export async function sealPaired(owner: string, answers: Answers) {
  if (!client) throw new Error('Missing configuration')
  const token = await authorization(owner)
  const { error } = await client.rpc('seal_memory', { answers, adult: true, processing: true, reconnect: true })
    .setHeader('Authorization', token)
  if (error && error.code !== '23505') throw error
  const box = await readPaired(owner)
  if (!box.letters.A) throw new Error('Letter unavailable')
  return { ...box, duplicate: !!error }
}

export async function deletePaired(owner: string, sealedAt: string): Promise<Mailbox> {
  if (!client) throw new Error('Missing configuration')
  const { error } = await client.from('memory_letters').delete()
    .eq('owner_id', owner).eq('sealed_at', sealedAt).select('sealed_at').single()
  if (error) throw error
  return { letters: {}, released: false, room: { state: 'unavailable' } }
}

export async function requestPaired(owner: string, action: Action | 'read' = 'read', preset?: string, expected?: string) {
  if (!client) throw new Error('Missing configuration')
  const token = await authorization(owner)
  const { data, error } = await client.rpc('memory_room', { action, expected, preset })
    .setHeader('Authorization', token)
  if (error) throw error
  const result = data as RoomState | null
  if (result?.state === 'unavailable') return result
  if (!result?.room || (expected && result.room !== expected)
    || !['candidate', 'waiting', 'connected'].includes(result.state)
    || (result.state === 'connected' && !Array.isArray(result.messages))) throw new Error('Invalid room')
  return result
}

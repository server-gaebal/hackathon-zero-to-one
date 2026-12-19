import { del, get, list, put } from '@vercel/blob'
import { randomUUID, randomInt } from 'node:crypto'

const day = 86_400_000
const options = { access: 'private', ttlDays: 1, addRandomSuffix: false } as const
const read = (key: string) => get(key, { access: 'private', useCache: false })
type Track = { id: string; owner: string }
type Room = { kind: 'rehearsal' | 'public' | 'friends'; owner: string; expires: number; tracks: Track[] }
const file = (id: string) => 'rooms/' + id + '.json'
const voice = (id: string) => 'voices/' + id + '.wav'

export async function readJSON<T>(key: string) {
  const data = await read(key)
  if (!data || data.statusCode !== 200) return null
  return { value: (await new Response(data.stream).json()) as T, etag: data.blob.etag }
}

export async function writeJSON(key: string, value: object, etag?: string) {
  await put(key, JSON.stringify(value), {
    ...options,
    contentType: 'application/json',
    allowOverwrite: Boolean(etag),
    ifMatch: etag,
  })
}

export async function createRoom(id: string, kind: Room['kind'], owner: string) {
  const room: Room = { owner, kind, expires: Date.now() + day, tracks: [] }
  try {
    await writeJSON(file(id), room)
  } catch (error) {
    const existing = await readJSON<Room>(file(id))
    if (existing?.value.owner !== owner || existing.value.kind !== kind) throw error
  }
  if (kind === 'public') await put('public/' + id, 'open', { ...options, allowOverwrite: true })
}

export async function findRoom(id: string, owner: string) {
  const data = await readJSON<Room>(file(id))
  if (!data || data.value.expires <= Date.now()) return null
  if (data.value.kind === 'rehearsal' && data.value.owner !== owner) return null
  return { ...data, id }
}

export async function randomRoom(owner: string) {
  const { blobs } = await list({ prefix: 'public/', limit: 100 })
  while (blobs.length) {
    const candidate = blobs.splice(randomInt(blobs.length), 1)[0]
    const id = candidate.pathname.slice('public/'.length)
    const room = await findRoom(id, owner)
    if (
      room?.value.kind === 'public' &&
      (room.value.tracks.length < 5 || room.value.tracks.some((v) => v.owner === owner))
    )
      return id
  }
  return null
}

type Snapshot = NonNullable<Awaited<ReturnType<typeof findRoom>>>
export function status(room: Snapshot, owner: string) {
  const { kind, tracks } = room.value
  const backing = kind === 'rehearsal' ? ['v1', 'v2', 'v3', 'v4'].map((id) => ({ id, mine: false })) : []
  return { kind, voices: [...backing, ...tracks.map((t) => ({ id: t.id, mine: t.owner === owner }))] }
}

export function available({ value }: Snapshot, owner: string) {
  return (
    value.tracks.length < (value.kind === 'rehearsal' ? 1 : 5) &&
    !value.tracks.some((track) => track.owner === owner)
  )
}

export async function getTrack(room: Snapshot, id: string) {
  if (!room.value.tracks.some((t) => t.id === id)) return null
  const blob = await read(voice(id))
  return blob?.statusCode === 200 ? Buffer.from(await new Response(blob.stream).arrayBuffer()) : null
}

export async function removeTrack(room: Snapshot, owner: string) {
  const track = room.value.tracks.find((t) => t.owner === owner)
  if (!track) return
  room.value.tracks = room.value.tracks.filter((t) => t !== track)
  await writeJSON(file(room.id), room.value, room.etag)
  await del(voice(track.id))
}

export async function publish(id: string, owner: string, wav: Buffer) {
  const room = await findRoom(id, owner)
  if (!room || !available(room, owner)) return null
  const track = { id: randomUUID(), owner }
  await put(voice(track.id), wav, { ...options, contentType: 'audio/wav' })
  room.value.tracks.push(track)
  try {
    await writeJSON(file(id), room.value, room.etag)
  } catch (error) {
    // A lost response may have committed. Never delete a referenced recording.
    const latest = await findRoom(id, owner)
    if (latest?.value.tracks.some((t) => t.id === track.id)) return status(latest, owner)
    await del(voice(track.id))
    if (latest?.etag !== room.etag) return null
    throw error
  }
  return status(room, owner)
}

// Reserve a daily slot before calling the paid endpoint, across all instances.
export async function reserveCheck() {
  const path = 'usage/' + Math.floor(Date.now() / day) + '.json'
  for (let attempt = 0; attempt < 3; attempt++) {
    const prev = await readJSON<{ count: number }>(path)
    const count = prev?.value.count ?? 0
    if (count >= 100) return false
    try {
      await writeJSON(path, { count: count + 1 }, prev?.etag)
      return true
    } catch (error) {
      if (attempt === 2) throw error
    }
  }
  return false
}

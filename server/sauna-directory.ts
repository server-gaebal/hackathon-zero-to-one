import { get, put, BlobPreconditionFailedError } from '@vercel/blob'
import { randomBytes, randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

export type Bath = { id: string; topic: string; title?: string; number: number }
type Seat = { guest: string; peer?: string; alias?: string; until: number; index: number }
type Directory = { serial: number; rooms: (Bath & { seats: Seat[] })[] }
type Version = { value: Directory; etag?: string }
export interface Store {
  read(): Promise<Version>
  write(next: Version): Promise<boolean>
}

const prefix = 'sauna/' + (process.env.VERCEL_ENV || 'local') + '/social-v1/'
const empty = (): Directory => ({ serial: 0, rooms: [] })
async function read(path: string) {
  const data = await get(prefix + path, { access: 'private', useCache: false })
  if (!data) return null
  if (data.statusCode !== 200) throw Error('Directory unavailable')
  return { body: await new Response(data.stream).text(), etag: data.blob.etag }
}

// Only server processes read this key. Nothing from the realtime topic is trusted before authentication.
export async function sharedKey() {
  const path = 'relay.key'
  const saved = await read(path)
  if (saved) return saved.body
  const value = randomBytes(32).toString('hex')
  try {
    await put(prefix + path, value, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: false,
    })
    return value
  } catch (error) {
    const existing = await read(path)
    if (existing) return existing.body
    throw error
  }
}

export const blobStore: Store = {
  async read() {
    const data = await read('baths.json')
    return data ? { value: JSON.parse(data.body), etag: data.etag } : { value: empty() }
  },
  async write({ value, etag }) {
    try {
      await put(prefix + 'baths.json', JSON.stringify(value), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ifMatch: etag,
        contentType: 'application/json',
      })
      return true
    } catch (e) {
      if (!etag || e instanceof BlobPreconditionFailedError) return false
      throw e
    }
  },
}

export function memoryStore(): Store {
  let state: Version = { value: empty() }
  return {
    async read() {
      return structuredClone(state)
    },
    async write(next) {
      if (state.etag !== next.etag) return false
      state = { value: structuredClone(next.value), etag: randomUUID() }
      return true
    },
  }
}

export const leaseMs = 60000
export function directory(store: Store) {
  async function current() {
    const data = await store.read()
    const now = Date.now()
    for (const r of data.value.rooms) r.seats = r.seats.filter((s) => s.until > now)
    data.value.rooms = data.value.rooms.filter((r) => r.seats.length)
    return data
  }
  // Re-read and repeat the admission decision on every conflicting write.
  async function update<T>(run: (value: Directory) => T) {
    for (let n = 0; n < 12; n++) {
      const data = await current()
      const result = run(data.value)
      if (await store.write(data)) return result
      await delay(15 + Math.random() * Math.min(400, 30 * (n + 1)))
    }
    throw Error('Directory busy')
  }
  return {
    async list() {
      const { value } = await current()
      return value.rooms.map(({ seats, ...bath }) => ({ ...bath, count: seats.length }))
    },
    claim(
      guest: string,
      request: { topic: string; title?: string } | { id: string },
      person?: { peer: string; alias: string },
    ) {
      return update((data) => {
        const room =
          'topic' in request
            ? {
                id: randomUUID(),
                topic: request.topic,
                title: request.title,
                number: ++data.serial,
                seats: [] as Seat[],
              }
            : data.rooms.find((r) => r.id === request.id)
        if (!room) return '종료된 방이에요. 목록을 새로고침해 주세요.'
        if (room.seats.length >= 8) return '여덟 자리가 모두 찼어요.'
        if ('topic' in request) data.rooms.push(room)
        let index = 0
        while (room.seats.some((s) => s.index === index)) index++
        const seat = { guest, ...person, index, until: Date.now() + leaseMs }
        room.seats.push(seat)
        return {
          bath: { id: room.id, topic: room.topic, title: room.title, number: room.number },
          seat,
        }
      })
    },
    async roster(guest: string) {
      const { value } = await current()
      const room = value.rooms.find((r) => r.seats.some((s) => s.guest === guest))
      return room?.seats.map((s, i) => ({
        peer: s.peer,
        alias: s.alias || '방문자',
        seat: s.index,
        host: i === 0,
        mine: s.guest === guest,
      }))
    },
    kick(guest: string, peer: string) {
      return update((data) => {
        const room = data.rooms.find((r) => r.seats[0]?.guest === guest)
        if (!room) return null
        const i = room.seats.findIndex((s) => s.peer === peer)
        if (i <= 0) return null
        return room.seats.splice(i, 1)[0].guest
      })
    },
    release(guest: string) {
      return update((data) => {
        for (const r of data.rooms) r.seats = r.seats.filter((s) => s.guest !== guest)
        data.rooms = data.rooms.filter((r) => r.seats.length)
      })
    },
    renew(guests: Set<string>) {
      return update((data) => {
        const until = Date.now() + leaseMs
        const renewed = new Map<string, number>()
        for (const r of data.rooms)
          for (const seat of r.seats)
            if (guests.has(seat.guest)) {
              seat.until = until
              renewed.set(seat.guest, until)
            }
        return renewed
      })
    },
  }
}

// @vitest-environment node
import { randomBytes } from 'node:crypto'
import { realtime, type Connect, type Event } from '../../server/sauna-relay'
import { directory, leaseMs, memoryStore } from '../../server/sauna-directory'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { expect, it, vi } from 'vitest'
import { attachSauna } from '../../server/sauna'

type Packet = {
  type: string
  ref?: string
  kicked?: boolean
  roster?: { peer: string; host: boolean; mine: boolean }[]
  room?: number
  local?: number
  mine?: boolean
  seat?: number
  joined?: { id: string }
  error?: string
  rooms?: { count: number }[]
  text?: string
  a?: number[]
}
async function session(n: number, run: (clients: Client[]) => Promise<void>) {
  const server = createServer()
  attachSauna(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('No test port')
  const clients = Array.from({ length: n }, () => new Client('127.0.0.1:' + address.port))
  try {
    await Promise.all(clients.map((c) => once(c.ws, 'open')))
    await run(clients)
  } finally {
    for (const c of clients) c.ws.terminate()
    server.close()
  }
}
class Client {
  ws: WebSocket
  log: Packet[] = []
  constructor(host: string) {
    this.ws = new WebSocket('ws://' + host + '/api/sauna', { origin: 'http://' + host })
    this.ws.on('message', (data) => this.log.push(JSON.parse(data.toString())))
  }
  send(value: unknown) {
    this.ws.send(JSON.stringify(value))
  }
  async until(test: (p: Packet) => boolean) {
    const start = this.log.length
    for (;;) {
      const p = this.log.slice(start).find(test)
      if (p) return p
      await once(this.ws, 'message')
    }
  }
  bath(op: string, id?: string) {
    this.send({ type: 'bath', op, topic: '일과 진로', id, title: '  지금도   이직해도 될까요?  ' })
    return this.until((p) => p.type === 'bath')
  }
  move(room: number) {
    this.send([room, 0, 0, 0, 0, 0, 0, 0])
    return this.until((p) => p.type === 'presence' && p.room === room)
  }
}
it('rejects blank, invisible and oversized public titles before creating rooms', async () => {
  await session(1, async ([a]) => {
    for (const title of ['  ', '\u200b\u3164', '가'.repeat(33)]) {
      a.send({ type: 'bath', op: 'create', topic: '가족', title })
      expect((await a.until((p) => p.type === 'bath')).error).toContain('방 제목')
    }
    expect((await a.bath('list')).rooms).toEqual([])
  })
})
it('routes chat and outfits to the current sauna or all public spaces', async () => {
  await session(3, async ([a, b, c]) => {
    await a.move(0)
    expect((await b.move(0)).local).toBe(2)
    await c.move(1)
    a.send({ type: 'chat', channel: 'room', room: 1, text: 'stale' })
    a.send({ type: 'look', channel: 'room', room: 0, text: 'outfit', shirt: 1, towel: 3 })
    a.send({ type: 'chat', channel: 'global', text: 'global' })
    await Promise.all([b, c].map((peer) => peer.until((p) => p.text === 'global')))
    expect(b.log.filter((p) => p.text).map((p) => p.text)).toEqual(['outfit', 'global'])
    expect(c.log.filter((p) => p.text).map((p) => p.text)).toEqual(['global'])
  })
})
it('assigns eight distinct seats, rejects a ninth and releases disconnected seats', async () => {
  await session(9, async (clients) => {
    const first = await clients[0].bath('create')
    const id = first.joined!.id
    const seats = [first.seat]
    for (const c of clients.slice(1, 8)) seats.push((await c.bath('join', id)).seat)
    expect(new Set(seats).size).toBe(8)
    const ninth = clients[8]
    expect((await ninth.bath('join', id)).error).toContain('찼어요')
    clients[2].ws.close()
    await clients[0].until((p) => p.type === 'presence' && p.local === 7)
    expect((await ninth.bath('join', id)).seat).toBe(2)
    for (const c of clients.filter((_, i) => i !== 2)) {
      c.send({ type: 'bath', op: 'leave' })
      await c.bath('list')
    }
    expect((await ninth.bath('list')).rooms).toEqual([])
    expect((await ninth.bath('join', id)).error).toContain('종료')
  })
})
it('isolates rooftop conversations and movement by bath, including from global chat', async () => {
  await session(4, async ([a, b, c, d]) => {
    const room = await a.bath('create')
    await b.bath('join', room.joined!.id)
    await c.bath('create')
    await d.move(0)
    d.send([10, 0, 0, 0, 0, 0, 0, 0])
    d.send({ type: 'chat', channel: 'global', text: 'outside' })
    await d.until((p) => p.text === 'outside')
    a.send([10, 0, 0, 0, 0, 0, 0, 0])
    a.send({ type: 'chat', channel: 'global', text: 'wrong scope' })
    a.send({ type: 'chat', channel: 'room', room: 10, text: 'inside' })
    await b.until((p) => p.text === 'inside')
    await Promise.all([c, d].map((peer) => peer.bath('list')))
    expect(b.log.filter((p) => p.text).map((p) => p.text)).toEqual(['inside'])
    expect(b.log.some((p) => p.a)).toBe(true)
    for (const peer of [c, d])
      expect(peer.log.some((p) => p.text === 'inside' || p.a || p.text === 'wrong scope')).toBe(
        false,
      )
  })
})

function testBus(): Connect {
  const listeners = new Set<(event: Event) => void>()
  return async (receive, status) => {
    listeners.add(receive)
    status(true)
    return {
      async send(event) {
        for (const listener of listeners)
          if (listener !== receive) queueMicrotask(() => listener(structuredClone(event)))
        return true
      },
      close() {
        listeners.delete(receive)
      },
    }
  }
}

it('syncs public and scoped traffic, avatars, membership and rooftop capacity across independent servers', async () => {
  const key = randomBytes(32).toString('hex')
  const connect = process.env.XAUNA_RELAY_TEST === '1' ? realtime(async () => key) : testBus()
  const store = memoryStore()
  const servers = [createServer(), createServer()]
  const clients: Client[] = []
  try {
    for (const server of servers) {
      attachSauna(server, { connect, store })
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
      const address = server.address()
      if (!address || typeof address === 'string') throw Error('No port')
      for (let i = 0; i < 5; i++) {
        const c = new Client('127.0.0.1:' + address.port)
        clients.push(c)
        await once(c.ws, 'open')
      }
    }
    const [a, , , , , b, c, d] = clients
    await Promise.all([a.move(0), b.move(0), c.move(1), d.move(1)])
    await expect
      .poll(() => b.log.some((p) => p.type === 'presence' && p.local === 2), { timeout: 12000 })
      .toBe(true)
    a.send({ type: 'look', channel: 'room', room: 0, text: 'outfit', shirt: 1, towel: 2 })
    await b.until((p) => p.text === 'outfit')
    a.send({ type: 'chat', channel: 'global', text: 'everyone' })
    await c.until((p) => p.text === 'everyone')
    expect(c.log.some((p) => p.text === 'outfit')).toBe(false)
    const room = await a.bath('create')
    const id = room.joined!.id
    const title = '지금도 이직해도 될까요?'
    expect(room.joined).toMatchObject({ title })
    expect((await b.bath('list')).rooms).toEqual([expect.objectContaining({ id, count: 1, title })])
    expect((await b.bath('join', id)).joined).toMatchObject({ title })
    await c.bath('create')
    a.send([10, 1, 2, 0, 1, 1, 1, 0, 0, 0, 1])
    await b.until((p) => p.a?.[0] === 10 && p.a?.[10] === 1)
    // Older clients still send the original eight-slot pose.
    a.send([10, 2, 2, 0, 1, 1, 1, 0])
    await b.until((p) => p.a?.[0] === 10 && p.a?.[1] === 2 && p.a?.length === 8)
    a.send({ type: 'chat', channel: 'room', room: 10, text: 'rooftop' })
    await b.until((p) => p.text === 'rooftop')
    for (const peer of [c, d])
      expect(peer.log.some((p) => p.text === 'rooftop' || p.a?.[0] === 10)).toBe(false)
    const seats = await Promise.all(
      clients.filter((p) => p !== a && p !== b && p !== c).map((p) => p.bath('join', id)),
    )
    expect(seats.filter((p) => p.error)).toHaveLength(1)
    expect(new Set(seats.filter((p) => !p.error).map((p) => p.seat)).size).toBe(6)
    expect((await b.bath('list')).rooms?.[0].count).toBe(8)
    const roster = (await a.bath('members')).roster!
    expect(roster[0]).toMatchObject({ host: true, mine: true })
    b.send({ type: 'bath', op: 'kick', peer: roster[0].peer })
    expect((await b.until((p) => p.type === 'bath')).error).toContain('방장')
    a.send({ type: 'bath', op: 'kick', peer: roster[1].peer })
    await expect.poll(() => b.log.some((p) => p.kicked)).toBe(true)
    expect((await b.bath('join', id)).error).toContain('다시 입장')
    expect((await b.bath('list')).rooms?.[0].count).toBe(7)
  } finally {
    for (const c of clients) c.ws.terminate()
    for (const s of servers) s.close()
  }
}, 25000)

it('reclaims seats after server loss without expiring the guests on another server', async () => {
  const storage = memoryStore()
  const first = directory(storage)
  const second = directory(storage)
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    const created = await first.claim('a', { topic: '자유 고민' })
    if (typeof created === 'string') throw Error(created)
    const { id } = created.bath
    await second.claim('b', { id })
    now.mockReturnValue(1000 + leaseMs / 2)
    await second.renew(new Set(['b']))
    now.mockReturnValue(1001 + leaseMs)
    expect(await second.list()).toEqual([expect.objectContaining({ id, count: 1 })])
    expect(await second.claim('c', { id })).toMatchObject({ seat: { index: 0 } })
    now.mockReturnValue(1002 + 2 * leaseMs)
    expect(await first.list()).toEqual([])
  } finally {
    now.mockRestore()
  }
})

it('transfers the host role by join order, not by seat number', async () => {
  const registry = directory(memoryStore())
  const first = await registry.claim('one', { topic: '가족' }, { peer: 'a', alias: 'A' })
  if (typeof first === 'string') throw Error(first)
  const join = { id: first.bath.id }
  await registry.claim('two', join, { peer: 'b', alias: 'B' })
  await registry.release('one')
  await registry.claim('three', join, { peer: 'c', alias: 'C' })
  expect((await registry.roster('two'))?.[0]).toMatchObject({ mine: true, host: true })
  expect(await registry.kick('two', 'b')).toBeNull()
  expect(await registry.kick('two', 'c')).toBe('three')
  expect(JSON.stringify(await registry.list())).not.toContain('peer')
})
it('only accepts a chat report once from the actual recipient', async () => {
  await session(3, async ([a, b, c]) => {
    await Promise.all([a.move(0), b.move(0), c.move(1)])
    a.send({ type: 'chat', room: 0, channel: 'room', text: 'hello' })
    const { ref } = await b.until((p) => p.text === 'hello')
    expect(ref).toBeTruthy()
    for (const peer of [c, b, b]) {
      peer.send({ type: 'report', ref })
      const result = await peer.until((p) => p.type === 'report')
      if (peer === c || b.log.filter((p) => p.type === 'report').length === 2)
        expect(result.error).toBeTruthy()
      else expect(result.ref).toBe(ref)
    }
  })
})

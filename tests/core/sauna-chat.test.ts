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
  id?: string
  op?: string
  nonce?: string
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

it('keeps hinoki and ice room conversations separate while sharing global chat', async () => {
  await session(3, async ([a, b, c]) => {
    await a.move(11)
    expect((await b.move(11)).local).toBe(2)
    expect((await c.move(12)).local).toBe(1)
    a.send({ type: 'chat', channel: 'room', room: 11, text: '편백' })
    a.send({ type: 'chat', channel: 'global', text: '모두' })
    await Promise.all([b, c].map((peer) => peer.until((p) => p.text === '모두')))
    expect(b.log.filter((p) => p.text).map((p) => p.text)).toEqual(['편백', '모두'])
    expect(c.log.filter((p) => p.text).map((p) => p.text)).toEqual(['모두'])
    expect((await b.move(12)).local).toBe(2)
  })
})

it('relays an active sip only in the public hall and lounge, keeping legacy poses valid', async () => {
  await session(2, async ([a, b]) => {
    for (const room of [0, 8, 9]) {
      await a.move(room)
      await b.move(room)
      const start = b.log.length
      const pose = [room, 0, 0, 0, 1, 2, 0, 0, 0, 0, 1]
      a.send([...pose, -1])
      a.send([...pose, 4])
      a.send([...pose, 1, 2])
      a.send([...pose, 1.25])
      a.send(pose)
      await b.until((p) => p.a?.length === 11)
      expect(b.log.slice(start).filter((p) => p.a?.length === 12).map((p) => p.a?.[11]))
        .toEqual(room === 0 ? [] : [1.25])
    }
  })
})

it('only shares a valid egg animation in the hall, separate from sikhye', async () => {
  await session(2, async ([a, b]) => {
    for (const room of [8, 9]) {
      await a.move(room)
      await b.move(room)
      const start = b.log.length
      const pose = [room, 4.3, 21.6, 0, 0, 0, 0, 0, 1, 0, 0]
      for (const snack of [[0, -1], [0, 5], [1, 1], [0, 1, 1], [0, 1.1]]) {
        a.send([...pose, ...snack])
      }
      a.send(pose)
      await b.until((p) => p.a?.length === 11)
      expect(b.log.slice(start).filter((p) => p.a && p.a.length > 11).map((p) => p.a?.[12]))
        .toEqual(room === 9 ? [1.1] : [])
    }
  })
})

it('only starts an egg tap after a one-use acceptance by the nearby guest', async () => {
  await session(3, async ([a, b, c]) => {
    const pose = [9, 4.32, 21.59, 0, 0, 0, 0, 0]
    for (const guest of [a, c]) {
      guest.send(pose)
      await guest.until((p) => p.type === 'presence' && p.room === 9)
    }
    b.send(pose)
    const { id } = await a.until((p) => !!p.a)
    expect(id).toBeTruthy()
    a.send({ type: 'egg', op: 'invite', to: id })
    const { nonce } = await b.until((p) => p.op === 'invite')
    expect(nonce).toBeTruthy()
    const accept = { type: 'egg', op: 'accept', nonce }
    c.send(accept)
    b.send({ ...accept, nonce: 'wrong' })
    b.send(pose)
    await a.until((p) => !!p.a)
    expect(a.log.some((p) => p.op === 'start')).toBe(false)
    b.send(accept)
    const started = await Promise.all([a, b].map((g) => g.until((p) => p.op === 'start')))
    expect(started.map((p) => p.mine)).toEqual([true, false])
    b.send(accept)
    b.send(pose)
    await a.until((p) => !!p.a)
    expect(a.log.filter((p) => p.op === 'start')).toHaveLength(1)
    expect(c.log.some((p) => p.type === 'egg')).toBe(false)
  })
})

it('cancels an egg invitation on leaving the counter', async () => {
  await session(2, async ([a, b]) => {
    const pose = [9, 4.32, 21.59, 0, 0, 0, 0, 0]
    a.send(pose)
    await a.until((p) => p.type === 'presence' && p.room === 9)
    b.send(pose)
    const { id } = await a.until((p) => !!p.a)
    a.send({ type: 'egg', op: 'invite', to: id })
    const { nonce } = await b.until((p) => p.op === 'invite')
    b.send([9, 0, 0, 0, 0, 0, 0, 0])
    b.send(pose)
    b.send({ type: 'egg', op: 'accept', nonce })
    await b.move(8)
    expect(b.log.some((p) => p.op === 'start')).toBe(false)
  })
})

it.each([
  [9, 4.32, 23.8],
  [8, 0, 0.9],
])('shares an accepted sikhye toast in room %i only', async (room, x, z) => {
  await session(2, async ([a, b]) => {
    const pose = [room, x, z, 0, 0, 0, 0, 0, 0, 0, 1]
    a.send(pose)
    await a.until((p) => p.type === 'presence' && p.room === room)
    b.send(pose)
    const { id } = await a.until((p) => !!p.a)
    a.send({ type: 'cheers', op: 'invite', to: id })
    const { nonce } = await b.until((p) => p.type === 'cheers' && p.op === 'invite')
    b.send({ type: 'egg', op: 'accept', nonce })
    b.send({ type: 'cheers', op: 'accept', nonce })
    const starts = await Promise.all([a, b].map((c) => c.until((p) => p.op === 'start')))
    expect(starts.map((p) => [p.type, p.mine])).toEqual([['cheers', true], ['cheers', false]])
  })
})

it('gates dashboard data and sums private and public counts across two servers without counting observers', async () => {
  const connect = testBus()
  const store = memoryStore()
  const servers = [createServer(), createServer()]
  const env = {
    VITE_SUPABASE_URL: 'https://stats.invalid',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  }
  const clients: WebSocket[] = []
  const row = { registered: 3, matched: 2, pairs: 1, private: 'not for browser' }
  const request = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (_, init) =>
      new Headers(init?.headers).get('authorization') === 'Bearer valid'
        ? Response.json({ crush: row, reunion: row, future: { registered: 0, matched: 0, pairs: 0 } })
        : new Response(null, { status: 403 }),
    )
  try {
    const hosts = await Promise.all(
      servers.map(async (server) => {
        attachSauna(server, { connect, store }, env)
        server.listen(0, '127.0.0.1')
        await once(server, 'listening')
        const addr = server.address()
        if (!addr || typeof addr === 'string') throw Error()
        return '127.0.0.1:' + addr.port
      }),
    )
    const watch = async (token: string) => {
      const socket = new WebSocket('ws://' + hosts[0] + '/api/sauna?dashboard', {
        origin: 'http://' + hosts[0],
      })
      clients.push(socket)
      await once(socket, 'open')
      socket.send('Bearer ' + token)
      return socket
    }
    const denied = await watch('invalid')
    const spy = vi.fn()
    denied.on('message', spy)
    expect((await once(denied, 'close'))[0]).toBe(4403)
    expect(spy).not.toHaveBeenCalled()
    const people = [new Client(hosts[0]), new Client(hosts[1]), new Client(hosts[1])]
    clients.push(...people.map((p) => p.ws))
    await Promise.all(people.map((p) => once(p.ws, 'open')))
    people[0].send([9, 0, 20, 0, 0, 0, 0, 0])
    people[1].send([-2, 13, 0, 0, 0, 0, 0, 0])
    await people[2].move(11)
    const observer = await watch('valid')
    const read = async () => JSON.parse((await once(observer, 'message'))[0].toString())
    let data = await read()
    if (data.population.total !== 3) data = await read()
    expect(data.population.total).toBe(3)
    expect(data.population.together[13]).toBe(1)
    expect(data.population.together[11]).toBe(1)
    expect(data.population.alone[12]).toBe(1)
    expect(data.stats.reunion.rate).toBe(66.7)
    expect(data.stats.future.rate).toBeNull()
    expect(JSON.stringify(data)).not.toContain('not for browser')
    people[1].ws.close()
    await people[2].move(9)
    data = await read()
    expect(data.population.total).toBe(2)
    expect(data.population.together[9]).toBe(1)
    expect(data.population.alone[12]).toBe(0)
  } finally {
    request.mockRestore()
    clients.forEach((c) => c.terminate())
    servers.forEach((s) => s.close())
  }
}, 12000)

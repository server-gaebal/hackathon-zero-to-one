// @vitest-environment node
import { createServer } from 'node:http'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { expect, it } from 'vitest'
import { attachSauna } from '../../server/sauna'

type Packet = {
  type: string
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
    this.send({ type: 'bath', op, topic: '일과 진로', id })
    return this.until((p) => p.type === 'bath')
  }
  move(room: number) {
    this.send([room, 0, 0, 0, 0, 0, 0, 0])
    return this.until((p) => p.type === 'presence' && p.room === room)
  }
}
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

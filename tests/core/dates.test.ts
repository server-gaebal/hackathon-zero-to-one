// @vitest-environment node
import { once } from 'node:events'
import { createServer } from 'node:http'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { WebSocket } from 'ws'
import { attachDates } from '../../server/dates'
import { attachPlaza } from '../../server/plaza'

const profile = {
  hero: 'sol',
  age: 0,
  style: 1,
  hobby: 2,
  date: 3,
  wantAge: 0,
  wantStyle: -1,
  wantHobby: -1,
  wantDate: -1,
}
const join = { type: 'join', adult: true, profile }
const empty = { type: 'cards', cards: [] }
const sockets: WebSocket[] = []
let server: ReturnType<typeof createServer>
let base: string

beforeEach(async () => {
  server = createServer()
  attachPlaza(server)
  attachDates(server, { perIp: 4, total: 5 })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('No TCP address')
  base = 'ws://127.0.0.1:' + address.port
})

afterEach(async () => {
  for (const client of sockets.splice(0)) client.terminate()
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

async function connect(path = '/api/dates', origin?: string) {
  const socket = new WebSocket(base + path, { origin })
  sockets.push(socket)
  await once(socket, 'open')
  return socket
}
async function receive(socket: WebSocket) {
  return JSON.parse((await once(socket, 'message'))[0].toString())
}
function send(socket: WebSocket, payload: unknown) {
  socket.send(JSON.stringify(payload))
}

it('filters both preferences, exposes only public traits, pairs once and relays only preset phrases', async () => {
  const a = await connect(),
    b = await connect(),
    c = await connect()
  send(a, join)
  expect(await receive(a)).toEqual(empty)
  // c accepts a and b, but they only accept age group 0.
  send(c, { ...join, profile: { ...profile, age: 1, wantAge: -1 } })
  expect(await receive(c)).toEqual(empty)
  send(b, { ...join, profile: { ...profile, hero: 'jun' }, name: 'private', id: 'spoof' })
  const [viewA, viewB] = await Promise.all([receive(a), receive(b)])
  const publicProfile = { hero: 'sol', age: 0, style: 1, hobby: 2, date: 3 }
  expect(viewA).toEqual({
    type: 'cards',
    cards: [{ id: expect.any(String), profile: { ...publicProfile, hero: 'jun' } }],
  })
  expect(viewB).toEqual({ type: 'cards', cards: [{ id: expect.any(String), profile: publicProfile }] })
  const aId = viewB.cards[0].id,
    bId = viewA.cards[0].id
  expect(bId).not.toEqual('spoof')
  send(a, { type: 'like', id: bId })
  const d = await connect()
  send(d, join)
  const [pendingA, pendingB, pendingD] = await Promise.all([a, b, d].map(receive))
  expect(pendingA.cards).toContainEqual(viewA.cards[0])
  expect(pendingB.cards).toContainEqual(viewB.cards[0])
  expect(pendingD.cards).toHaveLength(2)
  send(b, { type: 'like', id: aId })
  expect(await Promise.all([a, b, d].map(receive))).toEqual([
    { type: 'match', ...viewA.cards[0] },
    { type: 'match', ...viewB.cards[0] },
    empty,
  ])
  send(a, { type: 'say', phrase: 3, text: 'private' })
  expect(await receive(b)).toEqual({ type: 'say', phrase: 3 })
  send(a, { type: 'say', phrase: 4 })
  const [left, closed] = await Promise.all([receive(b), once(a, 'close')])
  expect(left).toEqual({ type: 'left' })
  expect(closed[0]).toEqual(1008)
  send(b, join)
  expect((await once(b, 'close'))[0]).toBe(1008)
})

it('retires a passed card on both sides and forgets a disconnected identity', async () => {
  const a = await connect(),
    b = await connect()
  send(a, join)
  await receive(a)
  send(b, join)
  const [view] = await Promise.all([receive(a), receive(b)])
  const id = view.cards[0].id
  send(a, { type: 'pass', id })
  expect(await Promise.all([receive(a), receive(b)])).toEqual([empty, empty])
  b.close()
  await once(b, 'close')
  const fresh = await connect()
  send(fresh, join)
  const next = await receive(a)
  expect(next.cards).toHaveLength(1)
  expect(next.cards[0].id).not.toBe(id)
  fresh.close()
  expect(await receive(a)).toEqual(empty)
})

it('requires adult confirmation and preset-only profiles before entry', async () => {
  for (const message of [
    { ...join, adult: false },
    { ...join, profile: { ...profile, hobby: 4 } },
    { ...join, profile: { ...profile, name: 'private' } },
    { type: 'say', phrase: 0 },
  ]) {
    const client = await connect()
    send(client, message)
    expect((await once(client, 'close'))[0]).toBe(1008)
  }
})

it('isolates upgrade routes, origin checks and capacity from the plaza', async () => {
  await expect(connect('/api/dates', 'https://invalid.example')).rejects.toThrow('403')
  for (let n = 0; n < 4; n++) await connect()
  await expect(connect()).rejects.toThrow('429')
  const plaza = await connect('/api/plaza')
  send(plaza, { place: 'common', x: 0, v: 0, hero: 'sol', pose: 'front', flip: false })
  expect(await receive(plaza)).toEqual([])
})

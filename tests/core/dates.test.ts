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
  const fromA = { to: '그녀에게', text: '같이 산책할까요?🎄' + '눈'.repeat(290) }
  const fromB = { to: '그에게', text: '반가워요!' }
  send(a, { ...join, greeting: { ...fromA, extra: 'private' } })
  expect(await receive(a)).toEqual(empty)
  // c accepts a and b, but they only accept age group 0.
  send(c, { ...join, profile: { ...profile, age: 1, wantAge: -1 } })
  expect(await receive(c)).toEqual(empty)
  send(b, { ...join, profile: { ...profile, hero: 'jun' }, name: 'private', id: 'spoof', greeting: fromB })
  const [viewA, viewB] = await Promise.all([receive(a), receive(b)])
  const publicProfile = { hero: 'sol', age: 0, style: 1, hobby: 2, date: 3 }
  expect(viewA).toEqual({
    type: 'cards',
    cards: [{ id: expect.any(String), profile: { ...publicProfile, hero: 'jun' } }],
  })
  expect(viewB).toEqual({
    type: 'cards',
    cards: [{ id: expect.any(String), profile: publicProfile }],
  })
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
    { type: 'match', ...viewA.cards[0], greeting: fromB },
    { type: 'match', ...viewB.cards[0], greeting: { to: fromA.to, text: '같이 산책', locked: true } },
    empty,
  ])
  send(b, { type: 'previewFullGreeting' })
  expect(await receive(b)).toEqual({ type: 'fullGreeting', greeting: fromA })
  send(a, { type: 'approve' })
  expect(await receive(a)).toEqual({ type: 'waiting' })
  send(a, { type: 'approve' })
  send(b, { type: 'approve' })
  expect(await Promise.all([receive(a), receive(b)])).toEqual([{ type: 'chat' }, { type: 'chat' }])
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
    { ...join, greeting: { to: '그에게', text: '눈'.repeat(301) } },
    { ...join, greeting: { to: '모두에게', text: '안녕' } },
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

it('keeps NOT X exclusions private and applies them to both sides of a mixed lobby', async () => {
  const a = await connect(),
    b = await connect(),
    c = await connect(),
    d = await connect()
  const ideal = { ...profile, mode: 'ideal', contact: 0, wantContact: -1, mbti: 10, wantMbti: 6 }
  const exclude = { ...ideal, mode: 'notX', mbti: 6, wantMbti: 10, wantStyle: 2, wantAge: -1 }
  send(a, { ...join, profile: exclude })
  expect(await receive(a)).toEqual(empty)
  // ENFP is excluded even though the personality differs.
  send(b, { ...join, profile: ideal })
  expect(await receive(b)).toEqual(empty)
  // The excluded personality is enough, even with a different MBTI.
  send(c, { ...join, profile: { ...ideal, mbti: 5, style: 2 } })
  expect(await receive(c)).toEqual(empty)
  send(d, { ...join, profile: { ...ideal, mbti: 5 } })
  const [viewA, viewD] = await Promise.all([receive(a), receive(d)])
  expect(viewA.cards).toHaveLength(1)
  expect(viewA.cards[0].profile.mbti).toBe(5)
  expect(viewD.cards).toEqual([
    {
      id: expect.any(String),
      profile: {
        hero: 'sol',
        age: 0,
        style: 1,
        hobby: 2,
        date: 3,
        contact: 0,
        mbti: 6,
      },
    },
  ])
  send(a, { type: 'like', id: viewA.cards[0].id })
  send(d, { type: 'like', id: viewD.cards[0].id })
  expect(await Promise.all([receive(a), receive(d)])).toEqual([
    { type: 'match', ...viewA.cards[0] },
    { type: 'match', ...viewD.cards[0] },
  ])
})

it('blocks chat while only one participant has approved', async () => {
  const a = await connect(), b = await connect()
  send(a, join)
  await receive(a)
  send(b, join)
  const [first, second] = await Promise.all([receive(a), receive(b)])
  send(a, { type: 'like', id: first.cards[0].id })
  send(b, { type: 'like', id: second.cards[0].id })
  await Promise.all([receive(a), receive(b)])
  send(a, { type: 'approve' })
  expect(await receive(a)).toEqual({ type: 'waiting' })
  send(a, { type: 'say', phrase: 1 })
  expect(await receive(b)).toEqual({ type: 'left' })
})

it('does not reveal a greeting to an unmatched socket', async () => {
  const a = await connect()
  send(a, join)
  await receive(a)
  send(a, { type: 'previewFullGreeting' })
  expect((await once(a, 'close'))[0]).toBe(1008)
})

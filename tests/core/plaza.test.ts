// @vitest-environment node
import { once } from 'node:events'
import { afterEach, describe, expect, it } from 'vitest'
import { WebSocket } from 'ws'
import server from '../../api/plaza'
import { decodeAvatar } from '../../server/plaza'

const base = { hero: 'sol', place: 'common', x: 0, v: 1, pose: 'front', flip: false }
const sockets: WebSocket[] = []
afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.terminate()
  if (server.listening) await new Promise<void>((resolve) => server.close(() => resolve()))
})
describe('plaza', () => {
  it('relays only valid public nicknames', () => {
    expect(decodeAvatar(JSON.stringify({ ...base, nickname: ' 솜눈2 ' }))).toEqual({ ...base, nickname: '솜눈2' })
    for (const nickname of ['눈', '1234', 'abc@email', 'abcdefghijkl', 123]) {
      expect(decodeAvatar(JSON.stringify({ ...base, nickname }))).toEqual(base)
    }
  })
  it('accepts known poses, drops extra fields and rejects invalid data', () => {
    expect(
      decodeAvatar(JSON.stringify({ ...base, pose: 'walk1', id: 'spoof', letter: 'private' })),
    ).toEqual({ ...base, pose: 'walk1' })
    for (const bad of [
      { place: 'unknown' },
      { place: 'post' },
      { place: 'xpost' },
      { hero: 'deer' },
      { pose: 'walk9' },
      { pose: '../x' },
      { flip: 'true' },
      { x: 19 },
      { x: '1' },
      { v: null },
      { v: -12 },
    ])
      expect(decodeAvatar(JSON.stringify({ ...base, ...bad }))).toBeNull()
    expect(decodeAvatar('bad json')).toBeNull()
  })
  it('joins, moves, switches rooms and removes disconnected avatars', async () => {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('No TCP address')
    const url = 'ws://127.0.0.1:' + address.port + '/api/plaza'
    const connect = async () => {
      const socket = new WebSocket(url)
      sockets.push(socket)
      await once(socket, 'open')
      return socket
    }
    const receive = async (socket: WebSocket) =>
      JSON.parse((await once(socket, 'message'))[0].toString())
    const home = await connect()
    const rejected = once(home, 'close')
    home.send(JSON.stringify({ ...base, place: 'post' }))
    expect((await rejected)[0]).toBe(1008)

    const a = await connect()
    const b = await connect()
    const c = await connect()
    const d = await connect()
    const camp = { ...base, place: 'camp' }
    const snow = { ...base, place: 'snow' }
    a.send(JSON.stringify(base))
    expect(await receive(a)).toEqual([])
    c.send(JSON.stringify(camp))
    expect(await receive(c)).toEqual([])
    d.send(JSON.stringify(snow))
    expect(await receive(d)).toEqual([])
    const joined = Promise.all([receive(a), receive(b)])
    b.send(JSON.stringify({ ...base, id: 'fake' }))
    const [first, second] = await joined
    expect(first).toEqual([{ id: expect.any(String), ...base }])
    expect(first[0].id).not.toBe('fake')
    expect(second[0].id).not.toBe(first[0].id)
    const moved = Promise.all([receive(a), receive(b)])
    b.send(JSON.stringify({ ...base, x: 4 }))
    expect(await moved).toEqual([[{ ...first[0], x: 4 }], second])
    const switched = Promise.all([receive(a), receive(b), receive(c)])
    b.send(JSON.stringify(camp))
    const switchedViews = await switched
    expect(switchedViews).toEqual([
      [],
      [{ ...camp, id: expect.any(String) }],
      [{ ...camp, id: first[0].id }],
    ])
    const reunited = Promise.all([receive(a), receive(b), receive(c)])
    a.send(JSON.stringify({ ...camp, x: -1 }))
    const views = await reunited
    expect(views.map(rows => rows.map((row: { hero: string; x: number }) => row.x))).toEqual([
      [0, 0], [-1, 0], [-1, 0],
    ])
    expect(views[1][1].id).toBe(switchedViews[1][0].id)
    expect(views[2][1].id).toBe(first[0].id)
    const separated = Promise.all([receive(a), receive(b), receive(c)])
    a.send(JSON.stringify(base))
    await separated
    const removed = receive(c)
    b.close()
    expect(await removed).toEqual([])

    // Neither the common room nor the camp should be present in the snow field.
    const snowViews = Promise.all([receive(c), receive(d)])
    c.send(JSON.stringify({ ...snow, x: 2 }))
    expect(await snowViews).toEqual([
      [{ ...snow, id: expect.any(String) }],
      [{ ...snow, x: 2, id: switchedViews[1][0].id }],
    ])
  })
})

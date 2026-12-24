import type { Server } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import { WebSocketServer, WebSocket } from 'ws'
import { clientIp, perMinute } from './request-limits.js'
import { postcards } from './sauna-cards.js'

const roof = 10
const capacity = 8
type Bath = { id: string; topic: string; number: number }
const topics = ['연애', '인간관계', '일과 진로', '가족', '마음 건강', '자유 고민']

class Visitor extends WebSocket {
  bath?: Bath
  seat = -1
  get scope() {
    return this.bath?.id ?? this.room
  }
  room = -2
  alias = ''
  ip = ''
}
export function attachSauna(server: Server | Http2SecureServer) {
  const letters = postcards()
  const ws = new WebSocketServer({ noServer: true, WebSocket: Visitor, maxPayload: 4096 })
  const upgrades = perMinute(90),
    requests = perMinute(120),
    writes = perMinute(18)
  server.on('upgrade', (req, socket, head) => {
    if (req.url?.split('?')[0] !== '/api/sauna') return
    const { origin, host } = req.headers
    const ip = clientIp(req)
    const local = !process.env.VERCEL && origin === 'http://' + host
    if (!host || (!local && origin !== 'https://' + host)) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    if (
      upgrades(ip) ||
      ws.clients.size >= 96 ||
      [...ws.clients].filter((c) => c.ip === ip).length >= 24
    ) {
      socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n')
      return
    }
    ws.handleUpgrade(req, socket, head, (peer) => {
      peer.ip = ip
      ws.emit('connection', peer, req)
    })
  })
  server.once('close', () => {
    for (const s of ws.clients) s.terminate()
    ws.close()
  })
  function validExtras(a: unknown) {
    return (
      Array.isArray(a) && a.length === 2 && a.every((n) => Number.isInteger(n) && n >= 0 && n <= 8)
    )
  }
  let seq = 0
  function deliver(peer: Visitor, packet: unknown) {
    if (peer.readyState === 1 && peer.bufferedAmount < 16384) peer.send(JSON.stringify(packet))
  }
  let serial = 0
  const management = perMinute(90)
  function online() {
    return [...ws.clients].filter((p) => p.readyState === 1 && p.room >= -1)
  }
  function members(scope: string | number) {
    return online().filter((p) => p.scope === scope)
  }
  function presence() {
    const people = online()
    const counts = new Map<string | number, number>()
    let global = 0
    for (const p of people) {
      if (!p.bath) global++
      counts.set(p.scope, (counts.get(p.scope) ?? 0) + 1)
    }
    for (const p of people) {
      const count = counts.get(p.scope)
      deliver(p, {
        type: 'presence',
        count: p.bath ? count : global,
        local: count,
        room: p.room,
        alias: p.alias,
      })
    }
  }
  // A bath exists only while at least one connected guest holds a seat.
  function list() {
    const active = new Map<string, Bath & { count: number }>()
    for (const { bath } of online()) {
      if (!bath) continue
      const entry = active.get(bath.id) ?? { ...bath, count: 0 }
      entry.count++
      active.set(bath.id, entry)
    }
    return [...active.values()]
  }
  ws.on('connection', (s) => {
    s.on('error', () => s.terminate())
    let start = Date.now(),
      frames = 0
    const id = ++seq
    s.alias =
      ['유자', '새싹', '삐약', '달빛', '벚꽃', '식혜', '노을', '구름'][id % 8] +
      ' ' +
      String(id).padStart(2, '0')
    s.room = -2
    let recent: number[] = []
    function move(room: number, bath?: Bath, seat = -1) {
      const old = s.scope
      s.room = room
      s.bath = bath
      s.seat = seat
      if (old !== -2) for (const p of members(old)) deliver(p, { id, gone: true })
      presence()
    }
    function leave() {
      if (s.room !== -2) move(-2)
    }
    s.on('message', async (raw, binary) => {
      if (Date.now() - start > 1000) {
        start = Date.now()
        frames = 0
      }
      if (++frames > 60) return s.close(1008)
      if (binary) return
      let a
      try {
        a = JSON.parse(raw.toString())
      } catch {
        return
      }
      if (a?.type === 'bath') {
        if (a.op === 'leave') {
          if (s.bath) leave()
          return
        }
        const fail = (error: string) => deliver(s, { type: 'bath', error })
        if (management(s.ip)) return fail('잠시 후 다시 시도해 주세요.')
        if (a.op === 'list') return deliver(s, { type: 'bath', rooms: list() })
        if (s.bath) return fail('이미 고민방에 참여하고 있어요.')
        let bath: Bath | undefined
        if (a.op === 'create' && topics.includes(a.topic)) {
          bath = { id: crypto.randomUUID(), topic: a.topic, number: ++serial }
        } else if (a.op === 'join' && typeof a.id === 'string') {
          bath = members(a.id)[0]?.bath
        }
        if (!bath) return fail('종료된 방이에요. 목록을 새로고침해 주세요.')
        const seats = new Set(members(bath.id).map((p) => p.seat))
        if (seats.size >= capacity) return fail('여덟 자리가 모두 찼어요.')
        let seat = 0
        while (seats.has(seat)) seat++
        deliver(s, { type: 'bath', joined: bath, seat })
        move(roof, bath, seat)
        return
      }
      if (a?.type === 'postcard' && Number.isSafeInteger(a.request)) {
        let result
        try {
          result =
            requests(s.ip) || (a.op !== 'list' && writes(s.ip))
              ? { error: '잠시 후 다시 시도해 주세요.' }
              : await letters(a, s.room === 9)
        } catch {
          result = { error: '엽서를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.' }
        }
        deliver(s, { type: 'postcard', request: a.request, ...result })
        if ('changed' in result && result.changed)
          for (const p of members(9)) if (p !== s) deliver(p, { type: 'refreshCards' })
        return
      }
      if (a?.type === 'chat' || a?.type === 'look') {
        const local = a.channel === 'room'
        if (s.room === -2 || (local ? a.room !== s.room : a.channel !== 'global' || s.bath)) return
        const look = a.type === 'look'
        if (
          look &&
          (!Number.isInteger(a.shirt) ||
            a.shirt < 0 ||
            a.shirt > 4 ||
            !Number.isInteger(a.towel) ||
            a.towel < 0 ||
            a.towel > 5 ||
            (a.accessories !== undefined && !validExtras(a.accessories)))
        )
          return
        if (typeof a.text !== 'string') return
        const text = a.text.replace(/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]+/gu, ' ').trim()
        if ((!look && !text) || text.length > 120) return
        const now = Date.now()
        recent = recent.filter((t) => now - t < 5000)
        if (recent.length >= 5) return deliver(s, { type: 'slow', room: s.room })
        recent.push(now)
        for (const p of local ? members(s.scope) : online().filter((peer) => !peer.bath))
          deliver(p, {
            type: a.type,
            channel: a.channel,
            room: s.room,
            id,
            alias: s.alias,
            text,
            mine: p === s,
            ...(look
              ? { shirt: a.shirt, towel: a.towel, accessories: a.accessories ?? [0, 0] }
              : {}),
          })
        return
      }
      if (
        !Array.isArray(a) ||
        (a.length !== 8 && !validExtras(a.slice(8))) ||
        !a.every((n) => Number.isFinite(n) && Math.abs(n) < 100)
      )
        return
      if (
        !Number.isInteger(a[4]) ||
        a[4] < 0 ||
        a[4] > 4 ||
        !Number.isInteger(a[5]) ||
        a[5] < 0 ||
        a[5] > 5
      )
        return
      const room = a[0]
      if (!Number.isInteger(room) || room < -2 || room > roof) return
      // Only an explicit admission can change roof membership. Ignore queued pre-join frames.
      if (s.bath ? room !== roof : room === roof) return
      if (room !== s.room) move(room)
      if (room === -2) return
      for (const peer of members(s.scope)) if (peer !== s) deliver(peer, { id, a })
    })
    s.on('close', leave)
  })
}

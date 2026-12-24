import type { Server } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import { WebSocketServer, WebSocket } from 'ws'
import { clientIp, perMinute } from './request-limits.js'
import { postcards } from './sauna-cards.js'

class Visitor extends WebSocket {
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
  function members(room: number) {
    return [...ws.clients].filter((p) => p.readyState === 1 && p.room === room && room >= -1)
  }
  function publicPeers() {
    return [...ws.clients].filter((p) => p.readyState === 1 && p.room >= -1)
  }
  function presence() {
    const people = publicPeers()
    for (const peer of people)
      deliver(peer, { type: 'presence', count: people.length, alias: peer.alias })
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
    function leave() {
      const old = s.room
      s.room = -2
      if (old === -2) return
      for (const p of members(old)) deliver(p, { id, gone: true })
      presence()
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
        if (s.room === -2 || a.channel !== 'global') return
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
        for (const p of publicPeers())
          deliver(p, {
            type: a.type,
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
      if (!Number.isInteger(room) || room < -2 || room > 9) return
      if (room !== s.room) {
        const old = s.room
        s.room = room
        if (old >= -1) for (const p of members(old)) deliver(p, { id, gone: true })
        if (old === -2 || room === -2) presence()
      }
      if (room === -2) return
      for (const peer of members(room)) if (peer !== s) deliver(peer, { id, a })
    })
    s.on('close', leave)
  })
}

import type { Server } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import { WebSocketServer, WebSocket } from 'ws'
import { clientIp, perMinute } from './request-limits.js'
import { report } from './sauna-reports.js'
import { postcards } from './sauna-cards.js'

import { directory, blobStore, memoryStore, type Store, type Bath } from './sauna-directory.js'
import { realtime, type Connect, type Scope } from './sauna-relay.js'
import { population, serveDashboard, serveMonitor, type DashboardEnv } from './sauna-dashboard.js'
import { network } from './sauna-network.js'

const roof = 10
const topics = ['연애', '인간관계', '일과 진로', '가족', '마음 건강', '자유 고민']

function atSnack(kind: unknown, a?: number[]) {
  if (!a || a[6] || a[11] || a[12]) return false
  if (a[0] === 8) return kind === 'cheers' && Math.hypot(a[1], a[2] + 1) <= 2.7
  return a[0] === 9 && Math.hypot(a[1] - 4.32, a[2] - (kind === 'cheers' ? 23.8 : 21.59)) <= 1.65
}

class Visitor extends WebSocket {
  bath?: Bath
  guest = crypto.randomUUID()
  lease = ''
  until = 0
  busy = false
  evidence = new Map<string, Record<string, unknown>>()
  blocked = new Set<string>()
  evict?: () => void
  snackInvite?: { type: 'egg' | 'cheers'; from: string; nonce: string; until: number }
  snackCooldown = 0
  pose?: number[]
  get scope() {
    return this.bath?.id ?? this.room
  }
  soloArea?: number
  room = -2
  alias = ''
  ip = ''
}
export function attachSauna(
  server: Server | Http2SecureServer,
  options?: { connect: Connect; store: Store },
  dashboardEnv: DashboardEnv = process.env as DashboardEnv,
) {
  const shared = process.env.VERCEL_ENV === 'production' || process.env.XAUNA_SHARED === '1'
  const registry = directory(options?.store ?? (shared ? blobStore : memoryStore()))
  const guests = () => online().map((p) => ({ id: p.guest, scope: p.scope, a: p.pose }))
  const bridge = network(
    options?.connect ?? (shared ? realtime() : undefined),
    guests,
    presence,
    dispatch,
    () => {
      const solo = Array<number>(14).fill(0)
      for (const p of ws.clients)
        if (p.readyState === 1 && p.room === -2 && p.soloArea !== undefined) solo[p.soloArea]++
      return solo
    },
  )
  function dispatch(scope: Scope | null, packet: Record<string, unknown>, sender?: Visitor) {
    if (packet.type === 'evict') {
      for (const p of online()) if (p.scope === scope && p.lease === packet.lease) p.evict?.()
      return
    }
    for (const p of scope === null ? online().filter((p) => !p.bath) : members(scope)) {
      if (packet.type === 'egg' || packet.type === 'cheers') {
        if (p.guest !== packet.to && p.guest !== packet.from) continue
        if (packet.op === 'invite') {
          if (p.guest !== packet.to || p.snackCooldown > Date.now() || !atSnack(packet.type, p.pose)) continue
          p.snackCooldown = Date.now() + 10000
          p.snackInvite = { type: packet.type, from: String(packet.from), nonce: String(packet.nonce), until: p.snackCooldown }
        }
        deliver(p, { ...packet, mine: p.guest === packet.from })
        continue
      }
      if (packet.type === 'chat' || packet.type === 'look') {
        if (p === sender) {
          deliver(p, { ...packet, mine: true })
          continue
        }
        const ref = crypto.randomUUID()
        p.evidence.set(ref, { ...packet, scope })
        if (p.evidence.size > 120) p.evidence.delete(p.evidence.keys().next().value!)
        deliver(p, { ...packet, ref })
      } else deliver(p, packet)
    }
  }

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
    bridge.close()
    clearInterval(leases)
    ws.close()
  })
  function validExtras(a: unknown) {
    return (
      Array.isArray(a) && a.length === 2 && a.every((n) => Number.isInteger(n) && n >= 0 && n <= 8)
    )
  }
  let renewing = false
  const leases = setInterval(async () => {
    const seated = [...ws.clients].filter((p) => p.bath && p.readyState === 1)
    for (const p of seated) if (p.until <= Date.now()) p.terminate()
    if (renewing || !seated.some((p) => p.until - Date.now() < 35000)) return
    renewing = true
    const pending = seated.map((p) => ({ p, lease: p.lease }))
    try {
      const next = await registry.renew(new Set(pending.map((pair) => pair.lease)))
      for (const { p, lease } of pending)
        if (p.lease === lease) {
          p.until = next.get(lease) ?? 0
          if (!p.until) p.terminate()
        }
    } catch {
      /* Retry until the current reservation expires. */
    } finally {
      renewing = false
    }
  }, 2000)
  leases.unref()
  function deliver(peer: Visitor, packet: unknown) {
    if (peer.readyState === 1 && peer.bufferedAmount < 16384) peer.send(JSON.stringify(packet))
  }

  const management = perMinute(90)
  function online() {
    return [...ws.clients].filter(
      (p) => p.readyState === 1 && p.room >= -1 && (!p.bath || p.until > Date.now()),
    )
  }
  function members(scope: string | number) {
    return online().filter((p) => p.scope === scope)
  }
  function presence() {
    const people = online()
    const counts = new Map<string | number, number>()
    let global = 0
    for (const p of [...people, ...bridge.others()]) {
      if (typeof p.scope === 'number') global++
      counts.set(p.scope, (counts.get(p.scope) ?? 0) + 1)
    }
    for (const p of people) {
      const count = counts.get(p.scope)
      deliver(p, {
        type: 'presence',
        count: bridge.ready() ? (p.bath ? count : global) : 0,
        local: bridge.ready() ? count : 0,
        linked: !!(shared || options?.connect) && bridge.ready(),
        room: p.room,
        alias: p.alias,
      })
    }
  }
  function release(lease: string) {
    if (lease)
      void registry.release(lease).catch(() => {
        /* orphaned reservations expire */
      })
  }
  ws.on('connection', (s, req) => {
    s.on('error', () => s.terminate())
    let start = Date.now(),
      frames = 0
    bridge.open()
    if (req.url === '/api/sauna?dashboard' || req.url === '/api/sauna?monitor') {
      s.once('close', () => { if (!ws.clients.size) bridge.close() })
      const serve = req.url.endsWith('?monitor') ? serveMonitor : serveDashboard
      return serve(s, dashboardEnv, () => bridge.ready()
        ? population([...guests(), ...bridge.others()], bridge.solo()) : null)
    }
    const id = s.guest
    const code = parseInt(id.slice(0, 6), 16)
    s.alias =
      ['유자', '새싹', '삐약', '달빛', '벚꽃', '식혜', '노을', '구름'][code % 8] +
      ' ' +
      String(code % 1000).padStart(3, '0')
    s.room = -2
    let recent: number[] = []
    function move(room: number, bath?: Bath) {
      const old = s.scope
      s.soloArea = undefined
      s.room = room
      s.bath = bath
      s.snackInvite = undefined
      s.pose = undefined
      if (old !== -2) for (const p of members(old)) deliver(p, { id, gone: true })
      presence()
      bridge.update()
    }
    function leave() {
      release(s.lease)
      s.lease = ''
      if (s.room !== -2) move(-2)
    }
    s.evict = () => {
      if (!s.bath) return
      s.blocked.add(s.bath.id)
      s.lease = ''
      move(-2)
      deliver(s, { type: 'bath', kicked: true })
    }
    s.on('message', async (raw, binary) => {
      if (Date.now() - start > 1000) {
        start = Date.now()
        frames = 0
      }
      if (++frames > 60) return s.close(1008)
      if (binary) return
      if (s.bath && s.until <= Date.now()) return s.terminate()
      let a
      try {
        a = JSON.parse(raw.toString())
      } catch {
        return
      }
      if (a?.type === 'egg' || a?.type === 'cheers') {
        const here = s.pose
        if (!here || !atSnack(a.type, here)) return
        const near = (peer: string) => {
          const there = members(s.room).find(p => p.guest === peer)?.pose ??
            bridge.others().find(p => p.id === peer && p.scope === s.room)?.a
          return there && atSnack(a.type, there) && Math.hypot(here[1] - there[1], here[2] - there[2]) <= 2.2
        }
        let packet
        if (a.op === 'invite') {
          if (s.snackCooldown > Date.now() || typeof a.to !== 'string' || a.to === id || !near(a.to)) return
          s.snackCooldown = Date.now() + 10000
          packet = { type: a.type, op: 'invite', from: id, to: a.to, alias: s.alias, nonce: crypto.randomUUID() }
        } else {
          const invite = s.snackInvite
          if (!invite || invite.type !== a.type || invite.nonce !== a.nonce || !['accept', 'decline'].includes(a.op)) return
          s.snackInvite = undefined
          if (invite.until <= Date.now() || !near(invite.from)) return
          packet = { type: a.type, op: a.op === 'accept' ? 'start' : 'decline', from: invite.from, to: id, nonce: invite.nonce }
        }
        const room = s.room
        if (await bridge.message(room, packet)) dispatch(room, packet)
        return
      }
      if (a?.type === 'report') {
        const m = s.evidence.get(a.ref)
        if (!m || writes(s.ip))
          return deliver(s, {
            type: 'report',
            error: '신고할 수 없어요. 잠시 후 다시 시도해 주세요.',
          })
        s.evidence.delete(a.ref)
        try {
          await report({
            kind: String(m.type),
            target: String(m.messageId),
            scope: m.scope as Scope | null,
            body: String(m.text),
            alias: String(m.alias),
            sent: Number(m.sent),
            outfit: m.type === 'look' ? [m.shirt, m.towel, m.accessories] : undefined,
          })
          deliver(s, { type: 'report', ref: a.ref })
        } catch {
          s.evidence.set(a.ref, m)
          deliver(s, { type: 'report', error: '신고를 저장하지 못했어요. 다시 시도해 주세요.' })
        }
        return
      }
      if (a?.type === 'bath') {
        if (a.op === 'leave') {
          if (s.bath) leave()
          return
        }
        const fail = (error: string) => deliver(s, { type: 'bath', error })
        if (management(s.ip)) return fail('잠시 후 다시 시도해 주세요.')
        if (!bridge.ready()) return fail('연결 중이에요. 잠시 후 새로고침해 주세요.')
        if (s.busy) return fail('입장을 처리 중이에요.')
        s.busy = true
        try {
          if (a.op === 'list') return deliver(s, { type: 'bath', rooms: await registry.list() })
          if (s.bath && (a.op === 'members' || a.op === 'kick')) {
            const scope = s.bath.id,
              current = s.lease
            if (a.op === 'kick') {
              if (typeof a.peer !== 'string') return fail('참여자를 선택해 주세요.')
              const lease = await registry.kick(current, a.peer)
              if (!lease) return fail('방장만 다른 참여자를 내보낼 수 있어요.')
              const event = { type: 'evict', lease }
              dispatch(scope, event)
              await bridge.message(scope, event)
            }
            const roster = await registry.roster(current)
            if (s.lease === current)
              deliver(s, { type: 'bath', roster: roster ?? [], removed: a.op === 'kick' })
            return
          }
          if (a.op === 'join' && s.blocked.has(a.id))
            return fail('방장이 내보낸 방에는 다시 입장할 수 없어요.')
          if (s.bath) return fail('이미 고민방에 참여하고 있어요.')
          const title =
            typeof a.title === 'string'
              ? a.title.replace(/[\p{Cc}\p{Cf}\s\u3164\u2800\u115f\u1160]+/gu, ' ').trim()
              : ''
          if (a.op === 'create' && (!title || title.length > 32))
            return fail('방 제목을 1~32자로 적어 주세요.')
          const request =
            a.op === 'create' && topics.includes(a.topic)
              ? { topic: a.topic, title }
              : a.op === 'join' && typeof a.id === 'string'
                ? { id: a.id }
                : null
          if (!request) return fail('방을 확인해 주세요.')
          const lease = crypto.randomUUID()
          const result = await registry.claim(lease, request, { peer: id, alias: s.alias })
          if (typeof result === 'string') return fail(result)
          if (s.readyState !== 1 || !bridge.ready()) {
            release(lease)
            return fail('연결을 확인해 주세요.')
          }
          s.lease = lease
          s.until = result.seat.until
          deliver(s, { type: 'bath', joined: result.bath, seat: result.seat.index })
          move(roof, result.bath)
        } catch {
          fail('방 목록을 갱신하지 못했어요. 다시 시도해 주세요.')
        } finally {
          s.busy = false
        }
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
        const scope = local ? s.scope : null
        const packet = {
          type: a.type,
          messageId: crypto.randomUUID(),
          sent: now,
          channel: a.channel,
          room: s.room,
          id,
          alias: s.alias,
          text,
          mine: false,
          ...(look ? { shirt: a.shirt, towel: a.towel, accessories: a.accessories ?? [0, 0] } : {}),
        }
        if (await bridge.message(scope, packet)) dispatch(scope, packet, s)
        else deliver(s, { type: 'chatError', room: s.room })
        return
      }
      if (
        !Array.isArray(a) ||
        ![8, 10, 11, 12, 13].includes(a.length) ||
        (a.length >= 10 && !validExtras(a.slice(8, 10))) ||
        (a.length >= 11 && a[10] !== 0 && a[10] !== 1) ||
        // Preserve the avatar style at index 10. Optional trailing times are in seconds.
        (a.length === 12 && ((a[0] !== 8 && a[0] !== 9) || a[11] <= 0 || a[11] > 3)) ||
        (a.length === 13 && (a[0] !== 9 || a[11] !== 0 || a[12] <= 0 || a[12] > 4.35)) ||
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
      if (!Number.isInteger(room) || room < -2 || (room > roof && room !== 11 && room !== 12)) return
      // Only an explicit admission can change roof membership. Ignore queued pre-join frames.
      if (s.bath ? room !== roof : room === roof) return
      if (room !== s.room) move(room)
      if (room === -2) {
        // Solo clients send one area code, never position or identity, to the counters.
        const location = a[1] - 1
        const next = Number.isInteger(location) && location >= 0 && location <= 13 && location !== roof
          ? location : undefined
        if (s.soloArea !== next) {
          s.soloArea = next
          bridge.update()
        }
        return
      }
      if (s.snackInvite && !atSnack(s.snackInvite.type, a)) s.snackInvite = undefined
      s.pose = a
      for (const peer of members(s.scope)) if (peer !== s) deliver(peer, { id, a })
    })
    s.on('close', () => {
      leave()
      if (s.soloArea !== undefined) bridge.update()
      if (!ws.clients.size) bridge.close()
    })
  })
}

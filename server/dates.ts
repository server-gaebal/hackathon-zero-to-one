import { randomUUID } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import type { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer } from 'ws'
import { characters, previewLimit, compatible, parseGreeting, parseProfile, type DateProfile, type Greeting } from '../src/village/dateModel.js'
import { clientIp, perMinute } from './request-limits.js'

type Member = {
  socket: WebSocket
  id: string
  profile: DateProfile
  greeting?: Greeting
  liked: Set<string>
  passed: Set<string>
  partner?: Member
  approved?: boolean
  lastIds?: string
}

function card({ id, profile }: Member) {
  const { hero, age, style, hobby, date, contact, mbti } = profile
  return {
    id,
    profile: {
      hero,
      age,
      style,
      hobby,
      date,
      ...(contact >= 0 && { contact }),
      ...(mbti >= 0 && { mbti }),
    },
  }
}

function introduction(member: Member) {
  const greeting = member.greeting
  const parts = greeting && characters(greeting.text)
  if (!greeting || !parts || parts.length <= previewLimit) return { ...card(member), greeting }
  return {
    ...card(member),
    greeting: { to: greeting.to, text: parts.slice(0, previewLimit).join(''), locked: true },
  }
}

function available(a: Member, b: Member) {
  return (
    a !== b &&
    !a.partner &&
    !b.partner &&
    a.socket.readyState === WebSocket.OPEN &&
    b.socket.readyState === WebSocket.OPEN &&
    !a.passed.has(b.id) &&
    !b.passed.has(a.id) &&
    compatible(a.profile, b.profile)
  )
}

function send(member: Member, message: string) {
  const socket = member.socket
  if (socket.readyState !== WebSocket.OPEN) return
  if (socket.bufferedAmount > 65536) return socket.terminate()
  socket.send(message)
}

// Volatile per-instance lobby. Server-issued IDs last only for the current socket.
export function attachDates(
  server: Server | Http2SecureServer,
  capacity = { perIp: 24, total: 96 },
) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 24576 })
  const active = new Map<string, number>()
  const retryUpgrade = perMinute(120)
  const members = new Map<string, Member>()
  let timer: NodeJS.Timeout | undefined

  function refresh() {
    timer ??= setTimeout(() => {
      timer = undefined
      const lobby = [...members.values()].filter((member) => !member.partner)
      for (const member of lobby) {
        const candidates = lobby.filter((other) => available(member, other))
        // Profiles cannot change within a session. Only cache the ID order.
        const ids = candidates.map((other) => other.id).join(',')
        if (ids !== member.lastIds) {
          member.lastIds = ids
          send(member, JSON.stringify({ type: 'cards', cards: candidates.map(card) }))
        }
      }
    }, 50)
  }

  function remove(member: Member) {
    members.delete(member.id)
    for (const other of members.values()) {
      other.liked.delete(member.id)
      other.passed.delete(member.id)
    }
  }

  function connected(socket: WebSocket, ip: string) {
    active.set(ip, (active.get(ip) ?? 0) + 1)
    const id = randomUUID()
    let alive = true
    const heartbeat = setInterval(() => {
      if (!alive) return socket.terminate()
      alive = false
      socket.ping()
    }, 25000)
    heartbeat.unref()
    socket.on('pong', () => {
      alive = true
    })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearInterval(heartbeat)
      const remaining = (active.get(ip) ?? 1) - 1
      if (remaining > 0) active.set(ip, remaining)
      else active.delete(ip)
      const member = members.get(id)
      if (!member) return
      remove(member)
      if (member.partner) {
        // Do not silently put either participant back in the lobby.
        remove(member.partner)
        send(member.partner, JSON.stringify({ type: 'left' }))
      } else refresh()
    })

    let since = Date.now()
    let count = 0
    let joined = false
    socket.on('message', (data, binary) => {
      if (socket.readyState !== WebSocket.OPEN) return
      if (Date.now() - since >= 1000) {
        count = 0
        since = Date.now()
      }
      if (++count > 40) return socket.close(1008, 'Too many updates')
      const reject = () => socket.close(1008, 'Invalid action')
      if (binary) return reject()
      let message
      try {
        message = JSON.parse(data.toString())
      } catch {
        return reject()
      }
      if (!message || typeof message !== 'object') return reject()
      if (message.type === 'join') {
        const profile = parseProfile(message.profile)
        const greeting = parseGreeting(message.greeting)
        if (greeting === null || joined || message.adult !== true || !profile) return reject()
        joined = true
        members.set(id, { socket, id, profile, greeting, liked: new Set(), passed: new Set() })
        refresh()
        return
      }

      const member = members.get(id)
      if (!member) return reject()
      // Demo only. Never treat a client action as proof of a payment.
      if (message.type === 'previewFullGreeting') {
        const partner = member.partner
        if (!partner || partner.partner !== member || !partner.greeting ||
          partner.socket.readyState !== WebSocket.OPEN) return reject()
        send(member, JSON.stringify({ type: 'fullGreeting', greeting: partner.greeting }))
        return
      }
      if (message.type === 'approve') {
        const partner = member.partner
        if (!partner || partner.partner !== member || partner.socket.readyState !== WebSocket.OPEN)
          return reject()
        if (member.approved) return
        member.approved = true
        if (!partner.approved) return send(member, JSON.stringify({ type: 'waiting' }))
        const chat = JSON.stringify({ type: 'chat' })
        send(member, chat)
        send(partner, chat)
        return
      }
      if (message.type === 'say') {
        const phrase = message.phrase
        if (!member.approved || !member.partner?.approved || !Number.isInteger(phrase) || phrase < 0 || phrase > 3)
          return reject()
        send(member.partner, JSON.stringify({ type: 'say', phrase }))
        return
      }
      if ((message.type !== 'like' && message.type !== 'pass') || typeof message.id !== 'string') {
        return reject()
      }
      const other = members.get(message.id)
      // Stale cards can race another match, a pass, or a disconnect.
      if (!other || !available(member, other)) return
      if (message.type === 'pass') {
        member.passed.add(other.id)
        member.liked.delete(other.id)
        other.liked.delete(id)
        refresh()
      } else if (other.liked.has(id)) {
        for (const participant of [member, other]) {
          participant.lastIds = undefined
          participant.liked.clear()
          participant.passed.clear()
        }
        member.partner = other
        other.partner = member
        send(member, JSON.stringify({ type: 'match', ...introduction(other) }))
        send(other, JSON.stringify({ type: 'match', ...introduction(member) }))
        refresh()
      } else {
        member.liked.add(other.id)
      }
    })
  }

  function upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
    if (request.url?.split('?')[0] !== '/api/dates') return
    const { origin, host } = request.headers
    const local = process.env.VERCEL !== '1'
    if (
      !host ||
      !(origin === 'https://' + host || (local && (!origin || origin === 'http://' + host)))
    ) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    const ip = clientIp(request)
    const retry = retryUpgrade(ip)
    if (
      retry ||
      sockets.clients.size >= capacity.total ||
      (active.get(ip) ?? 0) >= capacity.perIp
    ) {
      socket.end(
        'HTTP/1.1 429 Too Many Requests\r\nRetry-After: ' +
          (retry || 5) +
          '\r\nConnection: close\r\n\r\n',
      )
      return
    }
    sockets.handleUpgrade(request, socket, head, (client) => connected(client, ip))
  }
  server.on('upgrade', upgrade)
  server.once('close', () => {
    server.off('upgrade', upgrade)
    clearTimeout(timer)
    for (const client of sockets.clients) client.terminate()
    sockets.close()
  })
}

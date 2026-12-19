import { randomUUID } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import type { Duplex } from 'node:stream'
import { WebSocketServer, WebSocket } from 'ws'

type Avatar = {
  place: 'post' | 'common' | 'camp'
  x: number
  v: number
  pose: string
  flip: boolean
  hero: 'sol' | 'jun'
}

export function decodeAvatar(text: string): Avatar | null {
  let value
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  if (!value || typeof value !== 'object') return null
  const { place, x, v, pose, flip, hero } = value
  if (place !== 'post' && place !== 'camp' && place !== 'common') return null
  if (hero !== 'jun' && hero !== 'sol') return null
  if (!Number.isFinite(x) || Math.abs(x) > 12 || !Number.isFinite(v) || v < -6 || v > 10) return null
  if (
    typeof flip !== 'boolean' ||
    typeof pose !== 'string' ||
    !/^(front|blink|wave|(side|walk|back)[012])$/.test(pose)
  )
    return null
  return { place, x, v, pose, flip, hero }
}

// Each instance owns ephemeral positions only. No identity or letter data is relayed.
export function attachPlaza(server: Server | Http2SecureServer) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 512 })
  type Member = { place: Avatar['place']; row: string }
  const members = new Map<WebSocket, Member>()
  const dirty = new Set<Avatar['place']>()
  let timer: NodeJS.Timeout | undefined

  function broadcast(place: Avatar['place']) {
    dirty.delete(place)
    const room = Array.from(members).filter(([, p]) => p.place === place)
    // Join once, then omit the recipient's row without filtering the room per client.
    const payload = room.map(([, member]) => member.row).join(',')
    let offset = 0
    room.forEach(([client, member]) => {
      const start = offset
      const end = start + member.row.length
      offset = end + 1
      if (client.readyState !== WebSocket.OPEN) return
      if (client.bufferedAmount > 65536) {
        client.terminate()
        return
      }
      const others = start === 0 ? payload.slice(end + 1) : payload.slice(0, start - 1) + payload.slice(end)
      client.send('[' + others + ']')
    })
  }
  function connected(client: WebSocket) {
    const id = randomUUID()
    let alive = true
    const heartbeat = setInterval(() => {
      if (!alive) {
        client.terminate()
        return
      }
      alive = false
      client.ping()
    }, 25000)
    heartbeat.unref()
    client.on('pong', () => {
      alive = true
    })
    client.on('error', () => client.terminate())
    client.on('close', () => {
      clearInterval(heartbeat)
      const old = members.get(client)
      members.delete(client)
      if (old) broadcast(old.place)
    })
    let since = Date.now(),
      count = 0
    client.on('message', (data, binary) => {
      if (client.readyState !== WebSocket.OPEN) return
      if (Date.now() - since >= 1000) {
        count = 0
        since = Date.now()
      }
      if (++count > 40) {
        client.close(1008, 'Too many updates')
        return
      }
      const player = binary ? null : decodeAvatar(data.toString())
      if (!player) {
        client.close(1008, 'Invalid avatar')
        return
      }
      const old = members.get(client)
      const row = JSON.stringify({ id, ...player })
      if (old?.row === row) return
      members.set(client, { place: player.place, row })
      if (old?.place !== player.place) {
        if (old) broadcast(old.place)
        broadcast(player.place)
        return
      }
      // Coalesce movement for a whole room, while membership changes bypass this wait.
      if (members.size === 1) return
      dirty.add(player.place)
      timer ??= setTimeout(() => {
        timer = undefined
        for (const room of dirty) broadcast(room)
      }, 50)
    })
  }

  function upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
    // Leave HMR and any unrelated upgrades to Vite.
    if (request.url?.split('?')[0] !== '/api/plaza') return
    const origin = request.headers.origin
    if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.host)) {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')
      return
    }
    sockets.handleUpgrade(request, socket, head, connected)
  }
  server.on('upgrade', upgrade)
  server.once('close', () => {
    server.off('upgrade', upgrade)
    clearTimeout(timer)
    for (const client of sockets.clients) client.terminate()
    sockets.close()
  })
}

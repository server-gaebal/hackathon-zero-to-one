import { readNickname } from './nickname'
import { art, type Hero } from './world'

type Place = 'camp' | 'snow' | 'common'
type Guest = { nickname?: string; id: string; x: number; v: number; pose: string; flip: boolean; hero: Hero }
type RemoteGuest = Guest & {
  u: number
  w: number
  offset: number
  seen: number
  label: string
}
const sprites = new Map<string, HTMLImageElement>()
export function avatar(
  ctx: CanvasRenderingContext2D,
  hero: Hero,
  pose: string,
  flip: boolean,
  x: number,
  y: number,
  unit: number,
  lean = 0,
  bob = 0,
) {
  const key = hero + '-' + pose
  let pic = sprites.get(key)
  if (!pic) {
    pic = new Image()
    pic.src = art(key)
    sprites.set(key, pic)
  }
  if (!pic.naturalWidth) {
    if (pose !== 'front') avatar(ctx, hero, 'front', flip, x, y, unit, lean, bob)
    return
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(flip ? -unit : unit, unit)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.73)
  g.addColorStop(0, '#37204091')
  g.addColorStop(1, '#37204000')
  ctx.save()
  ctx.scale(1, 0.32)
  ctx.fillStyle = g
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
  ctx.rotate(flip ? -lean : lean)
  ctx.drawImage(pic, -1.2, -2.7 - bob, 2.4, 2.95)
  ctx.restore()
}
export function createParty(place: Place) {
  let socket: WebSocket | undefined,
    ended = false,
    retry = 0,
    delay = 1000,
    last = -Infinity,
    drawn = 0,
    sent = '',
    dirty = false,
    count = 0,
    snapshot = 0
  let local: Omit<Guest, 'id'> | undefined
  const guests = new Map<string, RemoteGuest>()
  function signal(next: number) {
    if (next === count) return
    count = next
    window.dispatchEvent(new CustomEvent('plaza-count', { detail: count }))
  }
  function flush() {
    if (ended || !dirty || !local || socket?.readyState !== WebSocket.OPEN) return
    const now = performance.now()
    if (now - last < 80) return
    last = now
    // Retain the latest pose until the socket drains, without queueing stale frames.
    if (socket.bufferedAmount >= 2048) return
    const { x, v, pose, flip, hero, nickname } = local
    const state = JSON.stringify({ place, x: +x.toFixed(3), v: +v.toFixed(3), pose, flip, hero, nickname })
    if (state !== sent) socket.send(state)
    sent = state
    dirty = false
  }
  function connect() {
    if (import.meta.env.MODE === 'showcase' || ended || !location.protocol.startsWith('http')) return
    socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/plaza',
    )
    socket.onopen = () => {
      sent = ''
      last = -Infinity
      dirty = true
      flush()
    }
    socket.onmessage = (e) => {
      if (ended) return
      const rows: Guest[] = JSON.parse(e.data)
      snapshot++
      for (const row of rows) {
        const label = row.nickname || '친구 ' + row.id.slice(0, 2).toUpperCase()
        const prev = guests.get(row.id)
        if (prev) {
          Object.assign(prev, row)
          prev.label = label
          prev.seen = snapshot
        } else {
          guests.set(row.id, {
            ...row,
            u: row.x,
            w: row.v,
            offset: 0,
            seen: snapshot,
            label,
          })
        }
      }
      for (const [id, guest] of guests) if (guest.seen !== snapshot) guests.delete(id)
      signal(1 + guests.size)
      delay = 1000
    }
    socket.onclose = () => {
      if (ended) return
      guests.clear()
      signal(0)
      retry = window.setTimeout(connect, delay)
      delay = Math.min(30000, delay * 2)
    }
  }
  retry = window.setTimeout(connect, 0)
  return {
    update(x: number, v: number, pose: string, flip: boolean, hero: Hero) {
      const nickname = readNickname() || undefined
      if (!local) {
        local = { x, v, pose, flip, hero, nickname }
        dirty = true
      } else if (
        local.x !== x ||
        local.v !== v ||
        local.pose !== pose ||
        local.flip !== flip ||
        local.nickname !== nickname || local.hero !== hero
      ) {
        local.x = x
        local.v = v
        local.pose = pose
        local.flip = flip
        local.nickname = nickname
        local.hero = hero
        dirty = true
      }
      flush()
    },
    drawPhotoGuests(ctx: CanvasRenderingContext2D) {
      if (!guests.size) return
      const { width, height } = ctx.canvas
      const group = Array.from(guests.values()).slice(0, 8)
      const unit = Math.min(height * .068, width / (group.length * 2.4))
      group.forEach((guest, i) => {
        const x = width / 2 + (i - (group.length - 1) / 2) * unit * 2.2
        avatar(ctx, guest.hero, 'front', x > width / 2, x, height - unit * .36, unit)
      })
    },
    draw(
      ctx: CanvasRenderingContext2D,
      X: (x: number) => number,
      Y: (v: number) => number,
      unit: number,
    ) {
      if (!local || !guests.size) return
      const now = performance.now(),
        k = 1 - Math.exp(-(now - drawn) / 78)
      drawn = now
      for (const guest of guests.values()) {
        // Keep the same side while walking together across the plaza center.
        const distance2 = (local.x - guest.x) ** 2 + (local.v - guest.v) ** 2
        if (!guest.offset && distance2 < 0.45 ** 2) guest.offset = guest.x > 0 ? -1.21 : 1.21
        if (distance2 > 0.6 ** 2) guest.offset = 0
        guest.u += (guest.x + guest.offset - guest.u) * k
        guest.w += (guest.v - guest.w) * k
        const x = X(guest.u),
          y = Y(guest.w)
        avatar(ctx, guest.hero, guest.pose, guest.flip, x, y, unit)
        ctx.save()
        ctx.translate(x, y - 2.63 * unit)
        const size = Math.max(unit * 0.206, 13)
        ctx.font = '700 ' + size + 'px "Pretendard Variable", sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#155a4c'
        ctx.beginPath()
        const half = ctx.measureText(guest.label).width / 2 + size * 0.6
        ctx.roundRect(-half, -size * 0.75, 2 * half, 1.5 * size, size)
        ctx.fill()
        ctx.fillStyle = '#fff6d6'
        ctx.fillText(guest.label, 0, 1)
        ctx.restore()
      }
    },
    close() {
      ended = true
      clearTimeout(retry)
      socket?.close()
      signal(0)
    },
  }
}

import { art, type Hero } from './world'

type Place = 'camp' | 'post' | 'common'
type Guest = { id: string; x: number; v: number; pose: string; flip: boolean; hero: Hero }
const sprites = new Map<string, HTMLImageElement>()
export function avatar(
  ctx: CanvasRenderingContext2D,
  hero: Hero,
  pose: string,
  flip: boolean,
  x: number,
  y: number,
  unit: number,
) {
  const key = hero + '-' + pose
  let pic = sprites.get(key)
  if (!pic) {
    pic = new Image()
    pic.src = art(key)
    sprites.set(key, pic)
  }
  if (!pic.naturalWidth) return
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
  ctx.drawImage(pic, -1.2, -2.7, 2.4, 2.95)
  ctx.restore()
}
export function createParty(place: Place) {
  let socket: WebSocket | undefined,
    ended = false,
    retry = 0,
    delay = 1000,
    last = 0,
    drawn = 0,
    sent = '',
    state = ''
  const guests = new Map<string, Guest & { u: number; w: number }>()
  function signal(count: number) {
    window.dispatchEvent(new CustomEvent('plaza-count', { detail: count }))
  }
  function flush() {
    if (
      socket?.readyState === WebSocket.OPEN &&
      state &&
      state !== sent &&
      socket.bufferedAmount < 2048
    ) {
      socket.send(state)
      sent = state
    }
  }
  function connect() {
    if (ended || !location.protocol.startsWith('http')) return
    socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/plaza',
    )
    socket.onopen = () => {
      sent = ''
      flush()
    }
    socket.onmessage = (e) => {
      if (ended) return
      const rows: Guest[] = JSON.parse(e.data)
      const keep = new Set(rows.map((r) => r.id))
      for (const id of guests.keys()) if (!keep.has(id)) guests.delete(id)
      for (const row of rows) {
        const prev = guests.get(row.id)
        guests.set(row.id, { ...row, u: prev?.u ?? row.x, w: prev?.w ?? row.v })
      }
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
  let ownX = 0,
    ownV = 0
  return {
    update(x: number, v: number, pose: string, flip: boolean, hero: Hero) {
      ownX = x
      ownV = v
      const now = performance.now()
      if (now - last < 80 && state) return
      last = now
      state = JSON.stringify({ place, x: +x.toFixed(3), v: +v.toFixed(3), pose, flip, hero })
      flush()
    },
    draw(
      ctx: CanvasRenderingContext2D,
      X: (x: number) => number,
      Y: (v: number) => number,
      unit: number,
    ) {
      const now = performance.now(),
        k = 1 - Math.exp(-(now - drawn) / 78)
      drawn = now
      for (const guest of guests.values()) {
        const overlap = Math.hypot(ownX - guest.x, ownV - guest.v) < 0.45
        guest.u += ((overlap ? guest.x + (guest.x > 0 ? -1 : 1) * 1.21 : guest.x) - guest.u) * k
        guest.w += (guest.v - guest.w) * k
        const x = X(guest.u),
          y = Y(guest.w)
        avatar(ctx, guest.hero, guest.pose, guest.flip, x, y, unit)
        ctx.save()
        ctx.translate(x, y - 2.63 * unit)
        const size = Math.max(unit * 0.206, 13)
        ctx.font = size + 'px Jua'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#155a4c'
        ctx.beginPath()
        ctx.roundRect(-size * 2, -size * 0.75, 4 * size, 1.5 * size, size)
        ctx.fill()
        ctx.fillStyle = '#fff6d6'
        ctx.fillText('친구 ' + guest.id.slice(0, 2).toUpperCase(), 0, 1)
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

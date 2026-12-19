import { type Hero } from './world'
import { avatar, createParty } from './party'
const keys: Record<string, number[]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
export function campWalk(
  canvas: HTMLCanvasElement,
  active: () => boolean,
  first: Hero,
  place: 'camp' | 'snow' | 'garden' | 'xpost' = 'camp',
  writeLetter?: () => void,
  enterOffice?: () => void,
) {
  const party = place === 'xpost' || place === 'garden' ? null : createParty(place)
  const exit = place === 'xpost' ? 'post' : 'common'
  const down = new Set<string>()
  let x = place === 'xpost' ? -0.57 : place === 'snow' || place === 'garden' ? 0 : first === 'jun' ? 2.16 : -2.16,
    v = place === 'camp' ? 0.12 : place === 'garden' ? -0.68 : -0.4,
    goal: number[] | null = null,
    drag: number[] | null = null,
    step = 0
  let scale = 1,
    center = 2,
    offset = 0
  function press(e: KeyboardEvent) {
    if (!active() || e.altKey || e.ctrlKey || e.metaKey) return
    if (writeLetter && e.code === 'KeyE' && !e.repeat && Math.abs(x) < 2.8) {
      clear()
      writeLetter()
      return
    }
    if (!keys[e.code]) return
    e.preventDefault()
    down.add(e.code)
    goal = null
  }
  function up(e: KeyboardEvent) {
    down.delete(e.code)
  }
  function clear() {
    goal = drag = null
    down.clear()
  }
  function pointer(e: PointerEvent) {
    if (!active() || !e.isPrimary) return
    const k = canvas.width / canvas.clientWidth
    const a = (e.clientX * k - canvas.width / 2) / scale + offset,
      b = center - (e.clientY * k - canvas.height / 2) / scale
    if (e.type === 'pointerdown') {
      if (writeLetter && (place === 'garden'
        ? Math.abs(a) < 2.2 && b > 2.25 && b < 6.35
        : Math.abs(a - 1.32) < 0.75 && b > -0.12 && b < 2.78)) {
        clear()
        writeLetter()
        return
      }
      if (enterOffice && Math.abs(a) < 0.85 && b > 1.43 && b < 3.93) {
        clear()
        enterOffice()
        return
      }
      if (a < -4.55 && Math.abs(b - 1.18) < 0.55) {
        location.hash = exit
        return
      }
      canvas.setPointerCapture(e.pointerId)
      drag = [e.clientX, e.clientY, 0, 0]
      goal = [a, b]
    } else if (drag && e.type === 'pointermove') {
      drag[2] = e.clientX - drag[0]
      drag[3] = drag[1] - e.clientY
      if (Math.hypot(drag[2], drag[3]) > 10) goal = null
    } else drag = null
  }
  const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const
  for (const type of events) canvas.addEventListener(type, pointer)
  window.addEventListener('keydown', press)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', clear)
  return {
    clear,
    drawPhotoGuests: (ctx: CanvasRenderingContext2D) => party?.drawPhotoGuests(ctx),
    move(dt: number, unit: number, mid: number, roasting: boolean) {
      scale = unit
      center = mid
      let dx = 0,
        dv = 0
      for (const code of down) {
        dx += keys[code][0]
        dv += keys[code][1]
      }
      if (goal) {
        dx = goal[0] - x
        dv = (goal[1] - v) * 1.9
      }
      if (drag && !goal) {
        dx = drag[2]
        dv = drag[3]
      }
      if (
        place === 'camp' &&
        goal &&
        dx * x < 0 &&
        Math.abs(dx) > Math.abs(x) &&
        Math.abs(v) < 0.95 &&
        Math.abs(x) < 2.12
      )
        dv = (v > 0 ? 1 : -1) * Math.abs(dx) * 1.8
      const d = Math.hypot(dx, dv),
        stride = Math.min(d, dt * 3.5)
      let a = x + (dx * stride) / (d || 1),
        b = v + (dv * stride) / (d || 1) / 1.9
      const r = Math.hypot(a, b * 1.9)
      if (place === 'camp' && r < 1.74) {
        a *= 1.74 / (r || 1)
        b *= 1.74 / (r || 1)
      }
      a = Math.max(-5.96, Math.min(5.96, a))
      b = Math.max(-1.82, Math.min(1.25, b))
      if (a <= -5.95) location.hash = exit
      const moving = Math.hypot(a - x, b - v) > 0.001
      if (!moving || d < 0.05) goal = null
      x = a
      v = b
      if (moving) step += dt * 10
      const pose = moving
        ? (Math.abs(dx) > Math.abs(dv) ? 'side' : dv > 0 ? 'back' : 'walk') +
          [1, 2, 1, 0][Math.floor(step) % 4]
        : 'front'
      const half = canvas.width / unit / 2
      const limit = Math.max(0, 12 - half)
      const follow = roasting ? 0 : Math.sign(x) * Math.max(0, Math.abs(x) - Math.max(0, half - 1.37))
      offset = Math.max(-limit, Math.min(limit, offset + (follow - offset) * (1 - Math.exp(-8 * dt))))
      return {
        offset,
        x,
        stride: Math.floor(step / 1.8),
        v,
        draw(ctx: CanvasRenderingContext2D, hero: Hero) {
          const X = (n: number) => canvas.width / 2 + (n - offset) * unit
          const Y = (n: number) => canvas.height / 2 + (mid - n) * unit
          party?.update(x, v, pose, dx < 0, hero)
          party?.draw(ctx, X, Y, unit)
          avatar(ctx, hero, pose, dx < 0, X(x), Y(v), unit * 1.1)
          ctx.save()
          ctx.translate(X(-5.43), Y(1.18))
          ctx.scale(unit, unit)
          ctx.fillStyle = '#81472d'
          ctx.fillRect(-0.055, 0, 0.11, 1.25)
          ctx.fillStyle = '#fff0cc'
          ctx.beginPath()
          ctx.roundRect(-0.84, -0.27, 1.68, 0.54, 0.19)
          ctx.fill()
          ctx.fillStyle = '#663b22'
          ctx.scale(0.01, 0.01)
          ctx.font = '26px Jua'
          ctx.textAlign = 'center'
          ctx.fillText(place === 'xpost' ? '← 크리스마스역' : '← 중앙 광장', 0, 9, 145)
          ctx.restore()
        },
      }
    },
    close() {
      party?.close()
      for (const type of events) canvas.removeEventListener(type, pointer)
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    },
  }
}

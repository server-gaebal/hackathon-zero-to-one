import { fieldFront, type SnowGame } from './snow'
import { art, type Hero } from './world'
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
  onProp: (() => void) | undefined,
  place: 'camp' | 'snow' | 'garden' | 'xpost' = 'camp',
  writeLetter?: () => void,
  enterOffice?: () => void,
  scene?: SnowGame,
  readBoard?: () => void,
) {
  const prop = {
    garden: { name: 'lantern', x: 1.65, y: 0.5, size: 1.65, width: 0.32, height: 0.48 },
    snow: { name: 'sled', x: -2.16, y: 0.53, size: 1.8, width: 0.46, height: 0.33 },
    camp: { name: 'cocoa', x: first === 'jun' ? -2.06 : 2.06, y: 0.28, size: 1.3, width: 0.45, height: 0.48 },
    xpost: null,
  }[place]
  const sprite = prop && onProp ? new Image() : null
  if (sprite && prop) sprite.src = art('piece-winter-' + prop.name)
  const party = place === 'xpost' || place === 'garden' ? null : createParty(place)
  const exit = place === 'xpost' ? 'post' : 'common'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let heading = 0, speed = 0, lean = 0
  const down = new Set<string>()
  let x =
      place === 'xpost'
        ? 0
        : place === 'snow' || place === 'garden'
          ? 0
          : first === 'jun'
            ? 2.16
            : -2.16,
    v = place === 'xpost' ? -1.28 : place === 'camp' ? 0.12 : place === 'garden' ? -0.68 : -0.4,
    goal: number[] | null = null,
    drag: number[] | null = null,
    step = 0
  let scale = 1,
    center = 2,
    offset = 0
  function press(e: KeyboardEvent) {
    if (!active() || e.altKey || e.ctrlKey || e.metaKey) return
    if (place === 'xpost' && e.code === 'KeyE' && !e.repeat) {
      clear()
      if (x > 1.18) readBoard?.()
      else if (x < -1.18) writeLetter?.()
      else enterOffice?.()
      return
    }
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
    speed = 0
    down.clear()
  }
  const mailboxX = () => Math.min(2.62, canvas.width / scale / 2 - 0.91)
  function pointer(e: PointerEvent) {
    if (!active() || !e.isPrimary) return
    const k = canvas.width / canvas.clientWidth
    const a = (e.clientX * k - canvas.width / 2) / scale + offset,
      b = center - (e.clientY * k - canvas.height / 2) / scale
    if (e.type === 'pointerdown') {
      if ((!scene || scene.phase === 'idle') && prop && sprite?.naturalWidth && onProp &&
          Math.abs(a - prop.x) < prop.size * prop.width &&
          Math.abs(b - prop.y) < prop.size * prop.height) {
        clear()
        onProp()
        return
      }
      if (
        writeLetter &&
        (place === 'garden'
          ? Math.abs(a) < 2.2 && b > 2.25 && b < 6.35
          : Math.abs(a + mailboxX()) < 0.72 && b > -0.12 && b < 2.6)
      ) {
        clear()
        writeLetter()
        return
      }
      if (enterOffice && Math.abs(a) < 0.85 && b > 1.43 && b < 3.93) {
        clear()
        enterOffice()
        return
      }
      if (a < (scene ? -5.5 : -4.55) && Math.abs(b - 1.18) < 0.55) {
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
    mailboxX,
    move(dt: number, unit: number, mid: number, roasting: boolean, entering = false) {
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
      if (entering) {
        // Join the path before climbing the step, even from the far side of the yard.
        dx = -x
        dv = ((Math.abs(x) > 0.25 ? Math.min(v, 0.1) : 1.25) - v) * 1.9
      }
      const d = Math.hypot(dx, dv)
      const steering = d > 0.001
      if (steering) heading = Math.atan2(dv, dx)
      const pushing = scene && (scene.phase === 'rolling' || scene.phase === 'ready')
      const speedLimit = pushing ? 2.9 - 0.95 * scene.growth : 3.5
      if (!steering) speed = 0
      else speed += (speedLimit - speed) * (1 - Math.exp(-dt * 16))
      const stride = Math.min(d, dt * (scene ? speed : 3.5))
      let a = x + (dx * stride) / (d || 1),
        b = v + (dv * stride) / (d || 1) / 1.9
      const r = Math.hypot(a, b * 1.9)
      if (place === 'camp' && r < 1.74) {
        a *= 1.74 / (r || 1)
        b *= 1.74 / (r || 1)
      }
      const camp = place === 'camp'
      const edge = scene ? 7.9 : camp ? 6.35 : 5.96
      a = Math.max(-edge, Math.min(edge, a))
      // The tree line curves inward at the two ends of the clearing.
      const front = scene ? fieldFront(a)
        : camp ? -2.25 + Math.max(0, Math.abs(a) - 2.5) * 0.42 : -1.82
      b = Math.max(front, Math.min(scene || camp ? 1.45 : 1.25, b))
      let sidestep = false
      if (scene) {
        if (active() && scene.phase === 'lifting' && scene.target) {
          // Step beside a vertical build so the new snowman doesn't hide its maker.
          b = v
          const gap = x - scene.target.x
          const side = Math.abs(gap) < 0.01 ? (x > 0 ? -1 : 1) : Math.sign(gap)
          const remaining = Math.max(0, 1.28 - Math.abs(gap))
          a = x + side * Math.min(remaining, reduced.matches ? remaining : dt * 3.9)
          a = Math.max(-edge, Math.min(edge, a))
          sidestep = a !== x
        }
        if (!scene.canStep({ x, v }, { x: a, v: b })) {
          a = x
          b = v
          sidestep = false
        }
      }
      if (!scene && a <= -edge + 0.01) location.hash = exit
      const distance = Math.hypot(a - x, (b - v) * 1.9)
      const moving = distance > 0.001
      if (!moving || d < 0.05) goal = null
      const steppedLeft = a < x
      x = a
      v = b
      if (moving) step += scene ? distance * 3.15 : dt * 10
      const facingSide = sidestep || Math.abs(Math.cos(heading)) > 0.7
      const direction = facingSide ? 'side' : Math.sin(heading) > 0 ? 'back' : 'walk'
      const pose = moving ? direction + [1, 2, 1, 0][Math.floor(step) % 4]
        : scene && (pushing || steering || scene.phase === 'lifting') ? direction + '1' : 'front'
      const flip = sidestep ? steppedLeft : pose !== 'front' && facingSide && Math.cos(heading) < 0
      const bob = scene && moving && !reduced.matches ? 0.05 * Math.abs(Math.sin(step * Math.PI / 2)) : 0
      const tilt = pushing && facingSide && !reduced.matches ? (flip ? -1 : 1) * 0.095 : 0
      lean += (tilt - lean) * (1 - Math.exp(-dt * 13))
      const half = canvas.width / unit / 2
      const limit = Math.max(0, 12 - half)
      const follow = roasting ? 0 : Math.sign(x) * Math.max(0, Math.abs(x) - Math.max(0, half - (scene ? 3.35 : 1.37)))
      offset = Math.max(-limit, Math.min(limit, offset + (follow - offset) * (1 - Math.exp(-8 * dt))))
      return {
        offset,
        heading,
        steering,
        distance,
        x,
        stride: Math.floor(step / 1.8),
        v,
        draw(ctx: CanvasRenderingContext2D, hero: Hero, doorway = 0) {
          const X = (n: number) => canvas.width / 2 + (n - offset) * unit
          const Y = (n: number) => canvas.height / 2 + (mid - n) * unit
          ctx.save()
          if (prop && sprite?.naturalWidth && (!scene || scene.phase === 'idle')) {
            const size = prop.size * unit
            const left = X(prop.x), top = Y(prop.y)
            ctx.fillStyle = 'rgba(38, 27, 80, 0.22)'
            ctx.beginPath()
            ctx.ellipse(left, top + size * (prop.height - 0.05), size * prop.width, size * 0.09, 0, 0, 2 * Math.PI)
            ctx.fill()
            // Maker sprites are bottom aligned, while hit areas use the visual center.
            ctx.drawImage(sprite, left - size / 2, top - size * (0.98 - prop.height), size, size)
          }
          ctx.translate(X(scene ? -6.4 : -5.43), Y(1.18))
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
          party?.update(x, v, pose, flip, hero)
          party?.draw(ctx, X, Y, unit)
          if (entering) {
            ctx.save()
            ctx.globalAlpha = 1 - doorway
            avatar(
              ctx,
              hero,
              moving ? pose : 'back1',
              dx < 0,
              X(x),
              Y(v + doorway * 0.4),
              unit * (1.1 - doorway * 0.22),
            )
            ctx.restore()
          } else avatar(ctx, hero, pose, flip, X(x), Y(v), unit * 1.1, lean, bob)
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

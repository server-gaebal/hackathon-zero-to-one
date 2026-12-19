import { actorFrame } from './actors'
import { Billboards, useBillboards } from './Billboards'
import type { Promotion } from './promotions'
import { useEffect, useEffectEvent, useRef } from 'react'
import { isComingSoon } from './plazas'
import { createParty } from './party'
import { art, type Hero } from './world'

type Point = { x: number; v: number }
const boundary = 7.45
const campClosed = isComingSoon('camp')
const gates = [
  { x: -6.27, label: '← 크리스마스역', route: 'post' },
  { x: 6.27, label: campClosed ? '모닥불 준비 중' : '모닥불 →', route: 'camp' },
]
const residents = [
  { id: 'deer', x: -2.78, v: 0.5, lines: ['안녕! 광장에 잘 왔어.', '분수를 눌러서 소원을 빌어 봐!'] },
  { id: 'bunny', x: 2.78, v: 0.5, lines: ['오늘도 만나서 반가워!', campClosed ? '모닥불은 아직 준비 중이야.' : '추우면 모닥불에 들러 봐.'] },
]
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const tau = 2 * Math.PI
const jets = Array.from({ length: 12 }, (_, i) => {
  const a = (i * tau) / 12
  const sin = Math.sin(a), cos = Math.cos(a)
  return { i, a, sin, cos, x: sin * 1.343, y: -cos * 0.61 - 0.027 }
}).filter(({ x, y }) => Math.abs(x) >= 0.57 || y <= 0)
const keys: Record<string, number[]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, 1],
  KeyS: [0, -1],
}

export function CommonSquare({ hero, paused, onAd, onStories, onCampClosed }: {
  hero: Hero
  paused: boolean
  onAd: (ad: Promotion) => void
  onStories: () => void
  onCampClosed: () => void
}) {
  const notifyCampClosed = useEffectEvent(onCampClosed)
  const boards = useBillboards()
  const bulletin = useRef<HTMLButtonElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const actors = useRef<HTMLCanvasElement>(null)
  const state = useRef({ hero, paused })
  useEffect(() => {
    state.current = { hero, paused }
    if (!paused) canvas.current?.focus({ preventScroll: true })
  }, [hero, paused])
  useEffect(() => {
    const node = canvas.current!
    const actorCanvas = actors.current!
    const ctx = node.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const loaded = new Map<string, HTMLImageElement>()
    function image(name: string) {
      let img = loaded.get(name)
      if (!img) {
        img = new Image()
        img.src = art(name)
        loaded.set(name, img)
      }
      return img
    }
    const party = createParty('common')
    const scene = image('common')
    for (const id of ['deer', 'bunny', 'jun', 'sol']) {
      for (const pose of ['front', 'wave', 'blink']) image(id + '-' + pose)
      if (id === 'jun' || id === 'sol')
        for (const dir of ['walk', 'back', 'side']) for (let n = 0; n < 3; n++) image(id + '-' + dir + n)
    }

    let width = 0,
      height = 0,
      unit = 1,
      midV = 2,
      midX = 0
    const player = { x: 0, v: -0.68 }
    const pressed = new Set<string>()
    const prints: (Point & { time: number })[] = []
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.79)
    shadow.addColorStop(0, '#2b234eb0')
    shadow.addColorStop(1, '#2b234e00')
    const snow = [0.18, 0.55, 0.9].map((depth) => ({
      depth,
      flakes: Array.from({ length: 55 }, () => ({
        x: Math.random(), y: Math.random(), speed: 14 + 36 * depth + Math.random() * 8,
      })),
    }))
    let layerCount = 55
    function snowfall(ctx: CanvasRenderingContext2D, clock: number, foreground: boolean) {
      for (const { depth, flakes } of snow) {
        if ((depth > 0.8) !== foreground) continue
        const radius = 1 + depth * depth * 2
        const drift = 12 * depth * Math.sin(clock * 0.67)
        ctx.fillStyle = '#fff'
        ctx.globalAlpha = 0.33 + depth * 0.57
        ctx.beginPath()
        for (let i = 0; i < layerCount; i++) {
          const flake = flakes[i]
          const x = flake.x * (width + 40) - 20 + drift + 8 * Math.sin(flake.y * 12 + clock)
          const y = (flake.y * (height + 6) + clock * flake.speed) % (height + 6) - 3
          ctx.moveTo(x + radius, y)
          ctx.arc(x, y, radius, 0, tau)
        }
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
    let target: Point | null = null
    let drag: { x: number; y: number; active: boolean; dx: number; dy: number } | null = null
    let pose = 'front',
      flip = false,
      stride = 0,
      t = 0,
      last = 0,
      raf = 0
    let greeting = -1,
      greetedAt = -10,
      coinAt = -10
    let origin: Point = player
    const count = [0, 0]
    function resize() {
      width = node.clientWidth
      height = node.clientHeight
      layerCount = clamp(Math.round(width * height / 16000), 20, 55)
      const dpr = Math.min(devicePixelRatio, 2, 2600 / width)
      node.width = width * dpr
      node.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      unit = Math.max(width / 23.8, height / 15.9, Math.min(height / 10.6, width / 7))
    }
    const X = (x: number) => width / 2 + unit * (x - midX)
    const Y = (v: number) => height / 2 - unit * (v - midV)
    function stop() {
      pressed.clear()
      target = drag = null
    }
    function leave(route: string) {
      stop()
      if (route === 'camp' && campClosed) return notifyCampClosed()
      location.hash = route
    }
    // Street signs are positioned in world space, with a minimum readable size.
    const signSize = () => clamp(unit * 0.232, 16, 24)
    const signV = 1.12
    function signs() {
      const size = signSize()
      ctx.save()
      ctx.font = size + 'px "Pretendard Variable", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const gate of gates) {
        const x = X(gate.x),
          y = Y(signV)
        if (x < -3 * size || x > width + 3 * size) continue
        ctx.fillStyle = '#794224'
        ctx.fillRect(x - size * 0.19, y, size * 0.38, 1.36 * unit)
        ctx.fillStyle = '#b87244'
        ctx.fillRect(x - size * 0.12, y, size * 0.12, 1.34 * unit)
        ctx.fillStyle = '#8f4d2c'
        ctx.strokeStyle = '#ffeac0'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.roundRect(x - 2.91 * size, y - 1.01 * size, 5.82 * size, 2.02 * size, size * 0.5)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#eefaff'
        ctx.beginPath()
        ctx.roundRect(x - 2.67 * size, y - 1.23 * size, 5.34 * size, 0.4 * size, size * 0.2)
        ctx.roundRect(x + 1.69 * size, y - size, 0.36 * size, 0.42 * size, size * 0.18)
        ctx.fill()
        ctx.fillStyle = '#fffce9'
        ctx.fillText(gate.label, x, y + size * 0.09, size * 5.3)
      }
      ctx.restore()
    }
    function interact(index: number) {
      stop()
      if (index < 0) {
        coinAt = t
        origin = { ...player }
        greeting = -1
      } else {
        greeting = index
        greetedAt = t
        count[index]++
        coinAt = -10
      }
    }
    function keyDown(e: KeyboardEvent) {
      if (
        state.current.paused ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.target instanceof HTMLButtonElement
      )
        return
      if (keys[e.code]) {
        e.preventDefault()
        if (e.repeat) return
        target = null
        pressed.add(e.code)
      }
      if (!e.repeat && ['Space', 'Enter', 'KeyE'].includes(e.code)) {
        e.preventDefault()
        const gate = gates.find((g) => Math.abs(g.x - player.x) < 1.12)
        if (gate) return leave(gate.route)
        interact(residents.findIndex((p) => Math.hypot(p.x - player.x, p.v - player.v) < 1.8))
      }
    }
    function keyUp(e: KeyboardEvent) {
      pressed.delete(e.code)
    }
    function pointer(e: PointerEvent) {
      if (state.current.paused || !e.isPrimary) return
      const x = (e.clientX - width / 2) / unit + midX,
        v = (height / 2 - e.clientY) / unit + midV
      const index = residents.findIndex(
        (p) => Math.abs(p.x - x) < 0.71 && v > p.v - 0.14 && v < p.v + 2.53,
      )
      const sign = gates.find(
        (g) =>
          Math.abs(X(g.x) - e.clientX) < signSize() * 3 &&
          Math.abs(Y(signV) - e.clientY) < Math.max(signSize() * 1.2, 22),
      )
      const fountain = Math.abs(x) < 1.85 && v > 1.03 && v < 3.98
      if (e.type === 'pointerdown') {
        if (e.button !== 0) return
        node.focus({ preventScroll: true })
        node.setPointerCapture(e.pointerId)
        target = null
        drag = { x: e.clientX, y: e.clientY, active: false, dx: 0, dy: 0 }
      } else if (e.type === 'pointermove') {
        if (drag) {
          drag.dx = e.clientX - drag.x
          drag.dy = drag.y - e.clientY
          if (Math.hypot(drag.dx, drag.dy) > 9) drag.active = true
        }
        node.style.cursor = index >= 0 || fountain || sign ? 'pointer' : 'default'
      } else {
        if (e.type === 'pointerup' && drag && !drag.active) {
          if (sign) return leave(sign.route)
          if (index >= 0 || fountain) interact(index)
          else target = { x: clamp(x, -boundary, boundary), v: clamp(v, -2.69, 2.41) }
        }
        drag = null
      }
    }
    function update(dt: number) {
      let dx = 0,
        dy = 0
      if (target) {
        dx = target.x - player.x
        dy = (target.v - player.v) * 2
        if (Math.hypot(dx, dy) < 0.05) {
          target = null
          dx = dy = 0
        }
      } else if (drag?.active) {
        if (Math.hypot(drag.dx, drag.dy) > 8) {
          dx = drag.dx
          dy = drag.dy
        }
      } else
        for (const key of pressed) {
          dx += keys[key][0]
          dy += keys[key][1]
        }
      const distance = Math.hypot(dx, dy)
      pose = 'front'
      flip = false
      if (!distance) return
      const delta = Math.min(dt * 3.6, distance)
      let x = clamp(player.x + (dx * delta) / distance, -boundary, boundary)
      if (Math.abs(x) >= boundary - 0.05) return leave(x < 0 ? 'post' : 'camp')
      const across = Math.abs(x)
      const front = -2.69 + clamp((across - 2.6) * 0.7, 0, 1) * 1.34
      // Leave space for the circular fountain and the two benches.
      const back =
        across < 2.24
          ? 1.59 - 1.04 * Math.sqrt(1 - (across / 2.24) ** 2)
          : across > 3.55 && across < 6.2
            ? 1.08
            : 2.41
      let v = clamp(player.v + (dy * delta) / distance / 2, front, back)
      for (const p of residents) {
        // Slide past either side of a resident instead of snapping to the foreground.
        const d = Math.hypot(x - p.x, 2 * (v - p.v))
        if (d > 0 && d < 0.79) {
          x = p.x + ((x - p.x) * 0.79) / d
          v = clamp(p.v + ((v - p.v) * 0.79) / d, front, back)
        }
      }
      const moved = Math.hypot(x - player.x, (v - player.v) * 2)
      if (moved < 0.001) {
        target = null
        return
      }
      const oldStep = Math.floor(stride / 2)
      stride += moved * 2.85
      if (!reduced.matches && Math.floor(stride / 2) !== oldStep)
        prints.push({ x: player.x + 0.11 * (oldStep % 2 ? 1 : -1), v: player.v, time: t })
      player.x = x
      player.v = v
      pose =
        (Math.abs(dx) > Math.abs(dy) * 0.83 ? 'side' : dy > 0 ? 'back' : 'walk') +
        [1, 0, 1, 2][Math.floor(stride) % 4]
      flip = dx < 0
    }
    function drawActor(
      ctx: CanvasRenderingContext2D, id: string, p: Point, frame: string, mirror: boolean, scale: number, hop = 0,
    ) {
      const x = X(p.x)
      if (x < -1.2 * unit * scale || x > width + 1.2 * unit * scale) return
      const img = image(id + '-' + frame)
      const sprite = img.naturalWidth ? img : image(id + '-front')
      if (!sprite.naturalWidth) return
      ctx.save()
      ctx.translate(x, Y(p.v))
      ctx.scale(unit * scale, unit * scale * 0.31)
      ctx.fillStyle = shadow
      ctx.fillRect(-0.8, -0.8, 1.6, 1.6)
      ctx.scale(mirror ? -1 : 1, 1 / 0.31)
      const human = id === state.current.hero
      ctx.drawImage(sprite, -1.2, -(human ? 2.7 : 2.56) - hop, 2.4, human ? 2.95 : 2.8)
      ctx.restore()
    }
    function bubble(ctx: CanvasRenderingContext2D, p: Point, s: string) {
      ctx.save()
      const font = clamp(unit * 0.23, 15, 24)
      ctx.font = font + 'px "Pretendard Variable", sans-serif'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      const r = Math.min(width / 2 - 8, ctx.measureText(s).width / 2 + font)
      const x = clamp(X(p.x), r + 8, width - r - 8),
        v = Y(p.v)
      const tail = clamp(X(p.x) - x, -r + 14, r - 14)
      ctx.translate(x, v)
      ctx.fillStyle = '#fff7df'
      ctx.shadowColor = '#46273050'
      ctx.shadowBlur = 8
      ctx.shadowOffsetY = 3
      ctx.beginPath()
      ctx.roundRect(-r, -2 * font, 2 * r, 2 * font, font)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.beginPath()
      ctx.moveTo(tail - 8, -3)
      ctx.lineTo(tail, 7)
      ctx.lineTo(tail + 8, -3)
      ctx.fill()
      ctx.fillStyle = '#643520'
      ctx.fillText(s, 0, -font * 0.93, r * 2 - 14)
      ctx.restore()
    }
    function sparkle(x: number, y: number, r: number) {
      const inset = r * 0.16
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.lineTo(x + inset, y + inset)
      ctx.lineTo(x, y + r)
      ctx.lineTo(x - inset, y + inset)
      ctx.lineTo(x - r, y)
      ctx.lineTo(x - inset, y - inset)
      ctx.lineTo(x, y - r)
      ctx.lineTo(x + inset, y - inset)
      ctx.fill()
    }
    function water(clock: number) {
      ctx.save()
      ctx.translate(X(0), Y(2.05))
      ctx.scale(unit, -unit)
      // Follow the twelve rendered water jets in the 27-degree orthographic projection.
      ctx.strokeStyle = '#e3feff'
      ctx.lineWidth = 0.019
      for (const { i, a, sin, cos, x, y } of jets) {
        const d = (clock * 1.21 + i * 0.386) % 1
        const f = (clock * 1.64 + i * 0.412) % 1
        const radius = 0.77 + 0.563 * f
        const z = 1.581 + 0.186 * f - 1.33 * f * f
        ctx.fillStyle = '#ffffffcd'
        ctx.beginPath()
        ctx.ellipse(
          radius * sin,
          0.891 * z - 0.454 * radius * cos - 0.461,
          0.024,
          0.043,
          0,
          0,
          tau,
        )
        ctx.fill()
        ctx.globalAlpha = 0.87 * (1 - d)
        ctx.beginPath()
        ctx.ellipse(x, y, 0.035 + 0.247 * d, 0.02 + 0.093 * d, 0, 0, tau)
        ctx.stroke()
        ctx.globalAlpha = 1
        ctx.fillStyle = '#fcfff2'
        const glint = Math.max(0, Math.sin(clock * 3 + a)) ** 6 * 0.084
        if (glint > 0.006) sparkle(x, y, glint)
      }
      const age = t - coinAt
      if (age < 0.86 && !reduced.matches) {
        const f = age / 0.86
        ctx.translate(
          origin.x * (1 - f) + 0.82 * f,
          (origin.v - 1.15) * (1 - f) + Math.sin(f * Math.PI) * 2.85,
        )
        ctx.beginPath()
        ctx.ellipse(0, 0, 0.04 + 0.114 * Math.abs(Math.cos(f * 17)), 0.164, 0, 0, tau)
        ctx.fillStyle = '#ffcc47'
        ctx.fill()
        ctx.strokeStyle = '#fff8cd'
        ctx.lineWidth = 0.032
        ctx.stroke()
      } else if (age >= 0.86 && age < 1.86 && !reduced.matches) {
        const f = age - 0.86
        ctx.translate(0.82, 0)
        ctx.globalAlpha = 1 - f * f
        ctx.strokeStyle = '#ffeb9c'
        ctx.lineWidth = 0.035
        ctx.beginPath()
        ctx.ellipse(0, 0, 0.12 + f * 0.72, 0.06 + f * 0.32, 0, 0, tau)
        ctx.stroke()
        ctx.fillStyle = '#fff2a3'
        for (const { sin, cos } of jets) {
          sparkle(sin * f, (1.9 + cos) * f - 1.4 * f * f, 0.11 * Math.sin(Math.PI * f))
        }
      }
      ctx.restore()
    }
    function render(now: number) {
      raf = requestAnimationFrame(render)
      if (state.current.paused) {
        stop()
        return
      }
      if (!scene.naturalWidth) return
      const dt = Math.min(0.05, (now - last) / 1000)
      if (dt < 0.016) return
      last = now
      t += dt
      const clock = reduced.matches ? 0 : t
      update(dt)
      party.update(player.x, player.v, pose, flip, state.current.hero)
      const bound = Math.max(0, 11.96 - width / unit / 2)
      const follow = reduced.matches ? 1 : 1 - Math.exp(-dt * 7)
      midX += (clamp(player.x * clamp((18 - width / unit) / 10, 0, 1), -bound, bound) - midX) * follow
      midV +=
        (clamp(
          1.9 + Math.min(0, player.v + 0.68) * 0.96 + Math.max(0, player.v - 0.6) * 0.54,
          -6 + height / unit / 2,
          10 - height / unit / 2,
        ) -
          midV) *
        follow
      ctx.drawImage(scene, X(-12), Y(10), 24 * unit, 16 * unit)
      boards.position(-midX * unit, (midV - 1.9) * unit)
      if (bulletin.current && boards.ref.current) {
        const transform = boards.ref.current.style.transform
        if (bulletin.current.style.transform !== transform) bulletin.current.style.transform = transform
      }
      water(clock)
      snowfall(ctx, clock, false)
      signs()
      while (prints.length && t - prints[0].time > 3) prints.shift()
      for (const p of prints) {
        ctx.fillStyle = '#50407b'
        ctx.globalAlpha = 0.29 * (1 - (t - p.time) / 3)
        ctx.beginPath()
        ctx.ellipse(X(p.x), Y(p.v), 0.1 * unit, 0.047 * unit, 0, 0, tau)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      const front = actorFrame(ctx, actorCanvas)
      residents.forEach((p, i) => {
        const hi = greeting === i && t - greetedAt < 3.4
        drawActor(
          front,
          p.id,
          p,
          hi ? 'wave' : (clock + i * 1.97) % 5.2 < 0.14 ? 'blink' : 'front',
          i === 1,
          0.88,
          hi && !reduced.matches ? 0.065 * Math.abs(Math.sin(clock * 6)) : 0,
        )
      })
      party.draw(front, X, Y, unit)
      drawActor(
        front,
        state.current.hero,
        player,
        pose === 'front' && clock % 4.8 > 4.67 ? 'blink' : pose,
        flip,
        1.04,
        pose !== 'front' && !reduced.matches ? 0.064 * Math.abs(Math.sin((stride * Math.PI) / 2)) : 0,
      )
      snowfall(front, clock, true)
      if (greeting >= 0 && t - greetedAt < 3.4) {
        const p = residents[greeting]
        bubble(front, { x: p.x, v: p.v + 2.18 }, p.lines[(count[greeting] - 1) % 2])
      } else if (t - coinAt > 0.86 && t - coinAt < 3.9)
        bubble(front, { x: 0, v: 3.24 }, width < 460 ? '이뤄져라!' : '소원이 꼭 이루어지길!')
      else if (t < 4.8) bubble(front, { x: 0, v: 3.24 }, width < 460 ? '소원 빌기' : '분수를 눌러 소원 빌기')
    }
    resize()
    raf = requestAnimationFrame(render)
    window.addEventListener('resize', resize)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', stop)
    const events = ['pointerdown', 'pointerup', 'pointermove', 'pointercancel'] as const
    for (const event of events) node.addEventListener(event, pointer)
    return () => {
      party.close()
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', stop)
      for (const event of events) node.removeEventListener(event, pointer)
    }
  }, [])
  return (
    <>
    <canvas
      ref={canvas}
      tabIndex={0}
      className="v-scene"
      aria-label={`마을 광장. 방향키 또는 WASD로 이동하고 주민이나 분수를 누르거나 가까이서 E를 누르세요. 왼쪽은 크리스마스역, 오른쪽은 ${campClosed ? '모닥불 준비 중입니다.' : '모닥불로 이어집니다.'}`}
    />
    <button className="story-board" ref={bulletin} aria-label="X를 찾습니다 사연 게시판" onClick={onStories}>
      <img src={art('story-board')} draggable={false} alt=""/><span>X를 찾습니다</span>
    </button>
    <Billboards place="common" boards={boards} onSelect={onAd} />
    <canvas ref={actors} className="v-actors" aria-hidden="true" />
    </>
  )
}

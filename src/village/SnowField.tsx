import { useEffect, useRef } from 'react'
import { Snowflake } from 'lucide-react'
import { campWalk } from './campWalk'
import { paintField } from './snowScenery'
import type { Hero } from './world'

function snowFriend(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, scarf: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  function oval(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  function ball(y: number, r: number) {
    const snow = ctx.createRadialGradient(-r * .4, y - r * .48, 0, 0, y, r)
    snow.addColorStop(0, '#fffcee')
    snow.addColorStop(.56, '#f3faff')
    snow.addColorStop(1, '#aac6e6')
    oval(0, y, r, r * .96, snow)
  }
  oval(.1, 0, .77, .17, '#4a669849')
  ctx.strokeStyle = '#704537'
  ctx.lineCap = 'round'
  ctx.lineWidth = .054
  for (const d of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(.42 * d, -.64)
    ctx.lineTo(.84 * d, -1.03)
    ctx.moveTo(.72 * d, -.92)
    ctx.lineTo(.72 * d, -1.08)
    ctx.stroke()
  }
  ball(-.57, .65)
  for (const y of [-.68, -.43]) oval(0, y, .054, .054, '#613f38')
  ctx.fillStyle = scarf
  ctx.beginPath()
  ctx.roundRect(.19, -1.04, .19, .6, .07)
  ctx.fill()
  oval(0, -1, .51, .16, scarf)
  ball(-1.43, .51)
  for (const d of [-1, 1]) {
    oval(.17 * d, -1.41, .036, .055, '#452c29')
    oval(.31 * d, -1.3, .087, .048, '#ffafa1')
  }
  oval(.07, -1.32, .14, .052, '#ef812d')
  oval(0, -1.82, .44, .33, scarf)
  oval(.11, -2.15, .133, .133, '#fff4d6')
  ctx.fillStyle = '#fff4db'
  ctx.beginPath()
  ctx.roundRect(-.49, -1.87, .98, .19, .08)
  ctx.fill()
  ctx.restore()
}

export function SnowField({ hero, paused, onBuild }: {
  hero: Hero
  paused: boolean
  onBuild: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const state = useRef({ hero, paused })
  useEffect(() => {
    state.current = { hero, paused }
    if (!paused) canvas.current?.focus({ preventScroll: true })
  }, [hero, paused])
  useEffect(() => {
    const view = canvas.current!
    const ctx = view.getContext('2d', { alpha: false })!
    const backdrop = document.createElement('canvas')
    const sky = backdrop.getContext('2d')!
    const walk = campWalk(view, () => !state.current.paused, state.current.hero, 'snow')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let unit = 0, frame = 0, last = 0, time = 0
    function resize() {
      const ratio = Math.min(2, devicePixelRatio, 2048 / Math.max(view.clientWidth, view.clientHeight))
      view.width = Math.round(view.clientWidth * ratio)
      view.height = Math.round(view.clientHeight * ratio)
      unit = Math.max(view.width / 23, view.height / 10.6)
      const u = Math.min(unit, 146)
      backdrop.width = Math.ceil(24 * u)
      backdrop.height = Math.ceil(14 * u)
      paintField(sky, backdrop.width, backdrop.height, u, 0)
      for (const [x, v, size, scarf] of [
        [-4, 1.48, .86, '#298264'], [-1.48, 1.5, 1.14, '#c92e39'],
        [1.58, 1.39, .81, '#258272'], [3.9, 1.55, 1.22, '#b83248'],
      ] as const) {
        snowFriend(sky, backdrop.width / 2 + x * u, backdrop.height / 2 + (2 - v) * u, u * size, scarf)
      }
    }
    function draw(now: number) {
      frame = requestAnimationFrame(draw)
      if (now - last < (state.current.paused ? 96 : 16)) return
      const dt = Math.min(.055, (now - last) / 1000)
      last = now
      if (state.current.paused) walk.clear()
      const player = walk.move(dt, unit, 2, false)
      const k = backdrop.width / (24 * unit)
      const w = view.width * k, h = view.height * k
      ctx.drawImage(backdrop, (backdrop.width - w) / 2 + player.offset * unit * k,
        (backdrop.height - h) / 2, w, h, 0, 0, view.width, view.height)
      player.draw(ctx, state.current.hero)
      if (!reduced.matches && !state.current.paused) time += dt
      ctx.fillStyle = '#ffffffe0'
      ctx.beginPath()
      for (let i = 0; i < 95; i++) {
        const x = ((i * .618 + time * .013) % 1) * view.width
        const y = ((i * .731 + time * (.05 + .011 * (i % 6))) % 1) * view.height
        const r = unit * (.008 + (i % 4) * .004)
        ctx.moveTo(x + r, y)
        ctx.arc(x, y, r, 0, 7)
      }
      ctx.fill()
    }
    resize()
    window.addEventListener('resize', resize)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      walk.close()
    }
  }, [])
  return <>
    <canvas ref={canvas} className="v-scene" tabIndex={0} aria-label="눈사람 들판. 눈길을 누르거나 방향키로 걸어 보세요." />
    <div className="v-actions">
      <button onClick={onBuild}><Snowflake />눈사람 만들기</button>
    </div>
  </>
}

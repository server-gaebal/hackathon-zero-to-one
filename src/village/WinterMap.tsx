import { Billboards, useBillboards } from './Billboards'
import type { Promotion } from './promotions'
import { useEffect, useRef } from 'react'
import { Snowflake } from 'lucide-react'
import { campWalk } from './campWalk'
import { paintField } from './snowScenery'
import { paintPost } from './postScenery'
import { art, type Hero } from './world'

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
    const snow = ctx.createRadialGradient(-r * 0.4, y - r * 0.48, 0, 0, y, r)
    snow.addColorStop(0, '#fffcee')
    snow.addColorStop(0.56, '#f3faff')
    snow.addColorStop(1, '#aac6e6')
    oval(0, y, r, r * 0.96, snow)
  }
  oval(0.1, 0, 0.77, 0.17, '#4a669849')
  ctx.strokeStyle = '#704537'
  ctx.lineCap = 'round'
  ctx.lineWidth = 0.054
  for (const d of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(0.42 * d, -0.64)
    ctx.lineTo(0.84 * d, -1.03)
    ctx.moveTo(0.72 * d, -0.92)
    ctx.lineTo(0.72 * d, -1.08)
    ctx.stroke()
  }
  ball(-0.57, 0.65)
  for (const y of [-0.68, -0.43]) oval(0, y, 0.054, 0.054, '#613f38')
  ctx.fillStyle = scarf
  ctx.beginPath()
  ctx.roundRect(0.19, -1.04, 0.19, 0.6, 0.07)
  ctx.fill()
  oval(0, -1, 0.51, 0.16, scarf)
  ball(-1.43, 0.51)
  for (const d of [-1, 1]) {
    oval(0.17 * d, -1.41, 0.036, 0.055, '#452c29')
    oval(0.31 * d, -1.3, 0.087, 0.048, '#ffafa1')
  }
  oval(0.07, -1.32, 0.14, 0.052, '#ef812d')
  oval(0, -1.82, 0.44, 0.33, scarf)
  oval(0.11, -2.15, 0.133, 0.133, '#fff4d6')
  ctx.fillStyle = '#fff4db'
  ctx.beginPath()
  ctx.roundRect(-0.49, -1.87, 0.98, 0.19, 0.08)
  ctx.fill()
  ctx.restore()
}

export function WinterMap({
  hero,
  paused,
  onBuild,
  onAd,
  onWrite,
  onEnter,
}: {
  hero: Hero
  paused: boolean
  onBuild?: () => void
  onAd?: (ad: Promotion) => void
  onWrite?: () => void
  onEnter?: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const boards = useBillboards()
  const hint = useRef<HTMLButtonElement>(null)
  const post = !!onWrite
  const state = useRef({ hero, paused, onWrite, onEnter })
  useEffect(() => {
    state.current = { hero, paused, onWrite, onEnter }
    if (!paused) canvas.current?.focus({ preventScroll: true })
  }, [hero, paused, onWrite, onEnter])
  useEffect(() => {
    const view = canvas.current!
    const ctx = view.getContext('2d', { alpha: false })!
    const backdrop = document.createElement('canvas')
    const sky = backdrop.getContext('2d')!
    const walk = campWalk(
      view,
      () => !state.current.paused,
      state.current.hero,
      post ? 'xpost' : 'snow',
      post ? () => state.current.onWrite?.() : undefined,
      post ? () => state.current.onEnter?.() : undefined,
    )
    const box = new Image()
    if (post) box.src = art('mail')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let unit = 0,
      frame = 0,
      last = 0,
      time = 0
    let cssWidth = 0
    function resize() {
      cssWidth = view.clientWidth
      const ratio = Math.min(2, devicePixelRatio, 2048 / Math.max(view.clientWidth, view.clientHeight))
      view.width = Math.round(view.clientWidth * ratio)
      view.height = Math.round(view.clientHeight * ratio)
      unit = Math.max(view.width / 23, view.height / 10.6)
      const u = Math.min(unit, 146)
      backdrop.width = Math.ceil(24 * u)
      backdrop.height = Math.ceil(14 * u)
      if (post) {
        paintPost(sky, backdrop.width, backdrop.height, u)
        return
      }
      paintField(sky, backdrop.width, backdrop.height, u, 0)
      for (const [x, v, size, scarf] of [
        [-4, 1.48, 0.86, '#298264'],
        [-1.48, 1.5, 1.14, '#c92e39'],
        [1.58, 1.39, 0.81, '#258272'],
        [3.9, 1.55, 1.22, '#b83248'],
      ] as const) {
        snowFriend(sky, backdrop.width / 2 + x * u, backdrop.height / 2 + (2 - v) * u, u * size, scarf)
      }
    }
    function draw(now: number) {
      frame = requestAnimationFrame(draw)
      if (now - last < (state.current.paused ? 96 : 16)) return
      const dt = Math.min(0.055, (now - last) / 1000)
      last = now
      if (state.current.paused) walk.clear()
      const player = walk.move(dt, unit, 2, false)
      if (!post) boards.position((-player.offset * unit * cssWidth) / view.width, 0)
      const k = backdrop.width / (24 * unit)
      const w = view.width * k,
        h = view.height * k
      ctx.drawImage(
        backdrop,
        (backdrop.width - w) / 2 + player.offset * unit * k,
        (backdrop.height - h) / 2,
        w,
        h,
        0,
        0,
        view.width,
        view.height,
      )
      const mailX = view.width / 2 + (0.32 - player.offset) * unit
      const mailY = view.height / 2 - 0.72 * unit
      if (hint.current) {
        const px = cssWidth / view.width
        const center = (mailX + unit) * px
        const x = Math.max(52, Math.min(cssWidth - 52, center))
        const transform = `translate(${Math.round(x)}px,${Math.round(mailY * px)}px)`
        if (hint.current.style.transform !== transform) hint.current.style.transform = transform
        hint.current.hidden = center < 0 || center > cssWidth
      }
      if (post && box.naturalWidth && player.v <= 0.2)
        ctx.drawImage(box, mailX, mailY, 2 * unit, 2.8 * unit)
      player.draw(ctx, state.current.hero)
      if (post && box.naturalWidth && player.v > 0.2)
        ctx.drawImage(box, mailX, mailY, 2 * unit, 2.8 * unit)
      if (!reduced.matches && !state.current.paused) time += dt
      ctx.fillStyle = '#ffffffe0'
      ctx.beginPath()
      for (let i = 0; i < 95; i++) {
        const x = ((i * 0.618 + time * 0.013) % 1) * view.width
        const y = ((i * 0.731 + time * (0.05 + 0.011 * (i % 6))) % 1) * view.height
        const r = unit * (0.008 + (i % 4) * 0.004)
        ctx.moveTo(x + r, y)
        ctx.arc(x, y, r, 0, 7)
      }
      ctx.fill()
    }
    resize()
    let disposed = false
    if (post)
      void document.fonts.ready.then(() => {
        if (!disposed) resize()
      })
    window.addEventListener('resize', resize)
    frame = requestAnimationFrame(draw)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      walk.close()
    }
  }, [post])
  return (
    <>
      <canvas
        ref={canvas}
        className="v-scene"
        tabIndex={0}
        aria-label={
          post
            ? 'X우체국. 빨간 우체통을 누르거나 E로 X 정보를 입력하세요. 초록 문을 누르면 우체국에 들어갑니다.'
            : '눈사람 들판. 눈길을 누르거나 방향키로 걸어 보세요.'
        }
      />
      {onWrite && (
        <button ref={hint} className="v-mail-hint" onClick={onWrite}>
          X 정보 입력
        </button>
      )}
      {onAd && <Billboards place="snow" boards={boards} onSelect={onAd} />}
      {onBuild && (
        <div className="v-actions">
          <button onClick={onBuild}>
            <Snowflake />
            눈사람 만들기
          </button>
        </div>
      )}
    </>
  )
}

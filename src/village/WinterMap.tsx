import { Billboards, useBillboards } from './Billboards'
import type { Promotion } from './promotions'
import { useEffect, useRef } from 'react'
import { Snowflake } from 'lucide-react'
import { campWalk } from './campWalk'
import { art, type Hero } from './world'

export function WinterMap({
  hero,
  paused,
  onBuild,
  onLantern,
  onAd,
  onWrite,
  onEnter,
}: {
  hero: Hero
  paused: boolean
  onLantern?: () => void
  onBuild?: () => void
  onAd?: (ad: Promotion) => void
  onWrite?: () => void
  onEnter?: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const boards = useBillboards()
  const hint = useRef<HTMLButtonElement>(null)
  const post = !!onWrite
  const garden = !!onLantern
  const state = useRef({ hero, paused, onWrite, onEnter, onLantern })
  useEffect(() => {
    state.current = { hero, paused, onWrite, onEnter, onLantern }
    if (!paused) canvas.current?.focus({ preventScroll: true })
  }, [hero, paused, onWrite, onEnter, onLantern])
  useEffect(() => {
    const view = canvas.current!
    const ctx = view.getContext('2d', { alpha: false })!
    const backdrop = new Image()
    backdrop.src = art(garden ? 'garden' : post ? 'xpost' : 'snowfield')
    const prints: { x: number; v: number; born: number }[] = []
    let step = -1,
      elapsed = 0
    const glow = document.createElement('canvas')
    glow.width = glow.height = 96
    const halo = glow.getContext('2d')!
    const gradient = halo.createRadialGradient(48, 48, 0, 48, 48, 48)
    gradient.addColorStop(0, '#ffd27ac0')
    gradient.addColorStop(0.4, '#ff983e55')
    gradient.addColorStop(1, '#ff982000')
    halo.fillStyle = gradient
    halo.fillRect(0, 0, 96, 96)
    const lights = garden
      ? [
          [0, 4.5],
          [-1.04, 5.4],
          [1.04, 5.4],
          [-4.6, 3],
          [4.6, 3],
        ]
      : [
          [0, 7.4],
          [-4.25, 7.36],
          [4.24, 7.36],
          [-3.87, 4.2],
          [3.87, 4.2],
          [0, 3.49],
        ]
    const walk = campWalk(
      view,
      () => !state.current.paused,
      state.current.hero,
      garden ? 'garden' : post ? 'xpost' : 'snow',
      garden ? () => state.current.onLantern?.() : post ? () => state.current.onWrite?.() : undefined,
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
    }
    function draw(now: number) {
      frame = requestAnimationFrame(draw)
      if (now - last < (state.current.paused ? 96 : 16)) return
      if (!backdrop.naturalWidth) {
        ctx.fillStyle = '#b5c5e0'
        ctx.fillRect(0, 0, view.width, view.height)
        return
      }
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
      const origin = view.width / 2 - player.offset * unit
      if (!state.current.paused) elapsed += dt
      if (post) {
        ctx.fillStyle = '#fff3c2'
        ctx.font = unit * 0.56 + 'px Jua'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('X우체국', origin, view.height / 2 - 2.68 * unit, 2.65 * unit)
      } else {
        ctx.globalCompositeOperation = 'lighter'
        for (const [x, v] of lights) {
          ctx.globalAlpha = 0.29 + 0.1 * Math.sin(time * 2.6 + x + v)
          ctx.drawImage(
            glow,
            origin + (x - 0.8) * unit,
            view.height / 2 + (1.2 - v) * unit,
            1.6 * unit,
            1.6 * unit,
          )
        }
        ctx.globalCompositeOperation = 'source-over'
        if (player.stride !== step) {
          step = player.stride
          if (step > 0)
            prints.push({ x: player.x + (step % 2 === 0 ? 0.105 : -0.105), v: player.v, born: elapsed })
        }
        while (prints.length && elapsed - prints[0].born > 3.4) prints.shift()
        for (const print of prints) {
          ctx.globalAlpha = 0.31 * (1 - (elapsed - print.born) / 3.4)
          const x = origin + print.x * unit,
            y = view.height / 2 + (2 - print.v) * unit
          for (const dy of [0.027, 0]) {
            ctx.fillStyle = dy ? '#fffaff' : '#645680'
            ctx.beginPath()
            ctx.ellipse(x, y + dy * unit, 0.108 * unit, 0.055 * unit, 0, 0, Math.PI * 2)
            ctx.fill()
          }
        }
        ctx.globalAlpha = 1
      }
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
    window.addEventListener('resize', resize)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      walk.close()
    }
  }, [post, garden])
  return (
    <>
      <canvas
        ref={canvas}
        className="v-scene"
        tabIndex={0}
        aria-label={
          garden
            ? '재회의 정원. 눈길을 걷고 꽃 아치를 누르거나 E로 마음등을 띄우세요.'
            : post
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

import { actorFrame } from './actors'
import { Billboards, useBillboards } from './Billboards'
import type { Promotion } from './promotions'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SnowGame, type SnowPile } from './snow'
import { SnowControls, controlSnow, paintSnow } from './SnowControls'
import { DoorOpen } from 'lucide-react'
import { campWalk } from './campWalk'
import { art, type Hero } from './world'

export function WinterMap({
  hero,
  paused,
  onLantern,
  piles, onBuild, onRank,
  onAd,
  onNotifications,
  onEnter,
  onStories,
}: {
  hero: Hero
  paused: boolean
  onLantern?: () => void
  piles?: SnowPile[]
  onBuild?: () => void
  onRank?: () => void
  onAd?: (ad: Promotion) => void
  onNotifications?: () => void
  onEnter?: () => void
  onStories?: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const actors = useRef<HTMLCanvasElement>(null)
  const controls = useRef<ReturnType<typeof controlSnow> | null>(null)
  const [prompt, setPrompt] = useState({ hint: '눈 굴리기', key: 'E' as string | undefined })
  const [score, setScore] = useState(0)
  const [photo, setPhoto] = useState(() => !!piles?.some(p => p.count === 3))
  useEffect(() => {
    if (!score) return
    const timer = setTimeout(() => setScore(0), 3200)
    return () => clearTimeout(timer)
  }, [score])
  const boards = useBillboards()
  const hint = useRef<HTMLButtonElement>(null)
  const bulletin = useRef<HTMLButtonElement>(null)
  const enter = useRef<() => void>(() => {})
  const post = !!onNotifications
  const garden = !!onLantern
  const state = useRef({ hero, paused, onNotifications, onEnter, onLantern, onBuild, onStories })
  useEffect(() => {
    state.current = { hero, paused, onNotifications, onEnter, onLantern, onBuild, onStories }
    if (!paused) canvas.current?.focus({ preventScroll: true })
  }, [hero, paused, onNotifications, onEnter, onLantern, onBuild, onStories])
  useLayoutEffect(() => {
    const view = canvas.current!
    const actorCanvas = actors.current!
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
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let entering = false
    let threshold = 0
    const begin = () => {
      if (entering || state.current.paused || !state.current.onEnter) return
      if (reduced.matches || (backdrop.complete && !backdrop.naturalWidth))
        return state.current.onEnter()
      entering = true
      walk.clear()
      view.focus({ preventScroll: true })
    }
    enter.current = begin
    backdrop.onerror = () => {
      if (entering && !state.current.paused) state.current.onEnter?.()
    }
    const active = () => !state.current.paused && !document.hidden && !entering
    const game = piles ? new SnowGame(piles) : undefined
    if (game) controls.current = controlSnow(game, active, (hint, result) => {
      setPrompt({ hint, key: game.key })
      if (result) {
        setScore(result)
        setPhoto(true)
      }
    })
    const walk = campWalk(
      view,
      active,
      state.current.hero,
      post ? undefined : () => (garden ? state.current.onLantern : state.current.onBuild)?.(),
      garden ? 'garden' : post ? 'xpost' : 'snow',
      garden ? () => state.current.onLantern?.() : post ? () => state.current.onNotifications?.() : undefined,
      post ? begin : undefined,
      game,
      post ? () => state.current.onStories?.() : undefined,
    )
    const box = new Image()
    if (post) {
      box.src = art('mail')
      for (const name of ['postroom', 'back0', 'back1', 'back2']) {
        const image = new Image()
        image.src = art(name === 'postroom' ? name : state.current.hero + '-' + name)
      }
    }
    let unit = 0,
      frame = 0,
      last = 0,
      time = 0
    let cssWidth = 0
    function resize() {
      cssWidth = view.clientWidth
      const ratio = Math.min(
        2,
        devicePixelRatio,
        2048 / Math.max(view.clientWidth, view.clientHeight),
      )
      view.width = Math.round(view.clientWidth * ratio)
      view.height = Math.round(view.clientHeight * ratio)
      unit = post
        ? Math.max(
            view.width / 23,
            view.height / 13.95,
            Math.min(view.height / 10.6, view.width / 8),
          )
        : garden ? Math.max(view.width / 23, view.height / 10.6)
        : Math.max(view.height / 14, Math.min(view.width / 7.5, view.height / 12.6))
      if (post && last === 0) {
        walk.move(0, unit, 2, false)
        positionCourtyard(view.width / 2)
      }
    }
    function positionCourtyard(origin: number) {
      const mailX = origin - (walk.mailboxX() + 1) * unit
      const mailY = view.height / 2 - 0.72 * unit
      const px = cssWidth / view.width
      if (bulletin.current) {
        const size = Math.min(3.65 * unit * px, cssWidth * 0.38)
        const center = origin * px + Math.min(3.12 * unit * px, cssWidth / 2 - size / 2 - 3)
        const transform =
          'translate(' +
          Math.round(center) +
          'px,' +
          Math.round((view.height / 2 + 0.85 * unit) * px) +
          'px)'
        if (bulletin.current.style.transform !== transform) {
          bulletin.current.style.transform = transform
        }
        const width = Math.round(size) + 'px'
        if (bulletin.current.style.width !== width) bulletin.current.style.width = width
        if (threshold > 0.23)
          bulletin.current.style.opacity = String(Math.max(0, (0.53 - threshold) / 0.3))
      }
      if (hint.current) {
        const center = (mailX + unit) * px
        const x = Math.max(77, Math.min(cssWidth - 77, center))
        const transform = `translate(${Math.round(x)}px,${Math.round(mailY * px)}px)`
        if (hint.current.style.transform !== transform) hint.current.style.transform = transform
        hint.current.hidden = entering || center < 0 || center > cssWidth
      }
      return { mailX, mailY }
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
      const player = walk.move(state.current.paused ? 0 : dt, unit, 2, false, entering)
      if (post && !state.current.paused) {
        if (!entering && Math.abs(player.x) < 0.7 && player.v >= 1.2) begin()
        if (entering && Math.abs(player.x) < 0.03 && player.v >= 1.24) {
          threshold += dt
          if (threshold >= 0.56) {
            state.current.onEnter?.()
            return
          }
        }
      }
      const doorway = Math.min(1, threshold / 0.42)
      controls.current?.move(dt, player, reduced.matches)
      if (!post) boards.position((-player.offset * unit * cssWidth) / view.width, 0)
      const k = backdrop.width / (24 * unit)
      const w = Math.min(backdrop.width, view.width * k),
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
        if (entering && player.v > 0.5 && Math.abs(player.x) < 0.3) {
          const opening = Math.min(1, (player.v - 0.5) / 1.2 + threshold * 2)
          const left = origin - 0.94 * unit
          const top = view.height / 2 - 2.07 * unit
          const width = unit * 1.88
          const height = unit * 2.65
          ctx.fillStyle = '#ffebae'
          ctx.fillRect(left, top, width, height)
          // Reuse the rendered door panel, narrowing it toward its left hinge.
          const edge = Math.cos((opening * Math.PI) / 2)
          ctx.drawImage(
            backdrop,
            backdrop.width / 2 - 0.94 * unit * k,
            backdrop.height / 2 - 2.07 * unit * k,
            width * k,
            height * k,
            left,
            top,
            width * edge,
            height,
          )
          ctx.globalAlpha = opening
          ctx.drawImage(glow, origin - 2.6 * unit, top - 1.15 * unit, 5.2 * unit, 5.2 * unit)
          ctx.globalAlpha = 1
        }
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
        ctx.globalAlpha = 1
      }
      if (!reduced.matches) {
        if (player.stride !== step) {
          step = player.stride
          if (step > 0)
            prints.push({
              x: player.x + (step % 2 === 0 ? 0.105 : -0.105),
              v: player.v,
              born: elapsed,
            })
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
      if (post) {
        const { mailX, mailY } = positionCourtyard(origin)
        if (box.naturalWidth) ctx.drawImage(box, mailX, mailY, 2 * unit, 2.8 * unit)
      }
      if (game) {
        ctx.save()
        ctx.translate(origin, view.height / 2 + 2 * unit)
        ctx.scale(unit, unit)
        paintSnow(ctx, game, reduced.matches)
        ctx.restore()
      }
      const front = actorFrame(ctx, actorCanvas)
      player.draw(front, state.current.hero, doorway)
      if (!reduced.matches && !state.current.paused) time += dt
      front.fillStyle = '#ffffffe0'
      front.beginPath()
      for (let i = 0; i < 95; i++) {
        const x = ((i * 0.618 + time * 0.013) % 1) * view.width
        const y = ((i * 0.731 + time * (0.05 + 0.011 * (i % 6))) % 1) * view.height
        const r = unit * (0.008 + (i % 4) * 0.004)
        front.moveTo(x + r, y)
        front.arc(x, y, r, 0, 7)
      }
      front.fill()
      if (threshold > 0.23) {
        front.globalAlpha = Math.min(1, (threshold - 0.23) / 0.3)
        front.fillStyle = '#fff2cf'
        front.fillRect(0, 0, view.width, view.height)
        front.globalAlpha = 1
      }
    }
    resize()
    window.addEventListener('resize', resize)
    frame = requestAnimationFrame(draw)
    return () => {
      backdrop.onerror = null
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      controls.current?.close()
      controls.current = null
      walk.close()
    }
  }, [post, garden, piles])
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
              ? 'X우체국 앞마당. 초록 문으로 걸어 들어가세요. 왼쪽 우체통은 편지 관리와 알림 확인, 오른쪽 게시판은 사연 읽기입니다. 가까이에서 E를 누르세요.'
              : '눈사람 들판. 방향키나 WASD와 E를 함께 누르고 있으면 걷는 쪽으로 눈사람을 쌓아요. 다 자란 눈은 E나 F로 놓을 수 있어요.'
        }
      />
      {onStories && (
        <button
          ref={bulletin}
          className="story-board courtyard-board"
          aria-label="사연 게시판 읽기"
          onClick={onStories}
        >
          <img src={art('story-board')} draggable={false} alt="" />
          <span>사연 게시판</span>
        </button>
      )}
      {onAd && <Billboards place="snow" boards={boards} onSelect={onAd} />}
      <canvas ref={actors} className="v-actors" aria-hidden="true" />
      {onEnter && (
        <div className="v-actions">
          <button onClick={() => enter.current()}>
            <DoorOpen />
            우체국 들어가기
          </button>
        </div>
      )}
      {onNotifications && (
        <button ref={hint} className="v-mail-hint" onClick={onNotifications}>
          우체통 · 알림
        </button>
      )}
      {piles && (
        <>
          <SnowControls canvas={canvas} actors={actors} hint={prompt.hint} shortcut={prompt.key}
            action={() => controls.current?.action('KeyE')} photo={photo}
            onBuild={onBuild} onRank={onRank} />
          {score > 0 && <div role="status" className="v-toast">눈사람 완성! · {(score / 1000).toFixed(3)}초</div>}
        </>
      )}
    </>
  )
}

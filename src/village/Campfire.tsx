import { actorFrame, scenePhoto } from './actors'
import { Billboards, useBillboards } from './Billboards'
import type { Promotion } from './promotions'
import { submit } from './Ranking'
import { useEffect, useRef, useState } from 'react'
import { Camera, Flame, Gift, Mic2, Trophy } from 'lucide-react'
import { campWalk } from './campWalk'
import { art, type Hero } from './world'

import {
  burnt,
  collect,
  endPerfect,
  golden,
  roastResult,
  orders,
  serveOrder,
  targetMs,
  perfect,
  timeout,
  treats,
  type Treat,
} from './treats'
import { flavors } from './treats'
import { chime, drawRoast } from './roast'

export function Campfire({
  paused,
  hero,
  sound,
  onBox,
  onRank,
  onAd,
}: {
  paused: boolean
  hero: Hero
  sound?: boolean
  onBox?: () => void
  onRank?: () => void
  onAd: (ad: Promotion) => void
}) {
  const boards = useBillboards()
  const result = useRef<{ id: Treat; seconds: number } | null>(null)
  const [finished, finish] = useState(false)
  const audioEnabled = useRef(sound)
  const chosen = useRef(hero)
  useEffect(() => {
    chosen.current = hero
    audioEnabled.current = sound
  }, [hero, sound])
  const photoGuests = useRef<((ctx: CanvasRenderingContext2D) => void) | null>(null)
  const view = useRef<HTMLCanvasElement>(null)
  const actors = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [message, setMessage] = useState('')
  const [playing, setPlaying] = useState(false)
  const tickets = useRef({ served: 0, hits: 0, active: false })
  const [nextOrder, setNextOrder] = useState(false)
  const timer = useRef(-1)
  const started = useRef(0)
  const pausedAt = useRef(0)
  const syncPlayback = useRef<(() => void) | null>(null)
  const openBox = useRef(onBox)
  useEffect(() => { openBox.current = onBox }, [onBox])
  const frozen = useRef(paused)
  useEffect(() => {
    frozen.current = paused
    syncPlayback.current?.()
  }, [paused])
  function stop() {
    const elapsed = Math.min(timeout, (performance.now() - started.current) / 1000)
    const { id, score, feedback } = roastResult(elapsed)
    result.current = { id, seconds: elapsed }
    finish(true)
    timer.current = -1
    setPlaying(false)
    const run = tickets.current
    if (run.active) {
      const order = serveOrder(run.served, elapsed)
      run.served++
      if (order.hit) run.hits++
      const more = run.served < orders.length
      setNextOrder(more)
      const saved = collect(id)
      setMessage((more ? '주문 ' : '도전 완료 · ') + run.hits + '/' + orders.length +
        ' 성공 · ' + treats[id].name + ' · ' + order.feedback + (saved ? '' : ' · 저장 실패'))
      if (order.hit && audioEnabled.current) chime()
      return
    }
    submit('camp', score)
    const item = treats[id]
    setMessage(
      item.stars +
        ' ' +
        item.name +
        ' · ' +
        feedback +
        (collect(id) ? (item.sticker ? ' + ' + item.sticker + ' 스티커' : ' 수집!') : ' · 저장 실패'),
    )
    if (id === 'gold' && audioEnabled.current) chime()
  }
  function toast(challenge = false) {
    if (timer.current >= 0) return stop()
    if (!nextOrder) tickets.current = { served: 0, hits: 0, active: challenge }
    const run = tickets.current
    const ticket = run.active ? orders[run.served] : null
    result.current = null
    finish(false)
    started.current = performance.now()
    timer.current = 0
    setPlaying(true)
    setMessage(ticket
      ? (run.served + 1) + '/3 · ' + ticket.label + ' 주문 · 금색 칸에 꺼내기'
      : '금색 칸 한가운데 ' + targetMs / 1000 + '초에 꺼내 봐!')
  }
  useEffect(() => {
    const canvas = view.current!
    const actorCanvas = actors.current!
    const ctx = canvas.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const sweets = new Map(flavors.map(id => {
      const image = new Image()
      image.src = art('treat-' + id)
      return [id, image] as const
    }))
    const roastingPair = new Image()
    roastingPair.src = art('camp')
    const camp = new Image()
    camp.src = art('camp-empty')
    const walk = campWalk(
      canvas,
      () => !frozen.current && timer.current < 0 && !result.current,
      chosen.current,
      () => openBox.current?.(),
    )
    photoGuests.current = walk.drawPhotoGuests
    let frame = 0,
      disposed = false,
      last = 0,
      time = 0,
      painted = false
    let cssWidth = 0
    function resize() {
      cssWidth = canvas.clientWidth
      const k = Math.min(2, devicePixelRatio, 2400 / canvas.clientWidth)
      const width = Math.round(canvas.clientWidth * k)
      const height = Math.round(canvas.clientHeight * k)
      if (width === canvas.width && height === canvas.height) return
      canvas.width = width
      canvas.height = height
      if (painted && frozen.current) {
        cancelAnimationFrame(frame)
        painted = false
        draw(last)
      }
    }
    const flakes = Array.from({ length: 5 }, (_, layer) =>
      Array.from({ length: 33 }, () => ({
        x: Math.random(),
        y: Math.random(),
        depth: (layer + Math.random()) / 5,
      })),
    )
    const embers = Array.from({ length: 25 }, (_, i) => ({
      phase: i * 0.379,
      speed: 0.42 + (i % 7) * 0.042,
      rise: 1.65 + (i % 5) * 0.29,
      origin: Math.sin(i * 18) * 0.43,
    }))
    // Rasterize the soft falloff once. Only its size and brightness change.
    const halo = document.createElement('canvas')
    halo.width = halo.height = 256
    const light = halo.getContext('2d')!
    const glow = light.createRadialGradient(128, 128, 0, 128, 128, 128)
    glow.addColorStop(0, '#ffc449')
    glow.addColorStop(0.32, '#fa702e91')
    glow.addColorStop(1, '#ff541100')
    light.fillStyle = glow
    light.fillRect(0, 0, 256, 256)

    function flameGradient(base: string, middle: string, tip: string) {
      const g = ctx.createLinearGradient(0, 0, 0, -1)
      g.addColorStop(0, base)
      g.addColorStop(0.49, middle)
      g.addColorStop(1, tip)
      return g
    }
    const outer = flameGradient('#fff760', '#ff9f1a', '#ff4410')
    const inner = flameGradient('#fff7b4', '#ffea61', '#ffb51f')
    function flame(x: number, y: number, r: number, height: number, phase: number, core = false) {
      const lean = 0.14 * Math.sin(time * 4.7 + phase) + 0.07 * Math.sin(time * 2.3)
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(1, height)
      ctx.fillStyle = core ? inner : outer
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(-r, 0.03, -r, -0.4, -r * 0.38, -0.59)
      ctx.quadraticCurveTo(lean, -0.77, lean * 0.78, -1)
      ctx.bezierCurveTo(r + lean, -0.62, r * 0.37, -0.57, r * 0.79, -0.36)
      ctx.quadraticCurveTo(r, -0.04, 0, 0)
      ctx.fill()
      ctx.restore()
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (frozen.current || document.hidden) {
        if (!pausedAt.current) pausedAt.current = performance.now()
        walk.clear()
        return
      }
      last = performance.now()
      if (pausedAt.current && timer.current >= 0) started.current += last - pausedAt.current
      pausedAt.current = 0
      frame = requestAnimationFrame(draw)
    }
    function draw(now: number) {
      if (!frozen.current) frame = requestAnimationFrame(draw)
      const delta = Math.max(0, Math.min(0.08, (now - last) / 1000))
      if (delta < 0.025 && painted) return
      if (!painted) {
        painted = true
        setReady(true)
      }
      last = now
      if (!reduce.matches) time += delta
      if (timer.current >= 0) {
        if (!frozen.current) timer.current = Math.max(0, (now - started.current) / 1000)
        if (timer.current >= timeout) stop()
      }
      const w = canvas.width,
        h = canvas.height
      const scale = Math.max(w / 24, h / 16, Math.min(w / 7.8, h / 13.4))
      const center = Math.min(2.79, 10 - h / (2 * scale))
      const roasting = timer.current >= 0 || !!result.current
      if (roasting) walk.clear()
      const player = walk.move(delta, scale, center, roasting)
      boards.position(-player.offset * scale * cssWidth / w, 0)
      const closeUp = roasting && roastingPair.naturalWidth > 0
      ctx.save()
      ctx.translate(w / 2 - player.offset * scale, h / 2 + center * scale)
      ctx.scale(scale, scale)
      ctx.drawImage(closeUp ? roastingPair : camp, -12, -10, 24, 16)
      const pulse = 0.079 * Math.sin(time * 6) + 0.042 * Math.sin(13 * time)
      const radius = 3.15 + pulse
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.51 + pulse
      ctx.drawImage(halo, -radius, -0.88 - radius, radius * 2, radius * 2)
      ctx.restore()
      for (let i = -2; i <= 2; i++)
        flame(
          i * 0.196,
          -0.51 - Math.abs(i) * 0.028,
          0.346,
          1.62 - Math.abs(i) * 0.398 + 0.127 * Math.sin(6 * time + i * 4),
          i * 4,
        )
      for (let i = -1; i <= 1; i++)
        flame(i * 0.241, -0.463, 0.241, 0.95 - Math.abs(i) * 0.38 + pulse, i * 5, true)
      const breeze = Math.sin(time * 2.3) * 0.22
      for (const { phase, speed, rise, origin } of embers) {
        const age = (time * speed + phase) % 1
        const x = origin + age * (breeze + 0.46 * Math.sin(phase * 12 + age * 6))
        const size = (0.019 + speed * 0.02) * (1 - age * 0.65)
        ctx.globalAlpha = Math.min(1, age * 10) * (1 - age)
        ctx.fillStyle = age < 0.42 ? '#fff3a0' : '#ffad42'
        ctx.beginPath()
        ctx.ellipse(x, -1 - age * rise, size, size * 1.6, x * 0.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (roasting) drawRoast(ctx, result.current?.seconds ?? timer.current, time, result.current?.id, result.current ? sweets.get(result.current.id) : undefined)
      ctx.restore()
      const front = actorFrame(ctx, actorCanvas)
      if (!closeUp) player.draw(front, chosen.current)
      front.fillStyle = 'white'
      for (const [layer, group] of flakes.entries()) {
        front.globalAlpha = 0.36 + layer * 0.122
        front.beginPath()
        for (const flake of group) {
          const x = w * flake.x + Math.sin(26 * flake.y + time) * scale * 0.26
          const y = (h * flake.y + time * (0.18 + flake.depth * 0.393) * scale) % h
          const r = (0.009 + flake.depth * 0.021) * scale
          front.moveTo(x + r, y)
          front.arc(x, y, r, 0, Math.PI * 2)
        }
        front.fill()
      }
      front.globalAlpha = 1
      if (timer.current >= 0) {
        const u = Math.min(w * 0.72, h * 0.42)
        front.save()
        front.translate((w - u) / 2, h * (canvas.clientHeight < 520 ? 0.72 : 0.775))
        front.fillStyle = '#583625'
        front.beginPath()
        front.roundRect(-4, -4, u + 8, u * 0.061 + 8, 10)
        front.fill()
        front.fillStyle = '#fff4d4'
        front.fillRect(0, 0, u, u * 0.061)
        const run = tickets.current
        const ticket = run.active ? orders[run.served] : null
        front.fillStyle = ticket ? '#c9b799' : '#2ba467'
        front.fillRect((u * golden) / timeout, 0, (u * (burnt - golden)) / timeout, u * 0.061)
        front.fillStyle = '#ffbd38'
        const from = ticket?.from ?? perfect
        const to = ticket?.to ?? endPerfect
        front.fillRect((u * from) / timeout, 0, (u * (to - from)) / timeout, u * 0.061)
        front.fillStyle = '#cb3418'
        front.fillRect((u * timer.current) / timeout - u * 0.012, -u * 0.015, u * 0.024, u * 0.091)
        front.restore()
      }
    }
    resize()
    window.addEventListener('resize', resize)
    camp
      .decode()
      .then(() => {
        if (!disposed) {
          syncPlayback.current = sync
          document.addEventListener('visibilitychange', sync)
          sync()
        }
      })
      .catch(() => setError(true))
    return () => {
      syncPlayback.current = null
      document.removeEventListener('visibilitychange', sync)
      photoGuests.current = null
      walk.close()
      disposed = true
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [])
  function save() {
    const photo = scenePhoto(view.current!, actors.current!)
    if (result.current) photoGuests.current?.(photo.getContext('2d')!)
    photo.toBlob(blob => {
      if (!blob) return setMessage('사진을 저장하지 못했어요.')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = '모닥불-광장.jpg'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    }, 'image/jpeg', .96)
  }
  return (
    <>
      <canvas
        ref={view}
        className="v-scene"
        aria-label="눈 내리는 광장에서 솔이와 준이가 모닥불에 마시멜로를 구워요."
      />
      {!playing && !finished && <Billboards place="camp" boards={boards} onSelect={onAd} />}
      <canvas ref={actors} className="v-actors" aria-hidden="true" />
      <div className="camp-note" role="status">
        {error ? '광장을 불러오지 못했어요.' : message}
      </div>
      {ready && !playing && (
        <div className="camp-tools">
          {finished && (
            <button
              onClick={() => {
                result.current = null
                setNextOrder(false)
                finish(false)
                setMessage('')
              }}
            >
              산책
            </button>
          )}
          {!finished && <button className="camp-challenge" onClick={() => toast(true)}>주문 도전</button>}
          {location.protocol !== 'file:' && <a className="camp-carol" href="/carol/">
            <Mic2 aria-hidden="true" />캐롤 부르기
          </a>}
          {onBox && (
            <button onClick={onBox}>
              <Gift />내 선물
            </button>
          )}
          {onRank && (
            <button onClick={onRank}>
              <Trophy />
              랭킹
            </button>
          )}
        </div>
      )}
      <div className="v-actions camp-actions">
        <button disabled={!ready} onClick={() => toast()}>
          <Flame />
          {playing ? '꺼내기' : nextOrder ? '다음 주문' : finished ? '다시 굽기' : '마시멜로 굽기'}
        </button>
        <button disabled={!ready || playing} onClick={save}>
          <Camera />
          사진 저장
        </button>
      </div>
    </>
  )
}

import { useEffect, useRef, useState } from 'react'
import { art } from './world'
import { best, Ranking, submit } from './Ranking'
import { classic, describe, portrait, SnowWardrobe } from './SnowWardrobe'
import { Camera, RotateCcw, Trophy, X } from 'lucide-react'

import { courses, perStage, seconds } from './snowCourses'

type Tiers = 2 | 3
const board = { 2: 'snow2', 3: 'snow3' } as const
const parts = { 2: ['몸통', '머리'], 3: ['아래 몸통', '가운데 몸통', '머리'] }
function start(tiers: Tiers = 2) {
  return {
    tiers,
    started: 0,
    elapsed: 0,
    previousBest: best(board[tiers]),
    splits: [] as number[],
    x: 310,
    y: 240,
    angle: 0,
    collected: new Set<number>(),
    trail: [] as [number, number, number][],
    stage: 0,
  }
}
type Snow = ReturnType<typeof start>

type Artwork = { field?: HTMLImageElement; popo?: HTMLImageElement }

function paint(ctx: CanvasRenderingContext2D, game: Snow, artwork: Artwork) {
  const { stage, collected, x, y, angle, tiers } = game
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.fillStyle = '#94b5d5'
  ctx.fillRect(0, 0, 620, 420)
  if (artwork.field) {
    ctx.drawImage(artwork.field, -50, 0, 720, 420)
    if (stage < tiers) {
      ctx.fillStyle = '#2f406d66'
      ctx.fillRect(0, 0, 620, 420)
    }
  }
  function dot(x: number, y: number, r: number, color: string | CanvasGradient) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 7)
    ctx.fill()
  }
  function shadow(x: number, y: number, r: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, 0.24)
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    shade.addColorStop(0, '#17244998')
    shade.addColorStop(0.65, '#2b305875')
    shade.addColorStop(1, '#36477600')
    dot(0, 0, r, shade)
    ctx.restore()
  }
  if (stage === tiers && artwork.popo) {
    shadow(310, 382, tiers === 3 ? 125 : 154)
    ctx.drawImage(artwork.popo, 110, 5, 400, 400)
    for (let i = 0; i < 87; i++) {
      const px = (i * 137) % 620
      const py = (i * 71) % 420
      if (Math.hypot(px - 310, py - 166) > 97) dot(px, py, 0.9 + (i % 4) * 0.62, '#ffffffbb')
    }
    return
  }
  function ball(x: number, y: number, r: number) {
    const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r)
    shade.addColorStop(0, 'white')
    shade.addColorStop(0.46, '#fcf9f3')
    shade.addColorStop(0.83, '#c2d5ef')
    shade.addColorStop(1, '#87a1c6')
    dot(x, y, r, shade)
  }
  if (stage < tiers) {
    // Bound the trail to the last few steps, without an idle animation loop.
    for (const [i, [px, py, r]] of game.trail.entries()) {
      ctx.globalAlpha = ((i + 1) / game.trail.length) * 0.36
      dot(px, py + 3, r, '#657da1')
      dot(px, py, r, '#eef8ff')
    }
    ctx.globalAlpha = 1
  }
  if (stage > 0) {
    shadow(310, 375, 145)
    if (tiers === 3) {
      ball(310, 300, 91)
      if (stage > 1) ball(310, 185, 72)
    } else ball(310, 280, 105)
    const buttons = tiers === 2 ? [255, 295, 335] : stage > 1 ? [168, 200, 232] : []
    for (const y of buttons) {
      dot(310, y, 11, '#d49b48')
      dot(310, y, 9, '#57382d')
      ctx.strokeStyle = '#fff6db'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      for (const side of [-1, 1]) {
        ctx.moveTo(306, y + 4 * side)
        ctx.lineTo(314, y - 4 * side)
      }
      ctx.stroke()
    }
  }
  if (stage < tiers) {
    courses[stage].points.forEach(([px, py], i) => {
      if (!collected.has(i)) {
        shadow(px, py + 19, 33)
        dot(px, py, 23, '#fff2c8')
        ball(px, py, 21)
        dot(px - 6, py - 6, 6, 'white')
      }
    })
    const r = 26 + collected.size * (9 - stage * 2)
    shadow(x, y + r * 0.87, r * 1.24)
    dot(x, y, r + 3, '#e7453f')
    ball(x, y, r)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    for (let i = 0; i < 24; i++) {
      const d = r * (0.21 + (i % 8) * 0.09)
      dot(Math.cos(i * 2.4) * d, Math.sin(i * 2.4) * d, 1 + (i % 3), i % 2 ? '#ffffffce' : '#b2c8e084')
    }
    dot(r * 0.58, 0, r * 0.14, '#accde8')
    dot(-r * 0.42, r * 0.4, r * 0.08, '#accde8')
    ctx.restore()
    return
  }
  ctx.save()
  if (tiers === 3) {
    ctx.translate(310, 89)
    ctx.scale(0.73, 0.73)
    ctx.translate(-310, -146)
  }
  ball(310, 146, 78)
  ctx.lineCap = 'round'
  ctx.lineWidth = 24
  ctx.strokeStyle = '#c93338'
  ctx.beginPath()
  ctx.moveTo(248, 198)
  ctx.quadraticCurveTo(310, 223, 372, 198)
  ctx.lineTo(388, 271)
  ctx.stroke()
  dot(310, 73, 57, '#cb3235')
  dot(350, 26, 18, 'white')
  ctx.strokeStyle = 'white'
  ctx.beginPath()
  ctx.moveTo(250, 85)
  ctx.lineTo(370, 85)
  ctx.stroke()
  for (const side of [-1, 1]) {
    dot(310 + side * 30, 135, 8, '#342734')
    dot(310 + side * 49, 156, 10, '#ffb5aa')
  }
  for (let i = -2; i <= 2; i++) dot(310 + i * 12, 179 - i * i * 2, 4, '#523f46')
  ctx.fillStyle = '#ed8524'
  ctx.beginPath()
  ctx.moveTo(302, 145)
  ctx.lineTo(344, 157)
  ctx.lineTo(302, 161)
  ctx.fill()
  ctx.restore()
}

export function SnowGame({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [ranking, show] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [initial] = useState(() => start())
  const game = useRef(initial)
  const artwork = useRef<Artwork>({})
  const [outfit, change] = useState(classic)
  const [loaded, setLoaded] = useState('')
  const [failed, setFailed] = useState('')
  const [retry, tryAgain] = useState(0)
  const clock = useRef<HTMLSpanElement>(null)
  const [count, update] = useState(0)
  const [tiers, setTiers] = useState<Tiers>(2)
  const done = count === perStage * tiers
  const src = portrait(outfit, tiers)
  function reset(next: Tiers) {
    game.current = start(next)
    if (clock.current) clock.current.textContent = seconds(0)
    setTiers(next)
    artwork.current.popo = undefined
    setLoaded('')
    show(false)
    update(0)
    paint(canvas.current!.getContext('2d')!, game.current, artwork.current)
    canvas.current!.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!done) return
    let active = true
    const image = new Image()
    image.src = src
    setFailed('')
    setLoaded('')
    image
      .decode()
      .then(() => {
        if (!active) return
        artwork.current.popo = image
        paint(canvas.current!.getContext('2d')!, game.current, artwork.current)
        setLoaded(src)
      })
      .catch(() => {
        if (active) setFailed(src)
      })
    return () => {
      active = false
    }
  }, [done, src, retry])
  useEffect(() => {
    const sheet = dialog.current!
    sheet.showModal()
    const node = canvas.current!
    const ctx = node.getContext('2d')!
    const timer = window.setInterval(() => {
      const state = game.current
      if (clock.current && state.started && !state.elapsed)
        clock.current.textContent = seconds(performance.now() - state.started)
    }, 80)
    let frame = 0
    const draw = () => {
      frame = 0
      paint(ctx, game.current, artwork.current)
    }
    draw()
    const field = new Image()
    field.src = art('snowfield')
    let active = true
    field
      .decode()
      .then(() => {
        if (!active) return
        artwork.current.field = field
        if (!frame) frame = requestAnimationFrame(draw)
      })
      .catch(() => {}) // Keep the procedural snowman playable offline if an image is unavailable.
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    function move(x: number, y: number) {
      const state = game.current
      if (state.stage === state.tiers) return
      x = Math.max(25, Math.min(595, x))
      y = Math.max(25, Math.min(395, y))
      const previous = state.stage * perStage + state.collected.size
      const dx = x - state.x,
        dy = y - state.y
      const distance = Math.hypot(dx, dy)
      if (!distance) return
      if (!state.started) state.started = performance.now()
      // Sweep the segment so fast touch gestures do not skip snow.
      courses[state.stage].points.forEach(([px, py], i) => {
        const t = Math.max(
          0,
          Math.min(1, ((px - state.x) * dx + (py - state.y) * dy) / (distance * distance)),
        )
        if (Math.hypot(px - state.x - t * dx, py - state.y - t * dy) < 46 + state.collected.size * 5)
          state.collected.add(i)
      })
      const last = state.trail.at(-1)
      if (!reduced.matches && (!last || Math.hypot(x - last[0], y - last[1]) > 10)) {
        state.trail.push([state.x, state.y, 16 + state.collected.size * 4])
        if (state.trail.length > 16) state.trail.shift()
      }
      state.x = x
      state.y = y
      state.angle += distance / 50
      if (state.collected.size === perStage) {
        const elapsed = Math.max(1, Math.round(performance.now() - state.started))
        state.splits.push(elapsed - state.splits.reduce((sum, split) => sum + split, 0))
        state.stage++
        if (state.stage === state.tiers) {
          state.elapsed = elapsed
          submit(board[state.tiers], state.elapsed)
          show(false)
          sheet.scrollTop = 0
        }
        state.trail.length = 0
        state.collected.clear()
        state.x = 310
        state.y = state.stage === 2 ? 90 : 240
      }
      const total = state.stage * perStage + state.collected.size
      if (previous !== total) update(total)
      if (!frame) frame = requestAnimationFrame(draw)
    }
    function roll(e: PointerEvent) {
      if (!e.isPrimary || game.current.stage === game.current.tiers) return
      if (e.type === 'pointerdown') node.setPointerCapture(e.pointerId)
      if (!node.hasPointerCapture(e.pointerId)) return
      const rect = node.getBoundingClientRect()
      move(((e.clientX - rect.left) * 620) / rect.width, ((e.clientY - rect.top) * 420) / rect.height)
    }
    function key(e: KeyboardEvent) {
      if (game.current.stage === game.current.tiers) return
      const { x, y } = game.current
      const dirs: Record<string, number[]> = {
        ArrowUp: [0, -30],
        ArrowDown: [0, 30],
        ArrowLeft: [-30, 0],
        ArrowRight: [30, 0],
      }
      const dir = dirs[e.key]
      if (!dir) return
      e.preventDefault()
      move(x + dir[0], y + dir[1])
    }
    node.addEventListener('pointerdown', roll)
    node.addEventListener('pointermove', roll)
    node.addEventListener('keydown', key)
    node.focus()
    return () => {
      active = false
      sheet.close()
      clearInterval(timer)
      cancelAnimationFrame(frame)
      node.removeEventListener('pointerdown', roll)
      node.removeEventListener('pointermove', roll)
      node.removeEventListener('keydown', key)
    }
  }, [])
  const content = (
    <>
      <h2 id="snow-title">{done ? tiers + '단 포포 꾸미기' : '눈사람 만들기'}</h2>
      {!done && (
        <div className="snow-levels" role="group" aria-label="눈사람 높이">
          {([2, 3] as const).map((n) => (
            <button
              key={n}
              aria-pressed={tiers === n}
              disabled={count > 0 && n !== tiers}
              onClick={() => {
                if (n !== tiers) reset(n)
              }}
            >
              {n}단 · 눈 {n * perStage}개
            </button>
          ))}
        </div>
      )}
      {!done && <div className="snow-course">
        <strong>{courses[Math.floor(count / perStage)].name}</strong>
        <span ref={clock}>{seconds(0)}</span>
      </div>}
      <canvas
        ref={canvas}
        width={1240}
        height={840}
        tabIndex={done ? -1 : 0}
        style={{ touchAction: done ? 'auto' : 'none' }}
        aria-label={
          done ? '포포 완성! ' + describe(outfit) : '눈밭에서 드래그하거나 방향키로 눈덩이 굴리기'
        }
      />
      <div role="status" className="snow-record">
        {done
          ? (game.current.previousBest !== null && game.current.elapsed < game.current.previousBest
            ? '개인 최고 기록 · ' : '완성 기록 · ') + (game.current.elapsed / 1000).toFixed(3) + '초'
          : parts[tiers][Math.floor(count / perStage)] +
            ' · ' +
            (count % perStage) +
            ' / ' +
            perStage}
      </div>
      {game.current.splits.length > 0 && (
        <div className="snow-splits">
          {game.current.splits.map((ms, i) => <span key={i}>{parts[tiers][i]} {seconds(ms)}</span>)}
        </div>
      )}
      {done ? (
        <>
          <SnowWardrobe outfit={outfit} change={change} />
          {failed === src && (
            <button className="v-back" onClick={() => tryAgain((n) => n + 1)}>
              이미지를 불러오지 못했어요. 다시 시도
            </button>
          )}
          <div className="snow-actions">
            <button
              disabled={loaded !== src}
              className="v-primary"
              onClick={() => {
                paint(canvas.current!.getContext('2d')!, game.current, artwork.current)
                const a = document.createElement('a')
                a.href = canvas.current!.toDataURL()
                a.download = tiers === 3 ? '3단-눈사람-포포.png' : '눈사람-포포.png'
                a.click()
              }}
            >
              <Camera /> 사진 저장
            </button>
            <button className="v-back" onClick={() => reset(tiers)}>
              <RotateCcw size={17} /> 다시 만들기
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="snow-progress" aria-hidden>
            {Array.from({ length: perStage * tiers }, (_, i) => (
              <i key={i} className={i < count ? 'filled' : ''} />
            ))}
          </div>
          <p className="v-note">
            드래그하거나 방향키로 눈 8개를 모으면 다음 코스가 열려요. 첫 이동부터 시간을 재요.
          </p>
        </>
      )}
      {!done && <button className="v-back snow-rank" onClick={() => reset(tiers)}>
        <RotateCcw size={16} /> 처음부터 다시
      </button>}
      <button className="v-back snow-rank" aria-expanded={ranking} onClick={() => show(!ranking)}>
        <Trophy size={16} /> {tiers}단 눈사람 만들기 랭킹
      </button>
      {ranking && <Ranking key={tiers + String(done)} game={board[tiers]} />}
    </>
  )
  return (
    <dialog ref={dialog} className="v-sheet snow-game" aria-labelledby="snow-title" onCancel={onClose}>
      <article className={done ? 'snow-done' : ''}>
        <button className="v-close" aria-label="닫기" onClick={onClose}>
          <X />
        </button>
        {content}
      </article>
    </dialog>
  )
}

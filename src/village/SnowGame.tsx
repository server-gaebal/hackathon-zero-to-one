import { useEffect, useRef, useState } from 'react'
import { art } from './world'
import { Ranking, submit } from './Ranking'
import { Camera, X } from 'lucide-react'

const piles = [
  [90, 240],
  [180, 120],
  [320, 100],
  [475, 125],
  [540, 245],
  [460, 340],
  [300, 365],
  [160, 340],
]
function start() {
  return { started: 0, elapsed: 0, x: 310, y: 240, angle: 0, collected: new Set<number>(), stage: 0 }
}
type Snow = ReturnType<typeof start>

type Artwork = { field: HTMLImageElement; popo: HTMLImageElement }

function paint(ctx: CanvasRenderingContext2D, game: Snow, artwork: Artwork | null) {
  const { stage, collected, x, y, angle } = game
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.fillStyle = '#94b5d5'
  ctx.fillRect(0, 0, 620, 420)
  if (artwork) {
    ctx.drawImage(artwork.field, -50, 0, 720, 420)
    if (stage < 2) {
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
  if (stage === 2 && artwork) {
    shadow(310, 382, 154)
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
  if (stage > 0) {
    shadow(310, 375, 145)
    ball(310, 280, 105)
    for (const y of [255, 295, 335]) dot(310, y, 9, '#57382d')
  }
  if (stage < 2) {
    piles.forEach(([px, py], i) => {
      if (!collected.has(i)) {
        shadow(px, py + 19, 33)
        dot(px, py, 23, '#fff2c8')
        ball(px, py, 21)
        dot(px - 6, py - 6, 6, 'white')
      }
    })
    const r = 26 + collected.size * (stage ? 6 : 9)
    shadow(x, y + r * 0.87, r * 1.24)
    dot(x, y, r + 3, '#e7453f')
    ball(x, y, r)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    dot(r * 0.58, 0, r * 0.14, '#accde8')
    dot(-r * 0.42, r * 0.4, r * 0.08, '#accde8')
    ctx.restore()
    return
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
}

export function SnowGame({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [ranking, show] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const game = useRef(start())
  const artwork = useRef<Artwork | null>(null)
  const [count, update] = useState(0)
  useEffect(() => {
    const sheet = dialog.current!
    sheet.showModal()
    const node = canvas.current!
    const ctx = node.getContext('2d')!
    let frame = 0
    const draw = () => {
      frame = 0
      paint(ctx, game.current, artwork.current)
    }
    draw()
    const field = new Image()
    const popo = new Image()
    field.src = art('snowfield')
    popo.src = art('popo')
    let active = true
    Promise.all([field.decode(), popo.decode()])
      .then(() => {
        if (!active) return
        artwork.current = { field, popo }
        if (!frame) frame = requestAnimationFrame(draw)
      })
      .catch(() => {}) // Keep the procedural snowman playable offline if an image is unavailable.
    function move(x: number, y: number) {
      const state = game.current
      if (state.stage === 2) return
      x = Math.max(25, Math.min(595, x))
      y = Math.max(25, Math.min(395, y))
      const previous = state.collected.size
      const dx = x - state.x,
        dy = y - state.y
      const distance = Math.hypot(dx, dy)
      if (!distance) return
      if (!state.started) state.started = performance.now()
      // Sweep the segment so fast touch gestures do not skip snow.
      piles.forEach(([px, py], i) => {
        const t = Math.max(
          0,
          Math.min(1, ((px - state.x) * dx + (py - state.y) * dy) / (distance * distance)),
        )
        if (Math.hypot(px - state.x - t * dx, py - state.y - t * dy) < 46 + state.collected.size * 5)
          state.collected.add(i)
      })
      state.x = x
      state.y = y
      state.angle += distance / 50
      if (state.collected.size === piles.length) {
        state.stage++
        if (state.stage === 2) {
          state.elapsed = Math.max(1, Math.round(performance.now() - state.started))
          submit('snow', state.elapsed)
          show(true)
        }
        state.collected.clear()
        state.x = 310
        state.y = 240
      }
      if (previous !== state.collected.size) update(state.stage * piles.length + state.collected.size)
      if (!frame) frame = requestAnimationFrame(draw)
    }
    function roll(e: PointerEvent) {
      if (!e.isPrimary) return
      if (e.type === 'pointerdown') node.setPointerCapture(e.pointerId)
      if (!node.hasPointerCapture(e.pointerId)) return
      const rect = node.getBoundingClientRect()
      move(((e.clientX - rect.left) * 620) / rect.width, ((e.clientY - rect.top) * 420) / rect.height)
    }
    function key(e: KeyboardEvent) {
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
      cancelAnimationFrame(frame)
      node.removeEventListener('pointerdown', roll)
      node.removeEventListener('pointermove', roll)
      node.removeEventListener('keydown', key)
    }
  }, [])
  const done = count === piles.length * 2
  const content = (
    <>
      <h2 id="snow-title">{done ? '포포 완성!' : '눈사람 만들기'}</h2>
      <canvas
        ref={canvas}
        width={1240}
        height={840}
        tabIndex={0}
        style={{ touchAction: 'none' }}
        aria-label="눈밭에서 드래그하거나 방향키로 눈덩이 굴리기"
      />
      <div role="status">
        {done
          ? '완성 기록 · ' + (game.current.elapsed / 1000).toFixed(3) + '초'
          : (count < piles.length ? '몸통' : '머리') +
            ' · ' +
            (count % piles.length) +
            ' / ' +
            piles.length}
      </div>
      {done ? (
        <>
          <button
            className="v-primary"
            onClick={() => {
              paint(canvas.current!.getContext('2d')!, game.current, artwork.current)
              const a = document.createElement('a')
              a.href = canvas.current!.toDataURL()
              a.download = '눈사람-포포.png'
              a.click()
            }}
          >
            <Camera /> 사진 저장
          </button>
          <button
            className="v-back"
            onClick={() => {
              game.current = start()
              show(false)
              update(0)
              paint(canvas.current!.getContext('2d')!, game.current, artwork.current)
              canvas.current!.focus()
            }}
          >
            다시 만들기
          </button>
        </>
      ) : (
        <p className="v-note">
          손가락이나 마우스로 눈덩이를 굴려 작은 눈을 모두 모아 봐요. 방향키도 쓸 수 있어요.
        </p>
      )}
      <button className="v-back" aria-expanded={ranking} onClick={() => show(!ranking)}>
        눈사람 만들기 랭킹
      </button>
      {ranking && <Ranking key={String(done)} game="snow" />}
    </>
  )
  return (
    <dialog ref={dialog} className="v-sheet" aria-labelledby="snow-title" onCancel={onClose}>
      <article>
        <button className="v-close" aria-label="닫기" onClick={onClose}>
          <X />
        </button>
        {content}
      </article>
    </dialog>
  )
}

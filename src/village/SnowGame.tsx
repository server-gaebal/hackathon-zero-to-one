import { useEffect, useRef, useState } from 'react'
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

function paint(ctx: CanvasRenderingContext2D, game: Snow) {
  const { stage, collected, x, y, angle } = game
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  const sky = ctx.createLinearGradient(0, 0, 0, 420)
  sky.addColorStop(0, '#284971')
  sky.addColorStop(0.42, '#87b2d9')
  sky.addColorStop(0.43, '#e3f6ff')
  sky.addColorStop(1, '#b6d4ed')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 620, 420)
  function dot(x: number, y: number, r: number, color: string | CanvasGradient) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 7)
    ctx.fill()
  }
  dot(505, 54, 32, '#fff1ba')
  for (let i = 0; i < 8; i++) {
    const x = i * 90
    for (let j = 0; j < 3; j++) {
      const base = 190 - j * 32
      ctx.fillStyle = i % 2 ? '#386e76' : '#23505d'
      ctx.beginPath()
      ctx.moveTo(x - 65 + j * 12, base)
      ctx.lineTo(x, base - 85)
      ctx.lineTo(x + 65 - j * 12, base)
      ctx.fill()
    }
  }
  for (let i = 0; i < 55; i++) dot((i * 137) % 620, (i * 71) % 215, 1 + (i % 3), '#ffffffce')
  function ball(x: number, y: number, r: number) {
    const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r)
    shade.addColorStop(0, 'white')
    shade.addColorStop(0.73, '#eefaff')
    shade.addColorStop(1, '#90b5df')
    dot(x, y, r, shade)
  }
  if (stage > 0) {
    ctx.fillStyle = '#739bc565'
    ctx.beginPath()
    ctx.ellipse(310, 375, 120, 21, 0, 0, 7)
    ctx.fill()
    ball(310, 280, 105)
    for (const y of [255, 295, 335]) dot(310, y, 9, '#57382d')
  }
  if (stage < 2) {
    piles.forEach(([px, py], i) => {
      if (!collected.has(i)) {
        dot(px, py, 24, '#679ed7')
        ball(px, py, 21)
        dot(px - 6, py - 6, 6, 'white')
      }
    })
    const r = 26 + collected.size * (stage ? 6 : 9)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ball(0, 0, r)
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
  const [count, update] = useState(0)
  useEffect(() => {
    const sheet = dialog.current!
    sheet.showModal()
    const node = canvas.current!
    const ctx = node.getContext('2d')!
    let frame = 0
    const draw = () => {
      frame = 0
      paint(ctx, game.current)
    }
    draw()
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
              paint(canvas.current!.getContext('2d')!, game.current)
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

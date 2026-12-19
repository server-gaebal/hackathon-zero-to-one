import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './wishSky.css'

// Offsets from the centre of the sky, in units of the responsive star spacing.
const slots = [[0, 0], [-1.3, 0.55], [1.5, -0.28], [-2.4, -0.24], [2.6, 0.52],
  [0.8, 0.96], [-0.62, -0.84], [2.78, -0.62], [-2.95, 0.86]]
type Flight = { card: HTMLCanvasElement; rect: DOMRect }
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const tau = Math.PI * 2

export function useWishSky(arrival: string) {
  const [count, setCount] = useState(0)
  const [flight, setFlight] = useState<Flight | null>(null)
  const target = useRef<HTMLDivElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)

  function launch(preview: HTMLCanvasElement) {
    if (flight) return
    // The editor can unmount or be edited again while the card is in the air.
    const card = document.createElement('canvas')
    card.width = preview.width
    card.height = preview.height
    card.getContext('2d')!.drawImage(preview, 0, 0)
    setFlight({ card, rect: preview.getBoundingClientRect() })
    setCount(n => n + 1)
  }

  useLayoutEffect(() => {
    if (!flight) return
    const canvas = overlay.current!
    const ctx = canvas.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const { card, rect } = flight
    let x = 0, y = 0, frame = 0
    function resize() {
      const ratio = Math.min(2, devicePixelRatio, 2800 / innerWidth)
      canvas.width = innerWidth * ratio
      canvas.height = innerHeight * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const goal = target.current!.getBoundingClientRect()
      x = goal.left + goal.width / 2
      y = goal.top + goal.height / 2
    }
    function point(t: number) {
      const u = smooth((t - 0.035) / 0.755) ** 1.45
      // Briefly cradle the card, then let it drift upwards in an S curve.
      const sway = Math.sin(u * tau) * Math.min(74, innerWidth * 0.11)
      const startY = rect.top + rect.height / 2
      const dip = Math.max(18, innerHeight * 0.49 - startY)
      return {
        x: (rect.left + rect.width / 2) * (1 - u) + x * u + sway,
        y: startY * (1 - u) + y * u + Math.sin(Math.PI * clamp(t / 0.52)) * dip,
      }
    }
    function sparkle(px: number, py: number, size: number, alpha: number) {
      ctx.globalAlpha = clamp(alpha)
      ctx.fillStyle = '#fff4b3'
      ctx.beginPath()
      ctx.moveTo(px, py - size)
      ctx.quadraticCurveTo(px, py, px + size * 0.76, py)
      ctx.quadraticCurveTo(px, py, px, py + size)
      ctx.quadraticCurveTo(px, py, px - size * 0.76, py)
      ctx.quadraticCurveTo(px, py, px, py - size)
      ctx.fill()
    }
    const start = performance.now()
    function draw(now: number) {
      const t = clamp((now - start) / 3600)
      if (reduced.matches || t === 1) {
        setFlight(null)
        return
      }
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      const p = point(t)
      const turn = smooth((t - 0.29) / 0.15)
      const burst = clamp((t - 0.76) / 0.24)
      for (let i = 0; i < 52; i++) {
        const age = (t * 4.5 + i * 0.618) % 1
        const tail = point(t - age * 0.18)
        sparkle(tail.x + Math.sin(i * 7) * age * 58, tail.y + age * 37,
          (1 - age) * (3 + i % 7), (1 - age) * smooth(t * 6) * (1 - burst))
      }
      if (turn < 1) {
        const scale = 1 - 0.92 * smooth(t / 0.44)
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(Math.sin(t * tau * 2) * 0.16 + turn * 0.33)
        ctx.scale(scale, scale)
        ctx.globalAlpha = 1 - turn
        ctx.shadowBlur = 24
        ctx.shadowColor = '#ffd974'
        const w = rect.width, h = rect.height
        ctx.beginPath()
        ctx.roundRect(-w / 2, -h / 2, w, h, 14)
        ctx.fillStyle = '#fff6c5'
        ctx.fill()
        ctx.clip()
        ctx.drawImage(card, -w / 2, -h / 2, w, h)
        ctx.restore()
      }
      if (turn > 0) {
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 100)
        glow.addColorStop(0, '#fffce0')
        glow.addColorStop(0.23, '#ffce59ac')
        glow.addColorStop(1, '#ffb13a00')
        ctx.globalAlpha = turn * (1 - burst)
        ctx.fillStyle = glow
        ctx.fillRect(p.x - 100, p.y - 100, 200, 200)
        const r = (34 + 14 * Math.sin(burst * Math.PI)) * turn
        ctx.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = i * tau / 10 + (1 - turn) * 1.4
          const d = i % 2 ? r * 0.5 : r
          ctx.lineTo(p.x + Math.sin(a) * d, p.y - Math.cos(a) * d)
        }
        ctx.lineJoin = 'round'
        ctx.lineWidth = 3
        ctx.strokeStyle = '#fffde5'
        ctx.stroke()
        ctx.fillStyle = '#ffda57'
        ctx.fill()
        if (burst) {
          for (let i = 0; i < 24; i++) {
            const a = i * tau / 24
            const d = 20 + Math.sqrt(burst) * (60 + (i % 5) * 17)
            sparkle(x + Math.sin(a) * d, y + Math.cos(a) * d + 28 * burst ** 2,
              5 + i % 8, 1 - burst)
          }
        }
      }
      frame = requestAnimationFrame(draw)
    }
    resize()
    draw(start)
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [flight])

  const sky = count > 0 && createPortal(
    <div className="wish-sky">
      {flight && <div className="wish-night" aria-hidden="true" />}
      {slots.slice(0, count).map(([x, y], i) => {
        const latest = i === (count - 1) % slots.length
        return (
          <div
            key={i}
            ref={latest ? target : undefined}
            className={'wish-light' + (latest && flight ? ' arriving' : '')}
            aria-hidden="true"
            style={{
              left: 'calc(50% + var(--gap) * ' + x + ')',
              top: 'max(25px, calc(var(--skyline) + var(--gap) * ' + y + '))',
            }}
          >
            <i style={{ animationDelay: -i * 0.43 + 's' }} />
          </div>
        )
      })}
      {flight && <canvas ref={overlay} aria-hidden="true" />}
      <span role="status">{!flight && arrival}</span>
    </div>,
    document.body,
  )
  return { launch, sky, flying: !!flight }
}

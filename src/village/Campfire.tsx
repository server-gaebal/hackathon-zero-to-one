import { useEffect, useRef, useState } from 'react'
import { Camera, Flame } from 'lucide-react'
import { campWalk } from './campWalk'
import { art, type Hero } from './world'

const results = ['조금 더 구워 볼까?', '겉은 바삭, 속은 사르르!', '앗, 너무 오래 구웠어!']
const golden = 2.4
const burnt = 4.2
export function Campfire({ paused, hero }: { paused: boolean; hero: Hero }) {
  const chosen = useRef(hero)
  useEffect(() => {
    chosen.current = hero
  }, [hero])
  const view = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [message, setMessage] = useState('')
  const [playing, setPlaying] = useState(false)
  const timer = useRef(-1)
  const frozen = useRef(paused)
  useEffect(() => {
    frozen.current = paused
  }, [paused])
  function stop() {
    const elapsed = timer.current
    timer.current = -1
    setPlaying(false)
    setMessage(results[elapsed < golden ? 0 : elapsed < burnt ? 1 : 2])
  }
  function toast() {
    if (timer.current >= 0) return stop()
    timer.current = 0
    setPlaying(true)
    setMessage('')
  }
  useEffect(() => {
    const canvas = view.current!
    const ctx = canvas.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const roastingPair = new Image()
    roastingPair.src = art('camp')
    const camp = new Image()
    camp.src = art('camp-empty')
    const walk = campWalk(canvas, () => !frozen.current && timer.current < 0, chosen.current)
    let frame = 0,
      disposed = false,
      last = 0,
      time = 0
    function resize() {
      const k = Math.min(2, devicePixelRatio, 2400 / canvas.clientWidth)
      canvas.width = Math.round(canvas.clientWidth * k)
      canvas.height = Math.round(canvas.clientHeight * k)
    }
    const flakes = Array.from({ length: 163 }, () => [Math.random(), Math.random(), Math.random()])
    function draw(now: number) {
      frame = requestAnimationFrame(draw)
      const delta = Math.min(0.08, (now - last) / 1000)
      if (delta < 0.025 || frozen.current || document.hidden) {
        if (frozen.current || document.hidden) {
          last = now
          walk.clear()
        }
        return
      }
      last = now
      if (!reduce.matches) time += delta
      if (timer.current >= 0) {
        timer.current += delta
        if (timer.current >= 5.5) stop()
      }
      const w = canvas.width,
        h = canvas.height
      const scale = Math.max(w / 24, h / 16, Math.min(w / 7.14, h / 11.9))
      const center = Math.min(2.79, 10 - h / (2 * scale))
      if (timer.current >= 0) walk.clear()
      const player = walk.move(delta, scale, center, timer.current >= 0)
      const closeUp = timer.current >= 0 && roastingPair.naturalWidth > 0
      ctx.save()
      ctx.translate(w / 2 - player.offset * scale, h / 2 + center * scale)
      ctx.scale(scale, scale)
      ctx.drawImage(closeUp ? roastingPair : camp, -12, -10, 24, 16)
      const pulse = 0.079 * Math.sin(time * 6) + 0.042 * Math.sin(13 * time)
      const glow = ctx.createRadialGradient(0, -0.88, 0, 0, -0.88, 3.15 + pulse)
      glow.addColorStop(0, '#ffc449')
      glow.addColorStop(0.32, '#fa702e91')
      glow.addColorStop(1, '#ff541100')
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.51 + pulse
      ctx.fillStyle = glow
      ctx.fillRect(-4, -5, 8, 8)
      ctx.restore()
      function flame(x: number, y: number, r: number, height: number, phase: number, core = false) {
        const lean = 0.167 * Math.sin(time * 4.7 + phase)
        ctx.save()
        ctx.translate(x, y)
        const g = ctx.createLinearGradient(0, 0, 0, -height)
        g.addColorStop(0, core ? '#fff7b4' : '#fff760')
        g.addColorStop(0.49, core ? '#ffea61' : '#ff9f1a')
        g.addColorStop(1, core ? '#ffb51f' : '#ff4410')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(-r, 0.04, -r, -height * 0.4, -r * 0.38, -height * 0.59)
        ctx.quadraticCurveTo(lean, -height * 0.77, lean * 0.78, -height)
        ctx.bezierCurveTo(r + lean, -height * 0.62, r * 0.37, -height * 0.57, r * 0.79, -height * 0.36)
        ctx.quadraticCurveTo(r, -0.04, 0, 0)
        ctx.fill()
        ctx.restore()
      }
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
      for (let i = 0; i < 25; i++) {
        const a = (time * 0.56 + i * 0.379) % 1
        ctx.globalAlpha = 1 - a
        ctx.fillStyle = '#ffcf50'
        ctx.beginPath()
        ctx.arc(Math.sin(i * 18 + a * 4) * (0.45 + a * 0.56), -1 - a * 2.428, 0.026, 0, 7)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (timer.current >= 0) {
        const p = timer.current
        ctx.save()
        ctx.translate(0.256, -1.491)
        ctx.rotate(0.788)
        ctx.fillStyle = '#7e431d'
        ctx.fillRect(0, -0.04, 6, 0.08)
        const g = ctx.createLinearGradient(0, -0.23, 0, 0.23)
        const shade = p < golden ? '#fff1d9' : p < burnt ? '#ffb353' : '#834426'
        g.addColorStop(0, shade)
        g.addColorStop(0.37, p < burnt ? '#fff9de' : '#cb7e41')
        g.addColorStop(1, p < golden ? '#deb487' : '#903a1d')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.roundRect(-0.283, -0.233, 0.596, 0.466, 0.126)
        ctx.fill()
        ctx.restore()
      }
      ctx.restore()
      if (!closeUp) player.draw(ctx, chosen.current)
      for (const [a, b, c] of flakes) {
        ctx.fillStyle = 'white'
        ctx.globalAlpha = 0.3 + c * 0.61
        ctx.beginPath()
        ctx.arc(
          w * a + Math.sin(26 * b + time) * scale * 0.26,
          (h * b + time * (0.18 + c * 0.393) * scale) % h,
          (0.009 + c * 0.021) * scale,
          0,
          7,
        )
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (timer.current >= 0) {
        const u = Math.min(w * 0.72, h * 0.42)
        ctx.save()
        ctx.translate((w - u) / 2, h * 0.775)
        ctx.fillStyle = '#583625'
        ctx.beginPath()
        ctx.roundRect(-4, -4, u + 8, u * 0.061 + 8, 10)
        ctx.fill()
        ctx.fillStyle = '#fff4d4'
        ctx.fillRect(0, 0, u, u * 0.061)
        ctx.fillStyle = '#2ba467'
        ctx.fillRect((u * golden) / 5.5, 0, (u * (burnt - golden)) / 5.5, u * 0.061)
        ctx.fillStyle = '#cb3418'
        ctx.fillRect((u * timer.current) / 5.5 - u * 0.012, -u * 0.015, u * 0.024, u * 0.091)
        ctx.restore()
      }
    }
    resize()
    window.addEventListener('resize', resize)
    camp
      .decode()
      .then(() => {
        if (!disposed) {
          draw(performance.now())
          setReady(true)
        }
      })
      .catch(() => setError(true))
    return () => {
      walk.close()
      disposed = true
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [])
  function save() {
    const a = document.createElement('a')
    a.href = view.current!.toDataURL('image/jpeg', 0.96)
    a.download = '모닥불-광장.jpg'
    a.click()
  }
  return (
    <>
      <canvas
        ref={view}
        className="v-scene"
        aria-label="눈 내리는 광장에서 솔이와 준이가 모닥불에 마시멜로를 구워요."
      />
      <div className="camp-note" role="status">
        {error ? '광장을 불러오지 못했어요.' : playing ? '초록 칸에 오면 꺼내기!' : message}
      </div>
      <div className="v-actions camp-actions">
        <button disabled={!ready} onClick={toast}>
          <Flame />
          {playing ? '꺼내기' : message ? '다시 굽기' : '마시멜로 굽기'}
        </button>
        <button disabled={!ready || playing} onClick={save}>
          <Camera />
          사진 저장
        </button>
      </div>
    </>
  )
}

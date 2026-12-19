import { useEffect, useRef, useState } from 'react'
import { ChevronsRight, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { prepareJourney, duration } from './railway'
import type { Hero } from './world'

export function firstRide() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return !sessionStorage.getItem('post.arrived')
  } catch {
    return true
  }
}

export function Journey({
  hero,
  music,
  onMusic,
  finish,
}: {
  hero: Hero
  music: boolean
  onMusic: () => void
  finish: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [paused, setPaused] = useState(false)
  const pause = useRef(false)
  const end = useRef(finish)
  function toggle() {
    pause.current = !pause.current
    setPaused(pause.current)
  }
  useEffect(() => {
    const target = canvas.current!
    const overlay = dialog.current!
    overlay.showModal()
    target.focus()
    let cancelled = false,
      id = 0
    function resize() {
      const k = Math.min(2, devicePixelRatio, 2048 / innerWidth)
      target.width = Math.round(k * innerWidth)
      target.height = Math.round(k * innerHeight)
      target.dataset.resized = '1'
    }
    resize()
    window.addEventListener('resize', resize)
    prepareJourney(target, hero)
      .then((paint) => {
        if (cancelled) return
        let time = 0,
          last = performance.now()
        let drawn = -1
        const loop = (now: number) => {
          if (cancelled) return
          if (!pause.current && !document.hidden) time += Math.max(0, Math.min(0.1, (now - last) / 1000))
          last = now
          if (drawn !== time || (pause.current && target.dataset.resized)) {
            paint(time)
            drawn = time
            delete target.dataset.resized
          }
          if (time >= duration - 0.72)
            overlay.style.opacity = String(Math.max(0, (duration - time) / 0.72))
          if (time < duration) id = requestAnimationFrame(loop)
          else end.current()
        }
        loop(last)
      })
      .catch(() => {
        if (!cancelled) end.current()
      })
    return () => {
      cancelled = true
      cancelAnimationFrame(id)
      window.removeEventListener('resize', resize)
      overlay.close()
    }
  }, [hero])
  return (
    <dialog className="v-journey" ref={dialog} onCancel={finish} aria-label="크리스마스 열차 여행">
      <canvas
        ref={canvas}
        tabIndex={-1}
        aria-label="첫눈 환승역에서 성탄 특급을 타고 크리스마스 마을에 도착한 솔이와 준이가 만나 서로를 안아요."
      />
      <footer>
        <button onClick={toggle} aria-label={paused ? '재생' : '일시 정지'}>
          {paused ? <Play /> : <Pause />}
        </button>
        <button onClick={onMusic} aria-label={music ? '음악 끄기' : '음악 켜기'}>
          {music ? <Volume2 /> : <VolumeX />}
        </button>
        <button onClick={finish}>
          건너뛰기 <ChevronsRight />
        </button>
      </footer>
    </dialog>
  )
}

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
  onApproach,
  finish,
}: {
  hero: Hero
  music: boolean
  onMusic: () => void
  onApproach?: () => void
  finish: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [paused, setPaused] = useState(false)
  const pause = useRef(false)
  const end = useRef(finish)
  const approach = useRef(onApproach)
  const wake = useRef<(() => void) | null>(null)
  function toggle() {
    pause.current = !pause.current
    setPaused(pause.current)
    wake.current?.()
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
      wake.current?.()
    }
    resize()
    window.addEventListener('resize', resize)
    prepareJourney(target, hero)
      .then((paint) => {
        if (cancelled) return
        let time = 0,
          last = performance.now()
        const restart = () => {
          cancelAnimationFrame(id)
          last = performance.now()
          if (!document.hidden) id = requestAnimationFrame(loop)
        }
        const loop = (now: number) => {
          if (cancelled || document.hidden) return
          if (!pause.current) time += Math.max(0, Math.min(0.1, (now - last) / 1000))
          last = now
          paint(time)
          if (time >= 12 && approach.current) {
            approach.current()
            approach.current = undefined
          }
          if (time >= duration - 0.72)
            overlay.style.opacity = String(Math.max(0, (duration - time) / 0.72))
          if (time >= duration) end.current()
          else if (!pause.current) id = requestAnimationFrame(loop)
        }
        wake.current = restart
        document.addEventListener('visibilitychange', restart)
        loop(last)
      })
      .catch(() => {
        if (!cancelled) end.current()
      })
    return () => {
      cancelled = true
      if (wake.current) document.removeEventListener('visibilitychange', wake.current)
      wake.current = null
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

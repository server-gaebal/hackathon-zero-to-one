import { useEffect, useState } from 'react'
import { art } from '../village/world'

const bird = art('robin')

type Motion = 'IDLE' | 'WAVE' | 'TALK' | 'LISTEN' | 'THINK' | 'SEAL' | 'OPEN' | 'HAPPY'

// Drop in alpha WebM URLs as the character assets arrive.
const clips: Partial<Record<Motion, string>> = {}

export function Guide({ motion }: { motion: Motion }) {
  const [failed, setFailed] = useState(false)
  const [reduce, setReduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReduce(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  const clip = clips[motion]
  return <span className="guide" data-motion={motion} aria-hidden>
    {clip && !failed && !reduce
      ? <video key={clip} src={clip} muted playsInline autoPlay poster={bird}
          loop={['IDLE', 'TALK', 'LISTEN', 'THINK'].includes(motion)} onError={() => setFailed(true)} />
      : <img src={bird} alt="" />}
  </span>
}

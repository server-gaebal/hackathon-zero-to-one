import { useEffect, useState } from 'react'
import { DoorOpen, Music2 } from 'lucide-react'
import { art, type Hero } from './world'
import { PostRoom } from './PostRoom'
import { PostMusician } from './PostMusician'
import { PostCounter } from './PostCounter'
import './postOffice.css'

export function PostOffice({
  hero,
  paused,
  write,
  leave,
}: {
  hero: Hero
  paused: boolean
  write: () => void
  leave: () => void
}) {
  const [active, wave] = useState(false)
  useEffect(() => {
    if (paused) return
    function key(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.code === 'KeyE') write()
      if (e.code === 'Escape') leave()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [paused, write, leave])
  return (
    <section className="v-scene post-interior" aria-label="X우체국 접수 창구">
      <div className="post-stage">
        <PostBackdrop active={active && !paused} />
        <img className="post-visitor" src={art(hero + '-back1')} alt="" />
        <button
          className="post-service"
          aria-label="강아지 우체부 구구에게 X 정보 접수하기"
          onPointerEnter={() => wave(true)}
          onPointerLeave={() => wave(false)}
          onFocus={() => wave(true)}
          onBlur={() => wave(false)}
          onClick={write}
        />
      </div>
      <button className="post-exit" onClick={leave}>
        <DoorOpen size={18} /> 밖으로
      </button>
    </section>
  )
}

export function PostBackdrop({ active }: { active: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed)
    return (
      <>
        <PostRoom />
        <div className="post-clerk">
          <PostMusician active={active} />
        </div>
        <PostCounter />
      </>
    )
  return (
    <>
      <img className="post-render" src={art('postroom')} alt="" onError={() => setFailed(true)} />
      {active && (
        <img
          className="post-render post-smile"
          src={art('postroom-smile')}
          alt=""
          onError={(e) => {
            e.currentTarget.hidden = true
            e.currentTarget.style.display = 'none'
          }}
        />
      )}
      <Music2 className="post-melody first" aria-hidden="true" />
      <Music2 className="post-melody second" aria-hidden="true" />
    </>
  )
}

const questions = [
  ['X의 별명', '예) 눈송이'],
  ['처음 만난 곳', '예) 학교 축제'],
  ['그때의 직업이나 학교', '예) 대학생'],
  ['나와의 나이 차이', '예) 동갑'],
  ['연인이 된 날', '예) 크리스마스 이브'],
  ['함께한 기간', '예) 1년 반'],
  ['X의 생일', '예) 12월 25일'],
]

export function Memories({ values, change }: { values: string[]; change?: (items: string[]) => void }) {
  return (
    <div className="post-memories">
      {questions.map(([label, hint], i) =>
        change ? (
          <label key={label}>
            {label}
            <input
              autoComplete="off"
              maxLength={38}
              placeholder={hint}
              value={values[i] ?? ''}
              onChange={(e) => {
                const next = [...values]
                next[i] = e.target.value
                change(next)
              }}
            />
          </label>
        ) : (
          values[i] && (
            <div key={label}>
              {label}
              <strong>{values[i]}</strong>
            </div>
          )
        ),
      )}
    </div>
  )
}

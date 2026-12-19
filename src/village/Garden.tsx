import { xMatchingEnabled } from '../config/x-matching'
import { useEffect, useRef, useState } from 'react'
import { Flame, Mail, X } from 'lucide-react'
import { art, type Hero } from './world'
import { WinterMap } from './WinterMap'
import './garden.css'

const wishes = [
  '그때 참 고마웠어.',
  '미안하다는 말이 늦었지.',
  '다시 한 번 웃으며 만나고 싶어.',
  '어디에 있든 잘 지내길 바라.',
]

export function Garden({ hero, paused, find, sample = false }: { sample?: boolean; hero: Hero; paused: boolean; find: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [choosing, choose] = useState(false)
  const [wish, release] = useState(sample ? wishes[3] : '')
  useEffect(() => {
    if (!wish) return
    const timer = setTimeout(() => release(''), 6200)
    return () => clearTimeout(timer)
  }, [wish])
  function light() {
    if (wish || paused || choosing) return
    choose(true)
    dialog.current?.showModal()
  }
  return (
    <>
      <WinterMap hero={hero} paused={paused || choosing} onLantern={light} />
      {wish && (
        <div role="status" className="garden-flight">
          <img className="garden-lantern" src={art('wish-lantern')} alt="" />
          <span>{wish}</span>
        </div>
      )}
      <div className="v-actions">
        <button disabled={!!wish} onClick={light}>
          <Flame />
          마음등 띄우기
        </button>
        <button onClick={find}>
          <Mail />{xMatchingEnabled ? 'X 찾기' : 'X 매칭 · 추후 예정'}
        </button>
      </div>
      <dialog
        ref={dialog}
        className="v-sheet"
        aria-labelledby="lantern-title"
        onClose={() => choose(false)}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        <article>
          <button className="v-close" aria-label="닫기" onClick={() => dialog.current?.close()}>
            <X />
          </button>
          <h2 id="lantern-title">마음등에 담을 말</h2>
          <p>여기서는 나만 볼 수 있어. 상대에게 전송되지 않아.</p>
          {wishes.map((text) => (
            <button
              key={text}
              className="v-choice green"
              onClick={() => {
                dialog.current?.close()
                release(text)
              }}
            >
              <Flame size={19} />
              {text}
            </button>
          ))}
        </article>
      </dialog>
    </>
  )
}

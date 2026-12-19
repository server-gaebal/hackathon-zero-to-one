import { useEffect, useRef, useState } from 'react'
import { art } from './world'
import './first-snow.css'

const source =
  (globalThis as { villageFilm?: string }).villageFilm ??
  import.meta.env.BASE_URL + 'village/first-snow.mp4'

const scenes = [
  ['첫눈이 내리던 날', '헤어진 네가', '또 생각났어.'],
  ['그날 밤', '너도 가끔', '우리를 떠올릴까?'],
  ['보내지 못한 말', '아직도 나를', '기억하고 있을까?'],
  ['X우체국', '함께한 기억 여섯 가지를', '각자 편지에 적어요.'],
]

export function FirstSnow({
  paused,
  finish,
  fallback,
}: {
  paused: boolean
  finish: () => void
  fallback: () => void
}) {
  const reel = useRef<HTMLVideoElement>(null)
  const progress = useRef<HTMLElement>(null)
  const [scene, cut] = useState(0)
  const [ending, end] = useState(false)
  useEffect(() => {
    const video = reel.current!
    if (ending) return
    if (paused) {
      video.pause()
      return
    }
    let active = true
    void video.play().catch(() => {
      if (active) fallback()
    })
    return () => {
      active = false
    }
  }, [paused, ending, fallback])

  return (
    <section className="first-snow">
      <div className="fs-light" style={{ backgroundImage: 'url(' + art('winter-mailbox') + ')' }} />
      <div className="fs-frame">
        <video
          ref={reel}
          muted
          playsInline
          preload="auto"
          poster={art('winter-start')}
          src={source}
          aria-label="첫눈 내리는 밤, 두 사람의 사진을 바라보다가 안부를 적어 빨간 우체통에 넣어요."
          onError={fallback}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime
            cut(t < 2.7 ? 0 : t < 5.4 ? 1 : t < 7.8 ? 2 : 3)
            if (progress.current) progress.current.style.transform = 'scaleX(' + t / 20.4 + ')'
          }}
          onEnded={() => end(true)}
        />
      </div>
      {!ending ? (
        <div className={'fs-copy fs-scene-' + scene} key={scene}>
          <small>{scenes[scene][0]}</small>
          {scenes[scene][1]}
          <br />
          {scenes[scene][2]}
        </div>
      ) : (
        <div className="fs-ending">
          <div className="fs-flakes" aria-hidden />
          <div className="fs-visual">
            <div className="fs-letters" aria-hidden>
              <img src={art('match-letter')} alt="" />
              <img src={art('match-letter')} alt="" />
              <img src={art('match-heart')} alt="" />
            </div>
            <div className="fs-chat">
              <span>오랜만이야.</span>
              <span>나도 네 생각 했어.</span>
            </div>
            <img className="fs-photo" src={art('winter-photo')} alt="첫눈에 함께 웃던 두 사람의 사진" />
          </div>
          <div className="fs-copy fs-match">
            <small>X 매칭 · 추후 예정</small>두 편지의 기억이 닮으면
            <br />
            연결을 제안할 예정이에요.
          </div>
          <div className="fs-copy fs-consent">
            <small>익명 대화 · 추후 예정</small>둘 다 동의하면
            <br />
            첫인사를 나눌 수 있어요.
          </div>
          <div className="fs-copy fs-story">
            <small>사연 게시판 · 재회 후기 예시</small>“우리, 첫눈이 오던 날<br />
            다시 만났어요.”
          </div>
        </div>
      )}
      <div className="fs-progress" aria-hidden>
        {ending ? (
          <i key="end" className="fs-last" onAnimationEnd={finish} />
        ) : (
          <i key="start" ref={progress} />
        )}
      </div>
    </section>
  )
}

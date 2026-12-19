import { LetterIntro } from './LetterIntro'
import { useCallback, useEffect, useState } from 'react'
import { ChevronsRight, Mail, Pause, Play, RotateCcw } from 'lucide-react'
import { FirstSnow } from './FirstSnow'
import './welcome.css'

export function previewFilm() {
  const name = new URLSearchParams(location.search).get('intro')
  return name === 'snowfall' || name === 'letter' || name === 'memory' || name === 'board'
}

export function Welcome({ finish }: { finish: () => void }) {
  const [unavailable, fail] = useState(false)
  const fallback = useCallback(() => fail(true), [])
  const [run, restart] = useState(0)
  const [paused, pause] = useState(false)
  const [hidden, hide] = useState(document.hidden)
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const still = reduced
  useEffect(() => {
    const visibility = () => hide(document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') finish()
      if (!still && e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        if (!e.repeat) pause((value) => !value)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [finish, still])
  function replay() {
    fail(false)
    restart((n) => n + 1)
    pause(false)
  }
  return (
    <main className="welcome-film" aria-label="x-mas · 첫눈" data-paused={hidden || paused}>
      <div className="welcome-stage" key={run}>
        {still ? (
          <div className="welcome-still">
            <Mail size={52} />
            <h1>
              헤어진 그 사람도
              <br />
              나를 떠올릴까요?
            </h1>
            <p>
              X우체국에 각자 여섯 가지 기억을 적어요.
              <br />
              기억이 비슷하면 서로에게 매칭을 제안해요.
              <br />둘 다 동의하면 익명 대화가 열려요.
            </p>
            <p>
              사연 게시판에서 그리운 마음을 나누고
              <br />
              다시 만난 사람들의 후기도 읽어 보세요.
            </p>
          </div>
        ) : unavailable ? (
          <>
            <LetterIntro />
            <div className="welcome-clock" aria-hidden><i onAnimationEnd={finish} /></div>
          </>
        ) : (
          <FirstSnow paused={hidden || paused} finish={finish} fallback={fallback} />
        )}
      </div>
      <header>
        <span>
          <img src={document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href} width="32" height="32" alt="" />
          x-mas
        </span>
        <button onClick={finish}>
          {still ? '계속하기' : '건너뛰기'}
          <ChevronsRight size={18} />
        </button>
      </header>
      <footer>
        {!still && (
          <button aria-label={paused ? '재생' : '일시정지'} onClick={() => pause(!paused)}>
            {paused ? <Play size={18} /> : <Pause size={18} />}
          </button>
        )}
        {!reduced && (
          <button aria-label="처음부터 다시 보기" onClick={replay}>
            <RotateCcw size={17} />
            {unavailable && '영상 다시 시도'}
          </button>
        )}
      </footer>
    </main>
  )
}

import { createRoot } from 'react-dom/client'
import { useState, useRef, useEffect, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Play, Pause, RotateCcw, X, MailOpen, Gift } from 'lucide-react'
import '../../hackathon-design-system.css'
import '../christmas/theme.css'
import { Questions } from '../christmas/Questions'
import { Room, type RoomState } from '../christmas/Room'
import { WinterMap } from '../village/WinterMap'
import { Stories } from '../village/Stories'
import { Garden } from '../village/Garden'
import { DemoMatch } from '../village/Dates'
import { Wish } from '../village/Village'
import { useWishSky } from '../WishSky'
import { Candy } from '../village/TreatBox'
import { art } from '../village/world'
import { FirstSnow } from '../village/FirstSnow'
import './tour.css'

const chapters = [
  ['첫눈', 104],
  ['X우체국', 21],
  ['기억 편지', 60],
  ['서로의 수락', 36],
  ['익명 대화', 33],
  ['사연 게시판', 28],
  ['재회의 정원', 30],
  ['눈꽃 소개팅', 51],
  ['선물 편지', 34],
  ['소원 카드', 39],
  ['캐릭터 선택', 14],
] as const
const total = chapters.reduce((s, c) => s + c[1], 0)
const start = (index: number) => chapters.slice(0, index).reduce((s, c) => s + c[1], 0)
const skip = () => {}
type Nav = (step: number, hero?: 'sol' | 'jun') => void

function Snow({ playing }: { playing: boolean }) {
  const [failed, fail] = useState(false)
  return failed ? (
    <img className="tour-film" src={art('winter-start')} alt="첫눈" />
  ) : (
    <FirstSnow paused={!playing} fallback={() => fail(true)} finish={skip} />
  )
}
function BlindDate({ t, go }: { t: number; go: Nav }) {
  const [chosen, select] = useState(false)
  return (
    <Panel>
      <div className="dates">
        {t < 15 && !chosen ? (
          <>
            <div className="date-label">눈꽃 소개팅</div>
            <h2>이번 겨울, 어떤 만남을 원해?</h2>
            {['이상형 매칭', 'NOT X 매칭'].map((name, i) => (
              <button
                className={'date-route' + (i ? ' different' : '')}
                key={name}
                onClick={() => select(true)}
              >
                <img src={art(i ? 'deer-wave' : 'bunny-wave')} alt="" />
                <span>
                  <strong>{name}</strong>
                  {i ? '전 연인과 비슷한 특징은 피하고 싶어' : '내가 바라는 모습과 꼭 맞는 사람'}
                </span>
                <ChevronRight />
              </button>
            ))}
          </>
        ) : (
          <DemoMatch key={String(t >= 33)} sampleChat={t >= 33} hero="sol" exit={() => go(8)} />
        )}
      </div>
    </Panel>
  )
}
function Panel({ children }: { children: ReactNode }) {
  return (
    <section className="village tour-panel">
      <dialog open className="v-sheet">
        <article>{children}</article>
      </dialog>
    </section>
  )
}
function Conversation({ phase, go }: { phase: number; go: Nav }) {
  const initial: RoomState =
    phase < 3
      ? { state: phase === 1 ? 'waiting' : 'candidate', room: 'sample' }
      : {
          state: 'connected',
          room: 'sample',
          messages: [
            { mine: true, code: 'text:첫눈 오던 날 기억나?' },
            { mine: false, code: 'text:응, 같이 걷던 그 골목도.' },
          ].slice(0, phase - 2),
        }
  const state = useRef(initial)
  const [partner, switchSide] = useState(false)
  if (partner) return <Conversation phase={2} go={go} />
  return (
    <div className="world chat-preview" data-scene="BG03">
      <div className="backdrop" />
      <main className="stage">
        <Room
          preview
          paired={false}
          actor={phase === 2 ? 'B' : 'A'}
          initial={initial}
          onHome={() => go(-1)}
          request={async (action, code, _, sender) => {
            if (action === 'accept') {
              if (phase === 2) go(4)
              else state.current = { state: 'waiting', room: 'sample' }
            }
            if (action === 'reject') go(5)
            if (action === 'send' && code && state.current.state === 'connected')
              state.current = {
                ...state.current,
                messages: [...state.current.messages, { mine: sender !== 'B', code }],
              }
            return state.current
          }}
          onSwitch={phase < 2 ? () => switchSide(true) : undefined}
        />
      </main>
    </div>
  )
}
function Letter({ t }: { t: number }) {
  const [message, write] = useState('첫눈 오면 같이 걸을래?')
  const [sealed, seal] = useState(false)
  const [opened, open] = useState(false)
  return (
    <Panel>
      {sealed || t >= 18 ? (
        <>
          <h2>선물 편지가 도착했어요!</h2>
          <p className="v-letter">{message}</p>
          {opened || t >= 27 ? (
            <div className="gift-open">
              <Candy id="gold" />
              황금 마시멜로 + 별빛 스티커
            </div>
          ) : (
            <button className="v-primary" onClick={() => open(true)}>
              <Gift />
              동봉된 선물 열기
            </button>
          )}
        </>
      ) : (
        <>
          <h2>새로운 인연에게</h2>
          <textarea
            aria-label="편지 내용"
            value={message}
            onChange={(e) => write(e.target.value)}
            maxLength={240}
          />
          <p className="tour-candy">
            <Candy id="gold" />
            황금 마시멜로 동봉
          </p>
          <button className="v-primary" disabled={!message.trim()} onClick={() => seal(true)}>
            편지 봉인하기
          </button>
        </>
      )}
    </Panel>
  )
}
function Card({ t }: { t: number }) {
  const { launch, sky, flying } = useWishSky('소원이 하늘의 별이 되었어요.')
  const [sent, send] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!sent && t >= 15)
      stage.current?.querySelector<HTMLButtonElement>('.v-back:not(:disabled)')?.click()
  }, [t, sent])
  return (
    <div ref={stage}>
      {sky}
      {!sent ? (
        <Panel>
          <Wish
            hero="sol"
            initialMessage="내년 첫눈도 너와 함께"
            flying={flying}
            fly={(c) => {
              launch(c)
              send(true)
            }}
          />
        </Panel>
      ) : (
        <div className="tour-night" />
      )}
    </div>
  )
}
function Scene({ index, t, go, playing }: { index: number; t: number; go: Nav; playing: boolean }) {
  switch (index) {
    case 0:
      return <Snow playing={playing} />
    case 1:
      return (
        <main className="village">
          <WinterMap
            hero="sol"
            paused={false}
            onEnter={() => go(2)}
            onNotifications={() => go(3)}
            onStories={() => go(5)}
          />
        </main>
      )
    case 2: {
      const q = Math.min(6, Math.floor(t / 8))
      return (
        <main className="world stage">
          <Questions
            key={q}
            sampleStep={q}
            actor="A"
            busy={false}
            signedIn
            onBack={() => go(1)}
            onSeal={async () => {
              go(3)
              return undefined
            }}
          />
        </main>
      )
    }
    case 3:
    case 4: {
      const phase = index === 3 ? Math.floor(t / 12) : t < 13 ? 3 : 4
      return <Conversation phase={phase} key={phase} go={go} />
    }
    case 5:
      return (
        <Panel>
          <Stories sampleOnly find={() => go(2)} garden={() => go(6)} />
        </Panel>
      )
    case 6:
      return (
        <main className="village">
          <Garden sample hero="sol" paused={false} find={() => go(2)} />
        </main>
      )
    case 7:
      return <BlindDate t={t} go={go} />
    case 10:
      return (
        <Panel>
          <h2>누구와 산책할까?</h2>
          <div className="v-options">
            {['솔이', '준이'].map((name, i) => (
              <button
                key={name}
                aria-pressed={i === 1}
                onClick={() => go(chapters.length, i ? 'jun' : 'sol')}
              >
                <img src={art(i ? 'jun-front' : 'sol-front')} alt="" />
                {name}
              </button>
            ))}
          </div>
        </Panel>
      )
    case 8:
      return <Letter t={t} />
    case 9:
      return <Card t={t} />
    default:
      return null
  }
}
function Tour() {
  const [hero, choose] = useState<'sol' | 'jun'>('jun')
  const [time, seek] = useState(-1)
  const [running, run] = useState(false)
  const [visible, show] = useState(!document.hidden)
  const done = time >= total
  const playing = running && visible && !done
  const index =
    time < 0 ? -1 : done ? chapters.length : chapters.findIndex((_, i) => time < start(i + 1))
  const elapsed = time - start(index)
  function go(i: number, selected?: 'sol' | 'jun') {
    if (i === 0) choose('jun')
    if (selected) choose(selected)
    seek(i < 0 ? -1 : start(i))
    run(i >= 0 && i < chapters.length)
  }
  useEffect(() => {
    const change = () => show(!document.hidden)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        seek(-1)
        run(false)
      }
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,button,select')) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (time < 0 || done) go(0)
        else run((v) => !v)
      }
      if (e.key === 'ArrowRight' && index >= 0 && !done) go(index + 1)
      if (e.key === 'ArrowLeft' && index > 0) go(index - 1)
    }
    document.addEventListener('visibilitychange', change)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('visibilitychange', change)
      window.removeEventListener('keydown', key)
    }
  }, [index, done, time < 0])
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => seek((t) => Math.min(t + 1, total)), 100)
    return () => clearInterval(id)
  }, [playing])
  useEffect(() => {
    document.querySelector('.tour-body')?.scrollTo(0, 0)
  }, [index])
  if (index < 0 || done)
    return (
      <>
        <main className="village" data-place="xpost">
          <WinterMap
            hero={done ? hero : 'sol'}
            paused={false}
            onEnter={() => go(2)}
            onStories={() => go(5)}
            onNotifications={() => go(3)}
          />
        </main>
        <header className="tour-home">
          <strong>
            <img src="./favicon.svg" alt="" width="34" height="34" />
            x-mas
          </strong>
          <button onClick={() => go(0)}>
            {done ? <RotateCcw size={18} /> : <Play size={17} fill="currentColor" />}
            {done ? '다시 시연' : '시연'}
          </button>
        </header>
        <div className="tour-hint">
          {done
            ? '시연이 끝났어요. 다시 보려면 위의 다시 시연을 눌러 주세요.'
            : '상단 시연을 누르면 첫눈부터 캐릭터 선택까지 자동으로 이어져요.'}
        </div>
      </>
    )
  return (
    <div className="tour">
      <header className="tour-bar">
        <strong>
          <MailOpen size={21} /> x-mas
        </strong>
        <select aria-label="시연 장면" value={index} onChange={(e) => go(Number(e.target.value))}>
          {chapters.map(([name], i) => (
            <option key={name} value={i}>
              {String(i + 1).padStart(2, '0')}　{name}
            </option>
          ))}
        </select>
        <span>가상 데이터 시연</span>
        <button aria-label="이전 장면" disabled={index === 0} onClick={() => go(index - 1)}>
          <ChevronLeft />
        </button>
        <button aria-label={playing ? '일시정지' : '계속 재생'} onClick={() => run(!running)}>
          {playing ? <Pause /> : <Play />}
        </button>
        <button aria-label="다음 장면" onClick={() => go(index + 1)}>
          <ChevronRight />
        </button>
        <button aria-label="시연 종료" onClick={() => go(-1)}>
          <X />
        </button>
        <progress max={total} value={time} />
      </header>
      <div
        className="tour-body"
        key={index}
        onPointerDown={() => run(false)}
        onFocusCapture={(e) => {
          if (e.target.matches('input,textarea')) run(false)
        }}
      >
        <Scene index={index} t={elapsed} go={go} playing={playing} />
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Tour />)

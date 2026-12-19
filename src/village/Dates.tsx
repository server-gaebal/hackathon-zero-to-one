import { useEffect, useRef, useState } from 'react'
import { Heart, LockKeyhole, Mail, Snowflake } from 'lucide-react'
import { fields, type DateProfile, type PublicCard, type Traits, type Wants } from './dateModel'
import { art, type Hero } from './world'
import './dates.css'

const blank: Traits = { age: -1, style: -1, hobby: -1, date: -1 }
const any: Wants = { wantAge: -1, wantStyle: -1, wantHobby: -1, wantDate: -1 }
const titles = [
  '전 연인은 어떤 사람이었어?',
  '나는 이런 사람이야',
  '이런 사람을 만나고 싶어',
  '소개팅 카드 확인',
]
const phrases = [
  '반가워요! 메리 크리스마스 🎄',
  '따뜻한 코코아 한 잔 어때요?',
  '같이 눈사람 만들까요?',
  '좋아요! 저도 같은 마음이에요.',
]
type Card = { id: string; profile: PublicCard }
type Line = { mine: boolean; text: string }

function alias(id: string) {
  const seed = parseInt(id.slice(0, 6), 16)
  const names = ['눈송이', '밤하늘', '겨울별', '산들바람', '솜구름', '코코아', '초승달', '산타']
  return (
    names[seed % names.length] + ' ' + String(Math.floor(seed / names.length) % 1000).padStart(3, '0')
  )
}

function Portrait({ profile }: { profile: PublicCard }) {
  return (
    <div className="date-portrait">
      <img src={art(profile.hero + '-wave')} alt="" />
      <div>
        {fields.map(({ key, options, title }) => (
          <span key={key}>
            <small>{title}</small>
            {options[profile[key]]}
          </span>
        ))}
      </div>
    </div>
  )
}

export function Dates({ hero }: { hero: Hero }) {
  const [step, go] = useState(0)
  const [ex, setEx] = useState(blank)
  const [me, setMe] = useState(blank)
  const [wants, setWants] = useState(any)
  const [consent, agree] = useState(false)
  const [joined, join] = useState<DateProfile>()
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => {
    top.current?.closest('dialog')?.scrollTo?.(0, 0)
  }, [step, joined])
  const past = step === 0
  const prefs = step === 2
  const profile = { hero, ...me, ...wants }
  const ready = step === 1 ? Object.values(me).every((n) => n >= 0) : step !== 3 || consent
  return (
    <div ref={top} className="dates">
      {joined ? (
        <LiveDates
          profile={joined}
          edit={() => {
            join(undefined)
            go(2)
            agree(false)
          }}
        />
      ) : (
        <>
          <div className="date-label">
            <Heart size={16} fill="currentColor" /> 눈꽃 소개팅 · {step + 1} / 4
          </div>
          <h2 id="panel-title">{titles[step]}</h2>
          {past && (
            <p>
              <LockKeyhole size={16} /> 나만 보는 기억이야. 이름 없이 떠오르는 특징만 골라 줘. 창을
              닫으면 사라져.
            </p>
          )}
          {step === 1 && <p>소개 카드에 보여 줄 내 특징을 하나씩 골라 줘.</p>}
          {prefs && <p>서로 선택한 조건이 모두 맞아야 소개돼. 원하는 조건만 골라 줘.</p>}
          {step < 3 ? (
            fields.map(({ key, want, title, options }) => {
              const value = past ? ex[key] : prefs ? wants[want] : me[key]
              function pick(n: number) {
                if (past) setEx({ ...ex, [key]: value === n ? -1 : n })
                else if (prefs) setWants({ ...wants, [want]: n })
                else setMe({ ...me, [key]: n })
              }
              return (
                <fieldset key={key}>
                  <legend>{past && key === 'date' ? '함께 즐겼던 데이트' : title}</legend>
                  <div className="date-options">
                    {prefs && (
                      <button aria-pressed={value === -1} onClick={() => pick(-1)}>
                        무관
                      </button>
                    )}
                    {options.map((text, n) => (
                      <button key={text} aria-pressed={value === n} onClick={() => pick(n)}>
                        {text}
                      </button>
                    ))}
                  </div>
                  {prefs && ex[key] >= 0 && (
                    <button className="date-recall" onClick={() => pick(ex[key])}>
                      전 연인과 같은 조건 선택 · {options[ex[key]]}
                    </button>
                  )}
                </fieldset>
              )
            })
          ) : (
            <>
              <Portrait profile={profile} />
              <h3>내가 원하는 조건</h3>
              <p>
                {fields
                  .filter((f) => wants[f.want] >= 0)
                  .map((f) => f.options[wants[f.want]])
                  .join(' · ') || '어떤 사람이든 좋아요'}
              </p>
              <p className="date-disclosure">
                가상 정보로 체험하는 실시간 소개팅이야. 내 카드와 희망 조건만 서버로 보내고, 조건이 맞는
                사람에게는 카드만 보여 줘. 창을 닫으면 참여가 끝나.
              </p>
              <label className="date-agree">
                <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />만
                19세 이상이며 카드 공개와 매칭에 동의해요.
              </label>
            </>
          )}
          <div className="date-actions">
            {step > 0 && (
              <button
                onClick={() => {
                  agree(false)
                  go(step - 1)
                }}
              >
                이전
              </button>
            )}
            <button
              className="v-primary"
              disabled={!ready}
              onClick={() => (step === 3 ? join(profile) : go(step + 1))}
            >
              {past && Object.values(ex).every((n) => n < 0)
                ? '전 연인 정보 없이 계속'
                : step === 3
                  ? '소개팅 시작'
                  : '다음'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function LiveDates({ profile, edit }: { profile: DateProfile; edit: () => void }) {
  const [state, setState] = useState<'connecting' | 'ready' | 'match' | 'left' | 'error'>('connecting')
  const [cards, setCards] = useState<Card[]>([])
  const [liked, setLiked] = useState<string[]>([])
  const [match, setMatch] = useState<Card>()
  const [lines, setLines] = useState<Line[]>([])
  const socket = useRef<WebSocket | null>(null)
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [lines])
  function add(mine: boolean, phrase: number) {
    if (phrases[phrase]) setLines((prev) => [...prev.slice(-29), { mine, text: phrases[phrase] }])
  }
  useEffect(() => {
    const ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/dates',
    )
    socket.current = ws
    const timeout = window.setTimeout(() => ws.close(), 12000)
    ws.onopen = () => ws.send(JSON.stringify({ type: 'join', adult: true, profile }))
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      clearTimeout(timeout)
      if (data.type === 'cards') {
        setCards(data.cards)
        setLiked((prev) => prev.filter((id) => data.cards.some((c: Card) => c.id === id)))
        setState('ready')
      } else if (data.type === 'match') {
        setMatch(data)
        setState('match')
      } else if (data.type === 'left') {
        setState('left')
        ws.close()
      } else if (data.type === 'say') add(false, data.phrase)
    }
    ws.onclose = () => setState((s) => (s === 'left' ? s : 'error'))
    return () => {
      clearTimeout(timeout)
      ws.onclose = ws.onopen = ws.onmessage = null
      ws.close()
      socket.current = null
    }
  }, [profile])
  function send(msg: object) {
    if (socket.current?.readyState !== WebSocket.OPEN) return false
    socket.current.send(JSON.stringify(msg))
    return true
  }
  useEffect(() => {
    if (state === 'match') log.current?.closest('dialog')?.scrollTo?.(0, 0)
  }, [state])
  const card = cards.find((c) => !liked.includes(c.id)) ?? cards[0]
  return (
    <>
      <div className="date-label">
        <Snowflake size={17} /> 눈꽃 소개팅
      </div>
      <h2 id="panel-title" aria-live="polite">
        {state === 'match'
          ? '서로 마음이 통했어!'
          : state === 'ready' && card
            ? '오늘의 인연'
            : '눈꽃 우체통'}
      </h2>
      {state === 'connecting' && <p>소개팅 카드를 보내는 중이야…</p>}
      {state === 'error' && <p role="alert">연결이 끊겼어. 조건을 확인하고 다시 시작해 줘.</p>}
      {state === 'left' && <p>상대가 떠나서 소개팅이 끝났어.</p>}
      {state === 'ready' &&
        (card ? (
          <>
            <h3 className="date-alias">
              {alias(card.id)} · {cards.length}명 중 추천
            </h3>
            <Portrait profile={card.profile} />
            <p>
              {liked.includes(card.id)
                ? '호감을 보냈어. 상대도 마음을 보내면 대화가 열려.'
                : '서로의 조건에 맞는 사람이야. 호감을 보낼까?'}
            </p>
            <div className="date-actions">
              <button onClick={() => send({ type: 'pass', id: card.id })}>지나가기</button>
              <button
                className="v-primary"
                disabled={liked.includes(card.id)}
                onClick={() => {
                  if (send({ type: 'like', id: card.id })) setLiked((prev) => [...prev, card.id])
                }}
              >
                <Heart size={18} />
                호감 보내기
              </button>
            </div>
          </>
        ) : (
          <>
            <Mail size={44} color="#b53632" />
            <p role="status">아직 조건에 맞는 사람이 없어. 이 창을 열어 두면 새 카드가 도착해.</p>
          </>
        ))}
      {state === 'match' && match && (
        <>
          <h3 className="date-alias">{alias(match.id)}</h3>
          <Portrait profile={match.profile} />
          <div role="log" ref={log} className="date-log">
            {lines.length === 0 && <p>첫인사를 골라 봐.</p>}
            {lines.map((line, i) => (
              <div key={i} data-mine={line.mine}>
                {line.mine ? '나' : '상대'} · {line.text}
              </div>
            ))}
          </div>
          <div className="date-phrases">
            {phrases.map((text, phrase) => (
              <button
                key={text}
                onClick={() => {
                  if (send({ type: 'say', phrase })) add(true, phrase)
                }}
              >
                {text}
              </button>
            ))}
          </div>
        </>
      )}
      <button className="v-back" onClick={edit}>
        {state === 'match' ? '대화 끝내기' : '조건 다시 고르기'}
      </button>
    </>
  )
}

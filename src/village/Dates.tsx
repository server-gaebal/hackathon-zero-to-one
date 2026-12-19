import { MatchOffer } from '../MatchOffer'
import { useEffect, useRef, useState } from 'react'
import { Heart, BellRing, Mail, Snowflake, ChevronRight } from 'lucide-react'
import {
  fields,
  characters,
  greetingLimit,
  previewLimit,
  type Greeting,
  type DateMode,
  type DateProfile,
  type PublicCard,
  type Traits,
  type Wants,
} from './dateModel'
import { art, type Hero } from './world'
import './dates.css'

const blank: Traits = { age: -1, style: -1, hobby: -1, date: -1, contact: -1, mbti: -1 }
const any: Wants = {
  wantAge: -1,
  wantStyle: -1,
  wantHobby: -1,
  wantDate: -1,
  wantContact: -1,
  wantMbti: -1,
}
const phrases = [
  '반가워요! 메리 크리스마스 🎄',
  '따뜻한 코코아 한 잔 어때요?',
  '같이 눈사람 만들까요?',
  '좋아요! 저도 같은 마음이에요.',
]
type Card = { id: string; profile: PublicCard }
type Match = Card & { greeting?: Greeting & { locked?: boolean } }
type Line = { mine: boolean; text: string }

function alias(id: string) {
  const seed = parseInt(id.slice(0, 6), 16)
  const names = ['눈송이', '밤하늘', '겨울별', '산들바람', '솜구름', '코코아', '초승달', '산타']
  return (
    names[seed % names.length] +
    ' ' +
    String(Math.floor(seed / names.length) % 1000).padStart(3, '0')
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
            {options[profile[key]] ?? '미선택'}
          </span>
        ))}
      </div>
    </div>
  )
}

function DemoButton({ start }: { start: () => void }) {
  return (
    <button className="date-try" onClick={start}>
      <BellRing size={20} aria-hidden />
      <span><strong>가상 상대와 바로 매칭</strong>혼자서 알림과 한마디 열람 체험하기</span>
      <ChevronRight size={18} aria-hidden />
    </button>
  )
}

export function Dates({ hero }: { hero: Hero }) {
  const [demo, setDemo] = useState(false)
  function startDemo() {
    join(undefined)
    agree(false)
    go(0)
    setDemo(true)
  }
  const [step, go] = useState(0)
  const [mode, setMode] = useState<DateMode>('ideal')
  const notX = mode === 'notX'
  const [me, setMe] = useState(blank)
  const [wants, setWants] = useState(any)
  const [to, address] = useState<Greeting['to']>('그녀에게')
  const [text, write] = useState('')
  const textCount = characters(text).length
  const [consent, agree] = useState(false)
  const [joined, join] = useState<{ profile: DateProfile; greeting?: Greeting }>()
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => {
    top.current?.closest('dialog')?.scrollTo?.(0, 0)
  }, [step, joined, demo])
  const prefs = step === 2
  const profile = { hero, ...me, ...wants, mode }
  const selected = fields.filter((f) => wants[f.want] >= 0)
  const ready =
    step === 1
      ? fields.every((f) => f.key === 'mbti' || me[f.key] >= 0)
      : step === 2
        ? !notX || selected.length > 0
        : consent && textCount <= greetingLimit
  function choose(next: DateMode) {
    if (next !== mode) setWants(any)
    setMode(next)
    go(1)
  }
  return (
    <div ref={top} className="dates">
      {demo ? (
        <DemoMatch hero={hero} exit={() => setDemo(false)} />
      ) : joined ? (
        <LiveDates
          startDemo={startDemo}
          profile={joined.profile}
          greeting={joined.greeting}
          edit={() => {
            join(undefined)
            go(2)
            agree(false)
          }}
        />
      ) : step === 0 ? (
        <>
          <div className="date-label">
            <Snowflake size={18} /> 눈꽃 소개팅
          </div>
          <h2 id="panel-title">이번 겨울, 어떤 만남을 원해?</h2>
          <button className="date-route" onClick={() => choose('ideal')}>
            <img src={art('bunny-wave')} alt="" />
            <span>
              <strong>이상형 매칭</strong>내가 바라는 모습과 꼭 맞는 사람
            </span>
            <ChevronRight />
          </button>
          <button className="date-route different" onClick={() => choose('notX')}>
            <img src={art('deer-wave')} alt="" />
            <span>
              <strong>NOT X 매칭</strong>전 연인과 닮은 특징은 피하고 싶어
            </span>
            <ChevronRight />
          </button>
          <DemoButton start={startDemo} />
          <p className="date-disclosure">
            둘의 조건이 모두 맞으면 카드를 교환해. 서로 호감을 보내면 매칭되고, 둘 다 승인하면 채팅이 열려.
          </p>
        </>
      ) : (
        <>
          <header>
          <div className="date-label">
            <Heart size={16} fill="currentColor" /> {notX ? 'NOT X' : '이상형'} 매칭 · {step} / 3
          </div>
          <h2 id="panel-title">
            {step === 1
              ? '나는 이런 사람이야'
              : prefs
                ? notX
                  ? 'X와 어떤 점이 달랐으면 해?'
                  : '이런 사람을 만나고 싶어'
                : '소개팅 카드 확인'}
          </h2>
          {step === 1 && <p>상대에게 보일 내 특징을 골라 줘. MBTI는 몰라도 돼.</p>}
          {prefs && (
            <p>
              {notX
                ? '전 연인의 특징 중 피하고 싶은 것만 골라 줘. 하나라도 같으면 서로 소개되지 않아.'
                : '꼭 맞았으면 하는 조건만 골라 줘. 선택한 조건을 모두 만족하는 사람을 소개할게.'}
            </p>
          )}
          </header>
          <div className="date-fields">
          {step < 3 ? (
            fields.map(({ key, want, title, options }) => {
              const value = prefs ? wants[want] : me[key]
              function pick(n: number) {
                if (prefs) setWants({ ...wants, [want]: n === value ? -1 : n })
                else setMe({ ...me, [key]: n })
              }
              return (
                <fieldset key={key}>
                  <legend>{title}</legend>
                  <div className="date-options" data-avoid={prefs && notX}>
                    {(prefs || key === 'mbti') && (
                      <button aria-pressed={value === -1} onClick={() => pick(-1)}>
                        {prefs ? '무관' : '모름'}
                      </button>
                    )}
                    {options.map((text, n) => (
                      <button key={text} aria-pressed={value === n} onClick={() => pick(n)}>
                        {text}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )
            })
          ) : (
            <>
              <Portrait profile={profile} />
              <h3>{notX ? '하나라도 같으면 제외할 특징' : '내가 원하는 조건'}</h3>
              <p>
                {selected.map((f) => f.options[wants[f.want]]).join(' · ') ||
                  '어떤 사람이든 좋아요'}
              </p>
              {wants.wantMbti >= 0 && <p>MBTI를 모른다고 답한 사람은 소개하지 않아.</p>}
              <fieldset className="date-note">
                <legend><Mail size={18} /> 첫인사 남기기 · 선택</legend>
                <div className="date-options">
                  {(['그녀에게', '그에게'] as const).map(target => (
                    <button key={target} aria-pressed={to === target} onClick={() => address(target)}>
                      {target} 한마디
                    </button>
                  ))}
                </div>
                <textarea
                  rows={4}
                  aria-label={to + ' 한마디'}
                  aria-describedby="greeting-guide"
                  maxLength={4096}
                  autoComplete="off"
                  value={text}
                  onChange={event => {
                    const value = event.target.value
                    write((event.nativeEvent as InputEvent).isComposing ? value : characters(value).slice(0, greetingLimit).join(''))
                  }}
                  onCompositionEnd={event => write(characters(event.currentTarget.value).slice(0, greetingLimit).join(''))}
                  placeholder="첫눈 오는 날 같이 걷고 싶어요."
                />
                <small id="greeting-guide">
                  <span>{textCount}/{greetingLimit}</span>
                  매칭된 상대에게만 첫 {previewLimit}자가 보여요. 나머지는 전문 열람 체험으로 읽을 수 있어요. 실명이나 연락처는 적지 마세요.
                </small>
              </fieldset>
              <p className="date-disclosure">
                가상 정보로 체험하는 실시간 소개팅이야. 카드, 매칭 방식, 조건과 첫인사를
                서버에 보내고 창을 닫으면 참여가 끝나.
              </p>
              <label className="date-agree">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => agree(e.target.checked)}
                />
                만 19세 이상이며 카드 공개와 매칭, 첫인사 전달에 동의해요.
              </label>
            </>
          )}
          <div className="date-actions">
            <button
              onClick={() => {
                agree(false)
                go(step - 1)
              }}
            >
              이전
            </button>
            <button
              className="v-primary"
              disabled={!ready}
              onClick={() => (step === 3 ? join({ profile, greeting: text.trim() ? { to, text: text.trim() } : undefined }) : go(step + 1))}
            >
              {step === 3
                ? '소개팅 시작'
                : prefs && notX && !ready
                  ? '제외할 특징을 골라 줘'
                  : '다음'}
            </button>
          </div>
          </div>
        </>
      )}
    </div>
  )
}

type ChatStage = 'review' | 'waiting' | 'chat'

function LiveDates({ profile, greeting, edit, startDemo }: {
  profile: DateProfile
  greeting?: Greeting
  edit: () => void
  startDemo: () => void
}) {
  const [state, setState] = useState<'connecting' | 'ready' | 'match' | 'left' | 'error'>(
    'connecting',
  )
  const [stage, setStage] = useState<ChatStage>('review')
  const [alertOn, setAlertOn] = useState(false)
  const [cards, setCards] = useState<Card[]>([])
  const [liked, setLiked] = useState<string[]>([])
  const [match, setMatch] = useState<Match>()
  const [lines, setLines] = useState<Line[]>([])
  const socket = useRef<WebSocket | null>(null)
  function add(mine: boolean, phrase: number) {
    if (phrases[phrase]) setLines((prev) => [...prev.slice(-29), { mine, text: phrases[phrase] }])
  }
  useEffect(() => {
    const ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/dates',
    )
    socket.current = ws
    const timeout = window.setTimeout(() => ws.close(), 12000)
    ws.onopen = () => ws.send(JSON.stringify({ type: 'join', adult: true, profile, greeting }))
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      clearTimeout(timeout)
      if (data.type === 'cards') {
        setCards(data.cards)
        setLiked((prev) => prev.filter((id) => data.cards.some((c: Card) => c.id === id)))
        setState('ready')
      } else if (data.type === 'match') {
        setMatch(data)
        setStage('review')
        setState('match')
      } else if (data.type === 'waiting' || data.type === 'chat') {
        setStage(data.type)
      } else if (data.type === 'fullGreeting') {
        setMatch(previous => previous && { ...previous, greeting: data.greeting })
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
  }, [profile, greeting])
  function send(msg: object) {
    if (socket.current?.readyState !== WebSocket.OPEN) return false
    socket.current.send(JSON.stringify(msg))
    return true
  }
  const card = cards.find((c) => !liked.includes(c.id)) ?? cards[0]
  return (
    <>
      <div className="date-label">
        <Snowflake size={17} /> {profile.mode === 'notX' ? 'NOT X' : '이상형'} 매칭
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
                ? '호감을 보냈어. 상대도 마음을 보내면 매칭돼.'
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
      {state === 'ready' && (alertOn ? (
        <div className="alert-demo">
          <p role="status">매칭되면 이 창에 이메일 미리보기가 떠요. 실제 메일은 보내지 않아요.</p>
          <button className="v-back" onClick={() => setAlertOn(false)}>알림 체험 끄기</button>
        </div>
      ) : <MatchOffer product="alert" live onConfirm={() => setAlertOn(true)} />)}
      {(state === 'ready' || state === 'error' || state === 'left') && <DemoButton start={startDemo} />}
      {state === 'match' && match && (
        <MatchView
          match={match}
          alertOn={alertOn}
          stage={stage}
          approve={() => send({ type: 'approve' })}
          lines={lines}
          unlock={() => send({ type: 'previewFullGreeting' })}
          reply={phrase => { if (send({ type: 'say', phrase })) add(true, phrase) }}
        />
      )}
      <button className="v-back" onClick={edit}>
        {state === 'match' ? (stage === 'chat' ? '대화 끝내기' : '매칭 종료하기') : '조건 다시 고르기'}
      </button>
    </>
  )
}

function MatchView({ match, alertOn, lines, stage, approve, unlock, reply, demo = false }: {
  stage: ChatStage
  approve: () => void
  match: Match
  alertOn: boolean
  lines: Line[]
  unlock: () => void
  reply: (phrase: number) => void
  demo?: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [lines])
  useEffect(() => {
    heading.current?.closest('dialog')?.scrollTo?.(0, 0)
    if (stage === 'chat') log.current?.scrollIntoView?.({ block: 'nearest' })
  }, [stage])
  return (
    <>
      {alertOn && <div role="status" className="date-note">
        <strong><BellRing size={17} aria-hidden /> 매칭 이메일 미리보기</strong>
        <p>{demo ? '겨울별과 매칭됐어요. 도착한 한마디를 열어 보세요.' : '서로 호감을 보냈어요. 두 분 모두 승인하면 채팅이 열려요.'}</p>
        <small>체험용 알림으로 실제 이메일은 발송되지 않았어요.</small>
      </div>}
      <h3 ref={heading} className="date-alias">{demo ? '겨울별 · 가상 상대' : alias(match.id)}</h3>
      {match.greeting && (
        <div className="date-note" role="status">
          <strong><Mail size={18} /> {match.greeting.to} 한마디</strong>
          <p>{match.greeting.text}{match.greeting.locked && <span className="date-frost" aria-hidden />}</p>
          {match.greeting.locked && <>
            <small>첫 {previewLimit}자까지 무료예요.{stage === 'review' && ' 전문을 열지 않아도 채팅을 승인할 수 있어요.'}</small>
            <MatchOffer product="greeting" onConfirm={unlock} />
          </>}
        </div>
      )}
      {stage !== 'chat' && <Portrait profile={match.profile} />}
      {stage === 'review' && <>
        <p>{demo ? '겨울별이 채팅을 승인했어요.' : '두 분 모두 승인하면 채팅이 열려요.'}</p>
        <div className="date-actions">
          <button className="v-primary" onClick={approve}><Heart size={18} /> 채팅 승인하기</button>
        </div>
      </>}
      {stage === 'waiting' && <p role="status">상대의 채팅 승인을 기다리고 있어요.</p>}
      {stage === 'chat' && <>
        <div role="log" ref={log} className="date-log">
          {lines.length === 0 && <p>{match.greeting ? '답장을 골라 봐.' : '첫인사를 골라 봐.'}</p>}
          {lines.map((line, i) => (
            <div key={i} data-mine={line.mine}>
              {line.mine ? '나' : demo ? '겨울별' : '상대'} · {line.text}
            </div>
          ))}
        </div>
        <div className="date-phrases">
          {phrases.map((text, phrase) => (
            <button
              key={text}
              onClick={() => reply(phrase)}
            >
              {text}
            </button>
          ))}
        </div>
      </>}
    </>
  )
}

const sampleNote = '첫눈 오는 날엔 꼭 같이 걷고 싶은 길이 있어요. 광장 트리 뒤로 돌아가면 조그만 코코아 가게가 나오거든요. 오늘은 두 잔 시켜도 될까요? ☕'
const replies = [
  '반가워요! 오늘은 트리 불빛이 유난히 예쁘네요. 🎄',
  '좋아요! 마시멜로도 듬뿍 올려 달라고 할게요.',
  '우리 눈사람한테 빨간 목도리도 둘러 줄까요?',
  '그럼 트리 앞에서 만나요. 손 흔들고 있을게요!',
]

export function DemoMatch({ hero, exit, sampleChat = false }: { sampleChat?: boolean; hero: Hero; exit: () => void }) {
  const [approved, approve] = useState(sampleChat)
  const [open, reveal] = useState(false)
  const [mail, showMail] = useState(false)
  const [lines, setLines] = useState<Line[]>(sampleChat ? [{mine:true,text:phrases[1]}, {mine:false,text:replies[1]}] : [])
  const match: Match = {
    id: 'demo',
    profile: {
      hero: hero === 'sol' ? 'jun' : 'sol',
      age: 0, style: 0, hobby: 2, date: 1, contact: 0, mbti: 6,
    },
    greeting: {
      to: hero === 'sol' ? '그녀에게' : '그에게',
      text: open ? sampleNote : characters(sampleNote).slice(0, previewLimit).join(''),
      locked: !open,
    },
  }
  return (
    <>
      <div className="date-label"><Snowflake size={17} /> x-mas · 가상 매칭 체험</div>
      <h2 id="panel-title">겨울별과 마음이 통했어요!</h2>
      {!mail && (
        <div className="demo-mail" role="status">
          <strong><BellRing size={16} aria-hidden /> 매칭 알림이 도착했어요</strong>
          <MatchOffer product="alert" demo onConfirm={() => showMail(true)} />
        </div>
      )}
      <MatchView
        demo
        match={match}
        alertOn={mail}
        stage={approved ? 'chat' : 'review'}
        approve={() => approve(true)}
        lines={lines}
        unlock={() => reveal(true)}
        reply={phrase => setLines(previous => [
          ...previous.slice(-28),
          { mine: true, text: phrases[phrase] },
          { mine: false, text: replies[phrase] },
        ])}
      />
      <button className="v-back" onClick={exit}>체험 끝내기</button>
    </>
  )
}

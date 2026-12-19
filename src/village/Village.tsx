import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  Flame,
  Trees,
  Mail,
  ChevronRight,
  Download,
  MailOpen,
  Music2,
  Snowflake,
  Trash2,
  TrainFront,
  VolumeX,
  X,
} from 'lucide-react'
import { art, createWorld, type Action, type Game, type Hero } from './world'
import { playWaltz } from './music'
import { Journey, firstRide } from './RailwayIntro'
import { Campfire } from './Campfire'
import { CommonSquare } from './CommonSquare'
import './village.css'

const plazas = { post: '크리스마스 우체국', common: '중앙 광장', camp: '모닥불 광장' }
type Plaza = keyof typeof plazas
function currentPlaza(): Plaza {
  return location.hash === '#camp' ? 'camp' : location.hash === '#common' ? 'common' : 'post'
}

type Panel = Action | 'write' | 'saved' | 'delete'
type Letter = { kind: 'red' | 'green'; message: string }
const letterTypes = { red: '전 연인(EX)에게', green: '새로운 인연에게' }
const neighbours = {
  bunny: [
    '토끼 우체부 모모',
    '다시 만나고 싶은 전 연인이 있다면 빨간 우체통에 편지를 넣어 봐.',
    'letters',
    '편지 쓰기',
  ],
  deer: [
    '아기 사슴 루루',
    '트리 꼭대기에 별이 떴어! 눈이 그치기 전에 우리 소원을 하나씩 적어 보자.',
    'wish',
    '소원 카드 만들기',
  ],
  snowman: [
    '눈사람 포포',
    '오늘 밤은 눈이 펑펑 내릴 거래. 나랑 내일도 놀 수 있겠다!',
    'wish',
    '소원 빌기',
  ],
  stall: [
    '코코아 가게',
    '따뜻한 코코아 한 잔 줄게. 두 손으로 꼭 감싸 봐. 꽁꽁 언 손이 사르르 녹을 거야.',
    'warm',
    '코코아 받기',
  ],
} as const
function read(key: string) {
  try {
    return localStorage.getItem('post.' + key)
  } catch {
    return null
  }
}
function storedLetter(): Letter | null {
  try {
    const data = JSON.parse(read('letter') || 'null')
    if ((data?.kind === 'green' || data?.kind === 'red') && typeof data.message === 'string') return data
  } catch {
    return null
  }
  return null
}
function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: number
    function sync() {
      clearTimeout(timer)
      if (document.hidden) return
      const current = new Date()
      setNow(current)
      timer = window.setTimeout(sync, 60000 - (current.getTime() % 60000))
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  return (
    <div className="v-clock">
      <div>
        <small>{now.getHours() < 12 ? '오전' : '오후'}</small> {now.getHours() % 12 || 12}:
        {String(now.getMinutes()).padStart(2, '0')}
      </div>
      <span>
        {now.getMonth() + 1}월 {now.getDate()}일 <b>{'일월화수목금토'[now.getDay()]}</b>
        <Snowflake size={22} />
      </span>
    </div>
  )
}
function Stamp({ star = false }: { star?: boolean }) {
  return (
    <svg width="48" height="44" viewBox="0 0 52 46" aria-hidden="true">
      {star ? (
        <g transform="rotate(10 26 23)">
          <rect x="8" y="3" width="36" height="40" rx="6" fill="#ffa840" />
          <rect x="8" y="1" width="36" height="39" rx="6" fill="#fff8de" />
          <path
            d="M26 5l5 9 10 2-7.5 7 1.5 10-9-5-9 5 1.5-10-7.5-7 10-2z"
            fill="#ffbd38"
            stroke="#e49124"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M22 19v2m8-2v2" stroke="#7b432c" strokeWidth="2.7" strokeLinecap="round" />
        </g>
      ) : (
        <g transform="rotate(-10 26 23)">
          <rect x="3" y="8" width="46" height="33" rx="5" fill="#f3c788" />
          <rect x="3" y="6" width="46" height="32" rx="5" fill="#fff7d8" />
          <path
            d="M5 35l17-14m25 14L30 21M4 9l22 16L48 9"
            stroke="#e0a667"
            strokeWidth="2"
            fill="none"
          />
          <path d="M26 32C8 21 21 15 26 21C31 15 44 21 26 32" fill="#d93633" />
        </g>
      )}
    </svg>
  )
}
function Sheet({ children, close }: { children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="v-sheet"
      ref={ref}
      aria-labelledby="panel-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <article>
        <button type="button" className="v-close" aria-label="닫기" onClick={close}>
          <X />
        </button>
        {children}
      </article>
    </dialog>
  )
}
function Wish({ hero }: { hero: Hero }) {
  const [message, setMessage] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let active = true
    const img = new Image()
    img.src = art(hero + '-wave')
    setReady(false)
    Promise.all([img.decode(), document.fonts.ready]).then(() => {
      if (!active) return
      const ctx = canvas.current!.getContext('2d')!
      ctx.fillStyle = '#205946'
      ctx.fillRect(0, 0, 960, 600)
      ctx.strokeStyle = '#f9cf85'
      ctx.lineWidth = 4
      ctx.setLineDash([12, 9])
      ctx.strokeRect(23, 23, 914, 554)
      ctx.fillStyle = '#fff4d9'
      ctx.font = '54px Jua'
      ctx.fillText('Merry Christmas!', 66, 136)
      ctx.drawImage(img, 532, 34, 437, 537)
      ctx.font = '40px Jua'
      const lines = ['']
      const text = message.trim() || '올겨울, 내 소원은…'
      for (const word of text.split(/( +)/)) {
        let index = lines.length - 1
        if (ctx.measureText(lines[index] + word).width > 463 && word.length <= 11 && lines[index]) {
          lines.push('')
          index++
        }
        for (const letter of word) {
          if (ctx.measureText(lines[index] + letter).width > 463) {
            lines.push('')
            index++
          }
          if (letter !== ' ' || lines[index]) lines[index] += letter
        }
      }
      const rows = lines.filter(Boolean)
      const spacing = Math.min(60, 236 / rows.length)
      rows.forEach((line, i) => ctx.fillText(line, 66, 326 + spacing * (i - (rows.length - 1) / 2), 463))
      ctx.fillStyle = '#f9cf85'
      ctx.font = '32px Jua'
      ctx.fillText('★  크리스마스 우체국', 66, 526)
      setReady(true)
    })
    return () => {
      active = false
    }
  }, [hero, message])
  return (
    <>
      <h2 id="panel-title">소원 카드 만들기</h2>
      <canvas ref={canvas} width="960" height="600" aria-label="소원 카드 미리보기" />
      <input
        aria-label="소원"
        maxLength={44}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="올겨울 이루고 싶은 소원은?"
      />
      <button
        className="v-primary"
        disabled={!ready || !message.trim()}
        onClick={() => {
          const link = document.createElement('a')
          link.download = '크리스마스-소원.png'
          link.href = canvas.current!.toDataURL()
          link.click()
        }}
      >
        <Download size={20} /> 이미지 저장
      </button>
    </>
  )
}
// The matching API runs only on the local rehearsal server.
// Keep the independent offline village and deployed builds self-contained.
const localLetters =
  import.meta.env.DEV &&
  ['localhost', '127.0.0.1'].includes(location.hostname) &&
  Object.keys(import.meta.glob('../letter/main.tsx', { query: '?url' })).length > 0
function visitPostbox() {
  const url = new URL('http://127.0.0.1:5197/letter.html')
  url.searchParams.set('from', 'village')
  location.assign(url.href)
}

export function Village() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [hero, setHero] = useState<Hero>(() => (read('hero') === 'jun' ? 'jun' : 'sol'))
  const [players, count] = useState(0)
  useEffect(() => {
    function update(event: Event) {
      count((event as CustomEvent<number>).detail)
    }
    window.addEventListener('plaza-count', update)
    return () => window.removeEventListener('plaza-count', update)
  }, [])
  const [place, go] = useState(currentPlaza)
  const [riding, ride] = useState(() => !location.hash && firstRide())
  // Warm the first plaza during the arrival shot. Replays keep the current walk intact.
  const [approaching, approach] = useState(false)
  const loadPost = place === 'post' && (!riding || approaching)
  useEffect(() => {
    function change() {
      go(currentPlaza())
      open(null)
      notify('')
      ride(false)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const [panel, open] = useState<Panel | null>(null)
  const [failed, setFailed] = useState(false)
  const [music, musicOn] = useState(false)
  const [toast, notify] = useState('')
  const stop = useRef<(() => void) | null>(null)
  const [letter, setLetter] = useState(storedLetter)
  const [kind, setKind] = useState<Letter['kind']>('red')
  const [draft, write] = useState({ red: '', green: '' })
  const [storageError, error] = useState(false)
  const game = useRef<Game>({
    hero,
    paused: false,
    act(action) {
      if (action === 'letters') {
        if (localLetters) return visitPostbox()
        setKind('red')
        open('write')
        return
      }
      open(action)
    },
  })
  useEffect(() => {
    if (loadPost) return createWorld(canvas.current!, game.current, () => setFailed(true))
  }, [loadPost])
  useEffect(() => {
    game.current.hero = hero
    game.current.paused = riding || panel !== null
    error(false)
    if (!panel && !riding) canvas.current?.focus({ preventScroll: true })
  }, [hero, panel, riding, place])
  useEffect(() => () => stop.current?.(), [])
  useEffect(() => {
    if (toast) {
      const handle = setTimeout(() => notify(''), 2900)
      return () => clearTimeout(handle)
    }
  }, [toast])
  function toggleMusic() {
    if (music) stop.current?.()
    else stop.current = playWaltz()
    musicOn(!music)
    if (!riding) canvas.current?.focus()
  }
  function finish() {
    ride(false)
    try {
      sessionStorage.setItem('post.arrived', 'yes')
    } catch {
      /* Private browsing */
    }
  }
  function save(value: Letter | null) {
    try {
      if (value) localStorage.setItem('post.letter', JSON.stringify(value))
      else localStorage.removeItem('post.letter')
      setLetter(value)
      write({ red: '', green: '' })
      open(value ? 'saved' : 'inbox')
    } catch {
      error(true)
    }
  }
  const close = () => open(null)
  const neighbour =
    panel && Object.hasOwn(neighbours, panel) ? neighbours[panel as keyof typeof neighbours] : null
  return (
    <main className="village" data-place={place}>
      {place === 'camp' ? (
        <Campfire hero={hero} paused={riding || !!panel} />
      ) : place === 'common' ? (
        <CommonSquare hero={hero} paused={riding || !!panel} />
      ) : (
        <canvas
          className="v-scene"
          ref={canvas}
          tabIndex={0}
          aria-label="눈 내리는 마을 광장. 방향키 또는 WASD로 걷고 E로 가까운 곳과 상호작용하세요."
        />
      )}
      {riding && (
        <Journey
          hero={hero}
          finish={finish}
          music={music}
          onMusic={toggleMusic}
          onApproach={() => approach(true)}
        />
      )}
      <h1>
        <i aria-hidden="true">
          <b />
        </i>
        {plazas[place]}
      </h1>
      <div className="v-directions" role="navigation" aria-label="광장 이동">
        {(['post', 'common', 'camp'] as const)
          .filter((id) => id !== place)
          .map((id) => (
            <a key={id} href={'#' + id}>
              {id === 'post' ? <Mail /> : id === 'common' ? <Trees /> : <Flame />}
              {id === 'post' ? '우체국' : plazas[id]}
            </a>
          ))}
      </div>
      <nav aria-label="마을 메뉴">
        <button
          className="v-round"
          title="열차 여행 다시 보기"
          aria-label="열차 여행 다시 보기"
          onClick={() => {
            approach(true)
            ride(true)
          }}
        >
          <TrainFront />
        </button>
        <button
          className="v-round portrait"
          aria-label="캐릭터 선택"
          title="캐릭터 선택"
          onClick={() => open('wardrobe')}
        >
          <img src={art(hero + '-front')} alt="" />
        </button>
        <button
          className="v-round"
          title={music ? '음악 끄기' : '음악 켜기'}
          aria-label={music ? '음악 끄기' : '음악 켜기'}
          onClick={toggleMusic}
        >
          {music ? <Music2 /> : <VolumeX />}
        </button>
        <button
          className="v-round"
          aria-label="마을 안내"
          title="마을 안내"
          onClick={() => open('help')}
        >
          ?
        </button>
      </nav>
      {players > 0 && <div className="v-online">같은 광장 {players}명</div>}
      {place !== 'camp' && (
        <>
          <Clock />
          <div className="v-actions">
            <button onClick={() => open('letters')}>
              <Stamp />
              편지 쓰기
            </button>
            <button onClick={() => open('wish')}>
              <Stamp star />
              소원 카드
            </button>
          </div>
          <button className="v-bag" onClick={() => open('inbox')}>
            <MailOpen size={26} />내 편지{letter && <i />}
          </button>
        </>
      )}
      {toast && (
        <div className="v-toast" role="status">
          {toast}
        </div>
      )}
      {place === 'post' && failed && (
        <button className="v-toast" onClick={() => location.reload()}>
          마을 다시 불러오기
        </button>
      )}
      {panel && (
        <Sheet key={panel} close={close}>
          {panel === 'wardrobe' && (
            <>
              <h2 id="panel-title">누구와 산책할까?</h2>
              <div className="v-options">
                {(['sol', 'jun'] as const).map((id) => (
                  <button
                    key={id}
                    aria-pressed={id === hero}
                    onClick={() => {
                      setHero(id)
                      try {
                        localStorage.setItem('post.hero', id)
                      } catch {
                        notify('이번 산책에만 적용했어요.')
                      }
                      close()
                    }}
                  >
                    <img alt="" src={art(id + '-front')} />
                    {id === 'sol' ? '솔이' : '준이'}
                    {id === hero && <Check size={19} />}
                  </button>
                ))}
              </div>
            </>
          )}
          {panel === 'help' && (
            <>
              <h2 id="panel-title">마을 산책 안내</h2>
              <p>
                눈길을 누르거나 가고 싶은 방향으로 드래그해 봐. 방향키나 WASD로도 걸을 수 있어. 마을에서
                만난 친구를 누르면 말을 걸 수 있어.
              </p>
              <p>
                빨간 우체통은 전 연인(EX)에게 편지를 쓰는 곳이야. 중앙 광장에서 친구들과 인사하고 모닥불
                광장에서는 마시멜로를 구워 봐.
              </p>
              <button className="v-primary" onClick={close}>
                산책 계속하기
              </button>
            </>
          )}
          {neighbour && (
            <>
              {(panel === 'deer' || panel === 'bunny') && (
                <img className="v-guide" src={art(panel + '-wave')} alt="" />
              )}
              <h2 id="panel-title">{neighbour[0]}</h2>
              <p>{neighbour[1]}</p>
              <button
                className="v-primary"
                onClick={() => {
                  if (neighbour[2] === 'warm') {
                    notify('따끈한 코코아를 마셨어요!')
                    close()
                  } else open(neighbour[2])
                }}
              >
                {neighbour[3]}
              </button>
            </>
          )}
          {panel === 'wish' && <Wish hero={hero} />}
          {panel === 'letters' && (
            <>
              <h2 id="panel-title">누구에게 쓸까?</h2>
              {(['red', 'green'] as const).map((id) => (
                <button
                  className={'v-choice ' + id}
                  key={id}
                  onClick={() => {
                    if (localLetters && id === 'red') return visitPostbox()
                    setKind(id)
                    open('write')
                  }}
                >
                  <Stamp />
                  {letterTypes[id]}
                  <ChevronRight />
                </button>
              ))}
              <p className="v-note">
                {localLetters
                  ? '빨간 편지는 로컬에서 가상 상대와 매칭하고, 초록 편지는 이 브라우저에만 보관해요.'
                  : '편지는 이 브라우저에만 보관돼요. 실제로 발송되거나 매칭에 쓰이지 않아요.'}
              </p>
            </>
          )}
          {panel === 'write' && (
            <>
              <h2 id="panel-title">{letterTypes[kind]}</h2>
              <textarea
                maxLength={240}
                value={draft[kind]}
                onChange={(e) => write({ ...draft, [kind]: e.target.value })}
                aria-label="편지 내용"
                placeholder={
                  kind === 'red'
                    ? '헤어진 뒤에도 기억나는 순간이 있어?'
                    : '전하고 싶은 이야기를 적어 봐.'
                }
              />
              <p className="v-note">
                {letter
                  ? '봉인하면 이 브라우저에 보관 중인 편지 한 통을 덮어써요.'
                  : '이 브라우저에만 저장되고 전송되지 않아요.'}{' '}
                {draft[kind].length}/240
              </p>
              <button
                className="v-primary"
                disabled={!draft[kind].trim()}
                onClick={() => save({ kind, message: draft[kind].trim() })}
              >
                {letter ? '기존 편지 덮어쓰기' : '편지 봉인하기'}
              </button>
              <button className="v-back" onClick={() => open('letters')}>
                이전
              </button>
            </>
          )}
          {panel === 'saved' && (
            <>
              <h2 id="panel-title">편지를 봉인했어!</h2>
              <p>네 편지는 이 브라우저의 ‘내 편지’에서 언제든 다시 읽을 수 있어.</p>
              <button className="v-primary" onClick={() => open('inbox')}>
                내 편지 확인
              </button>
            </>
          )}
          {panel === 'inbox' && (
            <>
              <h2 id="panel-title">내 편지</h2>
              {location.protocol !== 'file:' && (
                <button className="v-choice green" onClick={() => location.assign('?mailbox')}>
                  <MailOpen /> Google 편지함 데모 <ChevronRight />
                </button>
              )}
              {localLetters && (
                <button className="v-choice red" onClick={visitPostbox}>
                  <Stamp /> EX 우체통 열기 <ChevronRight />
                </button>
              )}
              {letter ? (
                <>
                  <strong>{letterTypes[letter.kind]}</strong>
                  <p className="v-letter">{letter.message}</p>
                  <button className="v-back" onClick={() => open('delete')}>
                    <Trash2 size={18} />
                    편지 삭제
                  </button>
                </>
              ) : (
                <>
                  <p>
                    {localLetters
                      ? '이 브라우저에 보관한 초록 편지는 없어.'
                      : '아직 이곳에 보관한 편지가 없어.'}
                  </p>
                  <button className="v-primary" onClick={() => open('letters')}>
                    편지 쓰기
                  </button>
                </>
              )}
            </>
          )}
          {panel === 'delete' && (
            <>
              <h2 id="panel-title">편지를 지울까?</h2>
              <p>이 브라우저에서 삭제한 편지는 되돌릴 수 없어.</p>
              <button className="v-primary" onClick={() => save(null)}>
                삭제하기
              </button>
              <button className="v-back" onClick={() => open('inbox')}>
                취소
              </button>
            </>
          )}
          {storageError && <p role="alert">브라우저 저장 공간을 확인하고 다시 시도해 주세요.</p>}
        </Sheet>
      )}
    </main>
  )
}

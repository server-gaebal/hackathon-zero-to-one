import { xMatchingEnabled } from '../config/x-matching'
import { isComingSoon, plazas, type Plaza } from './plazas'
import { NicknameForm } from './NicknameForm'
import { readNickname, saveNickname } from './nickname'
import { MailboxFeed } from '../christmas/Notifications'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  Map as VillageMap,
  ChevronRight,
  Download,
  Heart,
  Mail,
  MailOpen,
  Music2,
  Snowflake,
  Trash2,
  VolumeX,
  X,
} from 'lucide-react'
import { art, createWorld, type Action, type Game, type Hero } from './world'
import { playReunion } from './music'
import { Welcome, previewFilm } from './Welcome'
import { Journey } from './RailwayIntro'
import { Present, Share, TreatBox } from './TreatBox'
import { flavors, sharedLetter, treats, type Letter, type Treat } from './treats'
import { Ranking } from './Ranking'
import { Campfire } from './Campfire'
import { CommonSquare } from './CommonSquare'
import { Garden } from './Garden'
import { Stories } from './Stories'
import { Dates, DemoMatch } from './Dates'
import type { SnowPile } from './snow'
import { useWishSky } from '../WishSky'
import { SnowGame } from './SnowGame'
import { Memories, PostOffice } from './PostOffice'
import { WinterMap } from './WinterMap'
import { PromotionCard } from './Billboards'
import type { Promotion } from './promotions'
import { readSupabaseConfig } from '../config/supabase-config'
import './village.css'
import './stations.css'

const accountInbox = location.protocol !== 'file:' && readSupabaseConfig({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
}).mode === 'live'

function currentPlaza(): Plaza {
  const id = location.hash.slice(1)
  return Object.hasOwn(plazas, id) ? id as Plaza : 'post'
}

function pendingNotice(id: Plaza) {
  return plazas[id] + '은 준비 중이에요.'
}

type Panel =
  | 'nickname'
  | 'notifications'
  | 'xSoon'
  | Action
  | 'stories'
  | 'dates'
  | 'travel'
  | 'promotion'
  | 'buildSnow'
  | 'write'
  | 'saved'
  | 'delete'
  | 'box'
  | 'received'
  | 'ranking'
const letterTypes = { red: '전 연인(EX)에게', green: '새로운 인연에게' }
const neighbours = {
  bunny: [
    '토끼 우체부 모모',
    '전 연인에게 전하고 싶은 말이 있다면 X우체국으로 가 봐.',
    'letters',
    'X우체국 가기',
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
function firstArrival() {
  return previewFilm() || !location.hash || location.hash === '#post' || location.hash === '#common'
    ? 'welcome' : null
}

type LocalLetter = Letter & { memories?: string[] }
function storedLetter(key = 'letter'): LocalLetter | null {
  try {
    const data = JSON.parse(read(key) || 'null')
    if (
      (data?.kind === 'green' || data?.kind === 'red') &&
      typeof data.message === 'string' &&
      (data.memories === undefined ||
        (Array.isArray(data.memories) &&
          data.memories.every((item: unknown) => typeof item === 'string'))) &&
      (!data.gift || flavors.includes(data.gift))
    )
      return data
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
function Wish({ hero, fly, flying }: { hero: Hero; fly: (card: HTMLCanvasElement) => void; flying: boolean }) {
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
      ctx.font = '700 54px "Pretendard Variable", sans-serif'
      ctx.fillText('Merry Christmas!', 66, 136)
      ctx.drawImage(img, 532, 34, 437, 537)
      ctx.font = '700 40px "Pretendard Variable", sans-serif'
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
      rows.forEach((line, i) =>
        ctx.fillText(line, 66, 326 + spacing * (i - (rows.length - 1) / 2), 463),
      )
      ctx.fillStyle = '#f9cf85'
      ctx.font = '700 32px "Pretendard Variable", sans-serif'
      ctx.fillText('★  x-mas', 66, 526)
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
      <button className="v-back" disabled={flying || !ready || !message.trim()} onClick={() => fly(canvas.current!)}>소원카드 날리기</button>
    </>
  )
}
function UpcomingMatch({ visit }: { visit: () => void }) {
  return <>
    <img width="76" height="66" src={art('match-letter')} alt="" />
    <h2 id="panel-title">X 매칭 · 추후 예정</h2>
    <p>기억을 비교해 상대와 연결하는 기능은 준비 중이에요. 지금은 X우체국에서 기억을 적고 이 기기에만 보관할 수 있어요.</p>
    <button className="v-primary" onClick={visit}>X우체국 가기 <ChevronRight /></button>
  </>
}

export function Village() {
  if (!xMatchingEnabled && new URLSearchParams(location.search).has('match')) {
    const exit = () => location.replace(location.pathname + '#xpost')
    return <main className="village date-showcase"><Sheet close={exit}>
      <UpcomingMatch visit={exit} />
    </Sheet></main>
  }
  if (new URLSearchParams(location.search).get('demo') === 'date') {
    const exit = () => location.replace(location.pathname + '#common')
    return (
      <main className="village date-showcase">
        <Sheet close={exit}>
          <div className="dates"><DemoMatch hero="sol" exit={exit} /></div>
        </Sheet>
      </main>
    )
  }
  return <VillageEntry />
}

function VillageEntry() {
  const [intro, showIntro] = useState(firstArrival)
  const [nickname, setNickname] = useState(readNickname)
  useEffect(() => {
    if (!intro) return
    const leave = () => showIntro(null)
    window.addEventListener('hashchange', leave)
    return () => window.removeEventListener('hashchange', leave)
  }, [intro])
  function finishIntro() {
    if (previewFilm()) {
      const url = new URL(location.href)
      url.searchParams.delete('intro')
      history.replaceState(null, '', url)
    }
    showIntro(null)
  }
  const [temporary, setTemporary] = useState(false)
  function chooseName(name: string) {
    setTemporary(!saveNickname(name))
    setNickname(name)
  }
  if (intro) return <Welcome finish={finishIntro} />
  if (!nickname) {
    const target = currentPlaza()
    return <main className="winter-gate">
      <NicknameForm submit={chooseName} notice={isComingSoon(target) ? pendingNotice(target) : undefined} />
    </main>
  }
  return <VillageGame nickname={nickname} chooseName={chooseName} temporary={temporary} />
}

function VillageGame({ nickname, chooseName, temporary }: {
  nickname: string; chooseName: (name: string) => void; temporary: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [snowPiles] = useState<SnowPile[]>([])
  const {launch, sky, flying} = useWishSky('소원이 하늘의 별이 되었어요.')
  const [hero, setHero] = useState<Hero>(() => (read('hero') === 'jun' ? 'jun' : 'sol'))
  const [promotion, showPromotion] = useState<Promotion>()
  function inspectPromotion(ad: Promotion) {
    showPromotion(ad)
    open('promotion')
  }
  const [players, count] = useState(0)
  useEffect(() => {
    function update(event: Event) {
      count((event as CustomEvent<number>).detail)
    }
    window.addEventListener('plaza-count', update)
    return () => window.removeEventListener('plaza-count', update)
  }, [])
  const [place, go] = useState<Plaza>(() => {
    const target = currentPlaza()
    return isComingSoon(target) ? 'post' : target
  })
  const [trip, travel] = useState<'welcome' | 'arrival' | null>(null)
  const riding = trip !== null
  const isOffice = place === 'xpost'
  const [inside, setInside] = useState(false)
  const courtyard = isOffice && !inside
  const offlineMemory = isOffice && location.protocol === 'file:'
  const [memories, editMemories] = useState<string[]>([])
  function finishTrip() {
    travel(null)
  }
  // Let the train decode first, then warm the station before the doors open.
  const [nearStation, prepareStation] = useState(false)
  useEffect(() => {
    if (trip !== 'arrival') return
    const timer = window.setTimeout(() => prepareStation(true), 2800)
    return () => clearTimeout(timer)
  }, [trip])
  const loadPost = place === 'post' && (!trip || (trip === 'arrival' && nearStation))
  useEffect(() => {
    function change() {
      const target = currentPlaza()
      if (isComingSoon(target)) {
        history.replaceState(history.state, '', '#' + place)
        open(null)
        notify(pendingNotice(target))
        return
      }
      setInside(false)
      go(target)
      const incoming = sharedLetter(location.hash)
      receive(incoming)
      open(incoming ? 'received' : null)
      notify('')
      selectGift(undefined)
      travel(null)
    }
    if (isComingSoon(currentPlaza())) change()
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [place])
  const [received, receive] = useState(() => sharedLetter(location.hash))
  const [panel, open] = useState<Panel | null>(received ? 'received' : null)
  const [gift, selectGift] = useState<Treat>()
  const [failed, setFailed] = useState(false)
  const [music, setMusic] = useState(false)
  const [toast, notify] = useState('')
  const stop = useRef<(() => void) | null>(null)
  const [letters, setLetters] = useState(() => {
    const previous = storedLetter()
    return {
      red: storedLetter('xletter') ?? (previous?.kind === 'red' ? previous : null),
      green: previous?.kind === 'green' ? previous : null,
    }
  })
  const kind = isOffice ? 'red' : 'green'
  const letter = letters[kind]
  const [draft, write] = useState({ red: '', green: '' })
  const [storageError, error] = useState(false)
  const game = useRef<Game>({
    hero,
    paused: false,
    act(action) {
      if (action === 'train' || action === 'letters') {
        location.hash = 'xpost'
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
    if (music) {
      stop.current?.()
      stop.current = null
    } else {
      stop.current = playReunion(() => {
        stop.current = null
        setMusic(false)
        notify('음악을 재생할 수 없어요. 다시 시도해 주세요.')
      })
    }
    setMusic(!music)
    if (!riding) canvas.current?.focus()
  }
  function save(value: LocalLetter | null) {
    try {
      // Older versions stored both recipients in a single slot.
      const previous = storedLetter()
      if (previous?.kind === 'red') {
        if (!storedLetter('xletter')) localStorage.setItem('post.xletter', JSON.stringify(previous))
        localStorage.removeItem('post.letter')
      }
      const key = isOffice ? 'post.xletter' : 'post.letter'
      if (value) localStorage.setItem(key, JSON.stringify(value))
      else localStorage.removeItem(key)
      setLetters({ ...letters, [kind]: value })
      if (isOffice) editMemories([])
      selectGift(undefined)
      write({ ...draft, [kind]: '' })
      open(value ? 'saved' : 'inbox')
    } catch {
      error(true)
    }
  }
  function findX() {
    if (!xMatchingEnabled) return open('xSoon')
    if (isOffice) return writeMemory()
    close()
    location.hash = 'xpost'
  }
  function writeMemory() {
    // The online questionnaire also supports device-only drafts.
    if (location.protocol !== 'file:') {
      location.assign('?mailbox=memory')
      return
    }
    writeLetter()
  }
  function writeLetter() {
    if (!memories.length && letters.red) {
      editMemories(letters.red.memories ?? [])
      write({ ...draft, red: draft.red || letters.red.message })
      selectGift(letters.red.gift)
    }
    open('write')
  }
  const close = () => {
    if (panel === 'received')
      history.replaceState(null, '', location.pathname + location.search + '#post')
    open(null)
  }
  if (trip === 'welcome') return <Welcome finish={finishTrip} />
  const neighbour =
    panel && Object.hasOwn(neighbours, panel) ? neighbours[panel as keyof typeof neighbours] : null
  return (
    <main className="village" data-place={place}>
      {place === 'camp' ? (
        <Campfire
          onAd={inspectPromotion}
          hero={hero}
          paused={riding || !!panel}
          sound={music}
          onBox={() => open('box')}
          onRank={() => open('ranking')}
        />
      ) : courtyard ? (
        <WinterMap
          key="courtyard"
          hero={hero}
          paused={!!panel}
          onNotifications={() => open('notifications')}
          onEnter={() => setInside(true)}
          onStories={() => open('stories')}
        />
      ) : isOffice ? (
        <PostOffice
          hero={hero}
          paused={!!panel}
          write={writeMemory}
          leave={() => setInside(false)}
        />
      ) : place === 'garden' ? (
        <Garden hero={hero} paused={!!panel} find={findX} />
      ) : place === 'snow' ? (
        <WinterMap
          onAd={inspectPromotion}
          key="snow"
          hero={hero}
          paused={!!panel}
          piles={snowPiles} onBuild={() => open('buildSnow')} onRank={() => open('ranking')} onWish={() => open('wish')} flying={flying}
        />
      ) : place === 'common' ? (
        <CommonSquare onCampClosed={() => notify(pendingNotice('camp'))} onStories={() => open('stories')} onAd={inspectPromotion} hero={hero} paused={riding || !!panel} />
      ) : (
        <canvas
          className="v-scene"
          ref={canvas}
          tabIndex={0}
          aria-label="나만의 크리스마스역. 방향키 또는 WASD로 걷고 E로 가까운 곳과 상호작용하세요."
        />
      )}
      {riding && (
        <Journey
          hero={hero}
          arrival={trip === 'arrival'}
          finish={finishTrip}
          music={music}
          onMusic={toggleMusic}
        />
      )}
      <h1>
        <i aria-hidden="true">
          <b />
        </i>
        {plazas[place]}
      </h1>
      {sky}
      <button className="v-travel" onClick={() => open('travel')} aria-haspopup="dialog">
        <VillageMap /> 이동
      </button>
      {place === 'common' && location.protocol !== 'file:' && (
        <button className="v-travel dates-entry" onClick={() => open('dates')} aria-haspopup="dialog">
          <Heart size={18} fill="currentColor" /> 소개팅
        </button>
      )}
      <nav aria-label="마을 메뉴">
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
          title={music ? '재회하는 주파수 · 음악 끄기' : '재회하는 주파수 · 음악 켜기'}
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
      {place !== 'post' && place !== 'garden' && !isOffice && players > 0 && (
        <div className="v-online">같은 광장 {players}명</div>
      )}
      {place !== 'camp' && place !== 'snow' && place !== 'garden' && (
        <>
          {!isOffice && <Clock />}
          {!courtyard && <div className="v-actions">
            <button onClick={isOffice ? writeMemory : place === 'post' ? findX : () => open('letters')}>
              <Stamp />
              {isOffice ? 'X 정보 입력' : place === 'post' ? (xMatchingEnabled ? 'X 찾기' : 'X 매칭 · 추후 예정') : '편지 쓰기'}
            </button>
            {place === 'common' ? (
              <button onClick={() => open('wish')}><Stamp star />소원 카드</button>
            ) : (
              <button onClick={() => open('stories')}><MailOpen />사연 게시판</button>
            )}
          </div>}
          <button
            className="v-bag"
            onClick={() => open('inbox')}
          >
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
      {panel === 'buildSnow' && <SnowGame onClose={close} />}
      {panel && panel !== 'buildSnow' && (
        <Sheet key={panel} close={close}>
          {panel === 'xSoon' && <UpcomingMatch visit={() => {
            close()
            if (isOffice) setInside(false)
            else location.hash = 'xpost'
          }} />}
          {panel === 'notifications' && (
            <>
              <h2 id="panel-title">X우체국 알림</h2>
              {xMatchingEnabled ? <MailboxFeed live={accountInbox} /> : <p className="v-note">X 매칭 알림 · 추후 예정</p>}
            </>
          )}
          {panel === 'stories' && <Stories garden={place === 'garden' ? undefined : () => { location.hash = 'garden' }} find={findX} />}
          {panel === 'dates' && <Dates hero={hero} />}
          {panel === 'travel' && (
            <>
              <h2 id="panel-title">어디로 갈까?</h2>
              <div className="v-map" role="navigation" aria-label="마을 이동">
                {(Object.keys(plazas) as Plaza[])
                  .filter((id) => id !== place)
                  .map((id) => {
                    const locked = isComingSoon(id)
                    const preview = {
                      post: 'square',
                      xpost: 'xpost',
                      garden: 'garden',
                      common: 'common',
                      camp: 'camp-empty',
                      snow: 'snowfield',
                    }[id]
                    return (
                      <a key={id} href={locked ? undefined : '#' + id}
                        role={locked ? 'link' : undefined} aria-disabled={locked || undefined}>
                        <img alt="" src={art('map-' + preview)} />
                        {plazas[id]}
                        {locked && <span className="v-soon">준비 중</span>}
                      </a>
                    )
                  })}
              </div>
              <div className="travel-links">
                <button onClick={() => open('stories')}><MailOpen size={18}/> 사연 게시판</button>
                {location.protocol !== 'file:' && (
                  <button aria-label="새로운 인연 · 소개팅" onClick={() => open('dates')}><Heart size={18}/> 소개팅</button>
                )}
              </div>
            </>
          )}
          {panel === 'promotion' && promotion && place !== 'post' && place !== 'xpost' && place !== 'garden' && (
            <PromotionCard ad={promotion} place={place} title={plazas[place]} />
          )}
          {panel === 'ranking' && (
            <>
              <h2 id="panel-title">{place === 'snow' ? '눈사람 만들기' : '마시멜로 굽기'} 랭킹</h2>
              <Ranking game={place === 'snow' ? 'snow' : 'camp'} />
            </>
          )}
          {panel === 'box' && (
            <>
              <h2 id="panel-title">내 선물 보관함</h2>
              <TreatBox
                choose={(id) => {
                  selectGift(id)
                  open('write')
                }}
              />
              <button className="v-back" onClick={() => open('inbox')}>
                내 편지
              </button>
            </>
          )}
          {panel === 'received' && received?.gift && (
            <>
              <h2 id="panel-title">선물 편지가 도착했어요!</h2>
              <p className="v-letter">{received.message}</p>
              <Present key={location.hash} id={received.gift} />
              <button className="v-back" onClick={close}>
                마을 둘러보기
              </button>
            </>
          )}
          {panel === 'nickname' && (
            <NicknameForm initial={nickname} submit={name => { chooseName(name); close() }} />
          )}
          {panel === 'wardrobe' && (
            <>
              <h2 id="panel-title">누구와 산책할까?</h2>
              <button className="v-back" onClick={() => open('nickname')}>{nickname} · 닉네임 바꾸기</button>
              {temporary && <p>브라우저 저장이 차단돼 이번 산책에만 적용돼요.</p>}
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
                눈길을 누르거나 가고 싶은 방향으로 드래그해 봐. 방향키나 WASD로도 걸을 수 있어.
                마을에서 만난 친구를 누르면 말을 걸 수 있어.
              </p>
              <p>
                이동을 눌러 목적지를 골라 봐. X우체국 안에서 구구를 누르면 기억을 기록할 수 있어. X 매칭과 알림은 추후 제공할 예정이야. 중앙 광장 시계탑 앞 게시판에서 X를 찾는 사연을 읽고 댓글을 남길 수 있어.
              </p>
              {location.protocol !== 'file:' && (
                <p>
                  <a href="/privacy.html">개인정보 처리방침</a> · <a href="/terms.html">이용약관</a>
                </p>
              )}
              <button className="v-primary" onClick={close}>
                산책 계속하기
              </button>
              <button className="v-back" onClick={() => { close(); travel('welcome') }}>
                x-mas 소개 다시 보기
              </button>
              {place === 'post' && <button className="v-back" onClick={() => { close(); travel('arrival') }}>
                성탄 특급 타기
              </button>}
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
                  } else if (neighbour[2] === 'letters') location.hash = 'xpost'
                  else open(neighbour[2])
                }}
              >
                {neighbour[3]}
              </button>
            </>
          )}
          {panel === 'wish' && <Wish hero={hero} flying={flying} fly={card => { launch(card); close() }} />}
          {panel === 'letters' && (
            <>
              <h2 id="panel-title">누구에게 쓸까?</h2>
              {location.protocol !== 'file:' && (
                <button className="v-choice green" onClick={() => location.assign('?mailbox')}>
                  <MailOpen /> 기존 편지함 열기 <ChevronRight />
                </button>
              )}
              {(['red', 'green'] as const).map((id) => (
                <button
                  className={'v-choice ' + id}
                  key={id}
                  onClick={() => {
                    if (id === 'red') location.hash = 'xpost'
                    else open('write')
                  }}
                >
                  <Stamp />
                  {id === 'red' ? '전 연인에게 · X우체국 가기' : letterTypes[id]}
                  <ChevronRight />
                </button>
              ))}
              <button className="v-back" onClick={() => open('box')}>
                마시멜로 선물 편지 쓰기
              </button>
              <p className="v-note">전 연인에게 쓰는 편지는 X우체국에서 따로 보관해요.</p>
            </>
          )}
          {panel === 'write' && (
            <>
              <h2 id="panel-title">{offlineMemory ? 'X 정보 입력' : letterTypes[kind]}</h2>
              {offlineMemory && (
                <>
                  <p>X의 별명과 기억나는 것만 적어 줘.</p>
                  <p className="v-note">
                    오프라인에서는 이 기기에만 저장돼. X 매칭은 온라인 우체국에서 이용해 줘.
                  </p>
                  <Memories values={memories} change={editMemories} />
                </>
              )}
              <textarea
                maxLength={240}
                value={draft[kind]}
                onChange={(e) => write({ ...draft, [kind]: e.target.value })}
                aria-label="편지 내용"
                placeholder={
                  kind === 'red' ? (offlineMemory ? 'X에게 남길 편지 (선택)' : 'X에게 전하고 싶은 말을 적어 봐.') : '전하고 싶은 이야기를 적어 봐.'
                }
              />
              <details open={!!gift}>
                <summary>
                  {gift ? treats[gift].name + ' 동봉 · 변경하기' : '마시멜로 선물 동봉하기'}
                </summary>
                <TreatBox
                  selected={gift}
                  choose={(id) => selectGift(gift === id ? undefined : id)}
                />
                {gift && (
                  <button className="v-back" onClick={() => selectGift(undefined)}>
                    선물 빼기
                  </button>
                )}
              </details>
              <p className="v-note">
                {letter
                  ? '봉인하면 이 브라우저에 보관 중인 편지 한 통을 덮어써요.'
                  : '이 브라우저에 저장돼요.'}
                {isOffice && ' X에게 자동으로 전송되지 않아요.'}{' '}
                {gift && '공유 링크를 받은 사람은 누구나 편지를 읽을 수 있어요. '}
                {isOffice && gift && '선물에는 편지 내용이 필요해요. '}실제 개인정보는 적지 마세요.{' '}
                {draft[kind].length}/240
              </p>
              <button
                className="v-primary"
                disabled={
                  offlineMemory
                    ? !memories[0]?.trim() || (!!gift && !draft.red.trim())
                    : !draft[kind].trim()
                }
                onClick={() =>
                  save({
                    kind,
                    message: draft[kind].trim(),
                    gift,
                    memories: offlineMemory
                      ? Array.from(memories, (value) => value?.trim() ?? '')
                      : letter?.memories,
                  })
                }
              >
                {letter ? '기존 편지 덮어쓰기' : offlineMemory ? '기억 봉인하기' : '편지 봉인하기'}
              </button>
              <button className="v-back" onClick={() => (isOffice ? close() : open('letters'))}>
                {isOffice ? 'X우체국으로 돌아가기' : '이전'}
              </button>
            </>
          )}
          {panel === 'saved' && (
            <>
              <h2 id="panel-title">{offlineMemory ? '기억을 봉인했어!' : '편지를 봉인했어!'}</h2>
              <p>네 편지는 이 브라우저의 ‘내 편지’에서 언제든 다시 읽을 수 있어.</p>
              {letter && <Share letter={letter} />}
              <button className="v-primary" onClick={() => open('inbox')}>
                내 편지 확인
              </button>
            </>
          )}
          {panel === 'inbox' && (
            <>
              <h2 id="panel-title">{isOffice ? 'X에게 쓴 편지' : '내 편지'}</h2>
              {isOffice && accountInbox && (
                <button className="v-choice red" onClick={() => location.assign('?mailbox=inbox')}>
                  <Mail /> 기존 편지함 열기 <ChevronRight />
                </button>
              )}
              {!isOffice && location.protocol !== 'file:' && (
                <button className="v-choice green" onClick={() => location.assign('?mailbox')}>
                  <MailOpen /> 기존 편지함 열기 <ChevronRight />
                </button>
              )}
              {!isOffice && (
                <button
                  className="v-choice red"
                  onClick={() => {
                    location.hash = 'xpost'
                  }}
                >
                  <Stamp /> X우체국 가기 <ChevronRight />
                </button>
              )}
              {letter ? (
                <>
                  <strong>{letterTypes[letter.kind]}</strong>
                  {isOffice && letter.memories && <Memories values={letter.memories} />}
                  {letter.message && <p className="v-letter">{letter.message}</p>}
                  {letter.gift && <Present id={letter.gift} />}
                  <Share letter={letter} />
                  <button className="v-back" onClick={() => open('delete')}>
                    <Trash2 size={18} />
                    편지 삭제
                  </button>
                </>
              ) : (
                <>
                  <p>{isOffice ? '이 기기에 저장된 X 편지가 없어.' : '아직 이곳에 보관한 편지가 없어.'}</p>
                  <button
                    className="v-primary"
                    onClick={isOffice ? writeLetter : () => open('letters')}
                  >
                    {isOffice ? (offlineMemory ? 'X 정보 입력' : 'X에게 편지 쓰기') : '편지 쓰기'}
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

import { useEffect, useReducer, useRef, useState } from 'react'
import { CalendarDays, CircleHelp, Copy, Mail, Send, Sparkles, X } from 'lucide-react'
import { Guide } from './Guide'
import { Questions, places, type Answers } from './Questions'
import { Room } from './Room'
import { Wish } from './Wish'
import { changeLetter, readMailbox, requestRoom, sealLetter, type Actor, type Mailbox } from './demo'
import { cancelGoogle, currentGoogleUser, onAccountChange, requireGoogle, signOutGoogle } from './google'
import { deletePaired, readPaired, readSeason, requestPaired, sealPaired, type Season } from './pairing'
import postbox from './postbox.svg'

const paired = import.meta.env.VITE_MEMORY_MODE === 'paired'
const features = { memory: true, wish: true, premium: false }
const opening = Date.parse('2026-12-25T00:00:00+09:00')
const publicUrl = location.origin + location.pathname
type Page = 'home' | 'memory-intro' | 'wish-intro' | 'questions' | 'fresh' | 'sealed' | 'room' | 'wish'
const backgrounds: Record<Page, string> = {
  home: 'BG01', 'memory-intro': 'BG01', 'wish-intro': 'BG01',
  questions: 'BG02', fresh: 'BG03', sealed: 'BG03', room: 'BG03', wish: 'BG05',
}

function Countdown() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const left = Math.max(0, Math.ceil((opening - now) / 1000))
  const time = [Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60]
  return <p className="timer" role="timer">{left
    ? Math.floor(left / 86400) + '일 ' + time.map(n => String(n).padStart(2, '0')).join(':')
    : '공개 시간이 됐어요'}</p>
}

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  hourCycle: 'h23', timeZone: 'Asia/Seoul',
})

export function Christmas() {
  const [session, reset] = useReducer((index: number) => index + 1, 0)
  return <PostOffice key={session} reset={reset} />
}

function PostOffice({ reset }: { reset: () => void }) {
  const [page, setPage] = useState<Page>('home')
  const [actor, setActor] = useState<Actor>('A')
  const [owner, setOwner] = useState<string | null>(null)
  const [mailbox, setMailbox] = useState<Mailbox>()
  const [season, setSeason] = useState<Season>()
  const accepting = !paired || season?.state === 'collecting'
  const [adult, setAdult] = useState(false)
  const [operation, setOperation] = useState<'load' | 'login' | 'seal' | 'logout' | 'change' | null>('load')
  const busy = operation !== null
  const [notice, setNotice] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const help = useRef<HTMLDialogElement>(null)
  const remove = useRef<HTMLDialogElement>(null)
  const other = actor === 'A' ? 'B' : 'A'
  const letter = mailbox?.letters[actor]
  const isWish = page === 'wish-intro'
  const home = () => go('home')

  useEffect(() => onAccountChange(next => {
    if (owner && owner !== next) reset()
  }), [owner, reset])

  useEffect(() => {
    if (operation !== 'load') return
    let active = true
    async function load() {
      try {
        const id = await currentGoogleUser()
        if (!active) return
        setOwner(id)
        if (paired) {
          const schedule = await readSeason()
          if (!active) return
          setSeason(schedule)
          if (schedule.state === 'expired' || schedule.state === 'disabled') return
        }
        if (!id) return
        const box = paired ? await readPaired(id) : await readMailbox(id, 'A')
        if (!active) return
        setMailbox(box)
        if (box.letters.A || box.letters.B) {
          setActor(box.letters.A ? 'A' : 'B')
          go('sealed')
        } else setNotice(paired ? '아직 봉인한 편지가 없어요.' : '아직 봉인한 편지가 없어요. 기억을 남겨 보세요.')
      } catch {
        if (active) setLoadFailed(true)
      } finally {
        if (active) setOperation(null)
      }
    }
    void load()
    return () => { active = false }
  }, [operation])

  useEffect(() => {
    if (operation !== 'login' && operation !== 'seal') return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [operation])

  async function findLetter() {
    setNotice('')
    setOperation('login')
    try {
      await requireGoogle()
      setOperation('load')
    } catch (error) {
      setOperation(null)
      setNotice(error instanceof Error ? error.message : 'Google 로그인에 실패했어요.')
    }
  }

  function go(next: Page) {
    setPage(next)
    setNotice('')
    setAdult(false)
    window.scrollTo(0, 0)
  }

  function switchTo(next: Actor) {
    if (actor === next || busy) return
    if (page === 'questions' && !window.confirm('작성 중인 답변을 지우고 참여자를 바꿀까요?')) return
    setActor(next)
    go(mailbox?.letters[next] ? (mailbox.released ? 'room' : 'sealed') : 'home')
  }

  async function logout() {
    if (!window.confirm('봉인한 편지는 계정에 남고 작성 중인 답변은 사라져요. 로그아웃할까요?')) return
    setOperation('logout')
    try {
      await signOutGoogle()
      reset()
    } catch {
      window.alert('로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.')
      setOperation(null)
    }
  }

  async function seal(answers: Answers) {
    setOperation('login')
    let id: string
    try {
      id = await requireGoogle()
    } catch (error) {
      setOperation(null)
      return error instanceof Error ? error.message : 'Google 로그인에 실패했어요. 다시 시도해 주세요.'
    }
    if (owner && owner !== id) {
      reset()
      return
    }
    setOwner(id)
    setOperation('seal')
    try {
      if (paired) {
        const schedule = await readSeason()
        if (schedule.state !== 'collecting' || schedule.expires_at !== season?.expires_at) {
          return '접수 기간이 끝났거나 일정이 바뀌었어요. 새로고침해 주세요.'
        }
      }
      const box = paired ? await sealPaired(id, answers) : await sealLetter(id, actor, answers)
      setMailbox(box)
      go(box.duplicate ? 'sealed' : 'fresh')
      if (box.duplicate) setNotice('이미 봉인한 편지가 있어 기존 편지를 열었어요. 새 답변은 저장하지 않았어요.')
    } catch {
      return '봉인하지 못했어요. 잠시 후 다시 시도해 주세요.'
    } finally { setOperation(null) }
  }

  async function updateLetter(action: 'release' | 'delete') {
    if (!owner || !mailbox || !letter || (paired && action === 'release')) return
    remove.current?.close()
    setOperation('change')
    try {
      const box = paired
        ? await deletePaired(owner, letter.sealedAt)
        : await changeLetter(owner, actor, mailbox, action)
      setMailbox(box)
      if (action === 'delete') {
        home()
        setNotice('편지와 연결된 대화를 삭제했어요.')
      } else go('room')
    } catch {
      setNotice('요청을 처리하지 못했어요. 새로고침 후 다시 시도해 주세요.')
    } finally { setOperation(null) }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setNotice('공용 링크를 복사했어요.')
    } catch { setNotice('주소창에서 링크를 직접 복사해 주세요.') }
  }

  return <div className="world" data-scene={backgrounds[page]}>
    <div className="backdrop" aria-hidden />
    <header className="mast">
      <button className="brand" onClick={() => {
        if (page !== 'questions' || window.confirm('작성 중인 답변을 지우고 홈으로 돌아갈까요?')) home()
      }} disabled={busy} aria-label="메리포스트 홈">
        <Send size={31} color="var(--red)" /> Merry Post
      </button>
      <div className="tools">
        {!paired && <div className="actors" role="group" aria-label="데모 참여자">
          <span>데모</span>
          {(['A', 'B'] as const).map(id => <button key={id} aria-label={'참여자 ' + id}
            disabled={busy} aria-pressed={actor === id} onClick={() => switchTo(id)}>{id}</button>)}
        </div>}
        <button className="help" aria-label="시연 방법" onClick={() => help.current?.showModal()}><CircleHelp /></button>
      </div>
    </header>
    <main key={actor} inert={operation === 'logout'} className={page === 'home' ? 'landing' : 'stage'}>
      {page === 'home' ? <>
        <div className="intro">
          <div className="date"><CalendarDays size={19} />
            {!paired ? '12월 25일 결과 공개' : season?.state === 'expired' ? '시즌이 끝났어요'
              : season?.opens_at ? dateFormat.format(new Date(season.opens_at)) + ' KST 공개' : '두 계정 시연'}</div>
          <h1>혹시, 너도<br/><em>같은 기억</em>을<br/>떠올리고 있니?</h1>
          <div className="start">
            <div className="actions">
              {features.memory && <button className="primary" disabled={busy || loadFailed || (!letter && !accepting)}
                onClick={() => go(letter ? 'sealed' : 'memory-intro')}>
                <Mail size={20}/>{letter ? '내 편지 보기' : '기억 남기기'}
              </button>}
              {features.wish && <button disabled={busy} onClick={() => go('wish-intro')}><Sparkles size={19}/>소원 카드 만들기</button>}
            </div>
            {operation === 'load' ? <p role="status">내 편지를 확인하고 있어요.</p>
            : loadFailed ? <>
              <p className="error" role="alert">내 편지를 불러오지 못했어요.</p>
              <button onClick={reset}>다시 불러오기</button>
            </> : features.memory && !owner && <>
              {operation === 'login' ? <button onClick={cancelGoogle}>로그인 취소</button>
                : <button className="find-letter" onClick={findLetter} disabled={busy}>Google로 내 편지 찾기</button>}
              <p className="muted">처음 로그인하면 메리포스트에 가입돼요.</p>
            </>}
            {paired && season && !accepting && !letter && <p>지금은 기억 접수 기간이 아니에요.</p>}
            {notice && <p role="status">{notice}</p>}
          </div>
        </div>
        <div className="scene"><img src={postbox} alt="눈 덮인 크리스마스 우체통" /><Guide motion="WAVE" /></div>
      </> : page === 'memory-intro' || isWish ? <section className="panel stack">
        <Guide motion="TALK" />
        <h1>{isWish ? '크리스마스 소원을 카드에 담아 보세요.' : '함께했던 기억으로 다시 이야기하고 싶은 사람이 있는지 찾아볼게요.'}</h1>
        <p>{isWish ? '기억을 남기지 않아도 돼요. 소원은 카드에만 담겨요.' :
          '여섯 가지 답변을 봉인하면 서로의 기억을 비교해요. 두 사람이 모두 원할 때만 익명으로 대화할 수 있어요.'}</p>
        <p className="muted">{isWish ? '공유할 문구에는 개인 정보를 적지 마세요.' :
          '가상 인물만 사용해 주세요. 첫 질문에서 예시를 채울 수 있어요. 답변을 모두 적고 봉인할 때 Google 계정이 필요해요.'}</p>
        <label><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} /> 성인입니다</label>
        <div className="actions"><button onClick={home}>이전</button>
          <button className="primary" disabled={!adult} onClick={() => go(isWish ? 'wish' : 'questions')}>시작하기</button>
        </div>
      </section> : page === 'questions' ? <Questions paired={paired} expiresAt={season?.expires_at} actor={actor} signedIn={!!owner} busy={busy}
        onCancelLogin={operation === 'login' && !owner ? cancelGoogle : undefined}
        onBack={() => go('memory-intro')} onSeal={seal}/>
      : (page === 'sealed' || page === 'fresh') && letter && mailbox ? <section className="panel stack">
        <Guide motion={page === 'fresh' ? 'SEAL' : 'IDLE'}/>
        <h1>{page === 'fresh' ? '기억 편지를 봉인했어요' : '내 기억 편지'}</h1>
        <div className="letter-summary">
          <h2>{letter.self} · {letter.partner}</h2>
          <p>처음 만난 곳 · {places[letter.place]}</p>
          <p className="muted">봉인일 · <time dateTime={letter.sealedAt}>{dateFormat.format(new Date(letter.sealedAt))}</time> KST</p>
        </div>
        {notice && <p role="status">{notice}</p>}
        {!paired && !mailbox.released && <>
          <p>12월 25일 0시 공개 · 한국 시간</p>
          <Countdown />
        </>}
        {paired ? season?.state === 'open'
          ? <button className="primary" disabled={busy} onClick={() => go('room')}>결과 보기</button>
          : <>
            {season?.opens_at && <p>{dateFormat.format(new Date(season.opens_at))} KST 공개 예정</p>}
            <button disabled={busy} onClick={reset}>공개 상태 확인</button>
          </>
        : !mailbox.letters[other] ? <>
          <p className="muted">데모에서는 두 사람의 편지를 모두 봉인하면 바로 개봉할 수 있어요.</p>
          <button className="primary" disabled={busy} onClick={() => switchTo(other)}>{other}로 전환하기</button>
        </> : <button className="primary" disabled={busy} onClick={() => mailbox.released ? go('room') : updateLetter('release')}>
          {mailbox.released ? '결과 보기' : '데모 결과 공개하기'}
        </button>}
        <div className="actions">
          {features.wish && <button disabled={busy} onClick={() => go('wish')}>소원 카드 만들기</button>}
          <button disabled={busy} onClick={copyLink}><Copy size={16}/> 공용 링크 복사</button>
        </div>
        <button disabled={busy} onClick={() => remove.current?.showModal()}>편지 철회·삭제</button>
      </section> : page === 'wish' ? <Wish publicUrl={publicUrl} premium={features.premium}
        onBack={() => go(letter ? 'sealed' : 'home')}/>
      : page === 'room' && owner && <Room paired={paired} onHome={home} request={(action, preset, expected) => paired
        ? requestPaired(owner, action, preset, expected)
        : requestRoom(owner, actor, action, preset, expected)}/>}
    </main>
    <footer>
      {paired ? '두 계정 시연 · 가상 인물 전용' : '가상 참여자 데모'} <span>·</span> 편지 요약과 대화는 계정에 저장돼요
      {owner && <button disabled={busy} onClick={logout}>로그아웃</button>}
    </footer>
    <dialog ref={help}>
      <button className="help" aria-label="닫기" onClick={() => help.current?.close()}><X /></button>
      <h2>두 사람으로 시연하기</h2>
      {paired ? <ol>
        <li>두 사람이 서로 다른 Google 계정으로 참여해요.</li>
        <li>첫 질문에서 한 사람은 A, 다른 사람은 B의 가상 예시를 골라 각각 봉인하세요.</li>
        <li>공개 후 두 사람 모두 대화에 동의하고 상태를 확인하세요.</li>
      </ol> : <ol>
        <li>A로 기억을 남기세요. 첫 질문에서 예시 입력을 누르면 여섯 답변을 채워 줘요.</li>
        <li>Google로 로그인해 편지를 봉인하세요. 같은 계정으로 B로 전환해 한 번 더 봉인하세요.</li>
        <li>데모 결과를 공개하고 두 사람 모두 편지를 열어 대화에 동의하면 대화가 시작돼요.</li>
      </ol>}
      <p className="muted">같은 Google 계정으로 다시 로그인하면 봉인한 편지의 요약과 대화를 확인할 수 있어요. 실제 개인정보는 입력하지 마세요.</p>
    </dialog>
    <dialog ref={remove}>
      <h2>편지를 삭제할까요?</h2>
      <p>후보에서 제외되고 연결된 대화도 지워져요.</p>
      <div className="actions">
        <button onClick={() => remove.current?.close()}>취소</button>
        <button className="primary" onClick={() => updateLetter('delete')}>삭제하기</button>
      </div>
    </dialog>
  </div>
}

import { xMatchingEnabled } from '../config/x-matching'
import { useReadPosition, type Viewed } from './Notifications'
import { useRoomSync } from './useRoomSync'
import { MailAlerts } from './MailAlerts'
import { Account } from './Account'
import { changeLanguage, locale, t } from './locale'
import { useEffect, useReducer, useRef, useState } from 'react'
import { CircleHelp, Copy, Mail, Send, Sparkles, X } from 'lucide-react'
import { Guide } from './Guide'
import { Questions, places, type Answers } from './Questions'
import { Room } from './Room'
import { Wish } from './Wish'
import { deleteLetter, readMailbox, requestRoom, sealLetter, type Actor, type Mailbox } from './demo'
import { cancelGoogle, currentGoogleUser, onAccountChange, requireGoogle, signOutGoogle } from './google'
import { deletePaired, readPaired, readSeason, requestPaired, sealPaired, type Season } from './pairing'
import { isComingSoon } from '../village/plazas'
import { art } from '../village/world'
import { PostBackdrop } from '../village/PostOffice'
import './counter.css'

const gardenClosed = isComingSoon('garden')
const paired = import.meta.env.VITE_MEMORY_MODE === 'paired'
const matchNotice = t('X 매칭 · 추후 예정', 'X matching · Coming soon', 'Xマッチング · 近日公開')
const features = { memory: true, wish: true, premium: false }
const publicUrl = location.origin + location.pathname + '?mailbox'
type Page = 'home' | 'wish-intro' | 'questions' | 'fresh' | 'sealed' | 'room' | 'wish'
const backgrounds: Record<Page, string> = {
  home: 'BG01', 'wish-intro': 'BG01',
  questions: 'BG02', fresh: 'BG03', sealed: 'BG03', room: 'BG03', wish: 'BG05',
}

const dateFormat = new Intl.DateTimeFormat(locale, {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  hourCycle: 'h23', timeZone: 'Asia/Seoul',
})

export function Christmas() {
  const [session, reset] = useReducer((index: number) => index + 1, 0)
  return <PostOffice key={session} reset={reset} />
}

function PostOffice({ reset }: { reset: () => void }) {
  const [page, setPage] = useState<Page>('home')
  const entry = new URLSearchParams(location.search).get('mailbox')
  const inbox = entry === 'inbox'
  const openRoom = useRef(xMatchingEnabled && inbox && new URLSearchParams(location.search).get('open') === 'room')
  const [viewed, setViewed] = useState<Viewed>()
  const fromPost = inbox || entry === 'memory'
  const enterMemory = useRef(entry === 'memory')
  const [actor, setActor] = useState<Actor>('A')
  const [owner, setOwner] = useState<string | null>(null)
  const [mailbox, setMailbox] = useState<Mailbox>()
  const [season, setSeason] = useState<Season>()
  const accepting = !xMatchingEnabled || !paired || season?.state === 'collecting'
  const [operation, setOperation] = useState<'load' | 'login' | 'seal' | 'logout' | 'change' | null>('load')
  const busy = operation !== null
  const [notice, setNotice] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const help = useRef<HTMLDialogElement>(null)
  const remove = useRef<HTMLDialogElement>(null)
  const other = actor === 'A' ? 'B' : 'A'
  const letter = mailbox?.letters[actor]
  const room = mailbox?.room
  useReadPosition(owner, actor, page === 'room' ? viewed : undefined)
  useRoomSync(xMatchingEnabled && !!owner && !!letter && !busy && (page === 'sealed' || page === 'fresh'), 6000, async active => {
    if (!owner) return
    try {
      const next = paired ? await requestPaired(owner) : await requestRoom(owner, actor)
      if (active()) setMailbox(prev => prev && prev === mailbox ? { ...prev, room: next } : prev)
    } catch {
      // Keep the last confirmed match until the next successful read.
    }
  })
  useEffect(() => {
    if (!enterMemory.current || busy) return
    enterMemory.current = false
    if (page === 'home' && !letter) go('questions')
  }, [busy, page, letter])
  const isWish = page === 'wish-intro'
  function home() {
    if (fromPost) location.assign(location.pathname + '#xpost')
    else go('home')
  }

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
        if (paired && xMatchingEnabled) {
          const schedule = await readSeason()
          if (!active) return
          setSeason(schedule)
          if (schedule.state === 'expired' || schedule.state === 'disabled') return
        }
        if (!id || (!xMatchingEnabled && entry === 'memory')) return
        const box = paired ? await readPaired(id) : await readMailbox(id, actor)
        if (!active) return
        setMailbox(box)
        if (box.letters.A || box.letters.B) {
          if (!box.letters[actor]) setActor(other)
          go(openRoom.current && box.letters[actor] && box.room && box.room.state !== 'unavailable' ? 'room' : 'sealed')
          openRoom.current = false
        } else setNotice(paired ? t('아직 봉인한 편지가 없어요.', 'No sealed letters yet.', '封をした手紙はまだありません。') : t('아직 봉인한 편지가 없어요. 기억을 남겨 보세요.', 'No sealed letters yet. Write your first memory.', '封をした手紙はまだありません。思い出を残してみましょう。'))
      } catch {
        if (active) setLoadFailed(true)
      } finally {
        if (active) setOperation(null)
      }
    }
    void load()
    return () => { active = false }
  }, [operation, actor, other, entry])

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
      setNotice(error instanceof Error ? error.message : t('Google 로그인에 실패했어요.', 'Google sign-in failed.', 'Google ログインに失敗しました。'))
    }
  }

  function go(next: Page) {
    setPage(next)
    setNotice('')
    window.scrollTo(0, 0)
  }

  function refresh() {
    setMailbox(undefined)
    setLoadFailed(false)
    setOperation('load')
    go('home')
  }

  function switchTo(next: Actor) {
    if (actor === next || busy) return
    if (page === 'questions' && !window.confirm(t('작성 중인 답변을 지우고 참여자를 바꿀까요?', 'Discard these answers and switch participants?', '入力中の回答を消して参加者を切り替えますか？'))) return
    setViewed(undefined)
    setActor(next)
    if (mailbox?.letters[next]) refresh()
    else go(fromPost ? 'questions' : 'home')
  }

  async function logout() {
    if (!window.confirm(t('봉인한 편지는 계정에 남고 작성 중인 답변은 사라져요. 로그아웃할까요?', 'Sealed letters stay in your account. Unfinished answers will be lost. Sign out?', '封をした手紙はアカウントに残ります。入力中の回答は消えます。ログアウトしますか？'))) return
    setOperation('logout')
    try {
      await signOutGoogle()
      reset()
    } catch {
      window.alert(t('로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.', 'Could not sign out. Try again in a moment.', 'ログアウトできませんでした。しばらくしてからお試しください。'))
      setOperation(null)
    }
  }

  async function seal(answers: Answers) {
    if (!xMatchingEnabled) return matchNotice
    setOperation('login')
    let id: string
    try {
      id = await requireGoogle()
    } catch (error) {
      setOperation(null)
      return error instanceof Error ? error.message : t('Google 로그인에 실패했어요. 다시 시도해 주세요.', 'Google sign-in failed. Please try again.', 'Google ログインに失敗しました。もう一度お試しください。')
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
          return t('접수 기간이 끝났거나 일정이 바뀌었어요. 새로고침해 주세요.', 'Submissions closed or the schedule changed. Refresh this page.', '受付が終了したか、日程が変更されました。再読み込みしてください。')
        }
      }
      const box = paired ? await sealPaired(id, answers) : await sealLetter(id, actor, answers)
      setMailbox(box)
      if (fromPost && !box.duplicate && box.room && box.room.state !== 'unavailable') {
        go('room')
        return
      }
      go(box.duplicate ? 'sealed' : 'fresh')
      if (box.duplicate) setNotice(t('이미 봉인한 편지가 있어 기존 편지를 열었어요. 새 답변은 저장하지 않았어요.', 'You already sealed a letter. We opened it and left your new answers unsaved.', 'すでに封をした手紙を開きました。今回の回答は保存していません。'))
    } catch {
      return t('봉인하지 못했어요. 잠시 후 다시 시도해 주세요.', 'Could not seal the letter. Please try again later.', '封をできませんでした。しばらくしてからお試しください。')
    } finally { setOperation(null) }
  }

  async function withdraw() {
    if (!owner || !letter) return
    remove.current?.close()
    setOperation('change')
    try {
      const box = paired
        ? await deletePaired(owner, letter.sealedAt)
        : await deleteLetter(owner, actor, letter.id)
      setMailbox(box)
      home()
      setNotice(t('편지와 연결된 대화를 삭제했어요.', 'Your letter and its chat were deleted.', '手紙と関連するチャットを削除しました。'))
    } catch {
      setNotice(t('요청을 처리하지 못했어요. 새로고침 후 다시 시도해 주세요.', 'Something went wrong. Refresh and try again.', '処理できませんでした。再読み込みしてお試しください。'))
    } finally { setOperation(null) }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setNotice(t('공용 링크를 복사했어요.', 'Public link copied.', '共有用リンクをコピーしました。'))
    } catch { setNotice(t('주소창에서 링크를 직접 복사해 주세요.', 'Copy the link from your address bar.', 'アドレスバーからリンクをコピーしてください。')) }
  }

  return <div className={fromPost ? 'world at-counter' : 'world'} data-scene={backgrounds[page]}>
    {fromPost && <div className="counter-room" aria-hidden="true">
      <div className="post-stage"><PostBackdrop active={page === 'questions'} /></div>
    </div>}
    <div className="backdrop" aria-hidden />
    <header className="mast">
      <button className="brand" onClick={() => {
        if (page !== 'questions' || window.confirm(t('작성 중인 답변을 지우고 홈으로 돌아갈까요?', 'Discard these answers and return home?', '入力中の回答を消してホームに戻りますか？'))) home()
      }} disabled={busy} aria-label={fromPost ? t('X우체국으로 돌아가기', 'Return to X Post', 'X郵便局に戻る') : t('x-mas 홈', 'x-mas home', 'x-mas ホーム')}>
        <Send size={31} color="var(--red)" /> {fromPost ? t('X우체국', 'X Post', 'X郵便局') : 'x-mas'}
      </button>
      <div className="tools">
        <button className="help" aria-label={t('시연 방법', 'How to try the demo', 'デモの使い方')} onClick={() => help.current?.showModal()}><CircleHelp /></button>
      </div>
    </header>
    <main key={actor} inert={operation === 'logout'} className={page === 'home' && !inbox ? 'landing' : 'stage'}>
      {inbox && page === 'home' ? <section className="panel stack">
        <h1><Mail /> {t('내 편지', 'My letters', '私の手紙')}</h1>
        {operation === 'load' ? <p role="status">{t('편지함을 확인하고 있어요…', 'Checking your mailbox…', '郵便箱を確認中…')}</p>
          : loadFailed ? <>
            <p role="alert">{t('편지함에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.', 'Could not connect to the mailbox. Try again.', '郵便箱に接続できません。もう一度お試しください。')}</p>
            <button className="primary" onClick={reset}>{t('다시 불러오기', 'Try again', '再読み込み')}</button>
          </> : <>
            {!owner ? <>
              <p>{t('편지를 봉인한 Google 계정으로 로그인하면 내 편지를 확인할 수 있어요.', 'Sign in with the Google account you used to seal your letter.', '手紙に封をした Google アカウントでログインしてください。')}</p>
              {operation === 'login'
                ? <button onClick={cancelGoogle}>{t('로그인 취소', 'Cancel sign-in', 'ログインをキャンセル')}</button>
                : <button className="primary" onClick={findLetter} disabled={busy}>{t('Google로 내 편지 찾기', 'Find my letter with Google', 'Google で自分の手紙を探す')}</button>}
              <p className="muted">{t('처음 로그인하면 가입돼요. 계정 ID, 이메일과 기본 프로필은 탈퇴까지 보관해요.', 'First sign-in creates an account. We keep your account ID, email and basic profile until deletion.', '初回ログインで登録され、ID、メール、基本プロフィールは退会まで保存されます。')}</p>
            </> : !notice && <p>{t('아직 봉인한 편지가 없어요.', 'No sealed letters yet.', '封をした手紙はまだありません。')}</p>}
            {notice && <p role="status">{notice}</p>}
            {!xMatchingEnabled && <strong>{matchNotice}</strong>}
            {accepting && <button disabled={busy} onClick={() => go('questions')}>{t('X 정보 입력', 'Write a memory', '思い出を残す')}</button>}
          </>}
        <button disabled={busy} onClick={home}>{t('X우체국으로 돌아가기', 'Return to X Post', 'X郵便局に戻る')}</button>
      </section> : fromPost && page === 'home' && busy ? <p className="panel" role="status">{t('편지함을 확인하고 있어요…', 'Checking your mailbox…', '郵便箱を確認中…')}</p> : page === 'home' ? <>
        <div className="intro">
          <div className="date"><Mail size={19} />
            {!xMatchingEnabled ? matchNotice : season?.state === 'disabled' ? t('X 매칭 접수 전', 'X matching has not opened yet', 'Xマッチング受付前')
              : season?.state === 'expired' ? t('시즌이 끝났어요', 'This season has ended', '今シーズンは終了しました')
              : t('편지함에서 무료로 매칭 확인', 'Check your mailbox for matches for free', '郵便受けで無料でマッチを確認')}</div>
          <h1>{locale === 'en' ? <>Do you<br/>remember <em>that<br/>moment</em> too?</>
            : locale === 'ja' ? <>あなたも<br/><em>あの日のこと</em>を<br/>思い出してる？</>
            : <>혹시, 너도<br/><em>같은 기억</em>을<br/>떠올리고 있니?</>}</h1>
          <div className="start">
            <div className="actions">
              {features.memory && <button className="primary" disabled={busy || (xMatchingEnabled && (loadFailed || (!letter && !accepting)))}
                onClick={() => letter ? refresh() : go('questions')}>
                <Mail size={20}/>{letter ? t('내 편지 보기', 'My letter', '手紙を見る') : t('기억 남기기', 'Write a memory', '思い出を残す')}
              </button>}
              {features.wish && <button disabled={busy} onClick={() => go('wish-intro')}><Sparkles size={19}/>{t('소원 카드 만들기', 'Make a wish card', '願い事カードを作る')}</button>}
            </div>
            {operation === 'load' ? <p role="status">{t('내 편지를 확인하고 있어요.', 'Checking for your letter…', '手紙を確認しています。')}</p>
            : loadFailed ? <>
              <p className="error" role="alert">{t('내 편지를 불러오지 못했어요.', 'Could not load your letter.', '手紙を読み込めませんでした。')}</p>
              <button onClick={reset}>{t('다시 불러오기', 'Try again', '再読み込み')}</button>
            </> : features.memory && !owner && <>
              {operation === 'login' ? <button onClick={cancelGoogle}>{t('로그인 취소', 'Cancel sign-in', 'ログインをキャンセル')}</button>
                : <button className="find-letter" onClick={findLetter} disabled={busy}>{t('Google로 내 편지 찾기', 'Find my letter with Google', 'Google で自分の手紙を探す')}</button>}
              <p className="muted">{t('처음 로그인하면 가입돼요. 로그인과 편지 복원을 위해 Google 계정 ID, 이메일과 기본 프로필을 탈퇴까지 보관해요.', 'First sign-in creates an account. We keep your Google ID, email and basic profile for sign-in and letter recovery until you delete your account.', '初回ログイン時に会員登録されます。ログインと手紙の復元のため、Google の ID、メールアドレス、基本プロフィールを退会まで保存します。')}</p>
            </>}
            {paired && season && !accepting && !letter && <p>{t('지금은 기억 접수 기간이 아니에요.', 'Submissions are closed right now.', '現在、思い出の受付期間外です。')}</p>}
            {notice && <p role="status">{notice}</p>}
          </div>
        </div>
        <div className="scene"><img src={art('post-desk')} alt={t('눈 덮인 크리스마스 우체통', 'A snowy Christmas mailbox', '雪をかぶったクリスマスのポスト')} /></div>
      </> : isWish ? <section className="panel stack memory-intro">
        <Guide motion="TALK" />
        <h1>{t('크리스마스 소원을 카드에 담아 보세요.', 'Put your Christmas wish on a card.', 'クリスマスの願いをカードに込めましょう。')}</h1>
        <p>{t('기억을 남기지 않아도 돼요. 소원은 카드에만 담겨요.', 'You can skip the memory letter. Your wish stays on the card.', '思い出の手紙は不要です。願い事はカードだけに残ります。')}</p>
        <p className="muted">{t('공유할 문구에는 개인 정보를 적지 마세요.', 'Keep personal information off your card.', '共有するカードに個人情報を書かないでください。')}</p>
        <div className="actions"><button onClick={home}>{t('이전', 'Back', '戻る')}</button>
          <button className="primary" onClick={() => go('wish')}>{t('시작하기', 'Start', 'はじめる')}</button>
        </div>
      </section> : page === 'questions' ? <Questions fromPost={fromPost} paired={paired}
        matchGap={!paired || (season?.state === 'collecting' && season.questions?.ageGapMax === 99)} expiresAt={season?.expires_at} actor={actor} signedIn={!!owner} busy={busy}
        onCancelLogin={operation === 'login' && !owner ? cancelGoogle : undefined}
        onBack={home} canMatch={xMatchingEnabled && accepting && !loadFailed} onSeal={seal}/>
      : (page === 'sealed' || page === 'fresh') && letter && mailbox ? <section className="panel stack">
        <Guide motion={page === 'fresh' ? 'SEAL' : 'IDLE'}/>
        <h1>{page === 'fresh' ? t('기억 편지를 봉인했어요', 'Your letter is sealed', '手紙に封をしました') : t('내 기억 편지', 'My memory letter', '私の思い出の手紙')}</h1>
        <div className="letter-summary">
          <h2>{letter.self} · {letter.partner}</h2>
          <p>{t('처음 만난 곳 · ', 'Where we met · ', '出会った場所 · ')}{places[letter.place]}</p>
          <p className="muted">{t('봉인일 · ', 'Sealed · ', '封をした日時 · ')}<time dateTime={letter.sealedAt}>{dateFormat.format(new Date(letter.sealedAt))}</time> KST</p>
        </div>
        {notice && <p role="status">{notice}</p>}
        {!xMatchingEnabled ? <strong role="status">{matchNotice}</strong> : <>
        {!room ? <p className="error" role="alert">{t('편지는 저장돼 있어요. 매칭 여부를 확인하지 못했어요.',
          'Your letter is saved. We couldn’t check for a match.', '手紙は保存済みです。マッチ状況を確認できませんでした。')}</p>
        : room.state === 'unavailable' ? <>
          <strong role="status">{t('현재 매칭된 편지가 없어요.', 'No match yet.', '現在マッチした手紙はありません。')}</strong>
          <p>{t('이 화면에서 새 매칭을 자동으로 확인해요.',
            'We automatically check for matches here.', 'ここで新しいマッチを自動確認します。')}</p>
        </> : <>
          <strong role="status">{room.state === 'candidate'
            ? t('비슷한 기억을 남긴 사람이 있어요.', 'Someone shared a similar memory.', '似た思い出を残した人がいます。')
            : room.state === 'waiting' ? t('상대방의 선택을 기다리고 있어요.', 'Waiting for the other person to decide.', '相手の返事を待っています。')
            : t('서로 대화에 동의했어요.', 'You both agreed to chat.', '二人ともチャットに同意しました。')}</strong>
          <button className="primary" disabled={busy} onClick={() => go('room')}>{room.state === 'candidate'
            ? t('연결 의사 선택하기', 'Choose whether to chat', 'チャットするか選ぶ')
            : room.state === 'waiting' ? t('연결 상태 보기', 'View connection', 'つながりを確認')
            : t('대화 열기', 'Open chat', 'チャットを開く')}</button>
        </>}
        <button disabled={busy} onClick={refresh}>{t('매칭 다시 확인', 'Check for a match again', 'マッチ状況を再確認')}</button>
        {!paired && !mailbox.letters[other] && <>
          <p className="muted">{t('이 데모에서는 같은 계정으로 상대 입장의 편지도 써야 두 기억을 비교할 수 있어요.', 'For this demo, write the other letter on this account to compare both memories.', 'このデモでは同じアカウントでもう一人の手紙を書くと、二人の思い出を比較できます。')}</p>
          <button className="primary" disabled={busy} onClick={() => switchTo(other)}>{t('상대 입장에서 편지 쓰기', 'Write the other letter', '相手の立場で手紙を書く')}</button>
        </>}
        {owner && room && <MailAlerts key={owner + letter.sealedAt} owner={owner} sealedAt={letter.sealedAt}
          busy={busy} waiting={room.state === 'unavailable'} enabled={paired && import.meta.env.VITE_MEMORY_MAIL === 'true' &&
            !!season && season.state !== 'disabled' && season.mail_enabled === true} />}
        </>}
        <div className="actions">
          {features.wish && <button disabled={busy} onClick={() => go('wish')}>{t('소원 카드 만들기', 'Make a wish card', '願い事カードを作る')}</button>}
          <button disabled={busy} onClick={copyLink}><Copy size={16}/> {t('공용 링크 복사', 'Copy public link', '共有用リンクをコピー')}</button>
        </div>
        {!paired && mailbox.letters[other] && <button disabled={busy} onClick={() => switchTo(other)}>
          {xMatchingEnabled ? t('상대 입장에서 보기', 'View the other side', '相手の立場で見る') : t('다른 편지 보기', 'View other letter', '別の手紙を見る')}
        </button>}
        {fromPost && <button disabled={busy || gardenClosed} onClick={() => location.assign(location.pathname + '#garden')}>
          {gardenClosed
            ? t('재회의 정원 · 준비 중', 'Reunion garden · Coming soon', '再会の庭 · 準備中')
            : t('재회의 정원으로', 'Visit the reunion garden', '再会の庭へ')}
        </button>}
        <button disabled={busy} onClick={() => remove.current?.showModal()}>{t('편지 철회·삭제', 'Withdraw and delete letter', '手紙を取り下げて削除')}</button>
      </section> : page === 'wish' ? <Wish publicUrl={publicUrl} premium={features.premium}
        onBack={() => letter ? refresh() : go('home')}/>
      : xMatchingEnabled && page === 'room' && owner && room && <Room actor={actor} onViewed={setViewed} initial={room} paired={paired} onInbox={refresh} onHome={home}
        onSwitch={paired ? undefined : () => switchTo(other)} request={(action, preset, expected, sender) => paired
        ? requestPaired(owner, action, preset, expected)
        : requestRoom(owner, actor, action, preset, expected, sender)}/>}
    </main>
    <footer>
      {xMatchingEnabled && page !== 'questions' && <>{paired ? t('두 계정 시연 · 가상 인물 전용', 'Two-account demo · Fictional details only', '2アカウントのデモ · 架空の人物限定') : t('가상 참여자 데모', 'Fictional participant demo', '架空の参加者によるデモ')} <span>·</span> {t('편지 요약과 대화는 계정에 저장돼요', 'Your account stores letter summaries and chats', '手紙の概要とチャットはアカウントに保存されます')}</>}
      <Account owner={owner} busy={busy} logout={logout} reset={reset}/>
      {page === 'home' && <select className="language" aria-label={t('언어 선택', 'Language', '言語を選択')}
        value={locale} disabled={busy} onChange={event => changeLanguage(event.target.value)}>
        <option value="ko" lang="ko">한국어</option>
        <option value="en" lang="en">English</option>
        <option value="ja" lang="ja">日本語</option>
      </select>}
    </footer>
    <dialog ref={help}>
      <button className="help" aria-label={t('닫기', 'Close', '閉じる')} onClick={() => help.current?.close()}><X /></button>
      {!xMatchingEnabled ? <>
        <h2>{matchNotice}</h2>
        <p>{t('여섯 가지 기억은 이 기기에만 저장할 수 있어요. 상대에게 전달되지 않아요.', 'Your six memories stay on this device and are not sent to anyone.', '6つの思い出はこの端末にのみ保存され、相手には送られません。')}</p>
      </> : <>
      <h2>{t('두 사람으로 시연하기', 'Try the demo with two participants', '二人の参加者で試す')}</h2>
      {paired ? <ol>
        <li>{t('두 사람이 서로 다른 Google 계정으로 참여해요.', 'Sign in with two different Google accounts.', 'それぞれ別の Google アカウントでログインします。')}</li>
        <li>{t('서로의 입장에서 같은 기억을 적고 각각 봉인하세요.', 'Write the same memories from each perspective and seal both letters.', 'それぞれの立場で同じ思い出を書き、封をしてください。')}</li>
        <li>{t('편지함에서 매칭을 확인하세요. 두 사람 모두 동의하면 대화할 수 있어요.', 'Check your mailbox for a match. You can chat if both people agree.', '郵便受けでマッチを確認し、二人とも同意するとチャットできます。')}</li>
      </ol> : <ol>
        <li>{t('한 사람의 입장에서 여섯 가지 질문에 답해 주세요.', 'Answer all six questions from one perspective.', '6つの質問に答えてください。')}</li>
        <li>{t('Google로 로그인해 편지를 봉인하세요. 같은 계정으로 상대 입장에서 편지를 한 번 더 작성하고 봉인하세요.', 'Sign in with Google and seal the letter. Write and seal the other person’s letter on the same account.', 'Google でログインして手紙に封をします。同じアカウントで相手の立場からもう一通封をします。')}</li>
        <li>{t('매칭되면 두 사람의 입장에서 각각 동의해 대화를 시작하세요.', 'After a match, agree to chat as each participant to start talking.', 'マッチしたら二人の立場でそれぞれ同意し、チャットを始めます。')}</li>
      </ol>}
      <p className="muted">{t('같은 Google 계정으로 다시 로그인하면 봉인한 편지의 요약과 대화를 확인할 수 있어요. 실제 개인정보는 입력하지 마세요.', 'Sign in again with the same Google account to see letter summaries and chats. Never enter real personal information.', '同じ Google アカウントで再度ログインすると、手紙の概要とチャットを確認できます。実際の個人情報は入力しないでください。')}</p>
      </>}
    </dialog>
    <dialog ref={remove}>
      <h2>{t('편지를 삭제할까요?', 'Delete your letter?', '手紙を削除しますか？')}</h2>
      <p>{t('후보에서 제외되고 연결된 대화도 지워져요.', 'Your letter will leave matching and its chat will be deleted.', 'マッチングの対象から外れ、関連するチャットも削除されます。')}</p>
      <div className="actions">
        <button onClick={() => remove.current?.close()}>{t('취소', 'Cancel', 'キャンセル')}</button>
        <button className="primary" onClick={withdraw}>{t('삭제하기', 'Delete', '削除する')}</button>
      </div>
    </dialog>
  </div>
}

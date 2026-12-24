import { Exchange } from './Exchange'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  MessageCircle,
  PenLine,
  NotebookPen,
} from 'lucide-react'
import './sauna-board.css'

type Room = { room: number; name: string; hz: number }
type Reply = { id: string; body: string; author: string; mine: boolean }
type Post = Reply & {
  category: string
  title: string
  created: number
  comments: Reply[]
  up: number
  down: number
  vote: 'up' | 'down' | null
}
const prompts = [
  '다시 만난다면, 어떤 말을 건넬래요?',
  '그 사람을 좋아하게 된 순간은 언제예요?',
  '기다리던 연락이 오면 뭐라고 답할까요?',
  '오늘은 어떤 마음을 내려놓고 싶어요?',
  '오늘 만난 작은 행운은 뭐였어요?',
  '요즘 가장 뿌듯했던 소비는 뭐예요?',
  '잠들기 전 어떤 생각을 하나요?',
  '오늘 나에게 해주고 싶은 말은 뭔가요?',
]
const topics = ['전체', '자유게시판', '후기', '내 글']
const size = 3
// Distant shore, near shore and reflected light for each room.
const shores = [
  ['#d29271', '#955747', '#eaa16a'],
  ['#da9da1', '#975461', '#e89b8d'],
  ['#a498be', '#68597c', '#e7ab85'],
  ['#88abb1', '#466b73', '#dfb782'],
  ['#96aa80', '#496950', '#e5ae53'],
  ['#c9a667', '#896433', '#e09a39'],
  ['#858db0', '#424c70', '#fff9d8'],
  ['#d4a36d', '#9b5f3c', '#e9884d'],
]
function Shore({ room }: { room: number }) {
  const [far, near, sun] = shores[room]
  return (
    <svg className="shore" viewBox="0 0 380 104" aria-hidden="true">
      <defs>
        <linearGradient id="mist">
          <stop stopColor={far} stopOpacity="0" />
          <stop offset="1" stopColor={far} stopOpacity=".48" />
        </linearGradient>
      </defs>
      <path fill="url(#mist)" d="M0 0h380v104H0z" />
      <circle className="sunlight" cx="236" cy="52" r="25" fill={sun} />
      <path fill={far} opacity=".56" d="M0 87Q66 83 115 58T184 53Q228 74 274 65L380 36V83Z" />
      <path
        fill={near}
        opacity=".58"
        d="M380 24C323 25 303 67 208 79H380ZM68 83Q127 52 168 70L204 81Z"
      />
      <path fill={near} d="M380 58Q331 60 311 72L267 84H380ZM26 88Q105 66 127 78L165 86Z" />
      <path
        className="sunlight"
        stroke={sun}
        strokeWidth="2"
        d="M212 82h47m-54 4h32m-12 4h31m-36 4h23m-15 5h8"
      />
      <path stroke="#fff9ee" d="M94 86h109m76 2h75m-212 5h39m76 5h47" />
    </svg>
  )
}
const stamp = (p: Post) =>
  new Date(p.created).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })

function Board({ room, name, hz }: Room) {
  const [posts, setPosts] = useState<Post[]>([])
  const [filter, select] = useState('전체')
  const [popular, sort] = useState(false)
  const [page, turn] = useState(0)
  const [screen, open] = useState('list')
  const [topic, choose] = useState('자유게시판')
  const [error, warn] = useState('')
  const [notice, announce] = useState('')
  const [busy, wait] = useState(true)
  const request = useRef<AbortController | null>(null)
  const current = posts.find((p) => p.id === screen)
  const list = posts.filter(
    (p) => filter === '전체' || filter === p.category || (filter === '내 글' && p.mine),
  )
  if (popular) list.sort((a, b) => b.up - b.down - a.up + a.down)
  const pages = Math.max(1, Math.ceil(list.length / size))
  const index = Math.min(page, pages - 1)
  function go(next: string) {
    warn('')
    open(next)
  }
  function write(category: string) {
    choose(category)
    go('write')
  }
  async function update(payload?: Record<string, string>) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    announce('')
    wait(true)
    warn('')
    try {
      const key = localStorage.getItem('xauna.boardKey') || crypto.randomUUID()
      localStorage.setItem('xauna.boardKey', key)
      const response = await fetch('/api/stories', {
        method: payload ? 'POST' : 'GET',
        signal: controller.signal,
        headers: {
          'x-story-key': key,
          'x-sauna-room': String(room),
          'Content-Type': 'application/json',
        },
        body: payload && JSON.stringify(payload),
      })
      const data = await response.json()
      if (controller.signal.aborted) return false
      if (!response.ok) {
        warn(data.error || '다시 시도해 주세요.')
        return false
      }
      if (payload?.action === 'report') announce('신고를 접수하고 내 화면에서 숨겼어요.')
      setPosts(data.stories)
      if (payload?.action === 'write') {
        select(topic)
        sort(false)
        turn(0)
        go(data.stories[0].id)
      } else if (current && !data.stories.some((p: Post) => p.id === current.id)) go('list')
      return true
    } catch {
      if (!controller.signal.aborted) warn('게시판에 연결하지 못했어요. 다시 시도해 주세요.')
      return false
    } finally {
      if (!controller.signal.aborted) wait(false)
    }
  }
  useEffect(() => {
    void update()
    return () => request.current?.abort()
  }, [])
  function moderate(item: Reply) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (
            !confirm(
              item.mine
                ? '삭제할까요? 삭제하면 되돌릴 수 없어요.'
                : '이 내용을 운영팀에 신고하고 내 화면에서 숨길까요?',
            )
          )
            return
          void update({
            action: item.mine ? 'remove' : 'report',
            id: screen,
            ...(item.id === screen ? {} : { commentId: item.id }),
          })
        }}
      >
        {item.mine ? '삭제' : '신고'}
      </button>
    )
  }
  function meta(p: Post) {
    return (
      <div className="postMeta">
        <b>{p.category}</b>
        {p.mine ? '내 글' : p.author} · {stamp(p)}
        <span>
          <ThumbsUp aria-label="추천" size={14} />
          {p.up} <ThumbsDown aria-label="비추천" size={14} />
          {p.down} <MessageCircle aria-label="댓글" size={14} />
          {p.comments.length}
        </span>
      </div>
    )
  }
  if (screen === 'exchange') return <Exchange back={() => go('list')} />
  const review = topic === '후기'
  return (
    <>
      <header className="journalHead">
        <Shore room={room} />
        {screen !== 'list' && (
          <button aria-label="목록으로" disabled={busy} onClick={() => go('list')}>
            <ArrowLeft size={20} />
          </button>
        )}
        <h2>
          <span>
            {name} 싸우나 · {hz} Hz
          </span>
          {screen === 'write' ? (review ? '후기 남기기' : '자유글 쓰기') : '게시판'}
        </h2>
        {screen !== 'write' && (
          <button aria-label="새로고침" disabled={busy} onClick={() => update()}>
            <RefreshCw size={17} />
          </button>
        )}
      </header>
      {notice && <p role="status">{notice}</p>}
      {error && <div role="alert">{error}</div>}
      {screen === 'list' && (
        <>
          <nav>
            {topics.map((t) => (
              <button
                key={t}
                aria-pressed={filter === t}
                onClick={() => {
                  select(t)
                  turn(0)
                }}
              >
                {t}
              </button>
            ))}
            <button onClick={() => go('exchange')}>한 줄 고민</button>
            <div>
              {['최신순', '추천순'].map((t, i) => (
                <button
                  key={t}
                  aria-pressed={popular === !!i}
                  onClick={() => {
                    sort(!!i)
                    turn(0)
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </nav>
          <section key={filter + index + popular} className="planks" aria-label="게시글 목록">
            {list.slice(index * size, index * size + size).map((p) => (
              <button key={p.id} className="plank" onClick={() => go(p.id)}>
                <strong>{p.title}</strong>
                <span>{p.body}</span>
                {meta(p)}
              </button>
            ))}
            {!list.length && (
              <>
                <img alt="" className="boardSheep" src="/sauna/mascot.svg" />
                <div className="emptyPost">
                  <strong>
                    {busy
                      ? '글을 불러오고 있어요…'
                      : error
                        ? '새로고침을 눌러 주세요.'
                        : filter === '내 글'
                          ? '이 기기에서 남긴 글이 없어요.'
                          : filter === '후기'
                            ? name + ' 싸우나에서 보낸 시간은 어땠나요?'
                            : prompts[room]}
                  </strong>
                  {!busy && !error && (
                    <span>
                      {filter === '내 글'
                        ? '직접 쓴 글은 여기에서 확인할 수 있어요.'
                        : '첫 번째 글을 남겨 주세요.'}
                    </span>
                  )}
                </div>
              </>
            )}
          </section>
          {pages > 1 && (
            <div className="turn">
              <button aria-label="이전 페이지" disabled={!index} onClick={() => turn(index - 1)}>
                <ChevronLeft />
              </button>
              {index + 1} / {pages}
              <button
                aria-label="다음 페이지"
                disabled={index + 1 === pages}
                onClick={() => turn(index + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
          <footer>
            <button className="boardCTA" onClick={() => write('자유게시판')}>
              <PenLine size={17} />
              자유글 쓰기
            </button>
            <button className="boardCTA reviewCTA" onClick={() => write('후기')}>
              <NotebookPen size={17} />
              후기 남기기
            </button>
          </footer>
        </>
      )}
      {screen === 'write' && (
        <form
          className="boardForm"
          onSubmit={(e) => {
            e.preventDefault()
            const fields = new FormData(e.currentTarget)
            void update({
              action: 'write',
              category: topic,
              title: String(fields.get('title')),
              body: String(fields.get('body')),
            })
          }}
        >
          <nav>
            {topics.slice(1, 3).map((t) => (
              <button key={t} type="button" aria-pressed={topic === t} onClick={() => choose(t)}>
                {t}
              </button>
            ))}
          </nav>
          <input
            name="title"
            aria-label="제목"
            placeholder="제목을 입력해 주세요"
            required
            maxLength={40}
          />
          <textarea
            name="body"
            aria-label="내용"
            placeholder={
              review ? name + ' 싸우나에 다녀온 후 느낀 점을 들려주세요.' : prompts[room]
            }
            maxLength={3000}
            required
          />
          <button className="boardCTA" disabled={busy}>
            <PenLine size={17} />
            {review ? '후기' : '자유글'} 등록
          </button>
        </form>
      )}
      {current && (
        <>
          <article key={current.id}>
            <h3>{current.title}</h3>
            {meta(current)}
            <p>{current.body}</p>
            <div className="vote">
              {(['up', 'down'] as const).map((v, i) => (
                <button
                  key={v}
                  disabled={busy}
                  aria-pressed={current.vote === v}
                  onClick={() => update({ action: v, id: screen })}
                >
                  {i ? <ThumbsDown size={16} /> : <ThumbsUp size={16} />}
                  {i ? '비추천' : '추천'} {current[v]}
                </button>
              ))}
              {moderate(current)}
            </div>
            <h4>댓글 {current.comments.length}</h4>
            {current.comments.map((c) => (
              <div className="reply" key={c.id}>
                <b>
                  {c.author}
                  {c.author === current.author ? ' · 글쓴이' : ''}
                </b>
                {moderate(c)}
                <p>{c.body}</p>
              </div>
            ))}
          </article>
          <form
            className="respond"
            onSubmit={async (e) => {
              e.preventDefault()
              const f = e.currentTarget
              if (
                await update({
                  id: screen,
                  action: 'comment',
                  body: String(new FormData(f).get('body')),
                })
              ) {
                f.reset()
                const article = f.previousElementSibling
                if (article) article.scrollTop = article.scrollHeight
              }
            }}
          >
            <input
              name="body"
              aria-label="댓글"
              placeholder="따뜻한 댓글을 남겨 주세요"
              maxLength={160}
              required
            />
            <button className="boardCTA" disabled={busy}>
              등록
            </button>
          </form>
        </>
      )}
      <small>{name} 싸우나에서 24시간 공개돼요. 실명과 연락처는 빼 주세요.</small>
    </>
  )
}

export function mountBoard(
  container: HTMLElement,
  panel: HTMLDialogElement,
  room: Room | { exchange: true },
) {
  const root = createRoot(container)
  panel.addEventListener('close', () => root.unmount(), { once: true })
  root.render('exchange' in room ? <Exchange /> : <Board {...room} />)
}

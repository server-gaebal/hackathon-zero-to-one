import { isComingSoon } from './plazas'
import { placements } from './promotions'
import { xMatchingEnabled } from '../config/x-matching'
import { ExternalLink } from 'lucide-react'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ThumbsUp,
  ThumbsDown,
  Heart,
  MessageCircle,
  PenLine,
  RefreshCw,
  Mail,
} from 'lucide-react'
import { seeds } from './storySeeds'
import './stories.css'

const gardenClosed = isComingSoon('garden')

type Reply = { id: string; author: string; mine: boolean; body: string }
type Story = Reply & {
  title: string
  category: string
  comments: Reply[]
  up: number
  down: number
  vote: 'up' | 'down' | null
  sample: boolean
  created: number
}
const sponsors = [...(placements.common.left ?? []), ...(placements.common.right ?? [])]

function StoryAd({ slot }: { slot: number }) {
  const ad = sponsors[slot % sponsors.length]
  if (!ad) return null
  return (
    <a className="story-ad" href={ad.url} target="_blank" rel="noopener noreferrer sponsored">
      <img src={ad.thumbnail} alt="" loading="lazy" width={48} height={48} />
      <span>
        <strong style={{ color: ad.color }}>{ad.name}</strong>
        <small>광고</small>
        <span>{ad.description}</span>
      </span>
      <ExternalLink size={17} aria-label="새 탭에서 열기" />
    </a>
  )
}

const pageSize = 4
const topics = ['그리움', '미안해', '고마워', '재회 후기']
const examples: Story[] = seeds.map((s, i) => ({
  ...s,
  id: 'sample-' + i,
  mine: false,
  sample: true,
  created: 0,
  up: 0,
  down: 0,
  vote: null,
  comments: s.comments.map((c, j) => ({ ...c, mine: false, id: 'sample-' + i + '-' + j })),
}))
let key: string
function storyKey() {
  if (key) return key
  const name = 'post.storyKey'
  try {
    key = localStorage.getItem(name) || crypto.randomUUID()
    localStorage.setItem(name, key)
  } catch {
    key ||= crypto.randomUUID()
  }
  return key
}
const stamp = (story: Story) =>
  story.sample
    ? '예시 사연'
    : new Date(story.created).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })

export function Stories({ find, garden }: { find: () => void; garden?: () => void }) {
  const [stories, setStories] = useState(examples)
  const [popular, sortPopular] = useState(false)
  const [firstAd] = useState(() => Math.floor(Math.random() * sponsors.length))
  const [filter, choose] = useState('전체')
  const [page, show] = useState('list')
  const [listPage, setListPage] = useState(1)
  const [topic, setTopic] = useState(topics[0])
  const [body, write] = useState('')
  const [title, setTitle] = useState('')
  const [reply, answer] = useState('')
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const [live, online] = useState(false)
  const pane = useRef<HTMLDivElement>(null)
  const request = useRef<AbortController | null>(null)
  const current = stories.find((s) => s.id === page)
  const list = stories.filter(
    (s) => filter === '전체' || s.category === filter || (filter === '내 글' && s.mine),
  )
  if (popular) list.sort((a, b) => b.up - b.down - (a.up - a.down))
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize))
  const firstNumber = Math.max(1, Math.min(listPage - 1, pageCount - 2))
  const listScroll = useRef(0)
  function turn(number: number) {
    listScroll.current = 0
    setListPage(number)
  }
  useLayoutEffect(() => {
    if (listPage > pageCount) turn(pageCount)
    const dialog = pane.current?.closest('dialog')
    if (dialog) dialog.scrollTop = page === 'list' ? listScroll.current : 0
  }, [page, listPage, pageCount, filter, popular])
  function go(next: string) {
    if (page === 'list') listScroll.current = pane.current?.closest('dialog')?.scrollTop ?? 0
    show(next)
    answer('')
    warn('')
  }
  async function update(payload?: Record<string, string>) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    wait(true)
    warn('')
    try {
      const res = await fetch('/api/stories', {
        method: payload ? 'POST' : 'GET',
        signal: controller.signal,
        headers: { 'x-story-key': storyKey(), 'Content-Type': 'application/json' },
        body: payload ? JSON.stringify(payload) : undefined,
      })
      const data = await res.json()
      if (controller.signal.aborted) return
      if (!res.ok) {
        warn(data.error || '잠시 후 다시 시도해 줘.')
        return
      }
      if (!Array.isArray(data.stories)) throw Error()
      setStories(data.stories)
      online(true)
      if (payload?.action === 'write') {
        turn(1)
        choose('전체')
        sortPopular(false)
        write('')
        setTitle('')
        go(data.stories[0].id)
      } else if (payload?.action === 'comment') answer('')
      else if (payload && !payload.commentId && ['report', 'remove'].includes(payload.action)) go('list')
    } catch {
      if (!controller.signal.aborted) {
        online(false)
        warn('게시판에 연결하지 못했어. 새로고침을 눌러 줘.')
      }
    } finally {
      if (!controller.signal.aborted) wait(false)
    }
  }
  useEffect(() => {
    if (location.protocol !== 'file:') void update()
    return () => request.current?.abort()
  }, [])
  function moderation(item: Reply, comment = false) {
    if (!live) return null
    return (
      <button
        className="story-mod"
        disabled={busy}
        onClick={() => {
          if (
            item.mine &&
            !window.confirm(comment ? '댓글을 삭제할까?' : '사연과 달린 댓글을 모두 삭제할까?')
          )
            return
          void update({
            action: item.mine ? 'remove' : 'report',
            id: page,
            ...(comment ? { commentId: item.id } : {}),
          })
        }}
      >
        {item.mine ? '삭제' : '숨기기'}
      </button>
    )
  }
  const findButton = (
    <button className="story-find" onClick={find}>
      <Mail size={19} />
      {xMatchingEnabled ? '나도 X 찾기' : 'X 매칭 · 추후 예정'}
    </button>
  )
  return (
    <div className="stories" ref={pane}>
      <header>
        {page === 'list' ? (
          <span className="story-seal">
            <Heart size={18} fill="currentColor" />
          </span>
        ) : (
          <button aria-label="사연 목록" disabled={busy} onClick={() => go('list')}>
            <ArrowLeft />
          </button>
        )}
        <h2 id="panel-title">{page === 'write' ? '사연 남기기' : 'X를 찾습니다'}</h2>
        {location.protocol !== 'file:' && page !== 'write' && (
          <button aria-label="새로고침" disabled={busy} onClick={() => update()}>
            <RefreshCw size={18} />
          </button>
        )}
      </header>
      {page === 'list' ? (
        <>
          <div className="story-intro">
            <span>다시 만난다면, 어떤 말을 건넬래?</span>
            {findButton}
          </div>
          <div className="story-tools">
            <div className="story-filters">
              {['전체', ...topics, '내 글'].map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => {
                    choose(f)
                    turn(1)
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="story-order">
              <button
                aria-pressed={!popular}
                onClick={() => {
                  sortPopular(false)
                  turn(1)
                }}
              >
                최신순
              </button>
              <button
                aria-pressed={popular}
                onClick={() => {
                  sortPopular(true)
                  turn(1)
                }}
              >
                추천순
              </button>
            </div>
          </div>
          <div className="story-stack">
            {list.slice((listPage - 1) * pageSize, listPage * pageSize).map((story, index) => (
              <Fragment key={story.id}><button className="story-row" onClick={() => go(story.id)}>
                <strong>{story.title}</strong>
                <span className="story-excerpt">{story.body.split(/[\r\n]/, 1)[0]}</span>
                <span className="story-info">
                  <b>{story.category}</b>
                  <span className="story-author">{story.mine ? '내 글' : story.author}</span>
                  <span>{stamp(story)}</span>
                  <span className="story-count">
                    <ThumbsUp
                      size={14}
                      aria-label="따봉"
                      fill={story.vote === 'up' ? 'currentColor' : 'none'}
                    />
                    {story.up}
                    <ThumbsDown
                      size={14}
                      aria-label="비추"
                      fill={story.vote === 'down' ? 'currentColor' : 'none'}
                    />
                    {story.down}
                    <MessageCircle size={14} aria-label="댓글" />
                    {story.comments.length}
                  </span>
                </span>
              </button>
              {filter !== '내 글' && index === 1 && <StoryAd slot={firstAd + listPage - 1} />}
              </Fragment>
            ))}
          </div>
          {pageCount > 1 && (
            <div role="navigation" aria-label="사연 페이지" className="story-pages">
              <button
                aria-label="이전 페이지"
                disabled={listPage === 1}
                onClick={() => turn(listPage - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              {Array.from({ length: Math.min(3, pageCount) }, (_, i) => firstNumber + i).map(
                (number) => (
                  <button
                    key={number}
                    aria-label={number + '페이지'}
                    aria-current={listPage === number ? 'page' : undefined}
                    onClick={() => turn(number)}
                  >
                    {number}
                  </button>
                ),
              )}
              <button
                aria-label="다음 페이지"
                disabled={listPage === pageCount}
                onClick={() => turn(listPage + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
          {!list.length && <p>아직 사연이 없어. 첫 이야기를 남겨 볼래?</p>}
          {live && (
            <button className="story-post" disabled={busy} onClick={() => go('write')}>
              <PenLine size={18} />
              사연 남기기
            </button>
          )}
        </>
      ) : page === 'write' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) void update({ action: 'write', category: topic, title, body })
          }}
        >
          <p>어떤 사람이 기억에 남아 있어? 찾고 싶은 이유와 그때 하지 못한 말을 들려줘.</p>
          <div className="story-filters">
            {topics.map((t) => (
              <button type="button" key={t} aria-pressed={topic === t} onClick={() => setTopic(t)}>
                {t}
              </button>
            ))}
          </div>
          <label>
            제목
            <input maxLength={40} required value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            사연
            <textarea
              maxLength={3000}
              required
              rows={7}
              value={body}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <small>{body.length} / 3,000 · 가상 사연만 써 줘. 실명, 학교명, 연락처는 빼 줘.</small>
          <button className="story-post" disabled={busy || !title.trim() || !body.trim()}>
            익명으로 공개하기
          </button>
        </form>
      ) : current ? (
        <>
          <div className="story-full">
            <div className="story-meta">
              {current.category} · {current.author} · {stamp(current)}
              {moderation(current)}
            </div>
            <h3>{current.title}</h3>
            <p>{current.body}</p>
            <div className="story-votes">
              {(['up', 'down'] as const).map((action) => {
                const Icon = action === 'up' ? ThumbsUp : ThumbsDown
                return (
                  <button
                    key={action}
                    aria-pressed={current.vote === action}
                    disabled={busy || !live}
                    onClick={() => update({ action, id: page })}
                  >
                    <Icon size={19} fill={current.vote === action ? 'currentColor' : 'none'} />
                    {action === 'up' ? '따봉' : '비추'} {current[action]}
                  </button>
                )
              })}
            </div>
          </div>
          {garden && <button className="story-garden" disabled={gardenClosed} onClick={garden}>
            {gardenClosed ? <span>재회의 정원 · 준비 중</span> : <><span>재회의 정원으로</span> 마음등 띄우기 →</>}
          </button>}
          <h4>댓글 {current.comments.length}</h4>
          {current.comments.map((c) => (
            <div className="story-reply" key={c.id}>
              <div className="story-meta">
                {c.mine ? '나' : c.author}
                {c.id.startsWith('sample-') ? ' · 예시 댓글' : ''}
                {moderation(c, true)}
              </div>
              {c.body}
            </div>
          ))}
          {live && (
            <form
              className="story-answer"
              onSubmit={(e) => {
                e.preventDefault()
                if (!busy) void update({ action: 'comment', id: page, body: reply })
              }}
            >
              <textarea
                aria-label="댓글"
                placeholder="따뜻한 한마디를 남겨 줘."
                rows={2}
                maxLength={160}
                value={reply}
                onChange={(e) => answer(e.target.value)}
              />
              <button disabled={busy || !reply.trim()}>등록</button>
            </form>
          )}
          <div className="story-bottom">
            <button disabled={busy} onClick={() => go('list')}><ArrowLeft size={17}/> 목록으로</button>
            {findButton}
          </div>
        </>
      ) : (
        <p>이 사연은 더 이상 볼 수 없어.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        사연과 댓글은 공개돼. 개인정보 없이 가상 이야기만 남겨 줘. 방문자 글은 최대 24시간 동안 같은
        서버에만 보여. X 찾기 답변과는 연결되지 않아.
      </footer>
    </div>
  )
}

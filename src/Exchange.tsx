import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, RefreshCw } from 'lucide-react'

type Line = { id: string; body: string; mine: boolean }
type Pair = Line & { comments: Line[] }
const tabs = ['고민 남기기', '답해 주기', '내 보관함'] as const
type Tab = (typeof tabs)[number]

export function Exchange({ back }: { back?: () => void }) {
  const [tab, select] = useState<Tab>(tabs[0])
  const [rows, setRows] = useState<Pair[]>([])
  const [busy, wait] = useState(true)
  const [message, notify] = useState('')
  const [error, warn] = useState('')
  const [index, turn] = useState(0)
  const request = useRef<AbortController | null>(null)
  const queue = rows.filter((row) => !row.mine && !row.comments.length)
  const waiting = queue[index % Math.max(1, queue.length)]
  const history = rows.filter((row) => row.mine || row.comments[0]?.mine)
  const asking = tab === tabs[0]
  function change(t: Tab) {
    select(t)
    warn('')
    notify('')
  }
  async function load(payload?: Record<string, string>) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    wait(true)
    warn('')
    notify('')
    try {
      const key = localStorage.getItem('xauna.boardKey') || crypto.randomUUID()
      localStorage.setItem('xauna.boardKey', key)
      const result = await fetch('/api/stories', {
        method: payload ? 'POST' : 'GET',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-story-key': key,
          'x-sauna-room': 'exchange',
        },
        body: payload && JSON.stringify(payload),
      })
      const data = await result.json()
      if (controller.signal.aborted) return
      if (!result.ok) {
        warn(data.error || '다시 시도해 주세요.')
        return
      }
      setRows(data.stories)
      turn(
        Math.floor(
          Math.random() *
            Math.max(1, data.stories.filter((p: Pair) => !p.mine && !p.comments.length).length),
        ),
      )
      switch (payload?.action) {
        case 'write':
          select(tabs[2])
          notify('고민을 보냈어요. 다른 분에게도 한 줄을 건네 볼까요?')
          break
        case 'comment':
          select(tabs[2])
          notify('한 줄 답변을 전했어요.')
          break
        case 'report':
          notify('신고한 글을 숨겼어요.')
          break
        case 'remove':
          notify('삭제했어요.')
          break
      }
    } catch {
      if (!controller.signal.aborted) warn('연결이 끊겼어요. 새로고침을 눌러 주세요.')
    } finally {
      if (!controller.signal.aborted) wait(false)
    }
  }
  useEffect(() => {
    void load()
    return () => request.current?.abort()
  }, [])
  function moderate(row: Pair, answer?: Line) {
    const own = (answer ?? row).mine
    return (
      <button
        type="button"
        className="lineLink"
        disabled={busy}
        onClick={() => {
          if (
            own &&
            !confirm(
              answer
                ? '답변을 삭제하면 다시 다른 분이 답할 수 있어요. 삭제할까요?'
                : '고민과 답변을 삭제할까요?',
            )
          )
            return
          void load({
            action: own ? 'remove' : 'report',
            id: row.id,
            ...(answer ? { commentId: answer.id } : {}),
          })
        }}
      >
        {own ? '삭제' : '신고·숨기기'}
      </button>
    )
  }
  return (
    <section className="exchange">
      <div className="lineTitle">
        {back && (
          <button aria-label="게시판으로" onClick={back}>
            <ArrowLeft size={18} />
          </button>
        )}
        한 줄 고민
        <button aria-label="새로고침" disabled={busy} onClick={() => load()}>
          <RefreshCw size={16} />
        </button>
      </div>
      <p>어느 방에서든, 다른 손님 한 명과 익명으로 한 줄씩 주고받아요.</p>
      <div className="lineTabs">
        {tabs.map((t) => (
          <button key={t} disabled={busy} aria-pressed={t === tab} onClick={() => change(t)}>
            {t}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <div role="status">{message || (busy ? '불러오는 중…' : '')}</div>
      {tab === tabs[2] ? (
        <>
          {!history.length && !busy && <p>아직 주고받은 한 줄이 없어요.</p>}
          {history.map((row) => (
            <div className="pair" key={row.id}>
              <div>
                {row.mine ? '내 고민' : '익명 고민'}
                {moderate(row)}
              </div>
              <p>{row.body}</p>
              {row.comments.map((answer) => (
                <div className="answer" key={answer.id}>
                  <div>
                    {answer.mine ? '내 답변' : '익명 답변'}
                    {moderate(row, answer)}
                  </div>
                  <p>{answer.body}</p>
                </div>
              ))}
              {!row.comments.length && <span>답변을 기다리고 있어요</span>}
            </div>
          ))}
        </>
      ) : asking || waiting ? (
        <form
          key={asking ? 'question' : waiting.id}
          onSubmit={(e) => {
            e.preventDefault()
            const body = String(new FormData(e.currentTarget).get('body')).trim()
            if (!body || busy) return
            void load(
              asking
                ? { action: 'write', category: '한 줄 고민', body }
                : { action: 'comment', id: waiting.id, body },
            )
          }}
        >
          {!asking && (
            <div className="pair">
              <div>익명 고민{moderate(waiting)}</div>
              <p>{waiting.body}</p>
            </div>
          )}
          <label>
            {asking ? '나의 한 줄 고민' : '익명 한 줄 답변'}
            <input
              name="body"
              required
              maxLength={80}
              autoComplete="off"
              placeholder={asking ? '먼저 연락해도 괜찮을까요?' : '어떤 말을 건네고 싶나요?'}
            />
          </label>
          <div className="lineFoot">80자 이내 · 실명이나 연락처는 빼 주세요.</div>
          <button className="sendLine" disabled={busy}>
            {asking ? '익명으로 고민 보내기' : '익명으로 답변 보내기'}
          </button>
          {!asking && queue.length > 1 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                turn(index + 1)
                notify('')
                warn('')
              }}
            >
              다른 고민 보기
            </button>
          )}
        </form>
      ) : (
        !busy && <p>지금은 답변을 기다리는 고민이 없어요. 잠시 후 새로고침해 주세요.</p>
      )}
      <div className="lineFoot">
        답이 오기 전에는 모든 방 손님에게 고민이 보여요. 답변 후에는 두 사람만 작성 시점부터 24시간
        동안 이 브라우저에서 확인할 수 있어요. 손목키를 반납해도 남아요.
      </div>
    </section>
  )
}

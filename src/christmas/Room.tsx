import type { Actor } from './demo'
import type { Viewed } from './Notifications'
import { t } from './locale'
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Send,
  X,
  RefreshCw,
  ArrowLeftRight,
  House,
  Mail,
  LogOut,
} from 'lucide-react'
import { useRoomSync } from './useRoomSync'
import { Guide } from './Guide'
import './room.css'

const phrases = {
  hello: t('안녕, 오랜만이야.', 'Hi, it’s been a while.', '久しぶり。'),
  thanks: t('기억해 줘서 고마워.', 'Thanks for remembering me.', '覚えていてくれてありがとう。'),
  winter: t('따뜻한 겨울 보내.', 'Stay warm this winter.', '暖かくして過ごしてね。'),
}

// Keep previously stored phrase codes readable, including when someone types "hello".
export function validMessage(code: string) {
  return (
    Object.hasOwn(phrases, code) ||
    (code.startsWith('text:') && !!code.slice(5).trim() && Array.from(code.slice(5)).length <= 300)
  )
}

export function messageText(code: string) {
  return code.startsWith('text:') ? code.slice(5) : phrases[code as keyof typeof phrases]
}

export type Action = 'accept' | 'send' | 'reject'
export type RoomState =
  | { state: 'unavailable' }
  | { state: 'candidate' | 'waiting'; room: string }
  | { state: 'connected'; room: string; messages: { mine: boolean; code: string }[] }

export function roomState(data: unknown, expected?: string): RoomState {
  const result = data as RoomState | null
  if (result?.state === 'unavailable') return result
  if (
    typeof result?.room !== 'string' ||
    !result.room ||
    (expected && result.room !== expected) ||
    !['candidate', 'waiting', 'connected'].includes(result.state) ||
    (result.state === 'connected' &&
      (!Array.isArray(result.messages) ||
        result.messages.length > 100 ||
        result.messages.some(
          (msg) =>
            typeof msg?.mine !== 'boolean' || typeof msg.code !== 'string' || !validMessage(msg.code),
        )))
  )
    throw new Error('Invalid room')
  return result
}

type Props = {
  onViewed?: (viewed?: Viewed) => void
  initial: RoomState
  paired: boolean
  actor?: Actor
  preview?: boolean
  onHome: () => void
  onInbox?: () => void
  onSwitch?: () => void
  request: (action?: Action, preset?: string, expected?: string, sender?: Actor) => Promise<RoomState>
}

function MatchScene({ waiting = false }: { waiting?: boolean }) {
  return (
    <div className="match-scene" aria-hidden="true">
      <img src={waiting ? '/village/sol-front.webp' : '/village/sol-wave.webp'} alt="" />
      <img className="match-token" src={waiting ? '/village/match-letter.webp' : '/village/match-heart.webp'} alt="" />
      <img src={waiting ? '/village/mail.webp' : '/village/jun-wave.webp'} alt="" />
    </div>
  )
}

type Connected = Extract<RoomState, { state: 'connected' }>

function ChatPane({ side, reverse, messages, disabled, onSend, onRead }: {
  side?: Actor
  reverse: boolean
  messages: Connected['messages']
  disabled: boolean
  onSend: (code: string) => Promise<boolean>
  onRead?: (atEnd: boolean) => void
}) {
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const composing = useRef(false)
  const label = side ? side + ' ' : ''
  const text = draft.trim()
  const tooLong = Array.from(text).length > 300
  const enabled = !disabled && !!text && !tooLong

  useEffect(() => {
    if (log.current && follow.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages.length])

  async function send() {
    if (composing.current || !enabled) return
    input.current?.focus({ preventScroll: true })
    if (await onSend('text:' + text)) {
      setDraft(current => current === draft ? '' : current)
      follow.current = true
      if (log.current) log.current.scrollTop = log.current.scrollHeight
    }
  }

  return (
    <aside className="room-pane" aria-label={label + t('대화창', 'Chat', 'チャット')}>
      {side && <h2><span>{side}</span>{t('참여자 ' + side, 'Participant ' + side, '参加者 ' + side)}</h2>}
      <div ref={log} role="log" className="room-log"
        aria-label={label + t('대화 내용', 'Chat history', 'チャット履歴')}
        onScroll={e => {
          const el = e.currentTarget
          const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 36
          if (atEnd !== follow.current) onRead?.(atEnd)
          follow.current = atEnd
        }}>
        {!messages.length && <p className="muted">{t('첫인사를 건네 보세요.', 'Say hello.', '挨拶してみましょう。')}</p>}
        {messages.map(({ mine, code }, index) => (
          <p key={index} className={mine !== reverse ? 'mine' : 'theirs'}>
            <strong>{mine !== reverse ? t('나', 'You', '自分') : t('상대', 'Them', '相手')}</strong>
            {messageText(code)}
          </p>
        ))}
      </div>
      {messages.length < 100 && (
        <form className="room-compose" onSubmit={event => {
          event.preventDefault()
          void send()
        }}>
          <input ref={input} aria-label={label + t('메시지', 'Message', 'メッセージ')}
            placeholder={t('메시지 입력', 'Type a message', 'メッセージを入力')}
            autoComplete="off" enterKeyHint="send" value={draft}
            onCompositionStart={() => { composing.current = true }}
            onCompositionEnd={() => { composing.current = false }}
            onKeyDown={event => {
              if (event.key === 'Enter' && (event.repeat || event.nativeEvent.isComposing || event.keyCode === 229))
                event.preventDefault()
            }}
            onChange={event => setDraft(event.target.value)} />
          <button type="submit" className="primary" disabled={!enabled}>
            <Send size={17} />{t('전송', 'Send', '送信')}
          </button>
          {tooLong && <span role="alert" className="error">
            {t('300자 이내로 입력해 주세요.', 'Use 300 characters or fewer.', '300文字以内で入力してください。')}
          </span>}
        </form>
      )}
    </aside>
  )
}

export function Room({ onViewed, initial, paired, actor = 'A', preview, onHome, onInbox, onSwitch, request }: Props) {
  const [result, setResult] = useState(initial)
  const [syncError, syncFailed] = useState(false)
  const expected = 'room' in initial ? initial.room : undefined
  const version = useRef(0)
  const inFlight = useRef(false)
  const follow = useRef(true)
  const [status, setStatus] = useState<'ready' | 'loading' | 'error'>('ready')
  const [confirm, setConfirm] = useState(false)
  const count = result?.state === 'connected' ? result.messages.length : 0
  const busy = status === 'loading'

  useEffect(() => {
    if (!onViewed) return
    if (!expected || result.state === 'unavailable') {
      onViewed()
      return
    }
    function mark() {
      if (!expected || document.hidden || confirm || !follow.current) return
      onViewed?.({ expected, seen: result.state === 'connected' ? 1 + count : 0 })
    }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [onViewed, expected, result.state, count, confirm])

  // Ignore stale background reads when a decision or send has overtaken them.
  useRoomSync(
    !busy && !confirm && result.state !== 'unavailable',
    result.state === 'connected' ? 2500 : 4000,
    async active => {
      if (inFlight.current) return
      const read = version.current
      try {
        const next = roomState(await request(undefined, undefined, expected), expected)
        if (!active() || read !== version.current) return
        setResult(next)
        syncFailed(false)
        setStatus('ready')
      } catch {
        if (active() && read === version.current) syncFailed(true)
      }
    },
  )

  async function update(action?: Action, value?: string, sender?: Actor) {
    if (inFlight.current || (action && !expected)) return false
    inFlight.current = true
    version.current++
    setStatus('loading')
    try {
      const response = sender && sender !== actor
        ? await request(action, value, expected, sender)
        : await request(action, value, expected)
      const next = roomState(response, expected)
      setResult(next)
      syncFailed(false)
      setStatus('ready')
      return next.state === 'connected'
    } catch {
      // A timed-out write may have reached the server. Only retry a read.
      setStatus('error')
      return false
    } finally {
      inFlight.current = false
      setConfirm(false)
    }
  }

  function ask() {
    version.current++
    setConfirm(true)
  }

  const stop =
    result?.state === 'candidate'
      ? t('대화 거절', 'Decline chat', '断る')
      : result?.state === 'waiting'
        ? t('동의 철회', 'Withdraw consent', '同意を取り消す')
        : t('대화 종료', 'End chat', 'チャットを終了')

  return (
    <section className="panel memory-room" data-state={result.state} data-dual={!paired && result.state === 'connected'} aria-busy={busy}>
      {result.state === 'unavailable' ? (
        <>
          <Guide motion={busy ? 'THINK' : 'OPEN'} />
          <h1>{t('연결이 종료됐어요.', 'The connection has ended.', '接続が終了しました。')}</h1>
          <p role="status">{t('이 연결에서는 더 이상 메시지를 주고받을 수 없어요.',
            'Messages are no longer available in this connection.', 'この接続ではメッセージを送受信できません。')}</p>
        </>
      ) : (
        <fieldset disabled={busy && result.state !== 'connected'}>
          {(syncError || status === 'error') && (
            <div className="room-retry" role="alert">
              {status === 'error'
                ? t(
                    '요청 결과를 확인하지 못했어요. 다시 보내기 전에 상태를 확인해 주세요.',
                    'Check the status before sending again.',
                    '再送信する前に状態を確認してください。',
                  )
                : t('연결이 불안정해요. 다시 확인하고 있어요.', 'Reconnecting…', '再接続しています。')}
              <button onClick={() => update()}>
                {t('다시 확인하기', 'Check again', 'もう一度確認')}
              </button>
            </div>
          )}
          {result.state === 'candidate' && (
            <>
              <MatchScene />
              <h1>
                {t(
                  '비슷한 기억을 담은 편지가 왔어요!',
                  'Someone shared a similar memory.',
                  'あなたと似た思い出を残した人がいます。',
                )}
              </h1>
              <p className="muted">
                {t(
                  '기다리던 사람이 아닐 수도 있어요.\n둘 다 수락하면 익명 대화가 열려요.',
                  'It might be someone else. You can chat anonymously if you both agree.',
                  '別の人かもしれません。お互いに同意した場合のみ、匿名でチャットできます。',
                )}
              </p>
              {!confirm && (
                <div className="room-choice">
                  <button disabled={busy} onClick={ask}>
                    <X size={18} />
                    {stop}
                  </button>
                  <button
                    className="primary"
                    disabled={status === 'error'}
                    onClick={() => update('accept')}
                  >
                    <Check size={18} />
                    {t('대화 수락', 'Accept chat', '承諾する')}
                  </button>
                </div>
              )}
            </>
          )}
          {result.state === 'waiting' && (
            <>
              <MatchScene waiting />
              <h1>
                {t(
                  '상대의 답장을 기다리고 있어요.',
                  'Waiting for the other person to decide.',
                  '相手の返事を待っています。',
                )}
              </h1>
              <p className="muted">
                {t(
                  '상대도 수락하면 여기서 바로 대화할 수 있어요.',
                  'Chat opens here when the other person accepts.',
                  '相手も承諾すると自動的にチャットが開きます。',
                )}
              </p>
              {!confirm && (
                <button className="primary" onClick={() => update()}>
                  <RefreshCw size={18} />
                  {t('상태 확인하기', 'Check status', '状況を確認')}
                </button>
              )}
            </>
          )}
          {result.state === 'connected' && (
            <>
              <div className="room-heading">
                <span className="room-logo">
                  <img src="/x-mas.png" alt="x-mas" />
                </span>
                <h1>{t('익명 대화', 'Anonymous chat', '匿名チャット')}</h1>
              </div>
              {!preview && <small className="room-privacy">{t(
                '메시지는 서버에 저장돼요. 개인정보는 적지 마세요.',
                'Messages are stored on the server. Keep personal details private.',
                'メッセージはサーバーに保存されます。個人情報は書かないでください。'
              )}</small>}
              <div className="room-panes">
                {(paired ? [actor] : ['A', 'B'] as const).map(side => (
                  <ChatPane key={side} side={paired ? undefined : side}
                    reverse={actor !== side} messages={result.messages}
                    disabled={status !== 'ready' || confirm}
                    onSend={code => update('send', code, side)}
                    onRead={side !== actor ? undefined : atEnd => {
                      follow.current = atEnd
                      if (atEnd && expected && !document.hidden && !confirm)
                        onViewed?.({ expected, seen: 1 + count })
                    }} />
                ))}
              </div>
              {count >= 100 && <p>{t('대화는 100개까지 보낼 수 있어요.',
                'This chat has reached its 100-message limit.', 'メッセージが上限の100件に達しました。')}</p>}
            </>
          )}
          {confirm ? (
            <div
              className="room-confirm"
              role="group"
              aria-label={t('선택 확인', 'Confirm your choice', '選択を確認')}
            >
              <p>
                {result.state === 'connected'
                  ? t(
                      '대화가 종료되고 메시지가 모두 삭제돼요.',
                      'The chat will close and all messages will be deleted.',
                      'チャットを終了し、すべてのメッセージを削除します。',
                    )
                  : t(
                      '선택하면 이 연결은 다시 열 수 없어요.',
                      'You won’t be able to reopen this connection.',
                      '一度終了すると、もう一度つながることはできません。',
                    )}
              </p>
              <div className="actions">
                <button onClick={() => setConfirm(false)}>
                  {t('취소', 'Cancel', 'キャンセル')}
                </button>
                <button
                  className="primary"
                  onClick={() => update('reject')}
                >
                  {t('확인', 'Confirm', '確認')}
                </button>
              </div>
            </div>
          ) : (
            result.state !== 'candidate' && (
              <div className="actions room-tools">
                <button disabled={busy} onClick={ask}>
                  <LogOut size={16} />
                  {stop}
                </button>
              </div>
            )
          )}
        </fieldset>
      )}
      <div className="room-links">
        {!paired && onSwitch && result.state !== 'connected' && (
          <button disabled={busy} onClick={onSwitch}>
            <ArrowLeftRight size={16} />
            {t('상대 입장에서 보기', 'View the other side', '相手の立場で見る')}
          </button>
        )}
        {onInbox && (
          <button onClick={onInbox} disabled={busy}>
            <Mail size={16} />
            {t('내 편지로', 'My letter', '自分の手紙へ')}
          </button>
        )}
        <button onClick={onHome} disabled={busy}>
          <House size={16} />
          {t('홈으로 돌아가기', 'Back to home', 'ホームに戻る')}
        </button>
      </div>
    </section>
  )
}

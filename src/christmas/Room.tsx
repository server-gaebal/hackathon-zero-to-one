import { t } from './locale'
import { useEffect, useRef, useState } from 'react'
import { Guide } from './Guide'
import './room.css'

const phrases = {
  hello: t('안녕, 오랜만이야.', 'Hi, it’s been a while.', '久しぶり。'),
  thanks: t('기억해 줘서 고마워.', 'Thanks for remembering me.', '覚えていてくれてありがとう。'),
  winter: t('따뜻한 겨울 보내.', 'Stay warm this winter.', '暖かくして過ごしてね。'),
}

type ClosingAction = 'reject' | 'block' | 'report'
export type Action = 'accept' | 'send' | ClosingAction
export type RoomState =
  | { state: 'unavailable'; reported?: boolean }
  | { state: 'candidate' | 'waiting'; room: string }
  | { state: 'connected'; room: string; messages: { mine: boolean; code: keyof typeof phrases }[] }

export function roomState(data: unknown, expected?: string): RoomState {
  const result = data as RoomState | null
  if (result?.state === 'unavailable') return result
  if (!result?.room || (expected && result.room !== expected)
    || !['candidate', 'waiting', 'connected'].includes(result.state)
    || (result.state === 'connected' && !Array.isArray(result.messages))) throw new Error('Invalid room')
  return result
}

type Props = {
  initial: RoomState
  paired: boolean
  onHome: () => void
  onSwitch?: () => void
  request: (action?: Action, preset?: string, expected?: string) => Promise<RoomState>
}

export function Room({ initial, paired, onHome, onSwitch, request }: Props) {
  const [result, setResult] = useState<RoomState | undefined>(initial)
  const [status, setStatus] = useState<'ready' | 'loading' | 'error'>('ready')
  const [confirm, setConfirm] = useState<ClosingAction>()
  const [reason, setReason] = useState('wrong_match')
  const [preset, setPreset] = useState('hello')
  const log = useRef<HTMLDivElement>(null)
  const count = result?.state === 'connected' ? result.messages.length : 0
  const busy = status === 'loading'

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [count])

  async function update(action?: Action, value?: string) {
    setStatus('loading')
    try {
      const expected = result && 'room' in result ? result.room : undefined
      setResult(await request(action, value, expected))
      setStatus('ready')
    } catch {
      setResult(undefined)
      setStatus('error')
    } finally {
      setConfirm(undefined)
    }
  }

  const stop = result?.state === 'candidate' ? t('여기까지만 할래요', 'I’ll stop here', 'ここで終わりにする')
    : result?.state === 'waiting' ? t('동의 철회', 'Withdraw consent', '同意を取り消す') : t('대화 종료', 'End chat', 'チャットを終了')

  return (
    <section className="panel memory-room" aria-busy={busy}>
      {!result || result.state === 'unavailable' ? (
        <>
          <Guide motion={busy ? 'THINK' : 'OPEN'} />
          <h1>{t('기억 편지', 'Memory letter', '思い出の手紙')}</h1>
          {status === 'error' && <p role="alert" className="error">{t('현재 상태를 확인하지 못했어요. 다시 시도해 주세요.', 'We couldn’t check the status. Please try again.', '状態を確認できませんでした。もう一度お試しください。')}</p>}
          {result && <p role="status">{!result.reported ? t('지금은 연결할 수 있는 대화가 없어요.', 'No chat is available right now.', '今はチャットできる相手がいません。')
            : paired ? t('신고를 접수하고 대화를 종료했어요.', 'We received your report and closed the chat.', '通報を受け付け、チャットを終了しました。') : t('신고 시연을 마치고 대화를 종료했어요. 실제 신고는 접수되지 않아요.', 'This demo closed the chat without filing a real report.', 'デモのチャットを終了しました。実際の通報は行われません。')}</p>}
          <button className="primary" disabled={busy} onClick={() => update()}>
            {busy ? t('확인 중…', 'Checking…', '確認中…') : t('다시 확인하기', 'Check again', 'もう一度確認')}
          </button>
        </>
      ) : (
        <fieldset disabled={busy}>
          {result.state === 'candidate' && (
            <>
              <Guide motion="TALK" />
              <h1>{t('당신과 비슷한 기억을 남긴 사람이 있어요.', 'Someone shared a similar memory.', 'あなたと似た思い出を残した人がいます。')}</h1>
              <p className="muted">{t('다른 사람일 수도 있어요. 두 사람 모두 동의해야 익명 대화가 열려요.', 'It might be someone else. You can chat anonymously if you both agree.', '別の人かもしれません。お互いに同意した場合のみ、匿名でチャットできます。')}</p>
              {!confirm && <button className="primary" onClick={() => update('accept')}>{t('대화를 원해요', 'I’d like to chat', '話してみたい')}</button>}
            </>
          )}
          {result.state === 'waiting' && (
            <>
              <Guide motion="IDLE" />
              <h1>{t('상대방의 선택을 기다리고 있어요.', 'Waiting for the other person to decide.', '相手の返事を待っています。')}</h1>
              {!confirm && <button className="primary" onClick={() => update()}>{t('상태 확인하기', 'Check status', '状況を確認')}</button>}
            </>
          )}
          {result.state === 'connected' && (
            <>
              <div className="actions">
                <Guide motion="IDLE" />
                <h1>{t('익명 대화', 'Anonymous chat', '匿名チャット')}</h1>
                <button onClick={() => update()} disabled={!!confirm}>{t('새로고침', 'Refresh', '更新')}</button>
              </div>
              <div ref={log} role="log" aria-label={t('대화 내용', 'Chat history', 'チャット履歴')} className="room-log" data-scene="BG04">
                {!count && <p className="muted">{t('문장을 골라 첫인사를 건네 보세요.', 'Choose a message to say hello.', 'メッセージを選んで挨拶しましょう。')}</p>}
                {result.messages.map(({ mine, code }, index) => (
                  <p key={index} className={mine ? 'mine' : 'theirs'}>
                    <strong>{mine ? t('나', 'You', '自分') : t('상대', 'Them', '相手')}</strong>{phrases[code]}
                  </p>
                ))}
              </div>
              {!confirm && (count >= 100 ? <p>{t('대화는 100개까지 보낼 수 있어요.', 'This chat has reached its 100-message limit.', 'メッセージが上限の100件に達しました。')}</p> : (
                <div className="room-compose">
                  <select aria-label={t('보낼 문장', 'Choose a message', '送るメッセージ')} value={preset} onChange={e => setPreset(e.target.value)}>
                    {Object.entries(phrases).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
                  </select>
                  <button className="primary" onClick={() => update('send', preset)}>{t('전송', 'Send', '送信')}</button>
                </div>
              ))}
            </>
          )}
          {confirm ? (
            <div className="room-confirm" role="group" aria-label={t('선택 확인', 'Confirm your choice', '選択を確認')}>
              {confirm === 'report' && (
                <label>{t('신고 사유', 'Reason for reporting', '通報理由')}
                  <select value={reason} onChange={e => setReason(e.target.value)}>
                    <option value="wrong_match">{t('다른 사람 같아요', 'I think it’s someone else', '別の人だと思う')}</option>
                    <option value="unwanted">{t('원치 않는 대화예요', 'Unwanted chat', '望まないチャット')}</option>
                    <option value="other">{t('기타', 'Other', 'その他')}</option>
                  </select>
                </label>
              )}
              <p>{result.state === 'connected' ? t('대화가 종료되고 메시지가 모두 삭제돼요.', 'The chat will close and all messages will be deleted.', 'チャットを終了し、すべてのメッセージを削除します。') : t('선택하면 이 연결은 다시 열 수 없어요.', 'You won’t be able to reopen this connection.', '一度終了すると、もう一度つながることはできません。')}</p>
              <div className="actions">
                <button onClick={() => setConfirm(undefined)}>{t('취소', 'Cancel', 'キャンセル')}</button>
                <button className="primary" onClick={() => update(confirm, confirm === 'report' ? reason : undefined)}>
                  {confirm === 'report' ? t('신고하고 종료', 'Report and end chat', '通報して終了') : confirm === 'block' ? t('차단하고 종료', 'Block and end chat', 'ブロックして終了') : t('확인', 'Confirm', '確認')}
                </button>
              </div>
            </div>
          ) : (
            <div className="actions">
              <button onClick={() => setConfirm('reject')}>{stop}</button>
              {result.state === 'connected' && <>
                <button onClick={() => setConfirm('report')}>{t('신고', 'Report', '通報')}</button>
                <button onClick={() => setConfirm('block')}>{t('차단', 'Block', 'ブロック')}</button>
              </>}
            </div>
          )}
        </fieldset>
      )}
      {!paired && onSwitch && <button disabled={busy} onClick={onSwitch}>
        {t('상대 입장에서 보기', 'View the other side', '相手の立場で見る')}
      </button>}
      <button onClick={onHome} disabled={busy}>{t('홈으로 돌아가기', 'Back to home', 'ホームに戻る')}</button>
    </section>
  )
}

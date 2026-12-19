import { useEffect, useRef, useState } from 'react'
import { Guide } from './Guide'
import './room.css'

const phrases = {
  hello: '안녕, 오랜만이야.',
  thanks: '기억해 줘서 고마워.',
  winter: '따뜻한 겨울 보내.',
}

type ClosingAction = 'reject' | 'block' | 'report'
export type Action = 'accept' | 'send' | ClosingAction
export type RoomState =
  | { state: 'unavailable'; reported?: boolean }
  | { state: 'candidate' | 'waiting'; room: string }
  | { state: 'connected'; room: string; messages: { mine: boolean; code: keyof typeof phrases }[] }

type Props = {
  paired: boolean
  onHome: () => void
  request: (action?: Action, preset?: string, expected?: string) => Promise<RoomState>
}

export function Room({ paired, onHome, request }: Props) {
  const [result, setResult] = useState<RoomState>()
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

  const stop = result?.state === 'candidate' ? '여기까지만 할래요'
    : result?.state === 'waiting' ? '동의 철회' : '대화 종료'

  return (
    <section className="panel memory-room" aria-busy={busy}>
      {!result || result.state === 'unavailable' ? (
        <>
          <Guide motion={busy ? 'THINK' : 'OPEN'} />
          <h1>기억 편지</h1>
          {status === 'error' && <p role="alert" className="error">요청을 확인하지 못했어요. 다시 열어 현재 상태를 확인해 주세요.</p>}
          {result && <p role="status">{!result.reported ? '지금은 연결할 수 있는 대화가 없어요.'
            : paired ? '신고를 접수하고 대화를 종료했어요.' : '신고 시연을 마치고 대화를 종료했어요. 실제 신고는 접수되지 않아요.'}</p>}
          <button className="primary" disabled={busy} onClick={() => update()}>
            {busy ? '확인 중…' : status === 'error' || result ? '다시 확인하기' : '편지 개봉하기'}
          </button>
        </>
      ) : (
        <fieldset disabled={busy}>
          {result.state === 'candidate' && (
            <>
              <Guide motion="TALK" />
              <h1>당신과 비슷한 기억을 남긴 사람이 있어요.</h1>
              <p className="muted">다른 사람일 수도 있어요. 두 사람 모두 동의해야 익명 대화가 열려요.</p>
              {!confirm && <button className="primary" onClick={() => update('accept')}>대화를 원해요</button>}
            </>
          )}
          {result.state === 'waiting' && (
            <>
              <Guide motion="IDLE" />
              <h1>상대방의 선택을 기다리고 있어요.</h1>
              {!confirm && <button className="primary" onClick={() => update()}>상태 확인하기</button>}
            </>
          )}
          {result.state === 'connected' && (
            <>
              <div className="actions">
                <Guide motion="IDLE" />
                <h1>익명 대화</h1>
                <button onClick={() => update()} disabled={!!confirm}>새로고침</button>
              </div>
              <div ref={log} role="log" aria-label="대화 내용" className="room-log" data-scene="BG04">
                {!count && <p className="muted">문장을 골라 첫인사를 건네 보세요.</p>}
                {result.messages.map(({ mine, code }, index) => (
                  <p key={index} className={mine ? 'mine' : 'theirs'}>
                    <strong>{mine ? '나' : '상대'}</strong>{phrases[code]}
                  </p>
                ))}
              </div>
              {!confirm && (count >= 100 ? <p>대화는 100개까지 보낼 수 있어요.</p> : (
                <div className="room-compose">
                  <select aria-label="보낼 문장" value={preset} onChange={e => setPreset(e.target.value)}>
                    {Object.entries(phrases).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
                  </select>
                  <button className="primary" onClick={() => update('send', preset)}>전송</button>
                </div>
              ))}
            </>
          )}
          {confirm ? (
            <div className="room-confirm" role="group" aria-label="선택 확인">
              {confirm === 'report' && (
                <label>신고 사유
                  <select value={reason} onChange={e => setReason(e.target.value)}>
                    <option value="wrong_match">다른 사람 같아요</option>
                    <option value="unwanted">원치 않는 대화예요</option>
                    <option value="other">기타</option>
                  </select>
                </label>
              )}
              <p>{result.state === 'connected' ? '대화가 종료되고 메시지가 모두 삭제돼요.' : '선택하면 이 연결은 다시 열 수 없어요.'}</p>
              <div className="actions">
                <button onClick={() => setConfirm(undefined)}>취소</button>
                <button className="primary" onClick={() => update(confirm, confirm === 'report' ? reason : undefined)}>
                  {confirm === 'report' ? '신고하고 종료' : confirm === 'block' ? '차단하고 종료' : '확인'}
                </button>
              </div>
            </div>
          ) : (
            <div className="actions">
              <button onClick={() => setConfirm('reject')}>{stop}</button>
              {result.state === 'connected' && <>
                <button onClick={() => setConfirm('report')}>신고</button>
                <button onClick={() => setConfirm('block')}>차단</button>
              </>}
            </div>
          )}
        </fieldset>
      )}
      <button onClick={onHome} disabled={busy}>홈으로 돌아가기</button>
    </section>
  )
}

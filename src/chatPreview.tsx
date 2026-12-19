import { xMatchingEnabled } from './config/x-matching'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../hackathon-design-system.css'
import './christmas/theme.css'
import { Room, validMessage, type RoomState, type Action } from './christmas/Room'

type Message = Extract<RoomState, { state: 'connected' }>['messages'][number]
const match = xMatchingEnabled && new URLSearchParams(location.search).has('match')
const accepted = new Set(match ? [] : [true, false])
let messages: Message[] = match
  ? []
  : [
      { mine: false, code: 'hello' },
      { mine: true, code: 'thanks' },
      { mine: false, code: 'winter' },
    ]
let closed = false

function ChatPreview() {
  const [other, switchSide] = useState(false)

  function snapshot(): RoomState {
    if (closed) return { state: 'unavailable' }
    if (accepted.size < 2)
      return { state: accepted.has(other) ? 'waiting' : 'candidate', room: 'preview' }
    return {
      state: 'connected',
      room: 'preview',
      messages: messages.map(({ mine, code }) => ({ mine: mine !== other, code })),
    }
  }

  async function request(action?: Action, code?: string): Promise<RoomState> {
    if (action === 'accept') accepted.add(other)
    if (action === 'send' && accepted.size === 2 && code && validMessage(code)) {
      messages.push({ mine: !other, code })
    }
    if (action === 'reject' || action === 'block' || action === 'report') {
      messages = []
      closed = true
      return { state: 'unavailable', reported: action === 'report' }
    }
    return snapshot()
  }

  return (
    <div className="world chat-preview" data-scene="BG03">
      <div className="backdrop" aria-hidden />
      <header className="mast">
        <strong>
          {match ? '매칭' : '채팅'} 테스트 · {other ? 'B' : 'A'} 시점
        </strong>
        <a href={match ? '?chat' : '?match'}>{match ? '채팅 보기' : xMatchingEnabled ? '매칭 보기' : 'X 매칭 · 추후 예정'}</a>
        <button onClick={() => location.reload()}>처음부터</button>
      </header>
      <main className="stage">
        <Room
          key={String(other)}
          initial={snapshot()}
          paired={false}
          request={request}
          onSwitch={() => switchSide(!other)}
          onHome={() => location.assign('/')}
        />
      </main>
      <footer>테스트용 대화예요. 메시지와 신고는 전송되지 않아요.</footer>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<ChatPreview />)

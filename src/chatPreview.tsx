import { xMatchingEnabled } from './config/x-matching'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../hackathon-design-system.css'
import './christmas/theme.css'
import { Room, validMessage, type RoomState, type Action } from './christmas/Room'

type Message = Extract<RoomState, { state: 'connected' }>['messages'][number]
const match = import.meta.env.DEV && xMatchingEnabled && new URLSearchParams(location.search).has('match')
const accepted = new Set(match ? [] : [true, false])
let messages: Message[] = []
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

  async function request(action?: Action, code?: string, expected?: string, sender?: 'A' | 'B'): Promise<RoomState> {
    if (closed || (action && expected !== 'preview')) return { state: 'unavailable' }
    if (action === 'accept') accepted.add(other)
    if (action === 'send' && accepted.size === 2 && messages.length < 100 && code && validMessage(code)) {
      messages.push({ mine: sender ? sender === 'A' : !other, code })
    }
    if (action === 'reject') {
      messages = []
      closed = true
      return { state: 'unavailable' }
    }
    return snapshot()
  }

  return (
    <div className="world chat-preview" data-scene="BG03">
      <div className="backdrop" aria-hidden />
      <header className="mast">
        <strong>{match ? '매칭 미리보기' : 'A · B 채팅 미리보기'}</strong>
        {import.meta.env.DEV && xMatchingEnabled && <a href={match ? '?chat' : '?match'}>{match ? '채팅 보기' : '매칭 보기'}</a>}
        <button onClick={() => location.reload()}>처음부터</button>
      </header>
      <main className="stage">
        <Room
          key={String(other)}
          initial={snapshot()}
          paired={false}
          actor={other ? 'B' : 'A'}
          preview
          request={request}
          onSwitch={match ? () => switchSide(!other) : undefined}
          onHome={() => location.assign('/')}
        />
      </main>
      <footer>이 화면에서 두 사람의 대화를 체험해 보세요. 새로고침하면 대화가 지워져요.</footer>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<ChatPreview />)

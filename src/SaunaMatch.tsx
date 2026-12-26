import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Account } from './christmas/Account'
import { cancelGoogle, currentGoogleUser, requireGoogle, signOutGoogle } from './christmas/google'
import { authorization, deletePaired, readPaired, readSeason, requestPaired, sealPaired } from './christmas/pairing'
import { places, type Answers } from './christmas/Questions'
import { messageText, type Action, type RoomState } from './christmas/Room'
import { useRoomSync } from './christmas/useRoomSync'
import type { Mailbox } from './christmas/demo'
import { Crush } from './SaunaCrush'
import { xMatchingEnabled } from './config/x-matching'
import './sauna-match.css'

export { crushStatus, keepCrush, searchPlaces } from './SaunaCrush'

// Only production compares answers across two accounts.
const enabled = xMatchingEnabled && import.meta.env.VITE_MEMORY_MODE === 'paired'
const failed = '연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.'

export async function matchStatus() {
  if (!enabled) return { open: false }
  const [season, owner] = await Promise.all([readSeason(), currentGoogleUser()])
  const kept = owner ? !!(await readPaired(owner)).letters.A : false
  return {
    open: season.state === 'collecting',
    until: season.expires_at,
    signedIn: !!owner,
    kept,
  }
}

// Call from a click: signing in opens a popup before any waiting.
export async function keepMemory(answers: Answers) {
  const owner = await requireGoogle()
  let box: Awaited<ReturnType<typeof sealPaired>>
  try {
    box = await sealPaired(owner, answers)
  } catch {
    throw new Error('맡기지 못했어요. 잠시 후 다시 시도해 주세요.')
  }
  return { duplicate: box.duplicate, met: !!box.room && box.room.state !== 'unavailable' }
}

export const cancelMemory = cancelGoogle

function Talk({ room, act }: {
  room: Extract<RoomState, { state: 'connected' }>
  act: (action: Action, text?: string) => Promise<boolean>
}) {
  const [draft, setDraft] = useState('')
  const log = useRef<HTMLDivElement>(null)
  const text = draft.trim()
  const count = room.messages.length
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [count])
  return <>
    <h2>가볍게 인사부터 건네세요</h2>
    <p>메시지는 서버에 저장돼요. 이름과 연락처는 적지 마세요.</p>
    <div className="matchLog" role="log" aria-label="대화 내용" ref={log}>
      {!count && <p>아직 주고받은 말이 없어요.</p>}
      {room.messages.map(({ mine, code }, index) => <p key={index} className={mine ? 'mine' : ''}>
        <span className="srOnly">{mine ? '나' : '상대'}: </span>{messageText(code)}
      </p>)}
    </div>
    {count < 100 ? <form onSubmit={async event => {
      event.preventDefault()
      if (text && await act('send', 'text:' + text)) setDraft('')
    }}>
      <input aria-label="메시지" placeholder="메시지 입력" autoComplete="off" maxLength={300}
        value={draft} onChange={event => setDraft(event.target.value)} />
      <button className="main" disabled={!text}>보내기</button>
    </form> : <p>메시지 100개를 모두 주고받았어요.</p>}
  </>
}

function Match({ close }: { close: () => void }) {
  const [owner, setOwner] = useState<string | null>(null)
  const [box, setBox] = useState<Mailbox>()
  const [state, setState] = useState<'loading' | 'ready' | 'busy' | 'error'>('loading')
  const [notice, setNotice] = useState('')
  const [confirm, setConfirm] = useState<'end' | 'delete' | null>(null)
  const version = useRef(0)
  const letter = box?.letters.A
  const room = box?.room

  const load = useCallback(async () => {
    setState('loading')
    try {
      const id = await currentGoogleUser()
      setOwner(id)
      setBox(id ? await readPaired(id) : undefined)
      setState('ready')
    } catch {
      setState('error')
    }
  }, [])
  useEffect(() => {
    if (enabled) void load()
  }, [load])

  useRoomSync(
    state === 'ready' && !!owner && !!letter && !letter.legacy && !confirm,
    room?.state === 'connected' ? 2500 : 6000,
    async active => {
      const read = version.current
      try {
        const next = await requestPaired(owner!)
        if (active() && read === version.current) setBox(prev => prev && { ...prev, room: next })
      } catch {
        // Keep the last confirmed state until the next successful read.
      }
    },
  )

  async function run(work: () => Promise<void>) {
    version.current++
    setNotice('')
    setState('busy')
    try {
      await work()
      return true
    } catch (error) {
      setNotice(error instanceof Error && /[가-힣]/.test(error.message) ? error.message : failed)
      return false
    } finally {
      setConfirm(null)
      setState('ready')
    }
  }
  const act = (action: Action, text?: string) => run(async () => {
    if (!owner || !room || room.state === 'unavailable') return
    const next = await requestPaired(owner, action, text, room.room)
    setBox(prev => prev && { ...prev, room: next })
  })
  async function login() {
    try {
      await requireGoogle()
      await load()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : failed)
    }
  }

  if (!enabled) return <>
    <h2>지금은 보관함이 닫혀 있어요</h2>
    <p>열려 있을 때 카운터의 양머리에게 말을 걸면 둘만의 추억을 남길 수 있어요.</p>
  </>
  if (state === 'loading') return <p role="status">보관함을 여는 중이에요.</p>
  if (state === 'error') return <>
    <h2>보관함을 열지 못했어요</h2>
    <p role="alert">{failed}</p>
    <button className="main" onClick={load}>다시 열기</button>
  </>
  const busy = state === 'busy'
  return <>
    <fieldset disabled={busy}>
      {!owner ? <>
        <h2>맡겨 둔 추억을 확인할까요?</h2>
        <p>추억을 맡길 때 쓴 Google 계정으로 로그인해 주세요.</p>
        <button className="main" onClick={login}>Google로 로그인</button>
      </> : !letter ? <>
        <h2>아직 맡긴 추억이 없어요</h2>
        <p>로비 카운터의 양머리에게 말을 걸면 둘만의 추억을 남길 수 있어요.</p>
      </> : <>
        {letter.legacy ? <>
          <h2>예전 방식으로 맡긴 추억이에요</h2>
          <p>지금 방식으로 이어지려면 이 추억을 지우고 카운터에서 다시 맡겨 주세요.</p>
        </> : !room ? <>
          <h2>추억은 잘 있어요</h2>
          <p role="alert">같은 추억을 남긴 사람이 있는지는 확인하지 못했어요. 곧 다시 살펴볼게요.</p>
        </> : room.state === 'unavailable' ? <>
          <h2>추억을 잘 맡아 두고 있어요</h2>
          <p role="status">아직 이어진 추억은 없어요. 이 화면을 열어 두면 자동으로 확인해요.</p>
        </> : room.state === 'candidate' ? <>
          <h2>두 사람의 추억이 만났어요</h2>
          <p>적은 내용이 같아도 내가 떠올린 사람인지는 확실하지 않아요. 둘 다 동의해야 대화가 열려요.</p>
          {!confirm && <>
            <button className="main" onClick={() => act('accept')}>대화하고 싶어요</button>
            <button onClick={() => setConfirm('end')}>지금은 대화하지 않을래요</button>
          </>}
        </> : room.state === 'waiting' ? <>
          <h2>상대의 선택을 기다리고 있어요</h2>
          <p role="status">그 사람도 동의하면 여기에서 대화가 열려요.</p>
        </> : room.state === 'connected' && <Talk room={room} act={act} />}
        {room?.state !== 'connected' && <dl>
          <div><dt>두 사람</dt><dd>{letter.self} · {letter.partner}</dd></div>
          <div><dt>처음 만난 곳</dt><dd>{places[letter.place]}</dd></div>
          <div><dt>맡긴 날</dt><dd>{new Date(letter.sealedAt).toLocaleDateString('ko')}</dd></div>
        </dl>}
        {confirm ? <div className="matchConfirm" role="group" aria-label="선택 확인">
          <p>{confirm === 'delete'
            ? '맡긴 추억과 연결된 대화가 모두 지워져요. 되돌릴 수 없어요.'
            : '연결이 끝나고 주고받은 말도 지워져요. 되돌릴 수 없어요.'}</p>
          <button className="main" onClick={() => confirm === 'end' ? act('reject') : run(async () => {
            setBox(await deletePaired(owner, letter.sealedAt))
          })}>{confirm === 'delete' ? '추억 지우기' : '연결 끝내기'}</button>
          <button onClick={() => setConfirm(null)}>돌아가기</button>
        </div> : <div className="matchTools">
          {(room?.state === 'waiting' || room?.state === 'connected') &&
            <button className="quiet" onClick={() => setConfirm('end')}>연결 끝내기</button>}
          <button className="quiet" onClick={() => setConfirm('delete')}>맡긴 추억 지우기</button>
        </div>}
      </>}
    </fieldset>
    {notice && <p role="alert" className="matchError">{notice}</p>}
    <Account owner={owner} profile={false} busy={busy} reset={close} logout={() => run(async () => {
      await signOutGoogle()
      setOwner(null)
      setBox(undefined)
    })} />
  </>
}

function Box({ close }: { close: () => void }) {
  const [tab, setTab] = useState<'reunion' | 'crush'>('reunion')
  return <>
    <div className="matchTabs" role="group" aria-label="보관함 종류">
      <button aria-pressed={tab === 'reunion'} onClick={() => setTab('reunion')}>재회</button>
      <button aria-pressed={tab === 'crush'} onClick={() => setTab('crush')}>썸</button>
    </div>
    {tab === 'reunion' ? <Match close={close} /> : <Crush close={close} />}
  </>
}

export function mountMatch(container: HTMLElement, panel: HTMLDialogElement) {
  const root = createRoot(container)
  panel.addEventListener('close', () => root.unmount(), { once: true })
  root.render(<Box close={() => panel.close()} />)
}

export { currentGoogleUser, requireGoogle, cancelGoogle }
export { onAccountChange } from './christmas/google'

type PersonalTopic = 'style' | 'affection' | 'comfort' | 'tempo' | 'pattern'
type Insight =
  | { topic: PersonalTopic, replay: true }
  | {
      topic: PersonalTopic
      facts: { kind: 'reading', stem: number, season: number, counts: number[] }
    }
  | { topic: 'match', candidate: string }

export async function insightRequest(owner: string, payload: Insight, signal: AbortSignal) {
  const token = await authorization(owner).catch(() => null)
  if (!token) return null
  const response = await fetch('/api/sauna-insight', {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(16_000)]),
  })
  if (response.status === 404 && 'replay' in payload) return '아직 이 계정에 저장한 풀이가 없어요. 연애 풀이 더 보기에서 먼저 읽어 보세요.'
  if (response.status === 401 || response.status === 403) return null
  if (response.status !== 200) throw Error('insight')
  const result: unknown = await response.json()
  if (!result || typeof result !== 'object' || !('text' in result)
      || typeof result.text !== 'string' || !result.text.trim()) throw Error('insight')
  if (!await authorization(owner).catch(() => null)) return null
  return result.text
}

export async function futureRequest(owner: string, cmd: string, payload: import('./types/database.types').Json) {
  const { client } = await import('./christmas/google')
  if (!client || await currentGoogleUser() !== owner) throw Error('login')
  const { data, error } = await client
    .schema('public')
    .rpc('xauna_future_x', { cmd, payload })
  if (error) throw error
  return data
}

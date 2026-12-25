import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Account } from './christmas/Account'
import { client, currentGoogleUser, onAccountChange, requireGoogle, signOutGoogle } from './christmas/google'
import { authorization } from './christmas/pairing'
import { useRoomSync } from './christmas/useRoomSync'
import { normalizeMeetingPlace, searchBrands } from './features/places/search-places'
import { searchSchools } from './features/schools/search-schools'

// 썸: someone met at the same place, kept with both birth dates. The server side is supabase/migrations/20261223150000_xauna.sql.
export type CrushDraft = {
  kind: 'crush'
  placeType: 'school' | 'work' | 'cafe' | 'club' | 'academy' | 'other'
  place: string
  selfBirth: string
  peerBirth: string
}
type SavedMark = {
  state: 'comparing' | 'paused' | 'matched' | 'ended' | 'expired'
  id: string; created_at: string; expires_at: string; server_time: string
}
// After the hourly cleanup an expired mark has no id.
type Mark = { state: 'none' } | { state: 'expired'; id?: undefined } | SavedMark
type Room =
  | { state: 'unavailable'; blocked?: boolean }
  | { state: 'candidate' | 'waiting'; room: string }
  | { state: 'connected'; room: string; unread: number; messages: { id: number; mine: boolean; body: string }[] }
type RoomAction = 'accept' | 'cancel' | 'send' | 'reject' | 'leave' | 'block' | 'report'

// Only production compares answers across two accounts.
const enabled = import.meta.env.VITE_MEMORY_MODE === 'paired'
const failed = '연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.'
const errors: Record<string, string> = {
  '22023': '적은 내용을 다시 확인해 주세요.',
  '23505': '이미 맡긴 마음이 있어요. 마음 보관함에서 확인해 주세요.',
  '40001': '다른 창에서 바뀐 내용이 있어요. 닫고 다시 열어 주세요.',
  '42501': '지금은 사용할 수 없어요. 로그인 상태를 확인해 주세요.',
  XA429: '짧은 시간에 여러 번 시도했어요. 잠시 후 다시 시도해 주세요.',
}

type Call = 'xauna_config' | 'xauna_mark' | 'xauna_register' | 'xauna_room'
// Calls are pinned to the account that opened the box, even if another tab signs in.
async function call<T>(owner: string | null, name: Call, params: object = {}): Promise<T> {
  if (!client) throw new Error(failed)
  const request = client.rpc(name, params as never)
  if (owner) request.setHeader('Authorization', await authorization(owner))
  const { data, error } = await request
  if (!error) return data as T
  // Registering is counted per day, everything else per minute or hour.
  throw new Error(error.code === 'XA429' && name === 'xauna_register'
    ? '하루에 다섯 번까지 맡길 수 있어요. 내일 다시 시도해 주세요.' : errors[error.code] ?? failed)
}
const readMark = (owner: string) => call<Mark>(owner, 'xauna_mark', { action: 'read' })
const changeMark = (owner: string, action: 'pause' | 'resume' | 'delete', id: string | null) =>
  call<Mark>(owner, 'xauna_mark', { action, expected: id })
const isKept = (mark: Mark) => ['comparing', 'paused', 'matched'].includes(mark.state)

async function readRoom(owner: string) {
  const room = await call<Room>(owner, 'xauna_room', { action: 'read' })
  return room.state === 'connected' && room.unread
    ? call<Room>(owner, 'xauna_room', { action: 'seen', expected: room.room, content: null }) : room
}

const readConfig = () =>
  call<{ registration_open: boolean; expires_at?: string | null }>(null, 'xauna_config')

export async function crushStatus() {
  if (!enabled) return { open: false }
  const [config, owner] = await Promise.all([
    readConfig(), currentGoogleUser(),
  ])
  const mark = owner ? await readMark(owner) : null
  return {
    // Without an end date the database is older than this page.
    open: config.registration_open && !!config.expires_at,
    until: config.expires_at,
    signedIn: !!owner,
    owner,
    kept: !!mark && isKept(mark),
    ended: mark?.state === 'ended',
  }
}

// Call from a click: signing in opens a popup before any waiting.
// expected: the account the conversation started with, or null when nobody was signed in.
export async function keepCrush(draft: CrushDraft, expected: string | null) {
  const owner = await requireGoogle()
  if (expected && owner !== expected) throw new Error('로그인한 계정이 바뀌었어요. 대화를 닫고 다시 말을 걸어 주세요.')
  const mark = await readMark(owner)
  if (isKept(mark)) return { duplicate: true, met: mark.state === 'matched' }
  // The server replaces a finished one in the same step.
  const kept = await call<Mark>(owner, 'xauna_register', {
    mark: draft, old_enough: true, consent: true, consent_version: '2026-12-25',
  })
  return { duplicate: false, met: kept.state === 'matched' }
}

export async function searchPlaces(type: CrushDraft['placeType'], text: string): Promise<{ value: string; detail?: string }[]> {
  if (type === 'school') {
    return (await searchSchools(text)).map(school =>
      ({ value: school.meetingPlace.detail, detail: `${school.region} · ${school.level}` }))
  }
  if (type !== 'cafe') return []
  // "스벅 시청점" is suggested as "스타벅스 시청점".
  const { name, branch } = await normalizeMeetingPlace({ type, name: text })
  return name && branch ? [{ value: `${name} ${branch}` }]
    : (await searchBrands(text)).map(brand => ({ value: brand.name }))
}

const reasons = {
  wrong_match: '내가 떠올린 사람이 아니에요',
  unwanted: '원하지 않는 말을 해요',
  other: '다른 이유가 있어요',
}

function Safety({ act, back }: { act: (action: 'block' | 'report', reason?: string) => void; back: () => void }) {
  const [reason, setReason] = useState('')
  return <div className="matchConfirm" role="group" aria-label="차단과 신고">
    <h2>이 사람을 차단할까요?</h2>
    <p>대화가 바로 끝나고 주고받은 말은 지워져요. 이 계정과는 다시 이어지지 않아요. 상대에게 알리지 않아요.</p>
    <fieldset className="matchReasons">
      <legend>신고하는 이유</legend>
      {Object.entries(reasons).map(([value, label]) => <label key={value}>
        <input type="radio" name="reason" checked={reason === value} onChange={() => setReason(value)} />{label}
      </label>)}
    </fieldset>
    <button className="main" disabled={!reason} onClick={() => act('report', reason)}>신고하고 차단하기</button>
    <button onClick={() => act('block')}>신고 없이 차단하기</button>
    <button onClick={back}>돌아가기</button>
  </div>
}

function Talk({ room, send }: {
  room: Extract<Room, { state: 'connected' }>
  send: (text: string) => Promise<boolean>
}) {
  const [draft, setDraft] = useState('')
  const log = useRef<HTMLDivElement>(null)
  const text = draft.trim()
  const last = room.messages.at(-1)?.id
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [last])
  // The Enter that finishes a Korean syllable must not send. Safari reports it only as 229.
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault()
  }
  return <>
    <h2>가볍게 인사부터 건네세요</h2>
    <p>메시지는 서버에 저장돼요. 이름과 연락처는 적지 마세요.</p>
    <div className="matchLog" role="log" aria-label="대화 내용" ref={log}>
      {!room.messages.length && <p>아직 주고받은 말이 없어요.</p>}
      {room.messages.map(({ id, mine, body }) => <p key={id} className={mine ? 'mine' : ''}>
        <span className="srOnly">{mine ? '나' : '상대'}: </span>{body}
      </p>)}
    </div>
    <form onSubmit={async event => {
      event.preventDefault()
      if (text && await send(text)) setDraft('')
    }}>
      <input aria-label="메시지" placeholder="메시지 입력" autoComplete="off" maxLength={300}
        value={draft} onKeyDown={onKeyDown} onChange={event => setDraft(event.target.value)} />
      <button className="main" disabled={!text}>보내기</button>
    </form>
  </>
}

const daysLeft = (mark: SavedMark) =>
  Math.max(0, Math.ceil((Date.parse(mark.expires_at) - Date.parse(mark.server_time)) / 86_400_000))

export function Crush({ close }: { close: () => void }) {
  const [owner, setOwner] = useState<string | null>(null)
  const [mark, setMark] = useState<Mark>()
  const [room, setRoom] = useState<Room>()
  const [state, setState] = useState<'loading' | 'ready' | 'busy' | 'error'>('loading')
  const [notice, setNotice] = useState('')
  const [confirm, setConfirm] = useState<'end' | 'delete' | 'safety' | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const version = useRef(0)
  const shown = useRef<string | null>(null)
  useEffect(() => { shown.current = owner }, [owner])

  const read = useCallback(async (id: string) => {
    let next = await readMark(id)
    const nextRoom = next.state === 'matched' ? await readRoom(id) : undefined
    // The connection may close between the two reads.
    if (nextRoom?.state === 'unavailable') next = await readMark(id)
    return { mark: next, room: nextRoom }
  }, [])
  const show = useCallback((next: { mark?: Mark; room?: Room }) => {
    setMark(next.mark)
    setRoom(next.room)
  }, [])
  const load = useCallback(async () => {
    const started = version.current
    setState('loading')
    try {
      const id = await currentGoogleUser()
      const next = id ? await read(id) : {}
      if (started !== version.current) return
      setOwner(id)
      show(next)
      setState('ready')
    } catch {
      if (started === version.current) setState('error')
    }
  }, [read, show])
  useEffect(() => {
    if (enabled) void load()
  }, [load])
  // Only someone with nothing kept needs to know whether the counter takes a new one.
  const free = !!owner && !!mark && !isKept(mark)
  useEffect(() => {
    if (free) readConfig().then(config => setAccepting(config.registration_open), () => {})
  }, [free])
  // Another tab can sign out or switch accounts. Nothing of the previous one may stay on screen.
  useEffect(() => {
    if (!enabled) return
    let timer = 0
    const stop = onAccountChange(next => {
      // Signing out always counts: the first answer may still be on its way.
      if (next && next === shown.current) return
      version.current++
      setOwner(null)
      setBlocked(false)
      setConfirm(null)
      setNotice('')
      show({})
      setState(next ? 'loading' : 'ready')
      // The sign-in library must finish this event before it can answer again.
      if (next) timer = window.setTimeout(load)
    })
    return () => {
      window.clearTimeout(timer)
      stop?.()
    }
  }, [load, show])

  useRoomSync(
    state === 'ready' && !!owner && !confirm && (mark?.state === 'comparing' || mark?.state === 'matched'),
    room?.state === 'connected' ? 2500 : 6000,
    async active => {
      const started = version.current
      try {
        const next = await read(owner!)
        if (active() && started === version.current) show(next)
      } catch {
        // Keep the last confirmed state until the next successful read.
      }
    },
  )

  // An answer that arrives after the account changed belongs to someone else.
  async function run(work: (live: () => boolean) => Promise<void>) {
    const started = ++version.current
    const live = () => started === version.current
    setNotice('')
    setState('busy')
    try {
      await work(live)
      return true
    } catch (error) {
      if (live()) setNotice(error instanceof Error && /[가-힣]/.test(error.message) ? error.message : failed)
      return false
    } finally {
      if (live()) {
        setConfirm(null)
        setState('ready')
      }
    }
  }
  const change = (action: 'pause' | 'resume' | 'delete') => run(async live => {
    if (!owner || !mark || mark.state === 'none') return
    const changed = await changeMark(owner, action, mark.id ?? null)
    const next = changed.state === 'matched' ? await read(owner) : { mark: changed }
    if (live()) show(next)
  })
  // The other person may end the chat first. Blocking and reporting must still be possible,
  // also from a box opened later, so the ended mark stands in for its room.
  const ended = mark?.state === 'ended' ? mark.id : undefined
  const act = (action: RoomAction, content: string | null = null) => run(async live => {
    const target = room && room.state !== 'unavailable' ? room.room : ended
    if (!owner || !target) return
    const next = await call<Room>(owner, 'xauna_room', { action, expected: target, content })
    const nextMark = next.state === 'unavailable' ? await readMark(owner) : mark
    if (!live()) return
    if (action === 'block' || action === 'report') {
      const done = next.state === 'unavailable' && !!next.blocked
      setBlocked(done)
      setNotice(done ? '차단했어요. 이 계정과는 다시 이어지지 않아요.' : errors['40001'])
    }
    if (action === 'accept' && nextMark?.state === 'comparing') {
      setNotice('아직 이어 드릴 수 없어요. 계속 비공개로 비교하고 있을게요.')
    }
    setMark(nextMark)
    setRoom(next)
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
    <p>열려 있을 때 카운터의 양머리에게 말을 걸면 썸을 맡길 수 있어요.</p>
  </>
  if (state === 'loading') return <p role="status">보관함을 여는 중이에요.</p>
  if (state === 'error') return <>
    <h2>보관함을 열지 못했어요</h2>
    <p role="alert">{failed}</p>
    <button className="main" onClick={load}>다시 열기</button>
  </>
  const busy = state === 'busy'
  const talking = mark?.state === 'matched' && room && room.state !== 'unavailable' ? room : null
  const saved = mark && 'created_at' in mark ? mark : null
  const where = accepting ? '로비 카운터의 양머리에게 말을 걸면 썸을 맡길 수 있어요.' : '지금은 썸을 맡는 기간이 아니에요.'
  return <>
    <fieldset disabled={busy}>
      {confirm === 'safety' ? <Safety act={(action, reason) => act(action, reason)} back={() => setConfirm(null)} /> : <>
        {!owner ? <>
          <h2>맡겨 둔 마음을 확인할까요?</h2>
          <p>마음을 맡길 때 쓴 Google 계정으로 로그인해 주세요.</p>
          <button className="main" onClick={login}>Google로 로그인</button>
        </> : talking ? <>
          {talking.state === 'candidate' && <>
            <h2>두 사람의 마음이 만났어요</h2>
            <p>같은 곳에서 서로를 적었어요.</p>
            <p>적은 내용이 같아도 내가 떠올린 사람인지 확실하지 않아요. 서로 동의해야 대화가 열려요.</p>
            {!confirm && <>
              <button className="main" onClick={() => act('accept')}>대화하고 싶어요</button>
              <button onClick={() => setConfirm('end')}>지금은 대화하지 않을래요</button>
            </>}
          </>}
          {talking.state === 'waiting' && <>
            <h2>내 선택을 남겼어요</h2>
            <p role="status">두 사람 모두 동의하면 대화를 시작할 수 있어요. 아직 열린 대화가 없어요.</p>
            {!confirm && <button onClick={() => act('cancel')}>내 동의 취소하기</button>}
          </>}
          {talking.state === 'connected' && <Talk key={talking.room} room={talking} send={text => act('send', text)} />}
        </> : mark?.state === 'comparing' ? <>
          <h2>내가 남겨둔 마음</h2>
          <p role="status">비공개로 비교하고 있어요. 기간 안에 서로를 적은 사람이 나오면 여기에서 확인할 수 있어요.</p>
          <button onClick={() => change('pause')}>잠시 쉬기</button>
        </> : mark?.state === 'paused' ? <>
          <h2>잠시 쉬어도 괜찮아요</h2>
          <p>쉬는 동안은 비교하지 않아요. 다시 시작해도 원래 종료일은 그대로예요.</p>
          <button className="main" onClick={() => change('resume')}>다시 비교하기</button>
        </> : mark?.state === 'expired' ? <>
          <h2>남겨둔 기간이 끝났어요</h2>
          <p>다시 남길지는 천천히 정해도 돼요. {where}</p>
        </> : mark?.state === 'ended' || mark?.state === 'matched' ? <>
          <h2>오늘의 마음은 여기까지</h2>
          <p>지금은 이어진 대화가 없어요. 내 마음을 돌보는 시간을 가져도 괜찮아요. {where}</p>
          {ended && !blocked && <p>상대가 먼저 끝냈고 내가 떠올린 사람도 아니었다면, 다시 맡기기 전에 차단해 주세요. 그래야 다른 사람과 이어질 수 있어요.</p>}
        </> : <>
          <h2>아직 맡긴 마음이 없어요</h2>
          <p>{where}</p>
        </>}
        {saved && ['comparing', 'paused'].includes(saved.state) &&
          <p>시즌이 끝날 때까지 맡아요 · {daysLeft(saved)}일 남음</p>}
        {confirm ? <div className="matchConfirm" role="group" aria-label="선택 확인">
          <p>{confirm === 'delete'
            ? '삭제하면 비교를 멈추고 연결된 대화도 지워요. 되돌릴 수 없고, 다시 남기려면 처음부터 적어야 해요.'
            : '연결이 끝나고 주고받은 말도 지워져요. 되돌릴 수 없어요.'}
            {talking && ' 이 사람과는 이번 시즌에는 다시 이어지지 않아요.'}</p>
          <button className="main" onClick={() => confirm === 'end'
            ? act(talking?.state === 'connected' ? 'leave' : 'reject') : change('delete')}>
            {confirm === 'delete' ? '마음 지우기' : '연결 끝내기'}</button>
          <button onClick={() => setConfirm(null)}>{confirm === 'delete' ? '그대로 두기' : '돌아가기'}</button>
        </div> : owner && <div className="matchTools">
          {(talking?.state === 'waiting' || talking?.state === 'connected') &&
            <button className="quiet" onClick={() => setConfirm('end')}>연결 끝내기</button>}
          {(talking?.state === 'connected' || (!talking && ended && !blocked)) &&
            <button className="quiet" onClick={() => setConfirm('safety')}>차단·신고</button>}
          {saved && <button className="quiet" onClick={() => setConfirm('delete')}>맡긴 마음 지우기</button>}
        </div>}
      </>}
    </fieldset>
    {notice && <p role="alert" className="matchError">{notice}</p>}
    <Account owner={owner} profile={false} busy={busy} reset={close} logout={() => run(async () => {
      await signOutGoogle()
      setOwner(null)
      setBlocked(false)
      show({})
    })} />
  </>
}

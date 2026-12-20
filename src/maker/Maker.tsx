import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowLeft,
  Copy,
  Download,
  FlipHorizontal2,
  Grid3X3,
  ZoomIn,
  MapPin,
  MousePointer2,
  Redo2,
  Route,
  Snowflake,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react'
import {
  seasons,
  events,
  pieceName,
  themeName,
  briefText,
  clamp,
  empty,
  grounds,
  height,
  item,
  parsePlan,
  pieces,
  sample,
  source,
  storageKey,
  width,
  type Item,
  type Piece,
  type Plan,
  type Point,
} from './plan'
import { hit, load, paint } from './paint'
import './maker.css'

function initial(key: string, seed?: Plan) {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return parsePlan(raw)
  } catch {
    /* Storage may be unavailable. */
  }
  return seed ?? sample()
}
function download(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
type Tool = 'move' | 'path' | Item['kind']
type Gesture = { id: number; index: number; start: Point; before: Plan; path: boolean }
const tools = [
  ['move', '선택', MousePointer2],
  ['path', '길 그리기', Route],
  ['pin', '메모', MapPin],
] as const

export function Maker({ seed, draftKey = storageKey }: { seed?: Plan; draftKey?: string } = {}) {
  const [plan, set] = useState(() => initial(draftKey, seed))
  const [tool, choose] = useState<Tool>('move')
  const [selected, select] = useState(-1)
  const [grid, toggle] = useState(false)
  const [saved, save] = useState(true)
  const [error, fail] = useState(false)
  const [message, notify] = useState('')
  const [history, record] = useState<{ past: Plan[]; future: Plan[] }>({ past: [], future: [] })
  const canvas = useRef<HTMLCanvasElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const detail = useRef<HTMLDialogElement>(null)
  const label = useRef<HTMLInputElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const current = plan.items[selected]
  const name = plan.title.trim() || '광장 시안'
  const { season, event, ground } = plan
  const theme = season + event + ground
  const [ready, mark] = useState('')
  const [briefOpen, showBrief] = useState(false)

  useEffect(() => {
    document.title = '사계절 마을 · 맵 메이커'
    let active = true
    fail(false)
    load({ season, event, ground })
      .then(() => {
        if (active) mark(theme)
      })
      .catch(() => {
        if (active) fail(true)
      })
    return () => {
      active = false
    }
  }, [season, event, ground, theme])
  useEffect(() => {
    paint(canvas.current!.getContext('2d')!, plan, selected, grid)
    let active = true
    if (document.fonts.status !== 'loaded')
      document.fonts.ready.then(() => {
        if (active) paint(canvas.current!.getContext('2d')!, plan, selected, grid)
      })
    return () => {
      active = false
    }
  }, [plan, selected, grid, ready])
  useEffect(() => {
    if (gesture.current) return
    try {
      localStorage.setItem(draftKey, JSON.stringify(plan))
      save(true)
    } catch {
      save(false)
    }
  }, [plan, history, draftKey])
  useEffect(() => {
    if (!message) return
    const id = setTimeout(() => notify(''), 3500)
    return () => clearTimeout(id)
  }, [message])

  function commit(next: Plan, before = plan) {
    record((h) => ({ past: [...h.past.slice(-59), before], future: [] }))
    set(next)
  }
  function replace(next: Plan) {
    select(-1)
    choose('move')
    commit(next)
  }
  function travel(back: boolean) {
    const { past, future } = history
    const target = back ? past.at(-1) : future[0]
    if (!target || gesture.current) return
    record(
      back
        ? { past: past.slice(0, -1), future: [plan, ...future] }
        : { past: [...past, plan], future: future.slice(1) },
    )
    set(target)
    select(-1)
    choose('move')
  }
  function update(patch: Partial<Item>) {
    commit({ ...plan, items: plan.items.map((i, n) => (n === selected ? { ...i, ...patch } : i)) })
  }
  function remove() {
    if (!current) return
    commit({ ...plan, items: plan.items.filter((_, n) => n !== selected) })
    select(-1)
  }
  function pick(t: Tool) {
    select(-1)
    choose(t)
  }
  function add(i: Item) {
    if (plan.items.length >= 200) return notify('시안당 최대 200개까지 놓을 수 있어요.')
    commit({ ...plan, items: [...plan.items, i] })
    select(plan.items.length)
    choose('move')
    if (i.kind === 'pin') requestAnimationFrame(() => label.current?.select())
  }
  function position(x: number, y: number) {
    const box = canvas.current!.getBoundingClientRect()
    return {
      x: clamp(((x - box.left) * width) / box.width, width),
      y: clamp(((y - box.top) * height) / box.height, height),
    }
  }
  function place(kind: Item['kind'], p: Point) {
    add(
      item(
        kind,
        p.x,
        p.y,
        kind === 'pin' ? 80 : kind === 'rink' ? 320 : 180,
        kind === 'pin' ? '여기에 메모' : '',
      ),
    )
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 || !e.isPrimary || gesture.current) return
    const start = position(e.clientX, e.clientY)
    if (tool !== 'move' && tool !== 'path') return place(tool, start)
    const path = tool === 'path'
    if (path && plan.paths.length >= 100) return notify('길은 최대 100개까지 그릴 수 있어요.')
    const index = path ? -1 : hit(plan, start)
    select(index)
    if (!path && index < 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    gesture.current = { id: e.pointerId, index, start, before: plan, path }
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const p = position(e.clientX, e.clientY)
    const { before, start, index } = g
    if (g.path) {
      const line = plan.paths[before.paths.length] ?? [start]
      const last = line.at(-1)!
      if (line.length < 500 && Math.hypot(p.x - last.x, p.y - last.y) > 12)
        set({ ...before, paths: [...before.paths, [...line, p]] })
    } else {
      const items = before.items.slice(),
        i = items[index]
      items[index] = {
        ...i,
        x: clamp(i.x + p.x - start.x, width),
        y: clamp(i.y + p.y - start.y, height),
      }
      set({ ...before, items })
    }
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    if (e.type === 'pointercancel') set(g.before)
    else if (plan !== g.before) commit(plan, g.before)
  }
  async function open(f: File) {
    try {
      if (f.size > 2000000) throw Error()
      replace(parsePlan(await f.text()))
      notify('시안을 불러왔어요. 실행 취소로 이전 시안에 돌아갈 수 있어요.')
    } catch {
      notify('맵 메이커에서 저장한 JSON 파일을 선택해 주세요.')
    }
  }
  function image() {
    const node = document.createElement('canvas')
    node.width = width
    node.height = height + (plan.brief.length > 250 ? 368 : 260)
    const ctx = node.getContext('2d')!
    paint(ctx, plan)
    ctx.fillStyle = '#123e40'
    ctx.fillRect(0, height, width, node.height - height)
    ctx.fillStyle = '#ffdc97'
    ctx.font = '38px Jua'
    ctx.fillText(
      name + '  /  ' + themeName(plan) + '  /  ' + grounds[plan.ground],
      44,
      height + 57,
      width - 88,
    )
    ctx.fillStyle = 'white'
    ctx.font = plan.brief.length > 250 ? '22px Jua' : '25px Jua'
    let line = '',
      row = 0
    for (const char of plan.brief.replace(/\s+/g, ' ')) {
      if (ctx.measureText(line + char).width > width - 88) {
        ctx.fillText(line, 44, height + 99 + row++ * 31)
        line = ''
      }
      line += char
    }
    ctx.fillText(line, 44, height + 99 + row * 31)
    node.toBlob((blob) =>
      blob ? download(blob, name + '.png') : notify('이미지를 만들지 못했어요.'),
    )
  }
  const hint =
    tool === 'move'
      ? '소품을 끌어 옮기거나 선택해서 크기와 메모를 수정하세요.'
      : tool === 'path'
        ? '지도를 따라 드래그해서 길을 그리세요.'
        : tool === 'pin'
          ? '메모를 남길 위치를 누르세요.'
          : pieceName(tool, season) + ' 배치 · 원하는 위치를 누르세요.'
  return (
    <main
      className="maker"
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
        if (e.key === 'Escape') pick('move')
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault()
          remove()
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          travel(!e.shiftKey)
        }
      }}
    >
      <header>
        {location.protocol !== 'file:' && (
          <a href="./#common" title="마을로 돌아가기">
            <ArrowLeft />
            마을
          </a>
        )}
        <h1>
          <Snowflake />맵 메이커
        </h1>
        <small>{saved ? '이 기기에 자동 저장' : '저장 불가 · JSON으로 저장하세요'}</small>
        <button onClick={() => file.current?.click()}>
          <Upload />
          불러오기
        </button>
        <input
          hidden
          type="file"
          accept=".json"
          ref={file}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void open(f)
            e.target.value = ''
          }}
        />
        <button
          onClick={() =>
            download(new Blob([JSON.stringify(plan)], { type: 'application/json' }), name + '.json')
          }
        >
          JSON 저장
        </button>
        <button className="primary" disabled={ready !== theme || error} onClick={image}>
          <Download />
          PNG 저장
        </button>
      </header>
      <section className="studio">
        <aside className="library">
          <h2>
            소품함 <small>{Object.keys(pieces).length}종</small>
          </h2>
          <div>
            {(Object.keys(pieces) as Piece[]).map((k) => (
              <button
                key={k}
                aria-pressed={tool === k}
                onClick={() => pick(tool === k ? 'move' : k)}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/plain', k)}
              >
                <img draggable={false} src={source(k, plan)} alt="" />
                {pieceName(k, season)}
              </button>
            ))}
          </div>
        </aside>
        <section className="workspace">
          <div className="toolbar">
            {tools.map(([id, text, Icon]) => (
              <button key={id} aria-pressed={tool === id} onClick={() => pick(id)}>
                <Icon />
                {text}
              </button>
            ))}
            <button
              aria-label="격자"
              title="격자"
              aria-pressed={grid}
              onClick={() => toggle(!grid)}
            >
              <Grid3X3 />
            </button>
            <button
              aria-label="실행 취소"
              title="실행 취소"
              disabled={!history.past.length}
              onClick={() => travel(true)}
            >
              <Undo2 />
            </button>
            <button
              aria-label="다시 실행"
              title="다시 실행"
              disabled={!history.future.length}
              onClick={() => travel(false)}
            >
              <Redo2 />
            </button>
          </div>
          <canvas
            width={width}
            height={height}
            tabIndex={0}
            data-tool={tool}
            ref={canvas}
            aria-label="광장 배치도"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const key = e.dataTransfer.getData('text/plain')
              if (Object.hasOwn(pieces, key)) place(key as Piece, position(e.clientX, e.clientY))
            }}
          />
          <div className="hint" role="status">
            {error ? '이미지 로드 실패 · 새로고침해 주세요.' : message || hint}
          </div>
          {current && (
            <div className="inspect">
              <strong>{current.kind === 'pin' ? '메모' : pieceName(current.kind, season)}</strong>
              <input
                ref={label}
                aria-label="위치 메모"
                maxLength={30}
                placeholder="위치 메모"
                value={current.label}
                onChange={(e) => update({ label: e.target.value })}
              />
              {current.kind !== 'pin' && (
                <>
                  <button
                    title="소품 크게 보기"
                    aria-label="소품 크게 보기"
                    onClick={() => detail.current?.showModal()}
                  >
                    <ZoomIn />
                  </button>
                  <dialog className="detail" ref={detail} onClick={() => detail.current?.close()}>
                    <img alt={pieceName(current.kind, season)} src={source(current.kind, plan)} />
                    <button>닫기</button>
                  </dialog>
                  <input
                    aria-label="소품 크기"
                    type="range"
                    min={60}
                    max={480}
                    step={10}
                    value={current.size}
                    onChange={(e) => update({ size: +e.target.value })}
                  />
                  <button
                    aria-label="좌우 반전"
                    title="좌우 반전"
                    onClick={() => update({ flip: !current.flip })}
                  >
                    <FlipHorizontal2 />
                  </button>
                </>
              )}
              <button
                aria-label="복제"
                title="복제"
                onClick={() =>
                  add({ ...current, x: current.x + (current.x > width - 100 ? -96 : 96) })
                }
              >
                <Copy />
              </button>
              <button aria-label="삭제" title="삭제" onClick={remove}>
                <Trash2 />
              </button>
            </div>
          )}
          {tool === 'path' && (
            <button
              disabled={!plan.paths.length}
              onClick={() => commit({ ...plan, paths: plan.paths.slice(0, -1) })}
            >
              마지막 길 지우기
            </button>
          )}
        </section>
        <aside className="instructions">
          <h2>광장 기획</h2>
          <label>
            시안 이름
            <input
              maxLength={40}
              value={plan.title}
              onChange={(e) => commit({ ...plan, title: e.target.value })}
            />
          </label>
          <div className="themes">
            <label>
              계절
              <select
                value={season}
                onChange={(e) => commit({ ...plan, season: e.target.value as Plan['season'] })}
              >
                {Object.entries(seasons).map(([key, title]) => (
                  <option key={key} value={key}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              기념일
              <select
                value={event}
                onChange={(e) => commit({ ...plan, event: e.target.value as Plan['event'] })}
              >
                {Object.entries(events).map(([key, title]) => (
                  <option key={key} value={key}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            배경
            <select
              value={plan.ground}
              onChange={(e) => commit({ ...plan, ground: e.target.value as Plan['ground'] })}
            >
              {Object.entries(grounds).map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          {ground !== 'blank' && (
            <small>기존 마을 배경은 겨울 이미지예요. 계절은 배치한 소품에 적용돼요.</small>
          )}
          {!plan.items.some((i) => i.kind === 'festival' || i.kind === 'arch') && (
            <small>기념 조형물이나 기념 아치를 놓으면 기념일을 바꿀 때 함께 바뀌어요.</small>
          )}
          <label>
            만들고 싶은 분위기와 동선
            <textarea
              rows={5}
              maxLength={400}
              placeholder="예) 입구에서 시계탑까지 여럿이 걸을 수 있게 넓게 비워 줘."
              value={plan.brief}
              onChange={(e) => commit({ ...plan, brief: e.target.value })}
            />
          </label>
          <button
            className="share"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(briefText(plan))
                notify('기획안을 복사했어요.')
              } catch {
                showBrief(true)
              }
            }}
          >
            <Copy />
            기획안 복사
          </button>
          {briefOpen && (
            <textarea
              aria-label="기획안"
              readOnly
              onFocus={(e) => e.target.select()}
              value={briefText(plan)}
            />
          )}
          <p>
            팀에 보여줄 땐 PNG를, 이어서 편집할 땐 JSON을 보내세요. 시안은 실제 마을에 자동 적용되지
            않아요.
          </p>
          <div>
            <button onClick={() => replace({ ...empty(), season, event })}>새 시안</button>
            <button onClick={() => replace(sample())}>예시 열기</button>
          </div>
        </aside>
      </section>
    </main>
  )
}

import { useEffect, useState } from 'react'

type Game = 'camp' | 'snow' | 'snow2' | 'snow3'
type Row = { name: string; score: number; mine: boolean }
let player = ''
function key(game: Game) {
  // Older snow bests included both field and two-tier runs.
  return 'post.best.' + (game === 'snow' ? 'snow-field' : game)
}
export function best(game: Game) {
  try {
    const value = localStorage.getItem(key(game))
    if (value !== null && Number.isSafeInteger(Number(value))) return Number(value)
  } catch {
    /* Session only. */
  }
  return null
}
const pending: Partial<Record<Game, Promise<Row[]>>> = {}
async function request(game: Game, score?: number): Promise<Row[]> {
  if (!location.protocol.startsWith('http')) throw Error()
  if (!player) {
    player = crypto.randomUUID()
    try {
      const saved = localStorage.getItem('post.player')
      if (saved && /^[a-f0-9-]{36}$/.test(saved)) player = saved
      else localStorage.setItem('post.player', player)
    } catch {
      // The in-memory identity still lets this tab participate.
    }
  }
  const headers: Record<string, string> = { 'x-player': player }
  if (score !== undefined) headers['x-score'] = String(score)
  const res = await fetch('/api/scores?game=' + game, {
    method: score === undefined ? 'GET' : 'POST',
    headers,
    signal: AbortSignal.timeout(5000),
  })
  if (!res.ok) throw Error()
  const rows = await res.json()
  if (!Array.isArray(rows)) throw Error()
  return rows
}
export function submit(game: Game, score: number) {
  try {
    localStorage.setItem(key(game), String(Math.min(best(game) ?? score, score)))
  } catch {
    /* No local storage. */
  }
  const post = request(game, score)
  pending[game] = post
  const clear = () => {
    if (pending[game] === post) delete pending[game]
  }
  void post.then(clear, clear)
}

export function Ranking({ game }: { game: Game }) {
  const [rows, set] = useState<Row[] | null>()
  const personal = best(game)
  useEffect(() => {
    let active = true
    void (pending[game] || request(game)).then(
      (data) => {
        if (active) set(data)
      },
      () => {
        if (active) set(null)
      },
    )
    return () => {
      active = false
    }
  }, [game])
  const format = (n: number) => (game === 'camp' ? n + ' ms' : (n / 1000).toFixed(3) + '초')
  return (
    <div className="rankings">
      <p className="v-note">
        {game === 'camp'
          ? '3.300초와의 차이가 작을수록 높은 순위예요.'
          : game === 'snow'
            ? '들판에서 밑동부터 머리까지 쌓은 시간이 짧을수록 좋아요.'
            : '작은 눈을 모두 모아 완성한 시간이 짧을수록 좋아요.'}
        <br />
        {personal !== null && '내 최고 기록 · ' + format(personal)}
      </p>
      {rows === undefined
        ? '불러오는 중…'
        : rows === null
          ? '서버에 연결하지 못했어요.'
          : !rows.length
            ? '첫 기록에 도전해 보세요.'
            : rows.map((row, i) => (
                <div key={i} className={row.mine ? 'mine' : ''}>
                  <span>
                    {rows.findIndex((r) => r.score === row.score) + 1}위　{row.name}
                    {row.mine ? ' (나)' : ''}
                  </span>
                  <span>{format(row.score)}</span>
                </div>
              ))}
      <small>이 서버의 상위 10명 · 서버 재시작 시 초기화</small>
    </div>
  )
}

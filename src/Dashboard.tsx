import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  client,
  currentGoogleUser,
  onAccountChange,
  requireGoogle,
  signOutGoogle,
} from './christmas/google'
import { authorization } from './christmas/pairing'
import './dashboard.css'

document.title = 'X-AUNA · 운영실'
const rooms = [
  '재회',
  '짝사랑',
  '연락',
  '마음 정리',
  '행운',
  '금전운',
  '숙면',
  '자존감',
  '휴게실',
  '엽서 공간',
  '옥상 족욕탕',
  '편백나무',
  '아이스',
  '대청',
]
const labels = { reunion: '재회', crush: '썸', future: '미래의 X' }
type Match = { registered: number; matched: number; pairs: number; rate: number | null }
type Sample = {
  at: number
  population: { total: number; together: number[]; alone: number[] } | null
  stats: Record<keyof typeof labels, Match>
}
const demo = import.meta.env.DEV && new URLSearchParams(location.search).has('demo')
function example(): Sample {
  const together = [11, 9, 4, 3, 5, 2, 6, 2, 8, 5, 6, 9, 7, 23]
  const alone = [3, 2, 1, 2, 0, 1, 4, 1, 2, 1, 0, 3, 2, 2]
  return {
    at: Date.now(),
    population: { together, alone, total: [...together, ...alone].reduce((a, b) => a + b) },
    stats: {
      reunion: { registered: 80, matched: 20, pairs: 10, rate: 25 },
      crush: { registered: 125, matched: 40, pairs: 20, rate: 32 },
      future: { registered: 150, matched: 69, pairs: 39, rate: 46 },
    },
  }
}

function Monitor({ data, history }: { data: Sample; history: number[] }) {
  const [sort, setSort] = useState(true)
  const p = data.population
  const total = p?.total
  const rows = rooms.map((name, i) => {
    const group = p?.together[i] ?? 0,
      solo = p?.alone[i] ?? 0
    return { name, group, solo, count: group + solo }
  })
  const max = Math.max(1, ...rows.map((r) => r.count))
  if (sort) rows.sort((a, b) => b.count - a.count)
  const peak = Math.max(1, ...history)
  const points = history
    .map((v, i) => (i * 440) / Math.max(1, history.length - 1) + ',' + (85 - (v * 75) / peak))
    .join(' ')
  const pairs = Object.values(data.stats).reduce((n, item) => n + item.pairs, 0)
  const alone = p?.alone.reduce((a, b) => a + b, 0)
  return (
    <>
      <div className="topline">
        <h1>지금 싸우나는</h1>
        <span className="status">
          {demo ? '미리보기 · 예시 데이터' : p ? '실시간' : '실시간 연결 대기'}　
          {new Date(data.at).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false })} KST
        </span>
      </div>
      <section className="summary">
        <article className="hero">
          <h2>현재 동시 접속</h2>
          <b>
            {total ?? '–'} <small>탭</small>
          </b>
          <p>{p ? '함께 ' + (p.total - alone!) + '　·　혼자 ' + alone : '서버를 연결하고 있어요'}</p>
          <img src="/sauna/mascot.svg" alt="" />
        </article>
        <article>
          <h2>
            접속 추이 <small>최근 10분</small>
          </h2>
          {history.length > 1 ? (
            <svg viewBox="0 0 440 92" height="76" width="100%" role="img" aria-label="접속 추이">
              <polygon points={'0,90 ' + points + ' 440,90'} fill="#e2f2e7" />
              <polyline
                points={points}
                fill="none"
                stroke="#15755b"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <p className="waiting">두 번째 집계를 기다리고 있어요</p>
          )}
          <p>표시 구간　·　최대 {history.length ? Math.max(...history) : '–'}탭</p>
        </article>
        <article>
          <h2>서로 수락한 인연</h2>
          <b>
            {pairs} <small>쌍</small>
          </b>
          <p>세 서비스에서 열린 대화 합계</p>
        </article>
      </section>
      <div className="details">
        <article>
          <div className="topline">
            <h2>공간별 접속</h2>
            <button onClick={() => setSort(!sort)}>{sort ? '인원순' : '기본순'} ↕</button>
          </div>
          <div className="legend">
            <span>함께 쉬기</span>
            <span>혼자 쉬기</span>
          </div>
          {!p ? (
            <p>접속 현황을 기다리고 있어요.</p>
          ) : (
            rows.map((r) => (
              <div key={r.name} className="room" title={'함께 ' + r.group + ' · 혼자 ' + r.solo}>
                <span>{r.name}</span>
                <svg
                  width="100%"
                  height="12"
                  viewBox={'0 0 ' + max + ' 12'}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={'함께 ' + r.group + ' 혼자 ' + r.solo}
                >
                  <rect width={r.group} height="12" fill="#217861" />
                  <rect x={r.group} width={r.solo} height="12" fill="#f1ab62" />
                </svg>
                <strong>{r.count}</strong>
              </div>
            ))
          )}
          <p>접속한 게임 탭마다 1건이에요. 운영실과 입장 전 화면은 제외해요.</p>
        </article>
        <article>
          <h2>매칭 성사율</h2>
          <p>유효 등록자 중 서로 수락해 대화가 열린 사람의 비율</p>
          {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => {
            const { rate, pairs, matched, registered } = data.stats[k]
            return (
              <section className="match" key={k}>
                <div className="topline">
                  <h3>{labels[k]}</h3>
                  <strong>{rate === null ? '등록 전' : rate + '%'}</strong>
                </div>
                <progress value={rate ?? 0} max="100" />
                <div className="topline">
                  <span>
                    등록 {registered}명　·　성사 {matched}명
                  </span>
                  <span>{pairs}쌍</span>
                </div>
              </section>
            )
          })}
          <p>
            여러 명과 연결돼도 서비스별로 한 번만 세요. 탈퇴·기간 만료·일시정지에 따라 달라질 수 있어요.
          </p>
        </article>
      </div>
      <footer>
        접속 현황 3초마다 갱신　·　매칭 30초마다 갱신　·　개인 정보와 대화 내용은 표시하지 않아요.
      </footer>
    </>
  )
}

function Dashboard() {
  const [owner, setOwner] = useState<string | null>(null)
  const [data, setData] = useState<Sample | null>(null)
  const [history, setHistory] = useState<number[]>([])
  const [message, setMessage] = useState(
    client ? '공용 Google 계정으로 들어와 주세요.' : '이 환경에는 Google 로그인이 연결되지 않았어요.',
  )
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (demo) {
      setData(example())
      setHistory([52, 49, 67, 65, 81, 76, 97, 90, 115, 100, 109, example().population!.total])
      return
    }
    const unsubscribe = onAccountChange(setOwner)
    void currentGoogleUser()
      .then(setOwner)
      .catch(() => setMessage('로그인을 다시 확인해 주세요.'))
    return unsubscribe
  }, [])
  useEffect(() => {
    if (demo) return
    setData(null)
    setHistory([])
    if (!owner) return
    setMessage('운영 권한과 집계를 확인하고 있어요.')
    const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/sauna?dashboard')
    let alive = true
    let last = Date.now()
    async function refresh() {
      if (!owner || ws.readyState !== 1) return
      try {
        const token = await authorization(owner)
        if (alive && ws.readyState === 1) ws.send(token)
      } catch {
        ws.close(4001)
      }
    }
    ws.onopen = refresh
    const timer = setInterval(refresh, 30000)
    const stale = setInterval(() => {
      if (Date.now() - last > 15000) ws.close(4002)
    }, 3000)
    ws.onmessage = (event) => {
      if (!alive) return
      const sample: Sample = JSON.parse(event.data)
      last = Date.now()
      setData(sample)
      const pop = sample.population
      setHistory((old) => (pop ? [...old.slice(-199), pop.total] : []))
    }
    ws.onclose = (event) => {
      clearInterval(timer)
      clearInterval(stale)
      if (!alive) return
      setData(null)
      setMessage(
        event.code === 4403
          ? '운영 권한이 없어요. 공용 Google 계정을 확인해 주세요.'
          : event.code === 4503
            ? '집계 서버 연결과 DB 설정을 확인해 주세요.'
            : '연결이 끊겼어요. 다시 연결해 주세요.',
      )
    }
    return () => {
      alive = false
      clearInterval(timer)
      clearInterval(stale)
      ws.close()
    }
  }, [owner, retry])
  return (
    <main>
      <header>
        <img src="/sauna/mascot.svg" alt="" />
        X-AUNA <span>운영실</span>
        {owner && (
          <button
            onClick={() =>
              void signOutGoogle()
                .then(() => {
                  setOwner(null)
                  setMessage('로그아웃했어요.')
                })
                .catch(() => setMessage('로그아웃을 다시 시도해 주세요.'))
            }
          >
            로그아웃
          </button>
        )}
      </header>
      {data && (demo || owner) ? (
        <Monitor data={data} history={history} />
      ) : (
        <article className="login">
          <img src="/sauna/mascot.svg" alt="" />
          <h1>싸우나 운영실</h1>
          <p role="status">{message}</p>
          {owner ? (
            <button onClick={() => setRetry((n) => n + 1)}>다시 연결</button>
          ) : (
            <button
              disabled={!client}
              onClick={() =>
                void requireGoogle()
                  .then(setOwner)
                  .catch(() => setMessage('Google 로그인과 팝업 허용을 확인해 주세요.'))
              }
            >
              Google로 로그인
            </button>
          )}
          <a href="/">싸우나로 돌아가기</a>
        </article>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Dashboard />)

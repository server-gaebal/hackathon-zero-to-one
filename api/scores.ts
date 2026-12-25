import { createHash, randomUUID } from 'node:crypto'
import { get, put } from '@vercel/blob'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { clientIp, perMinute } from '../server/request-limits.js'

const retryRequest = perMinute(240)
const retryPost = perMinute(120)
const retryPlayer = perMinute(20)

function limited(res: ServerResponse, seconds: number) {
  res.setHeader('Retry-After', seconds)
  res.writeHead(429).end()
}

// Like plaza rooms, these casual leaderboards live for one server instance.
type Row = { player: string; name: string; score: number }
const boards: Record<'camp' | 'snow' | 'snow3', Row[]> = { camp: [], snow: [], snow3: [] }
export function scores(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store')
  const ip = clientIp(req)
  const retry = retryRequest(ip) || (req.method === 'POST' && retryPost(ip))
  if (retry) return limited(res, retry)
  const game = new URL(req.url || '/', 'http://localhost').searchParams.get('game')
  const player = req.headers['x-player']
  if (game === 'egg') return eggScores(req, res, player)
  if (
    (game !== 'camp' && game !== 'snow' && game !== 'snow3') ||
    typeof player !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(player)
  ) {
    res.writeHead(400).end()
    return
  }
  const rows = boards[game]
  if (req.method === 'POST') {
    const raw = req.headers['x-score']
    const score = typeof raw === 'string' && /^\d{1,8}$/.test(raw) ? Number(raw) : NaN
    if (
      !Number.isSafeInteger(score) ||
      score < (game === 'camp' ? 0 : 1) ||
      score > (game === 'camp' ? 3300 : 86400000)
    ) {
      res.writeHead(400).end()
      return
    }
    const wait = retryPlayer(player)
    if (wait) return limited(res, wait)
    const old = rows.find((row) => row.player === player)
    if (old) old.score = Math.min(score, old.score)
    else rows.push({ player, score, name: '친구 ' + randomUUID().slice(0, 4).toUpperCase() })
    rows.sort((a, b) => a.score - b.score)
    if (rows.length > 10) rows.pop()
  } else if (req.method !== 'GET') {
    res.writeHead(405).end()
    return
  }
  res.setHeader('Content-Type', 'application/json')
  res.end(
    JSON.stringify(
      rows.map((row) => ({ name: row.name, score: row.score, mine: row.player === player })),
    ),
  )
}

type EggRow = { owner: string; name: string; score: number; elapsed: number; created: number }
let localEgg: EggRow[] = []
const eggUuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
const eggPoints = new Set([210, 240, 270, 300])
const eggLimit = 1000

// Accuracy is the primary ranking criterion; time breaks a tie.
function orderEgg(a: EggRow, b: EggRow) {
  return b.score - a.score || a.elapsed - b.elapsed || a.created - b.created
}
function recordEgg(rows: EggRow[], candidate: EggRow) {
  const old = rows.find((row) => row.owner === candidate.owner)
  if (old && orderEgg(old, candidate) <= 0) return rows
  return [...rows.filter((row) => row.owner !== candidate.owner), candidate]
    .sort(orderEgg)
    .slice(0, eggLimit)
}
function eggView(rows: EggRow[], owner: string) {
  const publicRow = (row: EggRow, index: number) => ({
    rank: index + 1,
    name: row.name,
    score: row.score,
    elapsed: row.elapsed,
    mine: row.owner === owner,
  })
  const index = rows.findIndex((row) => row.owner === owner)
  return {
    rows: rows.slice(0, 20).map(publicRow),
    mine: index < 0 ? null : publicRow(rows[index], index),
  }
}
async function eggBoard(owner: string, candidate?: EggRow) {
  const remote = !!(process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
  if (!remote) {
    if (candidate) localEgg = recordEgg(localEgg, candidate)
    return eggView(localEgg, owner)
  }
  const path = 'sauna/' + (process.env.VERCEL_ENV || 'local') + '/egg-rank-v1.json'
  // Conditional writes protect simultaneous players from dropping each other's records.
  for (let attempt = 0; attempt < 3; attempt++) {
    const data = await get(path, { access: 'private', useCache: false })
    if (data && data.statusCode !== 200) throw new Error('Read failed')
    const rows: EggRow[] = data ? JSON.parse(await new Response(data.stream).text()) : []
    if (!candidate) return eggView(rows, owner)
    const updated = recordEgg(rows, candidate)
    if (updated === rows) return eggView(rows, owner)
    try {
      await put(path, JSON.stringify(updated), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: !!data,
        ifMatch: data?.blob.etag,
      })
      return eggView(updated, owner)
    } catch {
      if (attempt === 2) throw new Error('Write failed')
    }
  }
  throw new Error('Write failed')
}
async function eggScores(req: IncomingMessage, res: ServerResponse, player: unknown) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (typeof player !== 'string' || !eggUuid.test(player)) {
    res.writeHead(400).end(JSON.stringify({ error: '참가자 번호를 확인해 주세요.' }))
    return
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.writeHead(405).end()
    return
  }
  const owner = createHash('sha256').update('egg:' + player.toLowerCase()).digest('hex')
  let candidate: EggRow | undefined
  if (req.method === 'POST') {
    const rawScore = req.headers['x-score']
    const rawTime = req.headers['x-elapsed']
    const score = typeof rawScore === 'string' && /^\d{3}$/.test(rawScore) ? Number(rawScore) : NaN
    const elapsed = typeof rawTime === 'string' && /^\d{1,7}$/.test(rawTime) ? Number(rawTime) : NaN
    if (!eggPoints.has(score) || !Number.isSafeInteger(elapsed) || elapsed < 1200 || elapsed > 3600000) {
      res.writeHead(400).end(JSON.stringify({ error: '완깐 기록을 확인해 주세요.' }))
      return
    }
    const wait = retryPlayer(owner)
    if (wait) return limited(res, wait)
    candidate = { owner, name: '양머리 ' + owner.slice(0, 6).toUpperCase(), score, elapsed, created: Date.now() }
  }
  try {
    res.end(JSON.stringify(await eggBoard(owner, candidate)))
  } catch {
    res.writeHead(503).end(JSON.stringify({ error: '랭킹을 저장하거나 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' }))
  }
}

export default scores

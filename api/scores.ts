import { randomUUID } from 'node:crypto'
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
const boards: Record<'camp' | 'snow' | 'snow2' | 'snow3', Row[]> = { camp: [], snow: [], snow2: [], snow3: [] }
export function scores(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store')
  const ip = clientIp(req)
  const retry = retryRequest(ip) || (req.method === 'POST' && retryPost(ip))
  if (retry) return limited(res, retry)
  const game = new URL(req.url || '/', 'http://localhost').searchParams.get('game')
  const player = req.headers['x-player']
  if (
    (game !== 'camp' && game !== 'snow' && game !== 'snow2' && game !== 'snow3') ||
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
export default scores

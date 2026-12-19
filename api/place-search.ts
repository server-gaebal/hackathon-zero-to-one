import type { IncomingMessage, ServerResponse } from 'node:http'
import { clientIp, perMinute } from '../server/request-limits.js'
import { searchPlaces } from '../server/place-search.js'

type Request = IncomingMessage & { body?: unknown }
const limit = perMinute(12)
let running = 0

async function readQuery(req: Request) {
  if (Number(req.headers['content-length']) > 1024) return
  let body = req.body
  if (body === undefined) {
    const chunks = []
    let length = 0
    for await (const chunk of req) {
      length += chunk.length
      if (length > 1024) return
      chunks.push(chunk)
    }
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  }
  if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 || !('query' in body)
    || typeof body.query !== 'string' || body.query.length > 320) return
  const text = body.query.normalize('NFKC').trim().replace(/\s+/gu, ' ')
  const size = Array.from(text).length
  if (size >= 2 && size <= 80 && /[\p{L}\p{N}]/u.test(text)) return text
}

export default async function handler(req: Request, res: ServerResponse) {
  const send = (code: number, suggestions: string[] = []) => {
    res.writeHead(code, { 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ suggestions }))
  }
  if (req.method !== 'POST') return send(405)
  const protocol = process.env.VERCEL === '1' ? 'https://' : 'http://'
  if (req.headers.origin !== protocol + req.headers.host) return send(403)
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415)
  const retry = limit(clientIp(req))
  if (retry) {
    res.setHeader('Retry-After', String(retry))
    return send(429)
  }
  const query = await readQuery(req).catch(() => undefined)
  if (!query) return send(400)
  if (running >= 4) {
    res.setHeader('Retry-After', '2')
    return send(429)
  }
  running++
  try {
    send(200, await searchPlaces(query))
  } catch {
    send(503)
  } finally {
    running--
  }
}

import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { clientIp, perMinute } from '../server/request-limits.js'
import { checkVoice, bytes, isRecording } from '../server/carol-check.js'
import { paymentsReady, order } from '../server/carol-orders.js'
import {
  available,
  createRoom,
  findRoom,
  getTrack,
  publish,
  randomRoom,
  removeTrack,
  reserveCheck,
  status,
} from '../server/carol-store.js'

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
const writeLimit = perMinute(18)
const inspectionLimit = perMinute(5)
const pending = new Set<string>()
type Req = IncomingMessage & { body?: unknown }

async function body(req: Req, max: number) {
  if (req.body !== undefined) {
    const data = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body))
    return data.length <= max ? data : null
  }
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > max) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

export default async function carol(req: Req, res: ServerResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  function send(code: number, data: object | string) {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(typeof data === 'string' ? { error: data } : data))
  }
  try {
    const method = req.method
    const post = method === 'POST'
    const secure = process.env.VERCEL === '1'
    const origin = (secure ? 'https://' : 'http://') + req.headers.host
    if (method !== 'GET' && !post && method !== 'DELETE') return send(405, '지원하지 않는 요청이에요.')
    if (method !== 'GET' && req.headers.origin !== origin)
      return send(403, '모닥불에서 다시 시도해 주세요.')
    const ip = clientIp(req)
    if (method !== 'GET' && writeLimit(ip)) return send(429, '잠시 후 다시 시도해 주세요.')
    const cookie = req.headers.cookie?.match(/(?:^|; *)carol_singer=([^;]+)/)?.[1]
    const owner = cookie && uuid.test(cookie) ? cookie : randomUUID()
    if (owner !== cookie || post)
      res.setHeader(
        'Set-Cookie',
        'carol_singer=' +
          owner +
          '; Path=/api/carol; HttpOnly; SameSite=Lax; Max-Age=86400' +
          (secure ? '; Secure' : ''),
      )
    const path = new URL(req.url ?? '/', origin).searchParams.get('path') ?? ''
    if (method === 'GET' && path === 'config')
      return send(200, { price: 990, paymentReady: paymentsReady() })
    if (post && ['friends', 'public', 'orders/confirm', 'orders/cancel'].includes(path)) {
      let info: unknown
      if (path.startsWith('orders/')) {
        try {
          info = JSON.parse((await body(req, 4096))?.toString() ?? '')
        } catch {
          return send(400, '주문 정보를 확인해 주세요.')
        }
      }
      const charge = await order(path, owner, String(req.headers['x-room-price'] ?? ''), info)
      return send(charge.status, charge.body)
    }
    if (post && path === 'random') {
      const id = await randomRoom(owner)
      return id ? send(200, { id }) : send(404, '지금 참여할 수 있는 공개 모닥불이 없어요.')
    }
    if (post && path === 'rehearsal') {
      const id = randomUUID()
      await createRoom(id, 'rehearsal', owner)
      return send(200, { id })
    }
    const [id, track, ...tail] = path.split('/')
    const missing = '이 모닥불에 들어갈 수 없어요. 다른 모닥불을 선택해 주세요.'
    if (
      !uuid.test(id) ||
      tail.length ||
      (track !== undefined && (!uuid.test(track) || method !== 'GET'))
    )
      return send(404, missing)
    const room = await findRoom(id, owner)
    if (!room) return send(404, missing)
    if (track) {
      const audio = await getTrack(room, track)
      if (!audio) return send(404, missing)
      res.writeHead(200, { 'Content-Type': 'audio/wav' })
      res.end(audio)
      return
    }
    if (method === 'DELETE') await removeTrack(room, owner)
    if (!post) return send(200, status(room, owner))
    const conflict = '이미 참여했거나 자리가 바뀌었어요. 방을 다시 확인해 주세요.'
    if (!available(room, owner) || pending.has(owner)) return send(409, conflict)
    if (req.headers['content-type'] !== 'application/octet-stream')
      return send(415, '녹음 형식을 확인해 주세요.')
    const wav = await body(req, bytes)
    if (!wav || !isRecording(wav)) return send(422, '40초 동안 목소리가 들리도록 다시 불러 주세요.')
    const key = process.env.MERRY_CAROL_OPENAI_KEY?.trim()
    if (!key) return send(503, '지금은 음성 검수를 이용할 수 없어요.')
    if (pending.has(owner)) return send(409, conflict)
    if (inspectionLimit(ip)) return send(429, '검수 요청이 많아요. 잠시 후 다시 시도해 주세요.')
    pending.add(owner)
    try {
      if (!(await reserveCheck())) return send(429, '오늘의 검수 가능 횟수를 모두 사용했어요.')
      const verdict = await checkVoice(wav, key)
      if (verdict === 'unsafe')
        return send(422, '합창에 넣기 어려운 표현이 감지됐어요. 가사만 다시 불러 주세요.')
      if (verdict === 'lyrics')
        return send(422, '징글벨 가사를 확인하기 어려워요. 화면의 가사만 다시 불러 주세요.')
      const updated = await publish(id, owner, wav)
      if (!updated) return send(409, conflict)
      return send(200, updated)
    } finally {
      pending.delete(owner)
    }
  } catch {
    send(503, '지금은 모닥불 요청을 처리할 수 없어요. 잠시 후 다시 시도해 주세요.')
  }
}

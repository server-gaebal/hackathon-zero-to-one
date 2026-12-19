import { xMatchingEnabled } from '../src/config/x-matching.js'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { clientIp, perMinute } from '../server/request-limits.js'

const amount = 990
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const rateLimit = perMinute(30)
const payments = 'https://api.tosspayments.com/v1/payments'

function isResponse(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

async function request(url: string, headers: Record<string, string>, params?: object) {
  const response = await fetch(url, {
    method: params ? 'POST' : 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
    headers: { 'Content-Type': 'application/json', ...headers },
    body: params && JSON.stringify(params),
  })
  if (!response.ok) throw new Error('Request failed')
  return response.json()
}

export async function processPayment(token: string, body: Record<string, unknown>) {
  const {
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: key,
    SUPABASE_SERVICE_ROLE_KEY: admin,
    TOSS_CLIENT_KEY: clientKey,
    TOSS_SECRET_KEY: secret,
  } = process.env
  if (
    process.env.MERRY_ALERT_PAYMENTS !== 'true' ||
    process.env.VITE_MEMORY_MODE !== 'paired' ||
    process.env.VITE_MEMORY_MAIL !== 'true' ||
    !key ||
    !url ||
    !admin ||
    !clientKey ||
    !secret ||
    !/^(live|test)_ck_/.test(clientKey) ||
    !secret.startsWith(clientKey.slice(0, 5) + 'sk_')
  ) {
    throw new Error('Payments disabled')
  }
  const { owner, sealedAt, language, orderId, paymentKey } = body
  if (!/^Bearer [^\s]+$/.test(token) || typeof owner !== 'string' || !uuid.test(owner))
    throw new Error('Account required')
  const rpc = url + '/rest/v1/rpc/memory_alert_'
  const user = { apikey: key, Authorization: token }
  if (body.action === 'order') {
    if (!xMatchingEnabled) throw new Error('X matching unavailable')
    if (
      typeof sealedAt !== 'string' ||
      !Number.isFinite(Date.parse(sealedAt)) ||
      typeof language !== 'string' ||
      !['ko', 'en', 'ja'].includes(language)
    )
      throw new Error('Invalid order')
    const id = await request(rpc + 'order', user, {
      expected_owner: owner,
      expected_seal: sealedAt,
      language,
    })
    if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Order unavailable')
    return { orderId: id, clientKey, amount }
  }
  if (
    body.action !== 'confirm' ||
    body.amount !== amount ||
    typeof orderId !== 'string' ||
    !uuid.test(orderId) ||
    typeof paymentKey !== 'string' ||
    !/^[A-Za-z0-9_-]{1,200}$/.test(paymentKey) ||
    (await request(rpc + 'confirmable', user, { expected_owner: owner, order_id: orderId })) !== true
  ) {
    throw new Error('Invalid payment')
  }

  const auth = { Authorization: 'Basic ' + Buffer.from(secret + ':').toString('base64') }
  const result = await request(
    payments + '/confirm',
    { ...auth, 'Idempotency-Key': orderId },
    { orderId, paymentKey, amount },
  ).catch(() => request(payments + '/orders/' + orderId, auth))
  if (
    !isResponse(result) ||
    result.status !== 'DONE' ||
    result.currency !== 'KRW' ||
    result.orderId !== orderId ||
    result.paymentKey !== paymentKey ||
    result.totalAmount !== amount ||
    result.balanceAmount !== amount
  ) {
    throw new Error('Approval not verified')
  }

  // Only an explicit rejection means the letter can no longer be served.
  // A lost RPC response may already have committed. Retry the same order in that case.
  const settled = await request(
    rpc + 'settle',
    { apikey: admin, Authorization: 'Bearer ' + admin },
    { order_id: orderId, payer: owner, paid_amount: amount, payment_key: paymentKey },
  )
  if (settled === true) return { paid: true }
  if (settled === false) {
    const canceled = await request(
      payments + '/' + paymentKey + '/cancel',
      { ...auth, 'Idempotency-Key': 'cancel-' + orderId },
      { cancelReason: '매칭 알림을 등록할 수 없는 편지입니다.' },
    )
    if (
      isResponse(canceled) &&
      canceled.status === 'CANCELED' &&
      canceled.orderId === orderId &&
      canceled.paymentKey === paymentKey
    ) {
      return { paid: false, canceled: true }
    }
  }
  throw new Error('Settlement unconfirmed')
}

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  if (req.method !== 'POST') return res.writeHead(405).end()
  const wait = rateLimit(clientIp(req))
  if (wait) return res.writeHead(429, { 'Retry-After': wait }).end()
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return res.writeHead(415).end()
  try {
    let body = req.body
    if (body === undefined) {
      let json = ''
      for await (const chunk of req) {
        json += chunk
        if (json.length > 2048) return res.writeHead(413).end()
      }
      body = JSON.parse(json)
    }
    if (!body || typeof body !== 'object' || JSON.stringify(body).length > 2048)
      return res.writeHead(400).end()
    const result = await processPayment(req.headers.authorization || '', body as Record<string, unknown>)
    res.end(JSON.stringify(result))
  } catch {
    res.writeHead(400).end('{"error":"unconfirmed"}')
  }
}

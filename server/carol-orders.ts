import { createHash, randomUUID } from 'node:crypto'
import { createRoom, readJSON, writeJSON } from './carol-store.js'

const amount = 990
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
type Order = {
  kind: 'public' | 'friends'
  owner: string
  roomId: string
  expires: number
} & (
  | { state: 'pending' | 'cancelled' }
  | { state: 'confirming'; receipt: string; retryAt: number }
  | { state: 'confirmed'; receipt: string }
)

export function paymentsReady() {
  return (
    /^test_ck_[\w-]+$/.test(process.env.MERRY_TOSS_CLIENT_KEY ?? '') &&
    /^test_sk_[\w-]+$/.test(process.env.MERRY_TOSS_SECRET_KEY ?? '')
  )
}

async function approve(orderId: string, paymentKey: string) {
  const auth = Buffer.from(process.env.MERRY_TOSS_SECRET_KEY + ':').toString('base64')
  const response = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Basic ' + auth,
      'Idempotency-Key': orderId,
    },
    body: JSON.stringify({ orderId, paymentKey, amount }),
  })
  if (!response.ok) return false
  const payment = (await response.json()) as Record<string, unknown> | null
  return (
    payment?.status === 'DONE' &&
    payment.currency === 'KRW' &&
    payment.totalAmount === amount &&
    payment.balanceAmount === amount &&
    payment.paymentKey === paymentKey &&
    payment.orderId === orderId
  )
}

function error(status: number, message: string) {
  return { status, body: { error: message } }
}

export async function order(
  path: string,
  owner: string,
  priceHeader: string | undefined,
  body: unknown,
): Promise<{ status: number; body: object }> {
  if (!paymentsReady()) return error(402, '테스트 결제가 설정되지 않았어요.')
  if (path === 'friends' || path === 'public') {
    if (priceHeader !== String(amount)) return error(402, '방을 열려면 990원 결제가 필요해요.')
    const orderId = randomUUID()
    const data: Order = {
      owner,
      kind: path,
      roomId: randomUUID(),
      expires: Date.now() + 600000,
      state: 'pending',
    }
    await writeJSON('orders/' + orderId + '.json', data)
    return { status: 202, body: { orderId, amount, clientKey: process.env.MERRY_TOSS_CLIENT_KEY } }
  }
  if (path !== 'orders/cancel' && path !== 'orders/confirm')
    return error(404, '주문 경로가 잘못됐어요.')
  if (!body || typeof body !== 'object') return error(400, '주문 정보를 확인해 주세요.')
  const { orderId, paymentKey, amount: submitted } = body as Record<string, unknown>
  if (typeof orderId !== 'string' || !uuid.test(orderId))
    return error(400, '주문 번호를 확인해 주세요.')
  const key = 'orders/' + orderId + '.json'
  const record = await readJSON<Order>(key)
  const data = record?.value
  if (
    !record ||
    !data ||
    data.owner !== owner ||
    data.state === 'cancelled' ||
    (data.state !== 'confirmed' && Date.now() >= data.expires)
  ) {
    return error(404, '주문을 찾을 수 없거나 기한이 지났어요.')
  }
  const busy = error(409, '승인 중이거나 완료된 주문이에요.')
  if (path === 'orders/cancel') {
    if (data.state !== 'pending') return busy
    try {
      await writeJSON(key, { ...data, state: 'cancelled' }, record.etag)
      return { status: 200, body: { cancelled: true } }
    } catch {
      return busy
    }
  }
  if (
    submitted !== amount ||
    typeof paymentKey !== 'string' ||
    !/^[\w-]{1,200}$/.test(paymentKey)
  ) {
    return error(400, '결제 정보를 확인해 주세요.')
  }
  const receipt = createHash('sha256').update(paymentKey).digest('hex')
  if ('receipt' in data && data.receipt !== receipt) return busy
  const opened = { status: 200, body: { id: data.roomId } }
  if (data.state === 'confirmed') return opened
  if (data.state === 'confirming' && Date.now() < data.retryAt) return busy
  const retryAt = Date.now() + 30000
  try {
    await writeJSON(key, { ...data, state: 'confirming', receipt, retryAt }, record.etag)
  } catch {
    return busy
  }
  const claim = await readJSON<Order>(key)
  if (
    !claim ||
    claim.value.state !== 'confirming' ||
    claim.value.retryAt !== retryAt ||
    claim.value.receipt !== receipt
  )
    return busy
  try {
    if (!(await approve(orderId, paymentKey))) return error(502, '결제 승인을 확인하지 못했어요.')
    await createRoom(data.roomId, data.kind, owner)
    await writeJSON(key, { ...data, state: 'confirmed', receipt }, claim.etag)
    return opened
  } catch {
    return error(503, '30초 뒤에 같은 주문으로 다시 시도해 주세요.')
  }
}

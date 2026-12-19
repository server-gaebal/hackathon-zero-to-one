// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { order, paymentsReady } from '../../server/carol-orders'
import { createRoom } from '../../server/carol-store'

const blobs = new Map<string, { value: object; etag: string }>()
vi.mock('../../server/carol-store.js', () => ({
  createRoom: vi.fn(),
  readJSON: async (path: string) => structuredClone(blobs.get(path) ?? null),
  writeJSON: async (path: string, value: object, etag?: string) => {
    if (blobs.get(path)?.etag !== etag) throw new Error('Conflict')
    blobs.set(path, { value: structuredClone(value), etag: String(Number(etag ?? '0') + 1) })
  },
}))

const provider = vi.fn()
const owner = 'carol-host'
const paymentKey = 'mock-payment-key'
const start = (kind = 'friends', price = '990') => order(kind, owner, price, null)
const confirm = (orderId: string, amount = 990, user = owner, key = paymentKey) =>
  order('orders/confirm', user, undefined, { orderId, paymentKey: key, amount })
const cancel = (orderId: string) => order('orders/cancel', owner, undefined, { orderId })

async function checkout(kind = 'friends') {
  const { status, body } = await start(kind)
  expect(status).toBe(202)
  expect(body).toEqual({ orderId: expect.any(String), clientKey: 'test_ck_choir', amount: 990 })
  return (body as { orderId: string }).orderId
}
function approved(orderId: string) {
  return {
    orderId,
    paymentKey,
    status: 'DONE',
    currency: 'KRW',
    totalAmount: 990,
    balanceAmount: 990,
  }
}
beforeEach(() => {
  blobs.clear()
  provider.mockReset()
  vi.mocked(createRoom).mockReset()
  vi.stubGlobal('fetch', provider)
  vi.stubEnv('MERRY_TOSS_CLIENT_KEY', 'test_ck_choir')
  vi.stubEnv('MERRY_TOSS_SECRET_KEY', 'test_sk_choir')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('only allows dedicated test credentials and a 990 won price', async () => {
  expect(paymentsReady()).toBe(true)
  expect((await start('friends', '500')).status).toBe(402)
  for (const secret of ['', 'live_sk_choir']) {
    vi.stubEnv('MERRY_TOSS_SECRET_KEY', secret)
    expect(paymentsReady()).toBe(false)
    expect((await start('public')).status).toBe(402)
  }
  expect(provider).not.toHaveBeenCalled()
  expect(createRoom).not.toHaveBeenCalled()
})
it('rejects a wrong owner, tampered amount, cancelled order, and expired order before approval', async () => {
  vi.useFakeTimers()
  const id = await checkout()
  expect((await confirm(id, 990, 'visitor')).status).toBe(404)
  expect((await confirm(id, 1)).status).toBe(400)
  expect((await cancel(id)).status).toBe(200)
  expect((await confirm(id)).status).toBe(404)
  const expired = await checkout()
  vi.advanceTimersByTime(601000)
  expect((await confirm(expired)).status).toBe(404)
  expect(provider).not.toHaveBeenCalled()
  expect(createRoom).not.toHaveBeenCalled()
})
it('rejects a provider response for another amount', async () => {
  const id = await checkout()
  provider.mockResolvedValueOnce(Response.json({ ...approved(id), totalAmount: 1 }))
  expect((await confirm(id)).status).toBe(502)
  expect(createRoom).not.toHaveBeenCalled()
})
it.each(['public', 'friends'])(
  'opens a single %s room on concurrent and repeated approval',
  async (kind) => {
    const id = await checkout(kind)
    expect(createRoom).not.toHaveBeenCalled()
    provider.mockResolvedValueOnce(Response.json(approved(id)))
    const results = await Promise.all([confirm(id), confirm(id)])
    const settled = await confirm(id)
    expect(results).toContainEqual(settled)
    expect(settled).toEqual({ status: 200, body: { id: expect.any(String) } })
    const roomId = (settled.body as { id: string }).id
    expect(roomId).not.toBe(id)
    expect(createRoom).toHaveBeenCalledExactlyOnceWith(roomId, kind, owner)
    expect(provider).toHaveBeenCalledTimes(1)
    expect(provider.mock.calls[0][1].headers['Idempotency-Key']).toBe(id)
    expect((await confirm(id, 990, owner, 'other-key')).status).toBe(409)
    expect((await cancel(id)).status).toBe(409)
    expect(JSON.stringify([...blobs.values()])).not.toContain(paymentKey)
  },
)
it('uses the same transaction and room on retry after an interrupted creation', async () => {
  vi.useFakeTimers()
  const id = await checkout()
  provider.mockImplementation(async () => Response.json(approved(id)))
  vi.mocked(createRoom).mockRejectedValueOnce(new Error('storage unavailable'))
  expect((await confirm(id)).status).toBe(503)
  expect((await cancel(id)).status).toBe(409)
  vi.advanceTimersByTime(31000)
  expect((await confirm(id)).status).toBe(200)
  expect(vi.mocked(createRoom).mock.calls[0]).toEqual(vi.mocked(createRoom).mock.calls[1])
  for (const [, request] of provider.mock.calls) expect(request.headers['Idempotency-Key']).toBe(id)
})

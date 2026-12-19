// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { processPayment } from '../../api/alert-payment'

vi.mock('../../src/config/x-matching', () => ({ xMatchingEnabled: true }))

const owner = '28c171d7-d38c-419b-9de2-124ecae77071'
const orderId = '28c171d7-d38c-419b-9de2-124ecae77072'
const charge = { orderId, paymentKey: 'test_payment', amount: 990, owner, action: 'confirm' }
const paid = {
  orderId,
  paymentKey: charge.paymentKey,
  totalAmount: 990,
  balanceAmount: 990,
  status: 'DONE',
  currency: 'KRW',
}
const requests = vi.fn()
function respond(...values: unknown[]) {
  for (const body of values) requests.mockResolvedValueOnce(Response.json(body))
}
const confirm = () => processPayment('Bearer session', charge)
beforeEach(() => {
  requests.mockReset()
  vi.stubGlobal('fetch', requests)
  for (const [key, value] of Object.entries({
    VITE_MEMORY_MODE: 'paired',
    VITE_MEMORY_MAIL: 'true',
    MERRY_ALERT_PAYMENTS: 'true',
    TOSS_CLIENT_KEY: 'test_ck_demo',
    TOSS_SECRET_KEY: 'test_sk_demo',
    SUPABASE_SERVICE_ROLE_KEY: 'private',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'public',
    VITE_SUPABASE_URL: 'https://example.supabase.co',
  }))
    vi.stubEnv(key, value)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('keeps checkout off without operator configuration and rejects modified amounts before approval', async () => {
  await expect(processPayment('Bearer session', { ...charge, amount: 1 })).rejects.toThrow()
  vi.stubEnv('MERRY_ALERT_PAYMENTS', '')
  await expect(confirm()).rejects.toThrow()
  expect(requests).not.toHaveBeenCalled()
})
it('issues a 990 KRW order only for the signed-in letter', async () => {
  respond(orderId)
  const result = await processPayment('Bearer session', {
    action: 'order',
    owner,
    sealedAt: new Date().toISOString(),
    language: 'ko',
  })
  expect(result).toEqual({ orderId, clientKey: 'test_ck_demo', amount: 990 })
  expect(requests.mock.calls[0][1].headers.Authorization).toBe('Bearer session')
})
it('refuses an unowned order and a provider response for the wrong amount', async () => {
  respond(false, true, { ...paid, totalAmount: 100 })
  await expect(confirm()).rejects.toThrow()
  expect(requests).toHaveBeenCalledTimes(1)
  await expect(confirm()).rejects.toThrow()
  expect(requests).toHaveBeenCalledTimes(3)
})
it('settles only after provider approval and retries an ambiguous approval using the same order', async () => {
  respond(true, paid, true)
  await expect(confirm()).resolves.toEqual({ paid: true })
  expect(requests.mock.calls[1][1].headers['Idempotency-Key']).toBe(orderId)
  expect(JSON.parse(requests.mock.calls[2][1].body)).toEqual({
    order_id: orderId,
    payer: owner,
    paid_amount: 990,
    payment_key: charge.paymentKey,
  })
  respond(true)
  requests.mockRejectedValueOnce(new Error('timeout'))
  respond(paid, true)
  await expect(confirm()).resolves.toEqual({ paid: true })
  expect(requests.mock.calls[5][0]).toBe('https://api.tosspayments.com/v1/payments/orders/' + orderId)
})
it('cancels an approved charge if the letter was withdrawn while paying', async () => {
  respond(true, paid, false, { ...paid, status: 'CANCELED' })
  await expect(confirm()).resolves.toEqual({ paid: false, canceled: true })
  expect(requests.mock.calls[3][0]).toBe('https://api.tosspayments.com/v1/payments/test_payment/cancel')
})

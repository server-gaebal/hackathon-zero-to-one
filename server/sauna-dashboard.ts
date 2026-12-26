import type { WebSocket } from 'ws'
import type { Guest } from './sauna-relay.js'

export type DashboardEnv = { VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string }

// Indices 0..12 match the game. The hall shares scene 9 with postcards.
export function population(guests: Guest[], solo: number[][]) {
  const together = Array<number>(14).fill(0)
  const alone = Array<number>(14).fill(0)
  for (const { scope, a } of guests) {
    const n =
      typeof scope === 'string' ? 10 : scope === -1 || (scope === 9 && a && a[2] > 4.18) ? 13 : scope
    if (Number.isInteger(n) && n >= 0 && n < together.length) together[n]++
  }
  for (const counts of solo)
    counts.forEach((count, n) => {
      if (n < alone.length && Number.isSafeInteger(count) && count > 0) alone[n] += count
    })
  const total = together.reduce((sum, n, i) => sum + n + alone[i], 0)
  return { total, together, alone }
}

// Authorization and read happen in the same security-definer RPC. No service key.
export async function dashboardStats(token: string, env: DashboardEnv) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: apikey } = env
  if (!url?.startsWith('https://') || !apikey) throw Error('unconfigured')
  const res = await fetch(new URL('/rest/v1/rpc/xauna_dashboard', url), {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { apikey, Authorization: token, 'Content-Type': 'application/json' },
    body: '{}',
  })
  if (res.status === 401 || res.status === 403) return null
  if (!res.ok) throw Error('dashboard unavailable')
  const data = (await res.json()) as Record<string, Record<string, number>>
  return Object.fromEntries(
    ['reunion', 'crush', 'future'].map((key) => {
      const { registered, matched, pairs } = data[key]
      if (
        ![registered, matched, pairs].every((n) => Number.isSafeInteger(n) && n >= 0) ||
        matched > registered
      )
        throw Error('invalid counts')
      return [
        key,
        {
          registered,
          matched,
          pairs,
          rate: registered ? Math.round((1000 * matched) / registered) / 10 : null,
        },
      ]
    }),
  )
}

export function serveDashboard(
  socket: WebSocket,
  env: DashboardEnv,
  sample: () => ReturnType<typeof population> | null,
) {
  let validUntil = 0
  let last = 0
  let busy = false
  let stats: Awaited<ReturnType<typeof dashboardStats>> = null
  const deadline = Date.now() + 12000
  function send() {
    if (socket.readyState !== 1) return
    if (Date.now() >= (validUntil || deadline)) return socket.close(4401)
    if (!stats || socket.bufferedAmount > 16384) return
    socket.send(JSON.stringify({ at: Date.now(), population: sample(), stats }))
  }
  const timer = setInterval(send, 3000)
  socket.once('close', () => clearInterval(timer))
  socket.on('message', async (raw, binary) => {
    const token = raw.toString()
    if (busy || Date.now() - last < 10000 || binary || !/^Bearer [A-Za-z0-9._-]+$/.test(token))
      return socket.close(4403)
    busy = true
    last = Date.now()
    try {
      stats = await dashboardStats(token, env)
      if (!stats) return socket.close(4403)
      const first = !validUntil
      validUntil = Date.now() + 45000
      if (first) send()
    } catch {
      socket.close(4503)
    } finally {
      busy = false
    }
  })
}

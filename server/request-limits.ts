import type { IncomingMessage } from 'node:http'
import { isIP } from 'node:net'

export function clientIp(request: IncomingMessage): string {
  const forwarded = request.headers['x-vercel-forwarded-for']
  if (process.env.VERCEL === '1' && typeof forwarded === 'string' && isIP(forwarded)) {
    return forwarded
  }
  return request.socket?.remoteAddress || 'unknown'
}

// Fixed per-instance window. Exhausted or full buckets return Retry-After seconds.
export function perMinute(limit: number, maxKeys = 4096) {
  const counts = new Map<string, number>()
  let until = 0
  let timer: NodeJS.Timeout | undefined
  return (key: string) => {
    const now = Date.now()
    if (now >= until) {
      counts.clear()
      until = now + 60_000
      clearTimeout(timer)
      timer = setTimeout(() => counts.clear(), 60_000)
      timer.unref()
    }
    const count = counts.get(key) ?? 0
    if (count >= limit || (!count && counts.size >= maxKeys)) {
      return Math.ceil((until - now) / 1000)
    }
    counts.set(key, count + 1)
    return 0
  }
}

// @vitest-environment node
import { readFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import type { WebSocket } from 'ws'
import { afterEach, expect, it, vi } from 'vitest'
import { serveMonitor } from '../../server/sauna-dashboard'
import { clean, demo, plan } from '../../scripts/discord/monitor.mjs'
import { deliver, destination, message } from '../../scripts/discord/send.mjs'
import { gaSummary, groups } from '../../scripts/discord/ga.mjs'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('does not transmit before configuration or allow other destinations and mentions', async () => {
  const send = vi.fn().mockResolvedValue(new Response('{}'))
  vi.stubGlobal('fetch', send)
  expect(() =>
    destination({ DISCORD_WEBHOOK_URL: 'https://discord.com.evil.invalid/api/webhooks/1/x' }),
  ).toThrow()
  await expect(deliver({}, message('테스트', ''))).rejects.toThrow()
  expect(send).not.toHaveBeenCalled()
  await deliver(
    { DISCORD_BOT_TOKEN: 'private', DISCORD_CHANNEL_ID: '123456789012345678' },
    message('봇', '@everyone'),
  )
  expect(send.mock.calls[0][0]).toBe('https://discord.com/api/v10/channels/123456789012345678/messages')
  expect(JSON.parse(send.mock.calls[0][1].body).allowed_mentions.parse).toEqual([])
  expect(send.mock.calls[0][1].body).not.toContain('private')
})

it('includes only aggregate counts and deduplicates hourly, outage, recovery and pair notices', () => {
  const now = Date.parse('2026-12-27T00:01:00Z')
  const sample = { ...demo(), web: 'v1' }
  const first = plan({}, sample, now)
  expect(first.daily).toBe(true)
  expect(first.payload.embeds[0].description).toContain('25탭')
  expect(plan(first.state, sample, now + 60000).payload).toBeUndefined()
  const down = { ...clean({}), web: null }
  const hit = plan(first.state, down, now + 60000)
  expect(hit.payload).toBeUndefined()
  const error = plan(hit.state, down, now + 120000)
  expect(error.payload.embeds[0].description).toContain('2회 연속')
  expect(plan(error.state, down, now + 180000).payload).toBeUndefined()
  const up = plan(error.state, sample, now + 240000)
  expect(up.payload.embeds[0].description).toContain('복구')
  sample.stats[0].pairs++
  const diff = plan(up.state, sample, now + 300000)
  expect(diff.payload.embeds[0].description).toContain('재회 +1쌍')
  expect(plan(diff.state, sample, now + 3600000).daily).toBe(false)
  expect(plan(diff.state, sample, now + 86400000).daily).toBe(true)
})

it('covers every game event using fixed labels, not GA report strings', () => {
  const events = readFileSync('public/sauna/analytics.js', 'utf8').split('`')[1].trim().split(/\s+/)
  expect(
    Object.values(groups)
      .flatMap((v) => Object.keys(v))
      .sort(),
  ).toEqual([...events, 'room_time'].sort())
  const total = { rows: [{ metricValues: [4, 2, 80, 8].map((value) => ({ value })) }] }
  const rows = ['chart_start', 'PRIVATE'].map((value) => ({
    dimensionValues: [{ value }],
    metricValues: [{ value: '3' }],
  }))
  const body = gaSummary(total, { rows })
  expect(body).toContain('참여 10초')
  expect(body).toContain('입력 3')
  expect(body).not.toContain('PRIVATE')
})

it('requires a separate monitor secret, calls only the aggregate RPC and returns no raw data', async () => {
  vi.useFakeTimers()
  const row = { registered: 5, matched: 2, pairs: 1, private: 'PRIVATE' }
  const fetchStats = vi.fn().mockResolvedValue(Response.json({ reunion: row, crush: row, future: row }))
  vi.stubGlobal('fetch', fetchStats)
  const env = {
    XAUNA_MONITOR_SECRET: 'a'.repeat(64),
    VITE_SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'PRIVATE',
  }
  function open(key: string) {
    const s = Object.assign(new EventEmitter(), { readyState: 1, send: vi.fn(), close: vi.fn() })
    serveMonitor(s as unknown as WebSocket, env, () => ({ total: 0, together: [], alone: [] }))
    s.emit('message', Buffer.from(key), false)
    return s
  }
  expect(open('b'.repeat(64)).close).toHaveBeenCalledWith(4403)
  expect(fetchStats).not.toHaveBeenCalled()
  const s = open(env.XAUNA_MONITOR_SECRET)
  await vi.advanceTimersByTimeAsync(3100)
  expect(fetchStats.mock.calls[0][0].pathname).toBe('/rest/v1/rpc/xauna_monitor_counts')
  const response = s.send.mock.calls[0][0]
  expect(response).not.toContain('PRIVATE')
  expect(JSON.parse(response).stats.future.rate).toBe(40)
})

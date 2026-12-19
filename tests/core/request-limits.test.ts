// @vitest-environment node
import { once } from 'node:events'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { randomUUID } from 'node:crypto'
import { WebSocket } from 'ws'
import { afterEach, expect, it, vi } from 'vitest'
import { scores } from '../../api/scores'
import { attachPlaza } from '../../server/plaza'
import { clientIp, perMinute } from '../../server/request-limits'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

it('uses Vercel proxy addresses only on Vercel', () => {
  const req = {
    headers: { 'x-vercel-forwarded-for': '192.0.2.1' },
    socket: { remoteAddress: '127.0.0.1' },
  } as IncomingMessage
  vi.stubEnv('VERCEL', '0')
  expect(clientIp(req)).toBe('127.0.0.1')
  vi.stubEnv('VERCEL', '1')
  expect(clientIp(req)).toBe('192.0.2.1')
  req.headers['x-vercel-forwarded-for'] = 'invalid'
  expect(clientIp(req)).toBe('127.0.0.1')
})

it('bounds key growth and allows a fresh window after the retry time', () => {
  vi.useFakeTimers()
  const retry = perMinute(2, 1)
  expect(retry('one')).toBe(0)
  expect(retry('two')).toBe(60)
  expect(retry('one')).toBe(0)
  vi.advanceTimersByTime(1_500)
  expect(retry('one')).toBe(59)
  vi.advanceTimersByTime(58_500)
  expect(retry('two')).toBe(0)
})

it('limits score submissions without preventing reads or another player from sharing the IP', () => {
  const req = {
    method: 'POST', url: '/api/scores?game=camp', socket: { remoteAddress: '192.0.2.5' },
    headers: { 'x-score': '350', 'x-player': randomUUID() },
  } as IncomingMessage
  const res = { setHeader: vi.fn(), writeHead: vi.fn().mockReturnThis(), end: vi.fn() }
  const submit = () => scores(req, res as unknown as ServerResponse)
  for (let n = 0; n < 20; n++) submit()
  expect(res.writeHead).not.toHaveBeenCalled()
  submit()
  expect(res.writeHead).toHaveBeenCalledWith(429)
  expect(res.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(Number))
  req.method = 'GET'
  submit()
  req.method = 'POST'
  req.headers['x-player'] = randomUUID()
  submit()
  expect(res.writeHead).toHaveBeenCalledTimes(1)
})

it('checks hosted origin and caps active sockets until a connection closes', async () => {
  vi.stubEnv('VERCEL', '1')
  const server = createServer()
  attachPlaza(server, { perIp: 1, total: 2 })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('No address')
  const host = '127.0.0.1:' + address.port
  const clients: WebSocket[] = []
  const connect = (ip: string, origin = 'https://' + host) => {
    const client = new WebSocket('ws://' + host + '/api/plaza', {
      origin, headers: { 'x-vercel-forwarded-for': ip },
    })
    clients.push(client)
    return once(client, 'open').then(() => client)
  }
  try {
    await expect(connect('192.0.2.1', 'https://other.invalid')).rejects.toThrow('403')
    const first = await connect('192.0.2.1')
    await expect(connect('192.0.2.1')).rejects.toThrow('429')
    await connect('192.0.2.2')
    await expect(connect('192.0.2.3')).rejects.toThrow('429')
    first.close()
    await once(first, 'close')
    await connect('192.0.2.1')
  } finally {
    for (const client of clients) client.terminate()
    server.close()
  }
})

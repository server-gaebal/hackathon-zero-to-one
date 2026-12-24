// @vitest-environment node
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import handler from '../../api/carol'
import { chorus } from '../fixtures/carol/song.mjs'

const files = new Map<string, { body: string | Buffer; etag: string }>()
let serial = 0
vi.mock('@vercel/blob', () => ({
  get: async (path: string, options: { access: string; useCache: boolean }) => {
    expect(options.access).toBe('private')
    expect(options.useCache).toBe(false)
    const data = files.get(path)
    return data && { statusCode: 200, blob: { etag: data.etag }, stream: new Response(data.body).body }
  },
  put: async (
    path: string,
    body: string | Buffer,
    opts: { ifMatch?: string; ttlDays: number; access: string },
  ) => {
    expect(opts.access).toBe('private')
    expect(opts.ttlDays).toBe(1)
    if (opts.ifMatch !== files.get(path)?.etag) throw new Error('conflict')
    files.set(path, { body, etag: String(++serial) })
  },
  list: async ({ prefix }: { prefix: string }) => ({
    blobs: [...files.keys()].filter((k) => k.startsWith(prefix)).map((pathname) => ({ pathname })),
  }),
  del: async (path: string) => {
    files.delete(path)
  },
}))
const http = globalThis.fetch
const server = createServer(handler)
let origin = ''
const requests = vi.fn()
beforeAll(async () => {
  vi.stubEnv('MERRY_CAROL_OPENAI_KEY', 'test-only')
  vi.stubEnv('MERRY_TOSS_SECRET_KEY', '')
  vi.stubGlobal('fetch', requests)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('listen failed')
  origin = 'http://127.0.0.1:' + address.port
})
afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
function call(path: string, method = 'GET', cookie = '', body?: Buffer) {
  return http(origin + '/api/carol?path=' + encodeURIComponent(path), {
    method,
    headers: { origin, cookie, 'Content-Type': 'application/octet-stream' },
    body,
  })
}
it('blocks creation without payment, isolates rehearsal, checks only the mic at submit and supports removal', async () => {
  const start = await call('rehearsal', 'POST')
  expect(start.status).toBe(200)
  const cookie = start.headers.get('set-cookie')!.split(';')[0]
  const { id } = await start.json()
  expect((await call('friends', 'POST', cookie)).status).toBe(402)
  expect((await call('random', 'POST', cookie)).status).toBe(404)
  expect((await call(id)).status).toBe(404)
  expect((await (await call(id, 'GET', cookie)).json()).voices).toHaveLength(4)
  const wav = await readFile('tests/fixtures/carol/v1.wav')
  const silent = Buffer.from(wav)
  silent.fill(0, 44)
  expect((await call(id, 'POST', cookie, silent)).status).toBe(422)
  expect(requests).not.toHaveBeenCalled()
  requests
    .mockResolvedValueOnce(Response.json({ text: chorus + ' hello' }))
    .mockResolvedValueOnce(Response.json({ results: [{ flagged: true }] }))
  const denied = await call(id, 'POST', cookie, wav)
  expect(denied.status).toBe(422)
  expect((await denied.json()).error).toContain('표현이 감지')
  expect((await (await call(id, 'GET', cookie)).json()).voices).toHaveLength(4)
  expect(requests.mock.calls[0][0]).toBe('https://api.openai.com/v1/audio/transcriptions')
  expect(Buffer.from(await requests.mock.calls[0][1].body.get('file').arrayBuffer()).equals(wav)).toBe(
    true,
  )
  expect(requests.mock.calls[1][0]).toBe('https://api.openai.com/v1/moderations')
  requests
    .mockResolvedValueOnce(Response.json({ text: chorus }))
    .mockResolvedValueOnce(Response.json({ results: [{ flagged: false }] }))
  const accepted = await call(id, 'POST', cookie, wav)
  expect(accepted.status).toBe(200)
  expect(accepted.headers.get('set-cookie')).toContain(cookie + ';')
  expect(accepted.headers.get('set-cookie')).toContain('Max-Age=86400')
  const { voices } = await accepted.json()
  expect(voices).toHaveLength(5)
  const path = id + '/' + voices[4].id
  expect((await call(path)).status).toBe(404)
  expect(Buffer.from(await (await call(path, 'GET', cookie)).arrayBuffer()).equals(wav)).toBe(true)
  expect((await call(id, 'POST', cookie, wav)).status).toBe(409)
  expect((await call(id, 'DELETE', cookie)).status).toBe(200)
  expect((await call(path, 'GET', cookie)).status).toBe(404)
  expect(requests).toHaveBeenCalledTimes(4)
})

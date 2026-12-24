// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { stories } from '../../api/stories'
import { seeds } from '../../src/village/storySeeds'

const server = createServer(stories)
let url: string
beforeAll(async () => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('No TCP address')
  url = 'http://127.0.0.1:' + address.port + '/api/stories'
})
afterAll(() => server.close())

const post = { action: 'write', category: '그리움', title: '첫눈', body: '겨울이네.' }

async function request(key: string, payload?: unknown, status = 200, room?: string) {
  const response = await fetch(url, {
    method: payload ? 'POST' : 'GET',
    headers: {
      ...(room ? { 'x-sauna-room': room } : {}),
      'x-story-key': key,
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  const result = await response.json()
  if (status !== 200) expect(result.error).toMatch(/[가-힣]/)
  if (key.length === 36) expect(JSON.stringify(result)).not.toContain(key)
  return result.stories
}

it('keeps ownership private, toggles likes, and hides reports only for the reporter', async () => {
  const a = randomUUID(),
    b = randomUUID(),
    c = randomUUID()
  const samples = await request(a)
  expect(samples).toHaveLength(seeds.length)
  expect(samples[0]).toMatchObject({ id: 'sample-0', mine: false, sample: true, up: 0 })
  const [story] = await request(a, { ...post, author: 'fake', up: 9 })
  const id = story.id
  expect(story).toMatchObject({ mine: true, sample: false, up: 0, title: post.title })
  expect(story.author).not.toBe('fake')
  const [liked] = await request(b, { action: 'up', id })
  expect(liked).toMatchObject({ mine: false, up: 1, vote: 'up' })
  expect((await request(a))[0]).toMatchObject({ mine: true, up: 1, vote: null })
  expect((await request(b, { action: 'up', id }))[0].up).toBe(0)
  expect((await request(b, { action: 'down', id }))[0]).toMatchObject({
    down: 1,
    up: 0,
    vote: 'down',
  })
  expect((await request(b, { action: 'up', id }))[0]).toMatchObject({ down: 0, up: 1, vote: 'up' })
  expect((await request(b, { action: 'down', id }))[0]).toMatchObject({
    down: 1,
    up: 0,
    vote: 'down',
  })
  expect((await request(b, { action: 'down', id }))[0]).toMatchObject({
    down: 0,
    up: 0,
    vote: null,
  })
  const [reply] = await request(b, { action: 'comment', id, body: '응원해요' })
  const { id: commentId } = reply.comments[0]
  expect(reply.comments[0].mine).toBe(true)
  await request(a, { action: 'remove', id, commentId }, 403)
  await request(b, { action: 'remove', id }, 403)
  expect((await request(c, { action: 'report', id, commentId }))[0].comments).toEqual([])
  expect((await request(a))[0].comments[0].mine).toBe(false)
  expect((await request(b, { action: 'remove', id, commentId }))[0].comments).toEqual([])
  expect(await request(c, { action: 'report', id })).toEqual(samples)
  expect((await request(b))[0].id).toBe(id)
  expect(await request(a, { action: 'remove', id })).toEqual(samples)
})

it('rejects invalid keys, links, contact details and oversized messages', async () => {
  const key = randomUUID()
  await request('invalid', undefined, 400)
  for (const body of [
    ' ',
    '010-1111-2222',
    'mail@example.com',
    'https://example.com',
    '가'.repeat(3001),
  ]) {
    await request(key, { ...post, body }, 400)
  }
  await request(key, { ...post, category: 'invalid' }, 400)
  await request(key, { ...post, title: '가'.repeat(41) }, 400)
  await request(key, { action: 'comment', id: 'sample-0', body: '가'.repeat(161) }, 400)
  await request(key, { ...post, body: '나'.repeat(5000) }, 413)
})

it('bounds writes per author and expires user posts and interactions on samples', async () => {
  const key = randomUUID()
  const before = await request(key)
  const now = Date.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
  try {
    await request(key, { ...post, title: '가'.repeat(40), body: '나'.repeat(3000) })
    await request(key, { action: 'comment', id: 'sample-0', body: '가'.repeat(160) })
    await request(key, { action: 'up', id: 'sample-0' })
    for (let i = 0; i < 13; i++) await request(key, { action: 'up', id: 'sample-1' })
    await request(key, post, 429)
    clock.mockReturnValue(now + 86_400_000)
    expect(await request(key)).toEqual(before)
  } finally {
    clock.mockRestore()
  }
})

const files = new Map<string, { body: string; etag: string }>()
vi.mock('@vercel/blob', () => ({
  async get(path: string, options: { access: string; useCache: boolean }) {
    expect(options).toMatchObject({ access: 'private', useCache: false })
    const row = files.get(path)
    return row && { statusCode: 200, stream: new Response(row.body).body, blob: { etag: row.etag } }
  },
  async put(
    path: string,
    body: string,
    options: { ifMatch?: string; access: string; ttlDays: number },
  ) {
    expect(options).toMatchObject({ access: 'private', ttlDays: 1 })
    expect(options.ifMatch).toBe(files.get(path)?.etag)
    files.set(path, { body, etag: randomUUID() })
  },
}))

it('isolates the eight room boards and keeps votes, comments and ownership across reads', async () => {
  vi.stubEnv('VERCEL', '1')
  const author = randomUUID(),
    guest = randomUUID()
  try {
    for (let i = 0; i < 8; i++) {
      const room = String(i)
      expect(await request(guest, undefined, 200, room)).toEqual([])
      const [row] = await request(author, { ...post, category: '후기' }, 200, room)
      expect(row).toMatchObject({ mine: true, category: '후기' })
    }
    expect(files.size).toBe(8)
    const [review] = await request(guest, undefined, 200, '0')
    expect(review.mine).toBe(false)
    const id = review.id
    await request(guest, { action: 'remove', id }, 403, '0')
    await request(guest, { action: 'comment', id, body: '좋아요' }, 404, '1')
    await request(guest, { action: 'comment', id, body: '좋아요' }, 200, '0')
    await request(guest, { action: 'up', id }, 200, '0')
    const [free, stored] = await request(author, { ...post, category: '자유게시판' }, 200, '0')
    expect(stored).toMatchObject({ up: 1, mine: true, comments: [{ body: '좋아요', mine: false }] })
    expect(free.category).toBe('자유게시판')
    expect(await request(author, { action: 'remove', id }, 200, '0')).toEqual([free])
    await request(guest, post, 400, '0')
    await request(guest, undefined, 400, '8')
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 86400001)
    expect(await request(guest, undefined, 200, '0')).toEqual([])
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  }
})

it('pairs one anonymous question with exactly one other guest and hides completed pairs', async () => {
  const a = randomUUID(),
    b = randomUUID(),
    c = randomUUID()
  const ask = { action: 'write', category: '한 줄 고민', body: '한 줄 고민' }
  const room = 'exchange'
  await request(a, { ...ask, body: '둘\n셋' }, 400, room)
  await request(a, { ...ask, body: '가'.repeat(81) }, 400, room)
  const [q] = await request(a, ask, 200, room)
  expect(q.mine).toBe(true)
  expect((await request(b, undefined, 200, room))[0]).not.toHaveProperty('author')
  const reply = { action: 'comment', id: q.id, body: '익명 답변' }
  await request(a, reply, 403, room)
  await request(b, { ...reply, body: '한\r줄' }, 400, room)
  const [pair] = await request(b, reply, 200, room)
  expect(pair.comments[0].mine).toBe(true)
  expect((await request(a, undefined, 200, room))[0].comments[0]).toMatchObject({
    mine: false,
    body: '익명 답변',
  })
  expect(await request(c, undefined, 200, room)).toEqual([])
  await request(c, reply, 409, room)
  await request(c, { action: 'remove', id: q.id }, 404, room)
  await request(b, { action: 'remove', id: q.id, commentId: pair.comments[0].id }, 200, room)
  expect(await request(c, undefined, 200, room)).toHaveLength(1)
  expect(await request(a, { action: 'remove', id: q.id }, 200, room)).toEqual([])
})

it('keeps daily lines separate, anonymous and hideable', async () => {
  const a = randomUUID(),
    b = randomUUID()
  const message = {
    action: 'write',
    category: '하루 한 줄',
    body: '잘 쉬고 가요',
    keyNumber: '019',
  }
  await request(a, { ...message, keyNumber: 'fake' }, 400, 'daily')
  await request(a, { ...message, body: 'a\nb' }, 400, 'daily')
  const [entry] = await request(a, message, 200, 'daily')
  expect((await request(b, undefined, 200, 'daily'))[0]).toEqual({
    id: entry.id,
    author: '019',
    body: message.body,
    mine: false,
  })
  await request(b, { action: 'comment', id: entry.id, body: 'hello' }, 400, 'daily')
  expect(await request(b, { action: 'report', id: entry.id }, 200, 'daily')).toEqual([])
  expect(await request(a, { action: 'remove', id: entry.id }, 200, 'daily')).toEqual([])
})

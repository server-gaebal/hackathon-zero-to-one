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

async function request(key: string, payload?: unknown, status = 200) {
  const response = await fetch(url, {
    method: payload ? 'POST' : 'GET',
    headers: { 'x-story-key': key, 'content-type': 'application/json' },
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
  expect((await request(b, { action: 'down', id }))[0]).toMatchObject({ down: 1, up: 0, vote: 'down' })
  expect((await request(b, { action: 'up', id }))[0]).toMatchObject({ down: 0, up: 1, vote: 'up' })
  expect((await request(b, { action: 'down', id }))[0]).toMatchObject({ down: 1, up: 0, vote: 'down' })
  expect((await request(b, { action: 'down', id }))[0]).toMatchObject({ down: 0, up: 0, vote: null })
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

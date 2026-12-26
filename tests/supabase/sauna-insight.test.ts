// @vitest-environment node
import { createServer } from 'node:http'
import { once } from 'node:events'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import vercelInsight from '../../api/sauna-insight'
import { saunaInsight } from '../../server/sauna-insight'
import * as models from '../../server/insight-model'
import { openDatabase } from './xauna-db'

vi.setConfig({ hookTimeout: 60_000, testTimeout: 20_000 })

const env = {
  VITE_SUPABASE_URL: 'https://insight.invalid',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_local',
  SUPABASE_SERVICE_ROLE_KEY: 'test-only-admin',
  SAUNA_INSIGHT_PROVIDER: 'mock',
}
const model = models.insightModel(env)
const generate = vi.fn(model.generate)
const server = createServer(saunaInsight(env))
const localFetch = fetch
let db: Awaited<ReturnType<typeof openDatabase>>
type Member = Awaited<ReturnType<typeof db.person>>
let a: Member, b: Member
let url: string
const facts = { kind: 'reading', stem: 8, season: 2, counts: [0, 3, 2, 2, 1] }
const style = { topic: 'style', facts }

function bearer(id: string, session = id) {
  const claims = { sub: id, session_id: session, app_metadata: { provider: 'google' } }
  return 'Bearer test.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.test'
}

async function post(body: object, token = bearer(a.id)) {
  const response = await localFetch(url, {
    method: 'POST',
    headers: { authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  return { status: response.status, body: await response.json() }
}

beforeAll(async () => {
  db = await openDatabase()
  a = await db.person()
  b = await db.person()
  vi.spyOn(models, 'insightModel').mockReturnValue({ version: model.version, generate })
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    const headers = new Headers(init.headers)
    if (path === env.VITE_SUPABASE_URL + '/auth/v1/user') {
      const token = headers.get('authorization')
      const user = [a, b].find((x) => bearer(x.id) === token || bearer(x.id, b.id) === token)
      return user
        ? Response.json({ id: user.id, app_metadata: { provider: 'google' } })
        : Response.json({}, { status: 401 })
    }
    if (
      path !== env.VITE_SUPABASE_URL + '/rest/v1/rpc/xauna_insight' ||
      headers.get('authorization') !== 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY
    )
      throw Error('Unexpected request')
    const p = JSON.parse(String(init.body))
    try {
      return Response.json(
        await db.as('service_role', null, 'xauna_insight($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9,$10)', [
          p.p_owner,
          p.p_session,
          p.p_topic,
          p.p_facts && JSON.stringify(p.p_facts),
          p.p_candidate,
          p.p_prompt,
          p.p_model,
          p.p_action,
          p.p_claim,
          p.p_text,
        ]),
      )
    } catch (error) {
      return Response.json({ code: (error as { code: string }).code }, { status: 400 })
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error()
  url = 'http://127.0.0.1:' + address.port + '/api/sauna-insight'
})

afterAll(async () => {
  server.close()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  await db?.close()
})

it('accepts a Vercel-parsed body and returns a saved result through the same API', async () => {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
  const endpoint = createServer((req, res) => {
    void vercelInsight(Object.assign(req, { body: { topic: 'affection', facts } }), res)
  })
  try {
    endpoint.listen(0, '127.0.0.1')
    await once(endpoint, 'listening')
    const address = endpoint.address()
    if (!address || typeof address === 'string') throw Error()
    const response = await localFetch('http://127.0.0.1:' + address.port + '/api/sauna-insight', {
      method: 'POST',
      headers: { authorization: bearer(a.id), 'content-type': 'application/json' },
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual((await post({ topic: 'affection', facts })).body)
    expect(generate).toHaveBeenCalledTimes(1)
  } finally {
    endpoint.close()
    vi.unstubAllEnvs()
  }
})

it('never generates for a guest, invalid token, mismatched session, or untrusted payload', async () => {
  expect((await post(style, '')).status).toBe(401)
  expect((await post(style, bearer(crypto.randomUUID()))).status).toBe(401)
  expect((await post(style, bearer(a.id, b.id))).status).toBe(403)
  for (const body of [
    { ...style, owner: b.id },
    { ...style, topic: 'ice' },
    { topic: 'match', facts },
    { ...style, facts: { ...facts, birth: '2001-01-01' } },
    { ...style, facts: { ...facts, stem: 10 } },
    { ...style, facts: { ...facts, season: -1 } },
    { ...style, facts: { ...facts, counts: [2, 2, 1, 1, 0] } },
    { ...style, facts: { ...facts, counts: [1, 1, 1, 1, 1] } },
    { ...style, facts: { ...facts, counts: [1, 1, 1, 1, 2.5] } },
  ])
    expect((await post(body)).status).toBe(400)
  expect(generate).not.toHaveBeenCalled()
})

it('deduplicates simultaneous requests, reloads and reordered facts, isolating accounts', async () => {
  let start!: () => void
  const gate = new Promise<void>((resolve) => {
    start = resolve
  })
  generate.mockImplementationOnce(async (...args) => {
    await gate
    return model.generate(...args)
  })
  const requests = Array.from({ length: 6 }, () => post(style))
  await vi.waitFor(() => expect(generate).toHaveBeenCalledTimes(1))
  start()
  const results = await Promise.all(requests)
  expect(results[0].status).toBe(200)
  expect(results[0].body).toEqual({ text: expect.any(String) })
  for (const result of results) expect(result).toEqual(results[0])
  expect(
    await post({ topic: 'style', facts: { counts: facts.counts, season: 2, stem: 8, kind: 'reading' } }),
  ).toEqual(results[0])
  expect(generate).toHaveBeenCalledTimes(1)
  expect((await post(style, bearer(b.id))).status).toBe(200)
  expect(generate).toHaveBeenCalledTimes(2)
})

it('replays personal history without a chart or generation, and never looks up match history', async () => {
  const request = { topic: 'comfort', replay: true }
  expect((await post(request)).status).toBe(404)
  const saved = await post({ topic: 'comfort', facts })
  expect(saved.status).toBe(200)
  const newer = await post({ topic: 'comfort', facts: { ...facts, season: 0 } })
  expect(newer.status).toBe(200)
  expect(await post(request)).toEqual(newer)
  expect((await post(request, bearer(b.id))).status).toBe(404)
  expect((await post({ topic: 'match', replay: true })).status).toBe(400)
  expect(generate).toHaveBeenCalledTimes(2)
})

it('releases a failed request without caching the error and handles unknown time and ties', async () => {
  const input = { topic: 'tempo', facts: { ...facts, counts: [2, 2, 0, 1, 1] } }
  generate.mockRejectedValueOnce(Error('sensitive upstream detail'))
  const failure = await post(input)
  expect(failure.status).toBe(503)
  expect(JSON.stringify(failure.body)).not.toContain('sensitive')
  expect((await post(input)).status).toBe(200)
  expect((await post(input)).status).toBe(200)
  expect(generate).toHaveBeenCalledTimes(2)
})

it('only passes derived facts for a current recommendation and denies the cached result after a block', async () => {
  const save = (user: Member, gender: string, stem: number) =>
    user.call('xauna_future_x($1,$2::jsonb)', [
      'save',
      JSON.stringify({
        consent: true,
        birth: '1995-01-01',
        profile: {
          name: '달빛',
          word: '햇살',
          title: '촛불',
          gender,
          stem,
          younger: 2,
          older: 5,
          same: true,
          counts: [0, 2, 2, 1, 1],
          traits: [0, 0, 0, 0, 0, 0],
          ideal: [0, 0, 0, 0, 0, 0],
          hobbies: [7, 1],
        },
      }),
    ])
  await save(b, '남성', 3)
  const peer = (await save(a, '여성', 8)).people[0]
  const input = { topic: 'match', candidate: peer.token }
  const result = await post(input)
  expect(result.status).toBe(200)
  expect(await post(input)).toEqual(result)
  expect(generate.mock.calls[0][0]).toEqual({
    kind: 'match',
    relation: peer.relation,
    element: peer.element,
    common: [1, 7],
  })
  await a.call('xauna_future_x($1,$2::jsonb)', ['block', JSON.stringify({ token: peer.token })])
  expect((await post(input)).status).toBe(403)
  expect(generate).toHaveBeenCalledTimes(1)
})

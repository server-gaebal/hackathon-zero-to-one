// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import { once } from 'node:events'
import search from '../../api/place-search'
import { suggestionsFor } from '../../server/place-search'

const model = vi.hoisted(() => vi.fn())
vi.mock('../../server/place-model.mjs', () => ({ embedPlace: model }))
const star = { kind: 'brand', label: '스타벅스', alias: '스벅', similarity: 0.97 }
const green = { kind: 'building', label: '그린팩토리', alias: '네이버 그린팩토리', similarity: 0.96 }
const region = { kind: 'region', label: '부산 해운대구', alias: '해운대구', similarity: 0.96 }

it('preserves the branch even when a brand alias is embedded in a longer query', () => {
  expect(suggestionsFor('스벅 홍대2호점', [star, region])).toEqual(['스타벅스 홍대2호점'])
  expect(suggestionsFor('스타벅스 홍대2호점', [star, green])).toEqual([])
  expect(suggestionsFor('스벅홍대1호점', [star])).toEqual(['스타벅스 홍대1호점'])
  expect(suggestionsFor('부산 해운대구', [region])).toEqual([])
  expect(suggestionsFor('홍대2호점', [star])).toEqual([])
})
it('suggests the building without losing an actual tenant name and excludes weak hits', () => {
  expect(suggestionsFor('네이버 그린팩토리 2층', [green])).toEqual(['그린팩토리'])
  expect(suggestionsFor('그린팩토리 2층 별빛커피', [green])).toEqual([])
  expect(suggestionsFor('해운대구', [region])).toEqual(['부산 해운대구'])
  expect(suggestionsFor('거기', [{ ...star, similarity: 0.6 }])).toEqual([])
  expect(suggestionsFor('스타벅쓰', [{ ...star, alias: '스타벅스' }])).toEqual(['스타벅스'])
})

const http = globalThis.fetch
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks() })

it('rejects extra fields and foreign origins before embedding; sends only a vector to the search RPC', async () => {
  const server = createServer(search)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw Error('No server')
  const origin = 'http://127.0.0.1:' + addr.port
  const rpc = vi.fn().mockResolvedValueOnce(Response.json([star])).mockRejectedValueOnce(new Error('down'))
  const vector = Array.from({length:384}, () => 0.1)
  model.mockResolvedValue(vector)
  vi.stubEnv('VERCEL','0')
  vi.stubEnv('VITE_SUPABASE_URL','https://example.supabase.co')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY','sb_publishable_test')
  vi.stubGlobal('fetch', rpc)
  const call = (body: object, from = origin) => http(origin + '/api/place-search', {
    method: 'POST', headers: { origin: from, 'content-type':'application/json' }, body: JSON.stringify(body),
  })
  try {
    expect((await call({ query: '스벅' }, 'https://other.example')).status).toBe(403)
    for (const body of [{ query: 'x' }, { query:'a'.repeat(81) }, { query: '스벅', name: 'sample' }])
      expect((await call(body)).status).toBe(400)
    expect(model).not.toHaveBeenCalled()
    const response = await call({ query: ' 스벅 ' })
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(await response.json()).toEqual({suggestions:['스타벅스']})
    expect(model).toHaveBeenCalledWith('스벅')
    expect(rpc.mock.calls[0][0]).toBe('https://example.supabase.co/rest/v1/rpc/search_place_vectors')
    expect(JSON.parse(rpc.mock.calls[0][1].body)).toEqual({query_embedding: vector})
    expect((await call({query:'스벅'})).status).toBe(503)
  } finally { server.close() }
})

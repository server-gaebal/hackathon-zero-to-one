import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { setTimeout as wait } from 'node:timers/promises'
import { insightModel } from './insight-model.js'
import { enabledReadings, promptVersion, type Inputs } from './love-prompts.js'

type Reading = Extract<Inputs, { kind: 'reading' }>
type PersonalTopic = (typeof enabledReadings)[number]
type Query =
  | { topic: PersonalTopic; facts: Reading }
  | { topic: PersonalTopic; replay: true }
  | { topic: 'match'; candidate: string }
type Action = 'replay' | 'claim' | 'poll' | 'finish' | 'release'
type Result =
  | { status: 'generate'; facts: Inputs }
  | { status: 'ready'; text: string }
  | { status: 'pending' }

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const isId = (v: unknown): v is string => typeof v === 'string' && uuid.test(v)
const index = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max

function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

function fields(v: unknown, keys: string[]): v is Record<string, unknown> {
  return object(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k))
}

function matchFacts(v: unknown): v is Extract<Inputs, { kind: 'match' }> {
  return (
    fields(v, ['kind', 'relation', 'element', 'common']) &&
    v.kind === 'match' &&
    ['합', '상생', '같은 오행', '상극'].some((value) => value === v.relation) &&
    (v.element === null || index(v.element, 4)) &&
    Array.isArray(v.common) &&
    v.common.length <= 8 &&
    v.common.every((n) => index(n, 7))
  )
}

function parseQuery(body: unknown): Query | null {
  if (fields(body, ['topic', 'candidate']) && body.topic === 'match' && isId(body.candidate))
    return { topic: 'match', candidate: body.candidate.toLowerCase() }
  if (fields(body, ['topic', 'replay']) && body.replay === true) {
    const topic = enabledReadings.find((t) => t === body.topic)
    return topic ? { topic, replay: true } : null
  }
  if (!fields(body, ['topic', 'facts'])) return null
  const topic = enabledReadings.find((t) => t === body.topic)
  if (!topic || !fields(body.facts, ['kind', 'stem', 'season', 'counts'])) return null
  const { kind, stem, season, counts } = body.facts
  if (
    kind !== 'reading' ||
    !index(stem, 9) ||
    !index(season, 3) ||
    !Array.isArray(counts) ||
    counts.length !== 5 ||
    !counts.every((n) => index(n, 8)) ||
    counts[Math.floor(stem / 2)] === 0 ||
    ![6, 8].includes(counts.reduce((a, b) => a + b, 0))
  )
    return null
  return { topic, facts: { kind, stem, season, counts } }
}

type Request = IncomingMessage & { body?: unknown }
async function readQuery(req: Request) {
  const limit = 1024
  if (Number(req.headers['content-length']) > limit) return null
  try {
    let raw = req.body
    if (raw === undefined) {
      const chunks: Buffer[] = []
      let bytes = 0
      for await (const chunk of req) {
        bytes += chunk.length
        if (bytes > limit) return null
        chunks.push(chunk)
      }
      raw = Buffer.concat(chunks)
    }
    if (Buffer.isBuffer(raw)) raw = raw.toString('utf8')
    const json = typeof raw === 'string' ? raw : JSON.stringify(raw)
    return Buffer.byteLength(json) <= limit ? parseQuery(JSON.parse(json)) : null
  } catch {
    return null
  }
}

class Unavailable extends Error {
  constructor(readonly status: number) {
    super()
  }
}

async function account(url: string, key: string, authorization: string, signal: AbortSignal) {
  const response = await fetch(url + '/auth/v1/user', {
    headers: { apikey: key, authorization },
    redirect: 'error',
    signal,
  })
  if (response.status === 429) throw new Unavailable(429)
  if (!response.ok) throw new Unavailable(response.status >= 500 ? 503 : 401)
  const user = await response.json()
  if (
    !object(user) ||
    !isId(user.id) ||
    user.is_anonymous ||
    !object(user.app_metadata) ||
    user.app_metadata.provider !== 'google'
  )
    throw new Unavailable(403)
  const claims = JSON.parse(Buffer.from(authorization.split('.')[1], 'base64url').toString())
  if (claims.sub !== user.id || !isId(claims.session_id) || claims.app_metadata?.provider !== 'google')
    throw new Unavailable(401)
  return { p_owner: user.id, p_session: claims.session_id }
}

async function resolveInsight(env: NodeJS.ProcessEnv, authorization: string, query: Query) {
  const url = env.VITE_SUPABASE_URL?.replace(/\/$/, '')
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  const admin = env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key || !admin) throw new Unavailable(503)
  const headers = { apikey: admin, authorization: 'Bearer ' + admin, 'content-type': 'application/json' }
  const signal = AbortSignal.timeout(13_000)
  const identity = await account(url, key, authorization, signal)
  const model = 'replay' in query ? null : insightModel(env)
  const params = {
    ...identity,
    p_topic: query.topic,
    p_facts: 'facts' in query ? query.facts : null,
    p_candidate: query.topic === 'match' ? query.candidate : null,
    p_prompt: promptVersion,
    p_model: model?.version ?? null,
    p_claim: randomUUID(),
  }
  async function rpc(action: Action, text: string | null = null): Promise<Result> {
    const response = await fetch(url + '/rest/v1/rpc/xauna_insight', {
      method: 'POST',
      redirect: 'error',
      signal: action === 'release' ? AbortSignal.timeout(1200) : signal,
      headers,
      body: JSON.stringify({ ...params, p_action: action, p_text: text }),
    })
    if (response.status === 429) throw new Unavailable(429)
    const data = await response.json()
    if (!object(data)) throw new Unavailable(503)
    if (data.code === 'XA429') throw new Unavailable(429)
    if (data.code === '42501' || data.status === 'denied') throw new Unavailable(403)
    if (!response.ok) throw new Unavailable(503)
    if (data.status === 'ready' && typeof data.text === 'string' && data.text.trim())
      return { status: 'ready', text: data.text }
    if (action === 'replay' && data.status === 'empty') throw new Unavailable(404)
    if (data.status === 'pending') return { status: 'pending' }
    if (action === 'claim' && data.status === 'generate') {
      if ('facts' in query) return { status: 'generate', facts: query.facts }
      if (matchFacts(data.facts)) return { status: 'generate', facts: data.facts }
    }
    throw new Unavailable(503)
  }

  if (!model) {
    const saved = await rpc('replay')
    if (saved.status !== 'ready') throw new Unavailable(503)
    return { text: saved.text }
  }
  let result = await rpc('claim')
  if (result.status === 'generate') {
    try {
      const text = await model.generate(
        result.facts,
        query.topic,
        AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      )
      result = await rpc('finish', text)
    } catch (error) {
      await rpc('release').catch(() => {})
      throw error
    }
  } else {
    for (let delay = 250; result.status === 'pending'; delay = Math.min(1500, delay * 2)) {
      await wait(delay, undefined, { signal })
      result = await rpc('poll')
    }
  }
  if (result.status !== 'ready') throw new Unavailable(503)
  return { text: result.text }
}

export function saunaInsight(env: NodeJS.ProcessEnv) {
  return async (req: Request, res: ServerResponse) => {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    const send = (code: number, data: object = { error: '풀이를 불러오지 못했어요.' }) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    try {
      if (req.method !== 'POST') return send(405)
      const auth = req.headers.authorization
      if (!auth || !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth)) return send(401)
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return send(415)
      const query = await readQuery(req)
      if (!query) return send(400)
      send(200, await resolveInsight(env, auth, query))
    } catch (error) {
      send(error instanceof Unavailable ? error.status : 503)
    }
  }
}

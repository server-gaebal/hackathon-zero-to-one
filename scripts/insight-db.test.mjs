// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { openDatabase } from '../tests/supabase/xauna-db.ts'

let t
beforeAll(async () => { t = await openDatabase() }, 60_000)
afterAll(async () => { await t?.close() })

const reading = { kind: 'reading', stem: 8, season: 2, counts: [0, 3, 2, 2, 1] }
const answer = '잘 지냈는지 가볍게 안부를 물어보세요. '.repeat(6).trim()
const ready = { status: 'ready', text: answer }
const denied = { status: 'denied' }
const pending = { status: 'pending' }

function insight(owner, {
  session = owner, topic = 'style', facts = reading, candidate = null, prompt = 'v1', model = 'mock',
  action = 'claim', claim = crypto.randomUUID(), text = null, role = 'service_role',
} = {}) {
  return t.as(role, null, 'xauna_insight($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [
    owner, session, topic, facts && JSON.stringify(facts), candidate, prompt, model, action, claim, text,
  ])
}

it('allows only the server, checks sessions on reads and rejects untrusted facts', async () => {
  const { id } = await t.person()
  for (const role of ['anon', 'authenticated']) {
    await expect(insight(id, { role })).rejects.toMatchObject({ code: '42501' })
  }
  for (const options of [
    { session: (await t.person()).id }, { topic: 'ice' }, { topic: 'match' },
    { facts: { ...reading, email: 'name@example.invalid' } }, { facts: { ...reading, stem: 10 } },
    { facts: { ...reading, counts: [2, 2, 1, 1, 0] } },
    { facts: { ...reading, season: 4 } }, { facts: { ...reading, counts: [0, 2, 2, 2, 1] } },
  ]) expect(await insight(id, options)).toEqual(denied)
  const claim = crypto.randomUUID()
  await insight(id, { claim })
  await insight(id, { action: 'finish', claim, text: answer })
  await t.admin("update auth.sessions set not_after=now()-interval '1 minute' where id=$1", [id])
  expect(await insight(id)).toEqual(denied)
  await t.admin('delete from auth.sessions where id=$1', [id])
  expect(await insight(id, { action: 'poll' })).toEqual(denied)
})

it('reserves once across sessions and isolates input, topic, prompt, model and owner', async () => {
  const { id } = await t.person()
  const session = crypto.randomUUID()
  await t.admin('insert into auth.sessions values ($1,$2,now(),null)', [session, id])
  const claims = Array.from({ length: 12 }, () => crypto.randomUUID())
  const results = await Promise.all(claims.map((claim, i) => insight(id, { claim, session: i % 2 ? session : id })))
  expect(results.filter(r => r.status === 'generate')).toEqual([{ status: 'generate', facts: reading }])
  expect(results.filter(r => r.status === 'pending')).toHaveLength(11)
  const claim = claims[results.findIndex(r => r.status === 'generate')]
  expect(await insight(id, { action: 'poll' })).toEqual(pending)
  expect(await insight(id, { action: 'finish', text: answer })).toEqual(denied)
  expect(await insight(id, { action: 'finish', claim, text: answer })).toEqual(ready)
  expect(await insight(id, { action: 'poll', session })).toEqual(ready)
  expect(await insight(id, { facts: { counts: reading.counts, ...reading } })).toEqual(ready)
  for (const options of [
    { topic: 'affection' }, { prompt: 'v2' }, { model: 'new' },
    { facts: { ...reading, counts: [0, 2, 2, 1, 1] } },
  ]) expect((await insight(id, options)).status).toBe('generate')
  expect((await insight((await t.person()).id)).status).toBe('generate')
  await t.as('authenticated', id, 'delete_my_account($1)', [id])
  expect(await t.admin('select * from xauna_private.insights where owner=$1', [id])).toEqual([])
})

it('retries failed or abandoned work and fences late writes and releases', async () => {
  const { id } = await t.person()
  const claim = crypto.randomUUID()
  await insight(id, { claim })
  await expect(insight(id, { action: 'finish', claim, text: '' })).rejects.toMatchObject({ code: '23514' })
  await insight(id, { action: 'release', claim })
  expect(await insight(id, { action: 'poll' })).toEqual(pending)
  expect((await insight(id, { claim })).status).toBe('generate')
  await t.admin("update xauna_private.insights set expires_at=now()-interval '1 second' where owner=$1", [id])
  expect(await insight(id, { action: 'finish', claim, text: answer })).toEqual(denied)
  const replacement = crypto.randomUUID()
  expect((await insight(id, { claim: replacement })).status).toBe('generate')
  await insight(id, { action: 'release', claim })
  expect(await insight(id, { action: 'finish', claim, text: answer })).toEqual(denied)
  expect(await insight(id, { action: 'finish', claim: replacement, text: answer })).toEqual(ready)
})

it('limits attempts without charging for hits or polls, and rolls back refused reservations', async () => {
  const { id } = await t.person()
  const claim = crypto.randomUUID()
  await insight(id, { claim })
  await insight(id, { action: 'finish', claim, text: answer })
  for (let i = 1; i < 10; i++) await insight(id, { model: String(i) })
  await expect(insight(id, { model: 'next' })).rejects.toMatchObject({ code: 'XA429' })
  expect(await insight(id)).toEqual(ready)
  await t.admin("update xauna_private.action_limits set used=60 where owner_id=$1 and action='insight-request'", [id])
  await expect(insight(id)).rejects.toMatchObject({ code: 'XA429' })
  expect(await insight(id, { action: 'poll' })).toEqual(ready)
  await t.admin("update xauna_private.action_limits set started_at=now()-interval '2 minutes' where owner_id=$1", [id])
  expect((await insight(id, { model: 'next' })).status).toBe('generate')
})

const future = (person, cmd, payload = {}) => person.call('xauna_future_x($1,$2)', [cmd, JSON.stringify(payload)])
const save = (person, changes = {}) => future(person, 'save', {
  consent: true, birth: '1994-01-11',
  profile: {
    name: '손님', gender: '남성', word: '따뜻한', title: '가을', younger: 0, older: 0, same: true,
    traits: [0, 0, 0, 0, 0, 0], ideal: [0, 0, 0, 0, 0, 0], hobbies: [7, 1, 3],
    stem: 0, counts: [1, 3, 2, 1, 1], ...changes,
  },
})
const match = candidate => ({ candidate, topic: 'match', facts: null })

it('derives only allowed match facts and rechecks both profiles before finishing or replaying', async () => {
  const me = await t.person(), peer = await t.person()
  await save(me, { gender: '여성', stem: reading.stem, counts: reading.counts, hobbies: [1, 7] })
  const self = (await save(peer)).people[0]
  const person = (await future(me, 'load')).people[0]
  const options = match(person.token)
  const claim = crypto.randomUUID()
  expect(await insight(me.id, { ...options, facts: reading })).toEqual(denied)
  const facts = { kind: 'match', relation: person.relation, element: person.element, common: [1, 7] }
  expect(facts).toMatchObject({ relation: '상생', element: null })
  expect(await insight(me.id, { ...options, claim })).toEqual({ status: 'generate', facts })
  await save(peer, { hobbies: [], counts: [3, 1, 2, 1, 1] })
  expect(await insight(me.id, { ...options, action: 'finish', claim, text: answer })).toEqual(denied)
  expect((await insight(me.id, options)).facts).toEqual({ ...facts, element: 0, common: [] })
  await save(peer)
  expect(await insight(me.id, { ...options, action: 'finish', claim, text: answer })).toEqual(ready)
  expect(await insight(me.id, options)).toEqual(ready)
  for (const who of [me, peer]) {
    await future(who, 'pause')
    expect(await insight(me.id, options)).toEqual(denied)
    await future(who, 'resume')
  }
  const flight = { ...options, claim: crypto.randomUUID(), prompt: 'v2' }
  expect((await insight(me.id, flight)).status).toBe('generate')
  await future(peer, 'block', { token: self.token })
  expect(await insight(me.id, { ...flight, action: 'finish', text: answer })).toEqual(denied)
  expect(await insight(me.id, options)).toEqual(denied)
  expect(await insight(me.id, { ...options, action: 'poll' })).toEqual(denied)
  await future(peer, 'delete')
  expect(await insight(me.id, options)).toEqual(denied)
  expect(await t.admin('select * from xauna_private.insights where owner=$1', [me.id])).toEqual([])
  await future(me, 'delete')
})

it('respects the same 30-candidate cutoff, mutual priority and passes as the ranking RPC', async () => {
  const me = await t.person()
  await save(me, { gender: '여성' })
  const peers = new Map()
  for (let i = 0; i < 31; i++) {
    const peer = await t.person()
    await save(peer)
    const [{ token }] = await t.admin('select token from xauna_private.future_profiles where owner=$1', [peer.id])
    peers.set(token, peer)
  }
  const { people } = await future(me, 'load')
  expect(people).toHaveLength(30)
  const excluded = [...peers.keys()].find(token => !people.some(p => p.token === token))
  expect(await insight(me.id, match(excluded))).toEqual(denied)
  const candidate = people.at(-1).token
  expect((await insight(me.id, match(candidate))).status).toBe('generate')
  expect((await insight(me.id, match(people[0].token))).status).toBe('generate')
  const peer = peers.get(excluded)
  const [self] = (await future(peer, 'load')).people
  await future(peer, 'like', { token: self.token })
  await future(me, 'like', { token: excluded })
  expect((await insight(me.id, match(excluded))).status).toBe('generate')
  expect(await insight(me.id, match(candidate))).toEqual(denied)
  await future(me, 'pass', { token: excluded })
  expect(await insight(me.id, match(excluded))).toEqual(denied)
  await future(me, 'delete')
  expect(await t.admin('select * from xauna_private.insights where owner=$1', [me.id])).toEqual([])
  await t.admin('delete from xauna_private.future_profiles where token = any($1::uuid[])', [[...peers.keys()]])
})

it('rolls back only the insight objects', async () => {
  await t.db.exec(await readFile('supabase/rollback/20261226010000_xauna_insight.sql', 'utf8'))
  expect(await t.admin(`select to_regclass('xauna_private.insights') as cache,
    to_regproc('public.xauna_insight') as rpc`)).toEqual([{ cache: null, rpc: null }])
  expect(await future(await t.person(), 'load')).toBeNull()
  await t.db.exec(await readFile('supabase/migrations/20261226010000_xauna_insight.sql', 'utf8'))
})

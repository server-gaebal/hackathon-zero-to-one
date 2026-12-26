// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { crush, openDatabase, reunion } from './xauna-db'

// Every case applies the real migrations to a database of its own.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

type Database = Awaited<ReturnType<typeof openDatabase>>
let t: Database
beforeEach(async () => { t = await openDatabase() }, 60_000)
afterEach(() => t.close())

async function people(count: number) {
  return Promise.all(Array.from({ length: count }, () => t.person()))
}

it('pairs a reunion only when nicknames are reversed and place and date are the same', async () => {
  const [a, b, c, d] = await people(4)
  expect((await a.register(reunion())).state).toBe('comparing')
  expect((await c.register(reunion('겨울', '봄', { since: '2022-12-25' }))).state).toBe('comparing')
  expect((await d.register(reunion('겨울', '봄', { place: '다른 극장' }))).state).toBe('comparing')
  expect((await b.register(reunion(' 겨 울', '봄', { place: '달빛극장' }))).state).toBe('matched')
  expect((await a.mark()).state).toBe('matched')
  expect((await c.mark()).state).toBe('comparing')
})

it('holds a reunion when the same direction was registered twice', async () => {
  const [a, twin, b] = await people(3)
  await a.register(reunion())
  await twin.register(reunion())
  expect((await b.register(reunion('겨울', '봄'))).state).toBe('comparing')
})

it('pairs a crush only when the place and both birth dates are mirrored', async () => {
  const mine = ['1998-03-14', '1997-11-02'] as const
  const [a, b, ...others] = await people(7)
  expect((await a.register(crush(...mine))).state).toBe('comparing')
  for (const [i, near] of [
    crush('1997-11-02', '1998-03-15'), crush('1997-11-03', '1998-03-14'), crush('1998-03-14', '1997-11-02', { place: '다른 카페' }),
    crush('1997-11-02', '1998-03-14', { place: '달빛 카페 강남점' }), crush('1997-11-02', '1998-03-14', { placeType: 'work' }),
  ].entries()) expect((await others[i].register(near)).state, JSON.stringify(near)).toBe('comparing')
  expect((await b.register(crush('1997-11-02', '1998-03-14', { place: ' 달빛\u200b카페\u034f  시청점\ufeff' }))).state).toBe('matched')
  expect((await a.mark()).state).toBe('matched')
  for (const other of others) expect((await other.mark()).state).toBe('comparing')
})

it('pairs two people born on the same day, and holds when a third one fits', async () => {
  const same = crush('1998-03-14', '1998-03-14')
  const [a, b, c] = await people(3)
  expect((await a.register(same)).state).toBe('comparing')
  expect((await b.register(same)).state).toBe('matched')
  expect((await c.register(same)).state).toBe('comparing')
  await rematch()
  expect((await c.mark()).state).toBe('comparing')
})

it('refuses a crush without both birth dates', async () => {
  const [a] = await people(1)
  for (const blank of [crush(null, null), crush('1998-03-14', null), crush(null, '1997-11-02'), crush('1998-03-14', '')])
    await expect(a.register(blank), JSON.stringify(blank)).rejects.toMatchObject({ code: '22023' })
  expect((await a.mark()).state).toBe('none')
})

it('takes a crush from the age of 14, and keeps minors away from much older people', async () => {
  const [{ today }] = await t.admin<{ today: string }>("select (now() at time zone 'Asia/Seoul')::date::text today")
  const [{ late }] = await t.admin<{ late: string }>("select ($1::date - interval '14 years' + interval '1 day')::date::text late", [today])
  const year = Number(today.slice(0, 4))
  const born = (age: number) => `${year - age}-01-01`
  const adult = born(30)
  const [a] = await people(1)
  for (const [self, peer] of [
    [late, late], [late, born(15)], [born(15), late], [born(14), born(17)], [born(16), born(19)], [born(19), born(16)], [born(18), adult], [adult, born(18)],
  ]) await expect(a.register(crush(self, peer)), `${self} ${peer}`).rejects.toMatchObject({ code: '22023' })
  expect((await a.mark()).state).toBe('none')
  for (const [self, peer] of [[born(14), born(14)], [born(14), born(16)], [born(17), born(19)], [born(19), adult], [adult, born(60)]]) {
    const [one, two] = await people(2)
    expect((await one.register(crush(self, peer))).state, `${self} ${peer}`).toBe('comparing')
    expect((await two.register(crush(peer, self))).state, `${self} ${peer}`).toBe('matched')
  }
})

it('keeps a mark until the season ends, and takes none outside the collecting period', async () => {
  const [a, b] = await people(2)
  const [{ expires_at }] = await t.admin<{ expires_at: Date }>('select expires_at from public.memory_schedule')
  const config = () => t.as<{ registration_open: boolean; expires_at: string }>('anon', null, 'xauna_config()')
  expect(await config()).toMatchObject({ registration_open: true })
  expect(new Date((await config()).expires_at)).toEqual(expires_at)
  const kept = await a.register(crush('1998-03-14', '1997-11-02'))
  expect(new Date(kept.expires_at)).toEqual(expires_at)

  await t.admin("update public.memory_schedule set closes_at = now() - interval '1 second'")
  expect(await config()).toMatchObject({ registration_open: false })
  await expect(b.register(crush('1997-11-02', '1998-03-14'))).rejects.toMatchObject({ code: '42501' })
  expect((await a.mark()).state).toBe('comparing')
  await t.admin('delete from public.memory_schedule')
  expect(await config()).toMatchObject({ registration_open: false, expires_at: null })
  await expect(b.register(crush('1997-11-02', '1998-03-14'))).rejects.toMatchObject({ code: '42501' })
})

it('never compares a crush with a reunion', async () => {
  const [a, b] = await people(2)
  await a.register(reunion('봄', '겨울', { place: '달빛 카페' }))
  expect((await b.register(crush('1998-03-14', '1997-11-02', { place: '달빛 카페' }))).state).toBe('comparing')
})

it('does not compare while paused and compares again on resume without moving the end date', async () => {
  const [a, b] = await people(2)
  const mark = await a.register(reunion())
  expect((await a.mark('pause', mark.id)).state).toBe('paused')
  expect((await b.register(reunion('겨울', '봄'))).state).toBe('comparing')
  const resumed = await a.mark('resume', mark.id)
  expect(resumed.state).toBe('matched')
  expect(resumed.expires_at).toBe(mark.expires_at)
})

it('holds a match again when a second person fits before both agreed', async () => {
  const [a, b, c] = await people(3)
  await a.register(crush('1998-03-14', '1997-11-02'))
  expect((await b.register(crush('1997-11-02', '1998-03-14'))).state).toBe('matched')
  const { room } = await a.room()
  expect((await a.room('accept', room)).state).toBe('waiting')
  await c.register(crush('1997-11-02', '1998-03-14'))
  expect(await b.room('accept', room)).toEqual({ state: 'unavailable' })
  await rematch()
  for (const one of [a, b, c]) expect((await one.mark()).state).toBe('comparing')

  // Once only two are left they meet again, and an earlier yes does not count.
  await c.mark('delete', (await c.mark()).id)
  await rematch()
  const again = await a.room()
  expect(again.state).toBe('candidate')
  expect(again.room).not.toBe(room)
  await a.room('accept', again.room)
  expect((await b.room('accept', again.room)).state).toBe('connected')
  // An open chat stays open whoever registers later.
  await c.register(crush('1997-11-02', '1998-03-14'))
  await a.room('send', again.room, '안녕')
  expect((await b.room()).messages).toHaveLength(1)
})

it.each(['reject', 'delete'])('meets the right person after a wrong connection ended: %s', async how => {
  const [a, wrong, right] = await people(3)
  await a.register(crush('1998-03-14', '1997-11-02'))
  const other = await wrong.register(crush('1997-11-02', '1998-03-14'))
  if (how === 'delete') await wrong.mark('delete', other.id)
  else await a.room('reject', (await a.room()).room)
  expect((await right.register(crush('1997-11-02', '1998-03-14'))).state).toBe('comparing')
  // The finished one stays finished until its owner starts again.
  await rematch()
  expect((await a.mark()).state).toBe('ended')
  expect((await a.register(crush('1998-03-14', '1997-11-02'))).state).toBe('matched')
  expect((await right.mark()).state).toBe('matched')
})

const mine = () => crush('1998-03-14', '1997-11-02')
const theirs = () => crush('1997-11-02', '1998-03-14')

it('does not let someone push the right person out and take their place', async () => {
  const [a, b, impostor] = await people(3)
  await b.register(theirs())
  expect((await impostor.register(mine())).state).toBe('matched')
  await impostor.room('reject', (await impostor.room()).room)
  await impostor.register(theirs())
  // b still counts for everyone but the impostor, so nobody can tell who a means.
  expect((await a.register(mine())).state).toBe('comparing')
  await rematch()
  for (const one of [a, impostor]) expect((await one.mark()).state).toBe('comparing')
})

// Ends the connection of someone in the way named, like the screen does.
async function end(who: Person, how: string) {
  const { room } = await who.room()
  if (how === 'delete') await who.mark('delete', (await who.mark()).id)
  else await who.room(how, room)
}

it.each(['reject', 'leave', 'delete'])('never connects two people again after one of them ended it: %s', async how => {
  const [a, wrong] = await people(2)
  await a.register(mine())
  await wrong.register(theirs())
  if (how === 'leave') for (const one of [a, wrong]) await one.room('accept', (await one.room()).room)
  await end(a, how)
  await a.register(mine())
  expect((await wrong.register(theirs())).state).toBe('comparing')
  await rematch()
  for (const one of [a, wrong]) expect((await one.mark()).state).toBe('comparing')
})

it('meets the right person even when the wrong one registers again first', async () => {
  const [a, wrong, right] = await people(3)
  await a.register(mine())
  await wrong.register(theirs())
  await end(a, 'reject')
  await wrong.register(theirs())
  await right.register(theirs())
  expect((await a.register(mine())).state).toBe('matched')
  expect((await right.mark()).state).toBe('matched')
  expect((await wrong.mark()).state).toBe('comparing')
  // The wrong one coming back once more does not undo it.
  await wrong.mark('delete', (await wrong.mark()).id)
  await wrong.register(theirs())
  const { room } = await a.room()
  await a.room('accept', room)
  expect((await right.room('accept', room)).state).toBe('connected')
})

it('does not let a third person take the place of someone who said no', async () => {
  const [a, b, impostor] = await people(3)
  await a.register(mine())
  await b.register(theirs())
  await end(b, 'reject')
  await impostor.register(theirs())
  expect((await a.register(mine())).state).toBe('comparing')
  await rematch()
  for (const one of [a, impostor]) expect((await one.mark()).state).toBe('comparing')
})

it('looks for someone else after the one who left is blocked as the wrong person', async () => {
  const [a, wrong, right] = await people(3)
  const kept = await a.register(mine())
  await wrong.register(theirs())
  await end(wrong, 'reject')
  await right.register(theirs())
  expect(await a.room('report', kept.id, 'wrong_match')).toEqual({ state: 'unavailable', blocked: true })
  expect((await a.register(mine())).state).toBe('matched')
  expect((await right.mark()).state).toBe('matched')
})

it('forgets who ended a connection with the season or with either account', async () => {
  const kept = () => t.admin('select * from xauna_private.parted')
  for (const gone of [0, 1]) {
    const pair = await people(2)
    await pair[0].register(mine())
    await pair[1].register(theirs())
    await end(pair[0], 'reject')
    expect(await kept()).toMatchObject([{ owner_id: pair[0].id, other_id: pair[1].id }])
    await pair[gone].call('delete_my_account($1::uuid)', [pair[gone].id])
    expect(await kept()).toEqual([])
    await pair[1 - gone].call('delete_my_account($1::uuid)', [pair[1 - gone].id])
  }
  const [a, b] = await people(2)
  await a.register(mine())
  await b.register(theirs())
  await end(a, 'delete')
  await t.admin('select xauna_private.purge()')
  expect(await kept()).toHaveLength(1)
  await t.admin("update xauna_private.parted set expires_at = now() - interval '1 second'")
  await t.admin('select xauna_private.purge()')
  expect(await kept()).toEqual([])
})

it('does not tell outsiders that a connection ended', async () => {
  const [a, b, c, d] = await people(4)
  await a.register(mine())
  await b.register(theirs())
  const { room } = await a.room()
  await a.room('accept', room)
  await b.room('accept', room)
  await c.register(mine())
  await d.register(theirs())
  await a.room('leave', room)
  await rematch()
  for (const one of [c, d]) expect((await one.mark()).state).toBe('comparing')
})

it('opens chat only after both agree, and hides why a connection ended', async () => {
  const [a, b] = await people(2)
  await a.register(reunion())
  await b.register(reunion('겨울', '봄'))
  const { room } = await a.room()
  expect((await a.room('accept', room)).state).toBe('waiting')
  await expect(a.room('send', room, '안녕')).rejects.toThrow('Chat not open')
  expect((await a.room('cancel', room)).state).toBe('candidate')
  await a.room('accept', room)
  expect((await b.room()).state).toBe('candidate')
  expect((await b.room('accept', room)).state).toBe('connected')
  await a.room('send', room, '잘 지내?\n문득 생각나서')
  const inbox = await b.room()
  // An end time would tell when the other person registered.
  expect(Object.keys(inbox).sort()).toEqual(['kind', 'messages', 'room', 'state', 'unread'])
  expect(inbox.unread).toBe(1)
  expect(inbox.messages).toMatchObject([{ mine: false, body: '잘 지내?\n문득 생각나서' }])
  expect((await b.room('seen', room)).unread).toBe(0)
  expect(await b.room('leave', room)).toEqual({ state: 'unavailable' })
  expect(await a.room()).toEqual({ state: 'unavailable' })
  expect((await a.mark()).state).toBe('ended')
  expect((await b.mark()).state).toBe('ended')
  expect(await t.admin('select * from xauna_private.messages')).toEqual([])
})

it('never matches a blocked pair again', async () => {
  const [a, b] = await people(2)
  const first = await a.register(reunion())
  const second = await b.register(reunion('겨울', '봄'))
  const { room } = await a.room()
  await a.room('report', room, 'unwanted')
  await a.mark('delete', first.id)
  await b.mark('delete', second.id)
  await a.register(reunion())
  expect((await b.register(reunion('겨울', '봄'))).state).toBe('comparing')
  expect(await t.admin('select reason from xauna_private.reports')).toEqual([{ reason: 'unwanted' }])
})

it('deletes answers at the end of the period but still tells the owner it ended', async () => {
  const [a] = await people(1)
  await a.register(reunion())
  await t.admin("update xauna_private.marks set expires_at=now()-interval '1 second'")
  expect((await a.mark()).state).toBe('expired')
  await t.admin('select xauna_private.purge()')
  expect(await t.admin('select * from xauna_private.marks')).toEqual([])
  expect(await a.mark()).toEqual({ state: 'expired' })
  expect(await a.mark('delete')).toEqual({ state: 'none' })
})

it('rejects malformed input, missing consent, repeated probing and signed-out callers', async () => {
  const [a] = await people(1)
  for (const bad of [
    reunion('봄', ' 봄 '), reunion('봄', '겨울', { since: '' }), reunion('봄', '겨울', { since: '2022-02-30' }),
    reunion('봄', '겨울', { since: '2099-01-01' }), reunion('봄', '겨울', { phone: '010' }), reunion('', '겨울'),
    crush('1998-03-14', '1997-11-02', { place: ' ' }), crush('1998-03-14', '1997-11-02', { place: '\u200b\u3164\ufeff' }), crush('1998-03-14', '1997-11-02', { placeType: 'home' }), { kind: 'friend' }, [],
  ]) await expect(a.register(bad), JSON.stringify(bad)).rejects.toMatchObject({ code: '22023' })
  await expect(a.call("xauna_register('{}'::jsonb,true,false,'2026-12-25')")).rejects.toMatchObject({ code: '22023' })

  for (let i = 0; i < 5; i++) await a.mark('delete', (await a.register(reunion())).id)
  await expect(a.register(reunion())).rejects.toMatchObject({ code: 'XA429' })

  await expect(t.as('anon', null, "xauna_mark('read')")).rejects.toThrow('permission denied')
  await t.admin('delete from auth.sessions where id=$1', [a.id])
  await expect(a.mark()).rejects.toMatchObject({ code: '42501' })
})

it('exposes no table and only the intended functions', async () => {
  const rows = await t.admin<{ name: string; anon: boolean; member: boolean; server: boolean }>(`
    select p.proname name, has_function_privilege('anon',p.oid,'execute') anon,
      has_function_privilege('authenticated',p.oid,'execute') member,
      has_function_privilege('service_role',p.oid,'execute') server
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='xauna_private' or (n.nspname='public' and p.proname like 'xauna%')`)
  const allowed = (role: 'anon' | 'member' | 'server') => rows.filter(r => r[role]).map(r => r.name).sort()
  // xauna_postcards also asks for the web server's secret. See postcards.test.ts.
  expect(allowed('anon')).toEqual(['xauna_config', 'xauna_postcards'])
  expect(allowed('server')).toEqual(['xauna_alert_settle', 'xauna_insight', 'xauna_monitor_counts'])
  expect(allowed('member')).toEqual(['xauna_alert', 'xauna_alert_confirmable', 'xauna_alert_order',
    'xauna_config', 'xauna_dashboard', 'xauna_future_x', 'xauna_mark', 'xauna_register', 'xauna_room'])
  expect(await t.admin(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='xauna_private' and c.relkind='r' and (not c.relrowsecurity
      or has_table_privilege('authenticated',c.oid,'select,insert,update,delete')
      or has_table_privilege('anon',c.oid,'select,insert,update,delete'))`)).toEqual([])
})

const settle = (order: string, payer: string, amount: number, key: string) =>
  t.as<boolean>('service_role', null, 'xauna_alert_settle($1::uuid,$2::uuid,$3::int,$4)', [order, payer, amount, key])
const takeAlert = async () =>
  (await t.admin<{ email: string | null }>('select xauna_private.take_alert() email'))[0]?.email ?? null
type Person = Awaited<ReturnType<Database['person']>>
const alertOf = (who: Person, mark: string) => who.call('xauna_alert($1::uuid)', [mark])
const orderFor = (who: Person, mark: string) => who.call('xauna_alert_order($1::uuid)', [mark])
const confirmable = (who: Person, order: string) => who.call('xauna_alert_confirmable($1::uuid)', [order])

it('sells one alert per mark, refuses mismatched payments and emails once after a match', async () => {
  const [a, b, c] = await people(3)
  const mark = await a.register(reunion())
  expect(await alertOf(a, mark.id)).toBe('available')
  const order = await orderFor(a, mark.id)
  expect(order.amount).toBe(990)
  expect(await confirmable(a, order.order_id)).toEqual({ amount: 990, deliverable: true })
  expect(await confirmable(c, order.order_id)).toBeNull()
  await expect(orderFor(c, mark.id)).rejects.toMatchObject({ code: '40001' })

  expect(await settle(order.order_id, b.id, 990, 'key')).toBe(false)
  expect(await settle(order.order_id, a.id, 1, 'key')).toBe(false)
  expect(await settle(order.order_id, a.id, 990, 'key')).toBe(true)
  expect(await settle(order.order_id, a.id, 990, 'key')).toBe(true)
  expect(await settle(order.order_id, a.id, 990, 'other')).toBe(false)
  expect(await alertOf(a, mark.id)).toBe('active')
  expect(await takeAlert()).toBeNull()

  await b.register(reunion('겨울', '봄'))
  expect(await a.call('xauna_alert($1::uuid,true)', [mark.id])).toBe('muted')
  expect(await takeAlert()).toBeNull()
  expect(await a.call('xauna_alert($1::uuid,false)', [mark.id])).toBe('active')
  expect(await takeAlert()).toBe(a.email)
  expect(await takeAlert()).toBeNull()
  expect(await alertOf(a, mark.id)).toBe('sent')
})

it('gives every checkout its own order and accepts only one of them', async () => {
  const [a] = await people(1)
  const mark = await a.register(reunion())
  const [first, second] = [await orderFor(a, mark.id), await orderFor(a, mark.id)]
  expect(first.order_id).not.toBe(second.order_id)
  expect(await settle(first.order_id, a.id, 990, 'one')).toBe(true)
  expect(await confirmable(a, second.order_id)).toEqual({ amount: 990, deliverable: false })
  expect(await settle(second.order_id, a.id, 990, 'two')).toBe(false)
})

it('still knows an order whose mark was deleted, so an approved payment can be refunded', async () => {
  const [a] = await people(1)
  const mark = await a.register(reunion())
  const { order_id } = await orderFor(a, mark.id)
  await a.mark('delete', mark.id)
  expect(await confirmable(a, order_id)).toEqual({ amount: 990, deliverable: false })
  expect(await settle(order_id, a.id, 990, 'key')).toBe(false)
})

it.each(['reject', 'delete'])('emails a paid match even when the other person left first: %s', async how => {
  const [a, b] = await people(2)
  const mark = await a.register(reunion())
  await settle((await orderFor(a, mark.id)).order_id, a.id, 990, 'key')
  const other = await b.register(reunion('겨울', '봄'))
  if (how === 'reject') await b.room('reject', (await b.room()).room)
  else await b.mark('delete', other.id)
  expect((await a.mark()).state).toBe('ended')
  expect(await takeAlert()).toBe(a.email)
  expect(await alertOf(a, mark.id)).toBe('sent')
})

it('does not charge for a connection that already ended with the other period', async () => {
  const [a, b] = await people(2)
  const mark = await a.register(reunion())
  const { order_id } = await orderFor(a, mark.id)
  const other = await b.register(reunion('겨울', '봄'))
  expect((await confirmable(a, order_id)).deliverable).toBe(true)
  await t.admin("update xauna_private.marks set expires_at=now()-interval '1 second' where id=$1", [other.id])
  expect((await a.mark()).state).toBe('ended')
  expect((await confirmable(a, order_id)).deliverable).toBe(false)
  expect(await settle(order_id, a.id, 990, 'key')).toBe(false)
})

it('closing sales keeps delivering the alerts that were already paid', async () => {
  const [a, b] = await people(2)
  const mark = await a.register(reunion())
  await settle((await orderFor(a, mark.id)).order_id, a.id, 990, 'key')
  await t.admin('update xauna_private.settings set alerts_open=false')
  const other = await b.register(reunion('겨울', '봄'))
  await expect(orderFor(b, other.id)).rejects.toMatchObject({ code: '42501' })
  expect(await takeAlert()).toBe(a.email)
})

const rematch = () => t.admin('select xauna_private.rematch()')
it.each(['delete', 'pause', 'expire', 'account'])('compares the two who are left after a duplicate goes: %s', async how => {
  const [a, twin, b, stranger] = await people(4)
  await a.register(crush('1998-03-14', '1997-11-02'))
  const extra = await twin.register(crush('1998-03-14', '1997-11-02'))
  await b.register(crush('1997-11-02', '1998-03-14'))
  await stranger.register(reunion())
  await rematch()
  expect((await a.mark()).state).toBe('comparing')
  if (how === 'expire') {
    await t.admin("update xauna_private.marks set expires_at=now()-interval '1 second' where id=$1", [extra.id])
    await t.admin('select xauna_private.purge()')
  } else if (how === 'account') await t.admin('delete from auth.users where id=$1', [twin.id])
  else await twin.mark(how, extra.id)
  await rematch()
  expect([(await a.mark()).state, (await b.mark()).state]).toEqual(['matched', 'matched'])
  expect((await stranger.mark()).state).toBe('comparing')
})

it('stays fast in a popular place', async () => {
  const [seed, late] = await people(2)
  await seed.register(crush('1990-01-01', '1980-01-01'))
  // 1,500 people who all like someone born on the same day.
  await t.admin(`with people as (insert into auth.users(id) select gen_random_uuid() from generate_series(1,1500) returning id)
    insert into xauna_private.marks(owner_id,kind,bucket,self_token,peer_token,consent_version,expires_at)
    select p.id, m.kind, m.bucket, sha256(p.id::text::bytea), m.peer_token, '', now()+interval '1 day' from people p, xauna_private.marks m`)
  const start = performance.now()
  expect((await late.register(crush('1980-01-01', '1991-01-01'))).state).toBe('comparing')
  await rematch()
  // Comparing every pair took more than ten seconds here.
  expect(performance.now() - start).toBeLessThan(5000)
})

it('limits resuming but never pausing or deleting', async () => {
  const [a] = await people(1)
  const { id } = await a.register(reunion())
  for (let i = 0; i < 20; i++) {
    await a.mark('pause', id)
    await a.mark('resume', id)
  }
  await a.mark('pause', id)
  await expect(a.mark('resume', id)).rejects.toMatchObject({ code: 'XA429' })
  expect((await a.mark()).state).toBe('paused')
  expect((await a.mark('delete', id)).state).toBe('none')
})

it('lets someone block and report after the other person ended the chat', async () => {
  const [a, b] = await people(2)
  await a.register(reunion())
  await b.register(reunion('겨울', '봄'))
  const { room } = await a.room()
  await a.room('accept', room)
  await b.room('accept', room)
  await a.room('leave', room)
  expect(await b.room('send', room, '잠깐만')).toEqual({ state: 'unavailable' })
  await b.room('report', room, 'unwanted')
  await b.room('report', room, 'other')
  expect(await t.admin('select reporter_id, reason from xauna_private.reports')).toEqual([{ reporter_id: b.id, reason: 'unwanted' }])
  for (const person of [a, b]) await person.mark('delete', (await person.mark()).id)
  await a.register(reunion())
  expect((await b.register(reunion('겨울', '봄'))).state).toBe('comparing')
})

it.each(['room', 'mark'])('lets someone block and report after the other person deleted everything: by %s', async how => {
  const [a, b] = await people(2)
  const first = await a.register(reunion())
  const mine = await b.register(reunion('겨울', '봄'))
  const { room } = await a.room()
  await a.room('accept', room)
  await b.room('accept', room)
  await a.mark('delete', first.id)
  expect((await a.register(reunion())).state).toBe('comparing')
  expect((await b.mark()).state).toBe('ended')
  expect(await b.room('report', crypto.randomUUID(), 'unwanted')).toEqual({ state: 'unavailable' })
  expect(await t.admin('select * from xauna_private.reports')).toEqual([])
  expect(await b.room('report', how === 'room' ? room : mine.id, 'unwanted')).toEqual({ state: 'unavailable', blocked: true })
  expect(await t.admin('select reporter_id, reported_id from xauna_private.reports')).toEqual([{ reporter_id: b.id, reported_id: a.id }])
  expect((await b.register(reunion('겨울', '봄'))).state).toBe('comparing')
})

it('does not fail when the reported account no longer exists', async () => {
  const [a, b] = await people(2)
  await a.register(reunion())
  const mine = await b.register(reunion('겨울', '봄'))
  await a.call('delete_my_account($1::uuid)', [a.id])
  expect((await b.mark()).state).toBe('ended')
  expect(await b.room('report', mine.id, 'unwanted')).toEqual({ state: 'unavailable', blocked: true })
  expect(await t.admin('select * from xauna_private.blocks')).toEqual([])
})

it('lets someone report from a box opened after the chat ended', async () => {
  const [a, b, c] = await people(3)
  await a.register(reunion())
  const mine = await b.register(reunion('겨울', '봄'))
  const { room } = await a.room()
  await a.room('leave', room)
  expect(await b.room()).toEqual({ state: 'unavailable' })
  const stranger = await c.register(reunion('낯선', '사람'))
  await b.room('report', stranger.id, 'unwanted')
  await b.room('report', null, 'unwanted')
  expect(await t.admin('select * from xauna_private.reports')).toEqual([])
  await b.room('report', mine.id, 'unwanted')
  expect(await t.admin('select reporter_id, reported_id from xauna_private.reports')).toEqual([{ reporter_id: b.id, reported_id: a.id }])
})

it('replaces a finished mark only when the new one is accepted, and never a live one', async () => {
  const [a, b] = await people(2)
  const first = await a.register(crush('1998-03-14', '1997-11-02'))
  await expect(a.register(crush('1998-03-14', '1997-11-03'))).rejects.toMatchObject({ code: '23505' })
  await b.register(crush('1997-11-02', '1998-03-14'))
  await expect(a.register(crush('1998-03-14', '1997-11-03'))).rejects.toMatchObject({ code: '23505' })
  await a.room('reject', (await a.room()).room)
  await t.admin("update xauna_private.action_limits set used = 5 where action = 'register'")
  await expect(a.register(crush('1998-03-14', '1997-11-03'))).rejects.toMatchObject({ code: 'XA429' })
  expect(await a.mark()).toMatchObject({ state: 'ended', id: first.id })
  await t.admin('delete from xauna_private.action_limits')
  expect((await a.register(crush('1998-03-14', '1997-11-03'))).state).toBe('comparing')
  expect((await b.mark()).state).toBe('ended')
})

it('puts a refused alert off for a day and moves on to the next one', async () => {
  const pair = await people(2)
  const marks = [await pair[0].register(reunion()), await pair[1].register(reunion('겨울', '봄'))]
  for (const [i, person] of pair.entries()) {
    await t.admin(`with paid as (insert into xauna_private.orders(owner_id, mark_id, amount, payment_digest, paid_at)
      values ($1, $2, 990, decode($3, 'hex'), now()) returning id)
      insert into xauna_private.alerts(mark_id, order_id) select $2, id from paid`, [person.id, marks[i].id, '0' + i])
  }
  const take = async (refused: boolean) => t.db.transaction(async tx => {
    const [{ email }] = (await tx.query<{ email: string | null }>('select xauna_private.take_alert() email')).rows
    if (refused) await tx.query('select xauna_private.defer_alert($1)', [email])
    return email
  })
  expect(await take(true)).toBe(pair[0].email)
  expect(await take(false)).toBe(pair[1].email)
  expect(await take(false)).toBeNull()
  await t.admin("update xauna_private.alerts set failed_at = failed_at - interval '25 hours' where failed_at is not null")
  expect(await take(false)).toBe(pair[0].email)
  expect(await take(false)).toBeNull()
})

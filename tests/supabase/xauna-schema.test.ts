// @vitest-environment node
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { vector } from '@electric-sql/pglite-pgvector'
import { afterEach, expect, it, vi } from 'vitest'
import { openDatabase, platform, reunion } from './xauna-db'

vi.setConfig({ testTimeout: 60_000 })

const xauna = '20261223150000_xauna.sql'
const open: { close(): Promise<void> }[] = []
afterEach(async () => { for (const db of open.splice(0)) await db.close() })

type Row = { item: string; ok: boolean; detail: string }

it('passes the read-only deployment check, and the check notices a loosened permission', async () => {
  const t = await openDatabase()
  open.push(t)
  const check = await readFile('supabase/checks/xauna.sql', 'utf8')
  const run = () => t.db.transaction(async tx => {
    await tx.exec('set transaction read only')
    return (await tx.query<Row>(check)).rows
  })
  const rows = await run()
  expect(rows).toHaveLength(9)
  expect(rows.filter(row => !row.ok)).toEqual([])
  expect(rows.at(-1)!.detail).toBe('등록 열림 · 알림 열림 · 가격 990원')

  await t.db.exec(`
    grant select(kind) on xauna_private.marks to authenticated;
    alter table xauna_private.rooms disable row level security;
    grant execute on function public.xauna_alert_settle(uuid,uuid,integer,text) to anon;
    grant execute on function xauna_private.take_alert() to service_role;
    delete from cron.job where jobname = 'xauna-purge';`)
  expect((await run()).filter(row => !row.ok).map(row => row.detail)).toEqual([
    'rooms',
    'authenticated marks',
    '초과 anon xauna_alert_settle(uuid,uuid,integer,text), 초과 service_role take_alert()',
    'xauna-purge',
  ])
})

it('deletes Xauna data with the shared account and keeps only an anonymous payment record', async () => {
  const t = await openDatabase()
  open.push(t)
  const [a, b] = [await t.person(), await t.person()]
  const mark = await a.register(reunion())
  await a.call('xauna_alert_order($1::uuid)', [mark.id])
  await b.register(reunion('겨울', '봄'))
  const { room } = await a.room()
  await a.room('report', room, 'other')
  // The account deletion that x-mas already offers.
  await a.call('delete_my_account($1::uuid)', [a.id])

  expect(await t.admin('select owner_id from xauna_private.marks')).toEqual([{ owner_id: b.id }])
  expect(await t.admin('select * from xauna_private.rooms')).toEqual([])
  expect(await t.admin('select * from xauna_private.blocks')).toEqual([])
  expect(await t.admin('select owner_id from xauna_private.orders')).toEqual([{ owner_id: null }])
  expect(await t.admin('select reporter_id, reported_id from xauna_private.reports'))
    .toEqual([{ reporter_id: null, reported_id: b.id }])
})

/** Every definition and permission that belongs to x-mas or the platform, as text. */
async function snapshot(db: PGlite) {
  const { rows } = await db.query<{ line: string }>(`
    with spaces as (select oid, nspname from pg_namespace
      where nspname in ('public','memory_private','auth','cron')),
    tables as (select c.*, c.oid::regclass::text as label from pg_class c join spaces s on s.oid = c.relnamespace)
    select concat_ws(' | ', 'schema', nspname, nspacl::text) line from pg_namespace
      where nspname in ('public','memory_private','auth','cron','extensions')
    union all select concat_ws(' | ', 'function', pg_get_functiondef(p.oid), p.proowner::regrole::text, p.proacl::text)
      from pg_proc p join spaces s on s.oid = p.pronamespace where p.prokind in ('f','p')
    union all select concat_ws(' | ', 'relation', label, relkind::text, relrowsecurity::text, relacl::text) from tables
    union all select concat_ws(' | ', 'column', t.label, a.attname, format_type(a.atttypid, a.atttypmod),
        a.attnotnull::text, a.attacl::text, pg_get_expr(d.adbin, d.adrelid))
      from pg_attribute a join tables t on t.oid = a.attrelid
      left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
      where a.attnum > 0 and not a.attisdropped and t.relkind in ('r','v')
    union all select concat_ws(' | ', 'constraint', t.label, c.conname, pg_get_constraintdef(c.oid))
      from pg_constraint c join tables t on t.oid = c.conrelid
    union all select concat_ws(' | ', 'index', pg_get_indexdef(t.oid)) from tables t where t.relkind = 'i'
    union all select concat_ws(' | ', 'trigger', pg_get_triggerdef(g.oid))
      from pg_trigger g join tables t on t.oid = g.tgrelid where not g.tgisinternal
    union all select concat_ws(' | ', 'policy', to_jsonb(p)::text) from pg_policies p
      where p.schemaname in ('public','memory_private')
    union all select concat_ws(' | ', 'default', defaclnamespace::regnamespace::text, defaclobjtype::text, defaclacl::text)
      from pg_default_acl
    union all select concat_ws(' | ', 'extension', extname) from pg_extension
    union all select concat_ws(' | ', 'job', jobname) from cron.job
    order by line`)
  return rows.map(row => row.line)
}

it('adds only its own objects to the shared project, and the documented rollback removes all of them', async () => {
  const db = new PGlite({ extensions: { pgcrypto, vector } })
  open.push(db)
  await db.exec(platform)
  const apply = async (name: string) => db.exec((await readFile('supabase/migrations/' + name, 'utf8'))
    .replace('create extension if not exists pg_cron;', ''))
  const names = (await readdir('supabase/migrations')).filter(name => name.endsWith('.sql')).sort()
  // The school catalog is rows only and slow to load.
  for (const name of names) if (name < xauna && !name.endsWith('_school_data.sql')) await apply(name)

  const before = await snapshot(db)
  expect(before.length).toBeGreaterThan(100)
  for (const name of names) if (name >= xauna) await apply(name)
  const after = await snapshot(db)
  expect(before.filter(line => !after.includes(line))).toEqual([])
  const added = after.filter(line => !before.includes(line))
  expect(added.filter(line => !/^(function \| CREATE OR REPLACE FUNCTION public\.xauna_|job \| xauna-(purge|rematch|postcards)$)/.test(line))).toEqual([])
  expect(added).toHaveLength(14)

  const guide = await readFile('supabase/README.md', 'utf8')
  const rollback = guide.split('## 되돌리기')[1].match(/```sql\n([\s\S]+?)```/)![1]
  await db.exec(rollback)
  expect(await snapshot(db)).toEqual(before)
  expect((await db.query("select 1 from pg_namespace where nspname = 'xauna_private'")).rows).toEqual([])
})

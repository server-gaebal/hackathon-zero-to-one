import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { vector } from '@electric-sql/pglite-pgvector'

// Supabase provides these roles, auth functions and the scheduler. Everything
// else under test comes from the real migrations.
export const platform = `
  create role anon; create role authenticated; create role service_role;
  create schema extensions; grant usage on schema extensions to anon, authenticated;
  create schema auth; grant usage on schema auth to authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
  create table auth.sessions(id uuid primary key, user_id uuid, created_at timestamptz, not_after timestamptz);
  create table auth.identities(user_id uuid, provider text, provider_id text, identity_data jsonb);
  create function auth.jwt() returns jsonb language sql stable as $$
    select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
  create schema cron;
  create table cron.job(jobid serial, jobname text);
  create table cron.job_run_details(jobid int, end_time timestamptz);
  create function cron.schedule(text,text,text) returns int language sql as $$
    insert into cron.job(jobname) values ($1) returning jobid $$;
  create function cron.unschedule(int) returns int language sql as $$
    delete from cron.job where jobid=$1 returning jobid $$;
`

export const consent = '2026-12-24'

export async function openDatabase() {
  const db = new PGlite({ extensions: { pgcrypto, vector } })
  await db.exec(platform)
  const folder = 'supabase/migrations/'
  for (const name of (await readdir(folder)).sort()) {
    if (!name.endsWith('.sql') || name.endsWith('_school_data.sql')) continue
    const sql = await readFile(folder + name, 'utf8')
    await db.exec(sql.replace('create extension if not exists pg_cron;', ''))
  }
  await db.exec(`update xauna_private.settings set registration_open=true, alerts_open=true;
    insert into public.memory_schedule(closes_at, opens_at, expires_at)
      values (now() + interval '7 days', now() + interval '7 days', now() + interval '14 days')`)

  async function admin<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    return (await db.query<T>(sql, params)).rows
  }

  async function as<T>(role: 'anon' | 'authenticated' | 'service_role', user: string | null, sql: string, params: unknown[] = []) {
    const claims = user ? { sub: user, session_id: user, app_metadata: { provider: 'google' } } : {}
    return db.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)])
      await tx.exec('set local role ' + role)
      return (await tx.query<{ value: T }>('select ' + sql + ' as value', params)).rows[0].value
    })
  }

  async function person() {
    const id = crypto.randomUUID()
    const email = id + '@example.invalid'
    await db.query('insert into auth.users values ($1,$2,now())', [id, email])
    await db.query('insert into auth.sessions values ($1,$1,now(),null)', [id])
    await db.query("insert into auth.identities values ($1::uuid,'google',$1::text,jsonb_build_object('email',$2::text))", [id, email])
    const call = <T = any>(sql: string, params: unknown[] = []) => as<T>('authenticated', id, sql, params)
    return {
      id, email, call,
      register: (mark: object) =>
        call('xauna_register($1::jsonb,true,true,$2)', [JSON.stringify(mark), consent]),
      mark: (action = 'read', expected: string | null = null) => call('xauna_mark($1,$2::uuid)', [action, expected]),
      room: (action = 'read', expected: string | null = null, content: string | null = null) =>
        call('xauna_room($1,$2::uuid,$3)', [action, expected, content]),
    }
  }

  return { db, admin, as, person, close: () => db.close() }
}

export const reunion = (self = '봄', peer = '겨울', more = {}) =>
  ({ kind: 'reunion', self, peer, place: '달빛 극장', since: '2022-12-24', ...more })
export const crush = (selfBirth: string | null, peerBirth: string | null, more = {}) =>
  ({ kind: 'crush', placeType: 'cafe', place: '달빛 카페 시청점', selfBirth, peerBirth, ...more })

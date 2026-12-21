// @vitest-environment node
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { vector } from '@electric-sql/pglite-pgvector'
import { expect, it } from 'vitest'

// Supply Supabase's auth functions and scheduler locally. The actual RLS,
// matching, session, consent and chat functions come from the migrations.
const platform = `
  create role anon;
  create role authenticated;
  create role service_role;
  create schema extensions;
  grant usage on schema extensions to anon, authenticated;
  create schema auth;
  grant usage on schema auth to authenticated;
  create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
  create table auth.sessions(id uuid primary key, user_id uuid, created_at timestamptz, not_after timestamptz);
  create table auth.identities(user_id uuid, provider text, provider_id text, identity_data jsonb);
  create function auth.jwt() returns jsonb language sql stable as $$
    select current_setting('request.jwt.claims',true)::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$
    select (auth.jwt()->>'sub')::uuid $$;
  create schema cron;
  create table cron.job(jobid serial, jobname text);
  create function cron.schedule(text,text,text) returns int language sql as $$
    insert into cron.job(jobname) values ($1) returning jobid $$;
  create function cron.unschedule(int) returns int language sql as $$
    delete from cron.job where jobid=$1 returning jobid $$;
`

it('preserves v1 letters and chats while new matches use categories and a two-month window', async () => {
  const db = new PGlite({ extensions: { pgcrypto, vector } })
  try {
    await db.exec(platform)
    const folder = 'supabase/migrations'
    const category = '20261221000000_category_matching.sql'
    for (const name of (await readdir(folder)).sort()) {
      if (name >= category || !name.endsWith('.sql') || name.endsWith('_school_data.sql')) continue
      const sql = await readFile(folder + '/' + name, 'utf8')
      await db.exec(sql.replace('create extension if not exists pg_cron;', ''))
    }
    await db.exec(`
      insert into memory_schedule(closes_at,opens_at,expires_at)
        values(now()+interval '1 hour',now()+interval '1 day',now()+interval '2 days');
      insert into auth.users(id) select gen_random_uuid() from generate_series(1,3);
      insert into memory_letters(owner_id,answers,adult,processing,reconnect,consent_version)
        select id,'{"type":"A"}',true,true,true,'2026-12-19' from auth.users;
      insert into memory_private.a_facts(owner_id,self_token,partner_token,place_token)
        select id,uuid_send(id),uuid_send(gen_random_uuid()),uuid_send(id) from auth.users;
      insert into memory_private.rooms(first_id,second_id,first_yes,second_yes,messages)
        select ids[1],ids[2],true,true,'[{"first":true,"code":"text:안녕"}]'
        from (select array_agg(id order by id) ids from auth.users) t;
      update memory_private.a_facts set paired=true
        where exists (select from memory_private.rooms where owner_id in(first_id,second_id));
    `)
    const oldRows = `select l.*, f.self_token,f.partner_token,f.place_token,f.paired,r.*
      from memory_letters l join memory_private.a_facts f using(owner_id)
      left join memory_private.rooms r on owner_id in(first_id,second_id) order by owner_id`
    const before = (await db.query(oldRows)).rows
    expect(before).toHaveLength(3)
    await db.exec(await readFile(folder + '/' + category, 'utf8'))
    expect((await db.query(oldRows)).rows).toEqual(before)
    expect((await db.query("select memory_config() #> '{questions,placeTypes}' ? 'introduction' as enabled")).rows)
      .toEqual([{ enabled: true }])

    await db.exec('delete from auth.users; delete from memory_schedule;')
    await db.exec(await readFile('supabase/checks/memory.sql', 'utf8'))
    await db.exec(await readFile('supabase/checks/place_vectors.sql', 'utf8'))
  } finally {
    await db.close()
  }
}, 30_000)

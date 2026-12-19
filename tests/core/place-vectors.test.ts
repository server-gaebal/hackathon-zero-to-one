// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { vector } from '@electric-sql/pglite-pgvector'
import { expect, it } from 'vitest'

it('uses cosine distance over public place aliases with read-only access through the RPC', async () => {
  const db = new PGlite({ extensions: { vector } })
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema extensions;
      create schema memory_private;
      grant usage on schema extensions to anon, authenticated;
    `)
    await db.exec(await readFile('supabase/migrations/20261219190000_place_vectors.sql', 'utf8'))
    await db.exec(await readFile('supabase/checks/place_vectors.sql', 'utf8'))
    expect((await db.query('select * from memory_private.place_vectors')).rows).toHaveLength(0)
  } finally {
    await db.close()
  }
}, 30_000)

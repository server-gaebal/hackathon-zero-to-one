// @vitest-environment node
import { expect, it } from 'vitest'
import { openDatabase, crush } from './xauna-db'

it('restricts the dashboard to the verified active Google account and counts mutual relationships once', async () => {
  const db = await openDatabase()
  try {
    const [admin, a, b, c] = await Promise.all(Array.from({ length: 4 }, () => db.person()))
    const rpc = 'public.xauna_dashboard()'
    const counts = 'public.xauna_monitor_counts()'
    await expect(db.as('anon', null, counts)).rejects.toThrow()
    await expect(a.call(counts)).rejects.toThrow()
    expect(await db.as('service_role', null, counts)).toMatchObject({
      future: { registered: 0, matched: 0, pairs: 0 },
    })
    await expect(db.as('anon', null, rpc)).rejects.toThrow()
    await expect(a.call(rpc)).rejects.toThrow('Dashboard access denied')
    await db.admin("update auth.users set email='xauna.connect@gmail.com' where id=$1", [admin.id])
    await expect(admin.call(rpc)).rejects.toThrow()
    await db.admin(
      `update auth.identities set identity_data='{"email":"xauna.connect@gmail.com","email_verified":true}' where user_id=$1`,
      [admin.id],
    )
    const empty = { registered: 0, matched: 0, pairs: 0 }
    expect(await admin.call(rpc)).toEqual({ reunion: empty, crush: empty, future: empty })
    await a.register(crush('1998-03-14', '1997-11-02'))
    await b.register(crush('1997-11-02', '1998-03-14'))
    const { room } = await a.room()
    await a.room('accept', room)
    expect((await admin.call(rpc)).crush).toEqual({ ...empty, registered: 2 })
    await b.room('accept', room)
    await db.admin(
      `insert into memory_letters(owner_id,answers,adult,processing,reconnect,consent_version)
      select id,'{"type":"A","matchVersion":2}',true,true,true,'2026-12-19' from auth.users where id in ($1,$2)`,
      [a.id, b.id],
    )
    await db.admin(
      'insert into memory_private.rooms(first_id,second_id,first_yes,second_yes) values($1,$2,true,true)',
      [a.id, b.id],
    )
    for (const who of [a, b, c]) {
      await db.admin(
        `insert into xauna_private.future_profiles(owner,token,born,profile)
        values ($1,$1,1998,jsonb_build_object('same',true,'gender',$2::text))`,
        [who.id, who === a ? '남성' : '여성'],
      )
    }
    await db.admin(
      `insert into xauna_private.future_votes values
      ($1,$2,'like'),($2,$1,'like'),($1,$3,'like'),($3,$1,'like')`,
      [a.id, b.id, c.id],
    )
    const pair = { registered: 2, matched: 2, pairs: 1 }
    expect(await admin.call(rpc)).toEqual({
      reunion: pair,
      crush: pair,
      future: { registered: 3, matched: 3, pairs: 2 },
    })
    await db.admin('update xauna_private.future_profiles set paused=true where owner=$1', [a.id])
    await db.admin('update memory_private.rooms set closed=true')
    expect((await admin.call(rpc)).future).toEqual({ ...empty, registered: 2 })
    expect((await admin.call(rpc)).reunion).toEqual({ ...empty, registered: 2 })
    await db.admin('delete from auth.sessions where user_id=$1', [admin.id])
    await expect(admin.call(rpc)).rejects.toThrow()
  } finally {
    await db.close()
  }
}, 60000)

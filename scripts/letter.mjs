import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'

// One local rehearsal per server, with a fixed fictional second participant.
const db = new PGlite({ extensions: { pgcrypto } })
await db.exec(`
create role anon;
create role authenticated;
create schema extensions;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated;
`)
for (const migration of [
  '030000_memory',
  '040000_red_letter_scoring',
  '070000_conservative_red_matching',
  '080000_structured_places',
]) {
  const folder = migration === '030000_memory' ? 'migrations' : 'rehearsal'
  await db.exec(await readFile('supabase/' + folder + '/20261219' + migration + '.sql', 'utf8'))
}
const me = crypto.randomUUID(),
  partner = crypto.randomUUID()
await db.query('insert into auth.users values ($1),($2)', [me, partner])
const fixture = {
  type: 'A',
  self: { name: '이봄날', birthday: '05-14', occupation: { type: 'job', name: '프로덕트 디자이너' } },
  partner: {
    name: '김가람',
    birthday: '12-25',
    occupation: { type: 'student', name: '한국대학교' },
    ageRelation: 'younger',
  },
  meetingPlace: { type: 'school', detail: '중앙도서관 앞' },
  relationship: { startedAt: '2023-12-24', durationYears: 1, durationMonths: 3 },
}
async function handle({ action, answers, adult, processing, reconnect, room, preset }) {
  return db.transaction(async (tx) => {
    async function as(id) {
      await tx.exec('set local role authenticated')
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id])
    }
    const exchange = async (op, code) =>
      (await tx.query('select memory_room($1,$2,$3) as result', [op, room ?? null, code ?? null]))
        .rows[0].result
    if (action === 'reset') {
      await tx.exec(
        "delete from memory_letters; delete from memory_schedule; insert into memory_schedule(closes_at,opens_at,expires_at) values(now()+interval '1 day',now()+interval '1 day',now()+interval '2 days')",
      )
    }
    await as(me)
    if (action === 'seal') {
      await tx.query('select seal_memory($1,$2,$3,$4)', [
        JSON.stringify(answers),
        adult === true,
        processing === true,
        reconnect === true,
      ])
      await as(partner)
      await tx.query('select seal_memory($1,true,true,true)', [JSON.stringify(fixture)])
      await as(me)
    } else if (action === 'open') {
      if (!(await tx.query('select 1 from memory_letters')).rows.length) throw Error()
      await tx.exec(
        'reset role; update memory_schedule set closes_at=now(),opens_at=now() where matched_at is null; select memory_private.assign_pairs()',
      )
      await as(me)
    } else if (action === 'simulate') {
      if ((await exchange('read')).state !== 'waiting') throw Error()
      await as(partner)
      if ((await exchange('accept')).state !== 'connected') throw Error()
      await exchange('send', 'winter')
      await as(me)
    } else if (['accept', 'send', 'reject', 'block', 'report'].includes(action)) {
      await exchange(action, preset)
    }
    const letter = (await tx.query('select answers from memory_letters')).rows[0]
    const { state } = (await tx.query('select memory_config() as config')).rows[0].config
    if (!letter) return { state: state === 'collecting' ? 'start' : 'expired' }
    if (state !== 'open') return { state: 'sealed', names: letter.answers }
    return exchange('read')
  })
}
await handle({ action: 'reset' })
const server = await createServer({
  server: { host: '127.0.0.1', port: 5197, strictPort: true, cors: false },
  plugins: [
    {
      name: 'local-letter',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (req.url === '/') req.url = '/letter.html'
          if (req.url !== '/api/letter') return next()
          if (
            req.method !== 'POST' ||
            req.headers.origin !== 'http://127.0.0.1:5197' ||
            req.headers['content-type'] !== 'application/json'
          ) {
            res.writeHead(403).end()
            return
          }
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Cache-Control', 'no-store')
          try {
            let body = ''
            req.setEncoding('utf8')
            for await (const chunk of req) {
              body += chunk
              if (body.length > 16000) throw Error()
            }
            res.end(JSON.stringify(await handle(JSON.parse(body))))
          } catch (e) {
            res.statusCode = 400
            res.end(
              JSON.stringify({
                error:
                  e.code === '22023'
                    ? '입력한 날짜와 필수 항목을 확인해 주세요.'
                    : '진행 상태를 확인하고 새로고침해 주세요.',
              }),
            )
          }
        })
      },
    },
  ],
})
await server.listen()
server.printUrls()

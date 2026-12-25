// Isolated local accounts. No production credentials or external database.
import { createServer } from 'vite'
import { futureDb } from './future-db.mjs'
const { call } = await futureDb()
const sessions = new Map()
function sessionFor(req, res, create = false) {
  const token = req.headers.cookie?.match(/(?:^|; *)xauna_future_test=([a-f0-9-]+)/)?.[1]
  if (sessions.has(token)) return sessions.get(token)
  if (!create) return
  const session = crypto.randomUUID()
  const id = crypto.randomUUID()
  sessions.set(session, id)
  res.setHeader('Set-Cookie', 'xauna_future_test=' + session + '; HttpOnly; SameSite=Strict; Path=/')
  return id
}
const server = await createServer({
  server: { host: '127.0.0.1', port: 5197, strictPort: true },
  plugins: [
    {
      name: 'local-future-x',
      transformIndexHtml() {
        return [{ tag: 'meta', attrs: { name: 'xauna-local-test', content: 'true' }, injectTo: 'head' }]
      },
      configureServer({ middlewares }) {
        middlewares.use('/__future', async (req, res) => {
          if (req.method !== 'POST' || req.headers.origin !== 'http://127.0.0.1:5197')
            return res.writeHead(403).end()
          try {
            let data = ''
            for await (const chunk of req) {
              data += chunk
              if (data.length > 8192) throw Error()
            }
            const { cmd, payload } = JSON.parse(data)
            const id = sessionFor(req, res, cmd === 'save')
            if (!id) return res.end('null')
            res.end(JSON.stringify(await call(id, cmd, payload)))
          } catch {
            res.writeHead(400).end()
          }
        })
      },
    },
  ],
})
await server.listen()
server.printUrls()

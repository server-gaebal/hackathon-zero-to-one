import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createSession } from './src/christmas/session'

// Only the development server runs this simulator. No database or raw answers.
function demoServer(): Plugin {
  const sessions = new Map<string, ReturnType<typeof createSession>>()
  return {
    name: 'christmas-demo',
    configureServer(server) {
      server.middlewares.use('/__christmas', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        try {
          if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') throw Error()
          let body = ''
          for await (const chunk of req) {
            body += chunk
            if (body.length > 1024) throw Error()
          }
          const { id, command } = JSON.parse(body)
          if (typeof id !== 'string' || id.length !== 36) throw Error()
          let session = sessions.get(id)
          if (!session && command.action === 'seal') {
            if (sessions.size >= 100) throw Error()
            session = createSession()
            sessions.set(id, session)
            setTimeout(() => sessions.delete(id), 30 * 60 * 1000).unref()
          }
          if (!session) {
            res.statusCode = 410
            res.end()
            return
          }
          res.end(JSON.stringify(session(command)))
        } catch {
          res.statusCode = 400
          res.end()
        }
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), demoServer()],
})

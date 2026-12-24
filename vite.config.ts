import { execFileSync } from 'node:child_process'
import { attachSauna } from './server/sauna'
import { stories } from './api/stories'
import { scores } from './api/scores'
import { defineConfig, type Connect } from 'vite'
import carol from './api/carol'
import react from '@vitejs/plugin-react'

import { attachDates } from './server/dates'
import { attachPlaza } from './server/plaza'

function setupPublicRoutes(middlewares: Connect.Server) {
  middlewares.use((req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!['/sauna/index.html', '/sauna', '/sauna/', '/index.html'].includes(url.pathname)) return next()
    res.writeHead(308, { Location: '/' + url.search }).end()
  })
  middlewares.use('/api/carol', carol)
}

export default defineConfig({
  base: './',
  // Use the same cross-account mode for letters and notifications on production.
  define: process.env.VERCEL_ENV === 'production'
    ? { 'import.meta.env.VITE_MEMORY_MODE': JSON.stringify('paired') }
    : {},
  plugins: [
    react(),
    {
      name: 'plaza-websocket',
      configResolved(config) {
        execFileSync(process.execPath, ['scripts/sauna-assets.mjs'], { cwd: config.root })
      },
      configureServer({ httpServer, middlewares }) {
        setupPublicRoutes(middlewares)
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        if (httpServer) {
          attachSauna(httpServer)
          attachPlaza(httpServer)
          attachDates(httpServer)
        }
      },
      configurePreviewServer({ httpServer, middlewares }) {
        setupPublicRoutes(middlewares)
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        attachSauna(httpServer)
        attachPlaza(httpServer)
        attachDates(httpServer)
      },
    },
  ],
})

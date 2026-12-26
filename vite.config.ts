import { execFileSync } from 'node:child_process'
import { attachSauna } from './server/sauna'
import { stories } from './api/stories'
import { scores } from './api/scores'
import { saunaInsight } from './server/sauna-insight'
import { defineConfig, loadEnv, type Connect, type ResolvedConfig } from 'vite'
import carol from './api/carol'
import react from '@vitejs/plugin-react'

import { attachDates } from './server/dates'
import { attachPlaza } from './server/plaza'

function setupPublicRoutes(middlewares: Connect.Server, config: ResolvedConfig) {
  middlewares.use((req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!['/sauna/index.html', '/sauna', '/sauna/', '/index.html'].includes(url.pathname)) return next()
    res.writeHead(308, { Location: '/' + url.search }).end()
  })
  middlewares.use('/api/carol', carol)
  const env = loadEnv(config.mode, config.envDir, [
    'VITE_SUPABASE_', 'SUPABASE_SERVICE_ROLE_KEY', 'SAUNA_INSIGHT_', 'OPENAI_API_KEY', 'GEMINI_API_KEY',
  ])
  middlewares.use('/api/sauna-insight', saunaInsight(env))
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
      configureServer({ httpServer, middlewares, config }) {
        setupPublicRoutes(middlewares, config)
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        if (httpServer) {
          attachSauna(httpServer, undefined, loadEnv(config.mode, config.envDir, 'VITE_SUPABASE_'))
          attachPlaza(httpServer)
          attachDates(httpServer)
        }
      },
      configurePreviewServer({ httpServer, middlewares, config }) {
        setupPublicRoutes(middlewares, config)
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        attachSauna(httpServer, undefined, loadEnv(config.mode, config.envDir, 'VITE_SUPABASE_'))
        attachPlaza(httpServer)
        attachDates(httpServer)
      },
    },
  ],
})

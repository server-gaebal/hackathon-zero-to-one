import { stories } from './api/stories'
import { scores } from './api/scores'
import { defineConfig, type Connect } from 'vite'
import carol from './api/carol'
import placeSearch from './api/place-search'
import react from '@vitejs/plugin-react'

import { attachDates } from './server/dates'
import { attachPlaza } from './server/plaza'

function setupPublicRoutes(middlewares: Connect.Server) {
  middlewares.use('/api/carol', carol)
  middlewares.use('/api/place-search', placeSearch)
  middlewares.use((req, _res, next) => {
    req.url = req.url?.replace(/^\/carol\/?(?=\?|$)/, '/carol/index.html')
    next()
  })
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
      configureServer({ httpServer, middlewares }) {
        setupPublicRoutes(middlewares)
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        if (httpServer) {
          attachPlaza(httpServer)
          attachDates(httpServer)
        }
      },
      configurePreviewServer({ httpServer, middlewares }) {
        setupPublicRoutes(middlewares)
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        attachPlaza(httpServer)
        attachDates(httpServer)
      },
    },
  ],
})

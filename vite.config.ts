import { stories } from './api/stories'
import { scores } from './api/scores'
import { defineConfig, type Connect } from 'vite'
import carol from './api/carol'
import react from '@vitejs/plugin-react'

import { attachDates } from './server/dates'
import { attachPlaza } from './server/plaza'

function setupCarol(middlewares: Connect.Server) {
  middlewares.use('/api/carol', carol)
  middlewares.use((req, _res, next) => {
    req.url = req.url?.replace(/^\/carol\/?(?=\?|$)/, '/carol/index.html')
    next()
  })
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'plaza-websocket',
      configureServer({ httpServer, middlewares }) {
        setupCarol(middlewares)
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        if (httpServer) {
          attachPlaza(httpServer)
          attachDates(httpServer)
        }
      },
      configurePreviewServer({ httpServer, middlewares }) {
        setupCarol(middlewares)
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        attachPlaza(httpServer)
        attachDates(httpServer)
      },
    },
  ],
})

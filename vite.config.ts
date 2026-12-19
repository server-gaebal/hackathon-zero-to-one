import { stories } from './api/stories'
import { scores } from './api/scores'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { attachDates } from './server/dates'
import { attachPlaza } from './server/plaza'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'plaza-websocket',
      configureServer({ httpServer, middlewares }) {
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        if (httpServer) {
          attachPlaza(httpServer)
          attachDates(httpServer)
        }
      },
      configurePreviewServer({ httpServer, middlewares }) {
        middlewares.use('/api/scores', scores)
        middlewares.use('/api/stories', stories)
        attachPlaza(httpServer)
        attachDates(httpServer)
      },
    },
  ],
})

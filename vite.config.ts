import { scores } from './api/scores'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { attachPlaza } from './server/plaza'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'plaza-websocket',
      configureServer({ httpServer, middlewares }) {
        middlewares.use('/api/scores', scores)
        if (httpServer) attachPlaza(httpServer)
      },
      configurePreviewServer({ httpServer, middlewares }) {
        middlewares.use('/api/scores', scores)
        attachPlaza(httpServer)
      },
    },
  ],
})

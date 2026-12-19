import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { attachPlaza } from './server/plaza'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'plaza-websocket',
      configureServer({ httpServer }) {
        if (httpServer) attachPlaza(httpServer)
      },
      configurePreviewServer({ httpServer }) {
        attachPlaza(httpServer)
      },
    },
  ],
})

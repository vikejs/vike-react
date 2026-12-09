import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import vike from 'vike/plugin'

export default defineConfig({
  plugins: [react(), vike()],
  // Sentry is heavy: the chunk with Sentry, vike-react and the client router of Vike is 562 kB
  build: { chunkSizeWarningLimit: 600 },
})

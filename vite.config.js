import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  build: {
    // three.js alone is larger than Vite's default 500 kB warning limit.
    chunkSizeWarningLimit: 1500,
  },
})

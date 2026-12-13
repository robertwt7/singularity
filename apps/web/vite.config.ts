import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

const API = process.env.API_URL ?? 'http://127.0.0.1:8787'

export default defineConfig({
  base: '/app/',
  plugins: [react(), tailwind()],
  server: {
    port: 5173,
    host: true,
    proxy: { '/api': { target: API, ws: true, changeOrigin: true } },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 2500 },
})

import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Built into FastAPI's static dir; served at /assistant.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/static/assistant/',
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: { outDir: '../main/public/assistant', emptyOutDir: true },
  server: { proxy: { '/chat': 'http://localhost:8000' } },
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base ใช้ './' เพื่อให้ deploy ได้ทั้ง GitHub Pages และ Firebase Hosting
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // While developing, API calls go to the backend (backend folder, npm run dev).
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})

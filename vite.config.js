import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // While developing, API calls go to the backend (backend folder, npm run dev).
    proxy: {
      // API_PROXY points it elsewhere, e.g. a test server on another port.
      '/api': process.env.API_PROXY || 'http://localhost:4000',
    },
  },
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    open: true,
    port: 3005,
    host: 'localhost',
    allowedHosts: ['wg.diaablostino.de'],
    proxy: {
      '/api': 'http://localhost:3004'
    }
  }
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: ['banyang.s7.tunnelfrp.com'],
    proxy: {
      '/api': {
        target: 'http://localhost:2003',
        changeOrigin: true,
      },
    },
  },
})
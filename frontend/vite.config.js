import { defineConfig } from 'vite'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Keep backend NODE_ENV and private configuration out of Vite's environment.
const file = new URL('../.env', import.meta.url)
const port = process.env.PORT || (existsSync(file) && parseEnv(readFileSync(file, 'utf8')).PORT) || '4000'
if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error('Invalid API port.')
const proxy = { '/api': { target: 'http://127.0.0.1:' + port } }
if (process.env.VERCEL && !/^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(process.env.VITE_API_ORIGIN || '')) {
  throw new Error('Set VITE_API_ORIGIN to the HTTPS Render origin before building on Vercel.')
}
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js$/, priority: 2 },
            { name: 'three-renderer', test: /three\.module\.js$/, priority: 1 }
          ]
        }
      }
    }
  },
  server: {
    port: 5173, strictPort: true, proxy,
    watch: { ignored: ['**/node_modules/**', '**/dist/**', '**/uploads/**', '**/logs/**', '**/*.log'] }
  },
  preview: { port: 4173, strictPort: true, proxy }
})

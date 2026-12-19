import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const chrome = process.env.PROGRAMFILES + '/Google/Chrome/Application/chrome.exe'
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: {
    baseURL: 'http://localhost:5173',
    channel: process.env.PW_CHANNEL || (existsSync(chrome) ? 'chrome' : undefined),
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce'
  },
  webServer: [
    { command: 'node backend/src/server.js', url: 'http://127.0.0.1:4000/api/health', reuseExistingServer: !process.env.CI },
    { command: 'npm run dev -w frontend', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI }
  ]
})

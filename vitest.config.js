import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    include: ['backend/tests/**/*.test.js', 'frontend/src/**/*.test.js'],
    environment: 'node',
    testTimeout: 15000
  }
})

import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.js'],
    setupFiles: ['tests/integration/setup-env.js'],
    environment: 'node',
    testTimeout: 15000,
    hookTimeout: 10000,
    fileParallelism: false
  }
})

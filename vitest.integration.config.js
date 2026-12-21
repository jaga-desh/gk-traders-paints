import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.js'],
    setupFiles: ['tests/integration/setup-env.js'],
    environment: 'node',
    testTimeout: process.env.GK_TIDB_INTEGRATION_PROFILE === 'true' ? 45000 : 15000,
    hookTimeout: process.env.GK_TIDB_INTEGRATION_PROFILE === 'true' ? 30000 : 10000,
    fileParallelism: false
  }
})

import { expect } from '@playwright/test'

// Responsive navigation batches share a single loopback address. Check the real
// rate-limit header before starting one, leaving production limits unchanged.
export async function waitForApiWindow({ request }, testInfo) {
  const probe = await request.get('/api/settings')
  const quota = probe.headers().ratelimit?.match(/"api-general"; r=(\d+); t=(\d+)/)
  if (quota && Number(quota[1]) < 40) {
    const waitMs = (Number(quota[2]) + 1) * 1000
    expect(waitMs).toBeLessThanOrEqual(62000)
    testInfo.setTimeout(testInfo.timeout + waitMs)
    console.log('Waiting for the shared API window', quota[1], 'requests left')
    await new Promise(resolve => setTimeout(resolve, waitMs))
    expect((await request.get('/api/settings')).status()).toBe(200)
  } else expect(probe.status()).toBe(200)
}

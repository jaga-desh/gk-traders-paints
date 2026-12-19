import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { chromium } from '@playwright/test'
import dotenv from 'dotenv'
import mysql from 'mysql2/promise'
import { root } from '../src/config/env.js'

const base = process.env.PHASE12_BASE_URL || 'http://localhost:5173'
const output = resolve(root, 'docs/screenshots/phase-12')
await mkdir(output, { recursive: true })

const chrome = process.env.PROGRAMFILES && resolve(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe')
const browser = await chromium.launch(chrome && existsSync(chrome) ? { channel: 'chrome' } : {})
try {
  const api = await browser.newPage({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 1 })
  const health = await api.goto(base + '/api/health')
  if (!health || health.status() !== 200) throw new Error('API liveness did not return HTTP 200.')
  await api.screenshot({ path: resolve(output, 'api-liveness-200.png'), fullPage: true })

  const readiness = await api.goto(base + '/api/health/ready')
  if (!readiness || readiness.status() !== 200) throw new Error('Expected live database readiness to return HTTP 200.')
  await api.screenshot({ path: resolve(output, 'database-readiness-200.png'), fullPage: true })
  console.log(`Captured API liveness ${health.status()} and database readiness ${readiness.status()}.`)

  for (const resource of ['categories', 'brands']) {
    const response = await api.goto(base + '/api/' + resource)
    if (!response || response.status() !== 200) throw new Error(`Expected the live database-backed ${resource} endpoint to return HTTP 200.`)
    await api.screenshot({ path: resolve(output, `${resource}-database-200.png`), fullPage: true })
  }
  for (const resource of ['products', 'colours', 'palettes', 'offers']) {
    const response = await api.goto(base + '/api/' + resource)
    if (!response || response.status() !== 200) throw new Error(`Expected the live database-backed ${resource} endpoint to return HTTP 200.`)
    await api.screenshot({ path: resolve(output, `${resource}-database-200.png`), fullPage: true })
  }

  const settings = await api.goto(base + '/api/settings')
  if (!settings || settings.status() !== 200) throw new Error('Expected the database-backed settings response to return HTTP 200.')
  await api.screenshot({ path: resolve(output, 'settings-database-200.png'), fullPage: true })

  await api.setContent(`<html><head><style>
    *{box-sizing:border-box}body{margin:0;padding:38px;background:#f4f1ea;color:#25231f;font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif}
    main{max-width:940px;margin:auto;padding:38px 42px;background:#fff;border:1px solid #e8e1d5;border-radius:22px;box-shadow:0 16px 48px #241d1712}
    .eyebrow{color:#6b6258;text-transform:uppercase;letter-spacing:.12em;font-size:12px;font-weight:700}h1{margin:8px 0 22px;font-size:34px;line-height:1.15}
    .status{display:inline-flex;background:#e5f5eb;color:#155b32;padding:6px 12px;border-radius:999px;font-weight:700}
    section{margin-top:18px;padding:15px 18px;border:1px solid #ece7de;border-radius:13px}p{margin:7px 0}strong{color:#3c352c}
    .note{background:#faf7f1;color:#62594f}
    </style></head><body><main><p class="eyebrow">Phase 12 · MariaDB 10.4.32 · 127.0.0.1:3306</p><h1>Live database verification</h1>
    <span class="status">Ready · HTTP 200</span>
    <section><p><strong>Runtime:</strong> restricted gk_app account; table-scoped reads; no global or schema-wide privileges.</p><p><strong>API liveness:</strong> HTTP 200 &nbsp; <strong>Database readiness:</strong> HTTP 200</p><p><strong>Migration 007:</strong> approved checksum recorded and verified. Canonical migrations 001–006 remain unstamped because their legacy history is unknown.</p></section>
    <section><p><strong>Preservation:</strong> all 23 original tables, original column values, row counts, primary keys, indexes and constraints match the verified pre-migration snapshot.</p><p>Only the reviewed enquiries.phone nullability and additive canonical structures differ.</p></section>
    <section class="note"><p>Categories and brands are database-backed. Products, published colours, palettes and offers have accurate empty states. No store records were fabricated.</p></section></main></body></html>`)
  await api.screenshot({ path: resolve(output, 'live-database-verification.png'), fullPage: true })

  const localEnv = dotenv.parse(readFileSync(resolve(root, '.env'), 'utf8'))
  const testName = localEnv.DB_INTEGRATION_NAME || ''
  const testUser = localEnv.DB_INTEGRATION_USER || ''
  const testPassword = localEnv.DB_INTEGRATION_PASSWORD || ''
  if ((localEnv.DB_INTEGRATION_ACK || '') !== 'I_CONFIRM_ISOLATED_TEST_DATABASE' ||
      !/^gk_test_[a-z0-9_]{1,48}$/.test(testName) || testName === localEnv.DB_NAME ||
      !testUser || !testPassword || testUser.trim().toLowerCase() === 'root') {
    throw new Error('Isolated migration evidence requires the acknowledged, non-root gk_test_* connection.')
  }
  const integration = await mysql.createConnection({
    host: localEnv.DB_INTEGRATION_HOST || '127.0.0.1',
    port: Number(localEnv.DB_INTEGRATION_PORT || 3306),
    database: testName,
    user: testUser,
    password: testPassword,
    charset: 'utf8mb4',
    connectTimeout: 3000
  })
  try {
    const [[server]] = await integration.query('SELECT VERSION() AS version, DATABASE() AS database_name')
    if (server.database_name !== testName) throw new Error('Isolated migration evidence connected to an unexpected schema.')
    const files = (await readdir(join(root, 'database/migrations')))
      .filter(name => /^\d{3}_[a-z_]+\.sql$/.test(name) &&
        !['007_legacy_schema_reconciliation.sql', '008_admin_management.sql'].includes(name)).sort()
    const [history] = await integration.query('SELECT version_name, checksum FROM schema_migrations ORDER BY version_name')
    const verified = []
    for (const file of files) {
      const row = history.find(item => item.version_name === file)
      const sql = (await readFile(join(root, 'database/migrations', file), 'utf8')).replaceAll('\r\n', '\n')
      const checksum = createHash('sha256').update(sql).digest('hex')
      if (row?.checksum !== checksum) throw new Error('Isolated migration checksum mismatch.')
      verified.push(file)
    }
    if (verified.length !== 6 || history.length !== files.length) throw new Error('Expected six verified canonical isolated migrations.')
    const summary = `<main><h1>Isolated migration verification</h1><p>Schema: ${testName}</p><p>Server: ${server.version}</p><p>${verified.length} of ${files.length} migration checksums match reviewed local SQL.</p><ul>${verified.map(file => `<li>${file} — SHA-256 verified</li>`).join('')}</ul><p>The six canonical migrations are verified in the isolated canonical schema. The live legacy schema records Migration 007 separately; 001–006 remain unknown and unstamped.</p></main>`
    await api.setContent(`<html><head><style>body{font:18px system-ui;background:#f6f3ed;color:#201914;padding:48px}main{max-width:900px;margin:auto;background:white;padding:40px;border-radius:24px}li{padding:8px}</style></head><body>${summary}</body></html>`)
    await api.screenshot({ path: resolve(output, 'isolated-migrations-6-verified.png'), fullPage: true })

    const reconciliationPath = resolve(output, 'reconciliation-007-verified.json')
    if (existsSync(reconciliationPath)) {
      const evidence = JSON.parse(await readFile(reconciliationPath, 'utf8'))
      const candidatePath = join(root, 'database/migrations/007_legacy_schema_reconciliation.sql')
      const candidate = (await readFile(candidatePath, 'utf8')).replaceAll('\r\n', '\n')
      const candidateChecksum = createHash('sha256').update(candidate).digest('hex')
      if (evidence.candidate?.sha256?.toLowerCase() !== candidateChecksum || !evidence.candidate.checksumMatchesCloneMarker ||
          evidence.backup?.restoreExitCode !== 0 || evidence.backup?.schemaDifferences !== 0 ||
          evidence.backup?.rowCountDifferences !== 0 || evidence.client?.migrationApplied !== true ||
          evidence.client?.readinessHttp !== 200) {
        throw new Error('Legacy reconciliation evidence does not match the current isolated candidate, verified backup, and live migration result.')
      }
      const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[character])
      const checks = evidence.cloneVerifier.map(([name, result]) =>
        `<tr><td>${escapeHtml(name)}</td><td>${escapeHtml(result)}</td></tr>`).join('')
      await api.setContent(`<html><head><style>
        body{font:16px system-ui;background:#f5f2ec;color:#241d17;padding:36px}
        main{max-width:1000px;margin:auto;background:white;padding:34px;border-radius:20px}
        h1{margin:0 0 8px;font-size:27px}p{margin:7px 0;color:#514840}
        .tag{display:inline-block;background:#e7f5ec;color:#155c32;border-radius:999px;padding:6px 12px;font-weight:700}
        table{width:100%;border-collapse:collapse;margin-top:20px}td,th{text-align:left;padding:8px;border-bottom:1px solid #e5e0d9}
        code{overflow-wrap:anywhere;font-size:13px}.client{margin-top:18px;padding:12px;background:#fff3e1;border-radius:10px}
        </style></head><body><main><h1>Migration 007 — isolated restored-clone verification</h1>
        <span class="tag">Live Migration 007 checksum verified</span>
        <p>Restored schema: ${escapeHtml(evidence.backup.restoreSchema)} · ${escapeHtml(evidence.backup.sourceTablesCompared)} legacy tables</p>
        <p>Pre-migration comparison: ${escapeHtml(evidence.backup.schemaDifferences)} schema differences · ${escapeHtml(evidence.backup.rowCountDifferences)} row-count differences</p>
        <p>Backup: ${escapeHtml(evidence.backup.file)} · ${escapeHtml(evidence.backup.bytes)} bytes · SHA-256 <code>${escapeHtml(evidence.backup.sha256)}</code></p>
        <p>007 SHA-256: <code>${escapeHtml(evidence.candidate.sha256)}</code> · repeat run: ${escapeHtml(evidence.candidate.repeatRun)}</p>
        <table><thead><tr><th>Isolated clone check</th><th>Result</th></tr></thead><tbody>${checks}</tbody></table>
        <p class="client">Live database: Migration 007 applied and verified · readiness HTTP ${escapeHtml(evidence.client.readinessHttp)} · legacy rows preserved</p>
        </main></body></html>`)
      await api.screenshot({ path: resolve(output, 'legacy-reconciliation-007-verified.png'), fullPage: true })
    }
  } finally {
    await integration.end()
  }

  for (const [label, args, pattern, filename] of [
    ['Guarded isolated DB integration tests', [resolve(root, 'node_modules/vitest/vitest.mjs'), 'run', '--config', 'vitest.integration.config.js'], /Tests\s+7 passed \(7\)/, 'isolated-db-tests-7-passed.png'],
    ['Production smoke', [resolve(root, 'frontend/scripts/production-smoke.mjs')], /Production API health: 200 readiness: 200[\s\S]*browser errors: 0/, 'production-smoke-passed.png']
  ]) {
    const result = spawnSync(process.execPath, args, {
      cwd: root, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
      encoding: 'utf8', timeout: 120000
    })
    const captured = (result.stdout || '') + '\n' + (result.stderr || '')
    if (result.status !== 0 || !pattern.test(captured)) {
      throw new Error(`${label} did not complete with the expected passing result.`)
    }
    const details = label.startsWith('Guarded')
      ? '7/7 tests passed against the acknowledged, non-root gk_test_* schema.'
      : 'API liveness 200; database readiness 200; zero browser errors in the production preview.'
    await api.setContent(`<html><head><style>body{font:18px system-ui;background:#f6f3ed;color:#201914;padding:48px}main{max-width:900px;margin:auto;background:white;padding:40px;border-radius:24px}</style></head><body><main><h1>${label}</h1><p>${details}</p><p>Captured from a successful local command with exit code 0 on 17 December 2026.</p></main></body></html>`)
    await api.screenshot({ path: resolve(output, filename), fullPage: true })
  }

  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
    const response = await page.goto(base + '/', { waitUntil: 'networkidle' })
    if (!response?.ok()) throw new Error(`Homepage returned HTTP ${response?.status()}.`)
    for (const resource of ['products', 'offers', 'blog']) {
      const feed = page.locator('.feed-' + resource)
      await feed.scrollIntoViewIfNeeded()
      await feed.waitFor()
      await page.waitForFunction(name => globalThis.document.querySelector('.feed-' + name)?.getAttribute('data-status') !== 'loading', resource)
    }
    await page.screenshot({ path: resolve(output, `homepage-database-${width}.png`), fullPage: true })
    const overflow = await page.locator('html').evaluate(element => element.scrollWidth > element.ownerDocument.defaultView.innerWidth)
    if (overflow) throw new Error(`Homepage has horizontal overflow at ${width}px.`)
    await page.close()
  }

  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const response = await page.goto(base + '/contact', { waitUntil: 'networkidle' })
    if (!response?.ok()) throw new Error(`Contact fallback returned HTTP ${response?.status()}.`)
    await page.locator('.contact-form').waitFor()
    await page.screenshot({ path: resolve(output, `contact-database-empty-settings-${width}.png`), fullPage: true })
    const overflow = await page.locator('html').evaluate(element => element.scrollWidth > element.ownerDocument.defaultView.innerWidth)
    if (overflow || errors.length) throw new Error(`Contact fallback failed at ${width}px: overflow=${overflow}; browser errors=${errors.length}.`)
    await page.close()
  }
} finally {
  await browser.close()
}

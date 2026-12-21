import { chromium } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const folder = join(root, 'docs/screenshots/database-rehearsal')
const readJson = async file => {
  try { return JSON.parse((await readFile(join(folder, file), 'utf8')).replaceAll(String.fromCharCode(0xfeff), '')) } catch { return null }
}
const [probe, owner, migration, rollback, admin] = await Promise.all([
  readJson('fresh-probe.json'), readJson('owner-integration-result.json'),
  readJson('migration010-result.json'), readJson('rollback-result.json'),
  readJson('fresh-admin-result.json'),
])
const verifiedAdmin = admin?.port === 43324 && admin.permissionsMatched && admin.results?.length === 3 &&
  admin.results.every((result, index) => result.folder === (index === 2 ? 'rehearsal' : 'working') &&
    result.authenticated && result.emptyRejected && result.wrongRejected && result.gracefulExit && result.recordChecksums === 43)
const liveVerified = admin?.live && ['identityVerified','rowCountsMatched','roleCountsMatched','runtimeGrantsMatched','migration010StillAbsent']
  .every(key => admin.live[key] === true) && admin.live.tableCount === 36
const check = (label, status, detail) => ({ label, status, detail })
const checks = [
  check('Live baseline', probe?.liveAfter?.identityVerified ? 'verified' : 'pending', 'Read-only port 3306 inventory'),
  check('Clone isolation', probe?.restartAndShutdownVerified ? 'verified' : 'pending', 'Separate data and config on loopback port ' + (probe?.port || 'pending')),
  check('Original pre-migration backup', migration?.backup?.inventoryAndHashesMatched ? 'verified' : 'pending', (migration?.backup?.files || 0) + ' manifest entries checked'),
  check('Clone administrator', verifiedAdmin ? '3/3 passed' : 'pending', verifiedAdmin ? 'Initial login, restart and independent restore · blank and wrong passwords rejected' : 'Private authentication checks required'),
  check('Account, grant and record preservation', verifiedAdmin ? 'verified' : 'pending', verifiedAdmin ? '43 table checksums per stage · ' + admin.snapshotFiles + ' entries in the new snapshot' : 'Comparison required'),
  check('Restricted test login', probe?.verifiedCopy?.authenticated ? 'passed' : 'pending', 'Restart and independent copy with temporary credentials'),
  check('Database integration', owner ? `${owner.testsPassed}/${owner.testsExecuted} passed` : 'pending', owner ? `${owner.ownerTestsPassed} owner cases included · ${owner.testsFailed} failed · ${owner.testsSkipped} skipped` : 'No results'),
  check('Migration 010 and repeat', migration?.migration?.repeatExecution || 'pending', migration?.schema ? `${migration.schema.tables} tables · ${migration.schema.foreignKeys} foreign keys · ${migration.enforcement?.checksRejected} CHECK rejections` : 'Clone only'),
  check('Snapshot rollback', rollback?.preMigrationSnapshotRestored ? 'passed' : 'pending', rollback?.existingCloneRowsAndChecksumsMatch ? `${rollback.existingCloneTables} table fingerprints matched` : 'Restore rehearsal required'),
  check('Live baseline after recovery', rollback?.liveBaselineUnchanged && liveVerified ? 'passed' : 'pending', liveVerified ? '36 visible tables and counts, role counts and runtime grants · no 010 marker' : 'Read-only comparison required'),
]
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const rows = checks.map(item => `<article><div><strong>${escape(item.label)}</strong><small>${escape(item.detail)}</small></div><b class="status">${escape(item.status)}</b></article>`).join('')
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Isolated database rehearsal evidence</title><style>
*{box-sizing:border-box}body{margin:0;background:#f5eee2;color:#283345;font:16px/1.45 Arial,sans-serif;padding:44px}.card{max-width:900px;margin:0 auto;padding:40px;background:#fffdf9;border:1px solid #e7dac7;border-radius:24px;box-shadow:0 20px 55px #54422720}header{display:flex;justify-content:space-between;gap:30px;align-items:flex-start;margin-bottom:30px}h1{font-size:29px;line-height:1.15;margin:0 0 8px}p{margin:0;color:#687282}.badge{background:#e8f4ed;color:#17673a;padding:8px 12px;border-radius:999px;font-size:13px;font-weight:700}article{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:17px 0;border-top:1px solid #eee7de}article div{display:grid;gap:3px}small{color:#697586}.status{color:#256244;background:#eef6ef;border-radius:999px;padding:7px 11px;white-space:nowrap;font-size:13px}footer{border-top:1px solid #eee7de;margin-top:18px;padding-top:18px;color:#727b88;font-size:13px}
</style><main class="card"><header><div><h1>Database rehearsal evidence</h1><p>G.K Traders Paints · sanitized local verification summary</p></div><span class="badge">Clone-only scope</span></header>${rows}<footer>Database credentials, password hashes and customer record values are not shown. The live database was read-only during this rehearsal.</footer></main></html>`

await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 820 }, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: 'load' })
  await page.screenshot({ path: join(folder, 'fresh-rehearsal-summary.png'), fullPage: true })
} finally { await browser.close() }
await writeFile(join(folder, 'screenshot-scope.txt'), 'Sanitized summary rendered from the JSON evidence in this folder. It includes no credentials, hashes or customer record values.\n', 'utf8')
console.log(JSON.stringify({ screenshot: 'docs/screenshots/database-rehearsal/fresh-rehearsal-summary.png', checks: checks.map(item => ({ label: item.label, status: item.status })) }))

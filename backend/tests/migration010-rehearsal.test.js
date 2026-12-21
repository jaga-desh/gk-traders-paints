import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { clone, expectedChecksum, expectedForeignKeys, expectedIndexes, featureTables, legacyPre010Tables, splitMigrationSql } from '../scripts/rehearse-migration-010.js'

const root = new URL('../../', import.meta.url)
const sql = (await readFile(new URL('database/migrations/010_booking_loyalty_banners.sql', root), 'utf8')).replaceAll('\r\n', '\n')
const tidbSql = (await readFile(new URL('database/tidb-migrations/010_booking_loyalty_banners.sql', root), 'utf8')).replaceAll('\r\n', '\n')

describe('Migration 010 isolated rehearsal safeguards', () => {
  it('locks the rehearsal to the loopback disposable clone identity', () => {
    expect(clone).toMatchObject({ host: '127.0.0.1', port: 43322, schema: 'gk_traders_paints' })
    expect(clone.dataDir).toBe('d:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/')
  })

  it('matches the reviewed migration checksum', () => {
    expect(createHash('sha256').update(sql).digest('hex')).toBe(expectedChecksum)
  })

  it('contains exactly the nine additive tables and twelve reviewed statements', () => {
    const statements = splitMigrationSql(sql)
    const tables = statements.flatMap(statement => [...statement.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z_]+)/gi)].map(match => match[1]))
    expect(tables.sort()).toEqual(Object.keys(featureTables).sort())
    expect(statements).toHaveLength(12)
    expect(statements[0]).toMatch(/^ALTER TABLE media_assets MODIFY media_type ENUM/i)
  })

  it('does not drop or truncate data and initializes safe singleton defaults', () => {
    expect(sql).not.toMatch(/\b(DROP|TRUNCATE|DELETE)\s+(TABLE|FROM)\b/i)
    expect(sql).toMatch(/INSERT IGNORE INTO booking_schedule_mutex/i)
    expect(sql).toMatch(/INSERT IGNORE INTO loyalty_rules/i)
    expect(sql).toMatch(/enabled,requires_verified_purchase\)\s*\nVALUES\s*\(1,0,0,FALSE,TRUE\)/i)
  })

  it('declares the expected named indexes and foreign-key relationships', () => {
    for (const name of expectedIndexes) expect(sql).toContain(name)
    for (const name of expectedForeignKeys) expect(sql).toContain(name)
    expect(expectedForeignKeys).toHaveLength(13)
    expect(expectedIndexes).toHaveLength(8)
  })

  it('preserves only the two verified empty legacy-name tables before creating canonical tables', () => {
    expect(Object.keys(legacyPre010Tables).sort()).toEqual(['bookings', 'loyalty_transactions'])
    expect(legacyPre010Tables.bookings.archive).toBe('bookings_legacy_pre010')
    expect(legacyPre010Tables.loyalty_transactions.archive).toBe('loyalty_transactions_legacy_pre010')
    const runner = readFileSync(new URL('../scripts/rehearse-migration-010.js', import.meta.url), 'utf8')
    expect(runner).toContain('Legacy ${table} contains records; automatic clone reconciliation is unsafe.')
    expect(runner).toContain('RENAME TABLE `bookings` TO `bookings_legacy_pre010`')
    expect(runner).toContain('`loyalty_transactions` TO `loyalty_transactions_legacy_pre010`')
    expect(runner).not.toMatch(/DROP\s+TABLE/i)
  })
})

describe('TiDB Migration 010 compatibility candidate', () => {
  it('replaces the enum type alteration with an idempotent additive purpose column', () => {
    const executableSql=tidbSql.replace(/^--.*$/gm,'').trimStart()
    expect(executableSql).toMatch(/^ALTER TABLE media_assets ADD COLUMN IF NOT EXISTS media_purpose VARCHAR\(32\) NULL;/i)
    expect(tidbSql).not.toMatch(/MODIFY\s+media_type\s+ENUM/i)
    expect(tidbSql).not.toMatch(/DROP\s+(TABLE|COLUMN)|TRUNCATE\s+TABLE|DELETE\s+FROM/i)
  })

  it('retains all nine feature tables, eight indexes, thirteen foreign keys, and seven checks', () => {
    const tables=[...tidbSql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z_]+)/gi)].map(match=>match[1]).sort()
    expect(tables).toEqual(Object.keys(featureTables).sort())
    for(const name of expectedIndexes)expect(tidbSql).toContain(name)
    for(const name of expectedForeignKeys)expect(tidbSql).toContain(name)
    expect([...tidbSql.matchAll(/\bCHECK\s*\(/gi)]).toHaveLength(7)
  })

  it('guards the runner to the newly approved test schema and migration-only identity', () => {
    const runner=readFileSync(new URL('../scripts/apply-tidb-migration-010.js',import.meta.url),'utf8')
    const targetConfig=readFileSync(new URL('../scripts/recovery-migration-connection.js',import.meta.url),'utf8')
    expect(runner).toContain("const schema=recoveryMode?recoveryMigrationTarget.schema:'gk_test_tidb_20261220'")
    expect(runner).toContain("const allowedUserSuffix='.gk_mig_20261220'")
    expect(targetConfig).toContain("user:'2ruqCp8ub6sfqC2.root'")
    expect(targetConfig).toContain("host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com'")
    expect(runner).toContain("checksum!=='636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285'")
    expect(runner).toContain("recoveryMode?recoveryMigrationConnectionOptions(env.DB_PASSWORD):dbOptions()")
    expect(runner).toContain("recoveryExecutionMode.mode==='preflight-only'")
    expect(runner).toContain('if(!tidb||env.DB_TLS!==\'true\'||env.DB_PORT!==4000||env.DB_NAME!==schema')
    expect(runner).toContain('bookings_legacy_pre010')
    expect(runner).toContain('loyalty_transactions_legacy_pre010')
    expect(runner).not.toMatch(/connection\.query\(\s*['"`]DROP\s+TABLE/i)
  })

  it('restricts TiDB owner and database integration runners to the exact new test schema', () => {
    const setup=readFileSync(new URL('../../tests/integration/setup-env.js',import.meta.url),'utf8')
    const launcher=readFileSync(new URL('../scripts/run-tidb-migration010-integration.ps1',import.meta.url),'utf8')
    const owner=readFileSync(new URL('../../tests/integration/first-owner.test.js',import.meta.url),'utf8')
    expect(setup).toContain("configuredName!=='gk_test_tidb_20261220'")
    expect(setup).toContain("configuredUser.endsWith('.gk_test_20261220')")
    expect(launcher).toContain("$settings.DB_NAME -ne 'gk_test_tidb_20261220'")
    expect(launcher).toContain("$settings.DB_USER.EndsWith('.gk_test_20261220')")
    expect(owner).toContain("process.env.GK_VERIFIED_TIDB_SCHEMA === 'gk_test_tidb_20261220'")
    expect(owner).not.toContain("process.env.DB_INTEGRATION_NAME === 'gk_traders_paints'")
  })

  it('keeps TiDB banner purpose separate from the pre-existing media enum', () => {
    const images=readFileSync(new URL('../src/controllers/images.js',import.meta.url),'utf8')
    const admin=readFileSync(new URL('../src/models/admin-management.js',import.meta.url),'utf8')
    const store=readFileSync(new URL('../src/models/store.js',import.meta.url),'utf8')
    expect(images).toContain("tidbBanner?'offer-artwork':mediaType")
    expect(images).toContain("media_purpose='homepage-banner'")
    expect(admin).toContain("media_purpose='homepage-banner'")
    expect(store).toContain("m.media_purpose='homepage-banner'")
  })
})

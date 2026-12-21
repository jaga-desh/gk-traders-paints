import { describe, expect, it } from 'vitest'
import { planExistingMigration010Tables } from '../scripts/migration010-existing-table-plan.js'

describe('Migration 010 existing-table preflight planning', () => {
  const expectedLegacyTables=['bookings','loyalty_transactions']

  it('accepts only backup-verified legacy names for preservation and archival', () => {
    expect(planExistingMigration010Tables({
      existingFeatureTables:['loyalty_transactions','bookings'],
      expectedLegacyTables,
      verifiedLegacyTables:['bookings','loyalty_transactions'],
    })).toEqual({legacyToArchive:['bookings','loyalty_transactions'],conflicts:[]})
  })

  it('rejects a canonical compatible table without a verified migration marker', () => {
    expect(planExistingMigration010Tables({
      existingFeatureTables:['bookings'],
      expectedLegacyTables,
      verifiedLegacyTables:[],
    }).conflicts).toContainEqual({table:'bookings',kind:'legacy-shape-not-verified'})
  })

  it('reports every genuine feature conflict and any unverified legacy table', () => {
    expect(planExistingMigration010Tables({
      existingFeatureTables:['homepage_banners','loyalty_transactions','bookings','booking_events'],
      expectedLegacyTables,
      verifiedLegacyTables:['bookings'],
    }).conflicts).toEqual([
      {table:'booking_events',kind:'untracked-migration-feature-table'},
      {table:'homepage_banners',kind:'untracked-migration-feature-table'},
      {table:'loyalty_transactions',kind:'legacy-shape-not-verified'},
    ])
  })
})

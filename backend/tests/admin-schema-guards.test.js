import { beforeEach, describe, expect, it, vi } from 'vitest'

const { readRows } = vi.hoisted(() => ({ readRows: vi.fn() }))

vi.mock('../src/config/database.js', () => ({
  database: () => ({ execute: vi.fn() }),
  withTransaction: vi.fn()
}))
vi.mock('../src/config/read-rows.js', () => ({ readRows }))

import { requireAdminSchema, requireFeatureSchema } from '../src/models/admin-store.js'

describe('deployment-safe migration guards', () => {
  beforeEach(() => readRows.mockReset())

  it('verifies the admin migration using the reviewed immutable checksum', async () => {
    readRows.mockResolvedValueOnce([[{ version_name: '008_admin_management.sql' }]])

    await expect(requireAdminSchema()).resolves.toBeUndefined()

    expect(readRows).toHaveBeenCalledWith(
      expect.stringContaining('FROM phase13_admin_migrations WHERE version_name=? AND checksum=?'),
      ['008_admin_management.sql', '343a0dff850c8b6c2ee44b27e06d5c4d8ea39b6fa98e316c09ecd72685ee0857'],
      5000
    )
  })

  it('verifies TiDB Migration 010 without reading an external SQL file at runtime', async () => {
    readRows.mockResolvedValueOnce([[{ version_name: '010_booking_loyalty_banners.sql' }]])

    await expect(requireFeatureSchema()).resolves.toBeUndefined()

    expect(readRows).toHaveBeenCalledWith(
      expect.stringContaining('FROM schema_migrations WHERE version_name=? AND checksum=?'),
      ['010_booking_loyalty_banners.sql', '636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285'],
      5000
    )
  })

  it('continues to reject missing or mismatched migration markers', async () => {
    readRows.mockResolvedValueOnce([[]])
    await expect(requireFeatureSchema()).rejects.toMatchObject({ code: 'FEATURE_SCHEMA_UNAVAILABLE' })
  })

  it('continues to reject schema verification query failures', async () => {
    readRows.mockRejectedValueOnce(Object.assign(new Error('database unavailable'), { code: 'ER_TABLEACCESS_DENIED_ERROR' }))
    await expect(requireFeatureSchema()).rejects.toMatchObject({ code: 'DATABASE_UNAVAILABLE' })
  })
})

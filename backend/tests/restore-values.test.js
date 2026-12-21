import { describe, expect, it, vi } from 'vitest'
import { restoreBackupValue, rollbackRestoreTransaction, validateBackupRows } from '../scripts/restore-values.js'

describe('verified backup value binding', () => {
  it('round-trips exported DATETIME markers through the client local timezone without shifting wall time', () => {
    const marker = { $date: '2026-12-20T04:30:15.123Z' }
    const sqlValue = restoreBackupValue(marker)
    expect(sqlValue).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}$/)
    expect(new Date(sqlValue).toISOString()).toBe(marker.$date)
  })

  it('preserves null, exact strings and decimal strings and decodes binary markers', () => {
    expect(restoreBackupValue(null)).toBeNull()
    expect(restoreBackupValue('9007199254740993')).toBe('9007199254740993')
    expect(restoreBackupValue('12.340')).toBe('12.340')
    expect(restoreBackupValue({ $binary: Buffer.from('abc').toString('base64') })).toEqual(Buffer.from('abc'))
  })

  it('validates row keys/counts across the manifest before any database connection', () => {
    const inventory = [{ table: 'brands', rowCount: 1, columns: ['id', 'created_at'] }]
    expect(validateBackupRows(inventory, { brands: [{ id: '1', created_at: { $date: '2026-12-20T04:30:15.123Z' } }] })).toBe(1)
    expect(() => validateBackupRows(inventory, { brands: [{ id: '1', typo: null }] })).toThrow(/columns do not match/)
  })

  it('reports a confirmed rollback after an import verification error', async () => {
    const db = { rollback: vi.fn().mockResolvedValue(undefined) }
    await expect(rollbackRestoreTransaction(db)).resolves.toEqual({ status: 'succeeded', rolledBack: true })
    expect(db.rollback).toHaveBeenCalledOnce()
  })

  it('does not claim rollback if the commit outcome is uncertain', async () => {
    const db = { rollback: vi.fn().mockResolvedValue(undefined) }
    await expect(rollbackRestoreTransaction(db, true)).resolves.toEqual({ status: 'commit-outcome-unknown', rolledBack: null })
  })
})

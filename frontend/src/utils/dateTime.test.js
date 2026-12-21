import { describe, expect, it } from 'vitest'
import { databaseTimestampToIso, databaseTimestampToIstInput, formatDatabaseTimestampInIst, istInputToIso } from './dateTime.js'

describe('database and India appointment date handling', () => {
  it('treats timezone-less SQL timestamps as UTC for optimistic versions', () => {
    expect(databaseTimestampToIso('2026-12-21 10:15:30.125')).toBe('2026-12-21T10:15:30.125Z')
    expect(databaseTimestampToIso('2026-12-21T10:15:30')).toBe('2026-12-21T10:15:30.000Z')
    expect(databaseTimestampToIso('2026-12-21T10:15:30+05:30')).toBe('2026-12-21T04:45:30.000Z')
  })

  it('shows UTC database instants as Asia/Kolkata form values independent of device timezone', () => {
    expect(databaseTimestampToIstInput('2026-12-21 10:15:30.125')).toBe('2026-12-21T15:45')
    expect(formatDatabaseTimestampInIst('2026-12-21 10:15:30.125')).toContain('3:45')
  })

  it('converts entered IST wall time to the matching UTC instant', () => {
    expect(istInputToIso('2026-12-21T15:45')).toBe('2026-12-21T10:15:00.000Z')
    expect(istInputToIso('invalid')).toBe('')
    expect(istInputToIso('2026-02-31T15:45')).toBe('')
    expect(istInputToIso('2026-12-21T25:45')).toBe('')
  })
})

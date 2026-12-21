export function restoreBackupValue(value) {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  if (value && typeof value === 'object' && Object.keys(value).length === 1 && typeof value.$binary === 'string') return Buffer.from(value.$binary, 'base64')
  if (value && typeof value === 'object' && Object.keys(value).length === 1 && typeof value.$date === 'string') {
    const date = new Date(value.$date)
    if (!Number.isFinite(date.getTime())) throw Object.assign(new Error('Backup contains an invalid date value.'), { code: 'RESTORE_INVALID_DATE' })
    const pad = n => String(n).padStart(2, '0')
    const millis = String(date.getMilliseconds()).padStart(3, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${millis}`
  }
  throw Object.assign(new Error('Backup contains an unsupported encoded value.'), { code: 'RESTORE_UNSUPPORTED_VALUE' })
}

export function validateBackupRows(tableInventory, rowsByTable) {
  let recordCount = 0
  for (const entry of tableInventory) {
    const rows = rowsByTable[entry.table]
    if (!Array.isArray(rows) || rows.length !== entry.rowCount) throw Object.assign(new Error('Backup row count does not match its manifest.'), { code: 'RESTORE_BACKUP_ROW_COUNT', table: entry.table })
    for (const row of rows) {
      const keys = Object.keys(row).sort()
      const columns = [...entry.columns].sort()
      if (keys.length !== columns.length || keys.some((key, index) => key !== columns[index])) throw Object.assign(new Error('Backup row columns do not match its manifest.'), { code: 'RESTORE_BACKUP_COLUMNS', table: entry.table })
      for (const value of Object.values(row)) restoreBackupValue(value)
      recordCount++
    }
  }
  return recordCount
}

export async function rollbackRestoreTransaction(db, commitAttempted = false) {
  try {
    await db.rollback()
    return { status: commitAttempted ? 'commit-outcome-unknown' : 'succeeded', rolledBack: commitAttempted ? null : true }
  } catch {
    return { status: commitAttempted ? 'commit-outcome-unknown' : 'failed', rolledBack: false }
  }
}

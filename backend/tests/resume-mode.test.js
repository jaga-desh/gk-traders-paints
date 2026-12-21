import { describe, expect, it } from 'vitest'
import { resolveResumeMode } from '../scripts/resume-mode.js'

describe('isolated restore execution modes', () => {
  it('connects for preflight and never imports rows', () => {
    expect(resolveResumeMode(['node', 'resume-tidb-rehearsal.js', '--preflight-only']))
      .toEqual({ mode: 'preflight-only', requiresConnection: true, importsRows: false })
  })

  it('connects and imports only for the separately approved execution flag', () => {
    expect(resolveResumeMode(['node', 'resume-tidb-rehearsal.js', '--execute-approved']))
      .toEqual({ mode: 'execute-approved', requiresConnection: true, importsRows: true })
  })

  it('keeps no-flag invocation local and rejects conflicting modes', () => {
    expect(resolveResumeMode(['node', 'resume-tidb-rehearsal.js']))
      .toEqual({ mode: 'local-backup-check', requiresConnection: false, importsRows: false })
    expect(() => resolveResumeMode(['--preflight-only', '--execute-approved']))
      .toThrow(/Choose either/)
  })
})

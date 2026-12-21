import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { parsePair } from '../scripts/fresh-clone-admin.js'
import { authenticate } from '../scripts/fresh-clone-server.js'
import { clonePort, freshDir, recovered, source } from '../scripts/fresh-clone-files.js'

function frame(value) {
  const bytes=Buffer.from(value,'utf16le')
  const header=Buffer.alloc(4)
  header.writeUInt32LE(bytes.length)
  return Buffer.concat([header,bytes])
}

describe('fresh disposable recovery',()=>{
  it('keeps the recovery port and workspace separate from both preserved snapshots',()=>{
    expect(clonePort).toBe(43324)
    expect(freshDir).toMatch(/^D:\/MariaDB_Backup_2026_12_20\/fresh-010-[a-f0-9]{32}$/)
    for(const root of [source,recovered])expect(freshDir.startsWith(root)).toBe(false)
  })
  it('rejects live and redirected paths before connecting',async()=>{
    for(const stage of ['../working','C:/xampp/mysql/data','working/../data','probe-123456789g','snapshot']){
      await expect(authenticate(stage,randomBytes(18).toString('hex'))).rejects.toThrow('Private credential required')
    }
  })
  it('preserves binary prompt data with punctuation, Unicode, and trailing space',()=>{
    const value=randomBytes(20).toString('hex')+"!\\'$🎨 "
    expect(parsePair(Buffer.concat([frame(value),frame(value)]))===value).toBe(true)
  })
  it('refuses nonmatching confirmations, nul, empty and truncated frames',()=>{
    const value=randomBytes(20).toString('hex')
    for(const [first,second] of [[value,value.toUpperCase()+'!'],[value,'!'+value.slice(1)],['',''],['\0','\0'],['\n','\n']]){
      expect(()=>parsePair(Buffer.concat([frame(first),frame(second)]))).toThrow()
    }
    expect(()=>parsePair(frame(value))).toThrow()
  })
})

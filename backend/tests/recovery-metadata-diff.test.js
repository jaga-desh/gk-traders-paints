import { describe, expect, it } from 'vitest'
import { compareRecoveryMetadata } from '../scripts/recovery-metadata-diff.js'

const base={
  columns:[{tableName:'items',columnName:'created_at',columnType:'datetime(3)',nullable:'NO',defaultValue:'CURRENT_TIMESTAMP(3)'}],
  indexes:[{tableName:'items',indexName:'PRIMARY',sequenceNo:1,nonUnique:0,columnName:'id'}],
  foreignKeys:[{tableName:'items',constraintName:'fk_owner',position:1,columnName:'owner_id',referencedTable:'owners',referencedColumn:'id'}],
  constraints:[{tableName:'items',constraintName:'PRIMARY',type:'PRIMARY KEY'}],
}

describe('existing recovery schema metadata comparison', () => {
  it('ignores information_schema row ordering while comparing every selected field', () => {
    const peer={...base,columns:[...base.columns,{tableName:'items',columnName:'id',columnType:'bigint unsigned',nullable:'NO',defaultValue:null}]}
    const current={...peer,columns:[...peer.columns].reverse()}
    expect(compareRecoveryMetadata(peer,current)).toEqual([])
  })

  it('reports exact table and column metadata differences', () => {
    const current={...base,columns:[{...base.columns[0],columnType:'datetime(6)'}]}
    expect(compareRecoveryMetadata(base,current)).toContainEqual({category:'columns',key:'items|created_at',field:'columnType',baseline:'datetime(3)',current:'datetime(6)'})
  })

  it('normalizes only equivalent nullable, numeric index, and timestamp-default formatting', () => {
    const peer={...base,columns:[{...base.columns[0],defaultValue:'CURRENT_TIMESTAMP (3)',nullable:'NO'}],indexes:[{...base.indexes[0],sequenceNo:1,nonUnique:0}]}
    const current={...base,columns:[{...base.columns[0],defaultValue:'current_timestamp(3)',nullable:'no'}],indexes:[{...base.indexes[0],sequenceNo:'1',nonUnique:'0'}]}
    expect(compareRecoveryMetadata(peer,current)).toEqual([])
  })

  it('does not treat index, foreign-key, or constraint changes as harmless', () => {
    const current={...base,indexes:[{...base.indexes[0],nonUnique:1}],foreignKeys:[],constraints:[{...base.constraints[0],type:'UNIQUE'}]}
    const differences=compareRecoveryMetadata(base,current)
    expect(differences.some(item=>item.category==='indexes'&&item.field==='nonUnique')).toBe(true)
    expect(differences.some(item=>item.category==='foreignKeys'&&item.field==='referencedTable')).toBe(true)
    expect(differences.some(item=>item.category==='constraints'&&item.field==='type')).toBe(true)
  })
})

import { describe,expect,it } from 'vitest'
import { compareTableRecords, primaryKeyColumns } from '../scripts/record-diff.js'

describe('backup record comparison',()=>{
  it('ignores row order while retaining exact record values and composite primary keys',()=>{
    const columns=['role_id','permission_code']
    const backup=[{role_id:'1',permission_code:'view'},{role_id:'1',permission_code:'edit'}]
    const current=[backup[1],backup[0]]
    expect(primaryKeyColumns('PRIMARY KEY (`role_id`,`permission_code`)')).toEqual(columns)
    expect(compareTableRecords(backup,current,columns,columns)).toMatchObject({matched:true,added:0,modified:0,missing:0})
  })
  it('separates added, modified and missing records without returning values',()=>{
    const result=compareTableRecords([{id:'1',name:'a'},{id:'2',name:'b'}],[{id:'1',name:'changed'},{id:'3',name:'c'}],['id','name'],['id'])
    expect(result).toMatchObject({matched:false,added:1,modified:1,missing:1})
    expect(JSON.stringify(result)).not.toContain('"changed"')
  })
  it('normalizes dates and binary values to the backup representation',()=>{
    const date='2026-12-20T10:00:00.000Z'
    const result=compareTableRecords([{id:'1',created_at:{$date:date},bytes:{$binary:'AQI='}}],[{id:'1',created_at:new Date(date),bytes:Buffer.from([1,2])}],['id','created_at','bytes'],['id'])
    expect(result.matched).toBe(true)
  })
})

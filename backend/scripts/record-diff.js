import { createHash } from 'node:crypto'

const hash=value=>createHash('sha256').update(value).digest('hex')
export function normalizedRecord(row,columns){
  const result={}
  for(const column of columns){
    const value=row[column]
    result[column]=Buffer.isBuffer(value)?{$binary:value.toString('base64')}:value instanceof Date?{$date:value.toISOString()}:value
  }
  return result
}
export function primaryKeyColumns(createTableSql){
  const match=String(createTableSql).match(/PRIMARY KEY\s*\(([^)]+)\)/i)
  return match?[...match[1].matchAll(/`([^`]+)`/g)].map(item=>item[1]):[]
}
export function compareTableRecords(expectedRows,actualRows,columns,primaryKey){
  const expected=expectedRows.map(row=>normalizedRecord(row,columns))
  const actual=actualRows.map(row=>normalizedRecord(row,columns))
  const encode=row=>JSON.stringify(row)
  const sortedHash=rows=>hash(rows.map(encode).sort().join('\n'))
  const summary={expectedRows:expected.length,actualRows:actual.length,expectedCanonicalSha256:sortedHash(expected),actualCanonicalSha256:sortedHash(actual),added:0,modified:0,missing:0,primaryKeyColumns:primaryKey,changedKeyHashes:[]}
  if(primaryKey.length===0){summary.matched=summary.expectedCanonicalSha256===summary.actualCanonicalSha256;return summary}
  const key=row=>JSON.stringify(primaryKey.map(column=>row[column]))
  const left=new Map(expected.map(row=>[key(row),row])),right=new Map(actual.map(row=>[key(row),row]))
  if(left.size!==expected.length||right.size!==actual.length){summary.matched=false;summary.duplicatePrimaryKeys=true;return summary}
  for(const [id,row] of left){if(!right.has(id)){summary.missing++;if(summary.changedKeyHashes.length<12)summary.changedKeyHashes.push(hash(id))}else if(encode(row)!==encode(right.get(id))){summary.modified++;if(summary.changedKeyHashes.length<12)summary.changedKeyHashes.push(hash(id))}}
  for(const id of right.keys())if(!left.has(id)){summary.added++;if(summary.changedKeyHashes.length<12)summary.changedKeyHashes.push(hash(id))}
  summary.matched=summary.added===0&&summary.modified===0&&summary.missing===0&&summary.expectedCanonicalSha256===summary.actualCanonicalSha256
  return summary
}

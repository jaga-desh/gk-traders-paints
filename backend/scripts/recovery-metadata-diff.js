const metadataKeys={columns:['tableName','columnName'],indexes:['tableName','indexName','sequenceNo'],foreignKeys:['tableName','constraintName','position'],constraints:['tableName','constraintName']}
const metadataFields={columns:['columnType','nullable','defaultValue'],indexes:['nonUnique','columnName'],foreignKeys:['columnName','referencedTable','referencedColumn'],constraints:['type']}

function comparable(field,value){
  if(value===null||value===undefined)return null
  if(field==='nullable'||field==='type')return String(value).toUpperCase()
  if(field==='nonUnique'||field==='sequenceNo'||field==='position')return Number(value)
  if(field==='defaultValue'&&/^(current_timestamp|now)\s*(\(\s*\d*\s*\))?$/i.test(String(value).trim()))return String(value).replace(/\s+/g,'').toLowerCase()
  return value
}

export function compareRecoveryMetadata(peer,current){
  const differences=[]
  for(const category of Object.keys(metadataKeys)){
    const makeMap=rows=>new Map(rows.map(row=>[metadataKeys[category].map(key=>row[key]).join('|'),row]))
    const left=makeMap(peer[category]),right=makeMap(current[category])
    for(const key of new Set([...left.keys(),...right.keys()])){
      const a=left.get(key),b=right.get(key)
      for(const field of metadataFields[category])if(comparable(field,a?.[field])!==comparable(field,b?.[field]))differences.push({category,key,field,baseline:a?.[field]??null,current:b?.[field]??null})
    }
  }
  return differences
}

export function orderRowsByReferences({tableInventory,rowsByTable}){
  const byName=new Map(tableInventory.map(table=>[table.table,table]))
  const refsFor=table=>[...table.createTableSql.matchAll(/CONSTRAINT\s+`?[^`\s]+`?\s+FOREIGN KEY\s*\(([^)]+)\)\s+REFERENCES\s+`?([A-Za-z0-9_]+)`?\s*\(([^)]+)\)/gi)].map(match=>({child:[...match[1].matchAll(/`([^`]+)`/g)].map(item=>item[1]),parent:match[2],parentColumns:[...match[3].matchAll(/`([^`]+)`/g)].map(item=>item[1])}))
  const tableDependencies=new Map(tableInventory.map(table=>[table.table,new Set(refsFor(table).map(ref=>ref.parent).filter(name=>name!==table.table))]))
  const tableOrder=[];const pending=new Set(byName.keys())
  while(pending.size){const ready=[...pending].filter(name=>[...tableDependencies.get(name)].every(parent=>tableOrder.includes(parent))).sort();if(!ready.length)throw new Error('Cross-table foreign-key cycle in backup; safe restore order cannot be proven.');for(const name of ready){tableOrder.push(name);pending.delete(name)}}
  const ordered={}
  for(const tableName of tableOrder){
    const table=byName.get(tableName)
    const rows=rowsByTable[table.table]||[]
    const refs=refsFor(table)
    const edges=new Map(rows.map((_,index)=>[index,new Set()]))
    const indegree=rows.map(()=>0)
    for(const ref of refs){
      const childCols=ref.child
      const parentName=ref.parent
      const parentCols=ref.parentColumns
      const parents=parentName===table.table?rows:(rowsByTable[parentName]||[])
      if(!byName.has(parentName))throw new Error(`Foreign key parent is outside the backup: ${parentName}`)
      const keys=new Set(parents.map(row=>JSON.stringify(parentCols.map(column=>row[column]))))
      for(let index=0;index<rows.length;index++){
        const values=childCols.map(column=>rows[index][column])
        if(values.some(value=>value===null||value===undefined))continue
        if(!keys.has(JSON.stringify(values)))throw new Error(`Missing parent record for ${table.table}.${childCols.join(',')} -> ${parentName}.${parentCols.join(',')}`)
        if(parentName===table.table){const parent=rows.findIndex(row=>JSON.stringify(parentCols.map(column=>row[column]))===JSON.stringify(values));if(parent!==index&&!edges.get(parent).has(index)){edges.get(parent).add(index);indegree[index]++}}
      }
    }
    const queue=indegree.map((value,index)=>value===0?index:-1).filter(index=>index>=0)
    const result=[]
    while(queue.length){const index=queue.shift();result.push(rows[index]);for(const child of edges.get(index)){indegree[child]--;if(indegree[child]===0)queue.push(child)}}
    if(result.length!==rows.length)throw new Error(`Self-referencing foreign-key cycle in ${table.table}; restore stopped.`)
    ordered[table.table]=result
  }
  return ordered
}

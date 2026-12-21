const sourceSchema='gk_traders_paints'
export async function tableChecksums(db,schema) {
  const [tables]=await db.query(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME`,[schema])
  const result=[]
  for(const {TABLE_NAME} of tables) {
    const name=String(TABLE_NAME).replaceAll('`','``')
    const [[row]]=await db.query(`CHECKSUM TABLE \`${schema}\`.\`${name}\``)
    result.push([TABLE_NAME,row.Checksum])
  }
  return result
}

export async function copyTestSchema(admin,testSchema,createSchema) {
  if(!/^gk_test_submission_20261219_[a-f0-9]{10}$/.test(testSchema)) throw new Error('Unapproved copy destination.')
  const [sourceTables]=await admin.query(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME`,[sourceSchema])
  const [fkRows]=await admin.query(`SELECT TABLE_NAME,REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL`,[sourceSchema,sourceSchema])
  const names=sourceTables.map(row=>row.TABLE_NAME)
  const dependencies=new Map(names.map(name=>[name,new Set()]))
  for(const row of fkRows) if(row.TABLE_NAME!==row.REFERENCED_TABLE_NAME) dependencies.get(row.TABLE_NAME).add(row.REFERENCED_TABLE_NAME)
  const ordered=[]
  while(dependencies.size) {
    const ready=[...dependencies].filter(([,parents])=>[...parents].every(parent=>ordered.includes(parent))).map(([name])=>name).sort()
    if(!ready.length) throw new Error('The source clone has cyclic cross-table references; isolated copy stopped before schema creation.')
    for(const name of ready){ordered.push(name);dependencies.delete(name)}
  }
  const before=await tableChecksums(admin,sourceSchema)
  if(createSchema) {
    await admin.query(`CREATE DATABASE \`${testSchema}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  }
  {
    for(const name of ordered) {
      const escaped=String(name).replaceAll('`','``')
      const [[ddl]]=await admin.query(`SHOW CREATE TABLE \`${sourceSchema}\`.\`${escaped}\``)
      const create=Object.values(ddl).find(value=>typeof value==='string'&&value.trimStart().toUpperCase().startsWith('CREATE TABLE'))
      if(!create) throw new Error(`Could not read isolated table definition for ${name}.`)
      const copyDdl=create.replace(/^CREATE TABLE\s+`[^`]+`/i,`CREATE TABLE \`${testSchema}\`.\`${escaped}\``)
      if(copyDdl===create) throw new Error(`Could not safely retarget table definition for ${name}.`)
      await admin.query(copyDdl)
    }
    for(const name of ordered) {
      const escaped=String(name).replaceAll('`','``')
      const [columns]=await admin.query(`SELECT COLUMN_NAME,EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY ORDINAL_POSITION`,[sourceSchema,name])
      const insertable=columns.filter(column=>!String(column.EXTRA).includes('GENERATED'))
      const namesSql=insertable.map(column=>'`'+String(column.COLUMN_NAME).replaceAll('`','``')+'`').join(',')
      if(insertable.length) await admin.query(`INSERT INTO \`${testSchema}\`.\`${escaped}\` (${namesSql}) SELECT ${namesSql} FROM \`${sourceSchema}\`.\`${escaped}\``)
    }
  }
  const after=await tableChecksums(admin,testSchema)
  if(JSON.stringify(before)!==JSON.stringify(after)) throw new Error('The isolated test copy does not match the source clone table checksums.')
  const [[copyFk]]=await admin.query(`SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL`,[testSchema])
  const [[externalFk]]=await admin.query(`SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL AND REFERENCED_TABLE_SCHEMA<>?`,[testSchema,testSchema])
  if(Number(externalFk.total)) throw new Error('The isolated test schema contains a cross-schema foreign key.')
  if(Number(copyFk.total)!==fkRows.length) throw new Error('The isolated test schema did not preserve all foreign keys.')
  return { before, foreignKeys:Number(copyFk.total), baseTables:sourceTables.length }
}

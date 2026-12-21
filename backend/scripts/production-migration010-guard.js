import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { canonicalCheckConstraints, canonicalTableDdl } from './ddl-normalization.js'
import { compareTableRecords, primaryKeyColumns } from './record-diff.js'
import { planExistingMigration010Tables } from './migration010-existing-table-plan.js'

export const productionMigrationTarget=Object.freeze({
  instanceId:'10442833085657937003',
  host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',port:4000,
  schema:'gk_traders_paints',userPrefix:'2suzMtMcdCXCuYG.',
  migration:'010_booking_loyalty_banners.sql',
  checksum:'636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285',
})

const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
export const destructiveTopLevelStatement=item=>/^\s*(?:DROP\s+TABLE|TRUNCATE\s+TABLE|DELETE\s+FROM)\b/i.test(item)
const identifier=value=>{
  if(!/^[a-zA-Z0-9_]+$/.test(value))throw new Error('Unapproved SQL identifier in backup.')
  return '`'+value+'`'
}

export function assertProductionMigrationIdentity({account,version,selectedSchema,tlsAuthorized,tlsCipher,user}){
  if(!user.startsWith(productionMigrationTarget.userPrefix)||!/^2suzMtMcdCXCuYG\.gk_mig_[a-z0-9_]+$/.test(user)||
    account!==user+'@%'&&account!==user+'@localhost'||!String(version).includes('TiDB')||
    selectedSchema!==null||tlsAuthorized!==true||!tlsCipher){
    throw new Error('Production migration account, instance prefix, or verified TLS identity failed.')
  }
}

export function assertProductionMigrationGrants(grantRows){
  const required=['SELECT','INSERT','CREATE','ALTER','INDEX','REFERENCES']
  const found=new Set()
  const tableDrops=new Set()
  for(const row of grantRows){
    const grant=String(Object.values(row)[0])
    const match=/^GRANT\s+(.+?)\s+ON\s+(.+?)\s+TO\s+/i.exec(grant)
    if(!match||/\bWITH\s+GRANT\s+OPTION\b/i.test(grant))throw new Error('Unreviewed migration account grant.')
    const privileges=match[1].split(',').map(value=>value.trim().toUpperCase())
    const scope=match[2].replaceAll('`','').toLowerCase()
    if(scope==='*.*'&&privileges.length===1&&privileges[0]==='USAGE')continue
    if(scope==='gk_traders_paints.*'){
      if(privileges.some(value=>!required.includes(value)))throw new Error('Migration account has grants outside the reviewed minimum schema scope.')
      for(const value of privileges)found.add(value)
      continue
    }
    const tableMatch=/^gk_traders_paints\.(bookings|loyalty_transactions)$/.exec(scope)
    if(!tableMatch||privileges.length!==1||privileges[0]!=='DROP'||tableDrops.has(tableMatch[1]))throw new Error('Migration account has grants outside the two reviewed legacy-table rename scopes.')
    tableDrops.add(tableMatch[1])
  }
  if(required.some(value=>!found.has(value)))throw new Error('Migration account lacks reviewed minimum schema privileges.')
  if(tableDrops.size!==2||!tableDrops.has('bookings')||!tableDrops.has('loyalty_transactions'))throw new Error('Migration account lacks table-scoped DROP grants for both verified legacy tables.')
}

export async function loadProductionMigrationEvidence({backupDirectory,backupManifestSha256}){
  if(!path.isAbsolute(backupDirectory)||!/^[0-9a-f]{64}$/.test(backupManifestSha256))throw new Error('Protected backup path and manifest checksum are required.')
  const bytes=await readFile(path.join(backupDirectory,'manifest.json'))
  if(sha(bytes)!==backupManifestSha256)throw new Error('Protected backup manifest checksum mismatch.')
  const manifest=JSON.parse(bytes.toString('utf8'))
  if(manifest.instanceId!==productionMigrationTarget.instanceId||manifest.schema!==productionMigrationTarget.schema||
    manifest.tableCount!==44||manifest.tableInventory?.length!==44||manifest.files?.length!==44){
    throw new Error('Protected production backup identity or inventory mismatch.')
  }
  const tableNames=manifest.tableInventory.map(item=>item.table)
  const fileNames=manifest.files.map(item=>item.file)
  if(new Set(tableNames).size!==44||new Set(fileNames).size!==44||
    tableNames.some(name=>!fileNames.includes(name+'.jsonl'))){
    throw new Error('Protected production backup table and file inventory mismatch.')
  }
  const rows={}
  for(const file of manifest.files){
    if(!/^[a-zA-Z0-9_]+\.jsonl$/.test(file.file))throw new Error('Protected backup file name rejected.')
    const content=await readFile(path.join(backupDirectory,file.file))
    if(content.length!==file.bytes||sha(content)!==file.sha256)throw new Error('Protected backup file checksum mismatch.')
    rows[file.file.slice(0,-6)]=content.toString('utf8').split('\n').filter(Boolean).map(JSON.parse)
  }
  for(const item of manifest.tableInventory)if(rows[item.table].length!==Number(item.rowCount))throw new Error('Protected backup table record count mismatch.')
  const sql=await readFile(path.resolve('database/tidb-migrations',productionMigrationTarget.migration),'utf8')
  if(sha(sql.replaceAll('\r\n','\n'))!==productionMigrationTarget.checksum)throw new Error('Pinned production Migration 010 checksum mismatch.')
  const statements=sql.replaceAll('\r\n','\n').split(';').map(item=>item.trim()).filter(Boolean)
  if(statements.length!==12||statements.some(destructiveTopLevelStatement))throw new Error('Migration 010 source structure differs from the reviewed additive plan.')
  return {manifest,rows,statements}
}

export async function verifyProductionMigrationBaseline(db,{manifest,rows}){
  const schema=productionMigrationTarget.schema
  const [tables]=await db.execute("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[schema])
  const names=tables.map(row=>row.name)
  const expected=manifest.tableInventory.map(item=>item.table).sort()
  const findings=[]
  if(JSON.stringify(names)!==JSON.stringify(expected))findings.push({kind:'table-inventory-mismatch',expected:44,actual:names.length})
  const matching=[]
  for(const entry of manifest.tableInventory){
    if(!names.includes(entry.table))continue
    try{
      const name=identifier(entry.table)
      const [[ddlRow]]=await db.query(`SHOW CREATE TABLE ${name}`)
      const ddl=String(ddlRow['Create Table'])
      const [actual]=await db.query(`SELECT ${entry.columns.map(identifier).join(',')} FROM ${name}`)
      const diff=compareTableRecords(rows[entry.table],actual,entry.columns,primaryKeyColumns(entry.createTableSql))
      const shape=canonicalTableDdl(ddl,schema)===canonicalTableDdl(entry.createTableSql,schema)&&
        JSON.stringify(canonicalCheckConstraints(ddl))===JSON.stringify(canonicalCheckConstraints(entry.createTableSql))
      if(shape&&diff.matched&&actual.length===entry.rowCount)matching.push(entry.table)
      else findings.push({table:entry.table,kind:'baseline-difference',definitionMatched:shape,recordsMatched:diff.matched,added:diff.added,modified:diff.modified,missing:diff.missing})
    }catch(error){findings.push({table:entry.table,kind:'inspection-error',reason:error.code||error.name})}
  }
  const featureNames=['booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards','loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners']
  const legacy=['bookings','loyalty_transactions']
  const plan=planExistingMigration010Tables({existingFeatureTables:names.filter(name=>featureNames.includes(name)),expectedLegacyTables:legacy,verifiedLegacyTables:matching.filter(name=>legacy.includes(name))})
  findings.push(...plan.conflicts)
  for(const name of legacy){
    const [[archive]]=await db.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?',[schema,`${name}_legacy_pre010`])
    if(Number(archive.total)!==0)findings.push({table:name,kind:'archive-name-already-exists'})
  }
  const prerequisites=[
    ['phase12_schema_reconciliations','007_legacy_schema_reconciliation.sql'],
    ['phase13_admin_migrations','008_admin_management.sql'],
    ['schema_migrations','009_username_authentication.sql'],
  ]
  for(const [table,version] of prerequisites){
    const source=(await readFile(path.resolve('database/migrations',version),'utf8')).replaceAll('\r\n','\n')
    const [markers]=await db.execute(`SELECT checksum FROM ${identifier(table)} WHERE version_name=?`,[version])
    if(markers.length!==1||markers[0].checksum!==sha(source))findings.push({kind:'prerequisite-marker-mismatch',version})
  }
  const [migrationMarkers]=await db.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',[productionMigrationTarget.migration])
  if(migrationMarkers.length) findings.push({kind:'migration010-already-tracked'})
  const [[settings]]=await db.query('SELECT @@foreign_key_checks fkChecks,@@tidb_enable_check_constraint checksEnabled,@@tidb_enable_foreign_key foreignKeysEnabled')
  if(Number(settings.fkChecks)!==1||Number(settings.checksEnabled)!==1||Number(settings.foreignKeysEnabled)!==1)findings.push({kind:'constraint-enforcement-disabled'})
  return {status:findings.length?'blocked':'passed',tablesMatched:matching.length,recordsMatched:matching.length===44,legacyToArchive:plan.legacyToArchive,prerequisiteMarkersChecked:prerequisites.length,findings}
}

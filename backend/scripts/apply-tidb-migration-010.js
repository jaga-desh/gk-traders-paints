import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { dbOptions } from '../src/config/database.js'
import { env, root, tidb } from '../src/config/env.js'
import { recoveryMigrationConnectionOptions, recoveryMigrationTarget, resolveRecoveryMigrationMode } from './recovery-migration-connection.js'
import { canonicalCheckConstraints, canonicalTableDdl } from './ddl-normalization.js'
import { planExistingMigration010Tables } from './migration010-existing-table-plan.js'

const recoveryMode=process.argv.includes('--recovery-rehearsal')
const recoveryExecutionMode=recoveryMode?resolveRecoveryMigrationMode(process.argv):null
const schema=recoveryMode?recoveryMigrationTarget.schema:'gk_test_tidb_20261220'
const migration='010_booking_loyalty_banners.sql'
const allowedUserSuffix='.gk_mig_20261220'
const recoveryHost=recoveryMigrationTarget.host
const recoveryUser=recoveryMigrationTarget.user
const migrationPath=path.join(root,'database/tidb-migrations',migration)
const backupSchemaPath=path.join(root,'database/tidb-schema.sql')
const evidencePath=path.join(root,recoveryMode?'docs/screenshots/database-rehearsal/tidb-recovery-migration010.json':'docs/screenshots/deployment-preparation/tidb-migration010-rehearsal.json')
const authorizedUser=recoveryMode?env.DB_USER===recoveryUser:env.DB_USER.endsWith(allowedUserSuffix)
if(!tidb||env.DB_TLS!=='true'||env.DB_PORT!==4000||env.DB_NAME!==schema||!authorizedUser||!env.DB_PASSWORD||recoveryMode&&env.DB_HOST!==recoveryHost){
  throw new Error('Migration 010 rehearsal refused outside the exact isolated TiDB test account/schema.')
}
const source=(await readFile(migrationPath,'utf8')).replaceAll('\r\n','\n')
const checksum=createHash('sha256').update(source).digest('hex')
if(recoveryMode&&checksum!=='636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285')throw new Error('Pinned recovery Migration 010 checksum mismatch; no statements were executed.')
const recoveryManifestPath='D:/TiDB_Backups_2026_12_20/gk_traders_paints-readonly-admin-20261220-213044/manifest.json'
let recoveryManifest
if(recoveryMode){const manifestText=await readFile(recoveryManifestPath,'utf8');if(createHash('sha256').update(manifestText).digest('hex')!=='0e4d271077bf5f748f757abff51c8feef8c398a5362eec467219884c29af835d')throw new Error('Pinned recovery baseline manifest mismatch.');recoveryManifest=JSON.parse(manifestText)}
const expectedOldTables={bookings:['booking_reference','request_key'],loyalty_transactions:['request_key','kind','points_delta']}
const archiveNames={bookings:'bookings_legacy_pre010',loyalty_transactions:'loyalty_transactions_legacy_pre010'}
const statements=source.split(';').map(value=>value.trim()).filter(Boolean)
const baseSource=(await readFile(backupSchemaPath,'utf8')).replaceAll('\r\n','\n')
const baseTables=[...baseSource.matchAll(/CREATE\s+TABLE\s+`?([a-z0-9_]+)`?/gi)].map(match=>match[1])
if(baseTables.length!==44||statements.length!==12||source.includes('DROP TABLE')||source.includes('DELETE FROM')){
  throw new Error('Migration source or TiDB baseline did not match the reviewed structure.')
}
let connection
let phase='connect and guard instance'
let writesPerformed=false
try{
  connection=await mysql.createConnection(recoveryMode?recoveryMigrationConnectionOptions(env.DB_PASSWORD):dbOptions())
  const [[identity]]=await connection.query('SELECT DATABASE() schema_name,CURRENT_USER() account,VERSION() version,@@tidb_enable_check_constraint checks_enabled,@@tidb_enable_foreign_key foreign_keys_enabled,@@foreign_key_checks foreign_key_checks,@@tidb_txn_mode transaction_mode')
  if(identity.schema_name!==schema||!String(identity.account).startsWith(env.DB_USER+'@')||!String(identity.version).includes('TiDB')||!connection.connection.stream.authorized||Number(identity.checks_enabled)!==1||Number(identity.foreign_keys_enabled)!==1||Number(identity.foreign_key_checks)!==1||String(identity.transaction_mode).toLowerCase()!=='pessimistic'){
    throw new Error('TiDB target identity, TLS, or constraint enforcement guard failed.')
  }
  phase='verify prerequisite migration markers'
  const expectedMarkers=[
    ['phase12_schema_reconciliations','007_legacy_schema_reconciliation.sql'],
    ['phase13_admin_migrations','008_admin_management.sql'],
    ['schema_migrations','009_username_authentication.sql']
  ]
  for(const [table,version] of expectedMarkers){
    const local=(await readFile(path.join(root,'database/migrations',version),'utf8')).replaceAll('\r\n','\n')
    const expected=createHash('sha256').update(local).digest('hex')
    const [[row]]=await connection.execute(`SELECT checksum FROM \`${table}\` WHERE version_name=?`,[version])
    if(row?.checksum!==expected)throw new Error(`Prerequisite marker mismatch: ${version}`)
  }
  phase='check migration marker and table baseline'
  const [[marker]]=await connection.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',[migration])
  if(marker&&marker.checksum!==checksum)throw new Error('A conflicting Migration 010 marker exists.')
  const beforeCounts={}
  for(const table of baseTables){
    const [[row]]=await connection.query(`SELECT COUNT(*) AS total FROM \`${table}\``)
    beforeCounts[table]=Number(row.total)
  }
  const legacyBeforeCounts={}
  for(const [table,archive] of Object.entries(archiveNames)){
    const [[archived]]=await connection.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[archive])
    if(Number(archived.total)===1){
      const [[count]]=await connection.query(`SELECT COUNT(*) total FROM \`${archive}\``)
      legacyBeforeCounts[table]=Number(count.total)
    }else legacyBeforeCounts[table]=beforeCounts[table]
  }
  const [[purposeColumn]]=await connection.execute("SELECT COLUMN_TYPE type,IS_NULLABLE nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='media_assets' AND COLUMN_NAME='media_purpose'")
  if(purposeColumn&&(purposeColumn.type.toLowerCase()!=='varchar(32)'||purposeColumn.nullable!=='YES'))throw new Error('The media_purpose column exists with an incompatible definition.')
  const featureTables=['booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards','loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners']
  let recoveryTablePlan
  if(recoveryMode&&!marker){
    const [currentTables]=await connection.execute("SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME")
    const currentNames=currentTables.map(row=>row.name).sort(),expectedNames=[...baseTables].sort(),baselineMismatches=[]
    for(const name of expectedNames)if(!currentNames.includes(name))baselineMismatches.push({table:name,kind:'missing-baseline-table'})
    for(const name of currentNames)if(!expectedNames.includes(name))baselineMismatches.push({table:name,kind:'unexpected-baseline-table'})
    if(currentNames.length!==44)baselineMismatches.push({kind:'table-count',expected:44,actual:currentNames.length})
    for(const entry of recoveryManifest.tableInventory){if(!currentNames.includes(entry.table))continue;const [[rowCount]]=await connection.query(`SELECT COUNT(*) total FROM \`${entry.table}\``);if(Number(rowCount.total)!==entry.rowCount)baselineMismatches.push({table:entry.table,kind:'row-count',expected:entry.rowCount,actual:Number(rowCount.total)});const [[ddlRow]]=await connection.query(`SHOW CREATE TABLE \`${entry.table}\``);const ddl=String(Object.values(ddlRow).find(value=>typeof value==='string'&&/^CREATE TABLE/i.test(value))||'');if(!ddl||canonicalTableDdl(ddl,schema)!==canonicalTableDdl(entry.createTableSql,schema)||JSON.stringify(canonicalCheckConstraints(ddl))!==JSON.stringify(canonicalCheckConstraints(entry.createTableSql)))baselineMismatches.push({table:entry.table,kind:'definition-mismatch'})}
    const [existingFeatures]=await connection.execute('SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('+featureTables.map(()=>'?').join(',')+')',featureTables)
    const baselineFeatureOverlaps=baseTables.filter(name=>featureTables.includes(name)).sort()
    if(JSON.stringify(baselineFeatureOverlaps)!==JSON.stringify(Object.keys(expectedOldTables).sort()))baselineMismatches.push({kind:'legacy-feature-overlap-review-mismatch',actual:baselineFeatureOverlaps,expected:Object.keys(expectedOldTables).sort()})
    const verifiedLegacyTables=[]
    for(const name of baselineFeatureOverlaps){const entry=recoveryManifest.tableInventory.find(item=>item.table===name);if(!entry||!currentNames.includes(name))continue;const [[actualCount]]=await connection.query(`SELECT COUNT(*) total FROM \`${name}\``);const [[actualDdlRow]]=await connection.query(`SHOW CREATE TABLE \`${name}\``);const actualDdl=String(Object.values(actualDdlRow).find(value=>typeof value==='string'&&/^CREATE TABLE/i.test(value))||'');if(Number(actualCount.total)===entry.rowCount&&canonicalTableDdl(actualDdl,schema)===canonicalTableDdl(entry.createTableSql,schema)&&JSON.stringify(canonicalCheckConstraints(actualDdl))===JSON.stringify(canonicalCheckConstraints(entry.createTableSql)))verifiedLegacyTables.push(name)}
    recoveryTablePlan=planExistingMigration010Tables({existingFeatureTables:existingFeatures.map(row=>row.name),expectedLegacyTables:baselineFeatureOverlaps,verifiedLegacyTables})
    const [[fkCount]]=await connection.execute('SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL')
    if(Number(fkCount.total)!==46)baselineMismatches.push({kind:'foreign-key-count',expected:46,actual:Number(fkCount.total)})
    const archiveConflicts=[]
    for(const name of baselineFeatureOverlaps){const archive=archiveNames[name];if(!archive)continue;const [[row]]=await connection.execute('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[archive]);if(Number(row.total)!==0)archiveConflicts.push({table:name,archive,kind:'legacy-archive-name-already-exists'})}
    if(baselineMismatches.length||recoveryTablePlan.conflicts.length||archiveConflicts.length)throw Object.assign(new Error('Recovery Migration 010 preflight conflicts detected; no DDL was executed.'),{preflightConflicts:[...baselineMismatches,...recoveryTablePlan.conflicts,...archiveConflicts]})
  }
  const legacyPlan=[]
  for(const [table,columns] of Object.entries(expectedOldTables)){
    const [[existing]]=await connection.execute('SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[table])
    const [[archived]]=await connection.execute('SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[archiveNames[table]])
    if(Number(existing.total)===1){
      const [columnRows]=await connection.execute('SELECT COLUMN_NAME name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[table])
      const names=new Set(columnRows.map(row=>row.name))
      const canonical=columns.every(name=>names.has(name))
      if(!canonical){
        if(Number(archived.total)===1)throw new Error(`Legacy archive collision for ${table}.`)
        const [[count]]=await connection.query(`SELECT COUNT(*) total FROM \`${table}\``)
        if(Number(count.total)!==beforeCounts[table])throw new Error(`Legacy table count changed before archival: ${table}`)
        legacyPlan.push({table,archive:archiveNames[table],rows:Number(count.total)})
      }
    }
  }
  if(recoveryMode&&recoveryExecutionMode.mode==='preflight-only'){console.log(JSON.stringify({result:'migration010-preflight-passed',instanceId:recoveryMigrationTarget.instanceId,schema,migration,checksum,baseTables:baseTables.length,legacyTablesToArchive:legacyPlan,featureTablesExpected:featureTables.length,existingMigrationMarker:Boolean(marker),constraintsEnabled:true,tlsVerified:true,cloudWrites:0}));await connection.end();connection=null;process.exit(0)}
  for(const item of legacyPlan){phase=`preserve legacy ${item.table} table`;await connection.query(`RENAME TABLE \`${item.table}\` TO \`${item.archive}\``);writesPerformed=true}
  phase='apply TiDB-compatible migration statements'
  if(!marker){
    for(const statement of statements){await connection.query(statement);writesPerformed=true}
    await connection.execute('INSERT INTO schema_migrations (version_name,checksum) VALUES (?,?)',[migration,checksum])
    writesPerformed=true
  }
  phase='verify migration tables, constraints, tracking, and data preservation'
  const [[featureCount]]=await connection.query("SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ("+featureTables.map(()=>'?').join(',')+")",featureTables)
  if(Number(featureCount.total)!==featureTables.length)throw new Error('Not all nine Migration 010 feature tables exist.')
  const [[column]]=await connection.query("SELECT COLUMN_TYPE type,IS_NULLABLE nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='media_assets' AND COLUMN_NAME='media_purpose'")
  if(!column||String(column.type).toLowerCase()!=='varchar(32)'||column.nullable!=='YES')throw new Error('The additive media-purpose column did not verify.')
  const [[foreignKeyCount]]=await connection.query("SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ("+featureTables.map(()=>'?').join(',')+") AND REFERENCED_TABLE_NAME IS NOT NULL",featureTables)
  if(Number(foreignKeyCount.total)<13)throw new Error('Expected Migration 010 foreign keys are missing.')
  const expectedIndexes=['idx_bookings_schedule_status','idx_bookings_phone_created','idx_booking_event_history','idx_loyalty_members_status_created','idx_loyalty_rewards_status_cost','idx_loyalty_redemption_history','idx_loyalty_tx_history','idx_home_banner_public']
  const [indexRows]=await connection.execute("SELECT DISTINCT INDEX_NAME name FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND INDEX_NAME IN ("+expectedIndexes.map(()=>'?').join(',')+")",expectedIndexes)
  if(indexRows.length!==expectedIndexes.length)throw new Error('Expected Migration 010 indexes are missing.')
  const [[metadataCheckCount]]=await connection.query("SELECT COUNT(*) total FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ("+featureTables.map(()=>'?').join(',')+") AND CONSTRAINT_TYPE='CHECK'",featureTables)
  let checkCount=0
  for(const table of featureTables){
    const [[definition]]=await connection.query(`SHOW CREATE TABLE \`${table}\``)
    checkCount+=[...String(definition['Create Table']).matchAll(/\bCHECK\s*\(/gi)].length
  }
  if(checkCount!==7)throw new Error(`Expected seven CHECK definitions in SHOW CREATE TABLE; found ${checkCount}.`)
  phase='verify CHECK enforcement in a rolled-back test transaction'
  let invalidAccepted=false
  await connection.beginTransaction()
  try{
    try{await connection.query('INSERT INTO booking_schedule_mutex (id) VALUES (2)');invalidAccepted=true}
    catch(error){if(!/CHECK/i.test(String(error.message))&&!['ER_CHECK_CONSTRAINT_VIOLATED','ER_CHECK_CONSTRAINT_VIOLATED_2'].includes(error.code))throw error}
  }finally{await connection.rollback()}
  if(invalidAccepted)throw new Error('TiDB accepted a row that violates booking_schedule_mutex CHECK (id=1).')
  phase='verify legacy and base row preservation'
  for(const [table,archive] of Object.entries(archiveNames)){
    const [[row]]=await connection.query('SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[archive])
    if(Number(row.total)!==1)throw new Error(`Legacy table was not preserved under ${archive}.`)
    const [[count]]=await connection.query(`SELECT COUNT(*) total FROM \`${archive}\``)
    if(Number(count.total)!==legacyBeforeCounts[table])throw new Error(`Legacy row count did not preserve for ${table}.`)
  }
  for(const table of baseTables.filter(name=>!Object.keys(expectedOldTables).includes(name)&&name!=='schema_migrations')){
    const [[count]]=await connection.query(`SELECT COUNT(*) total FROM \`${table}\``)
    if(Number(count.total)!==beforeCounts[table])throw new Error(`Base table count changed during migration: ${table}`)
  }
  const [[tracked]]=await connection.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',[migration])
  if(tracked?.checksum!==checksum)throw new Error('Migration checksum tracking did not verify.')
  const result={capturedAt:new Date().toISOString(),schema,serverVersion:identity.version,migration,checksum,statements:statements.length,featureTableCount:Number(featureCount.total),foreignKeyCount:Number(foreignKeyCount.total),indexCount:indexRows.length,checkConstraintCount:checkCount,informationSchemaCheckCount:Number(metadataCheckCount.total),checkEnforcementVerified:true,legacyTablesArchived:archiveNames,baseTableCountsPreserved:true,mediaPurposeColumn:column.type,markerMatched:true,repeatSafe:statements.every(statement=>/IF NOT EXISTS/i.test(statement)||/^INSERT IGNORE/i.test(statement)||/^--[\s\S]*?ALTER TABLE[\s\S]*?IF NOT EXISTS/i.test(statement)),writesPerformed,credentialsIncluded:false}
  await mkdir(path.dirname(evidencePath),{recursive:true})
  let previousEvidence
  try{previousEvidence=JSON.parse(await readFile(evidencePath,'utf8'))}
  catch(error){if(error.code!=='ENOENT')throw error}
  if(previousEvidence){
    if(previousEvidence.schema!==schema||previousEvidence.checksum!==checksum||previousEvidence.markerMatched!==true){
      throw new Error('Existing migration evidence conflicts with this verified run.')
    }
  }else await writeFile(evidencePath,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({result:'verified',schema,migration,checksum,featureTableCount:result.featureTableCount,foreignKeyCount:result.foreignKeyCount,indexCount:result.indexCount,checkConstraintCount:result.checkConstraintCount,checkEnforcementVerified:true,legacyTablesArchived:Object.keys(archiveNames).length,baseTableCountsPreserved:true,writesPerformed,evidence:path.relative(root,evidencePath)}))
}catch(error){
  console.error(JSON.stringify({result:'blocked',phase,reason:error.code||error.message,preflightConflicts:error.preflightConflicts||undefined,writesMayHaveOccurred:writesPerformed}))
  process.exitCode=1
}finally{await connection?.end()}

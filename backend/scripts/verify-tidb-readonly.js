import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { dbOptions } from '../src/config/database.js'
import { env, tidb } from '../src/config/env.js'

const allowed=env.DB_NAME==='gk_traders_paints'
  ? env.DB_USER.endsWith('.gk_app')
  : env.DB_NAME==='gk_test_tidb_20261219'&&env.DB_USER.endsWith('.gk_test')
if(!tidb||env.DB_TLS!=='true'||env.DB_PORT!==4000||!allowed||env.DB_PASSWORD.length===0)throw new Error('TiDB read-only profile guard rejected this target.')
const evidenceDir=path.resolve(import.meta.dirname,'../../docs/screenshots/deployment-preparation')
const profile=env.DB_NAME==='gk_traders_paints'?'runtime':'test'
let connection
let phase='guarded TLS connection'
try {
  connection=await mysql.createConnection(dbOptions())
  const [[identity]]=await connection.query('SELECT DATABASE() schema_name,CURRENT_USER() account,VERSION() version,@@foreign_key_checks foreign_key_checks,@@tidb_enable_check_constraint checks_enabled,@@tidb_enable_foreign_key foreign_keys_enabled,@@tidb_txn_mode transaction_mode')
  const socket=connection.connection.stream
  const cipher=socket.getCipher?.()?.name||''
  if(identity.schema_name!==env.DB_NAME||!String(identity.version).includes('TiDB')||!String(identity.account).startsWith(env.DB_USER+'@')||!socket.authorized||!cipher||Number(identity.foreign_key_checks)!==1||Number(identity.checks_enabled)!==1||Number(identity.foreign_keys_enabled)!==1||String(identity.transaction_mode).toLowerCase()!=='pessimistic') {
    throw new Error('TiDB identity, verified TLS or constraint/transaction settings failed.')
  }
  phase='read-only grant scope verification'
  const [grantRows]=await connection.query('SHOW GRANTS')
  const grants=grantRows.map(row=>String(Object.values(row)[0]))
  const privilegesByGrantRow={}
  for(const grant of grants){const privilege=grant.match(/^GRANT\s+(.+?)\s+ON\s/i)?.[1];if(privilege)for(const item of privilege.split(/\s*,\s*/)){const name=item.trim().toUpperCase();privilegesByGrantRow[name]=(privilegesByGrantRow[name]||0)+1}}
  const expectedScope=env.DB_NAME.toLowerCase()
  for(const grant of grants){
    if(/WITH GRANT OPTION/i.test(grant))throw Object.assign(new Error(),{safe:'GRANT_OPTION_PRESENT'})
    const on=grant.match(/\sON\s+(.+?)\s+TO\s/i)?.[1]?.replaceAll('`','').replaceAll('\\_','_').replaceAll("'",'').toLowerCase()
    if(on==='*.*'){
      if(!/^GRANT USAGE ON \*\.\* /i.test(grant))throw Object.assign(new Error(),{safe:'UNEXPECTED_GLOBAL_PRIVILEGE'})
    }else if(!on||(!on.startsWith(expectedScope+'.')&&on!==expectedScope+'.*'))throw Object.assign(new Error(),{safe:'GRANT_SCOPE_OUTSIDE_EXPECTED_SCHEMA'})
  }
  phase='read-only table inventory'
  const [tables]=await connection.execute("SELECT TABLE_NAME,ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME",[env.DB_NAME])
  phase='read-only index inventory'
  const [indexes]=await connection.execute('SELECT COUNT(*) total FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=?',[env.DB_NAME])
  phase='read-only foreign-key inventory'
  const [foreignKeys]=await connection.execute("SELECT COUNT(*) total FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL",[env.DB_NAME])
  const featureNames=['booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards','loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners']
  const present=featureNames.filter(name=>tables.some(row=>row.TABLE_NAME===name))
  const markers={schema_migrations:[],phase12_schema_reconciliations:[],phase13_admin_migrations:[]}
  phase='read-only migration marker inspection'
  for(const table of Object.keys(markers))if(tables.some(row=>row.TABLE_NAME===table)){
    const [rows]=await connection.execute(`SELECT version_name,checksum FROM \`${table}\` WHERE version_name IN ('007_legacy_schema_reconciliation.sql','008_admin_management.sql','009_username_authentication.sql','010_booking_loyalty_banners.sql') ORDER BY version_name`)
    markers[table]=rows.map(row=>({version:row.version_name,checksum:row.checksum}))
  }
  const media=tables.some(row=>row.TABLE_NAME==='media_assets')
  let mediaType=null
  phase='read-only media schema inspection'
  if(media){const [[row]]=await connection.execute("SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='media_assets' AND COLUMN_NAME='media_type'",[env.DB_NAME]);mediaType=row?.COLUMN_TYPE||null}
  phase='read-only Migration 010 table-name conflict inspection'
  const [[legacyCounts]]=await connection.query('SELECT (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=\'bookings\') bookings,(SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=\'loyalty_transactions\') loyalty_transactions',[env.DB_NAME,env.DB_NAME])
  phase='read-only aggregate owner fixture check'
  const [[owners]]=await connection.query("SELECT COUNT(*) owner_accounts FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin')")
  const report={capturedAt:new Date().toISOString(),profile,target:{kind:profile==='runtime'?'TiDB Cloud application schema':'isolated TiDB test schema',port:env.DB_PORT,tls:true,verifiedCertificate:true,cipher,version:identity.version,transactionMode:identity.transaction_mode,foreignKeyChecks:Number(identity.foreign_key_checks)===1,foreignKeysEnabled:Number(identity.foreign_keys_enabled)===1,checksEnabled:Number(identity.checks_enabled)===1},permissions:{grantRows:grants.length,globalGrants:grants.filter(value=>/^GRANT USAGE ON \*\.\*/i.test(value)).length,privilegesByGrantRow,grantOption:false,allScopesConfined:true},schema:{tableCountVisibleToRestrictedAccount:tables.length,visibleTableNames:tables.map(row=>row.TABLE_NAME),allVisibleTablesInnoDB:tables.every(row=>String(row.ENGINE).toLowerCase()==='innodb'),indexEntriesVisibleToAccount:Number(indexes[0].total),foreignKeyColumnsVisibleToAccount:Number(foreignKeys[0].total),featureTablesPresent:present,featureTablesMissingFromVisibleSet:featureNames.filter(name=>!present.includes(name)),mediaTypeVisible:mediaType,legacyNamePresenceVisible:{bookings:Number(legacyCounts.bookings)===1,loyalty_transactions:Number(legacyCounts.loyalty_transactions)===1},migrationMarkersVisible:markers,ownerOrSuperAdminCount:Number(owners.owner_accounts)},visibilityNote:'Information schema results are limited by this principal’s table grants and do not prove that ungranted table names are absent.',writesPerformed:false,credentialsIncluded:false}
  const digest=createHash('sha256').update(JSON.stringify(report)).digest('hex')
  await mkdir(evidenceDir,{recursive:true})
  const evidenceName=`tidb-${profile}-readonly-preflight-${new Date().toISOString().replace(/[-:.TZ]/g,'')}.json`
  await writeFile(path.join(evidenceDir,evidenceName),JSON.stringify({...report,sha256:digest},null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({result:'verified',profile,version:identity.version,tls:true,cipher,visibleTableCount:tables.length,featureTablesPresent:present.length,featureTablesMissingFromVisibleSet:featureNames.length-present.length,grantRows:grants.length,privilegeTypes:privilegesByGrantRow,ownerOrSuperAdminCount:Number(owners.owner_accounts),writesPerformed:false,evidence:`docs/screenshots/deployment-preparation/${evidenceName}`}))
} catch(error) {
  console.error(JSON.stringify({result:'blocked',phase,reason:error.safe||error.code||error.name,errno:error.errno}))
  process.exitCode=1
} finally { await connection?.end() }

import mysql from 'mysql2/promise'
import { env, tidb } from '../src/config/env.js'
import { dbOptions } from '../src/config/database.js'

const schema='gk_test_tidb_20261220'
if(!tidb||env.DB_TLS!=='true'||env.DB_PORT!==4000||env.DB_NAME!==schema||
   !env.DB_USER.endsWith('.gk_mig_20261220')||!env.DB_PASSWORD){
  throw new Error('Refusing inspection outside the approved isolated TiDB migration identity.')
}
const features=['booking_schedule_mutex','bookings','booking_events','loyalty_members','loyalty_rewards',
  'loyalty_redemptions','loyalty_transactions','loyalty_rules','homepage_banners']
const archives=['bookings_legacy_pre010','loyalty_transactions_legacy_pre010']
let db
try{
  db=await mysql.createConnection(dbOptions())
  const [[identity]]=await db.query('SELECT DATABASE() db,CURRENT_USER() account,VERSION() version')
  if(identity.db!==schema||!String(identity.account).startsWith(env.DB_USER+'@')||
     !String(identity.version).includes('TiDB')||!db.connection.stream.authorized){
    throw new Error('Inspection identity or TLS verification failed.')
  }
  const [tables]=await db.query('SELECT TABLE_NAME name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE=? ORDER BY TABLE_NAME',['BASE TABLE'])
  const [[marker]]=await db.execute('SELECT checksum FROM schema_migrations WHERE version_name=?',['010_booking_loyalty_banners.sql'])
  const [columns]=await db.query("SELECT TABLE_NAME table_name,COLUMN_NAME name,COLUMN_TYPE type,IS_NULLABLE nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND (TABLE_NAME='media_assets' AND COLUMN_NAME IN ('media_type','media_purpose') OR TABLE_NAME IN ("+features.map(()=>'?').join(',')+")) ORDER BY TABLE_NAME,ORDINAL_POSITION",features)
  const [indexes]=await db.query('SELECT DISTINCT TABLE_NAME table_name,INDEX_NAME name FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('+features.map(()=>'?').join(',')+') ORDER BY TABLE_NAME,INDEX_NAME',features)
  const [foreignKeys]=await db.query('SELECT TABLE_NAME table_name,CONSTRAINT_NAME name,REFERENCED_TABLE_NAME referenced_table FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('+features.map(()=>'?').join(',')+') AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,CONSTRAINT_NAME',features)
  const [checks]=await db.query("SELECT TABLE_NAME table_name,CONSTRAINT_NAME name FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ("+features.map(()=>'?').join(',')+") AND CONSTRAINT_TYPE='CHECK' ORDER BY TABLE_NAME,CONSTRAINT_NAME",features)
  const createCheckCounts={}
  for(const name of features){
    const [[definition]]=await db.query(`SHOW CREATE TABLE \`${name}\``)
    createCheckCounts[name]=[...String(definition['Create Table']).matchAll(/\bCHECK\s*\(/gi)].length
  }
  const counts={}
  for(const name of [...features,...archives]){
    if(tables.some(row=>row.name===name)){
      const [[count]]=await db.query(`SELECT COUNT(*) total FROM \`${name}\``)
      counts[name]=Number(count.total)
    }
  }
  console.log(JSON.stringify({result:'read-only isolated migration inventory',schema,tableCount:tables.length,
    featureTables:features.filter(name=>tables.some(row=>row.name===name)),
    missingFeatureTables:features.filter(name=>!tables.some(row=>row.name===name)),archives:archives.filter(name=>tables.some(row=>row.name===name)),
    mediaColumns:columns.filter(row=>row.table_name==='media_assets'),featureColumnCount:columns.filter(row=>row.table_name!=='media_assets').length,
    featureIndexes:indexes,foreignKeys,checks,createCheckCounts,counts,marker:marker?{present:true,checksum:marker.checksum}:{present:false},cloudWrites:0}))
}catch(error){
  console.error(JSON.stringify({result:'blocked',reason:error.code||error.message,cloudWrites:0}))
  process.exitCode=1
}finally{await db?.end()}

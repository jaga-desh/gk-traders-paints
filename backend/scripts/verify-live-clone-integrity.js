import mysql from 'mysql2/promise'

const password=process.env.GK_LOCAL_ADMIN_SECRET
if(!password) throw new Error('Private local administrator credential is unavailable.')
const live=await mysql.createConnection({host:'127.0.0.1',port:3306,database:'gk_traders_paints',user:'root',password,connectTimeout:4000})
const clone=await mysql.createConnection({host:'127.0.0.1',port:43322,database:'gk_traders_paints',user:'root',password,connectTimeout:4000})
const stable=rows=>rows.map(row=>Object.fromEntries(Object.entries(row).sort(([a],[b])=>a.localeCompare(b)))).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))
async function checksums(db) {
  const [tables]=await db.query(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME<>'schema_migrations' ORDER BY TABLE_NAME`)
  const rows=[]
  for(const {TABLE_NAME} of tables){const table=String(TABLE_NAME).replaceAll('`','``');const [[row]]=await db.query('CHECKSUM TABLE `'+table+'`');rows.push([TABLE_NAME,row.Checksum])}
  return rows
}
try {
  const [[liveIdentity]]=await live.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir')
  const [[cloneIdentity]]=await clone.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir')
  if(liveIdentity.schemaName!=='gk_traders_paints'||liveIdentity.account!=='root@localhost'||Number(liveIdentity.port)!==3306||liveIdentity.bindAddress!=='127.0.0.1'||String(liveIdentity.dataDir).replaceAll('\\','/').toLowerCase()!=='c:/xampp/mysql/data/'||cloneIdentity.schemaName!=='gk_traders_paints'||Number(cloneIdentity.port)!==43322||String(cloneIdentity.dataDir).replaceAll('\\','/').toLowerCase()!=='d:/mariadb_backup_2026_12_19/pre009-20261219-113916/clone/data/') throw new Error('Database identity check failed.')
  const [left,right]=await Promise.all([checksums(live),checksums(clone)])
  const rightMap=new Map(right)
  const mismatched=left.filter(([table,checksum])=>rightMap.get(table)!==checksum).map(([table])=>table)
  const [integrity]=await live.query('CHECK TABLE '+[...left.map(([table])=>'`'+String(table).replaceAll('`','``')+'`'),'`schema_migrations`'].join(','))
  const invalid=integrity.filter(row=>row.Msg_text!=='OK').map(row=>({table:row.Table,check:row.Msg_text}))
  const [[accounts]]=await live.query('SELECT COUNT(*) total FROM mysql.user')
  const [[cloneAccounts]]=await clone.query('SELECT COUNT(*) total FROM mysql.user')
  const [grantComparisons]=await Promise.all([
    Promise.all(['USER_PRIVILEGES','SCHEMA_PRIVILEGES','TABLE_PRIVILEGES','COLUMN_PRIVILEGES'].map(async table=>{
      const [rawA]=await live.query(`SELECT * FROM information_schema.${table} ORDER BY GRANTEE,PRIVILEGE_TYPE`)
      const [rawB]=await clone.query(`SELECT * FROM information_schema.${table} ORDER BY GRANTEE,PRIVILEGE_TYPE`)
      const a=rawA.filter(row=>row.TABLE_SCHEMA!=='gk_test_submission_20261219')
      const b=rawB.filter(row=>row.TABLE_SCHEMA!=='gk_test_submission_20261219')
      return {table,match:JSON.stringify(stable(a))===JSON.stringify(stable(b)),live:a.length,clone:b.length}
    }))
  ])
  const [[temporary]]=await live.execute('SELECT COUNT(*) total FROM mysql.user WHERE User=? AND Host=?',['gk_mig_phase13j_live','127.0.0.1'])
  const [[marker]]=await live.execute('SELECT COUNT(*) total FROM schema_migrations WHERE version_name=? AND checksum=?',['009_username_authentication.sql','8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c'])
  const grantsMatch=grantComparisons.flat().every(row=>row.match)
  console.log(JSON.stringify({liveIdentity:'verified original MariaDB 10.4.32 at loopback 3306',cloneIdentity:'verified disposable restoration at loopback 43322',nonTrackerTableCount:left.length,cloneNonTrackerTableCount:right.length,nonTrackerChecksumsMatch:left.length===right.length&&mismatched.length===0,mismatchedTableNames:mismatched,checkTableCount:integrity.length,invalidChecks:invalid,liveAccountRows:Number(accounts.total),cloneAccountRows:Number(cloneAccounts.total),accountCountMatches:Number(accounts.total)===Number(cloneAccounts.total),allGrantRowsMatchCloneOutsideTestSchema:grantsMatch,grantComparisons:grantComparisons.flat(),temporaryMigrationAccountRemoved:Number(temporary.total)===0,migrationMarkerChecksumVerified:Number(marker.total)===1,credentialsEmitted:false}))
  if(left.length!==right.length||mismatched.length||invalid.length||Number(accounts.total)!==Number(cloneAccounts.total)||!grantsMatch||Number(temporary.total)!==0||Number(marker.total)!==1) process.exitCode=1
} finally { await Promise.all([live.end(),clone.end()]) }

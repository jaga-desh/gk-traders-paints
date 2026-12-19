import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'

const schema = 'gk_test_phase12_20261217'
const expected = '8d4dd5aed870787bf65442feef40ff7a56b34cc421540a454434ee0bc9aa3c2c'
if (!process.env.GK_LOCAL_ADMIN_SECRET) throw new Error('Private local administrator credential is unavailable.')
const sql = (await readFile('database/migrations/009_username_authentication.sql', 'utf8')).replaceAll('\r\n', '\n')
const checksum = createHash('sha256').update(sql).digest('hex')
if (checksum !== expected) throw new Error('Migration 009 checksum mismatch.')
const db = await mysql.createConnection({ host:'127.0.0.1',port:3306,database:schema,user:'root',password:process.env.GK_LOCAL_ADMIN_SECRET,connectTimeout:5000 })
try {
  const [[identity]] = await db.query('SELECT DATABASE() schemaName,CURRENT_USER() account,@@port port,@@bind_address bindAddress,@@datadir dataDir')
  if (identity.schemaName !== schema || identity.account !== 'root@localhost' || Number(identity.port) !== 3306 || identity.bindAddress !== '127.0.0.1' || String(identity.dataDir).replaceAll('\\','/').toLowerCase() !== 'c:/xampp/mysql/data/') throw new Error('The target is not the guarded isolated integration schema.')
  const [[column]] = await db.query(`SELECT COUNT(*) total FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='users' AND COLUMN_NAME='username'`,[schema])
  const [history] = await db.query('SELECT version_name,checksum FROM schema_migrations ORDER BY version_name')
  if (Number(column.total)) throw new Error('The isolated schema already has the username column; inspect history before proceeding.')
  if (history.some(row=>row.version_name==='009_username_authentication.sql')) throw new Error('The isolated schema already has Migration 009 recorded.')
  const expectedHistory=['001_initial.sql','002_product_catalogue_fields.sql','003_product_details.sql','004_colour_gallery.sql','005_offers.sql','006_enquiries.sql']
  if (history.length!==expectedHistory.length || history.some((row,index)=>row.version_name!==expectedHistory[index])) throw new Error('Isolated migration history differs from the expected 001-006 baseline.')
  const existingUserColumns=await db.query(`SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='users' ORDER BY ORDINAL_POSITION`,[schema])
  const beforeUsers=createHash('sha256')
  for (const row of history) {
    const old=(await readFile(`database/migrations/${row.version_name}`,'utf8')).replaceAll('\r\n','\n')
    if (createHash('sha256').update(old).digest('hex')!==row.checksum) throw new Error(`Existing migration checksum mismatch: ${row.version_name}`)
  }
  const columns=existingUserColumns[0].map(row=>'`'+String(row.COLUMN_NAME).replaceAll('`','``')+'`').join(',')
  const [users]=await db.query(`SELECT ${columns} FROM users ORDER BY id`)
  beforeUsers.update(JSON.stringify(users,(_,value)=>typeof value==='bigint'?value.toString():value))
  const beforeDigest=beforeUsers.digest('hex')
  for(const statement of sql.replace(/^\s*--.*$/gm,'').split(/;[ \t]*(?:\n|$)/).map(part=>part.trim()).filter(Boolean)) await db.query(statement)
  await db.execute('INSERT INTO schema_migrations(version_name,checksum) VALUES(?,?)',['009_username_authentication.sql',checksum])
  const [after]=await db.query(`SELECT ${columns},username FROM users ORDER BY id`)
  const afterDigest=createHash('sha256').update(JSON.stringify(after.map(row=>Object.fromEntries(Object.entries(row).filter(([key])=>key!=='username'))),(_,value)=>typeof value==='bigint'?value.toString():value)).digest('hex')
  const [[verified]] = await db.execute('SELECT COUNT(*) total FROM schema_migrations WHERE version_name=? AND checksum=?',['009_username_authentication.sql',checksum])
  if (beforeDigest!==afterDigest || Number(verified.total)!==1) throw new Error('Isolated migration changed existing user data or failed marker verification.')
  console.log(JSON.stringify({result:'passed',schema,port:3306,existingMigrationsVerified:history.length,migration:'009_username_authentication.sql',checksum,userRowsPreserved:users.length,usernameColumnAdded:true,credentialsEmitted:false}))
} finally { await db.end() }

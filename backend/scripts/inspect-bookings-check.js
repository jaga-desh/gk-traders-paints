import dns from 'node:dns'
import mysql from 'mysql2/promise'
import { readFile } from 'node:fs/promises'
import { canonicalCheckConstraints } from './ddl-normalization.js'
import { connectWithBoundedRetry } from './recovery-connection-diagnostic-core.js'

const host=process.env.GK_CHECK_HOST,user=process.env.GK_CHECK_USER,password=process.env.GK_CHECK_PASSWORD
if(host!=='gateway01.ap-southeast-1.prod.aws.tidbcloud.com'||!user?.startsWith('2suzMtMcdCXCuYG.')||!user.endsWith('.gk_test_20261220')||!password)throw new Error('Isolated bookings CHECK inspection target rejected.')
dns.setDefaultResultOrder('ipv4first')
let db
try{
 const connected=await connectWithBoundedRetry(options=>mysql.createConnection(options),{host,port:4000,user,password,database:'gk_test_tidb_20261220',connectTimeout:20000,multipleStatements:false,ssl:{rejectUnauthorized:true,verifyIdentity:true,minVersion:'TLSv1.2'}})
 db=connected.connection
 const [[identity]]=await db.query('SELECT DATABASE() schemaName,CURRENT_USER() account,VERSION() version')
 if(identity.schemaName!=='gk_test_tidb_20261220'||!String(identity.account).startsWith(user+'@')||!String(identity.version).includes('TiDB')||db.connection.stream.authorized!==true)throw new Error('Isolated test identity or TLS check failed.')
 const [[row]]=await db.query('SHOW CREATE TABLE bookings')
 const sql=(await readFile('database/tidb-migrations/010_booking_loyalty_banners.sql','utf8')).replaceAll('\r\n','\n')
 const statement=sql.split(';').find(part=>/CREATE TABLE IF NOT EXISTS bookings\s*\(/i.test(part))
 console.log(JSON.stringify({result:'read-only-check-expression-inspection',schema:identity.schemaName,expected:canonicalCheckConstraints(statement),actual:canonicalCheckConstraints(row['Create Table']),cloudWrites:0}))
}catch(error){console.error(JSON.stringify({result:'blocked',reason:error.code||error.message,cloudWrites:0}));process.exitCode=1}finally{await db?.end()}

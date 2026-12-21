import mysql from 'mysql2/promise'
import { env, tidb } from '../src/config/env.js'
import { dbOptions } from '../src/config/database.js'
if(!tidb||env.DB_TLS!=='true'||env.DB_PORT!==4000||env.DB_NAME!=='gk_test_tidb_20261220'||
   !env.DB_USER.endsWith('.gk_test_20261220'))throw new Error('Exact isolated test identity required.')
const db=await mysql.createConnection(dbOptions())
try{
  const [[identity]]=await db.query('SELECT DATABASE() db,CURRENT_USER() account')
  if(identity.db!==env.DB_NAME||!String(identity.account).startsWith(env.DB_USER+'@')||!db.connection.stream.authorized)throw new Error('Test schema identity guard failed.')
  const [users]=await db.query("SELECT u.id,u.username,u.created_by,r.code role FROM users u JOIN roles r ON r.id=u.role_id ORDER BY u.id")
  const [sessions]=await db.query('SELECT user_id,COUNT(*) total FROM admin_sessions GROUP BY user_id')
  const [audit]=await db.query("SELECT resource_id,COUNT(*) total FROM audit_logs WHERE resource_type='users' GROUP BY resource_id")
  console.log(JSON.stringify({result:'isolated fixture inventory',schema:identity.db,users,sessions,audit,cloudWrites:0}))
}catch(error){console.error(JSON.stringify({result:'blocked',reason:error.code||error.message,cloudWrites:0}));process.exitCode=1}
finally{await db.end()}

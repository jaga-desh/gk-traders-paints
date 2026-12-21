import mysql from 'mysql2/promise'
import { env, tidb } from '../src/config/env.js'
import { dbOptions } from '../src/config/database.js'
const expected=new Map([
  ['fixture_d1651d193f7b44b39b','admin'],['dup_d1651d193f7b44b3','staff'],
  ['staff_d1651d193f7b44b3','staff'],['race_d1651d193f7b44b3','staff'],
  ['admin_d1651d193f7b44b3','admin'],['ownera_d1651d193f7b44b','owner'],
  ['ownerb_d1651d193f7b44b','owner'],['readonly_d1651d193f7b','read_only']
])
if(!tidb||env.DB_TLS!=='true'||env.DB_PORT!==4000||env.DB_NAME!=='gk_test_tidb_20261220'||
   !env.DB_USER.endsWith('.gk_test_20261220'))throw new Error('Exact isolated test identity required.')
const db=await mysql.createConnection(dbOptions())
try{
  const [[identity]]=await db.query('SELECT DATABASE() db,CURRENT_USER() account')
  if(identity.db!==env.DB_NAME||!String(identity.account).startsWith(env.DB_USER+'@')||!db.connection.stream.authorized)throw new Error('Test schema identity guard failed.')
  await db.beginTransaction()
  const [rows]=await db.query('SELECT u.id,u.username,u.created_by,r.code role FROM users u JOIN roles r ON r.id=u.role_id FOR UPDATE')
  if(rows.length!==expected.size||rows.some(row=>expected.get(row.username)!==row.role))throw new Error('Fixture inventory changed; no cleanup performed.')
  const byName=new Map(rows.map(row=>[row.username,Number(row.id)]))
  if(Number(rows.find(row=>row.username==='staff_d1651d193f7b44b3').created_by)!==byName.get('fixture_d1651d193f7b44b39b')){
    throw new Error('Fixture relationship changed; no cleanup performed.')
  }
  for(const row of [...rows].sort((a,b)=>Number(b.id)-Number(a.id))){
    await db.execute('DELETE FROM admin_sessions WHERE user_id=?',[row.id])
    await db.execute("DELETE FROM audit_logs WHERE actor_id=? OR (resource_type='users' AND resource_id=?)",[row.id,String(row.id)])
    const [deleted]=await db.execute('DELETE FROM users WHERE id=?',[row.id])
    if(deleted.affectedRows!==1)throw new Error('Fixture cleanup row count changed.')
  }
  await db.commit()
  console.log(JSON.stringify({result:'isolated synthetic owner fixtures removed',schema:env.DB_NAME,usersRemoved:rows.length}))
}catch(error){await db.rollback().catch(()=>{});console.error(JSON.stringify({result:'blocked',reason:error.code||error.message}));process.exitCode=1}
finally{await db.end()}

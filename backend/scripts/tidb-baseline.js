import mysql from 'mysql2/promise'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { env, tidb, root } from '../src/config/env.js'
import { dbOptions } from '../src/config/database.js'
import { permissionsForRole } from '../src/services/admin-permissions.js'

const target = env.DB_NAME
const mode = process.argv[2]
const read = async name => (await readFile(root+'database/'+name,'utf8')).replaceAll('\r\n','\n')
const ddl = (await read('tidb-schema.sql')).replace(/^--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean)
const tables = ddl.map(x=>x.match(/^CREATE TABLE \x60?(\w+)/)?.[1])
const migrations = [
  ['phase12_schema_reconciliations','007_legacy_schema_reconciliation.sql'],
  ['phase13_admin_migrations','008_admin_management.sql'],
  ['schema_migrations','009_username_authentication.sql']
]
const roles = ['admin','owner','staff','super_admin','store_admin','product_manager','customer_support','content_manager','read_only']
function requireCondition(value, reason) {
  if (!value) throw Object.assign(new Error(reason),{safe:true})
}
function definition(sql) {
  return sql.split('\n').slice(1,-1).map(line=>line.trim().toLowerCase()
    .replaceAll('\x60','').replace(/\/\*.*?\*\//g,'').replace(/\s+collate utf8mb4_unicode_ci/g,'')
    .replace(/character set utf8mb4 /g,'').replace(/current_timestamp\(\)/g,'current_timestamp')
    .replace(/default '([01])'$/,'default $1').replace(/default '([01])',/,'default $1,')
    .replace(/references (\w+)\s*\(/,'references $1 (')
    .replace(/check \(\((.+)\)\)/,'check ($1)').replaceAll('_utf8mb4\'','\'')
    .replaceAll(' <> ',' != ').replace(/,\s*$/,'').trim().replace(/\s+/g,' ')).sort()
}
async function verify(db) {
  const [[summary]]=await db.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'")
  requireCondition(Number(summary.n)===44,'Expected exactly 44 application tables.')
  for (const [i,name] of tables.entries()) {
    const [[actual]]=await db.query('SHOW CREATE TABLE ??',[name])
    const expected=definition(ddl[i]), found=definition(actual['Create Table'])
    const mismatch=expected.find(x=>!found.includes(x))||found.find(x=>!expected.includes(x))
    requireCondition(!mismatch && expected.length===found.length,'Check table '+name+' definition near '+mismatch?.split(' ').slice(0,3).join(' '))
  }
  console.log('Verified 44 table definitions including columns, keys and checks.')
}
async function seed(db) {
  for (const code of roles) {
    await db.execute('INSERT INTO roles (role_key,code,display_name) VALUES (?,?,?)',[code,code,code.replaceAll('_',' ')])
    const permissions=permissionsForRole(code)
    const [[role]]=await db.execute('SELECT id FROM roles WHERE code=?',[code])
    await db.query('INSERT INTO admin_role_permissions (role_id,permission_code) VALUES ?', [permissions.map(p=>[role.id,p])])
  }
  const seedStatements=(await read('seed.sql')).split(';').map(x=>x.trim()).filter(x=>/^INSERT INTO (brands|categories) /.test(x))
  requireCondition(seedStatements.length===14,'Expected eight reference categories and six brands.')
  for(const statement of seedStatements) await db.query(statement)
  for(const [table,version] of migrations){
    const checksum=createHash('sha256').update(await read('migrations/'+version)).digest('hex')
    if(table==='schema_migrations') await db.execute('INSERT INTO schema_migrations (version_name,checksum) VALUES (?,?)',[version,checksum])
    else await db.query('INSERT INTO ?? (version_name,checksum,source_profile) VALUES (?,?,?)',[table,version,checksum,'tidb-fresh-baseline-009'])
  }
}
let db
try {
  const isolatedInitialize=mode==='--initialize-test' && target==='gk_test_tidb_20261220' && env.DB_USER.endsWith('.gk_mig_20261220')
  requireCondition(tidb && env.DB_TLS==='true' && env.DB_PORT===4000 &&
    ((env.DB_USER.endsWith('.gksetup') && (target==='gk_traders_paints'||/^gk_test_tidb_\d+$/.test(target)) &&
      ['--create','--seed-empty','--verify'].includes(mode)) || isolatedInitialize) &&
    tables.length===44 && tables.every(Boolean),
  'Use a dedicated TiDB setup account, approved target and explicit mode.')
  const options=dbOptions()
  delete options.database
  db=await mysql.createConnection(options)
  const [[server]]=await db.query('SELECT VERSION() version, CURRENT_USER() account, @@tidb_enable_check_constraint ck, @@tidb_enable_foreign_key fk, @@foreign_key_checks enabled, @@tidb_txn_mode txn')
  requireCondition(db.connection.stream.authorized && server.version.includes('TiDB') &&
    server.account.startsWith(env.DB_USER+'@') && +server.ck===1 && +server.fk===1 && +server.enabled===1 &&
    server.txn.toLowerCase()==='pessimistic','TLS, account, transaction mode or constraint check failed.')
  if(mode==='--create'||isolatedInitialize) {
    if(isolatedInitialize){
      await db.query('USE ??',[target])
      const [[existing]]=await db.query("SELECT COUNT(*) total FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()")
      requireCondition(Number(existing.total)===0,'The isolated test schema must start with zero tables.')
    }else await db.query('CREATE DATABASE ?? DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',[target])
    await db.query('USE ??',[target])
    for (const statement of ddl) await db.query(statement)
  } else await db.query('USE ??',[target])
  await verify(db)
  if(mode!=='--verify'){
    await db.beginTransaction()
    for(const name of tables){
      const [exists]=await db.query('SELECT 1 FROM ?? LIMIT 1',[name])
      requireCondition(!exists.length,'Refusing to populate a non-empty baseline.')
    }
    await seed(db)
    await db.commit()
  }
  for(const [table,version] of migrations){
    const [[record]]=await db.query('SELECT checksum FROM ?? WHERE version_name=?',[table,version])
    requireCondition(record?.checksum===createHash('sha256').update(await read('migrations/'+version)).digest('hex'),'Missing or conflicting baseline marker '+version)
  }
  console.log('Verified 007/008/009 compatibility markers in '+target+'. No historical migration replay.')
} catch(error) {
  if(db) await db.rollback().catch(()=>{})
  console.error('TiDB baseline stopped.',error.safe?error.message:error.code||error.errno||'Connection failed.')
  process.exitCode=1
} finally { await db?.end() }

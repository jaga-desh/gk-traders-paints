import { spawn, execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile, unlink, lstat } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { once } from 'node:events'
import { createConnection } from 'node:net'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { checkFolder, checkStagedData, clonePort, freshDir, source, verifyFiles } from './fresh-clone-files.js'

const binary = 'C:\\xampp\\mysql\\bin\\mysqld.exe'
const controller = path.resolve(import.meta.dirname,'fresh-clone-process.ps1')
export const evidence = path.resolve(import.meta.dirname,'../../docs/screenshots/database-rehearsal')
const validStage = stage=>/^(working|rehearsal|rollback|probe(-[a-f0-9]{10})?)$/.test(stage)
export function control(action,stage='working',id=0) {
  if (!validStage(stage)) throw new Error('Unknown stage.')
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',controller,action,stage,String(id)],{
    timeout:25000,windowsHide:true,stdio:'pipe',
  })
}

export function nativeVerifier(secret) {
  const sha1 = value=>createHash('sha1').update(value).digest()
  return '*'+sha1(sha1(Buffer.from(secret,'utf8'))).toString('hex').toUpperCase()
}

async function makeConfig(stage, init) {
  const dir=freshDir+'/'+stage
  for(const folder of [freshDir,dir,dir+'/data']) await checkFolder(folder)
  for(const sub of ['tmp','exports']) {
    await mkdir(dir+'/'+sub,{recursive:true})
    await checkFolder(dir+'/'+sub)
  }
  const config=[
    '[mysqld]','basedir=C:/xampp/mysql','datadir='+dir+'/data','port='+clonePort,
    'bind-address=127.0.0.1','pid-file='+dir+'/mariadb.pid','log-error='+dir+'/mariadb.err',
    'tmpdir='+dir+'/tmp','secure-file-priv='+dir+'/exports','innodb-log-file-size=5M',
    'innodb-data-file-path=ibdata1:10M:autoextend','innodb-buffer-pool-size=32M',
    'character-set-server=utf8mb4','collation-server=utf8mb4_general_ci',
    'skip-log-bin','skip-slave-start','event-scheduler=OFF','skip-symbolic-links',
    'general-log=0','slow-query-log=0',
  ]
  if (init) config.push('init-file='+dir+'/startup.sql')
  const configPath=path.join(dir,'isolated.ini')
  const expected=config.join('\r\n')+'\r\n'
  const existing=await lstat(configPath).catch(e=>{if(e.code!=='ENOENT')throw e})
  if (existing) {
    const standard=config.filter(line=>!line.startsWith('init-file=')).join('\r\n')+'\r\n'
    if(!existing.isFile()||await readFile(configPath,'utf8')!==standard) throw new Error('Unexpected fresh server configuration.')
    if(init) await writeFile(configPath,expected)
  } else await writeFile(configPath,expected,{flag:'wx'})
  return configPath
}

const inventoryQueries = {
  accounts:"SELECT Host,User,JSON_VALUE(Priv,'$.plugin'),JSON_VALUE(Priv,'$.access'),JSON_VALUE(Priv,'$.is_role'),JSON_VALUE(Priv,'$.default_role') FROM mysql.global_priv ORDER BY Host,User",
  database:'SELECT * FROM mysql.db ORDER BY Host,Db,User',
  tables:'SELECT * FROM mysql.tables_priv ORDER BY Host,Db,User,Table_name',
  columns:'SELECT * FROM mysql.columns_priv ORDER BY Host,Db,User,Table_name,Column_name',
  routines:'SELECT * FROM mysql.procs_priv ORDER BY Host,Db,User,Routine_name,Routine_type',
  roles:'SELECT * FROM mysql.roles_mapping ORDER BY Host,User,Role',
  proxies:'SELECT * FROM mysql.proxies_priv ORDER BY Host,User,Proxied_host,Proxied_user',
}
function inventorySql(dir,tag) {
  return Object.entries(inventoryQueries).map(([key,sql])=>sql+" INTO OUTFILE '"+dir+'/exports/'+tag+'-'+key+".tsv';")
}

async function inventoryDigest(dir,tag) {
  const hash=createHash('sha256')
  let rootVerified=false
  for(const key of Object.keys(inventoryQueries)) {
    const file=dir+'/exports/'+tag+'-'+key+'.tsv'
    const bytes=await readFile(file)
    if(key==='accounts') rootVerified=bytes.toString().split(/\r?\n/).some(row=>row.startsWith('localhost\troot\tmysql_native_password\t'))
    hash.update(key).update(bytes)
    await unlink(file)
  }
  if(!rootVerified) throw new Error('Expected root@localhost authentication plugin missing.')
  return hash.digest('hex')
}

async function serverReady() {
  return new Promise(resolve=>{
    const socket=createConnection({host:'127.0.0.1',port:clonePort})
    const finish=value=>{ socket.destroy();resolve(value) }
    socket.setTimeout(1000,()=>finish(false))
    socket.once('error',()=>finish(false))
    socket.once('data',packet=>finish(packet[4]===10))
  })
}

async function waitForExit(server,dir) {
  if(server.exitCode===null && !server.signalCode) {
    await once(server,'exit',{signal:AbortSignal.timeout(60000)})
  }
  if(server.exitCode!==0) throw new Error('MariaDB exit code was not zero.')
  try {await lstat(dir+'/mariadb.pid');throw new Error('PID file retained after shutdown.')} catch(e) {if(e.code!=='ENOENT')throw e}
  control('released')
}

// Only the working directory may receive the single account change. Probe SQL creates
// new restricted test identities and never changes an existing credential.
export async function withServer(stage, setup, callback) {
  control('preflight',stage)
  const dir=freshDir+'/'+stage
  if(stage==='working'&&setup) {
    if(setup.approved!==true||!setup.resetSecret)throw new Error('A confirmed fresh-copy reset is required.')
    const {rows}=await verifyFiles(source)
    await checkStagedData(dir,rows.filter(r=>r.name.startsWith('data/')))
    await writeFile(path.join(freshDir,'reset-requested.json'),JSON.stringify({stage,port:clonePort,started:new Date().toISOString()}),{flag:'wx'})
  }
  const tag=randomBytes(8).toString('hex')
  const sqlFile=dir+'/startup.sql'
  const init=Boolean(setup)
  const config=await makeConfig(stage,init)
  if(init) {
    const queries=inventorySql(dir,tag)
    if(stage==='working' && setup.resetSecret && setup.approved===true) {
      queries.push("SET PASSWORD FOR 'root'@'localhost' = '"+nativeVerifier(setup.resetSecret)+"';")
      queries.push(...inventorySql(dir,tag+'after'))
    } else if(setup.migration && stage==='probe-'+setup.migration.id) {
      queries.push(...migrationAccounts(setup.migration))
    } else if(setup.retire && stage==='probe-'+setup.retire.id) {
      queries.unshift(...retireAccounts(setup.retire))
    } else if(setup.removeProbe && /^probe-[0-9a-f]{10}$/.test(stage) && issued.has(setup.removeProbe)) {
      for(const name of [setup.removeProbe.reader,setup.removeProbe.user]) {
        if(!/^gk_(probe|copy)_[a-f0-9]{10}$/.test(name))throw new Error('Unexpected probe account.')
        queries.unshift("DROP USER '"+name+"'@'127.0.0.1';")
      }
    } else if(stage==='probe-'+setup.probe?.schema.slice(-10) && setup.probe) {
      queries.push(...probeSql(setup.probe))
    } else throw new Error('Unexpected startup operation refused.')
    await writeFile(sqlFile,queries.join('\n')+'\n',{flag:'wx'})
  }
  const server=spawn(binary,['--defaults-file='+config],{windowsHide:true,stdio:'ignore',env:{SystemRoot:process.env.SystemRoot,TEMP:dir+'/tmp',TMP:dir+'/tmp'}})
  let shutdownRequested=false
  let verified=false
  try {
    await once(server,'spawn')
    const deadline=Date.now()+45000
    while(Date.now()<deadline && server.exitCode===null && !(await serverReady())) await delay(350)
    if(server.exitCode!==null || Date.now()>=deadline)throw new Error('MariaDB failed to start normally.')
    control('verify',stage,server.pid)
    verified=true
    let inventory
    if(init) {
      await unlink(sqlFile)
      await unlink(config)
      await makeConfig(stage,false)
      inventory=await inventoryDigest(dir,tag)
      if(stage==='working' && inventory!==await inventoryDigest(dir,tag+'after')) throw new Error('Grants or users changed during credential update.')
    }
    const requestShutdown=async db=>{
      control('verify',stage,server.pid)
      try { await db.query({sql:'SHUTDOWN',timeout:10000}) }
      catch(e){if(!['PROTOCOL_CONNECTION_LOST','ECONNRESET'].includes(e.code))throw e}
      shutdownRequested=true
    }
    return await callback({inventory,requestShutdown,pid:server.pid})
  } finally {
    if(init) await unlink(sqlFile).catch(e=>{if(e.code!=='ENOENT')throw e})
    if(verified && !shutdownRequested && server.exitCode===null) control('shutdown',stage,server.pid)
    if(verified) await waitForExit(server,dir)
    else server.unref()
  }
}

export function createProbeIdentity() {
  const id=randomBytes(5).toString('hex')
  const secret=()=>randomBytes(36).toString('base64url')
  return Object.freeze({schema:'gk_test_submission_20261219_'+id,user:'gk_probe_'+id,reader:'gk_copy_'+id,password:secret(),readerPassword:secret()})
}

function probeSql(probe) {
  const {schema,user,password,reader,readerPassword}=probe
  if(!/^gk_test_submission_20261219_[a-f0-9]{10}$/.test(schema)||!/^gk_probe_[a-f0-9]{10}$/.test(user)||!/^gk_copy_[a-f0-9]{10}$/.test(reader)) throw new Error('Invalid probe identity.')
  const scoped = '\x60'+schema.replaceAll('_','\\_')+'\x60.*'
  const commands=['CREATE DATABASE \x60'+schema+'\x60 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;']
  for (const [name,key] of [[reader,readerPassword],[user,password]]) {
    commands.push("CREATE USER '"+name+"'@'127.0.0.1' IDENTIFIED BY PASSWORD '"+nativeVerifier(key)+"';")
  }
  commands.push("GRANT SELECT ON \x60gk\\_traders\\_paints\x60.* TO '"+reader+"'@'127.0.0.1';",
    // The pinned mysqldump contains LOCK TABLES/UNLOCK TABLES around INSERT blocks.
    // Keep those permissions confined to this randomly named disposable schema.
    "GRANT ALTER,CREATE,DROP,INDEX,INSERT,LOCK TABLES,SELECT,REFERENCES ON "+scoped+" TO '"+reader+"'@'127.0.0.1';",
    "GRANT SELECT,INSERT,UPDATE,DELETE,CREATE TEMPORARY TABLES ON "+scoped+" TO '"+user+"'@'127.0.0.1';")
  issued.add(probe)
  return commands
}

export async function authenticate(stage, password, user='root') {
  if(!validStage(stage)||!password)throw new Error('Private credential required.')
  const options={host:'127.0.0.1',port:clonePort,connectTimeout:5000,user,database:'gk_traders_paints'}
  const db=await mysql.createConnection({...options,password})
  try {
    const [[row]]=await db.query('SELECT @@port port,@@datadir dir,@@bind_address address,VERSION() version,CURRENT_USER() account,DATABASE() db')
    const expected=user==='root'?'root@localhost':user+'@127.0.0.1'
    if(+row.port!==clonePort||row.address!==options.host||row.account!==expected||row.db!==options.database||
      row.dir.replaceAll('\\','/').toLowerCase()!==(freshDir+'/'+stage+'/data/').toLowerCase()||!row.version.startsWith('10.4.32-MariaDB')) throw new Error('Authenticated instance mismatch.')
    for (const invalid of ['',randomBytes(32).toString('hex')]) {
      try {
        const unexpected=await mysql.createConnection({...options,password:invalid})
        await unexpected.end()
        throw new Error('Negative authentication check failed.')
      } catch(e){if(e.code!=='ER_ACCESS_DENIED_ERROR'||e.errno!==1045)throw e}
    }
    return db
  } catch(e){await db.end();throw e}
}

const issued = new WeakSet()
export function migrationIdentity(readOnly=false) {
  const id=randomBytes(5).toString('hex')
  return Object.freeze({id,readOnly,runner:'gk_mig_'+id,archive:'gk_archive_'+id,
    secret:randomBytes(36).toString('base64url'),archiveSecret:randomBytes(36).toString('base64url')})
}

function migrationAccounts(identity) {
  const {id,runner,archive,readOnly,secret,archiveSecret}=identity
  if(!/^[a-f0-9]{10}$/.test(id)||runner!=='gk_mig_'+id||archive!=='gk_archive_'+id)throw new Error('Invalid rehearsal identity.')
  const scope='\x60gk\\_traders\\_paints\x60.*'
  const principal=name=>"'"+name+"'@'127.0.0.1'"
  const create=(name,key)=>"CREATE USER "+principal(name)+" IDENTIFIED BY PASSWORD '"+nativeVerifier(key)+"';"
  const statements=[create(runner,secret),'GRANT '+(readOnly?'SELECT':'SELECT,INSERT,CREATE,ALTER,INDEX,REFERENCES')+' ON '+scope+' TO '+principal(runner)+';']
  if(!readOnly){
    statements.push(create(archive,archiveSecret),'GRANT SELECT,SHOW VIEW ON '+scope+' TO '+principal(archive)+';')
    // RENAME TABLE needs DROP on each source and CREATE/INSERT on each destination.
    for(const name of ['bookings','loyalty_transactions']) {
      statements.push('GRANT ALTER,DROP ON gk_traders_paints.'+name+' TO '+principal(archive)+';',
        'GRANT CREATE,INSERT ON gk_traders_paints.'+name+'_legacy_pre010 TO '+principal(archive)+';')
    }
  }
  issued.add(identity)
  return statements
}

function retireAccounts(identity) {
  if(!issued.delete(identity))throw new Error('Unknown account cleanup request.')
  return (identity.readOnly?[identity.runner]:[identity.runner,identity.archive]).map(name=>{
    if(!/^gk_(mig|archive)_[a-f0-9]{10}$/.test(name))throw new Error('Unknown temporary identity.')
    return "DROP USER '"+name+"'@'127.0.0.1';"
  })
}

import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const target = process.env.GK_BACKUP_TARGET
if (!target || !/^D:\\MariaDB_Backup_2026_12_19\\pre009-[0-9]{8}-[0-9]{6}$/.test(target)) throw new Error('Choose the verified protected pre-009 backup folder.')
if (!process.env.GK_LOCAL_ADMIN_SECRET) throw new Error('A protected local administrator credential is required.')

const connection = await import('mysql2/promise')
const check = await connection.default.createConnection({ host:'127.0.0.1',port:3306,database:'gk_traders_paints',user:'root',password:process.env.GK_LOCAL_ADMIN_SECRET,connectTimeout:3000 })
try {
  const [[identity]] = await check.query('SELECT CURRENT_USER() account,@@port port,@@bind_address bind,@@datadir dataDir')
  if (identity.account !== 'root@localhost' || Number(identity.port) !== 3306 || identity.bind !== '127.0.0.1' || String(identity.dataDir).replaceAll('\\','/') !== 'C:/xampp/mysql/data/') throw new Error('Original database identity check failed.')
} finally { await check.end() }

const work = await mkdtemp(join(tmpdir(), 'gk-db-backup-'))
const defaults = join(work, 'client.cnf')
const output = resolve(target, 'logical', 'all-databases.sql')
const password = process.env.GK_LOCAL_ADMIN_SECRET
const config = `[client]\nuser=root\npassword="${password.replaceAll('\\','\\\\').replaceAll('"','\\"')}"\nhost=127.0.0.1\nport=3306\nprotocol=tcp\n`
try {
  await writeFile(defaults, config, { mode: 0o600, flag: 'wx' })
  const result = await new Promise((resolveResult, reject) => {
    const child = spawn('C:\\xampp\\mysql\\bin\\mysqldump.exe', [`--defaults-extra-file=${defaults}`,'--all-databases','--routines','--events','--triggers','--hex-blob','--single-transaction','--skip-lock-tables','--quick'], { windowsHide:true, stdio:['ignore','pipe','pipe'] })
    const chunks=[]; let error=''
    child.stdout.on('data', chunk=>chunks.push(chunk))
    child.stderr.on('data', chunk=>{error+=chunk.toString('utf8')})
    child.once('error',reject)
    child.once('close',code=>code===0?resolveResult(Buffer.concat(chunks)):reject(new Error(`Protected logical export failed (${code}): ${error.split(/\r?\n/)[0]}`)))
  })
  if (result.length < 1000) throw new Error('Logical export is unexpectedly small.')
  const text=result.toString('utf8')
  if (!/MariaDB dump/i.test(text.slice(0,4000)) || !/^CREATE TABLE/m.test(text) || !/^INSERT INTO/m.test(text) || !/Dump completed on/m.test(text)) throw new Error('Logical export completeness markers are missing.')
  const { writeFile: save } = await import('node:fs/promises')
  await save(output,result,{flag:'wx'})
  const digest=createHash('sha256').update(result).digest('hex')
  const info=await stat(output)
  console.log(JSON.stringify({result:'passed',scope:'all databases including system privilege tables; protected path only',bytes:info.size,sha256:digest,createTableMarker:true,dataMarker:true,completionMarker:true,credentialsEmitted:false}))
} finally {
  await rm(work,{recursive:true,force:true})
}

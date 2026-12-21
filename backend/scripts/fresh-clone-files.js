import { createHash } from 'node:crypto'
import { copyFile, lstat, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const source = 'D:/MariaDB_Backup_2026_12_19/pre-migration010-rehearsal-20261220-123858'
export const recovered = 'D:/MariaDB_Backup_2026_12_20/pre-migration010-auth-recovered-20261220-143214'
export const freshDir = 'D:/MariaDB_Backup_2026_12_20/fresh-010-4d2728fc44e24ad0926169452b1931c7'
export const clonePort = 43324
const manifest = 'manifest-sha256.csv'
const pinned = new Map([
  [source, [904, '6283448d879a2e3fa0029cf3ff2c96a84bd9d2622dde642160f2b9d49f513154']],
  [recovered, [903, '32aa014ece8e4c24c2836bdaca370509669dd630632f2db158820271a7a5a074']],
])
const hash = data => createHash('sha256').update(data).digest('hex')
const sort = (a,b) => a.name.localeCompare(b.name)

export async function checkFolder(dir) {
  if ((await lstat(dir)).isSymbolicLink() || (await realpath(dir)).toLowerCase() !== path.resolve(dir).toLowerCase()) throw new Error('Redirected directory refused.')
}

async function inventory(root, relative = '') {
  const rows = []
  for (const item of await readdir(path.join(root,relative),{withFileTypes:true})) {
    const name = relative + item.name
    if (item.isSymbolicLink()) throw new Error('Link in clone tree.')
    if (item.isDirectory()) rows.push(...await inventory(root,name + '/'))
    else if (!item.isFile()) throw new Error('Unexpected file type in clone tree.')
    else if (name !== manifest) {
      const file = await readFile(path.join(root,name))
      rows.push({name, bytes:file.length, sha256:hash(file)})
    }
  }
  return rows.sort(sort)
}

export async function verifyFiles(root, digest) {
  await checkFolder(root)
  const csv = await readFile(path.join(root,manifest))
  const [expected, pin] = pinned.get(root) ?? [null, digest]
  if (!pin || hash(csv) !== pin) throw new Error('Manifest digest mismatch.')
  const lines = csv.toString().replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/)
  if (lines.shift() !== '"Path","Bytes","SHA256"') throw new Error('Unexpected manifest format.')
  const rows = lines.map(line=>{
    const m = /^"([^"]+)","(\d+)","([0-9a-f]{64})"$/i.exec(line)
    if (!m) throw new Error('Malformed manifest entry.')
    return {name:m[1].replaceAll('\\','/'),bytes:Number(m[2]),sha256:m[3].toLowerCase()}
  }).sort(sort)
  if (!rows.length || (expected && rows.length!==expected) || JSON.stringify(rows)!==JSON.stringify(await inventory(root))) throw new Error('Backup inventory, size or checksum mismatch.')
  return {rows, summary:{files:rows.length,bytes:rows.reduce((n,r)=>n+r.bytes,0),manifestSHA256:pin,inventoryAndHashesMatched:true}}
}

export async function copyData(origin, destination, digest) {
  await checkFolder(freshDir)
  if (!['working','snapshot','rehearsal','rollback','probe'].includes(destination) && !/^probe-[a-f0-9]{10}$/.test(destination)) throw new Error('Unexpected clone destination.')
  const {rows} = await verifyFiles(origin,digest)
  const target=path.join(freshDir,destination)
  await mkdir(target)
  await checkFolder(target)
  const data = rows.filter(r=>r.name.startsWith('data/'))
  if (!data.length || rows.length!==data.length+1 || !rows.some(r=>r.name==='isolated.ini')) throw new Error('Expected a single config and database files.')
  for (const row of data) {
    const targetPath=path.join(target,row.name)
    await mkdir(path.dirname(targetPath),{recursive:true})
    await copyFile(path.join(origin,row.name),targetPath,1)
  }
  for (const item of await readdir(path.join(origin,'data'),{withFileTypes:true})) {
    if (item.isDirectory()) await mkdir(path.join(target,'data',item.name),{recursive:true})
  }
  await checkStagedData(target,data)
  return data.length
}

export async function checkStagedData(target,data) {
  await checkFolder(target)
  await checkFolder(path.join(target,'data'))
  const actual=await inventory(target,'data/')
  if (JSON.stringify(data)!==JSON.stringify(actual)) throw new Error('Working data copy differs from the verified manifest.')
}

export async function snapshotData(stage='working') {
  if(stage!=='working'&&!/^probe-[0-9a-f]{10}$/.test(stage))throw new Error('Unexpected snapshot source.')
  const working=path.join(freshDir,stage)
  const target=path.join(freshDir,stage==='working'?'snapshot':'snapshot-'+stage)
  await checkFolder(working)
  const rows=await inventory(working,'data/')
  if (!rows.length || rows.some(r=>r.name==='data/ibtmp1')) throw new Error('Offline data copy unavailable or still open.')
  await mkdir(target)
  for (const row of [...rows,{name:'isolated.ini'}]) {
    await mkdir(path.dirname(path.join(target,row.name)),{recursive:true})
    await copyFile(path.join(working,row.name),path.join(target,row.name),1)
  }
  for (const item of await readdir(path.join(working,'data'),{withFileTypes:true})) {
    if (item.isDirectory()) await mkdir(path.join(target,'data',item.name),{recursive:true})
  }
  await checkStagedData(target,rows)
  const ini = await readFile(path.join(working,'isolated.ini'))
  rows.push({name:'isolated.ini',bytes:ini.length,sha256:hash(ini)})
  const csv=['"Path","Bytes","SHA256"',...rows.map(r=>'"'+r.name.replaceAll('/','\\')+'","'+r.bytes+'","'+r.sha256+'"')].join('\r\n')+'\r\n'
  await writeFile(path.join(target,manifest),csv,{flag:'wx'})
  return {path:target,...(await verifyFiles(target,hash(csv))).summary}
}

async function prepare() {
  const original=(await verifyFiles(source)).summary
  const preserved=(await verifyFiles(recovered)).summary
  const copiedDataFiles=await copyData(source,'working')
  const evidence={original,preserved,copiedDataFiles,freshDir,clonePort,preparedAt:new Date().toISOString()}
  await writeFile(path.join(freshDir,'prepared.json'),JSON.stringify(evidence,null,2),{flag:'wx'})
  console.log(JSON.stringify(evidence))
}

if (process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href && process.argv[2]==='prepare') await prepare()

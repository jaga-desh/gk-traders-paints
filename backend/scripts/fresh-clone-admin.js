import { timingSafeEqual } from 'node:crypto'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkStagedData, clonePort, copyData, freshDir, recovered, snapshotData, source, verifyFiles } from './fresh-clone-files.js'
import { authenticate, control, evidence, withServer } from './fresh-clone-server.js'
import { accountGrantFingerprint, verifyLiveBaseline } from './rehearse-migration-010.js'
import { tableChecksums } from './isolated-schema-copy.js'

const workspace=path.resolve(import.meta.dirname,'../..')
let stage='input'
export function parsePair(data) {
  const size=data.readUInt32LE(0)
  if(!size || size>256 || size%2 || data.length!==8+size*2 || data.readUInt32LE(4+size)!==size ||
    !timingSafeEqual(data.subarray(4,4+size),data.subarray(8+size))) throw new Error('Invalid or mismatched private input.')
  const value=data.toString('utf16le',4,4+size)
  if(!value.isWellFormed()||/[\0\r\n]/.test(value))throw new Error('Unsupported input.')
  return value
}
async function privateInput() {
  if(process.stdin.isTTY)throw new Error('Masked launcher required.')
  const chunks=[]
  let total=0
  try {
    for await(const chunk of process.stdin){
      chunks.push(chunk)
      total+=chunk.length
      if(total>520)throw new Error('Input too long.')
    }
    const data=Buffer.concat(chunks)
    try{return parsePair(data)}finally{data.fill(0)}
  } finally {for(const chunk of chunks)chunk.fill(0)}
}

async function verifyReady() {
  stage='process isolation'
  control('preflight')
  stage='read-only live baseline'
  await verifyLiveBaseline(workspace)
  stage='pristine working copy and manifests'
  const {rows}=await verifyFiles(source)
  await verifyFiles(recovered)
  if((await readdir(freshDir)).some(name=>['snapshot','reset-requested.json','rehearsal'].includes(name)))throw new Error('Existing run detected.')
  await checkStagedData(path.join(freshDir,'working'),rows.filter(row=>row.name.startsWith('data/')))
  const probe=JSON.parse(await readFile(path.join(evidence,'fresh-probe.json'),'utf8'))
  if(!probe.restartAndShutdownVerified||!probe.originalInventory||probe.sourceTables.length!==43)throw new Error('Missing baseline.')
  return probe
}
async function main(mode) {
  if(mode==='transfer-test'){
    const sample=await privateInput()
    if(!/^[0-9a-f]{32}\u03a9\u0027\u005c\u0024\u0020$/.test(sample))throw new Error('Transfer altered test input.')
    console.log('Private binary transfer passed including Unicode, punctuation and a trailing space.')
    return
  }
  if(mode==='check'){
    await verifyReady()
    console.log('Verified original, preserved snapshot, private working data and live baseline. Port 43324 is available.')
    return
  }
  if(mode!=='approved-local-reset')throw new Error('Explicit approval required.')
  const secret=await privateInput()
  if(secret.length<16||!/[A-Z]/.test(secret)||!/[a-z]/.test(secret)||!/\d/.test(secret)||!/[^\w\s]/.test(secret))throw new Error('Password strength check failed.')
  const probe=await verifyReady()
  const results=[]
  let permissions
  async function verifyStart(folder,reset) {
    stage=reset?'single working copy reset':folder+' normal startup'
    await withServer(folder,reset?{approved:true,resetSecret:secret}:null,async context=>{
      stage=folder+' inventory'
      if(reset && context.inventory!==probe.originalInventory)throw new Error('Original user or grant inventory changed.')
      stage=folder+' authentication'
      const db=await authenticate(folder,secret)
      try {
        stage=folder+' account and record comparison'
        const current=await accountGrantFingerprint(db)
        if(permissions && permissions.sha256!==current.sha256)throw new Error('Account comparison failed.')
        permissions=current
        const records=await tableChecksums(db,'gk_traders_paints')
        if(JSON.stringify(records)!==JSON.stringify(probe.sourceTables))throw new Error('Source checksums changed.')
        stage=folder+' graceful shutdown'
        await context.requestShutdown(db)
      } finally {await db.end().catch(()=>{})}
    })
    results.push({folder,authenticated:true,emptyRejected:true,wrongRejected:true,gracefulExit:true,recordChecksums:probe.sourceTables.length})
    console.log('Verified login, negative credentials, records and clean shutdown for stage '+results.length+' of 3.')
  }
  await verifyStart('working',true)
  await verifyStart('working',false)
  stage='private offline snapshot'
  const snapshot=await snapshotData()
  await copyData(snapshot.path,'rehearsal',snapshot.manifestSHA256)
  await verifyStart('rehearsal',false)
  stage='final checks'
  await verifyFiles(snapshot.path,snapshot.manifestSHA256)
  await verifyFiles(source)
  await verifyFiles(recovered)
  const live=await verifyLiveBaseline(workspace)
  await writeFile(path.join(evidence,'fresh-admin-result.json'),JSON.stringify({port:clonePort,results,permissionsMatched:true,snapshotFiles:snapshot.files,live},null,2),{flag:'wx'})
  console.log('Fresh clone authentication verified immediately, after restart and on an independent snapshot copy.')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  main(process.argv[2]).catch(e=>{
    console.error('Fresh operation stopped at '+stage+'.',stage==='input'?'Check confirmation and strength.':String(e.code||'Verification failed.'))
    process.exitCode=1
  })
}

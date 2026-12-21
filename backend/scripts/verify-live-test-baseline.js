import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { verifyLiveBaseline } from './rehearse-migration-010.js'

async function main() {
  const root = path.resolve(import.meta.dirname, '../..')
  const result = await verifyLiveBaseline(root)
  console.log(JSON.stringify({ liveDatabaseBaseline: result, recordsChanged: false }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1 })
}

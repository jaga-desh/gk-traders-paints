import { createNetlifyApp } from './app.mjs'
import { closeDatabase } from '../../backend/src/config/database.js'
import process from 'node:process'

const port = Number(process.env.PORT || 8888)
const server = createNetlifyApp().listen(port, '0.0.0.0')
let stopping = false

function stop() {
  if (stopping) return
  stopping = true
  server.close(async () => {
    await closeDatabase()
  })
}

process.once('SIGINT', stop)
process.once('SIGTERM', stop)

export const config = {
  path: '/*',
  includedFiles: ['../../frontend/dist/**']
}

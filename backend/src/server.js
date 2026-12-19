import { createApp } from './app.js'
import { env } from './config/env.js'
import { closeDatabase } from './config/database.js'

const host = env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'
const server = createApp().listen(env.PORT, host)
server.once('listening', () => {
  console.log('G.K Traders API listening on port ' + env.PORT)
})
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE'
    ? 'Port ' + env.PORT + ' is occupied. Stop the existing API before starting another.'
    : 'API failed to start (' + error.code + ').')
  process.exitCode = 1
})

let stopping = false
function stop() {
  if (stopping) return
  stopping = true
  const timer = setTimeout(() => server.closeAllConnections(), 8000)
  timer.unref()
  server.close(async () => {
    await closeDatabase()
    clearTimeout(timer)
    console.log('API stopped.')
  })
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)

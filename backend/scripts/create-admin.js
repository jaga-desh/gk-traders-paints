import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { createAdministrator } from '../src/services/administrators.js'
import { database, closeDatabase } from '../src/config/database.js'
import { store } from '../src/models/store.js'
import { newAdmin } from '../src/validators/credentials.js'

async function askForAdmin() {
  if (!process.stdin.isTTY) throw new Error('Use an interactive terminal for secure password entry.')
  const muted = new Writable({ write(chunk, encoding, done) { done() } })
  const input = createInterface({ input: process.stdin, output: muted, terminal: true, historySize: 0 })
  try {
    process.stdout.write('Administrator username: ')
    const username = await input.question('')
    process.stdout.write('\nOptional contact email (press Enter to skip): ')
    const email = await input.question('')
    process.stdout.write('\nNew password (hidden, minimum 14 characters, maximum 72 bytes): ')
    const password = await input.question('')
    process.stdout.write('\nConfirm password (hidden): ')
    const confirmation = await input.question('')
    process.stdout.write('\n')
    const result = newAdmin.safeParse({ username: username.trim(), email: email.trim() || null, password })
    if (!result.success || password !== confirmation) throw new Error('Check username, optional contact email, password length and confirmation.')
    return result.data
  } finally {
    input.close()
  }
}

try {
  const db = database()
  await store.ready()
  await createAdministrator(db, await askForAdmin())
  console.log('Administrator created.')
} catch (error) {
  console.error('Administrator setup stopped.', error.code || error.message)
  process.exitCode = 1
} finally {
  await closeDatabase()
}

import { randomBytes } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'

const template = await readFile(new URL('../../.env.example', import.meta.url), 'utf8')
try {
  await writeFile(new URL('../../.env', import.meta.url),
    template.replace(/^JWT_SECRET=$/m, 'JWT_SECRET=' + randomBytes(48).toString('base64url')),
    { flag: 'wx', mode: 0o600 })
  console.log('Created local .env with a new signing secret. Configure a restricted database account.')
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('Keeping existing .env unchanged.')
}

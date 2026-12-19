import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import dotenv from 'dotenv'

const acknowledgement = 'I_CONFIRM_ISOLATED_TEST_DATABASE'
const root = process.cwd()
const projectEnv = dotenv.parse(readFileSync(resolve(root, '.env'), 'utf8'))
const clientDatabase = projectEnv.DB_NAME || 'gk_traders_paints'
if ((process.env.DB_INTEGRATION_ACK || projectEnv.DB_INTEGRATION_ACK) !== acknowledgement) {
  throw new Error(`Set DB_INTEGRATION_ACK=${acknowledgement} only after confirming this is an isolated test schema.`)
}
const configuredName = process.env.DB_INTEGRATION_NAME || projectEnv.DB_INTEGRATION_NAME || ''
const configuredUser = process.env.DB_INTEGRATION_USER || projectEnv.DB_INTEGRATION_USER || ''
const configuredPassword = process.env.DB_INTEGRATION_PASSWORD || projectEnv.DB_INTEGRATION_PASSWORD || ''
if (!/^gk_test_[a-z0-9_]{1,48}$/.test(configuredName)) throw new Error('DB_INTEGRATION_NAME must begin with gk_test_.')
if (configuredName === clientDatabase) throw new Error('Integration schema must be distinct from the client database.')
if (!configuredUser || !configuredPassword || configuredUser.trim().toLowerCase() === 'root') {
  throw new Error('Use dedicated non-root integration credentials.')
}
process.env.DB_INTEGRATION_NAME = configuredName
process.env.DB_INTEGRATION_USER = configuredUser
process.env.DB_INTEGRATION_PASSWORD = configuredPassword
process.env.DB_INTEGRATION_CLIENT_NAME = clientDatabase
process.env.DB_HOST = process.env.DB_INTEGRATION_HOST || projectEnv.DB_INTEGRATION_HOST || '127.0.0.1'
process.env.DB_PORT = process.env.DB_INTEGRATION_PORT || projectEnv.DB_INTEGRATION_PORT || '3306'
process.env.DB_NAME = configuredName
process.env.DB_USER = configuredUser
process.env.DB_PASSWORD = configuredPassword

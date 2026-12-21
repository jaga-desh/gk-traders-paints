import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import request from 'supertest'
import { createApp } from '../../backend/src/app.js'
import { closeDatabase, database } from '../../backend/src/config/database.js'
import { createAdministrator, createFirstOwner } from '../../backend/src/services/administrators.js'
import { store } from '../../backend/src/models/store.js'

const suffix = randomUUID()
const username = `own_${suffix.replaceAll('-', '').slice(0, 16)}`
const password = `A${randomBytes(24).toString('hex')}a1!`
const pool = database()
const freshProbe = process.env.DB_INTEGRATION_PORT === '43324' && /^[a-f0-9]{10}$/.test(process.env.GK_VERIFIED_PROBE) &&
  process.env.DB_INTEGRATION_NAME === 'gk_test_submission_20261219_' + process.env.GK_VERIFIED_PROBE
const localOwnerIntegrationEnabled = /^gk_test_submission_20261219(?:_r2|_[0-9a-f]{10})?$/.test(process.env.DB_INTEGRATION_NAME) &&
  process.env.DB_INTEGRATION_HOST === '127.0.0.1' && (process.env.DB_INTEGRATION_PORT === '43322' || freshProbe)
const tidbOwnerIntegrationEnabled = process.env.GK_VERIFIED_TIDB_TEST === 'true' &&
  process.env.GK_VERIFIED_TIDB_SCHEMA === 'gk_test_tidb_20261220' &&
  process.env.DB_INTEGRATION_NAME === 'gk_test_tidb_20261220' &&
  process.env.DB_INTEGRATION_USER.endsWith('.gk_test_20261220') &&
  process.env.DB_INTEGRATION_PORT === '4000' && process.env.DB_INTEGRATION_TLS === 'true' &&
  /^[a-z0-9.-]+\.tidbcloud\.com$/i.test(process.env.DB_INTEGRATION_HOST)
const ownerIntegrationEnabled = localOwnerIntegrationEnabled || tidbOwnerIntegrationEnabled
let createdOwnerId
const createdOwnerIds=[]
let initialAdminRows
const fixtureUserIds = []

beforeAll(async () => {
  const [[identity]] = await pool.query('SELECT DATABASE() AS schema_name')
  if (!/^gk_test_[a-z0-9_]+$/.test(identity.schema_name) || identity.schema_name === process.env.DB_INTEGRATION_CLIENT_NAME) {
    throw new Error('First-owner integration test requires the guarded isolated schema.')
  }
  if (identity.schema_name !== process.env.DB_INTEGRATION_NAME || !ownerIntegrationEnabled || process.env.DB_PORT !== process.env.DB_INTEGRATION_PORT ||
      (localOwnerIntegrationEnabled && process.env.DB_HOST !== '127.0.0.1') || (tidbOwnerIntegrationEnabled && process.env.DB_HOST !== process.env.DB_INTEGRATION_HOST)) {
    throw new Error('Owner tests are restricted to the configured isolated integration schema.')
  }
  const [[role]] = await pool.query("SELECT COUNT(*) AS total FROM roles WHERE code='owner'")
  if (Number(role.total) !== 1) throw new Error('Isolated schema must contain the supported owner role.')
  const [[owners]] = await pool.query("SELECT COUNT(*) AS total FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin')")
  if (Number(owners.total)) throw new Error('Owner tests require the test-only schema to begin without an owner.')
  const [[adminRole]] = await pool.query("SELECT id FROM roles WHERE code='admin'")
  if (!adminRole) throw new Error('Isolated schema is missing the admin role fixture.')
  const [existingAdmins] = await pool.query("SELECT u.id,u.status FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' ORDER BY u.id")
  if (!existingAdmins.length) {
    const fixtureEmail = `fixture-admin-${suffix}@integration.invalid`
    const fixtureUsername = `fixture_${suffix.replaceAll('-', '').slice(0, 18)}`
    const fixtureHash = await bcrypt.hash(randomBytes(32).toString('base64url'), 12)
    const [inserted] = await pool.execute("INSERT INTO users (username,email,password_hash,role_id,status) VALUES (?,?,?,?,'active')",
      [fixtureUsername, fixtureEmail, fixtureHash, adminRole.id])
    fixtureUserIds.push(Number(inserted.insertId))
  }
  const [admins] = await pool.query("SELECT u.id,u.status FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' ORDER BY u.id")
  initialAdminRows = admins
})

afterAll(async () => {
  for (const id of createdOwnerIds) {
    await pool.execute('DELETE FROM admin_sessions WHERE user_id=?', [id])
    await pool.execute('DELETE FROM audit_logs WHERE actor_id=? OR (resource_type=? AND resource_id=?)', [id, 'users', String(id)])
    await pool.execute('DELETE FROM users WHERE id=?', [id])
  }
  for (const id of [...fixtureUserIds].reverse()) {
    await pool.execute('DELETE FROM admin_sessions WHERE user_id=?', [id])
    await pool.execute('DELETE FROM audit_logs WHERE actor_id=? OR (resource_type=? AND resource_id=?)', [id,'users',String(id)])
    await pool.execute('DELETE FROM users WHERE id=?', [id])
  }
  await closeDatabase()
})

async function ownerCount() {
  const [[row]] = await pool.query("SELECT COUNT(*) AS total FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin')")
  return Number(row.total)
}

describe.skipIf(!ownerIntegrationEnabled)('first-owner provisioning in isolated database test schema', () => {
  it('rejects duplicate username, duplicate email and weak password before any owner exists', async () => {
    const [[existingAdmin]] = await pool.query("SELECT email FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' ORDER BY u.id LIMIT 1")
    await expect(createFirstOwner(pool, { username, email: existingAdmin?.email, displayName: 'Duplicate', password }))
      .rejects.toMatchObject({ code: 'EMAIL_ALREADY_REGISTERED' })
    const duplicateUsername = `dup_${suffix.replaceAll('-', '').slice(0, 16)}`
    const [duplicate] = await pool.execute("INSERT INTO users (username,password_hash,role_id,status) SELECT ?,?,id,'active' FROM roles WHERE code='staff'",
      [duplicateUsername,await bcrypt.hash(password,12)])
    fixtureUserIds.push(Number(duplicate.insertId))
    await expect(createFirstOwner(pool, { username: duplicateUsername, displayName: 'Duplicate username', password }))
      .rejects.toMatchObject({ code: 'USERNAME_ALREADY_REGISTERED' })
    await expect(createFirstOwner(pool, { username: 'weak_owner', displayName: 'Weak', password: 'short' }))
      .rejects.toMatchObject({ code: 'INVALID_OWNER_INPUT' })
    expect(await ownerCount()).toBe(0)
  })

  it('keeps existing administrator records and supports an explicitly assigned username', async () => {
    const [[admin]] = await pool.query("SELECT u.id,u.email,u.username,u.password_hash FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' ORDER BY u.id LIMIT 1")
    expect(admin).toBeTruthy()
    const explicitUsername = `legacy_${suffix.replaceAll('-', '').slice(0, 16)}`
    await pool.execute('UPDATE users SET username=?,password_hash=? WHERE id=?', [explicitUsername,await bcrypt.hash(password,12),admin.id])
    try {
      const app = createApp()
      const login = await request(app).post('/api/auth/login')
        .send({ username: explicitUsername.toUpperCase(), password }).expect(200)
      expect(login.body.data.token).toBeTruthy()
      await request(app).post('/api/admin/logout').set('Authorization', `Bearer ${login.body.data.token}`).expect(200)
      const [users] = await pool.query('SELECT id,role_id,email,status FROM users WHERE id=?', [admin.id])
      expect(users).toHaveLength(1)
      expect(users[0].email).toBe(admin.email)
    } finally {
      await pool.execute('UPDATE users SET username=?,password_hash=? WHERE id=?', [admin.username,admin.password_hash,admin.id])
    }
  })

  it('persists staff creation through the authorized admin API and authenticates the new username', async () => {
    const [[admin]] = await pool.query("SELECT u.id,u.username,u.password_hash FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' ORDER BY u.id LIMIT 1")
    const adminUsername = `admin_${suffix.replaceAll('-', '').slice(0, 16)}`
    const adminPassword = `M${randomBytes(22).toString('hex')}k7!`
    await pool.execute('UPDATE users SET username=?,password_hash=? WHERE id=?',
      [adminUsername,await bcrypt.hash(adminPassword,12),admin.id])
    const staffUsername = `staff_${suffix.replaceAll('-', '').slice(0, 16)}`
    const staffPassword = `S${randomBytes(22).toString('hex')}m8!`
    try {
      const app = createApp()
      const adminLogin = await request(app).post('/api/auth/login').send({ username:adminUsername,password:adminPassword }).expect(200)
      const created = await request(app).post('/api/admin/users')
        .set('Authorization',`Bearer ${adminLogin.body.data.token}`)
        .send({ username:staffUsername,displayName:'Isolated Staff Fixture',role:'staff',status:'active',password:staffPassword }).expect(201)
      const staffId = Number(created.body.data.id)
      fixtureUserIds.push(staffId)
      const [[saved]] = await pool.execute(`SELECT u.username,u.display_name,u.status,r.code AS role,u.password_hash
        FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`,[staffId])
      expect(saved).toMatchObject({ username:staffUsername,display_name:'Isolated Staff Fixture',status:'active',role:'staff' })
      expect(saved.password_hash).not.toBe(staffPassword)
      expect(await bcrypt.compare(staffPassword,saved.password_hash)).toBe(true)
      const [[auditRow]] = await pool.execute("SELECT COUNT(*) AS total FROM audit_logs WHERE action_name='staff_account_created' AND resource_id=?",[staffId])
      expect(Number(auditRow.total)).toBe(1)
      const staffLogin = await request(app).post('/api/auth/login').send({ username:staffUsername,password:staffPassword }).expect(200)
      await request(app).get('/api/admin/users').set('Authorization',`Bearer ${staffLogin.body.data.token}`).expect(403)
      await request(app).post('/api/admin/logout').set('Authorization',`Bearer ${staffLogin.body.data.token}`).expect(200)
      await request(app).post('/api/admin/logout').set('Authorization',`Bearer ${adminLogin.body.data.token}`).expect(200)
    } finally {
      await pool.execute('UPDATE users SET username=?,password_hash=? WHERE id=?',[admin.username,admin.password_hash,admin.id])
    }
  })

  it('enforces the unique username index under concurrent account inserts', async () => {
    const duplicateUsername = `race_${suffix.replaceAll('-', '').slice(0, 16)}`
    const hashes = await Promise.all([bcrypt.hash(password,12),bcrypt.hash(password,12)])
    const results = await Promise.allSettled(hashes.map(hash => pool.execute(
      "INSERT INTO users (username,password_hash,role_id,status) SELECT ?,?,id,'active' FROM roles WHERE code='staff'",
      [duplicateUsername,hash])))
    const successes = results.filter(result => result.status==='fulfilled')
    const rejected = results.filter(result => result.status==='rejected')
    expect(successes).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect(rejected[0].reason.code).toBe('ER_DUP_ENTRY')
    fixtureUserIds.push(Number(successes[0].value[0].insertId))
    const [[count]] = await pool.execute('SELECT COUNT(*) AS total FROM users WHERE username=?',[duplicateUsername])
    expect(Number(count.total)).toBe(1)
  })

  it('keeps the admin setup service usable without a contact email', async () => {
    const adminUsername = `admin_${suffix.replaceAll('-', '').slice(0, 16)}`
    await createAdministrator(pool,{ username:adminUsername,password })
    const [[saved]] = await pool.execute(`SELECT u.id,u.username,u.email,u.password_hash,r.code AS role
      FROM users u JOIN roles r ON r.id=u.role_id WHERE u.username=?`,[adminUsername])
    expect(saved).toMatchObject({ username:adminUsername,email:null,role:'admin' })
    expect(saved.password_hash).not.toBe(password)
    expect(await bcrypt.compare(password,saved.password_hash)).toBe(true)
    fixtureUserIds.push(Number(saved.id))
    const [[event]] = await pool.execute("SELECT COUNT(*) AS total FROM audit_logs WHERE action_name='admin_created' AND resource_id=?",[saved.id])
    expect(Number(event.total)).toBe(1)
  })

  it('detects an existing super-admin without creating a duplicate', async () => {
    const [[role]] = await pool.query("SELECT id FROM roles WHERE code='super_admin'")
    const fixtureEmail = `existing-super-${suffix}@integration.invalid`
    const [inserted] = await pool.execute("INSERT INTO users (username,email,password_hash,role_id,status) VALUES (?, ?, ?, ?, 'active')", [`super_${suffix.replaceAll('-', '').slice(0, 16)}`,fixtureEmail, await bcrypt.hash(password, 12), role.id])
    try {
      await expect(createFirstOwner(pool, { username, displayName: 'Isolated Owner', password })).rejects.toMatchObject({ code: 'OWNER_ALREADY_EXISTS' })
      expect(await ownerCount()).toBe(1)
    } finally {
      await pool.execute('DELETE FROM users WHERE id=?', [inserted.insertId])
    }
    expect(await ownerCount()).toBe(0)
  })

  it('rolls back account creation if audit insertion fails', async () => {
    const candidate = `roll_${suffix.replaceAll('-', '').slice(0, 16)}`
    const db = {
      async getConnection() {
        const connection = await pool.getConnection()
        return {
          beginTransaction: (...args) => connection.beginTransaction(...args),
          commit: (...args) => connection.commit(...args),
          rollback: (...args) => connection.rollback(...args),
          release: () => connection.release(),
          async execute(sql, params) {
            if (String(sql).includes('INSERT INTO audit_logs')) throw Object.assign(new Error('isolated injected audit failure'), { code: 'INJECTED_AUDIT_FAILURE' })
            return connection.execute(sql, params)
          }
        }
      }
    }
    await expect(createFirstOwner(db, { username: candidate, displayName: 'Rollback Owner', password })).rejects.toMatchObject({ code: 'INJECTED_AUDIT_FAILURE' })
    const [[row]] = await pool.execute('SELECT COUNT(*) AS total FROM users WHERE username=?', [candidate])
    expect(Number(row.total)).toBe(0)
    expect(await ownerCount()).toBe(0)
  })

  it('serializes concurrent provisioning and creates only one active owner', async () => {
    const candidates = [`ownera_${suffix.replaceAll('-', '').slice(0, 15)}`, `ownerb_${suffix.replaceAll('-', '').slice(0, 15)}`]
    const results = await Promise.allSettled(candidates.map((candidate, index) => createFirstOwner(pool, {
      username: candidate, displayName: `Isolated Owner ${index + 1}`, password
    })))
    const successes = results.filter(result => result.status === 'fulfilled')
    createdOwnerIds.push(...successes.map(result=>Number(result.value.id)))
    expect(successes).toHaveLength(1)
    createdOwnerId = Number(successes[0].value.id)
    expect(results.filter(result => result.status === 'rejected')).toHaveLength(1)
    expect(results.find(result => result.status === 'rejected').reason.code).toBe('OWNER_ALREADY_EXISTS')
    expect(await ownerCount()).toBe(1)
  })

  it('uses bcrypt, assigns active owner role, audits, authenticates, and preserves admins', async () => {
    const [[row]] = await pool.execute(`SELECT u.username,u.email,u.display_name,u.status,r.code AS role,u.password_hash
      FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`, [createdOwnerId])
    expect(row).toMatchObject({ display_name: expect.stringMatching(/^Isolated Owner [12]$/), status: 'active', role: 'owner' })
    expect(row.password_hash).not.toBe(password)
    expect(await bcrypt.compare(password, row.password_hash)).toBe(true)
    const [[event]] = await pool.execute("SELECT COUNT(*) AS total FROM audit_logs WHERE action_name='first_owner_provisioned' AND resource_id=?", [createdOwnerId])
    expect(Number(event.total)).toBe(1)
    const app = createApp()
    const [[rawAuthRecord]] = await pool.execute(`SELECT u.id,u.username,u.password_hash,r.code AS role FROM users u
      JOIN roles r ON r.id=u.role_id WHERE u.status='active' AND (u.username=? OR (u.username IS NULL AND LOWER(u.email)=?)) LIMIT 1`,
    [row.username,row.username])
    expect(rawAuthRecord).toMatchObject({ username: row.username, role: 'owner' })
    const authRecord = await store.findByLoginIdentifier(row.username)
    expect(authRecord).toMatchObject({ username: row.username, role: 'owner' })
    expect(await bcrypt.compare(password, authRecord.password_hash)).toBe(true)
    const login = await request(app).post('/api/auth/login').send({ username: row.username, password }).expect(200)
    expect(login.body.data.token).toBeTruthy()
    await request(app).get('/api/admin').set('Authorization', `Bearer ${login.body.data.token}`).expect(200)
    await request(app).post('/api/admin/logout').set('Authorization', `Bearer ${login.body.data.token}`).expect(200)
    await request(app).get('/api/admin').set('Authorization', `Bearer ${login.body.data.token}`).expect(401)
    await request(app).post('/api/auth/login').send({ username: row.username.toUpperCase(), password }).expect(200)
    await request(app).post('/api/auth/login').send({ username: `missing_${suffix.replaceAll('-', '').slice(0, 10)}`, password }).expect(401)
    await request(app).post('/api/auth/login').send({ username: row.username, password: password + 'x' }).expect(401)
    expect(await ownerCount()).toBe(1)
    const [admins] = await pool.query("SELECT u.id,u.status FROM users u JOIN roles r ON r.id=u.role_id WHERE r.code='admin' ORDER BY u.id")
    expect(admins.filter(row => initialAdminRows.some(initial => initial.id===row.id))).toEqual(initialAdminRows)
  })

  it('rejects repeated first-owner provisioning', async () => {
    await expect(createFirstOwner(pool, { username: `repeat_${suffix.replaceAll('-', '').slice(0, 16)}`, displayName: 'Repeated', password }))
      .rejects.toMatchObject({ code: 'OWNER_ALREADY_EXISTS' })
    expect(await ownerCount()).toBe(1)
  })

  it('keeps owner-only staff operations denied to a read-only role', async () => {
    const readOnlyPassword = `A${randomBytes(24).toString('hex')}a1!`
    const hash = await bcrypt.hash(readOnlyPassword, 12)
    const [[role]] = await pool.query("SELECT id FROM roles WHERE code='read_only'")
    const fixtureEmail = `read-only-${suffix}@integration.invalid`
    const [inserted] = await pool.execute("INSERT INTO users (username,email,password_hash,role_id,status) VALUES (?, ?, ?, ?, 'active')", [`readonly_${suffix.replaceAll('-', '').slice(0, 12)}`,fixtureEmail, hash, role.id])
    fixtureUserIds.push(Number(inserted.insertId))
    const app = createApp()
    const login = await request(app).post('/api/auth/login').send({ username: `readonly_${suffix.replaceAll('-', '').slice(0, 12)}`, password: readOnlyPassword }).expect(200)
    await request(app).get('/api/admin/users').set('Authorization', `Bearer ${login.body.data.token}`).expect(403)
    await request(app).post('/api/admin/users').set('Authorization', `Bearer ${login.body.data.token}`).send({}).expect(403)
  })

})

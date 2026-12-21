import bcrypt from 'bcrypt'
import { withTransaction } from '../config/database.js'
import { newAdmin } from '../validators/credentials.js'
import { audit } from '../models/admin-store.js'
import { ApiError } from '../utils/http.js'
import { username as usernameSchema } from '../validators/credentials.js'

export async function createAdministrator(db, input) {
  const { username, password, email } = newAdmin.parse(input)
  const contactEmail = email || null
  const hash = await bcrypt.hash(password, 12)
  await withTransaction(db, async connection => {
    const [columns] = await connection.execute("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='username'")
    if (!columns.length) throw new ApiError(503,'USERNAME_MIGRATION_REQUIRED','Creating username-based accounts requires Migration 009.')
    const [result] = await connection.execute(
      'INSERT INTO users (username,email,password_hash,role_id) SELECT ?,?,?,id FROM roles WHERE code = ?',
      [username, contactEmail, hash, 'admin'])
    if (result.affectedRows !== 1) throw new Error('Missing admin role. Check setup.')
    await audit(connection,null,'admin_created','users',result.insertId)
  })
}

export async function createFirstOwner(db, input) {
  const normalizedUsername = usernameSchema.safeParse(input?.username)
  const username = normalizedUsername.success ? normalizedUsername.data : ''
  const email = input?.email ? String(input.email).trim().toLowerCase() : null
  const displayName = String(input?.displayName || '').trim()
  const credentials = newAdmin.safeParse({ username, password: input?.password })
  const password = credentials.success ? credentials.data.password : ''
  const strongPassword = password.length >= 14 && Buffer.byteLength(password) <= 72 &&
    /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password)
  if (!credentials.success || !strongPassword || !displayName || displayName.length > 120) {
    throw new ApiError(400, 'INVALID_OWNER_INPUT', 'Enter a valid username, display name, and strong password.')
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400,'INVALID_OWNER_INPUT','Enter a valid optional email address.')
  const hash = await bcrypt.hash(password, 12)
  const connection = await db.getConnection()
  let lockAcquired = false
  try {
    const [locks] = await connection.execute("SELECT GET_LOCK('gk:first-owner-provisioning',10) AS acquired")
    if (Number(locks[0]?.acquired) !== 1) throw new ApiError(409, 'OWNER_PROVISIONING_BUSY', 'Another first-owner provisioning attempt is in progress.')
    lockAcquired = true
    await connection.beginTransaction()
    // A real owner-role row lock also serializes this check on TiDB, where
    // advisory GET_LOCK calls do not reliably exclude concurrent sessions.
    const [[ownerRole]] = await connection.execute("SELECT id FROM roles WHERE code='owner' FOR UPDATE")
    if (!ownerRole) throw new ApiError(500, 'OWNER_ROLE_UNAVAILABLE', 'The supported owner role is unavailable.')
    const [existing] = await connection.execute(`SELECT u.id,r.code AS role FROM users u
      JOIN roles r ON r.id=u.role_id WHERE r.code IN ('owner','super_admin') FOR UPDATE`)
    if (existing.length) throw new ApiError(409, 'OWNER_ALREADY_EXISTS', 'An owner or super administrator account already exists.')
    const [columns] = await connection.execute("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='username'")
    if (!columns.length) throw new ApiError(503,'USERNAME_MIGRATION_REQUIRED','Owner provisioning requires the separately approved username migration.')
    const [duplicates] = await connection.execute('SELECT id FROM users WHERE username=? FOR UPDATE', [username])
    if (duplicates.length) throw new ApiError(409, 'USERNAME_ALREADY_REGISTERED', 'That username is already registered.')
    if (email) {
      const [emailDuplicates] = await connection.execute('SELECT id FROM users WHERE email=? FOR UPDATE', [email])
      if (emailDuplicates.length) throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'That contact email is already registered.')
    }
    const [result] = await connection.execute(`INSERT INTO users (username,email,password_hash,role_id,status,display_name)
      SELECT ?,?,?,id,'active',? FROM roles WHERE code='owner'`, [username, email, hash, displayName])
    if (result.affectedRows !== 1) throw new ApiError(500, 'OWNER_ROLE_UNAVAILABLE', 'The supported owner role is unavailable.')
    await audit(connection, null, 'first_owner_provisioned', 'users', result.insertId,
      { username, displayName, role: 'owner' })
    await connection.commit()
    return { id: String(result.insertId), username, email, displayName, role: 'owner', status: 'active' }
  } catch (error) {
    try { await connection.rollback() } catch { /* Preserve the original provisioning failure. */ }
    throw error
  } finally {
    if (lockAcquired) {
      try { await connection.execute("SELECT RELEASE_LOCK('gk:first-owner-provisioning')") } catch { /* Connection close releases the lock. */ }
    }
    connection.release()
  }
}

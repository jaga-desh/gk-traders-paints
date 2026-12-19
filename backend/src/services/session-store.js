import { database, withTransaction } from '../config/database.js'
import { audit } from '../models/admin-store.js'

export const databaseSessions = Object.freeze({
  async create(tokenId, userId, expiresAt) {
    await withTransaction(database(),async connection=>{
      const [[user]]=await connection.execute('SELECT status FROM users WHERE id=? FOR UPDATE',[userId])
      if(user?.status!=='active')throw new Error('Account unavailable.')
      await connection.execute('INSERT INTO admin_sessions (token_id,user_id,expires_at) VALUES (?,?,?)',[tokenId,userId,expiresAt])
      await connection.execute('UPDATE users SET last_login_at=UTC_TIMESTAMP(3) WHERE id=?',[userId])
      await audit(connection,userId,'session_created','users',userId)
    })
  },
  async isActive(tokenId, userId) {
    const [rows] = await database().execute(`SELECT 1 AS active FROM admin_sessions
      WHERE token_id=? AND user_id=? AND revoked_at IS NULL AND expires_at>UTC_TIMESTAMP(3) LIMIT 1`, [tokenId, userId])
    return rows.length === 1
  },
  async revoke(tokenId, userId) {
    return withTransaction(database(),async connection=>{
      const [result] = await connection.execute(`UPDATE admin_sessions SET revoked_at=UTC_TIMESTAMP(3)
        WHERE token_id=? AND user_id=? AND revoked_at IS NULL`, [tokenId, userId])
      if(result.affectedRows)await audit(connection,userId,'session_revoked','users',userId)
      return result.affectedRows > 0
    })
  },
  async revokeAll(userId) {
    const [result] = await database().execute(`UPDATE admin_sessions SET revoked_at=UTC_TIMESTAMP(3)
      WHERE user_id=? AND revoked_at IS NULL`, [userId])
    return result.affectedRows
  },
  async list(userId) {
    const [rows] = await database().execute(`SELECT token_id,created_at,expires_at,revoked_at FROM admin_sessions
      WHERE user_id=? ORDER BY created_at DESC LIMIT 50`, [userId])
    return rows
  }
})

export function createMemorySessions() {
  const sessions = new Map()
  return {
    async create(tokenId, userId, expiresAt) { sessions.set(tokenId, { userId: String(userId), expiresAt, revoked: false }) },
    async isActive(tokenId, userId) {
      const session = sessions.get(tokenId)
      return Boolean(session && session.userId === String(userId) && !session.revoked && session.expiresAt > new Date())
    },
    async revoke(tokenId, userId) {
      const session = sessions.get(tokenId)
      if (!session || session.userId !== String(userId) || session.revoked) return false
      session.revoked = true
      return true
    },
    async revokeAll(userId) {
      let count = 0
      for (const session of sessions.values()) if (session.userId === String(userId) && !session.revoked) {
        session.revoked = true
        count += 1
      }
      return count
    },
    async list(userId) {
      return [...sessions.entries()].filter(([, session]) => session.userId === String(userId))
        .map(([token_id, session]) => ({ token_id, expires_at: session.expiresAt, revoked_at: session.revoked ? new Date() : null }))
    }
  }
}

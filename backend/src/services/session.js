import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'
import { randomBytes, randomUUID } from 'node:crypto'
import { env, hasSecret } from '../config/env.js'
import { ApiError } from '../utils/http.js'
import { isAdminRole } from './admin-permissions.js'

const tokenOptions = { issuer: 'gk-api', audience: 'gk-admin' }
const dummyHash = bcrypt.hash(randomBytes(32).toString('hex'), 12)

function requireSecret() {
  if (!hasSecret) throw new ApiError(503, 'AUTH_UNAVAILABLE', 'Authentication is unavailable.')
}

export async function signIn(store, { username, password }, sessions) {
  requireSecret()
  const user = await store.findByLoginIdentifier(username)
  const valid = await bcrypt.compare(password, user?.password_hash ?? await dummyHash)
  if (!valid || !isAdminRole(user?.role)) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Username or password is incorrect.')
  }
  const tokenId = randomUUID()
  const expiresAt = new Date(Date.now() + 15 * 60_000)
  try {
    await sessions.create(tokenId, user.id, expiresAt)
  } catch {
    throw new ApiError(503, 'SESSION_UNAVAILABLE', 'Sign-in is temporarily unavailable.')
  }
  return jwt.sign({ jti: tokenId }, env.JWT_SECRET, {
    ...tokenOptions, subject: String(user.id), algorithm: 'HS256', expiresIn: '15m'
  })
}

export function verifySession(header) {
  const token = /^Bearer ([\w.-]+)$/i.exec(header || '')?.[1]
  if (!token) throw unauthorized()
  requireSecret()
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { ...tokenOptions, algorithms: ['HS256'] })
    if (!/^\d+$/.test(payload.sub) || !/^[a-f0-9-]{36}$/i.test(payload.jti || '')) throw unauthorized()
    return { userId: payload.sub, tokenId: payload.jti }
  } catch {
    throw unauthorized()
  }
}

export function unauthorized() {
  return new ApiError(401, 'UNAUTHORIZED', 'A valid session is required.')
}

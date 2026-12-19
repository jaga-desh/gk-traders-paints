import { verifySession, unauthorized } from '../services/session.js'
import { ApiError } from '../utils/http.js'
import { can, isAdminRole, permissionsForRole } from '../services/admin-permissions.js'

async function authenticatedUser(req) {
  const { userId, tokenId } = verifySession(req.get('authorization'))
  let active
  try { active = await req.app.locals.sessions.isActive(tokenId, userId) } catch { throw unauthorized() }
  if (!active) throw unauthorized()
  const user = await req.app.locals.store.findById(userId)
  if (!user || !isAdminRole(user.role)) throw unauthorized()
  req.user = { ...user, sessionId: tokenId }
  return user
}

export function requireAuthenticated() {
  return async (req, res, next) => {
    await authenticatedUser(req)
    next()
  }
}

export function requirePermission(permission) {
  return async (req, res, next) => {
    const user = await authenticatedUser(req)
    if (!can(user.role, permission)) return next(new ApiError(403, 'FORBIDDEN', 'Access denied.'))
    next()
  }
}

export function requireRole(role) {
  return async (req, res, next) => {
    const user = await authenticatedUser(req)
    if (user.role !== role) return next(new ApiError(403, 'FORBIDDEN', 'Access denied.'))
    next()
  }
}

export function sessionAccess(user) {
  return { user, permissions: permissionsForRole(user.role) }
}

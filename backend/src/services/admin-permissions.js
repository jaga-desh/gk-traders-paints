const all = Object.freeze([
  'dashboard:read', 'catalog:read', 'products:write', 'categories:write', 'brands:write',
  'colours:write', 'palettes:write', 'offers:write', 'blog:write', 'enquiries:read', 'enquiries:write',
  'customers:read', 'customers:write', 'inventory:read', 'inventory:write', 'media:write', 'settings:write',
  'users:write', 'audit:read', 'bookings:read', 'bookings:write', 'loyalty:read', 'loyalty:write',
  'banners:write', 'enquiries:export'
])

const rolePermissions = Object.freeze({
  admin: all,
  owner: all,
  super_admin: all,
  store_admin: all.filter(permission => permission !== 'users:write'),
  product_manager: ['dashboard:read', 'catalog:read', 'products:write', 'categories:write', 'brands:write', 'inventory:read', 'inventory:write'],
  staff: ['dashboard:read', 'enquiries:read', 'enquiries:write', 'customers:read', 'bookings:read', 'bookings:write'],
  customer_support: ['dashboard:read', 'enquiries:read', 'enquiries:write', 'customers:read', 'bookings:read', 'bookings:write'],
  content_manager: ['dashboard:read', 'catalog:read', 'colours:write', 'palettes:write', 'offers:write', 'blog:write', 'media:write', 'banners:write'],
  read_only: ['dashboard:read', 'catalog:read', 'inventory:read']
})

export function permissionsForRole(role) {
  return rolePermissions[role] || []
}

export function can(role, permission) {
  return permissionsForRole(role).includes(permission)
}

export function isAdminRole(role) {
  return permissionsForRole(role).length > 0
}

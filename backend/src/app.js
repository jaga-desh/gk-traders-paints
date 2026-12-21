import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.js'
import { store } from './models/store.js'
import { adminStore, requireAdminSchema, requireFeatureSchema } from './models/admin-store.js'
import { createManagedResource, updateManagedResource, updateEnquiry, deleteEnquiries, adjustInventory, listInventoryHistory, updateSettings, createStaff, updateStaff, changeOwnPassword, getManagedResource, createVariant, updateVariant } from './models/admin-management.js'
import { databaseSessions, createMemorySessions } from './services/session-store.js'
import { apiRoutes, limit } from './routes/api.js'
import { handleError, notFound } from './middleware/errors.js'
import { ApiError, success } from './utils/http.js'
import { updateBooking, deleteBookings } from './services/bookings.js'

const guardedMutation=operation=>async (...args)=>{
  await requireAdminSchema()
  return operation(...args)
}
const guardedFeatureMutation=operation=>async (...args)=>{
  await requireAdminSchema()
  if(['banners','rewards','loyalty'].includes(args[0]))await requireFeatureSchema()
  return operation(...args)
}
const defaultManagement = {
  ...Object.fromEntries(Object.entries({createManagedResource,updateManagedResource}).map(([name,operation])=>[name,guardedFeatureMutation(operation)])),
  ...Object.fromEntries(Object.entries({updateEnquiry,deleteEnquiries,adjustInventory,updateSettings,createStaff,updateStaff,changeOwnPassword,createVariant,updateVariant}).map(([name,operation])=>[name,guardedMutation(operation)])),
  updateBooking,
  deleteBookings,
  listInventoryHistory,getManagedResource
}

export function createApp(data = store, adminData = adminStore, sessionManager = data === store ? databaseSessions : createMemorySessions(), management = defaultManagement, { allowUnmatched = false } = {}) {
  const app = express()
  app.locals.store = data
  app.locals.adminStore = adminData
  app.locals.sessions = sessionManager
  app.locals.adminManagement = management
  app.disable('x-powered-by')
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1)
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-origin' } }))
  app.use(['/api/media', '/api/documents'], (req, res, next) => {
    res.set('Cross-Origin-Resource-Policy', 'cross-origin')
    next()
  })
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use(cors({
    origin(origin, done) {
      if (!origin || origin === new URL(env.FRONTEND_URL).origin) return done(null, true)
      done(new ApiError(403, 'ORIGIN_DENIED', 'Origin not allowed.'))
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization']
  }))
  // Liveness is cheap and independent of the database and storefront request budget.
  // Keep it bounded separately; readiness and all other API routes retain the shared limit.
  app.get('/api/health', limit(120, 1, 'api-liveness'), (req, res) => success(res, { status: 'alive' }))
  app.use('/api', limit(120, 1, 'api-general'), express.json({ limit: '32kb' }), apiRoutes())
  if (!allowUnmatched) app.use(notFound)
  if (!allowUnmatched) app.use(handleError)
  return app
}

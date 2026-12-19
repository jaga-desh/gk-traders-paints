import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { blog, blogs, homeFeed, list, login, ready, settings } from '../controllers/public.js'
import { brand, category, product, products, relatedProducts } from '../controllers/catalogue.js'
import { colour, colours, colourProducts, palette, palettes } from '../controllers/colours.js'
import { offer, offers, offerProducts } from '../controllers/offers.js'
import { createEnquiry } from '../controllers/enquiries.js'
import { associateImage, previewImage, receiveDocument, receiveImage, removeImageAssociation, saveImage, saveProductDocument, serveProductDocument, serveProductImage, updateProductDocument } from '../controllers/images.js'
import { requireAuthenticated, requirePermission } from '../middleware/auth.js'
import { adminChangePassword, adminCreate, adminCreateVariant, adminDashboard, adminDetail, adminInventoryAdjust, adminInventoryHistory, adminList, adminLogout, adminProfile, adminUpdate, adminUpdateVariant } from '../controllers/admin.js'
import { ApiError, pending } from '../utils/http.js'

export const limit = (count, minutes, identifier) => rateLimit({
  windowMs: minutes * 60_000, limit: count, standardHeaders: 'draft-8', legacyHeaders: false,
  ...(identifier ? { identifier } : {}),
  handler: (req, res, next) => next(new ApiError(429, 'RATE_LIMIT', 'Too many requests. Please try again later.'))
})

export function apiRoutes() {
  const api = Router()
  api.get('/health/ready', ready)
  api.post('/auth/login', limit(6, 15), login)
  api.get('/categories', list('categories'))
  api.get('/categories/:slug', category)
  api.get('/brands', list('brands'))
  api.get('/brands/:slug', brand)
  api.get('/products', products)
  api.get('/products/:slug/related', relatedProducts)
  api.get('/products/:slug', product)
  api.get('/settings', settings)
  api.get('/blog', blogs)
  api.get('/blog/:slug', blog)
  api.get('/colours', colours)
  api.get('/colours/:slug/products', colourProducts)
  api.get('/colours/:slug', colour)
  api.get('/palettes', palettes)
  api.get('/palettes/:slug', palette)
  api.get('/media/:filename', serveProductImage)
  api.get('/documents/:filename',serveProductDocument)
  api.get('/offers', offers)
  api.get('/offers/:slug/products', offerProducts)
  api.get('/offers/:slug', offer)
  api.post('/enquiries', limit(5, 15, 'public-enquiries'), createEnquiry)
  for (const resource of ['products', 'offers', 'blog']) api.get('/homepage/' + resource, homeFeed(resource))

  // Explicit contracts for later phases. No speculative reads or writes.
  for (const path of ['/loyalty']) api.get(path, pending)
  for (const path of ['/bookings', '/ai/recommendations']) api.post(path, pending)

  const admin = Router()
  admin.get('/', requireAuthenticated(), adminProfile)
  admin.post('/logout', requireAuthenticated(), adminLogout)
  admin.post('/profile/password', requireAuthenticated(), adminChangePassword)
  admin.post('/products/:productId/variants', (req,res,next)=>requirePermission('products:write')(req,res,next), adminCreateVariant)
  admin.post('/products/:productId/variants/:variantId/update', (req,res,next)=>requirePermission('products:write')(req,res,next), adminUpdateVariant)
  admin.get('/dashboard', requirePermission('dashboard:read'), adminDashboard)
  admin.get('/media/:id/preview',requirePermission('media:write'),previewImage)
  admin.post('/documents',requirePermission('products:write'),limit(5,5),receiveDocument,saveProductDocument)
  admin.post('/documents/:id/update',requirePermission('products:write'),updateProductDocument)
  admin.post('/media/:id/associate',requirePermission('media:write'),associateImage)
  admin.post('/media/:id/disassociate',requirePermission('media:write'),removeImageAssociation)
  const readPermissions = {
    products:'catalog:read',categories:'catalog:read',brands:'catalog:read',colours:'catalog:read',
    palettes:'catalog:read',offers:'catalog:read',enquiries:'enquiries:read',customers:'customers:read',
    inventory:'inventory:read',media:'media:write',users:'users:write',settings:'settings:write',audit:'audit:read',blog:'catalog:read'
  }
  const writePermissions = {
    products:'products:write',categories:'categories:write',brands:'brands:write',colours:'colours:write',
    palettes:'palettes:write',offers:'offers:write',enquiries:'enquiries:write',customers:'customers:write',
    users:'users:write',settings:'settings:write',blog:'blog:write'
  }
  const writeGuard = req => {
    const permission=writePermissions[req.params.resource]
    if (!permission) return (request,response,next)=>next(new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource cannot be changed here.'))
    return requirePermission(permission)
  }
  admin.post('/inventory/adjust', (req,res,next)=>requirePermission('inventory:write')(req,res,next), adminInventoryAdjust)
  admin.get('/inventory/:itemType/:id/history',(req,res,next)=>requirePermission('inventory:read')(req,res,next),adminInventoryHistory)
  admin.post('/:resource', (req,res,next)=>writeGuard(req)(req,res,next), adminCreate)
  admin.post('/:resource/:id/update', (req,res,next)=>writeGuard(req)(req,res,next), adminUpdate)
  admin.get('/:resource/:id', (req,res,next) => {
    const permission=readPermissions[req.params.resource]
    if(!permission)return next(new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource is unavailable.'))
    return requirePermission(permission)(req,res,next)
  },adminDetail)
  admin.get('/:resource', (req,res,next) => {
    const permission=readPermissions[req.params.resource]
    if(!permission) return next(new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource is unavailable.'))
    return requirePermission(permission)(req,res,next)
  },adminList)
  api.use('/admin', admin)
  api.post('/uploads', requirePermission('media:write'), limit(10, 5), receiveImage, saveImage)
  return api
}

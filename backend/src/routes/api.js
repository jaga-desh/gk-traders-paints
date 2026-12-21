import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { blog, blogs, homeFeed, list, login, ready, settings } from '../controllers/public.js'
import { brand, category, product, products, relatedProducts } from '../controllers/catalogue.js'
import { colour, colours, colourProducts, palette, palettes } from '../controllers/colours.js'
import { offer, offers, offerProducts } from '../controllers/offers.js'
import { createEnquiry } from '../controllers/enquiries.js'
import { associateImage, previewImage, receiveDocument, receiveImage, removeImageAssociation, saveImage, saveProductDocument, serveProductDocument, serveProductImage, updateProductDocument } from '../controllers/images.js'
import { requireAuthenticated, requirePermission } from '../middleware/auth.js'
import { adminChangePassword, adminCreate, adminCreateVariant, adminDashboard, adminDeleteMany, adminDeleteOne, adminDetail, adminInventoryAdjust, adminInventoryHistory, adminList, adminLogout, adminProfile, adminUpdate, adminUpdateVariant } from '../controllers/admin.js'
import { ApiError, pending } from '../utils/http.js'
import { adminBookingHistory, adminBookingsCalendar, adminBookingUpdate, bookingSlots, createPublicBooking } from '../controllers/bookings.js'
import { adminAdjustPoints, adminCreateRedemption, adminGetLoyaltyRules, adminSaveLoyaltyRules, adminUpdateRedemption, publicLoyaltyRegistration, publicRewards } from '../controllers/loyalty.js'
import { exportEnquiries } from '../controllers/admin-exports.js'
import { adminCatalogue,catalogueConfig,cataloguePreview,importCommit,importPreview,productTemplate,updateCatalogue,productOptions } from '../controllers/product-tools.js'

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
  api.get('/catalogue/config', catalogueConfig)
  api.get('/catalogue/products', products)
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
  for (const resource of ['products', 'offers', 'blog','banners']) api.get('/homepage/' + resource, homeFeed(resource))

  api.get('/loyalty', publicRewards)
  api.post('/loyalty/members', limit(4,60,'loyalty-registration'), publicLoyaltyRegistration)
  api.get('/bookings/availability', bookingSlots)
  api.post('/bookings', limit(5,15,'public-bookings'), createPublicBooking)
  api.post('/ai/recommendations', pending)

  const admin = Router()
  admin.get('/', requireAuthenticated(), adminProfile)
  admin.post('/logout', requireAuthenticated(), adminLogout)
  admin.post('/profile/password', requireAuthenticated(), adminChangePassword)
  admin.get('/products/import/template.csv',requirePermission('products:write'),productTemplate)
  admin.get('/products/options',requirePermission('catalog:read'),productOptions)
  admin.post('/products/import/preview',requirePermission('products:write'),limit(20,5,'product-import-preview'),importPreview)
  admin.post('/products/import/commit',requirePermission('products:write'),limit(5,5,'product-import-commit'),importCommit)
  admin.get('/catalogue/config',requirePermission('settings:write'),adminCatalogue)
  admin.post('/catalogue/preview',requirePermission('settings:write'),cataloguePreview)
  admin.post('/catalogue/config',requirePermission('settings:write'),updateCatalogue)
  admin.post('/products/:productId/variants', (req,res,next)=>requirePermission('products:write')(req,res,next), adminCreateVariant)
  admin.post('/products/:productId/variants/:variantId/update', (req,res,next)=>requirePermission('products:write')(req,res,next), adminUpdateVariant)
  admin.get('/dashboard', requirePermission('dashboard:read'), adminDashboard)
  admin.get('/enquiries/export.csv', requirePermission('enquiries:export'), exportEnquiries)
  admin.get('/bookings/calendar', requirePermission('bookings:read'), adminBookingsCalendar)
  admin.get('/bookings/:id/history', requirePermission('bookings:read'), adminBookingHistory)
  admin.post('/bookings/:id/update', requirePermission('bookings:write'), adminBookingUpdate)
  admin.post('/loyalty/points/adjust', requirePermission('loyalty:write'), adminAdjustPoints)
  admin.post('/loyalty/redemptions', requirePermission('loyalty:write'), adminCreateRedemption)
  admin.post('/loyalty/redemptions/:id/update', requirePermission('loyalty:write'), adminUpdateRedemption)
  admin.get('/loyalty/rules', requirePermission('loyalty:read'), adminGetLoyaltyRules)
  admin.post('/loyalty/rules', requirePermission('loyalty:write'), adminSaveLoyaltyRules)
  admin.get('/media/:id/preview',requirePermission('media:write'),previewImage)
  admin.post('/documents',requirePermission('products:write'),limit(5,5),receiveDocument,saveProductDocument)
  admin.post('/documents/:id/update',requirePermission('products:write'),updateProductDocument)
  admin.post('/media/:id/associate',requirePermission('media:write'),associateImage)
  admin.post('/media/:id/disassociate',requirePermission('media:write'),removeImageAssociation)
  const readPermissions = {
    products:'catalog:read',categories:'catalog:read',brands:'catalog:read',colours:'catalog:read',
    palettes:'catalog:read',offers:'catalog:read',enquiries:'enquiries:read',customers:'customers:read',
    inventory:'inventory:read',media:'media:write',users:'users:write',settings:'settings:write',audit:'audit:read',blog:'catalog:read',
    bookings:'bookings:read',loyalty:'loyalty:read',rewards:'loyalty:read',loyalty_transactions:'loyalty:read',loyalty_redemptions:'loyalty:read',banners:'banners:write'
  }
  const writePermissions = {
    products:'products:write',categories:'categories:write',brands:'brands:write',colours:'colours:write',
    palettes:'palettes:write',offers:'offers:write',enquiries:'enquiries:write',customers:'customers:write',
    users:'users:write',settings:'settings:write',blog:'blog:write',bookings:'bookings:write',loyalty:'loyalty:write',rewards:'loyalty:write',banners:'banners:write'
  }
  const writeGuard = req => {
    const resource=req.params.resource
    const permission=Object.hasOwn(writePermissions,resource)?writePermissions[resource]:null
    if (!permission) return (request,response,next)=>next(new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource cannot be changed here.'))
    return requirePermission(permission)
  }
  admin.post('/inventory/adjust', (req,res,next)=>requirePermission('inventory:write')(req,res,next), adminInventoryAdjust)
  admin.get('/inventory/:itemType/:id/history',(req,res,next)=>requirePermission('inventory:read')(req,res,next),adminInventoryHistory)
  admin.delete('/:resource/bulk',(req,res,next)=>writeGuard(req)(req,res,next),adminDeleteMany)
  admin.delete('/:resource/:id',(req,res,next)=>writeGuard(req)(req,res,next),adminDeleteOne)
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

import { z } from 'zod'
import { username } from './credentials.js'

const text = (max, min = 0) => z.string().trim().min(min).max(max)
const nullableText = max => z.union([text(max), z.literal(''), z.null()]).optional()
const slug = z.string().trim().min(2).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const positiveId = z.number().int().positive().safe()
const ids = z.array(positiveId).max(100).refine(values=>new Set(values).size===values.length).optional()
const decimal = (scale = 2) => z.union([z.string(), z.number()]).transform(String)
  .refine(value => new RegExp(`^\\d{1,9}(?:\\.\\d{1,${scale}})?$`).test(value), 'Enter a valid non-negative decimal value.')
const status = z.enum(['draft','published','archived'])
const expectedUpdatedAt = z.iso.datetime({ offset: true })
const safeCtaPath=nullableText(500).refine(value=>{
  if(value==null||value==='')return true
  if(value.startsWith('/')&&!value.startsWith('//')&&!value.includes('\\'))return true
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port}catch{return false}
},'Use a same-site path or a trusted HTTPS link.')

export const managementSchemas = Object.freeze({
  products: z.strictObject({
    name: text(160,2), slug, sku: nullableText(80), categoryId: positiveId, brandId: positiveId,
    description: nullableText(12000), shortDescription: nullableText(300), paintType: nullableText(120),
    surfaceType: nullableText(120), finish: nullableText(100), coverage: nullableText(160),
    recommendedCoats: z.number().int().min(1).max(10).nullable().optional(), dryingTime: nullableText(100),
    applicationMethod: nullableText(160), packaging: z.array(text(80,1)).max(20).refine(values=>new Set(values).size===values.length).optional(),
    priceInr: decimal(2).nullable().optional(), featured: z.boolean().optional(),
    stockTrackingEnabled: z.boolean().optional(),
    lowStockThreshold: decimal(3).nullable().optional(), specifications: z.record(z.string(), z.string()).optional(),
    status: status.optional()
  }),
  categories: z.strictObject({
    name: text(100,2), slug: slug.max(120), description: nullableText(500), imagePath: nullableText(255),
    sortOrder: z.number().int().min(0).max(65535).optional(), status: z.enum(['active','hidden']).optional()
  }),
  brands: z.strictObject({
    name: text(100,2), slug: slug.max(140), publicDescription: nullableText(4000), websiteUrl: nullableText(500),
    logoPath: nullableText(255), sortOrder: z.number().int().min(0).max(65535).optional(),
    status: z.enum(['active','hidden']).optional()
  }),
  colours: z.strictObject({
    name: text(100,2), slug: slug.max(160), code: text(80,1), hexValue: z.string().regex(/^#[\da-f]{6}$/i),
    family: text(60,1), finish: nullableText(100), brandId: positiveId, productIds: ids,
    status: status.optional()
  }),
  palettes: z.strictObject({
    name: text(100,2), slug: slug.max(120), description: nullableText(500), colourIds: ids,
    status: status.optional()
  }),
  offers: z.strictObject({
    title: text(160,2), slug: slug.max(200), details: text(12000,1), offerType: text(40,1),
    discountType: z.enum(['percentage','fixed','none']), discountValue: decimal(2).nullable().optional(),
    couponCode: nullableText(80), minimumPurchaseInr: decimal(2).nullable().optional(),
    maximumDiscountInr: decimal(2).nullable().optional(), termsConditions: nullableText(12000),
    startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }),
    eligibleProductIds: ids, eligibleCategoryIds: ids, eligibleBrandIds: ids,
    featured: z.boolean().optional(), status: status.optional()
  }),
  blog: z.strictObject({
    title:text(200,2),slug:slug.max(220),excerpt:nullableText(500),body:text(100000,1),
    coverImage:nullableText(1000),seoTitle:nullableText(200),seoDescription:nullableText(320),
    isPublished:z.boolean().optional(),publishedAt:z.iso.datetime({offset:true}).nullable().optional()
  }),
  enquiries: z.strictObject({
    status: z.enum(['new','in_progress','resolved','closed']).optional(), assignedTo: positiveId.nullable().optional(),
    internalNote: text(4000,1).optional()
  }),
  customers: z.strictObject({
    name: text(120,2).optional(), phone: text(32,7).optional(), email: z.union([z.email().max(254),z.literal(''),z.null()]).optional(),
    status: z.enum(['active','disabled']).optional()
  }),
  inventory: z.strictObject({
    itemType: z.enum(['product','variant']), itemId: positiveId, mode: z.enum(['increase','decrease','set']),
    quantity: decimal(3), reason: text(240,3), lowStockThreshold: decimal(3).nullable().optional()
  }),
  bookings: z.strictObject({
    status:z.enum(['pending','confirmed','cancelled','completed']).optional(),
    scheduledAt:z.iso.datetime({offset:true}).optional(),note:nullableText(1000),
    expectedUpdatedAt:expectedUpdatedAt.optional()
  }),
  loyalty: z.strictObject({status:z.enum(['active','frozen'])}),
  rewards: z.strictObject({name:text(180,2),description:nullableText(2000),pointsCost:z.number().int().min(1).max(1000000000),status:z.enum(['draft','active','retired']).optional()}),
  banners: z.strictObject({
    heading:text(180,2),description:nullableText(1000),ctaLabel:nullableText(80),ctaPath:safeCtaPath,
    mediaAssetId:z.number().int().positive().nullable().optional(),isEnabled:z.boolean().optional(),
    sortOrder:z.number().int().min(0).max(65535).optional(),startsAt:z.iso.datetime({offset:true}).nullable().optional(),
    endsAt:z.iso.datetime({offset:true}).nullable().optional(),expectedUpdatedAt:expectedUpdatedAt.optional()
  }),
  settings: z.strictObject({ values: z.record(z.string(),z.unknown()) }),
  users: z.strictObject({
    username: username.optional(), email: z.union([z.email().max(254).toLowerCase(),z.literal(''),z.null()]).optional(), displayName: nullableText(160),
    role: z.enum(['admin','owner','super_admin','store_admin','product_manager','customer_support','staff','content_manager','read_only']).optional(),
    status: z.enum(['active','disabled']).optional(), password: z.string().min(14).refine(value => Buffer.byteLength(value) <= 72).optional()
  })
})

export const expectedUpdateSchema = expectedUpdatedAt
export const passwordChangeSchema = z.strictObject({
  currentPassword:z.string().min(1).refine(value=>Buffer.byteLength(value)<=72),
  newPassword:z.string().min(14).refine(value=>Buffer.byteLength(value)<=72)
})
export const productVariantSchema = z.strictObject({
  variantCode:text(140,1),sku:nullableText(100),sizeLabel:nullableText(80),colourName:nullableText(140),
  finish:nullableText(100),packagingQuantity:decimal(3).nullable().optional(),packagingUnit:nullableText(24),
  shadeCode:nullableText(100),colourHex:z.union([z.string().regex(/^#[\da-f]{6}$/i),z.literal(''),z.null()]).optional(),
  priceInr:decimal(2).nullable().optional(),availability:nullableText(100),status:z.enum(['draft','published','archived']).optional(),
  sortOrder:z.number().int().min(0).max(65535).optional(),stockTrackingEnabled:z.boolean().optional(),lowStockThreshold:decimal(3).nullable().optional(),
  expectedUpdatedAt:expectedUpdatedAt.optional()
})

export const publicBookingSchema = z.strictObject({
  requestKey:z.uuid(),name:text(160,2),phone:z.string().trim().min(7).max(32).regex(/^\+?[\d ()-]+$/),
  email:z.union([z.email().max(254).toLowerCase(),z.literal(''),z.null()]).optional(),
  serviceType:text(80,2),scheduledAt:z.iso.datetime({offset:true}),durationMinutes:z.number().int().min(30).max(240).refine(value=>value%30===0).optional(),
  note:nullableText(1000)
})

export const loyaltyRegistrationSchema=z.strictObject({
  name:text(160,2),phone:z.string().trim().min(7).max(32).regex(/^\+?[\d ()-]+$/),
  email:z.union([z.email().max(254).toLowerCase(),z.literal(''),z.null()]).optional()
})
export const loyaltyAdjustmentSchema=z.strictObject({
  memberId:positiveId,pointsDelta:z.number().int().min(-100000000).max(100000000).refine(value=>value!==0),
  requestKey:z.uuid(),reason:text(500,4)
})
export const loyaltyRedemptionSchema=z.strictObject({memberId:positiveId,rewardId:positiveId,requestKey:z.uuid()})
export const loyaltyRulesSchema=z.strictObject({pointsPer1000Inr:decimal(2),minimumPurchaseInr:decimal(2),enabled:z.boolean()})

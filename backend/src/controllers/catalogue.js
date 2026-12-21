import { z } from 'zod'
import { ApiError, success } from '../utils/http.js'
import { publicCatalogue } from '../services/digital-catalogue.js'
import { catalogueProductQuery } from '../../../shared/digitalCatalogue.js'

const multi = schema => z.preprocess(value => value === undefined ? [] : Array.isArray(value) ? value : [value],
  z.array(schema).max(8))
const ids = z.preprocess(value => value === undefined ? [] : String(value).split(','),
  z.array(z.string().regex(/^[1-9]\d{0,19}$/)).max(100))
const querySchema = z.object({
  q: z.string().trim().max(100).optional().default(''),
  category: multi(z.string().trim().min(1).max(140)),
  brand: multi(z.string().trim().min(1).max(140)),
  finish: multi(z.string().trim().min(1).max(100)),
  surface: multi(z.string().trim().min(1).max(120)),
  application: multi(z.string().trim().min(1).max(160)),
  size: multi(z.string().trim().min(1).max(80)),
  minPrice: z.coerce.number().finite().min(0).max(100000000).optional(),
  maxPrice: z.coerce.number().finite().min(0).max(100000000).optional(),
  sort: z.enum(['name-asc', 'name-desc', 'newest', 'price-asc', 'price-desc']).default('name-asc'),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
  ids
}).superRefine((value, context) => {
  if (value.minPrice !== undefined && value.maxPrice !== undefined && value.minPrice > value.maxPrice) {
    context.addIssue({ code: 'custom', path: ['minPrice'], message: 'Minimum price must not exceed maximum price.' })
  }
})

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200)

export async function products(req, res) {
  const query = querySchema.parse(req.query)
  let options = {
    q: query.q, categories: query.category, brands: query.brand, finishes: query.finish,
    surfaces: query.surface, applications: query.application, sizes: query.size,
    minPrice: query.minPrice, maxPrice: query.maxPrice, sort: query.sort,
    page: query.page, pageSize: query.pageSize, ids: query.ids
  }
  if (req.path === '/catalogue/products') {
    options = catalogueProductQuery(await publicCatalogue(),options)
    if (!options) return success(res,{items:[],total:0,page:query.page,pageSize:query.pageSize,facets:{price:{available:false}}})
    if (req.query.sort) options.catalogueOrder=[]
  }
  success(res, await req.app.locals.store.products(options))
}

export async function product(req, res) {
  const slug = slugSchema.parse(req.params.slug)
  const item = await req.app.locals.store.product(slug)
  if (!item) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'This published product could not be found.')
  success(res, item)
}

export async function relatedProducts(req, res) {
  const slug = slugSchema.parse(req.params.slug)
  const item = await req.app.locals.store.product(slug)
  if (!item) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'This published product could not be found.')
  success(res, await req.app.locals.store.relatedProducts(slug))
}

export async function brand(req, res) {
  const slug = slugSchema.parse(req.params.slug)
  const item = await req.app.locals.store.brand(slug)
  if (!item) throw new ApiError(404, 'BRAND_NOT_FOUND', 'This active brand could not be found.')
  success(res, item)
}

export async function category(req, res) {
  const slug = slugSchema.parse(req.params.slug)
  const item = await req.app.locals.store.category(slug)
  if (!item) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'This product category could not be found.')
  success(res, item)
}

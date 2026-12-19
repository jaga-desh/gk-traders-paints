import { z } from 'zod'
import { ApiError, success } from '../utils/http.js'

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200)
const schema = z.object({
  q: z.string().trim().max(100).default(''),
  type: z.enum(['general','product-discount','percentage-discount','fixed-discount','combo','bulk','seasonal','festival','brand','category','coupon','free-accessory','loyalty']).optional(),
  status: z.enum(['active','upcoming','expired','all']).default('active'),
  category: slug.optional(), brand: slug.optional(), product: slug.optional(),
  featured: z.enum(['true']).optional(), coupon: z.enum(['true']).optional(),
  discountUnit: z.enum(['percentage','fixed']).optional(),
  minDiscount: z.coerce.number().finite().min(0).max(100000000).optional(),
  maxDiscount: z.coerce.number().finite().min(0).max(100000000).optional(),
  sort: z.enum(['newest','ending','percentage','fixed','title']).default('newest'),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12)
}).strict().superRefine((query, context) => {
  if ((query.minDiscount !== undefined || query.maxDiscount !== undefined) && !query.discountUnit) {
    context.addIssue({ code: 'custom', path: ['discountUnit'], message: 'Choose a discount unit before filtering by amount.' })
  }
  if (query.discountUnit === 'percentage' && (query.minDiscount > 100 || query.maxDiscount > 100)) {
    context.addIssue({ code: 'custom', path: ['maxDiscount'], message: 'Percentage discount must be at most 100.' })
  }
  if (query.minDiscount !== undefined && query.maxDiscount !== undefined && query.minDiscount > query.maxDiscount) {
    context.addIssue({ code: 'custom', path: ['minDiscount'], message: 'Minimum discount must not exceed maximum discount.' })
  }
})

export async function offers(req, res) {
  const query = schema.parse(req.query)
  success(res, await req.app.locals.store.offers({ ...query, featured: query.featured === 'true', coupon: query.coupon === 'true' }))
}

export async function offer(req, res) {
  const item = await req.app.locals.store.offer(slug.parse(req.params.slug))
  if (!item) throw new ApiError(404, 'OFFER_NOT_FOUND', 'This published offer could not be found.')
  success(res, item)
}

export async function offerProducts(req, res) {
  const items = await req.app.locals.store.offerProducts(slug.parse(req.params.slug))
  if (!items) throw new ApiError(404, 'OFFER_NOT_FOUND', 'This published offer could not be found.')
  success(res, items)
}

import { z } from 'zod'
import { permissionsForRole } from '../services/admin-permissions.js'
import { adminStore } from '../models/admin-store.js'
import { expectedUpdateSchema, managementSchemas, passwordChangeSchema, productVariantSchema } from '../validators/admin-management.js'
import { ApiError, success } from '../utils/http.js'

const listQuery = z.strictObject({
  q: z.string().trim().max(100).optional().default(''),
  status: z.string().trim().max(32).optional().default(''),
  from:z.iso.date().optional(),to:z.iso.date().optional(),type:z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).max(100000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
  sort: z.string().trim().max(32).optional().default(''),
  direction: z.enum(['asc','desc']).optional().default('asc')
})
const deleteIdSchema = z.string().regex(/^[1-9]\d{0,19}$/)
const deleteManySchema = z.strictObject({ ids: z.array(deleteIdSchema).min(1).max(100).refine(ids => new Set(ids).size === ids.length) })

export function adminProfile(req,res) {
  const user={...req.user}
  delete user.sessionId
  success(res,{user,permissions:permissionsForRole(req.user.role)})
}

export async function adminLogout(req,res) {
  await req.app.locals.sessions.revoke(req.user.sessionId,req.user.id)
  success(res,{signedOut:true})
}

export async function adminDashboard(req,res) {
  success(res,await req.app.locals.adminStore.dashboard())
}

export async function adminList(req,res) {
  const parsed=listQuery.safeParse(req.query)
  if(!parsed.success)throw new ApiError(400,'INVALID_QUERY','Check the search, status and pagination values.')
  const resource=req.params.resource
  const repository=req.app.locals.adminStore || adminStore
  if(resource==='inventory')return success(res,await repository.listInventory(parsed.data))
  success(res,await repository.listResource(resource,{query:parsed.data.q,status:parsed.data.status,from:parsed.data.from,to:parsed.data.to,type:parsed.data.type,page:parsed.data.page,pageSize:parsed.data.pageSize,sort:parsed.data.sort,direction:parsed.data.direction}))
}

export async function adminDetail(req,res) {
  const resource=req.params.resource
  if (!managementSchemas[resource] && !['users'].includes(resource)) throw new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource is unavailable.')
  success(res,await req.app.locals.adminManagement.getManagedResource(resource,req.params.id))
}

function managementError(error) {
  if (error instanceof ApiError) throw error
  throw new ApiError(503,'ADMIN_WRITE_UNAVAILABLE','The requested change could not be saved. Check database readiness and permissions.')
}

export async function adminCreate(req,res) {
  const schema=managementSchemas[req.params.resource]
  if (!schema) throw new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource cannot be created here.')
  const input=schema.safeParse(req.body)
  if (!input.success) throw new ApiError(400,'INVALID_ADMIN_INPUT','Review the highlighted fields and try again.')
  try {
    const value=req.params.resource==='users'
      ? await req.app.locals.adminManagement.createStaff(input.data,req.user)
      : req.params.resource==='settings'
        ? await req.app.locals.adminManagement.updateSettings(input.data,req.user)
        : await req.app.locals.adminManagement.createManagedResource(req.params.resource,input.data,req.user)
    success(res,value,req.params.resource==='settings'?200:201)
  }
  catch(error) { managementError(error) }
}

export async function adminUpdate(req,res) {
  const resource=req.params.resource
  const schema=managementSchemas[resource]
  if (!schema) throw new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','This admin resource cannot be updated here.')
  const input=z.strictObject({ ...schema.shape, expectedUpdatedAt:expectedUpdateSchema }).partial()
    .extend({ expectedUpdatedAt:expectedUpdateSchema }).safeParse(req.body)
  if (!input.success || Object.keys(input.data || {}).every(key=>key==='expectedUpdatedAt')) throw new ApiError(400,'INVALID_ADMIN_INPUT','Review the fields and include the latest record version.')
  try {
    const value=resource==='enquiries'
      ? await req.app.locals.adminManagement.updateEnquiry(req.params.id,input.data,req.user)
      : resource==='bookings'
        ? await req.app.locals.adminManagement.updateBooking(req.params.id,input.data,req.user)
      : resource==='users'
        ? await req.app.locals.adminManagement.updateStaff(req.params.id,input.data,req.user)
        : resource==='settings'
          ? await req.app.locals.adminManagement.updateSettings(input.data,req.user)
          : await req.app.locals.adminManagement.updateManagedResource(resource,req.params.id,input.data,req.user)
    success(res,value)
  } catch(error) { managementError(error) }
}

function deleteOperation(req) {
  const operations={enquiries:req.app.locals.adminManagement.deleteEnquiries,bookings:req.app.locals.adminManagement.deleteBookings}
  const operation=Object.hasOwn(operations,req.params.resource)?operations[req.params.resource]:null
  if(!operation)throw new ApiError(404,'ADMIN_RESOURCE_NOT_FOUND','Only enquiry and booking records can be deleted here.')
  return operation
}

export async function adminDeleteOne(req,res) {
  const parsed=deleteIdSchema.safeParse(req.params.id)
  if(!parsed.success)throw new ApiError(400,'INVALID_ID','Choose a valid record to delete.')
  try { success(res,await deleteOperation(req)([parsed.data],req.user)) }
  catch(error) { managementError(error) }
}

export async function adminDeleteMany(req,res) {
  const parsed=deleteManySchema.safeParse(req.body)
  if(!parsed.success)throw new ApiError(400,'INVALID_DELETE_SELECTION','Choose up to 100 distinct records to delete.')
  try { success(res,await deleteOperation(req)(parsed.data.ids,req.user)) }
  catch(error) { managementError(error) }
}

export async function adminInventoryAdjust(req,res) {
  const input=managementSchemas.inventory.safeParse(req.body)
  if (!input.success) throw new ApiError(400,'INVALID_ADMIN_INPUT','Review the stock adjustment fields and try again.')
  try { success(res,await req.app.locals.adminManagement.adjustInventory(input.data,req.user)) }
  catch(error) { managementError(error) }
}

export async function adminInventoryHistory(req,res) {
  try { success(res,await req.app.locals.adminManagement.listInventoryHistory(req.params.itemType,req.params.id)) }
  catch(error) { managementError(error) }
}

export async function adminChangePassword(req,res) {
  const input=passwordChangeSchema.safeParse(req.body)
  if (!input.success) throw new ApiError(400,'INVALID_PASSWORD','Use a password of at least 14 characters and no more than 72 bytes.')
  try { success(res,await req.app.locals.adminManagement.changeOwnPassword(input.data,req.user)) }
  catch(error) { managementError(error) }
}

export async function adminCreateVariant(req,res) {
  const input=productVariantSchema.safeParse(req.body)
  if(!input.success)throw new ApiError(400,'INVALID_VARIANT','Review the product variant fields and try again.')
  try{success(res,await req.app.locals.adminManagement.createVariant(req.params.productId,input.data,req.user),201)}
  catch(error){managementError(error)}
}

export async function adminUpdateVariant(req,res) {
  const input=productVariantSchema.safeParse(req.body)
  if(!input.success)throw new ApiError(400,'INVALID_VARIANT','Review the product variant fields and include the latest version.')
  try{success(res,await req.app.locals.adminManagement.updateVariant(req.params.productId,req.params.variantId,input.data,req.user))}
  catch(error){managementError(error)}
}

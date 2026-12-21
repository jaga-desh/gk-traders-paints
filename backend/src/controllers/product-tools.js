import { z } from 'zod'
import { ApiError,success } from '../utils/http.js'
import { previewProductImport,commitProductImport,importTemplate } from '../services/product-import.js'
import { catalogueChange,catalogueSchema,publicCatalogue,readCatalogue,saveCatalogue } from '../services/digital-catalogue.js'
import { catalogueProductQuery } from '../../../shared/digitalCatalogue.js'
import { requireAdminSchema } from '../models/admin-store.js'
import { database } from '../config/database.js'

export function productTemplate(req,res) { res.attachment('product-import-template.csv').type('text/csv; charset=utf-8').send(importTemplate) }
const previewSchema = z.strictObject({csv:z.string().max(24000)})
export async function importPreview(req,res) { success(res,await previewProductImport(previewSchema.parse(req.body).csv)) }
export async function importCommit(req,res) {
  const input = previewSchema.extend({digest:z.string().regex(/^[a-f0-9]{64}$/),confirmed:z.literal(true)}).parse(req.body)
  await requireAdminSchema()
  try { success(res,await commitProductImport(input.csv,input.digest,req.user),201) }
  catch(error) { if (error.code === 'ER_DUP_ENTRY') throw new ApiError(409,'IMPORT_DUPLICATE','A product was added concurrently. Preview again; this import was rolled back.'); throw error }
}
export async function catalogueConfig(req,res) { success(res,await publicCatalogue()) }
export async function adminCatalogue(req,res) { success(res,await readCatalogue()) }
export async function updateCatalogue(req,res) {
  const input=catalogueChange.parse(req.body)
  await requireAdminSchema()
  success(res,await saveCatalogue(input,req.user))
}
export async function cataloguePreview(req,res) {
  const {config,page}=z.strictObject({config:catalogueSchema,page:z.number().int().min(1).max(100000)}).parse(req.body)
  const query=catalogueProductQuery(config,{sort:'name-asc',page,pageSize:8})
  success(res,query?await req.app.locals.store.products(query):{items:[],total:0})
}
export async function productOptions(req,res) {
  const [[brands],[categories]] = await Promise.all(['brands','categories'].map(table => database().execute(`SELECT id,name,slug FROM ${table} WHERE status='active' ORDER BY name`)))
  success(res,{brands,categories})
}

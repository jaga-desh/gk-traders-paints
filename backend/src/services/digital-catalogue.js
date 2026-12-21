import { z } from 'zod'
import { database, withTransaction } from '../config/database.js'
import { audit } from '../models/admin-store.js'
import { ApiError } from '../utils/http.js'
import { defaultCatalogue } from '../../../shared/digitalCatalogue.js'

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200)
const ids = z.array(z.string().regex(/^[1-9]\d{0,18}$/)).max(500).refine(items => new Set(items).size === items.length,'Duplicate product IDs.')
export const catalogueSchema = z.strictObject({
  enabled:z.boolean(),title:z.string().trim().min(1).max(100),subtitle:z.string().trim().max(300),
  coverAssetId:z.string().regex(/^[1-9]\d{0,18}$/).nullable(),mode:z.enum(['all','selected']),productIds:ids,excludedIds:ids,
  sections:z.array(z.strictObject({title:z.string().trim().min(1).max(100),brandSlug:slug.optional(),categorySlug:slug.optional()})).max(24)
})
function decode(raw) { return typeof raw === 'string' ? JSON.parse(raw) : raw }
export async function readCatalogue(connection = database()) {
  const [[row]] = await connection.execute("SELECT setting_value FROM business_settings WHERE setting_key='digitalCatalogue'")
  return row ? decode(row.setting_value) : { version:0,draft:defaultCatalogue,published:defaultCatalogue }
}
export async function publicCatalogue() {
  const saved = await readCatalogue()
  const config = saved.published?.enabled ? saved.published : { ...defaultCatalogue,enabled:false }
  let coverImage = null
  if (config.coverAssetId) {
    const [[asset]] = await database().execute("SELECT filename FROM media_assets WHERE id=? AND mime_type='image/webp'",[config.coverAssetId])
    if (asset) coverImage = '/api/media/' + asset.filename + '.webp'
  }
  return { ...config,coverImage }
}
export const catalogueChange = z.strictObject({config:catalogueSchema,expectedVersion:z.number().int().min(0),action:z.enum(['draft','publish','unpublish'])})
export async function saveCatalogue(input,actor) {
  const { config,expectedVersion,action } = catalogueChange.parse(input)
  return withTransaction(database(),async connection => {
    await connection.execute("INSERT INTO business_settings(setting_key,setting_value) VALUES ('digitalCatalogue',?) ON DUPLICATE KEY UPDATE setting_key=VALUES(setting_key)",[JSON.stringify({version:0,draft:defaultCatalogue,published:defaultCatalogue})])
    const [[row]] = await connection.execute("SELECT setting_value FROM business_settings WHERE setting_key='digitalCatalogue' FOR UPDATE")
    const current = decode(row.setting_value)
    if (current.version !== expectedVersion) throw new ApiError(409,'UPDATE_CONFLICT','Catalogue changed elsewhere. Reload before saving.')
    const requestedIds = [...new Set([...config.productIds,...config.excludedIds])]
    if (requestedIds.length) {
      const [records] = await connection.execute(`SELECT id,status FROM products WHERE id IN (${requestedIds.map(() => '?').join(',')})`,requestedIds)
      if (records.length !== requestedIds.length || (action === 'publish' && records.some(record => config.productIds.includes(String(record.id)) && record.status !== 'published'))) throw new ApiError(422,'CATALOGUE_PRODUCT_UNAVAILABLE','Catalogue selection must reference existing products; included products must be published before catalogue publication.')
    }
    for (const section of config.sections) {
      for (const [key,table] of [['brandSlug','brands'],['categorySlug','categories']]) if (section[key]) {
        const [[record]] = await connection.execute(`SELECT id FROM ${table} WHERE slug=? AND status='active'`,[section[key]])
        if (!record) throw new ApiError(422,'CATALOGUE_SECTION_UNAVAILABLE','Choose active brand and category sections.')
      }
    }
    if (config.coverAssetId) {
      const [[asset]] = await connection.execute("SELECT id FROM media_assets WHERE id=? AND mime_type='image/webp'",[config.coverAssetId])
      if (!asset) throw new ApiError(422,'CATALOGUE_COVER_UNAVAILABLE','Choose an uploaded image from the media library.')
    }
    const value = {version:current.version+1,draft:config,published:action === 'publish' ? config : action === 'unpublish' ? { ...current.published,enabled:false } : current.published}
    await connection.execute("UPDATE business_settings SET setting_value=?,updated_by=?,updated_at=UTC_TIMESTAMP(3) WHERE setting_key='digitalCatalogue'",[JSON.stringify(value),actor.id])
    await audit(connection,actor.id,`catalogue_${action}`,'settings',null,{version:value.version,productCount:config.productIds.length})
    return value
  })
}

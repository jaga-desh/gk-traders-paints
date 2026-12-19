import { createHash, randomBytes } from 'node:crypto'
import { database } from '../config/database.js'
import { ApiError, unavailable } from '../utils/http.js'

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const reference = () => 'GK-' + randomBytes(8).toString('hex').toUpperCase()

export async function createStoredEnquiry(input, databaseConnection) {
  let connection = databaseConnection
  const { requestKey, website, ...content } = input
  if (website) throw new ApiError(400, 'INVALID_INPUT', 'Check the supplied fields and try again.')
  const hash = digest(content)
  try {
    connection = connection || database()
    const [existing] = await connection.execute('SELECT reference,request_hash,enquiry_type FROM enquiries WHERE request_key=? LIMIT 1', [requestKey])
    if (existing[0]) {
      if (existing[0].request_hash !== hash) throw new ApiError(409, 'DUPLICATE_REQUEST', 'This request key has already been used.')
      return { reference: existing[0].reference, type: existing[0].enquiry_type, duplicate: true }
    }
    let productId = null
    let productContext = null
    if (content.product?.id) {
      const [items] = await connection.execute(`SELECT p.id,p.name,b.name AS brand_name,c.name AS category_name FROM products p JOIN brands b ON b.id=p.brand_id AND b.status='active'
        JOIN categories c ON c.id=p.category_id AND c.status='active' WHERE p.id=? AND p.status='published' LIMIT 1`, [content.product.id])
      if (!items.length) throw new ApiError(400, 'INVALID_PRODUCT', 'The selected product is unavailable. Remove it and try again.')
      productId = content.product.id
      productContext = { ...content.product, name:items[0].name, brand:items[0].brand_name, category:items[0].category_name }
    }
    let offerId = null
    let offerStatus = null
    let offerContext = null
    if (content.offer?.id) {
      const [items] = await connection.execute(`SELECT id,title,coupon_code,starts_at,ends_at FROM offers WHERE id=? AND status='published'
        AND (starts_at<=UTC_TIMESTAMP() OR preview_upcoming=1) LIMIT 1`, [content.offer.id])
      if (!items.length) throw new ApiError(400, 'INVALID_OFFER', 'The selected offer is unavailable. Remove it and try again.')
      offerId = content.offer.id
      const now = Date.now()
      offerStatus = now < new Date(items[0].starts_at).getTime() ? 'upcoming' : now >= new Date(items[0].ends_at).getTime() ? 'expired' : 'active'
      offerContext = { id:content.offer.id, title:items[0].title,
        coupon:offerStatus === 'active' ? items[0].coupon_code || null : null,
        validity:new Date(items[0].ends_at).toISOString(), status:offerStatus }
    }
    const ref = reference()
    await connection.execute(`INSERT INTO enquiries
      (reference,request_key,request_hash,name,phone,email,preferred_contact_method,enquiry_type,message,
       alternative_contact,preferred_contact_time,project_details,product_id,offer_id,context_json)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
      ref, requestKey, hash, content.name, content.phone || null, content.email || null,
      content.contactMethod, content.type, content.message, content.alternativeContact || null,
      content.preferredContactTime || null, content.projectDetails || null, productId, offerId,
      JSON.stringify({ product: productContext, colour: content.colour || null,
        estimate: content.estimate || null, offer: offerContext, project:content.project || null })
    ])
    return { reference: ref, type: content.type, ...(offerStatus && { offerStatus }), duplicate: false }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error.code === 'ER_DUP_ENTRY') {
      try {
        const [existing] = await connection.execute('SELECT reference,request_hash,enquiry_type FROM enquiries WHERE request_key=? LIMIT 1', [requestKey])
        if (existing[0]?.request_hash === hash) return { reference: existing[0].reference, type: existing[0].enquiry_type, duplicate: true }
      } catch { /* Keep the response controlled. */ }
      throw new ApiError(409, 'DUPLICATE_REQUEST', 'This request key has already been used.')
    }
    console.error('Enquiry persistence failed', error.code || error.name)
    throw unavailable()
  }
}

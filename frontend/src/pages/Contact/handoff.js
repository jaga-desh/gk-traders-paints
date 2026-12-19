const cap = (params, key, length) => (params.get(key) || '').trim().slice(0, length)
const positiveId = value => /^[1-9]\d{0,19}$/.test(value)
const number = value => {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

export function readHandoff(params, storage) {
  const productId = cap(params, 'productId', 20)
  const offerId = cap(params, 'offerId', 20)
  const hex = cap(params, 'colourHex', 7).toUpperCase()
  let saved = null
  if (params.get('estimate') === '1') {
    try { saved = JSON.parse(storage?.getItem('gk-contact-estimate') || 'null') } catch { /* Ignore invalid session data. */ }
  }
  const product = positiveId(productId) ? {
    id: productId, name: cap(params, 'productName', 180), brand: cap(params, 'brand', 140),
    category: cap(params, 'category', 140), size: cap(params, 'size', 80),
    variant: cap(params, 'variant', 140), colour: cap(params, 'colour', 140)
  } : saved?.product?.id && positiveId(String(saved.product.id)) ? {
    id:String(saved.product.id), name:String(saved.product.name || '').slice(0,180), brand:String(saved.product.brand || '').slice(0,140)
  } : null
  const colour = /^#[0-9A-F]{6}$/.test(hex) ? {
    name: cap(params, 'colour', 140), hex, family: cap(params, 'colourFamily', 100),
    palette: cap(params, 'palette', 100), shadeCode: cap(params, 'shadeCode', 100),
    verified: Boolean(cap(params, 'shadeCode', 100))
  } : saved?.colour?.hex && /^#[0-9a-f]{6}$/i.test(saved.colour.hex) ? saved.colour : null
  const offer = positiveId(offerId) ? { id: offerId, title: cap(params, 'offerTitle', 180),
    product: cap(params, 'offerProduct', 180), brand: cap(params, 'offerBrand', 140),
    coupon: cap(params, 'offerCoupon', 80), validity: cap(params, 'offerValidity', 120) } : saved?.offer?.id && positiveId(String(saved.offer.id)) ? {
      id:String(saved.offer.id), title:String(saved.offer.title || '').slice(0,180),
      product:String(saved.offer.product || '').slice(0,180), brand:String(saved.offer.brand || '').slice(0,140),
      validity:String(saved.offer.validity || '').slice(0,120)
    } : null
  let estimate = null
  if (saved && typeof saved === 'object' && typeof saved.name === 'string') {
    estimate = {
      name: saved.name.slice(0,100), mode: String(saved.mode || '').slice(0,40),
      rooms: number(saved.rooms), length:number(saved.length), width:number(saved.width), height:number(saved.height),
      grossArea: number(saved.grossArea), deductionArea: number(saved.deductionArea),
      netArea: number(saved.netArea), paintLitres: number(saved.paintLitres), primerLitres: number(saved.primerLitres),
      coverage: number(saved.coverage), coats: number(saved.coats), packaging: String(saved.packaging || '').slice(0,300),
      estimatedCost: number(saved.estimatedCost), notes: String(saved.notes || '').slice(0,500)
    }
  } else if (cap(params, 'estimateName', 100)) {
    estimate = { name: cap(params, 'estimateName', 100), rooms: number(cap(params, 'rooms', 10)),
      netArea: number(cap(params, 'area', 40)), paintLitres: number(cap(params, 'paint', 40)),
      primerLitres: number(cap(params, 'primer', 40)) }
  }
  const type = estimate ? 'calculator' : offer ? 'offer' : product ? 'product' : colour ? 'colour' : 'general'
  const parts = []
  if (estimate) parts.push(`I would like a paint quote for ${estimate.name}. Rooms: ${estimate.rooms ?? 'not provided'}.${estimate.length ? ` Room length: ${estimate.length}.` : ''}${estimate.width ? ` Room width: ${estimate.width}.` : ''}${estimate.height ? ` Wall height: ${estimate.height}.` : ''} Paintable area: ${estimate.netArea ?? 'not provided'}. Estimated paint: ${estimate.paintLitres ?? 'not calculated'} L. Primer: ${estimate.primerLitres ?? 'not included'} L. Please confirm coverage, packaging and pricing.`)
  else if (product) parts.push(`I would like to ask about ${product.name || 'this product'}${product.size ? ` (${product.size})` : ''}${product.colour ? ` in ${product.colour}` : ''}.`)
  else if (colour) parts.push(`I would like to ask about ${colour.name || 'this colour'} (${colour.hex}${colour.shadeCode ? ', shade reference: ' + colour.shadeCode : ''}). Please confirm the closest approved physical shade and availability.`)
  if (offer) parts.push(`Offer reference: ${offer.id}. Offer: ${offer.title}. Applicable product: ${offer.product || 'not specified'}. Brand: ${offer.brand || 'not specified'}. ${offer.coupon ? 'Coupon: ' + offer.coupon + '. ' : ''}Validity: ${offer.validity || 'please confirm'}. Please confirm eligibility and current availability.`)
  return { product, colour, estimate, offer, type, message: parts.join('\n') }
}

import { useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import Placeholder from '../../components/common/Placeholder'
import { useBusiness } from '../../context/Business'
import './enquiry.css'

export default function Contact() {
  const [params] = useSearchParams()
  const productId = params.get('productId')?.slice(0, 20) || ''
  const offerId = /^\d{1,20}$/.test(params.get('offerId') || '') ? params.get('offerId') : ''
  const offerTitle = params.get('offerTitle')?.slice(0, 180).trim() || ''
  const offerProduct = params.get('offerProduct')?.slice(0, 180).trim() || ''
  const offerBrand = params.get('offerBrand')?.slice(0, 140).trim() || ''
  const offerCoupon = params.get('offerCoupon')?.slice(0, 80).trim() || ''
  const offerValidity = params.get('offerValidity')?.slice(0, 120).trim() || ''
  const productSlug = params.get('productSlug')?.slice(0, 200) || ''
  const productName = params.get('productName')?.slice(0, 180).trim() || ''
  const brand = params.get('brand')?.slice(0, 140).trim() || ''
  const size = params.get('size')?.slice(0, 80).trim() || ''
  const colour = params.get('colour')?.slice(0, 140).trim() || ''
  const rawHex = params.get('colourHex') || ''
  const colourHex = /^#[0-9a-f]{6}$/i.test(rawHex) ? rawHex.toUpperCase() : ''
  const shadeCode = params.get('shadeCode')?.slice(0,100).trim() || ''
  const estimate = {
    name: params.get('estimateName')?.slice(0,100).trim() || '', rooms: params.get('rooms')?.slice(0,10) || '',
    area: params.get('area')?.slice(0,40) || '', paint: params.get('paint')?.slice(0,40) || '', primer: params.get('primer')?.slice(0,40) || '',
    colour: params.get('colour')?.slice(0,160) || '', product: params.get('product')?.slice(0,180) || '', cost: params.get('cost')?.slice(0,40) || ''
  }
  const hasEstimate = Boolean(estimate.name)
  const variant = params.get('variant')?.slice(0, 140).trim() || ''
  const { business } = useBusiness()
  const [message, setMessage] = useState('')
  useEffect(() => {
    const choices = [size, colour, variant].filter(Boolean)
    const base = hasEstimate ? `I would like a paint quote for ${estimate.name}. Rooms: ${estimate.rooms || 'not provided'}. Paintable area: ${estimate.area || 'not provided'}. Estimated paint: ${estimate.paint || 'not calculated'}. Primer: ${estimate.primer || 'not included'}. Colour: ${estimate.colour || 'not selected'}. Product: ${estimate.product || 'not selected'}. Estimated cost: ${estimate.cost || 'not available'}. Please confirm product coverage, packaging and pricing.` : productName ? 'I would like to ask about ' + productName + (choices.length ? ' (' + choices.join(', ') + ')' : '') + '.' : colourHex ? 'I would like to ask about ' + (colour || 'this colour') + ' (' + colourHex + (shadeCode ? ', shade reference: ' + shadeCode : '') + '). Please confirm the closest approved physical shade and availability.' : ''
    const offer = offerTitle ? `Offer reference: ${offerId || 'not provided'}. Offer: ${offerTitle}. Applicable product: ${offerProduct || 'not specified'}. Brand: ${offerBrand || 'not specified'}. ${offerCoupon ? 'Coupon: ' + offerCoupon + '. ' : ''}Validity: ${offerValidity || 'please confirm'}. Please confirm eligibility and current availability.` : ''
    setMessage([base, offer].filter(Boolean).join('\n'))
  }, [productName, brand, size, colour, variant, colourHex, shadeCode, hasEstimate, estimate.name, estimate.rooms, estimate.area, estimate.paint, estimate.primer, estimate.colour, estimate.product, estimate.cost, offerId, offerTitle, offerProduct, offerBrand, offerCoupon, offerValidity])
  const whatsappUrl = business.whatsapp && message.trim()
    ? 'https://wa.me/' + business.whatsapp + '?text=' + encodeURIComponent(message.trim()) : null

  return <Placeholder title="Contact Us">
    {offerTitle && <section className="product-enquiry-context" aria-labelledby="offer-enquiry-title"><p className="eyebrow">Offer enquiry</p><h2 id="offer-enquiry-title">Enquire About This Offer</h2><p>{offerTitle}{offerId && ' · Reference: ' + offerId}</p>{offerProduct && <p>Product: {offerProduct}</p>}{offerBrand && <p>Brand: {offerBrand}</p>}{offerValidity && <p>Valid until: {offerValidity}</p>}<label htmlFor="offer-enquiry-draft">Edit your offer enquiry draft</label><textarea id="offer-enquiry-draft" rows="7" maxLength="2000" value={message} onChange={event => setMessage(event.target.value)}/><small>This is an editable draft. It has not been submitted.</small>{whatsappUrl && <a className="pill primary product-enquiry-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/> Continue in WhatsApp</a>}</section>}
    {hasEstimate && <section className="product-enquiry-context" aria-labelledby="estimate-enquiry-title"><p className="eyebrow">Paint estimate enquiry</p><h2 id="estimate-enquiry-title">Get a Paint Quote for {estimate.name}</h2><p>Rooms: {estimate.rooms} · Area: {estimate.area} · Paint: {estimate.paint || 'not calculated'} · Primer: {estimate.primer || 'not included'}</p><label htmlFor="estimate-enquiry-draft">Edit your estimate enquiry draft</label><textarea id="estimate-enquiry-draft" rows="7" maxLength="2000" value={message} onChange={event=>setMessage(event.target.value)}/><small>This is an editable draft. It has not been submitted.</small>{whatsappUrl&&<a className="pill primary product-enquiry-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/> Continue in WhatsApp</a>}</section>}
    {productId && productSlug && productName && <section className="product-enquiry-context" aria-labelledby="product-enquiry-title">
      <p className="eyebrow">Product enquiry</p><h2 id="product-enquiry-title">You are asking about {productName}</h2>
      <p className="product-enquiry-reference">Product reference: {productId}</p>
      {brand && <p>Brand: {brand}</p>}
      <label htmlFor="product-enquiry-draft">Edit your enquiry draft</label>
      <textarea id="product-enquiry-draft" rows="4" maxLength="1200" value={message} onChange={event => setMessage(event.target.value)} />
      <small>This is a draft. Enquiry form submission will be added in a later phase.</small>
      {whatsappUrl && <a className="pill primary product-enquiry-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={17} /> Continue in WhatsApp
      </a>}
    </section>}
    {!productName && colourHex && <section className="product-enquiry-context" aria-labelledby="colour-enquiry-title">
      <p className="eyebrow">Colour enquiry</p><h2 id="colour-enquiry-title">Ask about {colour || 'this colour'}</h2>
      <p><span aria-hidden="true" style={{display:'inline-block',width:24,height:24,verticalAlign:'middle',border:'1px solid #aaa',background:colourHex,borderRadius:4}}/> {colourHex}{shadeCode && ' · Reference: ' + shadeCode}</p>
      <label htmlFor="colour-enquiry-draft">Edit your colour enquiry draft</label>
      <textarea id="colour-enquiry-draft" rows="4" maxLength="1200" value={message} onChange={event => setMessage(event.target.value)} />
      <small>Digital preview only. This draft has not been submitted; the full enquiry form is a later phase.</small>
      {whatsappUrl && <a className="pill primary product-enquiry-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/> Continue in WhatsApp</a>}
    </section>}
  </Placeholder>
}

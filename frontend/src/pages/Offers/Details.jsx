import { useEffect, useState } from 'react'
import { ArrowLeft, Copy, Share2 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Breadcrumbs } from '../../components/ui'
import { useBusiness } from '../../context/Business'
import { request } from '../../services/api'
import { discountText, offerDate, offerStatus, offerTypes, publicOfferUrl } from './offerUtils'
import { OfferCountdown } from './OfferCard'
import './offers.css'

export default function OfferDetails() {
  const { slug } = useParams()
  const { business } = useBusiness()
  const [state, setState] = useState({ status: 'loading', offer: null, products: [] })
  const [retry, setRetry] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading', offer: null, products: [] })
    request('/offers/' + encodeURIComponent(slug), { signal: controller.signal }).then(async offer => {
      if (controller.signal.aborted) return
      setState({ status: 'ready', offer, products: [] })
      try {
        const products = await request('/offers/' + encodeURIComponent(slug) + '/products', { signal: controller.signal })
        if (!controller.signal.aborted) setState({ status: 'ready', offer, products })
      } catch { /* Details remain available if related products cannot be loaded. */ }
    }).catch(error => { if (!controller.signal.aborted) setState({ status: error.status === 404 ? 'missing' : 'unavailable', offer: null, products: [] }) })
    return () => controller.abort()
  }, [slug, retry])
  useEffect(() => { const previous = document.title; if (state.offer) document.title = state.offer.title + ' | G.K Traders Paints'; return () => { document.title = previous } }, [state.offer])
  const { offer, products, status } = state
  if (status !== 'ready') return <main className="wrap offer-detail-state"><Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Offers', to: '/offers' }, { label: 'Offer details' }]}/>
    <h1>{status === 'loading' ? 'Loading offer...' : status === 'missing' ? 'Offer Not Found' : 'Offers Temporarily Unavailable'}</h1>
    <p>{status === 'missing' ? 'This offer is not publicly available.' : status === 'unavailable' ? 'Current offers are temporarily unavailable. Please contact G.K Traders Paints for available promotions.' : 'Checking the published offer.'}</p>
    {status === 'unavailable' && <button type="button" className="pill outlined" onClick={() => setRetry(value => value + 1)}>Try again</button>}
    <Link className="pill outlined" to="/offers"><ArrowLeft size={17}/> All offers</Link></main>
  const current = offerStatus(offer, now)
  const publicUrl = publicOfferUrl(offer.slug, business.siteUrl)
  const enquiry = new URLSearchParams({ offerId: offer.id, offerTitle: offer.title,
    ...(offer.product && { offerProduct: offer.product.name }), ...(offer.brand && { offerBrand: offer.brand.name }),
    ...(offer.couponCode && current === 'active' && { offerCoupon: offer.couponCode }),
    offerValidity: offerDate(offer.endsAt) })
  async function copyCoupon() {
    if (current !== 'active' || !offer.couponCode) return
    try { await navigator.clipboard.writeText(offer.couponCode); setFeedback('Coupon code copied. This does not redeem the offer.') }
    catch { setFeedback('Could not copy the coupon code.') }
  }
  async function share() {
    if (!publicUrl) { setFeedback('Public sharing is unavailable until the store website URL is configured.'); return }
    try { if (navigator.share) await navigator.share({ title: offer.title, url: publicUrl })
      else { await navigator.clipboard.writeText(publicUrl); setFeedback('Offer link copied.') } }
    catch { setFeedback('Sharing was cancelled or unavailable.') }
  }
  return <div className="offer-detail-page"><div className="wrap offer-detail-breadcrumb"><Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Offers', to: '/offers' }, { label: offer.title }]}/></div>
    <main className="wrap offer-detail-grid"><div className="offer-detail-art">{offer.image ? <img src={offer.image} alt=""/> : <div className="offer-art" aria-hidden="true"><i/><i/><i/><span>GK</span></div>}</div>
      <div className="offer-detail-copy"><p className="eyebrow">{offerTypes[offer.type] || 'Paint offer'}</p><h1>{offer.title}</h1><span className={'offer-status offer-status-' + current}>{current}</span>
        <p className="offer-detail-lede">{offer.description}</p>{discountText(offer) && <strong className="offer-detail-discount">{discountText(offer)}</strong>}
        <dl className="offer-detail-facts"><div><dt>Offer reference</dt><dd>{offer.id}</dd></div><div><dt>Valid from</dt><dd>{offerDate(offer.startsAt)}</dd></div><div><dt>Valid until</dt><dd>{offerDate(offer.endsAt)}</dd></div>
          {offer.minimumPurchaseInr && <div><dt>Minimum purchase</dt><dd>₹{offer.minimumPurchaseInr}</dd></div>}{offer.maximumDiscountInr && <div><dt>Maximum discount</dt><dd>₹{offer.maximumDiscountInr}</dd></div>}
          {offer.availabilityConditions && <div><dt>Availability</dt><dd>{offer.availabilityConditions}</dd></div>}</dl>
        {current === 'active' && offer.endsAt && <OfferCountdown end={offer.endsAt} now={now}/>}
        {offer.couponCode && current === 'active' && <div className="offer-coupon"><p className="eyebrow">Verified coupon code</p><strong>{offer.couponCode}</strong><button type="button" onClick={copyCoupon}><Copy size={17}/>Copy code</button><small>Copying a code does not redeem an offer. Eligibility and validity still apply.</small></div>}
        {offer.couponCode && current !== 'active' && <p>Coupon copying is unavailable for {current} offers.</p>}
        <div className="offer-detail-actions"><Link className="pill primary" to={'/contact?' + enquiry}>Enquire About This Offer</Link><button type="button" className="pill outlined" onClick={share}><Share2 size={17}/> Share Offer</button>
          {publicUrl && business.whatsappEnabled !== false && business.whatsapp && <a className="pill outlined" href={'https://wa.me/' + business.whatsapp + '?text=' + encodeURIComponent(offer.title + ' ' + publicUrl)} target="_blank" rel="noopener noreferrer">Share via WhatsApp</a>}</div>
        {feedback && <p role="status">{feedback}</p>}
      </div></main>
    <section className="wrap offer-detail-more"><h2>Offer details</h2><div className="offer-detail-panels">
      {offer.eligibility && <article><h3>Eligibility</h3><p>{offer.eligibility}</p></article>}
      {offer.redemptionInstructions && <article><h3>How to use this offer</h3><p>{offer.redemptionInstructions}</p></article>}
      {offer.exclusions && <article><h3>Exclusions</h3><p>{offer.exclusions}</p></article>}
      {offer.terms && <article><h3>Terms and conditions</h3><p>{offer.terms}</p></article>}
      {offer.brands?.length > 0 && <article><h3>Eligible brands</h3><ul>{offer.brands.map(brand => <li key={brand.slug}><Link to={'/products?brand=' + encodeURIComponent(brand.name)}>{brand.name}</Link></li>)}</ul></article>}
      {offer.categories?.length > 0 && <article><h3>Eligible categories</h3><ul>{offer.categories.map(category => <li key={category.slug}><Link to={'/categories/' + category.slug}>{category.name}</Link></li>)}</ul></article>}
    </div></section>
    <section className="wrap offer-detail-products"><h2>Applicable products</h2>{products.length ? <div className="offer-product-links">{products.map(product => <Link key={product.slug} to={'/products/' + product.slug}><strong>{product.name}</strong><span>{product.brand} · {product.category}</span></Link>)}</div> : <p>No individual published products are linked to this offer. Check the eligibility and ask the store for details.</p>}
      <div className="offer-detail-next"><Link className="pill outlined" to={'/calculator?offer=' + encodeURIComponent(offer.slug)}>Open Paint Calculator</Link><Link className="pill outlined" to="/offers">Explore All Offers</Link></div></section>
  </div>
}

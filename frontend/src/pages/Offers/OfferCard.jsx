import { useState } from 'react'
import { Heart, Share2, ArrowUpRight, Copy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useBusiness } from '../../context/Business'
import { discountText, offerDate, offerStatus, offerTypes, publicOfferUrl, remainingParts } from './offerUtils'

export function OfferCountdown({ end, now }) {
  const parts = remainingParts(end, now)
  if (!parts.some(Boolean)) return null
  return <div className="offer-countdown" aria-label="Time remaining">
    {['Days','Hours','Minutes','Seconds'].map((label, index) => <span key={label}><strong>{String(parts[index]).padStart(2, '0')}</strong><small>{label}</small></span>)}
  </div>
}

export default function OfferCard({ offer, saved, onSave, now, featured = false }) {
  const [feedback, setFeedback] = useState('')
  const { business } = useBusiness()
  const status = offerStatus(offer, now)
  const url = publicOfferUrl(offer.slug, business.siteUrl)
  async function share() {
    if (!url) { setFeedback('Public sharing is unavailable until the store website URL is configured.'); return }
    try {
      if (navigator.share) await navigator.share({ title: offer.title, url })
      else { await navigator.clipboard.writeText(url); setFeedback('Offer link copied.') }
    } catch { setFeedback('Sharing was cancelled or unavailable.') }
  }
  const enquiry = new URLSearchParams({ offerId: offer.id, offerTitle: offer.title,
    ...(offer.product && { offerProduct: offer.product.name }), ...(offer.brand && { offerBrand: offer.brand.name }),
    ...(offer.couponCode && status === 'active' && { offerCoupon: offer.couponCode }),
    ...(offer.endsAt && { offerValidity: offerDate(offer.endsAt) }) })
  return <article className={'offer-card ' + (featured ? 'is-featured ' : '') + 'offer-status-' + status}>
    <div className="offer-card-art">{offer.image ? <img src={offer.image} alt="" loading="lazy" /> : <div className="offer-art" aria-hidden="true"><i/><i/><i/><span>GK</span></div>}
      <span className="offer-status">{status}</span></div>
    <div className="offer-card-body"><p className="eyebrow">{offerTypes[offer.type] || 'Paint offer'}</p><h3>{offer.title}</h3>
      <p>{offer.description}</p>{discountText(offer) && <strong className="offer-discount">{discountText(offer)}</strong>}
      <div className="offer-meta">{offer.brand && <span>{offer.brand.name}</span>}{offer.category && <span>{offer.category.name}</span>}{offer.product && <span>{offer.product.name}</span>}</div>
      <p className="offer-validity">Valid {offerDate(offer.startsAt)} to {offerDate(offer.endsAt)}</p>
      {status === 'active' && offer.endsAt && <OfferCountdown end={offer.endsAt} now={now} />}
      {status === 'active' && offer.couponCode && <p className="offer-card-code">Verified code: <strong>{offer.couponCode}</strong></p>}
      {offer.eligibility && <p className="offer-eligibility">{offer.eligibility}</p>}
      {featured && offer.terms && <p className="offer-eligibility">Terms: {offer.terms}</p>}
      <div className="offer-card-actions"><Link className="pill dark" to={'/offers/' + encodeURIComponent(offer.slug)}>View Offer <ArrowUpRight size={16}/></Link>
        <Link className="offer-enquire" to={'/contact?' + enquiry}>Enquire Now</Link></div>
      <div className="offer-card-tools"><button type="button" aria-label={saved ? 'Remove saved offer' : 'Save offer'} aria-pressed={saved} onClick={() => onSave(offer.slug)}><Heart size={18}/>{saved ? 'Saved' : 'Save'}</button>
        <button type="button" onClick={share}><Share2 size={18}/>Share</button>{url && <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(url); setFeedback('Offer link copied.') } catch { setFeedback('Could not copy the offer link.') } }}><Copy size={17}/>Copy link</button>}</div>
      {feedback && <p className="offer-feedback" role="status">{feedback}</p>}
    </div>
  </article>
}

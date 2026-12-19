import { ArrowUpRight, Clock3, Mail, MapPin, Phone } from 'lucide-react'
import { useBusiness } from '../../context/Business'
import { WhatsApp } from './Contacts'
import { mapsUrl } from '../../utils/businessContact'

const socialIcons = { instagram: ArrowUpRight, facebook: ArrowUpRight, youtube: ArrowUpRight }

function safeEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? value.trim() : ''
}

export default function BusinessInformation() {
  const state = useBusiness()
  const business = state?.business || {}
  const socials = Object.keys(socialIcons).filter(site => business[site])
  const mapLink = mapsUrl(business.mapsUrl)
  const email = safeEmail(business.email)
  const hasDetails = business.phone || business.secondaryPhone || business.whatsapp || business.hours || business.location || email || socials.length

  return <section className="about-business" id="public-business-details" aria-labelledby="about-business-title">
    <div className="wrap">
      <div className="about-business-heading">
        <div><p className="eyebrow">Public store information</p><h2 id="about-business-title">Here when you need a next step.</h2></div>
        <p>Only verified public contact details configured for the store are shown.</p>
      </div>
      {hasDetails ? <div className="about-business-details">
        {business.name && <div className="about-business-detail"><span><small>Store</small><strong>{business.name}</strong>{business.tagline && <small>{business.tagline}</small>}</span></div>}
        {business.phone && <a className="about-business-detail" href={'tel:' + business.phone.replace(/[^\d+]/g, '')}>
          <Phone aria-hidden="true" /><span><small>Phone</small><strong>{business.phone}</strong></span><ArrowUpRight aria-hidden="true" />
        </a>}
        {business.secondaryPhone && <a className="about-business-detail" href={'tel:' + business.secondaryPhone.replace(/[^\d+]/g, '')}>
          <Phone aria-hidden="true" /><span><small>Alternative telephone</small><strong>{business.secondaryPhone}</strong></span><ArrowUpRight aria-hidden="true" />
        </a>}
        {email && <a className="about-business-detail" href={'mailto:' + email}>
          <Mail aria-hidden="true" /><span><small>Email</small><strong>{email}</strong></span><ArrowUpRight aria-hidden="true" />
        </a>}
        {business.hours && <div className="about-business-detail">
          <Clock3 aria-hidden="true" /><span><small>Opening hours</small><strong>{business.hours}</strong></span>
        </div>}
        {business.location && <div className="about-business-detail">
          <MapPin aria-hidden="true" /><span><small>Store location</small><strong>{business.location}</strong></span>
          {mapLink && <a className="about-map-link" href={mapLink} target="_blank" rel="noopener noreferrer" aria-label="Open store location in Google Maps"><ArrowUpRight aria-hidden="true" /></a>}
        </div>}
        <WhatsApp number={business.whatsapp} className="about-business-whatsapp" />
        {socials.length > 0 && <nav className="about-business-socials" aria-label="Store social media">
          {socials.map(site => {
            const Icon = socialIcons[site]
            return <a key={site} href={business[site]} target="_blank" rel="noopener noreferrer" aria-label={site}>
              <Icon aria-hidden="true" />{site}
            </a>
          })}
        </nav>}
        {business.brandStatement && <p className="about-business-empty">{business.brandStatement}</p>}
      </div> : <p className="about-business-empty" role={state?.status === 'error' ? 'status' : undefined}>
        Verified store contact details will appear here when they are available.
      </p>}
    </div>
  </section>
}

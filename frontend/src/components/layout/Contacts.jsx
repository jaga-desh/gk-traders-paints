import { Clock3, MapPin, Phone } from 'lucide-react'
import { useBusiness } from '../../context/Business'
import { generalMessage, normalizePhone, whatsappUrl } from '../../utils/businessContact'

export function WhatsApp({ number, message, compact = false, className = '' }) {
  const href = whatsappUrl(number, message || generalMessage)
  if (!normalizePhone(number) || !href) return null
  return <a className={'whatsapp ' + className} href={href}
    aria-label="WhatsApp enquiry" title={compact ? 'Chat with us on WhatsApp' : undefined} rel="noopener noreferrer" target="_blank">
    <svg className="whatsapp-mark" viewBox="0 0 32 32" aria-hidden="true">
      <path fill="currentColor" d="M16 3.1A12.8 12.8 0 0 0 5.05 22.55L3.2 29l6.65-1.74A12.9 12.9 0 1 0 16 3.1Zm0 23.4a10.5 10.5 0 0 1-5.34-1.46l-.38-.23-3.95 1.04 1.05-3.84-.25-.4A10.5 10.5 0 1 1 16 26.5Zm5.77-7.86c-.32-.16-1.9-.94-2.2-1.05-.29-.11-.51-.16-.72.16-.22.33-.83 1.05-1.02 1.27-.19.21-.37.24-.7.08-.32-.16-1.36-.5-2.6-1.58-.96-.85-1.61-1.9-1.8-2.22-.19-.33-.02-.5.14-.66.14-.14.33-.38.49-.57.16-.2.21-.33.32-.54.11-.22.06-.41-.02-.57-.08-.16-.72-1.74-.99-2.38-.26-.63-.53-.54-.72-.55h-.62c-.22 0-.57.08-.86.4-.3.32-1.13 1.1-1.13 2.68s1.16 3.1 1.32 3.32c.16.21 2.28 3.48 5.52 4.88.77.33 1.37.53 1.84.68.77.24 1.47.2 2.02.12.62-.1 1.9-.78 2.17-1.53.27-.76.27-1.4.19-1.54-.08-.13-.3-.21-.62-.38Z"/>
    </svg>{!compact && 'WhatsApp'}
  </a>
}

export function Contacts({ bar = false }) {
  const { business: { phone, hours, location, whatsapp, whatsappEnabled = true, whatsappGeneralMessage }, status } = useBusiness()
  const openingHours = typeof hours === 'string' && !['', 'null', 'undefined'].includes(hours.trim().toLowerCase())
    ? hours.trim() : ''
  // Reserve the contact bar while settings load so the header does not jump.
  if (!phone && !openingHours && !location && !whatsapp && !(bar && status === 'loading')) return null
  return <div className={bar ? 'info-bar' : 'footer-contacts'}>
    <div className={bar ? 'wrap contacts' : 'contacts'}>
      {normalizePhone(phone) && <a href={'tel:+' + normalizePhone(phone)}><Phone size={15} />{phone}</a>}
      {openingHours && <span><Clock3 size={15} />{openingHours}</span>}
      {!bar && location && <span><MapPin size={15} />{location}</span>}
      {!bar && whatsappEnabled && <WhatsApp number={whatsapp} message={whatsappGeneralMessage} />}
    </div>
  </div>
}

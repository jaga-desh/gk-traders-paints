import { Clock3, MapPin, MessageCircle, Phone } from 'lucide-react'
import { useBusiness } from '../../context/Business'
import { whatsappLink } from '../../utils/navigation'
import { normalizePhone } from '../../utils/businessContact'

export function WhatsApp({ number, compact = false, className = '' }) {
  if (!normalizePhone(number)) return null
  return <a className={'whatsapp ' + className} href={whatsappLink(number)}
    aria-label="WhatsApp enquiry" rel="noopener noreferrer" target="_blank">
    <MessageCircle size={compact ? 22 : 17} aria-hidden="true" />{!compact && 'WhatsApp'}
  </a>
}

export function Contacts({ bar = false }) {
  const { business: { phone, hours, location, whatsapp } } = useBusiness()
  if (!phone && !hours && !location && !whatsapp) return null
  return <div className={bar ? 'info-bar' : 'footer-contacts'}>
    <div className={bar ? 'wrap contacts' : 'contacts'}>
      {normalizePhone(phone) && <a href={'tel:+' + normalizePhone(phone)}><Phone size={15} />{phone}</a>}
      {hours && <span><Clock3 size={15} />{hours}</span>}
      {location && <span><MapPin size={15} />{location}</span>}
      <WhatsApp number={whatsapp} />
    </div>
  </div>
}

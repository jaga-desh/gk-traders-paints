import { lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Clock3, Mail, MapPin, MessageCircle, Phone, Send, Sparkles } from 'lucide-react'
import SceneContainer from '../../components/three/SceneContainer'
import SceneFallback from '../../components/three/fallbacks/SceneFallback'
import { useBusiness } from '../../context/Business'
import { request } from '../../services/api'
import { mapsUrl, normalizePhone, openNow, whatsappUrl } from '../../utils/businessContact'
import { readHandoff } from './handoff'
import './contact.css'
import './contact-refinements.css'

const ContactScene = lazy(() => import('../../components/three/scenes/ContactScene'))
const enquiryTypes = [
  ['general','General enquiry'], ['product','Product information'], ['quotation','Paint quotation'],
  ['colour','Colour selection assistance'], ['calculator','Paint calculator estimate'],
  ['offer','Offer enquiry'], ['waterproofing','Waterproofing enquiry'], ['bulk','Bulk purchase enquiry'],
  ['painter','Painter service enquiry'], ['other','Other enquiry']
]
const questions = [
  ['How can I enquire about a paint product?', 'Open a product page and choose Enquire Now. Review the product context, add your question and submit the form.'],
  ['How can I estimate the amount of paint required?', 'Use the Paint Calculator to prepare an indicative estimate, then bring it into an enquiry for confirmation.'],
  ['Can I explore colours online?', 'Yes. The Colour Gallery offers illustrative digital previews and selected verified manufacturer shades when available.'],
  ['Are digital colour previews exact?', 'No. Screen colour is an approximation. Confirm with an approved physical sample before choosing paint.'],
  ['How can I contact the store?', 'Use this form or one of the verified phone, email or WhatsApp options shown above.'],
  ['How can I enquire about an available offer?', 'Open a published offer, review its terms and choose Enquire About This Offer. Eligibility and availability must be confirmed.'],
  ['Can I save my paint estimate?', 'Yes. The calculator can save estimates on this device and export them for your own records.']
]
const emptyForm = { name:'', contactMethod:'phone', phone:'', email:'', alternativeContact:'', preferredContactTime:'', projectDetails:'', website:'' }
const emptyProject = { productName:'', brand:'', category:'', colourName:'', colourHex:'', paintLitres:'', primerLitres:'', budget:'' }

function BusinessHours({ business }) {
  const hours = business.openingHours
  const isOpen = openNow(hours, new Date(), business.timezone || 'Asia/Kolkata', business.specialHours)
  return <div className="contact-hours">
    <div className="contact-hours-head"><Clock3 aria-hidden="true" /><div><h3>Business hours</h3><p>{business.timezone || 'Asia/Kolkata'} timezone</p></div>
      {isOpen !== null && <strong className={isOpen ? 'contact-open' : 'contact-closed'}>{isOpen ? 'Open now' : 'Closed now'}</strong>}</div>
    {hours ? <dl>{Object.entries(hours).map(([day, value]) => <div key={day}><dt>{day}</dt><dd>{value.closed ? 'Closed' : `${value.open}–${value.close}${value.breaks?.length ? ' · break ' + value.breaks.map(item => `${item.start}–${item.end}`).join(', ') : ''}`}</dd></div>)}</dl>
      : business.hours ? <p>{business.hours}</p> : <p>Verified opening hours have not been published yet.</p>}
    {business.specialHours && Object.keys(business.specialHours).length > 0 && <div className="contact-special-hours"><strong>Special holiday hours</strong><ul>{Object.entries(business.specialHours).map(([date,value]) => <li key={date}>{date}: {value.closed ? 'Closed' : `${value.open}–${value.close}`}</li>)}</ul></div>}
  </div>
}

function ContactCards({ business }) {
  const phone = normalizePhone(business.phone)
  const second = normalizePhone(business.secondaryPhone)
  const whatsApp = business.whatsappEnabled !== false ? whatsappUrl(business.whatsapp, business.whatsappGeneralMessage) : ''
  const email = typeof business.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(business.email) ? business.email : ''
  const address = [business.addressLine, business.locality, business.city, business.district, business.state, business.postalCode, business.country].filter(Boolean).join(', ') || business.location
  const map = mapsUrl(business.mapsUrl)
  const cards = [
    phone && { label:'Call the store', value:business.phone, href:`tel:+${phone}`, icon:Phone, className:'mint' },
    second && { label:'Alternative telephone', value:business.secondaryPhone, href:`tel:+${second}`, icon:Phone, className:'blue' },
    whatsApp && { label:'WhatsApp', value:'Review a message in WhatsApp', href:whatsApp, icon:MessageCircle, className:'peach', external:true },
    email && { label:'Email the store', value:email, href:`mailto:${email}?subject=${encodeURIComponent('Paint enquiry')}`, icon:Mail, className:'blue' },
    address && { label:'Store address', value:address, icon:MapPin, className:'peach' },
    map && { label:'Google Maps directions', value:'Open verified store location', href:map, icon:MapPin, className:'mint', external:true }
  ].filter(Boolean)
  return <section className="contact-info wrap" aria-labelledby="contact-info-title"><div className="contact-section-head"><p className="eyebrow">Ways to connect</p><h2 id="contact-info-title">Choose the next step that suits you.</h2><p>Only configured public store details appear here.</p></div>
    {cards.length ? <div className="contact-card-grid">{cards.map(({label,value,href,icon:Icon,className,external}) => {
      const content = <><Icon aria-hidden="true" /><span><small>{label}</small><strong>{value}</strong></span>{href && <ArrowRight aria-hidden="true" />}</>
      return href ? <a key={label} className={`contact-info-card ${className}`} href={href} {...(external && {target:'_blank',rel:'noopener noreferrer'})}>{content}</a>
        : <div key={label} className={`contact-info-card ${className}`}>{content}</div>
    })}</div> : <p className="contact-neutral">Verified store phone, email, WhatsApp and address details will appear here when configured. You can prepare an enquiry below.</p>}
    <BusinessHours business={business} />
  </section>
}

function ContextCard({ title, context, onRemove, children }) {
  if (!context) return null
  return <details className="contact-context" open><summary><strong>{title}</strong><span>Review details</span></summary><div className="contact-context-body">{children}<button type="button" onClick={onRemove}>Remove {title.toLowerCase()}</button></div></details>
}

function Location({ business }) {
  const map = mapsUrl(business.mapsUrl)
  const embed = mapsUrl(business.mapsEmbedUrl, true)
  const [loaded, setLoaded] = useState(false)
  return <section className="contact-location" aria-labelledby="contact-location-title"><div className="wrap contact-location-grid"><div><p className="eyebrow">Find the store</p><h2 id="contact-location-title">Directions when you need them.</h2>
    <p>{business.location || [business.addressLine,business.locality,business.city,business.state,business.postalCode].filter(Boolean).join(', ') || 'The verified store location has not been published yet.'}</p>
    {map && <div className="contact-map-actions"><a className="pill primary" href={map} target="_blank" rel="noopener noreferrer">Open in Google Maps <ArrowRight size={17}/></a><a className="pill outlined" href={map} target="_blank" rel="noopener noreferrer">Get Directions</a></div>}
    <small>Directions open only when you choose the link. We do not request your location automatically.</small></div>
    <div className="contact-map-frame">{embed ? <><iframe title="Verified G.K Traders Paints store location on Google Maps" src={embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" onLoad={() => setLoaded(true)} />{!loaded && <span role="status">Loading verified store map…</span>}</>
      : <div className="contact-map-empty"><MapPin aria-hidden="true" /><strong>Map unavailable</strong><p>A verified Google Maps embed has not been configured.</p></div>}</div></div></section>
}

export default function Contact() {
  const [params] = useSearchParams()
  const initial = useMemo(() => readHandoff(params, globalThis.sessionStorage), [params])
  const { business } = useBusiness()
  const [contexts, setContexts] = useState({ product: initial.product, colour: initial.colour, estimate: initial.estimate, offer: initial.offer })
  const [form, setForm] = useState(emptyForm)
  const [project, setProject] = useState(emptyProject)
  const [type, setType] = useState(initial.type)
  const [message, setMessage] = useState(initial.message)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [confirmation, setConfirmation] = useState(null)
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID())
  const formRef = useRef(null)
  const busy = useRef(false)
  useEffect(() => {
    const previous = document.title
    const meta = document.querySelector('meta[name="description"]')
    const prior = meta?.content
    document.title = 'Contact Us | G.K Traders Paints'
    if (meta) meta.content = 'Contact G.K Traders Paints for product information, colour guidance, paint estimates and enquiries. Verified contact options appear when configured.'
    return () => { document.title = previous; if (meta) meta.content = prior }
  }, [])
  const update = (key, value) => { setForm(current => ({ ...current, [key]:value })); setErrors(current => ({ ...current, [key]:undefined })); setRequestKey(crypto.randomUUID()) }
  const updateProject = (key, value) => { setProject(current => ({ ...current, [key]:value })); setErrors(current => ({ ...current, [key]:undefined })); setRequestKey(crypto.randomUUID()) }
  const changeContext = (key, value) => { setContexts(current => ({ ...current, [key]:value })); setRequestKey(crypto.randomUUID()) }
  const changeMessage = value => { setMessage(value); setErrors(current => ({ ...current, message:undefined })); setRequestKey(crypto.randomUUID()) }
  function validate() {
    const invalid = {}
    if (form.name.trim().length < 2 || form.name.trim().length > 120) invalid.name = 'Enter your name (2–120 characters).'
    if (!['phone','email','whatsapp'].includes(form.contactMethod)) invalid.contactMethod = 'Choose a contact method.'
    if (form.contactMethod === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) invalid.email = 'Enter a valid email address.'
    } else if (!normalizePhone(form.phone)) invalid.phone = 'Enter a valid phone number with country code when outside India.'
    if (!message.trim() || message.trim().length > 2000) invalid.message = 'Enter an enquiry message of up to 2,000 characters.'
    if (form.projectDetails.length > 2000) invalid.projectDetails = 'Keep project details within 2,000 characters.'
    if (contexts.colour?.hex && !/^#[0-9a-f]{6}$/i.test(contexts.colour.hex)) invalid.colourHex = 'Enter a six-digit HEX colour.'
    if (project.colourHex && !/^#[0-9a-f]{6}$/i.test(project.colourHex)) invalid.projectColourHex = 'Enter a six-digit HEX colour.'
    for (const key of ['paintLitres','primerLitres','budget']) {
      if (project[key] && (!Number.isFinite(Number(project[key])) || Number(project[key]) < 0 || Number(project[key]) > (key === 'budget' ? 100_000_000 : 1_000_000))) invalid[key] = 'Enter a valid non-negative number.'
    }
    if (contexts.offer?.id && !/^[1-9]\d{0,19}$/.test(contexts.offer.id)) invalid.offerId = 'Enter a valid offer reference ID.'
    if (contexts.product?.id && !/^[1-9]\d{0,19}$/.test(contexts.product.id)) invalid.productId = 'Enter a valid product reference ID.'
    return invalid
  }
  async function submit(event) {
    event.preventDefault()
    if (busy.current) return
    const invalid = validate()
    setErrors(invalid)
    if (Object.keys(invalid).length) { requestAnimationFrame(() => formRef.current?.querySelector('[data-invalid="true"]')?.focus()); return }
    busy.current = true
    setStatus('sending')
    try {
      const projectData = Object.fromEntries(Object.entries(project).filter(([,value]) => value !== '').map(([key,value]) =>
        [key, ['paintLitres','primerLitres','budget'].includes(key) ? Number(value) : value.trim()]))
      const data = await request('/enquiries', { data: {
        requestKey, name:form.name.trim(), contactMethod:form.contactMethod,
        ...(form.phone.trim() && {phone:form.phone.trim()}), ...(form.email.trim() && {email:form.email.trim()}),
        ...(form.alternativeContact.trim() && {alternativeContact:form.alternativeContact.trim()}),
        ...(form.preferredContactTime.trim() && {preferredContactTime:form.preferredContactTime.trim()}),
        type, message:message.trim(), ...(form.projectDetails.trim() && {projectDetails:form.projectDetails.trim()}),
        ...(Object.keys(projectData).length && {project:projectData}),
        ...(contexts.product && {product:contexts.product}), ...(contexts.colour && {colour:contexts.colour}),
        ...(contexts.estimate && {estimate:contexts.estimate}), ...(contexts.offer && {offer:contexts.offer}),
        website: form.website
      } })
      setConfirmation(data)
      setStatus('success')
    } catch (error) {
      setStatus(error.status === 503 || !error.status ? 'unavailable' : 'error')
    } finally { busy.current = false }
  }
  const whatsAppMessage = message.trim() || 'Hello G.K Traders Paints, I would like to enquire about your paint products.'
  const whatsApp = business.whatsappEnabled !== false ? whatsappUrl(business.whatsapp, whatsAppMessage) : ''
  const draftLabel = contexts.estimate ? 'Edit your estimate enquiry draft' : contexts.offer ? 'Edit your offer enquiry draft' : contexts.product ? 'Edit your enquiry draft' : contexts.colour ? 'Edit your colour enquiry draft' : 'Enquiry message'
  function reset() {
    if ((form.name || form.phone || form.email || message) && !window.confirm('Clear this enquiry draft?')) return
    setForm(emptyForm); setProject(emptyProject); setContexts({product:null,colour:null,estimate:null,offer:null}); setType('general'); setMessage(''); setErrors({}); setStatus('idle'); setRequestKey(crypto.randomUUID())
  }
  return <div className="contact-page">
    <section className="contact-hero"><div className="wrap contact-hero-grid"><div className="contact-hero-copy"><nav aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>Contact</span></nav><p className="eyebrow">LET&apos;S CONNECT</p><h1>Let&apos;s Bring Your Ideas to Life.</h1><p>Connect with G.K Traders Paints for product enquiries, colour guidance and assistance with your next painting project.</p><div className="contact-hero-actions"><a className="pill primary" href="#enquiry-form">Send an Enquiry <ArrowRight size={18}/></a><Link className="pill outlined" to="/products">Explore Paint Products</Link></div></div>
      <div className="contact-hero-art"><SceneContainer scene={ContactScene} label="Interactive paint buckets, brushes, roller and colourful message motifs" studio="pastel" size={[5.4,5.2]} quality="auto" fallback={<SceneFallback subject="can" />} /><span className="contact-bubble bubble-one" aria-hidden="true">hello!</span><span className="contact-bubble bubble-two" aria-hidden="true"><Sparkles size={24}/></span></div></div></section>
    <ContactCards business={business} />
    <section className="contact-form-section" id="enquiry-form"><div className="wrap contact-form-grid"><div className="contact-form-intro"><p className="eyebrow">Tell us what you need</p><h2>Start a useful conversation.</h2><p>Share the details that matter to your project. A submitted enquiry is received only after the service confirms it was saved.</p><div className="contact-form-doodle" aria-hidden="true"><MessageCircle/><span>Colour ideas<br/>start here</span></div></div>
    <div className="contact-form-card">{status === 'success' && confirmation ? <div className="contact-success" role="status"><span>✓</span><h2>Thank you for contacting G.K Traders Paints.</h2><p>Your {enquiryTypes.find(([key]) => key === confirmation.type)?.[1].toLowerCase() || 'enquiry'} was received.</p><p>Enquiry reference: <strong>{confirmation.reference}</strong></p>{confirmation.offerStatus === 'expired' && <p>The referenced offer has expired. The store must confirm any current options.</p>}<div><Link to="/products">Continue browsing products</Link><Link to="/colours">Explore colours</Link><Link to="/">Return to homepage</Link></div></div> : <form className="contact-form" ref={formRef} onSubmit={submit} noValidate>
      <div className="contact-form-heading"><h3>Your enquiry</h3><button type="button" onClick={reset}>Reset form</button></div>
      <div className="contact-fields"><label>Customer name <em>*</em><input autoComplete="name" value={form.name} maxLength="120" onChange={e => update('name',e.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'contact-name-error' : undefined} data-invalid={Boolean(errors.name)} placeholder="Your full name" /></label>{errors.name && <small id="contact-name-error" className="contact-field-error">{errors.name}</small>}
      <label>Preferred contact method <em>*</em><select value={form.contactMethod} onChange={e => update('contactMethod',e.target.value)}><option value="phone">Phone call</option><option value="email">Email</option>{business.whatsappEnabled !== false && <option value="whatsapp">WhatsApp</option>}</select></label>
      {form.contactMethod === 'email' ? <><label>Email address <em>*</em><input type="email" autoComplete="email" value={form.email} maxLength="254" onChange={e => update('email',e.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'contact-email-error' : undefined} data-invalid={Boolean(errors.email)} placeholder="you@example.com" /></label>{errors.email && <small id="contact-email-error" className="contact-field-error">{errors.email}</small>}</>
        : <><label>Phone number <em>*</em><input type="tel" autoComplete="tel" value={form.phone} maxLength="25" onChange={e => update('phone',e.target.value)} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'contact-phone-error' : undefined} data-invalid={Boolean(errors.phone)} placeholder="+91 98765 43210" /></label>{errors.phone && <small id="contact-phone-error" className="contact-field-error">{errors.phone}</small>}</>}
      <label>Enquiry type <em>*</em><select value={type} onChange={e => { setType(e.target.value); setRequestKey(crypto.randomUUID()) }}>{enquiryTypes.map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      {type === 'painter' && <p className="contact-hint">Painter booking is in development. This form sends a service enquiry, not a confirmed appointment.</p>}
      {type !== 'general' && <details className="contact-extra" open><summary>Optional project information</summary><div>
        {['product','quotation','waterproofing','bulk','calculator'].includes(type) && <><label>Product name<input value={project.productName} maxLength="180" onChange={e => updateProject('productName',e.target.value)} placeholder="If known" /></label><label>Brand<input value={project.brand} maxLength="140" onChange={e => updateProject('brand',e.target.value)} /></label><label>Paint category<input value={project.category} maxLength="140" onChange={e => updateProject('category',e.target.value)} /></label></>}
        {['quotation','calculator','bulk','waterproofing'].includes(type) && <><label>Estimated paint quantity (litres)<input type="number" min="0" max="1000000" step="any" value={project.paintLitres} onChange={e => updateProject('paintLitres',e.target.value)} data-invalid={Boolean(errors.paintLitres)} /></label>{errors.paintLitres && <small className="contact-field-error">{errors.paintLitres}</small>}<label>Estimated primer quantity (litres)<input type="number" min="0" max="1000000" step="any" value={project.primerLitres} onChange={e => updateProject('primerLitres',e.target.value)} data-invalid={Boolean(errors.primerLitres)} /></label>{errors.primerLitres && <small className="contact-field-error">{errors.primerLitres}</small>}<label>Estimated budget (₹)<input type="number" min="0" max="100000000" step="any" value={project.budget} onChange={e => updateProject('budget',e.target.value)} data-invalid={Boolean(errors.budget)} /></label>{errors.budget && <small className="contact-field-error">{errors.budget}</small>}</>}
        {type === 'colour' && <><label>Colour name<input value={project.colourName} maxLength="140" onChange={e => updateProject('colourName',e.target.value)} /></label><label>Colour HEX<input value={project.colourHex} maxLength="7" onChange={e => updateProject('colourHex',e.target.value)} placeholder="#AABBCC" data-invalid={Boolean(errors.projectColourHex)} /></label>{errors.projectColourHex && <small className="contact-field-error">{errors.projectColourHex}</small>}<small>Digital previews are approximate; confirm with a physical sample.</small></>}
        {type === 'product' && <><label>Product reference ID<input inputMode="numeric" value={contexts.product?.id || ''} maxLength="20" onChange={e => changeContext('product',e.target.value ? {...(contexts.product || {}),id:e.target.value} : null)} data-invalid={Boolean(errors.productId)} /></label>{errors.productId && <small className="contact-field-error">{errors.productId}</small>}</>}
        {type === 'offer' && <><label>Offer reference ID<input inputMode="numeric" value={contexts.offer?.id || ''} maxLength="20" onChange={e => changeContext('offer',e.target.value ? {...(contexts.offer || {}),id:e.target.value} : null)} data-invalid={Boolean(errors.offerId)} /></label>{errors.offerId && <small className="contact-field-error">{errors.offerId}</small>}</>}
        <label>Additional project details<textarea rows="3" value={form.projectDetails} maxLength="2000" onChange={e => update('projectDetails',e.target.value)} placeholder="Tell us anything else useful about your project." /></label>
      </div></details>}
      {type === 'colour' && contexts.colour && <label>Selected colour HEX<input value={contexts.colour.hex} maxLength="7" onChange={e => changeContext('colour',{...contexts.colour,hex:e.target.value})} data-invalid={Boolean(errors.colourHex)} aria-invalid={Boolean(errors.colourHex)} /></label>}
      {errors.colourHex && <small className="contact-field-error">{errors.colourHex}</small>}
      {contexts.product && <ContextCard title="Product enquiry context" context={contexts.product} onRemove={() => changeContext('product',null)}><h3>You are asking about {contexts.product.name || 'this product'}</h3><p>Reference {contexts.product.id}</p>{contexts.product.brand && <p>Brand: {contexts.product.brand}</p>}{contexts.product.category && <p>Category: {contexts.product.category}</p>}{contexts.product.size && <p>Pack: {contexts.product.size}</p>}{contexts.product.variant && <p>Variant: {contexts.product.variant}</p>}<small>Product identifiers are verified when submitted. Displayed details are a draft.</small></ContextCard>}
      {contexts.colour && <ContextCard title="Colour enquiry context" context={contexts.colour} onRemove={() => changeContext('colour',null)}><p><span className="contact-swatch" style={{background:contexts.colour.hex}} /> {contexts.colour.name || 'Selected colour'} · {contexts.colour.hex}</p>{contexts.colour.shadeCode && <p>Manufacturer shade reference: {contexts.colour.shadeCode}</p>}<small>Digital colour is an approximation. Confirm with an approved physical sample.</small></ContextCard>}
      {contexts.estimate && <ContextCard title="Paint estimate enquiry context" context={contexts.estimate} onRemove={() => changeContext('estimate',null)}><h3>Get a Paint Quote for {contexts.estimate.name}</h3><p>{contexts.estimate.rooms ?? '—'} rooms · Net area: {contexts.estimate.netArea ?? '—'} · Paint: {contexts.estimate.paintLitres ?? '—'} L · Primer: {contexts.estimate.primerLitres ?? '—'} L</p><small>These are indicative customer assumptions, not a confirmed store quote.</small></ContextCard>}
      {contexts.offer && <ContextCard title="Offer enquiry context" context={contexts.offer} onRemove={() => changeContext('offer',null)}><p>{contexts.offer.title || 'Selected offer'} · Reference {contexts.offer.id}</p>{contexts.offer.product && <p>Product: {contexts.offer.product}</p>}{contexts.offer.brand && <p>Brand: {contexts.offer.brand}</p>}{contexts.offer.validity && <p>Validity shown: {contexts.offer.validity}</p>}<small>Availability and eligibility are checked by the store. No discount is promised.</small></ContextCard>}
      <label>{draftLabel} <em>*</em><textarea rows="6" value={message} maxLength="2000" onChange={e => changeMessage(e.target.value)} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'contact-message-error' : 'contact-message-count'} data-invalid={Boolean(errors.message)} placeholder="How can we help with your project?" /></label><small id="contact-message-count" className="contact-count">{message.length} / 2000 characters</small>{errors.message && <small id="contact-message-error" className="contact-field-error">{errors.message}</small>}
      <details className="contact-extra"><summary>Optional contact preferences</summary><div><label>Alternative contact information<input value={form.alternativeContact} maxLength="254" onChange={e => update('alternativeContact',e.target.value)} /></label><label>Preferred contact time<input value={form.preferredContactTime} maxLength="120" onChange={e => update('preferredContactTime',e.target.value)} placeholder="For example, weekday afternoon" /></label></div></details>
      <div className="contact-honeypot" aria-hidden="true"><label>Leave this field empty<input tabIndex="-1" autoComplete="off" value={form.website} onChange={e => update('website',e.target.value)} /></label></div>
      <p className="contact-privacy">We use these details to respond to your enquiry. This is separate from marketing consent. See our <Link to="/privacy">Privacy Policy</Link>.</p>
      {status === 'unavailable' && <p className="contact-submit-error" role="alert">Your enquiry could not be submitted because the service is temporarily unavailable. Please try again or use an available alternative contact method.</p>}
      {status === 'error' && <p className="contact-submit-error" role="alert">Your enquiry could not be submitted. Review the details and try again. Your draft is still here.</p>}
      <button className="pill primary contact-submit" type="submit" disabled={status === 'sending'}><Send size={17}/>{status === 'sending' ? 'Submitting…' : status === 'error' || status === 'unavailable' ? 'Retry submission' : 'Send an Enquiry'}</button>
      {whatsApp && <details className="contact-whatsapp-review" open><summary>Review WhatsApp message</summary><p>{whatsAppMessage}</p><a href={whatsApp} target="_blank" rel="noopener noreferrer">Continue in WhatsApp <ArrowRight size={16}/></a><small>Opening WhatsApp does not submit this form or send a message automatically.</small></details>}
    </div></form>}</div></div></section>
    <Location business={business} />
    <section className="contact-faq wrap" aria-labelledby="contact-faq-title"><p className="eyebrow">Helpful answers</p><h2 id="contact-faq-title">A few good places to begin.</h2><div>{questions.map(([question,answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></section>
  </div>
}

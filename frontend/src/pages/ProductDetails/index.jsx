import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, Heart, GitCompareArrows, Share2 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Breadcrumbs, CategoryArt, ErrorState, LoadingSkeleton, Modal } from '../../components/ui'
import { useCatalogue } from '../../context/Catalogue'
import { useBusiness } from '../../context/Business'
import { makeProductMessage, whatsappUrl } from '../../utils/businessContact'
import CompareDialog from '../../components/catalogue/CompareDialog'
import ProductCard from '../../components/catalogue/ProductCard'
import { request } from '../../services/api'
import { displaySpecification, formatRupees, productEnquiryUrl } from '../../utils/productCatalogue'
import './details.css'

const ProductViewer3D = lazy(() => import('../../components/three/models/ProductViewer3D'))
const specFields = [
  ['Product type', 'productType'], ['Base type', 'baseType'], ['Recommended coats', 'recommendedCoats'],
  ['Drying time', 'dryingTime'], ['Recoat interval', 'recoatInterval'], ['Dilution', 'dilution'],
  ['Indoor or outdoor', 'indoorOutdoor'], ['Storage', 'storage'], ['Shelf life', 'shelfLife']
]

function Gallery({ product, variantImage }) {
  const images = product.images?.length ? product.images : product.image ? [{ url: product.image, alt: product.imageAlt }] : []
  const [index, setIndex] = useState(0)
  const [broken, setBroken] = useState([])
  const [lightbox, setLightbox] = useState(false)
  const [model, setModel] = useState(false)
  const [zoom, setZoom] = useState(false)
  const active = variantImage ? { url: variantImage, alt: product.name } : images[index]
  const step = direction => setIndex(value => (value + direction + images.length) % images.length)
  const fallback = <div className="details-gallery-fallback"><CategoryArt slug={product.category.slug} /><span>Illustrative artwork · Product photo not provided</span></div>
  const picture = active && !broken.includes(active.url)
    ? <img className={zoom ? 'is-zoomed' : ''} src={active.url} alt={active.alt || product.name}
      onError={() => setBroken(value => [...value, active.url])} /> : fallback
  let touchStart = 0
  return <section className="details-gallery" aria-label="Product images" onTouchStart={event => { touchStart = event.touches[0].clientX }}
    onTouchEnd={event => { if (images.length > 1 && Math.abs(event.changedTouches[0].clientX - touchStart) > 40) step(event.changedTouches[0].clientX < touchStart ? 1 : -1) }}>
    <div className="details-gallery-main">{model && product.modelUrl ? <Suspense fallback={<LoadingSkeleton label="Loading approved 3D model" />}>
      <ProductViewer3D modelUrl={product.modelUrl} image={active?.url} alt={product.modelAlt || product.name + ' approved model'} />
    </Suspense> : picture}</div>
    <div className="details-gallery-controls">
      {product.modelUrl && <button type="button" aria-pressed={model} onClick={() => setModel(value => !value)}>{model ? 'View image' : 'View approved 3D model'}</button>}
      {!model && active && <><button type="button" onClick={() => setZoom(value => !value)}>{zoom ? 'Fit image' : 'Zoom image'}</button>
        <button type="button" onClick={() => setLightbox(true)}>Fullscreen image</button></>}
    </div>
    {images.length > 1 && <div className="details-thumbnails">{images.map((image, position) =>
      <button key={image.url} type="button" aria-label={'Show image ' + (position + 1)} aria-pressed={index === position && !variantImage}
        onClick={() => { setIndex(position); setZoom(false) }}><img src={image.url} alt="" /></button>)}</div>}
    <Modal label={product.name + ' image preview'} open={lightbox} onClose={() => setLightbox(false)} className="details-lightbox">
      <div className="details-lightbox-actions"><button type="button" data-initial-focus onClick={() => setLightbox(false)}>Close preview</button>
        {images.length > 1 && <><button type="button" onClick={() => step(-1)}>Previous</button><button type="button" onClick={() => step(1)}>Next</button></>}</div>
      <div tabIndex={0} onKeyDown={event => { if (event.key === 'ArrowRight') step(1); if (event.key === 'ArrowLeft') step(-1) }}>{picture}</div>
    </Modal>
  </section>
}

export default function ProductDetails() {
  const { slug } = useParams()
  const [state, setState] = useState({ status: 'loading', product: null, related: [] })
  const [attempt, setAttempt] = useState(0)
  const [size, setSize] = useState('')
  const [colour, setColour] = useState('')
  const [compareOpen, setCompareOpen] = useState(false)
  const [shareFeedback, setShareFeedback] = useState('')
  const [offers, setOffers] = useState([])
  const { favourites, compareIds, toggleFavourite, toggleCompare } = useCatalogue()
  const { business } = useBusiness()
  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading', product: null, related: [] })
    setSize(''); setColour('')
    request('/products/' + encodeURIComponent(slug), { signal: controller.signal }).then(async product => {
      if (controller.signal.aborted) return
      setState({ status: 'ready', product, related: [] })
      try {
        const related = await request('/products/' + encodeURIComponent(slug) + '/related', { signal: controller.signal })
        if (!controller.signal.aborted) setState({ status: 'ready', product, related })
      } catch { /* The product remains usable when optional related results fail. */ }
    }).catch(error => {
      if (!controller.signal.aborted) setState({ status: error.status === 404 ? 'missing' : error.status === 503 ? 'database' : 'network', product: null, related: [] })
    })
    return () => controller.abort()
  }, [slug, attempt])
  useEffect(() => {
    const controller = new AbortController()
    setOffers([])
    request('/offers?product=' + encodeURIComponent(slug) + '&status=active&pageSize=6', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setOffers(data.items || []) })
      .catch(() => {})
    return () => controller.abort()
  }, [slug])
  const { status, product, related } = state
  useEffect(() => {
    const previous = document.title
    if (product) document.title = product.name + ' | G.K Traders Paints'
    return () => { document.title = previous }
  }, [product])
  if (status === 'loading') return <main className="wrap details-state"><LoadingSkeleton label="Loading published product" /></main>
  if (status !== 'ready') return <main className="wrap details-state"><h1>{status === 'missing' ? 'Product Not Found' : 'Product Information Unavailable'}</h1>
    <p>{status === 'missing' ? 'This product is not available in the published catalogue.' : status === 'database' ? 'The store database is temporarily unavailable.' : 'The product request could not be completed.'}</p>
    <Link className="pill outlined" to="/products"><ArrowLeft size={17} /> Browse products</Link>
    {status !== 'missing' && <ErrorState onRetry={() => setAttempt(value => value + 1)}>Try loading this product again.</ErrorState>}</main>
  const sizes = [...new Set([...product.sizes || [], ...(product.variants || []).map(item => item.size)].filter(Boolean))]
  const colours = [...new Map((product.variants || []).filter(item => item.colour).map(item => [item.colour, item])).values()]
  const variant = product.variants?.find(item => (!size || item.size === size) && (!colour || item.colour === colour))
  const price = variant ? variant.priceInr : product.variants?.length ? null : product.priceInr
  const saved = favourites.includes(product.id), compared = compareIds.includes(product.id)
  const enquiry = productEnquiryUrl(product, { size, colour, variant: variant?.code })
  const whatsapp = business.whatsappEnabled !== false
    ? whatsappUrl(business.whatsapp, makeProductMessage(product, { size, colour }, business.whatsappProductMessage)) : ''
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: product.name, url: location.href })
      else { await navigator.clipboard.writeText(location.href); setShareFeedback('Product link copied.') }
    } catch { setShareFeedback('Sharing was cancelled or unavailable.') }
  }
  return <div className="details-page">
    <div className="wrap details-breadcrumb"><Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Products', to: '/products' }, { label: product.name }]} /></div>
    <main className="wrap details-hero"><Gallery key={product.id} product={product} variantImage={variant?.image} />
      <div className="details-copy"><p className="eyebrow">{product.brand.name} · {product.category.name}</p><h1>{product.name}</h1>
        <p className="details-lede">{product.description || 'No product description has been provided.'}</p>
        <div className="details-facts">{product.finish && <span>Finish: {product.finish}</span>}{product.surface && <span>Surface: {product.surface}</span>}{product.productCode && <span>Code: {product.productCode}</span>}</div>
        {sizes.length > 0 && <fieldset className="details-options"><legend>Packaging size</legend>{sizes.map(value => <button key={value} type="button" aria-pressed={size === value} onClick={() => setSize(value)}>{value}</button>)}</fieldset>}
        {colours.length > 0 && <fieldset className="details-options details-colours"><legend>Verified colours</legend>{colours.map(value => <button key={value.colour} type="button" aria-pressed={colour === value.colour} onClick={() => setColour(value.colour)}>
          {value.hex && <span style={{ background: value.hex }} aria-hidden="true" />}{value.colour}{value.shadeCode && <small>{value.shadeCode}</small>}</button>)}</fieldset>}
        {colours.length > 0 && <small>Digital colours are approximate. Check a physical sample before purchase.</small>}
        {colour && /^#[0-9a-f]{6}$/i.test(variant?.hex || '') && <Link className="text-link" to={'/colours?hex='+encodeURIComponent(variant.hex)}>Preview selected colour in studio</Link>}
        <p className="details-price">{price === null || price === undefined ? 'Price on enquiry' : formatRupees(price)}</p>
        {variant?.availability && <p>Availability: {variant.availability}</p>}
        <div className="details-actions"><Link className="pill primary" to={enquiry}>Enquire Now</Link>{whatsapp && <a className="pill outlined" href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp Enquiry</a>}</div>
        <div className="details-tools"><button type="button" aria-pressed={saved} onClick={() => toggleFavourite(product.id)}><Heart size={17} />{saved ? 'Saved' : 'Add to Favourites'}</button>
          <button type="button" aria-pressed={compared} disabled={compareIds.length >= 3 && !compared} onClick={() => toggleCompare(product.id)}><GitCompareArrows size={17} />{compared ? 'Remove from Compare' : 'Add to Compare'}</button>
          <button type="button" onClick={share}><Share2 size={17} />Share Product</button></div>
        {shareFeedback && <p role="status">{shareFeedback}</p>}{compareIds.length > 0 && <button type="button" className="text-link" onClick={() => setCompareOpen(true)}>Compare selected products ({compareIds.length})</button>}
      </div></main>
    <section className="wrap details-information"><h2>Know the details.</h2><div className="details-info-grid">
      <div>{[['Overview', product.description], ['Features', product.specifications?.features], ['Surface preparation', product.specifications?.surfacePreparation],
        ['Application instructions', product.specifications?.applicationInstructions], ['Safety and storage', product.specifications?.safety]].filter(([, value]) => value).map(([title, value]) =>
        <details key={title}><summary>{title}</summary><p>{value}</p></details>)}
        {product.documents?.length > 0 && <details><summary>Product documents</summary><ul>{product.documents.map(document =>
          <li key={document.url}><a href={document.url} target="_blank" rel="noopener noreferrer">{document.title} (PDF)</a></li>)}</ul></details>}</div>
      <div className="details-specs"><h3>Technical specifications</h3><dl>{[['Brand', product.brand.name], ['Category', product.category.name], ['Finish', product.finish],
        ['Surface', product.surface], ['Coverage', product.coverage], ['Application', product.application], ['Product code', product.productCode],
        ...specFields.map(([label, key]) => [label, product.specifications?.[key]])].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{displaySpecification(value)}</dd></div>)}</dl></div></div></section>
    <section className="wrap details-related"><p className="eyebrow">Continue exploring</p><h2>More from this range.</h2>
      {related.length ? <div className="details-related-grid">{related.map(item => <ProductCard key={item.id} product={item} />)}</div> : <p>No other published products are available in this range.</p>}
      <Link className="pill outlined" to={'/products?brand=' + encodeURIComponent(product.brand.name)}>Explore {product.brand.name} products</Link></section>
    {offers.length > 0 && <section className="wrap details-related" aria-labelledby="product-offers-title"><p className="eyebrow">Verified promotions</p><h2 id="product-offers-title">Offers linked to this product.</h2><p>Check eligibility and terms before purchase. Product prices and enquiries remain unchanged.</p><div className="details-related-grid">{offers.map(offer => <article className="home-item" key={offer.id}><h3>{offer.title}</h3><p>{offer.description}</p><Link to={'/offers/' + offer.slug}>View Offer</Link></article>)}</div></section>}
    <CompareDialog open={compareOpen} onClose={() => setCompareOpen(false)} />
  </div>
}


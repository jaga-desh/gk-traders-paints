import { lazy, useEffect, useRef, useState } from 'react'
import { ArrowRight, Heart, Search, SlidersHorizontal, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import SceneContainer from '../../components/three/SceneContainer'
import SceneFallback from '../../components/three/fallbacks/SceneFallback'
import { Breadcrumbs } from '../../components/ui'
import { request } from '../../services/api'
import { useBusiness } from '../../context/Business'
import { WhatsApp } from '../../components/layout/Contacts'
import OfferCard from './OfferCard'
import { favouritesKey, offerStatus, offerTypes, readOfferFavourites } from './offerUtils'
import './offers.css'

const OfferScene = lazy(() => import('../../components/three/scenes/OfferScene'))
const queryKeys = ['q','type','brand','category','status','featured','coupon','sort','page','discountUnit','minDiscount','maxDiscount']

export default function Offers() {
  const { business } = useBusiness()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') || '')
  const [state, setState] = useState({ status: 'loading', items: [], total: 0, facets: { types: [], brands: [], categories: [] } })
  const [featured, setFeatured] = useState({ status: 'loading', items: [] })
  const [saved, setSaved] = useState(() => readOfferFavourites(localStorage))
  const [savedItems, setSavedItems] = useState([])
  const [missingSaved, setMissingSaved] = useState([])
  const [unresolvedSaved, setUnresolvedSaved] = useState([])
  const [retry, setRetry] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterToggle = useRef(null)
  const expiredRef = useRef(new Set())
  const [confirmClear, setConfirmClear] = useState(false)
  const savedView = params.get('view') === 'saved'
  const query = params.toString()
  const queryRef = useRef(new URLSearchParams(query))
  useEffect(() => { queryRef.current = new URLSearchParams(query) }, [query])
  useEffect(() => {
    const previous = document.title
    const meta = document.querySelector('meta[name="description"]')
    const previousDescription = meta?.content
    document.title = 'Offers & Promotions | G.K Traders Paints'
    if (meta) meta.content = 'Explore verified G.K Traders Paints promotions, offer details and applicable paint products. Published offers appear when available.'
    return () => { document.title = previous; if (meta) meta.content = previousDescription }
  }, [])
  useEffect(() => {
    if (!filtersOpen) return
    const escape = event => { if (event.key === 'Escape') { setFiltersOpen(false); filterToggle.current?.focus() } }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [filtersOpen])
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  useEffect(() => {
    if (state.status !== 'ready' || (params.get('status') || 'active') !== 'active') return
    const newlyExpired = state.items.filter(item => offerStatus(item, now) === 'expired' && !expiredRef.current.has(item.slug))
    if (newlyExpired.length) {
      newlyExpired.forEach(item => expiredRef.current.add(item.slug))
      setRetry(value => value + 1)
    }
  }, [now, state, params])
  useEffect(() => { setSearch(params.get('q') || '') }, [params])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search === (params.get('q') || '')) return
      const next = new URLSearchParams(queryRef.current)
      if (search.trim()) next.set('q', search.trim().slice(0, 100)); else next.delete('q')
      next.delete('page'); queryRef.current = next; setParams(next, { replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, params, setParams])
  useEffect(() => {
    const controller = new AbortController()
    setState(previous => ({ ...previous, status: 'loading' }))
    const valid = new URLSearchParams()
    const current = new URLSearchParams(query)
    for (const key of queryKeys) if (current.has(key)) valid.set(key, current.get(key))
    request('/offers' + (valid.size ? '?' + valid : ''), { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setState({ ...data, status: 'ready' }) })
      .catch(error => { if (!controller.signal.aborted) setState(previous => ({ ...previous, status: error.status === 503 ? 'database' : 'error', items: [] })) })
    return () => controller.abort()
  }, [query, retry])
  useEffect(() => {
    const controller = new AbortController()
    request('/homepage/offers', { signal: controller.signal }).then(data => { if (!controller.signal.aborted) setFeatured(data) }).catch(() => { if (!controller.signal.aborted) setFeatured({ status: 'unavailable', items: [] }) })
    return () => controller.abort()
  }, [retry])
  useEffect(() => {
    if (!savedView || !saved.length) { setSavedItems([]); setMissingSaved([]); setUnresolvedSaved([]); return }
    const controller = new AbortController()
    Promise.all(saved.map(slug => request('/offers/' + encodeURIComponent(slug), { signal: controller.signal })
      .then(item => ({ slug, item })).catch(error => ({ slug, item: null, missing: error.status === 404 })))).then(results => {
      if (!controller.signal.aborted) { setSavedItems(results.filter(result => result.item).map(result => result.item));
        setMissingSaved(results.filter(result => result.missing).map(result => result.slug));
        setUnresolvedSaved(results.filter(result => !result.item && !result.missing).map(result => result.slug)) }
    })
    return () => controller.abort()
  }, [savedView, saved, retry])
  function update(key, value) {
    const next = new URLSearchParams(queryRef.current)
    if (value) next.set(key, value); else next.delete(key)
    if (key === 'discountUnit' && !value) { next.delete('minDiscount'); next.delete('maxDiscount') }
    next.delete('page'); queryRef.current = next; setParams(next)
  }
  function toggleSave(slug) {
    const next = saved.includes(slug) ? saved.filter(value => value !== slug) : [...saved, slug].slice(0, 100)
    setSaved(next)
    try { localStorage.setItem(favouritesKey, JSON.stringify(next)) } catch { /* Saving stays usable for this session. */ }
  }
  function clearSaved() {
    setSaved([]); setConfirmClear(false)
    try { localStorage.removeItem(favouritesKey) } catch { /* Session state still clears. */ }
  }
  const active = [...params.entries()].filter(([key]) => !['sort','page','view'].includes(key))
  const items = savedView ? savedItems : state.items
  const total = savedView ? saved.length : state.total
  const facets = state.facets || { types: [], brands: [], categories: [] }
  return <div className="offers-page">
    <section className="offers-hero"><div className="wrap offers-hero-inner"><div className="offers-hero-copy">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Offers' }]} />
      <p className="eyebrow">COLOUR MORE. SPEND SMARTER.</p><h1>More Colour.<br/><span>More Possibilities.</span></h1>
      <p>Explore available paint offers and discover savings for your next painting project.</p>
      <div className="offers-hero-actions"><a className="pill primary" href="#offer-results">Explore Offers <ArrowRight size={18}/></a><Link className="pill outlined" to="/products">Browse Paint Products</Link></div>
    </div><div className="offers-hero-stage"><SceneContainer scene={OfferScene} studio="glossy" size={[6, 6]} quality="auto" label="Illustrative floating paint bucket and colour ribbons" fallback={<SceneFallback subject="can" colour="#FF781F"/>}/>
      <span className="offers-hero-sticker" aria-hidden="true">A splash of<br/>possibility</span></div></div></section>

    <section className="wrap offers-featured" aria-labelledby="featured-title"><div className="offers-section-head"><div><p className="eyebrow">Selected from verified promotions</p><h2 id="featured-title">Featured offers.</h2></div><Link to="/offers" className="text-link">View All Offers <ArrowRight size={17}/></Link></div>
      {featured.items.length ? <div className="offers-featured-grid">{featured.items.map(offer => <OfferCard key={offer.id} offer={offer} now={now} featured saved={saved.includes(offer.slug)} onSave={toggleSave}/>)}</div> : <p className="offers-featured-empty">{featured.status === 'unavailable' ? 'Featured offers are temporarily unavailable while store data cannot be checked.' : 'No featured offers are currently available. Published promotions will appear here when verified.'}</p>}</section>

    <section id="offer-results" className="wrap offers-results" aria-labelledby="results-title"><div className="offers-section-head"><div><p className="eyebrow">Discover current promotions</p><h2 id="results-title">Explore paint offers.</h2></div><Link to="/calculator" className="pill outlined">Open Paint Calculator <ArrowRight size={17}/></Link></div>
      <div className="offers-browser"><div className="offers-browser-top"><label className="offers-search"><Search size={19}/><span className="sr-only">Search offers</span><input type="search" value={search} maxLength={100} placeholder="Search offers" onChange={event => setSearch(event.target.value)}/></label>
        <button ref={filterToggle} className="offers-filter-toggle" type="button" aria-expanded={filtersOpen} aria-controls="offers-filters" onClick={() => setFiltersOpen(value => !value)}><SlidersHorizontal size={18}/>Filters</button>
        <button type="button" className="offers-saved-toggle" aria-pressed={savedView} onClick={() => update('view', savedView ? '' : 'saved')}><Heart size={18}/>Saved offers ({saved.length})</button>
        <label className="offers-sort">Sort <select value={params.get('sort') || 'newest'} onChange={event => update('sort', event.target.value)}><option value="newest">Newest</option><option value="ending">Ending soon</option><option value="percentage">Highest percentage</option><option value="fixed">Highest fixed discount</option><option value="title">Alphabetical</option></select></label></div>
        <div className="offers-browser-main"><aside id="offers-filters" className={'offers-filters' + (filtersOpen ? ' is-open' : '')} aria-label="Offer filters"><div className="offers-filter-title"><h3>Filter offers</h3><button type="button" className="offers-filter-close" aria-label="Close filters" onClick={() => { setFiltersOpen(false); filterToggle.current?.focus() }}><X size={18}/></button></div>
          <label>Status<select value={params.get('status') || 'active'} onChange={event => update('status', event.target.value)}><option value="active">Active now</option><option value="upcoming">Published upcoming</option><option value="expired">Expired</option><option value="all">All published</option></select></label>
          {facets.types.length > 0 && <label>Offer type<select value={params.get('type') || ''} onChange={event => update('type', event.target.value)}><option value="">All types</option>{facets.types.map(type => <option key={type} value={type}>{offerTypes[type] || type}</option>)}</select></label>}
          {facets.brands.length > 0 && <label>Brand<select value={params.get('brand') || ''} onChange={event => update('brand', event.target.value)}><option value="">All brands</option>{facets.brands.map(brand => <option key={brand.slug} value={brand.slug}>{brand.name}</option>)}</select></label>}
          {facets.categories.length > 0 && <label>Category<select value={params.get('category') || ''} onChange={event => update('category', event.target.value)}><option value="">All categories</option>{facets.categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>}
          {(facets.featured || params.has('featured')) && <label className="offers-check"><input type="checkbox" checked={params.get('featured') === 'true'} onChange={event => update('featured', event.target.checked ? 'true' : '')}/> Featured only</label>}
          {(facets.coupon || params.has('coupon')) && <label className="offers-check"><input type="checkbox" checked={params.get('coupon') === 'true'} onChange={event => update('coupon', event.target.checked ? 'true' : '')}/> Coupon offers</label>}
          {(facets.discountUnits?.length > 0 || params.has('discountUnit')) && <label>Discount unit<select value={params.get('discountUnit') || ''} onChange={event => update('discountUnit', event.target.value)}><option value="">Choose a unit</option>{facets.discountUnits?.includes('percentage') && <option value="percentage">Percentage</option>}{facets.discountUnits?.includes('fixed') && <option value="fixed">Fixed rupees</option>}</select></label>}
          {params.has('discountUnit') && <div className="offers-range"><label>Minimum discount<input type="number" min="0" max={params.get('discountUnit') === 'percentage' ? 100 : 100000000} value={params.get('minDiscount') || ''} onChange={event => update('minDiscount', event.target.value)}/></label><label>Maximum discount<input type="number" min="0" max={params.get('discountUnit') === 'percentage' ? 100 : 100000000} value={params.get('maxDiscount') || ''} onChange={event => update('maxDiscount', event.target.value)}/></label><small>{params.get('discountUnit') === 'percentage' ? 'Percent' : 'Indian rupees'} only.</small></div>}
          {active.length > 0 && <button type="button" className="text-link" onClick={() => setParams(new URLSearchParams())}>Clear all filters</button>}
        </aside><div className="offers-list"><div className="offers-list-summary"><p role="status">{state.status === 'ready' ? `${total} ${savedView ? 'saved ' : ''}${total === 1 ? 'offer' : 'offers'}` : state.status === 'loading' ? 'Checking published offers' : 'Offers unavailable'}</p>{active.length > 0 && <div className="offers-chips">{active.map(([key, value]) => <button type="button" key={key} onClick={() => update(key, '')}>{key}: {value} <X size={13}/></button>)}</div>}</div>
          {savedView && saved.length > 0 && <div className="offers-clear-saved">{confirmClear ? <p>Clear all saved offers? <button type="button" onClick={clearSaved}>Yes, clear</button> <button type="button" onClick={() => setConfirmClear(false)}>Cancel</button></p> : <button type="button" onClick={() => setConfirmClear(true)}>Clear saved offers</button>}</div>}
          {state.status === 'loading' ? <p className="offers-state" role="status">Loading published offers...</p> : state.status !== 'ready' ? <div className="offers-state"><h3>Current offers are temporarily unavailable.</h3><p>Please contact G.K Traders Paints for available promotions.</p><div className="offers-state-actions"><button type="button" className="pill outlined" onClick={() => setRetry(value => value + 1)}>Try again</button><Link to="/contact">Contact Us</Link></div></div> : <>
            {missingSaved.length > 0 && savedView && <div className="offers-state"><p>{missingSaved.length} saved {missingSaved.length === 1 ? 'offer is' : 'offers are'} no longer publicly available.</p>{missingSaved.map(slug => <button key={slug} type="button" onClick={() => toggleSave(slug)}>Remove unavailable offer {slug}</button>)}</div>}
            {unresolvedSaved.length > 0 && savedView && <div className="offers-state"><p>Could not check {unresolvedSaved.length} saved {unresolvedSaved.length === 1 ? 'offer' : 'offers'} right now.</p><button type="button" onClick={() => setRetry(value => value + 1)}>Try again</button></div>}
            {items.length ? <div className="offers-grid">{items.map(offer => <OfferCard key={offer.id} offer={offer} now={now} saved={saved.includes(offer.slug)} onSave={toggleSave}/>)}</div> : <div className="offers-state"><h3>{savedView ? saved.length ? 'No saved offers can be shown right now.' : 'No saved offers yet.' : 'No offers match these filters.'}</h3><p>{savedView ? saved.length ? 'Review the unavailable entries above or try again.' : 'Save a published offer to find it here.' : 'Try another search or filter, or contact the store for current promotions.'}</p></div>}
            {!savedView && state.total > state.page * state.pageSize && <button type="button" className="pill outlined offers-more" onClick={() => update('page', String((state.page || 1) + 1))}>Next page</button>}
            {!savedView && state.page > 1 && <button type="button" className="pill outlined offers-more" onClick={() => update('page', String(state.page - 1))}>Previous page</button>}
          </>}</div></div></div></section>
    <section className="offers-end"><div className="wrap"><p className="eyebrow">Plan your next colour story</p><h2>Start with a plan. Finish with colour.</h2><p>Browse verified products, estimate paint quantities, or ask us about a promotion.</p><div><Link className="pill primary" to="/products">Browse Products</Link><Link className="pill outlined" to="/calculator">Paint Calculator</Link><Link className="pill outlined" to="/contact">Contact Us</Link>{business.whatsappEnabled !== false && <WhatsApp number={business.whatsapp} message={business.whatsappGeneralMessage} />}</div></div></section>
  </div>
}

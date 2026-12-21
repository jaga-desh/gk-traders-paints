import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowRight, BookOpen, ChevronLeft, ChevronRight, Maximize2, Minus, Plus, Printer, ShieldCheck, Sparkles } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import ProductBrowser from '../../components/catalogue/ProductBrowser'
import { WhatsApp } from '../../components/layout/Contacts'
import { request } from '../../services/api'
import { useBusiness } from '../../context/Business'
import { brands as approvedBrands, categories,brandSlugs,categoryApiSlugs } from '../../utils/catalogue'
import { defaultCatalogue } from '../../../../shared/digitalCatalogue'
import '../Products/catalogue.css'
import './digital-catalogue.css'

const catalogueCategories = categories.map(item => ({
  slug:categoryApiSlugs[item.slug] || item.slug,
  name:item.slug === 'putty' ? 'Wall Putty' : item.slug === 'primer' ? 'Primers' : item.name
}))
const categoryFilterOptions = [...new Map(catalogueCategories.map(item => {
  const slug = item.slug
  return [slug, { slug, name:slug === 'putty-primers' ? 'Wall Putty & Primers' : item.name }]
})).values()]

export default function Catalogue() {
  const [params, setParams] = useSearchParams()
  const { business } = useBusiness()
  const [directory, setDirectory] = useState({ status:'loading', brands:[], categories:[] })
  const [retry, setRetry] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [pageTurn, setPageTurn] = useState(false)
  const [config,setConfig] = useState(defaultCatalogue)
  const [configError,setConfigError] = useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    request('/catalogue/config',{signal:controller.signal}).then(setConfig).catch(()=>{if(!controller.signal.aborted)setConfigError(true)})
    return()=>controller.abort()
  },[])
  const categoryKey = params.get('category') || ''
  const brandKey = params.get('brand') || ''
  const currentIndex = useMemo(() => categoryKey ? catalogueCategories.findIndex(item => item.slug === categoryKey) + 1 : brandKey ? catalogueCategories.length + 1 : 0, [categoryKey, brandKey])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([request('/brands', { signal:controller.signal }), request('/categories', { signal:controller.signal })])
      .then(([brandData, categoryData]) => setDirectory({ status:'ready', brands:brandData, categories:categoryData }))
      .catch(() => { if (!controller.signal.aborted) setDirectory({ status:'error', brands:[], categories:[] }) })
    return () => controller.abort()
  }, [retry])

  function navigateTo(next) {
    const value = Math.max(0, Math.min(catalogueCategories.length + 1, next))
    const nextParams = new URLSearchParams(params)
    nextParams.delete('category'); nextParams.delete('brand'); nextParams.delete('page')
    if (value > 0 && value <= catalogueCategories.length) nextParams.set('category', catalogueCategories[value - 1].slug)
    if (value === catalogueCategories.length + 1) nextParams.set('brand', brandSlugs[approvedBrands[0]])
    setParams(nextParams)
    setPageTurn(true)
    window.setTimeout(() => setPageTurn(false), 420)
    document.getElementById('catalogue-collections')?.scrollIntoView({ behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block:'start' })
  }

  function selectCategory(slug) {
    const next = new URLSearchParams(params)
    next.delete('brand'); next.delete('page')
    const actualSlug = slug
    if (next.get('category') === actualSlug) next.delete('category')
    else next.set('category', actualSlug)
    setParams(next)
  }
  function selectBrand(slug) {
    const next = new URLSearchParams(params)
    next.delete('category'); next.delete('page')
    if (next.get('brand') === slug) next.delete('brand')
    else next.set('brand', slug)
    setParams(next)
  }

  const brandItems = directory.status === 'ready' ? directory.brands : approvedBrands.map(name => ({ name, slug:brandSlugs[name], product_count:null, logo:null }))
  const categoryCount = item => directory.status === 'ready'
    ? directory.categories.find(row => row.slug === item.slug)?.product_count ?? 0
    : null

  return <div className="digital-catalogue" style={{ '--catalogue-zoom':zoom }}>
    <section className="digital-catalogue-cover" aria-labelledby="catalogue-title">
      <div className="catalogue-cover-inner wrap">
        <div className="catalogue-cover-copy">
          <p className="eyebrow"><BookOpen size={16}/> The G.K. Traders Paints collection</p>
          <h1 id="catalogue-title">{config.title}</h1>
          <p className="catalogue-cover-headline">{config.subtitle}</p>
          <p className="catalogue-cover-lede">Explore published paint products by category and brand. Product details, pack sizes and prices appear only when verified store information is available.</p>
          <div className="catalogue-cover-actions">
            <a className="pill primary-btn" href="#catalogue-collections">Explore the catalogue <ArrowDown size={17}/></a>
            <button className="pill catalogue-outline-button" type="button" onClick={() => window.print()}><Printer size={17}/> Print / save as PDF</button>
          </div>
          <p className="catalogue-cover-note"><ShieldCheck size={15}/> Published store listings only · No estimated prices or stock claims</p>
        </div>
        {config.coverImage ? <img className="catalogue-custom-cover" src={config.coverImage} alt={`${config.title} cover`}/> : <div className="catalogue-book" aria-hidden="true">
          <div className="catalogue-book-spine"/>
          <div className="catalogue-book-face">
            <span className="catalogue-book-kicker">G.K. TRADERS</span><span className="catalogue-book-title">PAINTS<br/>COLLECTION</span>
            <span className="catalogue-book-mark"><i/><i/><i/><i/><i/></span>
            <span className="catalogue-book-edition">DIGITAL CATALOGUE</span>
          </div>
          <span className="catalogue-book-shadow"/>
        </div>}
      </div>
      <div className="catalogue-cover-ribbon" aria-hidden="true"><span>COLOUR CARNIVAL</span><span>01 / 08 CATEGORIES</span></div>
    </section>

    <section className="catalogue-directory wrap" aria-label="Catalogue directory">
      <div className="catalogue-directory-heading">
        <div><p className="eyebrow">Browse the collection</p><h2>Find the right surface solution</h2></div>
        <div className="catalogue-book-tools" role="group" aria-label="Catalogue viewing controls">
          <button type="button" aria-label="Zoom out" onClick={() => setZoom(value => Math.max(.85, +(value - .05).toFixed(2)))} disabled={zoom <= .85}><Minus size={17}/></button>
          <span aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="Zoom in" onClick={() => setZoom(value => Math.min(1.15, +(value + .05).toFixed(2)))} disabled={zoom >= 1.15}><Plus size={17}/></button>
          <button type="button" aria-label="Reset zoom" onClick={() => setZoom(1)}><Maximize2 size={16}/></button>
          <button type="button" aria-label="Print catalogue or save PDF" onClick={() => window.print()}><Printer size={17}/></button>
        </div>
      </div>
      <div className="catalogue-directory-grid">
        <div className="catalogue-section-card">
          <div className="catalogue-section-title"><span>01</span><div><h3>Shop by category</h3><p>Eight ways to start your project</p></div></div>
          <div className="catalogue-category-list">
            {catalogueCategories.map((item, index) => {
              const slug = item.slug
              const count = categoryCount(item)
              const selected = categoryKey === slug
              return <button type="button" key={`${item.slug}-${index}`} className={'catalogue-category-link' + (selected ? ' is-active' : '')} aria-pressed={selected} onClick={() => selectCategory(item.slug)}>
                <span className="catalogue-category-number">{String(index + 1).padStart(2,'0')}</span><span>{item.name}</span><span className="catalogue-category-count">{count === null ? '—' : count}</span><ArrowRight size={16}/>
              </button>
            })}
          </div>
          <small>Putty and primer listings use the store’s combined “Putty &amp; primers” category.</small>
        </div>
        <div className="catalogue-section-card catalogue-brand-card">
          <div className="catalogue-section-title"><span>02</span><div><h3>Explore by brand</h3><p>Available store brand directory</p></div></div>
          {directory.status === 'loading' && <p className="catalogue-directory-status" role="status">Loading brand directory…</p>}
          {directory.status === 'error' && <p className="catalogue-directory-status" role="alert">Brand directory is temporarily unavailable. Showing the approved brand names for reference. <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}
          <div className="catalogue-brand-list">
            {brandItems.map(item => <button type="button" key={item.slug} className={'catalogue-brand-link' + (brandKey === item.slug ? ' is-active' : '')} aria-pressed={brandKey === item.slug} onClick={() => selectBrand(item.slug)}>
              {item.logo ? <img src={item.logo} alt=""/> : <span className="catalogue-brand-initial" aria-hidden="true">{item.name.charAt(0)}</span>}
              <span><b>{item.name}</b><small>{item.product_count == null ? 'Catalogue listings' : `${item.product_count} published ${Number(item.product_count) === 1 ? 'product' : 'products'}`}</small></span><ChevronRight size={17}/>
            </button>)}
          </div>
          {directory.status === 'ready' && <p className="catalogue-brand-footnote">Brand names and logos are shown from the current store directory. Product ranges are listed only when published records exist.</p>}
        </div>
      </div>
      {config.sections.length>0&&<nav className="catalogue-custom-sections" aria-label="Published catalogue sections">{config.sections.map((section,index)=><button className="pill catalogue-outline-button" key={index} onClick={()=>{const next=new URLSearchParams(params);next.delete('brand');next.delete('category');next.delete('page');if(section.brandSlug)next.set('brand',section.brandSlug);if(section.categorySlug)next.set('category',section.categorySlug);setParams(next);document.getElementById('catalogue-collections')?.scrollIntoView({block:'start'})}}>{section.title}<ArrowRight size={16}/></button>)}</nav>}
    </section>

    <section className="catalogue-results-section" id="catalogue-collections" aria-label="Published catalogue collections">
      <div className="catalogue-results-heading wrap">
        <div><p className="eyebrow">Published collection</p><h2>{categoryKey ? catalogueCategories.find(item => item.slug === categoryKey)?.name || 'Selected category' : brandKey ? brandItems.find(item => item.slug === brandKey)?.name || 'Selected brand' : 'Products from our store'}</h2></div>
        <div className="catalogue-page-turn" aria-label="Catalogue section navigation">
          <button type="button" aria-label="Previous catalogue section" onClick={() => navigateTo(currentIndex - 1)} disabled={currentIndex <= 0}><ChevronLeft size={19}/></button>
          <span>Section {String(currentIndex + 1).padStart(2,'0')} / {String(catalogueCategories.length + 2).padStart(2,'0')}</span>
          <button type="button" aria-label="Next catalogue section" onClick={() => navigateTo(currentIndex + 1)} disabled={currentIndex >= catalogueCategories.length + 1}><ChevronRight size={19}/></button>
        </div>
      </div>
      {configError&&<p className="wrap" role="alert">Catalogue configuration is temporarily unavailable. Product listings retain their publication controls.</p>}
      {config.enabled?<div className={'catalogue-turn-page' + (pageTurn ? ' is-turning' : '')}>
        <ProductBrowser categoryOptions={[...categoryFilterOptions,...directory.categories.filter(row=>!categoryFilterOptions.some(option=>option.slug===row.slug))]} endpoint="/catalogue/products" />
      </div>:<p className="wrap" role="status">The digital catalogue is currently unpublished. Please contact the store for product information.</p>}
      {directory.status === 'ready' && directory.brands.every(item => Number(item.product_count) === 0) && <div className="catalogue-empty-explainer wrap">
        <div className="catalogue-empty-icon"><Sparkles size={23}/></div><div><h3>Published product listings are not available yet.</h3><p>The brand and category directory is available, but the store currently has no products with published status. Draft products are never included or published automatically.</p></div>
        <Link to="/admin/products" className="pill catalogue-outline-button">For administrators: manage products <ArrowRight size={16}/></Link>
      </div>}
    </section>

    <section className="catalogue-contact-band wrap" aria-label="Ask about products">
      <div><p className="eyebrow">Need help choosing?</p><h2>Talk through your paint project.</h2><p>Ask the G.K. Traders Paints team about product availability and recommendations.</p></div>
      {business.whatsappEnabled!==false&&<WhatsApp number={business.whatsapp} message={business.whatsappGeneralMessage} className="catalogue-whatsapp"/>}
    </section>
  </div>
}

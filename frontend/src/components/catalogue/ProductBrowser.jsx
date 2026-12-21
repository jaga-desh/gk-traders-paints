import { useCallback, useEffect, useMemo, useState } from 'react'
import { Grid2X2, Heart, List, Search, SlidersHorizontal, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { request } from '../../services/api'
import { brands, brandSlugs, categories } from '../../utils/catalogue'
import { useCatalogue } from '../../context/Catalogue'
import { ErrorState, EmptyState, LoadingSkeleton, Modal, Pagination } from '../ui'
import ProductCard from './ProductCard'
import CompareDialog from './CompareDialog'

const filterKeys = ['category', 'brand', 'finish', 'surface', 'application', 'size']
const titles = { category: 'Category', brand: 'Brand', finish: 'Finish', surface: 'Surface', application: 'Application', size: 'Pack size' }

function FilterChoices({ title, name, values, selected, onChange }) {
  if (!values?.length) return null
  return <fieldset className="catalogue-filter-group"><legend>{title}</legend>
    {values.map(option => {
      const value = typeof option === 'string' ? option : option.value
      const label = typeof option === 'string' ? option : option.label
      return <label key={value} className="catalogue-check">
        <input type="checkbox" checked={selected.includes(value)} onChange={() => onChange(name, value)} />
        <span>{label}</span>
      </label>
    })}
  </fieldset>
}

function FilterPanel({ selected, facets, fixedCategory, categoryOptions = categories, minPrice, maxPrice, onToggle, onPrice, onApplyPrice, onClear, onClose }) {
  const priceBoundsInvalid = Boolean(minPrice && maxPrice && Number(minPrice) > Number(maxPrice))
  return <div className="catalogue-filter-inner">
    <div className="catalogue-filter-title"><h2>Refine products</h2>{onClose && <button type="button" aria-label="Close filters" onClick={onClose}><X /></button>}</div>
    {!fixedCategory && <FilterChoices title="Category" name="category" values={categoryOptions.map(item => ({ value: item.slug, label: item.name }))} selected={selected.category} onChange={onToggle} />}
    <FilterChoices title="Brand" name="brand" values={brands.map(label=>({label,value:selected.brand.includes(brandSlugs[label])?brandSlugs[label]:label}))} selected={selected.brand} onChange={onToggle} />
    <FilterChoices title="Finish" name="finish" values={facets?.finish} selected={selected.finish} onChange={onToggle} />
    <FilterChoices title="Surface type" name="surface" values={facets?.surface} selected={selected.surface} onChange={onToggle} />
    <FilterChoices title="Application" name="application" values={facets?.application} selected={selected.application} onChange={onToggle} />
    <FilterChoices title="Packaging size" name="size" values={facets?.size} selected={selected.size} onChange={onToggle} />
    {facets?.price?.available && <fieldset className="catalogue-filter-group catalogue-price-filter">
      <legend>Price (INR)</legend>
      <label>Minimum<input inputMode="decimal" type="number" min="0" placeholder={facets.price.min} value={minPrice} onChange={event => onPrice('minPrice', event.target.value)} /></label>
      <label>Maximum<input inputMode="decimal" type="number" min="0" placeholder={facets.price.max} value={maxPrice} onChange={event => onPrice('maxPrice', event.target.value)} /></label>
      {priceBoundsInvalid && <small role="alert">Minimum price must not exceed maximum price.</small>}
      <button type="button" className="pill outlined" disabled={priceBoundsInvalid} onClick={onApplyPrice}>Apply price</button>
    </fieldset>}
    <button type="button" className="catalogue-clear-filters" onClick={onClear}>Clear all filters</button>
  </div>
}

function chipName(key, value, categoryOptions = categories) {
  if (key === 'brand') return brands.find(label=>brandSlugs[label]===value) || value
  if (key === 'category') return categoryOptions.find(item => item.slug === value)?.name || value
  return value
}

export default function ProductBrowser({ fixedCategory = null, categoryOptions = categories, endpoint = '/products' }) {
  const [params, setParams] = useSearchParams()
  const paramsKey = params.toString()
  const { favourites, compareIds, view, setView, storageAvailable, clearFavourites } = useCatalogue()
  const favouritesKey = favourites.join(',')
  const fixedCategorySlug = fixedCategory?.slug
  const [searchDraft, setSearchDraft] = useState(params.get('q') || '')
  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [facets, setFacets] = useState(null)
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)
  const [mobileFilters, setMobileFilters] = useState(false)
  const [compareOpen, setCompareOpen] = useState(false)
  const [minPriceDraft, setMinPriceDraft] = useState(params.get('minPrice') || '')
  const [maxPriceDraft, setMaxPriceDraft] = useState(params.get('maxPrice') || '')

  const selected = useMemo(() => {
    const current = new URLSearchParams(paramsKey)
    return Object.fromEntries(filterKeys.map(key => [key, current.getAll(key)]))
  }, [paramsKey])
  const savedOnly = new URLSearchParams(paramsKey).get('saved') === '1'
  const query = new URLSearchParams(paramsKey).get('q') || ''
  const minPriceParam = new URLSearchParams(paramsKey).get('minPrice') || ''
  const maxPriceParam = new URLSearchParams(paramsKey).get('maxPrice') || ''
  const page = Number(new URLSearchParams(paramsKey).get('page') || 1)
  const defaultSort = endpoint==='/catalogue/products' ? 'catalogue' : 'name-asc'
  const requestedSort = new URLSearchParams(paramsKey).get('sort')
  const sortBy = ['name-asc', 'name-desc', 'newest', 'price-asc', 'price-desc'].includes(requestedSort) ? requestedSort : defaultSort
  const filterCount = filterKeys.reduce((sum, key) => sum + selected[key].length, 0) +
    Number(Boolean(new URLSearchParams(paramsKey).get('minPrice'))) + Number(Boolean(new URLSearchParams(paramsKey).get('maxPrice')))

  useEffect(() => { setSearchDraft(query) }, [query])
  useEffect(() => { setMinPriceDraft(minPriceParam); setMaxPriceDraft(maxPriceParam) }, [minPriceParam, maxPriceParam])

  const updateParams = useCallback((change, replace = false) => {
    const next = new URLSearchParams(paramsKey)
    change(next)
    next.set('page', '1')
    setParams(next, { replace })
  }, [paramsKey, setParams])

  useEffect(() => {
    if (searchDraft.trim() === query) return undefined
    const timer = window.setTimeout(() => updateParams(next => {
      const value = searchDraft.trim()
      if (value) next.set('q', value)
      else next.delete('q')
    }, true), 320)
    return () => window.clearTimeout(timer)
  }, [searchDraft, query, paramsKey, updateParams])

  useEffect(() => {
    const current = new URLSearchParams(paramsKey)
    const savedIds = favouritesKey ? favouritesKey.split(',') : []
    if (savedOnly && savedIds.length === 0) {
      setProducts([]); setTotal(0); setStatus('ready'); return undefined
    }
    const apiQuery = new URLSearchParams()
    const term = current.get('q')?.trim()
    if (term) apiQuery.set('q', term)
    for (const key of filterKeys) {
      if (key === 'category' && fixedCategorySlug) continue
      current.getAll(key).forEach(value => apiQuery.append(key, value))
    }
    if (fixedCategorySlug) apiQuery.set('category', fixedCategorySlug)
    for (const key of ['minPrice', 'maxPrice']) if (current.has(key)) apiQuery.set(key, current.get(key))
    const allowedSorts = ['name-asc', 'name-desc', 'newest', 'price-asc', 'price-desc']
    if (allowedSorts.includes(current.get('sort'))) apiQuery.set('sort', current.get('sort'))
    apiQuery.set('page', current.get('page') || '1')
    apiQuery.set('pageSize', '24')
    if (savedOnly) apiQuery.set('ids', favouritesKey)
    const controller = new AbortController()
    setStatus('loading')
    request(endpoint + '?' + apiQuery.toString(), { signal: controller.signal })
      .then(data => {
        setProducts(data.items || []); setTotal(data.total || 0); setFacets(data.facets || null); setStatus('ready')
        if (!data.facets?.price?.available && ['price-asc', 'price-desc'].includes(current.get('sort'))) {
          setParams(previous => { const next = new URLSearchParams(previous); next.delete('sort'); return next }, { replace: true })
        }
      })
      .catch(() => { if (!controller.signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [paramsKey, fixedCategorySlug, favouritesKey, savedOnly, attempt, setParams, endpoint])

  function toggleFilter(key, value) {
    updateParams(next => {
      const values = next.getAll(key)
      next.delete(key)
      for (const item of values.includes(value) ? values.filter(item => item !== value) : [...values, value]) next.append(key, item)
    })
  }
  function clearOne(key, value) {
    updateParams(next => {
      if (value === null) next.delete(key)
      else {
        const remaining = next.getAll(key).filter(item => item !== value)
        next.delete(key)
        remaining.forEach(item => next.append(key, item))
      }
    }, true)
  }
  function clearAll() {
    const next = new URLSearchParams()
    if (savedOnly) next.set('saved', '1')
    setParams(next)
    setSearchDraft('')
    setMinPriceDraft('')
    setMaxPriceDraft('')
  }
  function setPage(value) {
    const next = new URLSearchParams(paramsKey)
    next.set('page', String(value))
    setParams(next)
    document.getElementById('product-browser')?.scrollIntoView({ block: 'start' })
  }
  function setSort(value) { updateParams(next => value === defaultSort ? next.delete('sort') : next.set('sort', value)) }
  function applyPrice() {
    updateParams(next => {
      if (minPriceDraft) next.set('minPrice', minPriceDraft); else next.delete('minPrice')
      if (maxPriceDraft) next.set('maxPrice', maxPriceDraft); else next.delete('maxPrice')
    })
  }

  const chips = []
  if (query) chips.push({ key: 'q', value: null, label: 'Search: ' + query })
  for (const key of filterKeys) for (const value of selected[key]) chips.push({ key, value, label: titles[key] + ': ' + chipName(key, value, categoryOptions) })
  if (new URLSearchParams(paramsKey).has('minPrice')) chips.push({ key: 'minPrice', value: null, label: 'From ₹' + new URLSearchParams(paramsKey).get('minPrice') })
  if (new URLSearchParams(paramsKey).has('maxPrice')) chips.push({ key: 'maxPrice', value: null, label: 'To ₹' + new URLSearchParams(paramsKey).get('maxPrice') })
  if (savedOnly) chips.push({ key: 'saved', value: null, label: 'Saved products' })

  const filterProps = { selected, facets, fixedCategory, categoryOptions, minPrice: minPriceDraft, maxPrice: maxPriceDraft,
    onToggle: toggleFilter, onPrice: (key, value) => key === 'minPrice' ? setMinPriceDraft(value) : setMaxPriceDraft(value),
    onApplyPrice: applyPrice, onClear: clearAll }
  const pages = Math.max(1, Math.ceil(total / 24))

  return <section className="catalogue-browser wrap" id="product-browser" aria-label="Product catalogue">
    <div className="catalogue-toolbar">
      <form className="catalogue-search" role="search" onSubmit={event => {
        event.preventDefault()
        updateParams(next => { const value = searchDraft.trim(); if (value) next.set('q', value); else next.delete('q') }, true)
      }}>
        <Search size={20} aria-hidden="true" />
        <label className="sr-only" htmlFor="catalogue-search-input">Search products</label>
        <input id="catalogue-search-input" type="search" maxLength="100" autoComplete="off" placeholder="Search products, brands or codes"
          value={searchDraft} onChange={event => setSearchDraft(event.target.value)} />
        {searchDraft && <button type="button" aria-label="Clear product search" onClick={() => { setSearchDraft(''); updateParams(next => next.delete('q'), true) }}><X size={18} /></button>}
      </form>
      <button type="button" className="catalogue-filter-trigger" onClick={() => setMobileFilters(true)}>
        <SlidersHorizontal size={18} /> Filters{filterCount ? ' (' + filterCount + ')' : ''}
      </button>
      <label className="catalogue-sort">Sort by
        <select aria-label="Sort products" value={sortBy} onChange={event => setSort(event.target.value)}>
          {defaultSort==='catalogue' && <option value="catalogue">Catalogue order</option>}
          <option value="name-asc">Name A to Z</option><option value="name-desc">Name Z to A</option><option value="newest">Newest products</option>
          {facets?.price?.available && <><option value="price-asc">Price low to high</option><option value="price-desc">Price high to low</option></>}
        </select>
      </label>
      <div className="catalogue-view-toggle" role="group" aria-label="Product layout">
        <button type="button" aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}><Grid2X2 size={19} /></button>
        <button type="button" aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={20} /></button>
      </div>
    </div>

    {savedOnly && <div className="catalogue-saved-note"><Heart size={18} />
      <span>Saved product identifiers are stored on this browser{storageAvailable ? '.' : ' for this visit only because browser storage is unavailable.'}</span>
      {favourites.length > 0 && <button type="button" onClick={clearFavourites}>Clear favourites</button>}
    </div>}

    {chips.length > 0 && <div className="catalogue-active-filters" aria-label="Active filters">
      {chips.map((chip, index) => <button type="button" key={chip.key + chip.label + index} onClick={() => clearOne(chip.key, chip.value)}>
        {chip.label}<X size={14} aria-hidden="true" /><span className="sr-only">Remove filter</span>
      </button>)}
      <button type="button" className="clear-all-inline" onClick={clearAll}>Clear all</button>
    </div>}

    <div className="catalogue-layout">
      <aside className="catalogue-desktop-filters" aria-label="Product filters"><FilterPanel {...filterProps} /></aside>
      <div className="catalogue-results" data-status={status}>
        <div className="catalogue-result-summary"><p role="status" aria-live="polite">
          {status === 'ready' ? total + (total === 1 ? ' published product' : ' published products') : 'Product results'}
        </p>
          <Link to={savedOnly ? '/products' : '/products?saved=1'}>{savedOnly ? 'Browse all products' : 'Saved products (' + favourites.length + ')'}</Link>
        </div>
        {status === 'loading' && <div className="catalogue-loading-grid">{Array.from({ length: 6 }, (_, index) => <LoadingSkeleton key={index} label="Loading published products" />)}</div>}
        {status === 'error' && <ErrorState onRetry={() => setAttempt(value => value + 1)}>Published product information is temporarily unavailable. Approved categories and brand names remain available to browse.</ErrorState>}
        {status === 'ready' && total === 0 && (chips.length || savedOnly ?
          <EmptyState>No published products match these selections. Try changing or clearing a filter.</EmptyState> :
          fixedCategory ? <EmptyState>No published products are listed in this category yet.</EmptyState> :
            <EmptyState>No products have been published yet. Browse a category or check back when verified product information is available.</EmptyState>)}
        {status === 'ready' && products.length > 0 && <div className={'catalogue-product-grid ' + (view === 'list' ? 'is-list' : '')}>
          {products.map(item => <ProductCard key={item.id} product={item} />)}
        </div>}
        {status === 'ready' && <Pagination page={page} pages={pages} onChange={setPage} />}
      </div>
    </div>

    <Modal label="Product filters" className="catalogue-filter-modal" open={mobileFilters} onClose={() => setMobileFilters(false)}>
      <FilterPanel {...filterProps} onClose={() => setMobileFilters(false)} />
    </Modal>
    {compareIds.length > 0 && <div className="catalogue-compare-tray" role="region" aria-label="Product comparison controls">
      <span>{compareIds.length} of 3 products selected to compare</span>
      <button type="button" className="pill primary" onClick={() => setCompareOpen(true)}>Compare products</button>
      <button type="button" className="catalogue-tray-clear" onClick={() => setCompareOpen(false)}>Keep browsing</button>
    </div>}
    <CompareDialog open={compareOpen} onClose={() => setCompareOpen(false)} />
  </section>
}

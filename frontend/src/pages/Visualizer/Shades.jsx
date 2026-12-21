import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, Pipette } from 'lucide-react'
import { request } from '../../services/api'
import { contrastText } from '../../utils/paletteStudio'
import { collections } from '../Home/data'

// Reuse the store's illustrative Colour Carnival collections. Never attach
// brand names to these or to colours chosen in the native picker.
export const studio = ['Ocean','Earth','Pastel','Contemporary','Royal','Sunshine']
  .flatMap(key => collections[key].map(([name,hex]) => ({name,hex})))

function Swatches({ items, selected, onPick }) {
  return <div className="rv-swatches">
    {items.map(item => {
      const label = [item.name, item.code, item.hex].filter(Boolean).join(' · ')
      const active = selected.hex === item.hex && selected.name === item.name && selected.slug === item.slug
      return <button type="button" key={item.slug || item.name} style={{backgroundColor:item.hex,color:contrastText(item.hex)}}
        aria-label={label} title={label} aria-pressed={active} onClick={() => onPick(item)}>
        {active && <Check size={19} strokeWidth={3}/>}
      </button>
    })}
  </div>
}

function Manufacturer({ selected, onPick }) {
  const [brands, setBrands] = useState([])
  const [brand, setBrand] = useState('')
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [catalogue, setCatalogue] = useState({ status:'loading' })

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const query = { brand, page, pageSize:12, sort:'name-asc' }
    setCatalogue({status:'loading'})
    Promise.all([request('/brands', {signal}), request('/colours', {query,signal})]).then(([list, result]) => {
      if (signal.aborted) return
      const verified = result.items.filter(item => /^#[a-f\d]{6}$/i.test(item.hex) &&
        item.name && item.brand?.name && item.slug && (!brand || item.brand.slug === brand))
      setBrands(list)
      setCatalogue({status:'ready', items:verified, total:result.total})
    }).catch(() => { if (!signal.aborted) setCatalogue({status:'error'}) })
    return () => controller.abort()
  },[brand,page,retry])

  return <div className="rv-manufacturer">
    <select aria-label="Paint brand" value={brand} onChange={event => {setBrand(event.target.value);setPage(1)}}>
      <option value="">All brands</option>
      {brands.map(b => <option key={b.slug} value={b.slug}>{b.name}</option>)}
    </select>
    {catalogue.status === 'loading' ? <p role="status">Loading store shades…</p> :
      catalogue.status === 'error' ? <p role="alert">Catalogue unavailable. <button onClick={() => setRetry(retry+1)}>Retry</button></p> :
      <>
        {catalogue.items.length ? <Swatches items={catalogue.items} selected={selected} onPick={onPick}/> :
          <p>No verified shades published for this selection. Try the digital palette.</p>}
        {catalogue.total > 12 && <div className="rv-row">
          <button aria-label="Previous shades" disabled={page === 1} onClick={() => setPage(page-1)}><ChevronLeft/></button>
          <span>Page {page} of {Math.ceil(catalogue.total/12)}</span>
          <button aria-label="Next shades" disabled={page*12 >= catalogue.total} onClick={() => setPage(page+1)}><ChevronRight/></button>
        </div>}
      </>}
  </div>
}

function ShadeProducts({ slug }) {
  const [products,setProducts] = useState(null)
  useEffect(()=>{
    const controller = new AbortController()
    request('/colours/'+encodeURIComponent(slug)+'/products',{signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted)setProducts(data.items || [])})
      .catch(()=>{if(!controller.signal.aborted)setProducts(false)})
    return ()=>controller.abort()
  },[slug])
  if(products===null)return <small role="status">Checking linked products…</small>
  if(!products)return <small role="status">Linked products are temporarily unavailable.</small>
  if(!products.length)return <small>No published products linked to this shade.</small>
  return <div className="rv-shade-products"><strong>Products for this shade</strong>
    {products.map(item=><Link key={item.slug} className="text-link" to={'/products/'+encodeURIComponent(item.slug)} target="_blank" rel="noopener noreferrer">{item.name} (opens in a new tab)</Link>)}
  </div>
}

export default function Shades({ selected, onPick }) {
  const [verified, setVerified] = useState(false)
  const [more, setMore] = useState(false)
  return <>
    <div className="rv-switch">
      <button aria-pressed={!verified} onClick={() => setVerified(false)}>Digital palette</button>
      <button aria-pressed={verified} onClick={() => setVerified(true)}>By brand</button>
    </div>
    {verified ? <Manufacturer selected={selected} onPick={onPick}/> :
      <>
        <Swatches items={studio.slice(0, more ? studio.length : 18)} selected={selected} onPick={onPick}/>
        <div className="rv-row rv-extra">
          <button onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Fewer shades' : 'More shades'}</button>
          <label><Pipette size={15}/> Custom colour
            <input aria-label="Custom colour" type="color" value={selected.hex}
              onChange={event => onPick({name:'Custom colour',hex:event.target.value.toUpperCase()})}/>
          </label>
        </div>
      </>}
    <div className="rv-selected" aria-live="polite">
      <span style={{background:selected.hex}}/>
      <div><strong>{selected.name}</strong><small>{selected.brand ? [selected.brand.name, selected.code].filter(Boolean).join(' · ') : 'Digital shade'} · {selected.hex}</small></div>
    </div>
    {selected.slug && selected.brand && <ShadeProducts key={selected.slug} slug={selected.slug}/>}
  </>
}

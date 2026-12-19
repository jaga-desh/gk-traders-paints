import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, PackageOpen } from 'lucide-react'
import { apiUrl, request } from '../../services/api'

export default function Feed({ resource }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState({status:'loading',items:[]})
  useEffect(() => {
    if (!window.IntersectionObserver) { setVisible(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect() }
    }, {rootMargin:'160px'})
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!visible) return
    const controller = new AbortController()
    setState({status:'loading',items:[]})
    request('/homepage/'+resource, {signal:controller.signal}).then(data => {
      if (!Array.isArray(data.items)) throw Error('Invalid section response')
      setState(data)
    }).catch(() => { if (!controller.signal.aborted) setState({status:'unavailable',items:[]}) })
    return () => controller.abort()
  }, [visible, retry, resource])
  const copy = {
    products:['Product details will appear here when available.','Browse the verified range or ask us about your project.'],
    offers:['No current offers to show.','Published promotions will appear here when available.'],
    blog:['No published painting guides yet.','New articles will appear here after the store publishes them.']
  }[resource]
  const item = (data) => resource === 'products' ? <article className="home-item" key={data.slug}>
    {data.image_path ? <img src={apiUrl('/media/'+encodeURIComponent(data.image_path.split('/').pop()))} alt="" loading="lazy"/> : <div className="item-art" aria-hidden="true">{data.name.slice(0,1)}</div>}
    <p className="eyebrow">{[data.brand,data.category].filter(Boolean).join(' · ')}</p><h3>{data.name}</h3>
    {data.sizes?.length>0 && <p>Available sizes · {data.sizes.join(', ')}</p>}
    <div className="item-links"><Link to={'/products/'+encodeURIComponent(data.slug)}>View details <ArrowRight size={16}/></Link><Link to={'/contact?product='+encodeURIComponent(data.slug)}>Enquire</Link></div>
  </article> : resource === 'offers' ? <article className="home-item" key={data.id}><p className="eyebrow">Featured promotion</p><h3>{data.title}</h3><p>{data.description || data.details}</p><Link to={data.slug ? '/offers/' + encodeURIComponent(data.slug) : '/offers'}>View Offer <ArrowRight size={16}/></Link></article> :
    <article className="home-item" key={data.slug}><p className="eyebrow">Painting guide</p><h3>{data.title}</h3><Link to={'/blog/'+encodeURIComponent(data.slug)}>Read guide <ArrowRight size={16}/></Link></article>
  return <div ref={ref} className={'home-feed feed-'+resource} data-status={state.status} aria-busy={state.status==='loading'}>
    {state.status==='loading' ? <p className="feed-message" role="status">Loading {resource}…</p> : state.status!=='ready' || !state.items.length ? <div className="feed-message"><PackageOpen size={34}/><h3>{state.status==='ready'?copy[0]:resource==='products'?'Products are temporarily unavailable.':resource==='offers'?'Offers are temporarily unavailable.':'Guides are temporarily unavailable.'}</h3><p>{copy[1]}</p>{state.status!=='ready'&&<button className="text-link" onClick={()=>setRetry(retry+1)}>Try again</button>}</div> : <div className="home-items">{state.items.map(item)}</div>}
  </div>
}

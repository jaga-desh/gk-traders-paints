import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../../services/api'

export default function HomeBanners(){
  const [items,setItems]=useState([])
  useEffect(()=>{
    const controller=new AbortController()
    request('/homepage/banners',{signal:controller.signal}).then(data=>setItems(Array.isArray(data.items)?data.items:[])).catch(()=>{})
    return ()=>controller.abort()
  },[])
  if(!items.length)return null
  return <section className="home-banner-wrap wrap" aria-label="Store announcements">
    {items.map(item=><article className="home-managed-banner" key={item.id}>
      <img src={item.image} alt={item.imageAlt||''} loading="lazy" />
      <div><p className="eyebrow">G.K Traders Paints</p><h2>{item.heading}</h2>{item.description&&<p>{item.description}</p>}
        {item.ctaLabel&&item.ctaPath&&(item.ctaPath.startsWith('/')&&!item.ctaPath.startsWith('//')
          ? <Link className="pill primary-btn" to={item.ctaPath}>{item.ctaLabel}</Link>
          : <a className="pill primary-btn" href={item.ctaPath} target="_blank" rel="noopener noreferrer">{item.ctaLabel}</a>)}
      </div>
    </article>)}
  </section>
}

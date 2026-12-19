import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { brands } from '../../utils/catalogue'
import { request } from '../../services/api'
import './brands.css'

const themes = ['sunshine', 'coral', 'lavender', 'sky', 'cream', 'mint']

export default function BrandShowcase() {
  const [published, setPublished] = useState({})
  useEffect(() => {
    const controller = new AbortController()
    request('/brands', { signal: controller.signal })
      .then(items => setPublished(Object.fromEntries(items.map(item => [item.name, item]))))
      .catch(() => { if (!controller.signal.aborted) setPublished({}) })
    return () => controller.abort()
  }, [])
  return <section className="brands-showcase wrap" id="brand-showcase" aria-labelledby="brand-showcase-title">
    <p className="eyebrow">Find a familiar name</p><h2 id="brand-showcase-title">Explore by brand.</h2>
    <p>Browse published store products by brand. Availability and counts appear only when verified by the catalogue.</p>
    <div className="brands-showcase-grid">{brands.map((name, index) => {
      const data = published[name]
      return <article className={'brands-showcase-card brand-theme-' + themes[index]} key={name}>
        <div className="brands-showcase-art" aria-hidden="true"><span /><span /><span /></div>
        {data?.logo && <img className="brands-showcase-logo" src={data.logo} alt={name + ' approved logo'} />}
        <h3>{name}</h3>{data?.description && <p>{data.description}</p>}
        {data && <p className="brands-showcase-count">{Number(data.product_count)} published {Number(data.product_count) === 1 ? 'product' : 'products'}</p>}
        {data?.categories?.length > 0 && <div className="brands-showcase-categories">{data.categories.map(category =>
          <span key={category.slug}>{category.name}</span>)}</div>}
        <Link to={'/products?brand=' + encodeURIComponent(data?.slug || name) + '#product-browser'}>
          Explore Products <ArrowUpRight size={18} /></Link>
      </article>
    })}</div>
    <small>Brand names support product discovery. Dealer authorization is not implied.</small>
  </section>
}


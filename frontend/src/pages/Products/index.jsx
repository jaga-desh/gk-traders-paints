import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Breadcrumbs, CategoryArt, SectionHeading } from '../../components/ui'
import SceneContainer from '../../components/three/SceneContainer'
import ProductCatalogueScene from '../../components/three/scenes/ProductCatalogueScene'
import ProductsHeroArtwork from '../../components/catalogue/ProductsHeroArtwork'
import ProductBrowser from '../../components/catalogue/ProductBrowser'
import BrandShowcase from '../../components/catalogue/BrandShowcase'
import { categories } from '../../utils/catalogue'
import { categoryContent } from '../../utils/categoryContent'
import { request } from '../../services/api'
import './catalogue.css'

export default function Products() {
  const [counts, setCounts] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    request('/categories', { signal: controller.signal })
      .then(items => setCounts(Object.fromEntries(items.filter(item => Number.isFinite(Number(item.product_count)))
        .map(item => [item.slug, Number(item.product_count)]))))
      .catch(() => { if (!controller.signal.aborted) setCounts(null) })
    return () => controller.abort()
  }, [])

  return <div className="products-page">
    <section className="products-hero" aria-labelledby="products-hero-title">
      <div className="wrap products-hero-grid">
        <div className="products-hero-copy">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Products' }]} />
          <p className="eyebrow products-hero-eyebrow"><span aria-hidden="true" />Explore our paint collection</p>
          <h1 id="products-hero-title">Every Surface.<br />Every Shade.<br /><span>Every Possibility.</span></h1>
          <p>Explore paint categories, discover suitable products and find painting solutions for your next project.</p>
          <div className="products-hero-actions">
            <a className="pill primary" href="#category-showcase">Browse Categories <ArrowRight size={18} /></a>
            <a className="pill outlined" href="#product-browser">Explore Products <Search size={17} /></a>
          </div>
          <small>Published product information appears when verified records are available.</small>
        </div>
        <div className="products-hero-stage">
          <SceneContainer className="products-hero-scene" scene={ProductCatalogueScene} studio="bright" quality="auto"
            camera={[0, 0, 10]} size={[8, 6.2]} label="Illustrative paint bucket, brush, roller and colourful liquid ribbons"
            fallback={<ProductsHeroArtwork />} />
          <span className="products-hero-sticker">A colourful place<br />to begin</span>
        </div>
      </div>
      <span className="products-hero-drip products-drip-one" aria-hidden="true" />
      <span className="products-hero-drip products-drip-two" aria-hidden="true" />
    </section>

    <section className="products-category-showcase wrap" id="category-showcase" aria-labelledby="products-category-title">
      <div className="products-section-intro"><div><p className="eyebrow">Choose a starting point</p><SectionHeading id="products-category-title">Paint for every surface and task.</SectionHeading></div>
        <p>Explore the approved store categories. Product counts appear only when they can be verified.</p></div>
      <div className="products-category-grid">{categories.map(({ name, slug }, index) => {
        const content = categoryContent[slug]
        const count = counts?.[slug]
        return <Link className={'products-category-card products-cat-' + index} key={slug} to={'/categories/' + slug}
          style={{ '--category-accent': content.accent, '--category-wash': content.wash }}>
          <span className="products-category-number">0{index + 1}</span><CategoryArt slug={slug} />
          <span className="products-category-copy"><strong>{name}</strong><small>{content.description}</small>
            {count !== undefined && <span className="products-category-count">{count} published {count === 1 ? 'product' : 'products'}</span>}
            <span className="products-category-link">Explore Category <ArrowUpRight size={16} /></span>
          </span>
        </Link>
      })}</div>
    </section>

    <section className="products-discovery-band"><div className="wrap products-discovery-content">
      <div><p className="eyebrow">Browse the published range</p><h2>Find information for your next project.</h2>
        <p>Search by product, brand, category or verified code. Filters reflect product information provided by the store.</p></div>
      <a className="pill dark" href="#product-browser">View product results <ArrowRight size={18} /></a>
    </div></section>

    <BrandShowcase />
    <ProductBrowser />
  </div>
}

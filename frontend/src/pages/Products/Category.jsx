import { lazy, useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { categories,categoryApiSlugs } from '../../utils/catalogue'
import { categoryContent, categoryArtStyle } from '../../utils/categoryContent'
import { Breadcrumbs, CategoryArt, SectionHeading } from '../../components/ui'
import SceneContainer from '../../components/three/SceneContainer'
import { request } from '../../services/api'
import ProductBrowser from '../../components/catalogue/ProductBrowser'
import './catalogue.css'

const CategoryScene = lazy(() => import('../../components/three/scenes/CategoryScene'))

export default function ProductsCategory() {
  const { slug } = useParams()
  const category = categories.find(item => item.slug === slug)
  const apiSlug = category ? categoryApiSlugs[category.slug] || category.slug : ''
  const [details, setDetails] = useState(null)
  useEffect(() => {
    if (!category) return undefined
    document.title = category.name + ' | G.K Traders Paints'
    const controller = new AbortController()
    request('/categories/' + apiSlug, { signal: controller.signal }).then(setDetails)
      .catch(() => { if (!controller.signal.aborted) setDetails(null) })
    return () => controller.abort()
  }, [category, apiSlug])

  if (!category) return <section className="wrap products-not-found"><p className="eyebrow">Category not found</p>
    <h1>This product category is not available.</h1><Link className="pill primary" to="/products">Browse all categories <ArrowRight size={17} /></Link></section>

  const content = categoryContent[category.slug]
  const sceneTools = {
    'interior-paints': 'bucket', 'exterior-paints': 'roller', waterproofing: 'bucket',
    'wood-coatings': 'brush', 'metal-paints': 'roller', putty: 'brush', primer: 'bucket', 'brushes-and-tools': 'roller'
  }
  return <div className="category-page" data-category-art={categoryArtStyle[category.slug]}
    style={{ '--category-accent': content.accent, '--category-wash': content.wash }}>
    <section className="category-hero" aria-labelledby="category-page-title">
      <div className="wrap category-hero-grid">
        <div className="category-hero-copy">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Products', to: '/products' }, { label: category.name }]} />
          <p className="eyebrow">Explore by surface and task</p>
          <h1 id="category-page-title">{category.name}</h1>
          <p>{content.description}</p>
          <div className="category-hero-actions"><a className="pill primary" href="#product-browser">Browse {category.name} <ArrowRight size={17} /></a>
            <Link className="pill outlined" to="/products">All product categories <ArrowUpRight size={17} /></Link></div>
          {details && <p className="category-product-count" role="status">{details.product_count} published {details.product_count === 1 ? 'product' : 'products'}</p>}
        </div>
        <div className="category-hero-art"><div className="category-art-orbit" aria-hidden="true" />
          <SceneContainer className="category-hero-scene" scene={CategoryScene} quality="auto" studio="bright"
            camera={[0, 0, 8.5]} size={[5.5, 5.1]}
            sceneProps={{ tool: sceneTools[category.slug], colour: content.accent, handleColour: content.accent }}
            label={category.name + ' paint illustration'} fallback={<CategoryArt slug={category.slug} />} />
          <span className="category-art-caption">Illustrative category artwork</span></div>
      </div>
    </section>
    <div className="category-browser-heading wrap"><p className="eyebrow">Published catalogue</p>
      <SectionHeading>Explore {category.name.toLowerCase()} products.</SectionHeading>
      <p>Only published records are shown. Product details and specifications appear when provided and verified.</p>
    </div>
    <ProductBrowser fixedCategory={{ ...category, slug:apiSlug }} />
  </div>
}

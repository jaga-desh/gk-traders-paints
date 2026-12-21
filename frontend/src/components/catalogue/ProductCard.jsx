import { Heart, GitCompareArrows, ArrowUpRight, PackageSearch } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCatalogue } from '../../context/Catalogue'
import { CategoryArt } from '../ui'
import { productEnquiryUrl, formatRupees } from '../../utils/productCatalogue'
import { useBusiness } from '../../context/Business'
import { makeProductMessage,whatsappUrl } from '../../utils/businessContact'

export default function ProductCard({ product }) {
  const { favourites, compareIds, toggleFavourite, toggleCompare } = useCatalogue()
  const saved = favourites.includes(product.id)
  const compared = compareIds.includes(product.id)
  const full = compareIds.length >= 3 && !compared
  const { business } = useBusiness()
  const whatsapp = business.whatsappEnabled!==false ? whatsappUrl(business.whatsapp,makeProductMessage(product,{},business.whatsappProductMessage)) : ''
  return <article className="catalogue-product-card" data-product-id={product.id}>
    <Link className="catalogue-product-image" to={'/products/' + product.slug} aria-label={'View ' + product.name}>
      {product.image ? <img src={product.image} alt={product.imageAlt || product.name} loading="lazy" /> :
        <><CategoryArt slug={product.category.slug} /><span className="illustration-note"><PackageSearch size={15} /> Product photo not provided</span></>}
      <span className="product-category-tag">{product.category.name}</span>
    </Link>
    <div className="catalogue-product-copy">
      <p className="catalogue-product-brand">{product.brand.name}</p>
      <h3><Link to={'/products/' + product.slug}>{product.name}</Link></h3>
      <p className="catalogue-product-description">{product.description || 'No product description has been provided.'}</p>
      <dl className="catalogue-product-specs">
        {product.sizes?.length > 0 && <div><dt>Pack sizes</dt><dd>{product.sizes.join(', ')}</dd></div>}
        {product.finish && <div><dt>Finish</dt><dd>{product.finish}</dd></div>}
        {product.priceInr !== null && <div><dt>Price</dt><dd>{formatRupees(product.priceInr)}</dd></div>}
      </dl>
      <div className="catalogue-product-actions">
        <Link className="pill outlined" to={'/products/' + product.slug}>View Details <ArrowUpRight size={16} /></Link>
        <Link className="pill primary" to={productEnquiryUrl(product)}>Enquire Now</Link>
        {whatsapp&&<a className="pill outlined" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp about ${product.name}`}>WhatsApp</a>}
      </div>
      <div className="catalogue-product-tools">
        <button type="button" aria-pressed={saved} onClick={() => toggleFavourite(product.id)}>
          <Heart size={17} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Saved' : 'Add to Favourites'}
        </button>
        <button type="button" aria-pressed={compared} disabled={full} onClick={() => toggleCompare(product.id)}>
          <GitCompareArrows size={17} />{compared ? 'Remove from Compare' : full ? 'Compare limit reached' : 'Add to Compare'}
        </button>
      </div>
    </div>
  </article>
}

import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { categories } from '../../utils/catalogue'

export const PageHeading = ({ children, ...props }) => <h1 className="page-title" {...props}>{children}</h1>
export const SectionHeading = ({ children, ...props }) => <h2 className="section-title" {...props}>{children}</h2>

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumbs">
      <ol className="breadcrumbs">
        {items.map(({ label, to }, i) => <li key={i}>
          {i > 0 && <ChevronRight size={14} aria-hidden="true" />}
          {to ? <Link to={to}>{label}</Link> : <span aria-current="page">{label}</span>}
        </li>)}
      </ol>
    </nav>
  )
}

export function CategoryArt({ slug }) {
  const i = categories.findIndex(item => item.slug === slug)
  if (i < 0) return null
  return <i aria-hidden="true" className="category-art" style={{
    backgroundPosition: (i % 4) * 100 / 3 + '% ' + (i < 4 ? 0 : 100) + '%'
  }} />
}
export function CategoryCard({ category: { name, slug } }) {
  return <Link className={'tile ' + slug} to={'/categories/' + slug}>
    <span>{name}</span><ArrowUpRight aria-hidden="true" size={20} /><CategoryArt slug={slug} />
  </Link>
}

export function BrandCard({ name, id }) {
  return <div className="brand-card" id={id} tabIndex={-1}>{name}</div>
}

function StoryCard({ title, to, image, description, children, variant }) {
  const content = <>
    {image && <img src={image} loading="lazy" alt="" />}
    <h3 className={variant === 'product' ? 'product-name' : 'subheading'}>{title}</h3>
    {description && <p>{description}</p>}
  </>
  return (
    <article className={'story ' + variant}>
      {to ? <Link to={to}>{content}</Link> : content}
      {children}
    </article>
  )
}
export const ProductCard = props => <StoryCard variant="product" {...props} />
export const OfferCard = props => <StoryCard variant="offer" {...props} />
export const BlogCard = props => <StoryCard variant="article" {...props} />

export function ColourSwatch({ name, value, selected, onSelect }) {
  const content = <><span aria-hidden="true" style={{ backgroundColor: value }} />{name}</>
  if (!onSelect) return <div className="swatch">{content}</div>
  return <button type="button" className="swatch" aria-pressed={selected} onClick={() => onSelect(value)}>{content}</button>
}

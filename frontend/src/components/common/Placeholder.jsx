import { ArrowLeft, PaintRoller } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Badge, Breadcrumbs, PageHeading } from '../ui'
import { CurvedSectionDivider, PaintDrip, PaintWave } from '../paint/Patterns'
import PagePreview from '../three/PagePreview'
import Reveal from '../animations/Reveal'
import { pageTheme } from '../../utils/navigation'
import { categories } from '../../utils/catalogue'

const themes = {
  about: ['wood-coatings', 'drip'], products: ['can', 'curve'], details: ['interior-paints', 'wave'],
  colours: ['swatches', 'wave'], calculator: ['brushes-and-tools', 'drip'],
  offers: ['can', 'wave'], contact: ['exterior-paints', 'curve'], visualizer: ['swatches', 'curve'],
  booking: ['brushes-and-tools', 'wave'], loyalty: ['primer', 'curve'], blog: ['wood-coatings', 'curve'],
  catalogue: ['swatches', 'drip'], privacy: ['primer', 'curve'], terms: ['metal-paints', 'curve']
}

export default function Placeholder({ title, children, badge = 'Development placeholder' }) {
  const { pathname } = useLocation()
  const { slug } = useParams()
  const theme = pageTheme(pathname)
  const isAdmin = theme === 'admin'
  const parent = ['details', 'categories'].includes(theme) ? { label: 'Products', to: '/products' } :
    theme === 'blog' && slug ? { label: 'Blog', to: '/blog' } : null
  const [subject, style] = themes[theme] || [categories.find(c => c.slug === slug)?.slug || 'can', 'curve']
  const items = [{ label: 'Home', to: '/' }, ...(parent ? [parent] : []), { label: title }]
  return (
    <section className="page banner">
      {!isAdmin && style === 'drip' && <PaintDrip className="drip" />}
      <div className="wrap">
        {!isAdmin && <Breadcrumbs items={items} />}
        <div className="banner-inner">
          <Reveal className="page-copy">
            <Badge><PaintRoller size={16} /> {badge}</Badge>
            <PageHeading>{title}</PageHeading>
            {children || <p>This page is in development.</p>}
            <Link className="text-link" to="/"><ArrowLeft size={18} /> Back to home</Link>
          </Reveal>
          {!isAdmin && <PagePreview key={theme + subject} theme={theme} subject={subject} splash={style === 'wave'} />}
        </div>
      </div>
      {!isAdmin && (style === 'wave' ? <PaintWave className="banner-wave" /> : <CurvedSectionDivider className="banner-curve" />)}
    </section>
  )
}

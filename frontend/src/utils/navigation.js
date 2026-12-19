import { categories } from './catalogue'
import { whatsappUrl } from './businessContact'

export const services = [
  ['/visualizer', 'Room Visualizer'], ['/booking', 'Painter Booking'],
  ['/loyalty', 'Loyalty Rewards'], ['/blog', 'Blog'], ['/catalogue', 'Digital Catalogue']
]
export const mainLinks = [['/', 'Home'], ['/about','About Us'], ['/colours','Colour Gallery'],
  ['/calculator','Paint Calculator'], ['/offers','Offers'], ['/contact','Contact Us']]
export const sections = [...mainLinks, ['/products', 'Products'], ...services]
export const categoryLinks = categories.map(({ slug, name }) => ['/categories/' + slug, name])
export const brandAnchor = name => 'brand-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
export const whatsappLink = number => whatsappUrl(number)

export function pageTheme(pathname) {
  const [section, slug] = pathname.toLowerCase().split('/').filter(Boolean)
  if (section === 'products' && slug) return 'details'
  return section || 'home'
}

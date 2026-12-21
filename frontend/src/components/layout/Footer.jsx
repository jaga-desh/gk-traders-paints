import { Link } from 'react-router-dom'
import { Shield } from 'lucide-react'
import { useBusiness } from '../../context/Business'
import { categoryLinks, services } from '../../utils/navigation'
import { ColourRibbon } from '../paint/Patterns'
import Logo from '../ui/Logo'
import { Contacts } from './Contacts'

function FooterGroup({ title, links }) {
  return <nav aria-label={title}>
    <h2>{title}</h2>
    {links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
  </nav>
}

export default function Footer() {
  const { business } = useBusiness()
  const socials = ['instagram','facebook','youtube'].filter(site => business[site])
  return <footer className="site-footer">
    <ColourRibbon className="footer-wave" />
    <div className="footer-content">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo />
            <p>{business.tagline || 'Discover paints, colours and tools for your next project, inside and out.'}</p>
            <Contacts />
            {socials.length > 0 && <div className="social-links">
              {socials.map(site => <a key={site} href={business[site]} target="_blank" rel="noopener noreferrer">
                {{ instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube' }[site]}</a>)}
            </div>}
          </div>
          <FooterGroup title="Quick links" links={[['/','Home'],['/about','About Us'],['/products','Products'],['/offers','Offers'],['/blog','Blog'],['/contact','Contact Us']]} />
          <FooterGroup title="Product categories" links={categoryLinks} />
          <FooterGroup title="Customer services" links={[['/colours','Colour Gallery'],['/calculator','Paint Calculator'],...services.filter(([url]) => url !== '/blog')]} />
        </div>
        <div className="footer-end">
          <p>© {new Date().getFullYear()} {business.name || 'G.K. Traders Paints'}. {business.brandStatement || 'All rights reserved.'}</p>
          <nav aria-label="Legal and administration">
            <Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms &amp; Conditions</Link>
            <Link to="/admin/login" className="footer-admin-login"><Shield size={16} aria-hidden="true" />Admin Login</Link>
          </nav>
        </div>
      </div>
    </div>
  </footer>
}

import { Outlet, useLocation } from 'react-router-dom'
import { ArrowUp } from 'lucide-react'
import Header from './Header'
import Footer from './Footer'
import { Contacts, WhatsApp } from './Contacts'
import { BusinessProvider, useBusiness } from '../../context/Business'
import { CatalogueProvider } from '../../context/Catalogue'
import { pageTheme } from '../../utils/navigation'
import { IconButton } from '../ui'

function FloatingActions() {
  const { business } = useBusiness()
  function up() {
    document.getElementById('main')?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return <div className="floating">
    <IconButton label="Back to top" className="back-to-top" onClick={up}><ArrowUp size={20} /></IconButton>
    {business.whatsappEnabled !== false && <WhatsApp number={business.whatsapp} message={business.whatsappGeneralMessage} compact className="floating-whatsapp" />}
  </div>
}

export function PublicLayout() {
  const { pathname } = useLocation()
  return <BusinessProvider><CatalogueProvider>
    <div className="public-layout" data-theme={pageTheme(pathname)}>
      <Contacts bar />
      <Header />
      <main id="main" tabIndex={-1}><Outlet /></main>
      <Footer />
      <FloatingActions />
    </div>
  </CatalogueProvider></BusinessProvider>
}

export function AdminLayout() {
  return <div className="admin-layout" data-theme="admin"><Outlet /></div>
}

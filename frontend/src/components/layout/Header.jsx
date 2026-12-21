import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ChevronDown, Menu, Search as Magnifier, X } from 'lucide-react'
import { useBusiness } from '../../context/Business'
import { categoryLinks, mainLinks, services } from '../../utils/navigation'
import { Accordion, CategoryArt, IconButton, Modal, SecondaryButton } from '../ui'
import Illustration from '../paint/Illustration'
import Logo from '../ui/Logo'
import { WhatsApp } from './Contacts'
import Search from './Search'

function navLinks(list, close) {
  return list.map(([to, label]) => <NavLink key={to} to={to} onClick={close} end={to === '/'}>{label}</NavLink>)
}

function ProductMenu({ close }) {
  return <div className="mega-body">
    <div>
      <div className="mega-row"><h2>Shop by category</h2>
        <Link to="/products" className="all-products" onClick={close}>All Products <ArrowRight size={16} /></Link>
      </div>
      <div className="mega-grid">
        {categoryLinks.map(([to, label]) => {
          const slug = to.split('/').pop()
          return <NavLink key={slug} to={to} onClick={close}>
            <span className={'mini-art ' + slug}><CategoryArt slug={slug} /></span>{label}
          </NavLink>
        })}
      </div>
    </div>
    <div className="mega-art"><Illustration subject="brushes-and-tools" splash /></div>
  </div>
}

function Dropdown({ name, active, open, change, children }) {
  const expanded = open === name
  const trigger = useRef(null)
  const panel = useRef(null)
  function keys(event) {
    const key = event.key
    if (key === 'Escape' && expanded) {
      change('')
      trigger.current.focus()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return
    event.preventDefault()
    change(name)
    requestAnimationFrame(() => {
      const links = Array.from(panel.current?.querySelectorAll('a') || [])
      const current = links.indexOf(document.activeElement)
      const next = key === 'Home' ? 0 : key === 'End' || (current === -1 && key === 'ArrowUp') ?
        links.length - 1 : (current + (key === 'ArrowDown' ? 1 : -1) + links.length) % links.length
      links[next]?.focus()
    })
  }
  return <div className={'dropdown ' + name.toLowerCase()} onKeyDown={keys}
    onBlur={event => {
      const dropdown = event.currentTarget
      if (dropdown.contains(event.relatedTarget)) return
      queueMicrotask(() => { if (!dropdown.contains(document.activeElement)) change('') })
    }}>
    <button className={'nav-trigger' + (active ? ' current' : '')} ref={trigger} type="button"
      aria-controls={name + '-links'} aria-expanded={expanded} onClick={() => change(expanded ? '' : name)}>
      {name}<ChevronDown size={15} aria-hidden="true" />
    </button>
    <div id={name + '-links'} ref={panel} className="nav-options" hidden={!expanded}>{children}</div>
  </div>
}

function Drawer({ close, search, whatsapp, whatsappEnabled, whatsappMessage }) {
  return <>
    <div className="dialog-row"><Logo compact onClick={close} />
      <IconButton label="Close menu" data-initial-focus onClick={close}><X /></IconButton>
    </div>
    <button type="button" className="drawer-search" onClick={search}><Magnifier size={19} />Search the store</button>
    <nav aria-label="Mobile navigation">
      {navLinks(mainLinks.slice(0, 2), close)}
      <Accordion title="Products">
        <Link to="/products" onClick={close}>All Products <ArrowRight size={16} /></Link>
        {categoryLinks.map(([path, label]) => <NavLink key={path} to={path} onClick={close}>
          <CategoryArt slug={path.split('/').pop()} />{label}
        </NavLink>)}
      </Accordion>
      {navLinks(mainLinks.slice(2), close)}
      <Accordion title="More">{navLinks(services, close)}</Accordion>
    </nav>
    {whatsappEnabled && <WhatsApp className="drawer-whatsapp" number={whatsapp} message={whatsappMessage} />}
  </>
}

export default function Header() {
  const { pathname } = useLocation()
  const { business: { whatsapp, whatsappEnabled = true, whatsappGeneralMessage } } = useBusiness()
  const [open, setOpen] = useState('')
  const [overlay, setOverlay] = useState('')
  const header = useRef(null)
  const close = () => { setOpen(''); setOverlay('') }
  const search = () => { setOpen(''); setOverlay('search') }

  useLayoutEffect(() => {
    setOverlay('')
  }, [pathname])

  useEffect(() => {
    function outside(event) {
      if (!event.target.closest('.dropdown')) setOpen('')
    }
    function sync() {
      header.current?.classList.toggle('scrolled', window.scrollY > 20)
    }
    function resize() {
      setOpen('')
      setOverlay(previous => previous === 'drawer' ? '' : previous)
    }
    const desktop = matchMedia('(min-width: 1061px)')
    sync()
    document.addEventListener('pointerdown', outside)
    window.addEventListener('scroll', sync, { passive: true })
    desktop.addEventListener('change', resize)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('scroll', sync)
      desktop.removeEventListener('change', resize)
    }
  }, [])

  const productActive = /^\/(products|categories)(\/|$)/.test(pathname)
  const moreActive = services.some(([url]) => pathname === url || pathname.startsWith(url + '/'))
  return <>
    <header ref={header} className="site-header">
      <div className="wrap header-bar">
        <Logo onClick={close} />
        <nav aria-label="Main" className="main-nav">
          {navLinks(mainLinks.slice(0, 2), close)}
          <Dropdown name="Products" active={productActive} open={open} change={setOpen}>
            <ProductMenu close={close} />
          </Dropdown>
          {navLinks(mainLinks.slice(2, whatsapp && whatsappEnabled ? undefined : -1), close)}
          <Dropdown name="More" active={moreActive} open={open} change={setOpen}>
            {navLinks(services, close)}
          </Dropdown>
        </nav>
        <div className="header-actions">
          <IconButton label="Search" aria-haspopup="dialog" onClick={search}><Magnifier size={21} /></IconButton>
          {whatsapp && whatsappEnabled ? <WhatsApp number={whatsapp} message={whatsappGeneralMessage} /> :
            <SecondaryButton to="/contact" onClick={close} className={'contact-cta' + (pathname === '/contact' ? ' current' : '')}>
              Contact Us <ArrowUpRight size={17} />
            </SecondaryButton>}
          <IconButton label="Menu" className="menu-toggle" aria-haspopup="dialog" aria-expanded={overlay === 'drawer'}
            onClick={() => setOverlay('drawer')}><Menu /></IconButton>
        </div>
      </div>
    </header>
    <Modal label="Navigation" className="drawer" open={overlay === 'drawer'} onClose={close}>
      <Drawer close={close} search={search} whatsapp={whatsapp} whatsappEnabled={whatsappEnabled} whatsappMessage={whatsappGeneralMessage} />
    </Modal>
    <Modal label="Store search" className="search-modal" open={overlay === 'search'} onClose={close}>
      <Search close={close} />
    </Modal>
  </>
}

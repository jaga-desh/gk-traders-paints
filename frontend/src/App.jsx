import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import SiteRoutes from './routes/SiteRoutes'
import { applyRouteMetadata } from './utils/seo'

export default function App() {
  const location = useLocation()
  const routeKey = location.pathname + location.hash
  const initial = useRef(routeKey)
  const [session, setSession] = useState(null)
  useEffect(() => {
    if (!session) return
    const timer = setTimeout(() => setSession(null), 15 * 60 * 1000)
    return () => clearTimeout(timer)
  }, [session])

  // Set route focus before the visitor can open a dialog on the new page.
  useLayoutEffect(() => {
    const page = document.querySelector('main h1')?.innerText.replace(/\s+/g, ' ')
    applyRouteMetadata({
      pathname: location.pathname,
      title: location.pathname === '/' || !page ? 'G.K Traders Paints' : page + ' | G.K Traders Paints',
      description: 'Discover paints, coatings, colours and painting tools at G.K Traders Paints.',
      siteOrigin: import.meta.env.VITE_PUBLIC_SITE_URL,
    })
    const target = document.getElementById(location.hash.slice(1))
    if (target) {
      target.scrollIntoView({ block: 'center' })
      target.focus({ preventScroll: true })
    } else {
      window.scrollTo(0, 0)
      const active = document.activeElement
      const followedLink = active?.tagName === 'A' && new URL(active.href).pathname === location.pathname
      if (routeKey !== initial.current && (active === document.body || followedLink)) {
        document.getElementById('main')?.focus({ preventScroll: true })
      }
    }
  }, [location.pathname, location.hash, routeKey])

  return <>
    <a className="skip" href="#main">Skip to content</a>
    <SiteRoutes session={session} onSession={setSession} />
  </>
}

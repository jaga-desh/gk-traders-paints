import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import SiteRoutes from './routes/SiteRoutes'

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
    document.title = location.pathname === '/' || !page ? 'G.K Traders Paints' : page + ' | G.K Traders Paints'
    const target = document.getElementById(location.hash.slice(1))
    if (target) {
      target.scrollIntoView({ block: 'center' })
      target.focus({ preventScroll: true })
    } else {
      window.scrollTo(0, 0)
      if (routeKey !== initial.current) document.getElementById('main')?.focus({ preventScroll: true })
    }
  }, [location.pathname, location.hash, routeKey])

  return <>
    <a className="skip" href="#main">Skip to content</a>
    <SiteRoutes session={session} onSession={setSession} />
  </>
}

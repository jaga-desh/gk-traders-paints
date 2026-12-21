import { useEffect, useRef, useState } from 'react'
import { useReducedMotionPreference } from '../../hooks/useReducedMotionPreference'

export default function Reveal({ children, scroll = false, className = '' }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  const reduced = useReducedMotionPreference()

  useEffect(() => {
    if (reduced) return
    if (!scroll || !window.IntersectionObserver) {
      const frame = window.requestAnimationFrame(() => setVisible(true))
      return () => window.cancelAnimationFrame(frame)
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    }, { threshold: 0.06 })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [scroll, reduced])

  return <div ref={ref} className={[className, 'reveal', scroll && 'reveal-scroll', (visible || reduced) && 'is-visible'].filter(Boolean).join(' ')}>
    {children}
  </div>
}

import { useEffect, useState } from 'react'
import { useReducedMotionPreference } from './useReducedMotionPreference'

export function supportsWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'low-power' })
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

export function useScene(ref, disabled = false) {
  const reduced = useReducedMotionPreference()
  const [active, setActive] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const node = ref.current
    if (disabled || reduced || !node || !window.IntersectionObserver || !window.ResizeObserver) return
    let intersects = false
    let capable
    function sync() {
      const visible = intersects && !document.hidden
      if (visible && capable === undefined) {
        capable = supportsWebGL()
        setEnabled(capable)
      }
      setActive(visible && !!capable)
    }
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry.isIntersecting
      sync()
    })
    const resize = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(node)
    resize.observe(node)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      resize.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [ref, disabled, reduced])
  return { active, enabled: enabled && !reduced && !disabled, width }
}

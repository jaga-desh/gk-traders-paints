import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import SceneErrorBoundary from './core/SceneErrorBoundary'
import SceneLoader from './fallbacks/SceneLoader'
import SceneFallback from './fallbacks/SceneFallback'
import { useScene } from '../../hooks/useScene'
import { renderBudget } from './utils/options'
import './scene.css'

const AdaptiveCanvas = lazy(() => import('./core/AdaptiveCanvas'))

export default function SceneContainer({
  scene, fallback = <SceneFallback />, loading = <SceneLoader />, className = '', staticOnly = false,
  quality = 'auto', label, background, onStatus, ...props
}) {
  const frame = useRef(null)
  const recoveryTimer = useRef(null)
  const failureTimer = useRef(null)
  const failureCount = useRef(0)
  const contextLost = useRef(false)
  const [state, setState] = useState('loading')
  const [generation, setGeneration] = useState(0)
  const { active, enabled, width } = useScene(frame, staticOnly)
  const status = !enabled ? 'static' : state
  const budget = renderBudget(quality, width, navigator.hardwareConcurrency, navigator.deviceMemory)
  const ready = useCallback(() => {
    if (contextLost.current) return
    window.clearTimeout(failureTimer.current)
    failureCount.current = 0
    setState('ready')
  }, [])
  const fail = useCallback(() => {
    setState('error')
    if (contextLost.current || failureCount.current >= 3) return
    failureCount.current += 1
    window.clearTimeout(failureTimer.current)
    failureTimer.current = window.setTimeout(() => {
      setGeneration(value => value + 1)
      setState('loading')
    }, failureCount.current * 1500)
  }, [])
  const lost = useCallback(() => {
    contextLost.current = true
    setState('error')
  }, [])
  const recover = useCallback(() => {
    if (!contextLost.current) return
    contextLost.current = false
    // Keep the renderer mounted through context loss so React Three Fiber can
    // resume it on the original canvas after the browser restores the context.
    window.clearTimeout(recoveryTimer.current)
    setState('loading')
    recoveryTimer.current = window.setTimeout(() => {
      setState('ready')
    }, 750)
  }, [])
  useEffect(() => () => {
    window.clearTimeout(recoveryTimer.current)
    window.clearTimeout(failureTimer.current)
  }, [])
  useEffect(() => { onStatus?.(status) }, [status, onStatus])

  return <div ref={frame} className={'scene-container ' + className} style={{ background }}
    data-state={status} data-active={active} role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label}>
    <div className="scene-static">{fallback}</div>
    {status === 'loading' && loading}
    {enabled && <SceneErrorBoundary key={generation} onError={fail}>
      <Suspense fallback={null}>
        <AdaptiveCanvas {...props} scene={scene} active={active} budget={budget} ready={ready}
          onContextLost={lost} onContextRestored={recover} />
      </Suspense>
    </SceneErrorBoundary>}
  </div>
}

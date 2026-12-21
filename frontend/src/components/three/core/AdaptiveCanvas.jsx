import { useEffect, useLayoutEffect, useRef, Suspense } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AdaptiveDpr } from '@react-three/drei'
import { MathUtils } from 'three'
import StudioLighting from '../lighting/StudioLighting'
import { SceneSettings } from '../hooks/useMotion'

function Stage({ scene: Scene, sceneProps, size, input, rotation, zoom, active, speed, animate, ready, budget, studio }) {
  const pivot = useRef(null)
  const started = useRef(false)
  const viewport = useThree(s => s.viewport)
  const invalidate = useThree(s => s.invalidate)
  const scale = Math.min(viewport.width / size[0], viewport.height / size[1])
  useLayoutEffect(() => {
    if (active) invalidate()
  }, [active, invalidate, speed, rotation, zoom, sceneProps, studio])
  // Keep idle previews still. Small previews need fewer frames even on high-refresh screens.
  useEffect(() => {
    if (!active || !animate || !speed) return
    const timer = window.setInterval(() => invalidate(), 1000 / (budget.low ? 24 : 48))
    return () => window.clearInterval(timer)
  }, [active, animate, speed, budget.low, invalidate])
  useFrame(({ gl, performance }, delta) => {
    if (!active) return
    const root = pivot.current
    root.rotation.set(input.current.x, input.current.y + MathUtils.degToRad(rotation), 0)
    if (!started.current) {
      started.current = true
      ready()
    }
    if (delta > 0.055 && speed > 0 && !budget.low) performance.regress()
    if (import.meta.env.DEV) {
      const { dataset } = gl.domElement
      dataset.yaw = root.rotation.y.toFixed(3)
      dataset.zoom = String(zoom)
      dataset.frames = String(gl.info.render.frame)
      dataset.calls = String(gl.info.render.calls)
      dataset.triangles = String(gl.info.render.triangles)
      dataset.dpr = String(gl.getPixelRatio())
    }
  })
  return <SceneSettings.Provider value={{ ...budget, speed }}>
    <StudioLighting preset={studio} />
    <group scale={scale * zoom}>
      <group ref={pivot}><Scene {...sceneProps} /></group>
    </group>
    <AdaptiveDpr />
  </SceneSettings.Provider>
}

export default function AdaptiveCanvas({
  active, budget, camera = [0, 0, 9], size = [5.3, 5.3], rotation = 0, zoom = 1,
  speed = 1, animate = true, interactive = true, reset = 0, onContextLost, onContextRestored,
  liveClassName = '', ...props
}) {
  const input = useRef({ x: 0, y: 0 })
  const drag = useRef(null)
  const draw = useRef(null)
  useLayoutEffect(() => {
    input.current = { x: 0, y: 0 }
    draw.current?.()
  }, [reset])
  function move(event) {
    const start = drag.current
    if (!interactive || !start || start.id !== event.pointerId) return
    input.current.y = start.y + (event.clientX - start.left) * 0.012
    input.current.x = MathUtils.clamp(start.x + (event.clientY - start.top) * 0.01, -1.3, 1.3)
    draw.current?.()
  }
  return <div className={'scene-live ' + liveClassName + (interactive ? ' draggable' : '')}
    onPointerDown={event => {
      if (!interactive || !event.isPrimary) return
      drag.current = { ...input.current, id: event.pointerId, left: event.clientX, top: event.clientY }
      event.target.setPointerCapture(event.pointerId)
    }}
    onPointerMove={move} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
    <Canvas flat frameloop={active ? 'demand' : 'never'}
      dpr={[0.8, budget.dpr]} performance={{ min: 0.7, debounce: 1400 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      camera={{ position: camera, fov: 34, near: 0.1, far: 100 }}
      onCreated={({ invalidate, gl }) => {
        draw.current = invalidate
        const canvas = gl.domElement
        const restore = () => canvas.addEventListener('webglcontextrestored', () => {
          draw.current?.()
          onContextRestored()
        }, { once: true })
        canvas.addEventListener('webglcontextlost', event => {
          event.preventDefault()
          restore()
          onContextLost()
        })
        if (gl.getContext().isContextLost()) {
          restore()
          onContextLost()
        }
      }}>
      <Suspense fallback={null}>
        <Stage {...props} input={input} active={active} size={size} budget={budget} speed={speed}
          rotation={rotation} zoom={zoom} animate={animate} />
      </Suspense>
    </Canvas>
  </div>
}

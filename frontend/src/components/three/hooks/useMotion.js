import { createContext, useContext, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export const SceneSettings = createContext({ speed: 1, low: false, segments: 80 })
export const useSettings = () => useContext(SceneSettings)

export function useDisposable(resource) {
  useEffect(() => () => resource.dispose(), [resource])
  return resource
}

export function useMotion(update, speed = 1) {
  const settings = useSettings()
  const time = useRef(0)
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.065) * settings.speed * speed
    time.current += dt
    update(time.current, dt, state)
  })
}

export function useFloat({ intensity = 1, rotationSpeed = 0.32, interactive = true } = {}) {
  const ref = useRef(null)
  useMotion((t, dt, { pointer }) => {
    const group = ref.current
    if (!group) return
    group.position.y = Math.sin(1.35 * t) * 0.07 * intensity
    group.rotation.y = Math.sin(t * rotationSpeed) * 0.23 * intensity + (interactive ? pointer.x * 0.12 : 0)
    group.rotation.x = Math.sin(t * 0.83) * 0.035 * intensity - (interactive ? pointer.y * 0.075 : 0)
  })
  return ref
}

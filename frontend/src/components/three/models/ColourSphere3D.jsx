import { useRef } from 'react'
import { useFloat, useMotion, useSettings } from '../hooks/useMotion'
import { grainMap, useMap } from '../materials/textures'
import { Paint } from '../materials/Surfaces'
import { finishes } from '../utils/options'

export default function ColourSphere3D({ colour = '#e45488', finish = 'glossy', roughness, radius = 1.58, ...motion }) {
  const float = useFloat(motion)
  const sphere = useRef(null)
  const { segments } = useSettings()
  const grain = useMap(grainMap,'pigment')
  useMotion(t => { sphere.current.rotation.y = t*(motion.rotationSpeed ?? .3) })
  return <group ref={float}>
    <mesh ref={sphere}>
      <sphereGeometry args={[radius,segments,segments/2]} />
      <Paint colour={colour} finish={finish} roughness={roughness ?? finishes[finish]?.roughness ?? .3}
        bumpMap={grain} bumpScale={finish === 'matte' ? .006 : .0016} />
    </mesh>
  </group>
}

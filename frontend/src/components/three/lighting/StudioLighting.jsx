import { useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { presets } from '../utils/options'
import { studioMap, useMap } from '../materials/textures'

export default function StudioLighting({ preset = 'bright' }) {
  const scene = useThree(state => state.scene)
  const map = useMap(studioMap)
  const rig = presets[preset] || presets.bright
  useLayoutEffect(() => {
    const old = scene.environment
    const intensity = scene.environmentIntensity
    scene.environment = map
    scene.environmentIntensity = rig.reflections
    return () => {
      scene.environment = old
      scene.environmentIntensity = intensity
    }
  }, [scene, map, rig])
  return <>
    <ambientLight intensity={0.21} />
    <directionalLight position={[-5,6,5]} color={rig.key} intensity={rig.intensity} />
    <directionalLight position={[5,0,4]} color={rig.fill} intensity={0.48} />
    <directionalLight position={[2,5,-4]} intensity={1.85} />
  </>
}

import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Object3D } from 'three'
import { randomSequence } from '../materials/textures'
import { useMotion, useSettings } from '../hooks/useMotion'
import { carnival } from '../utils/options'
import { tau } from '../utils/geometry'

export default function PaintDroplets3D({ palette = carnival, count = 16, spread = 2, seed = 109, speed = 1 }) {
  const ref = useRef(null)
  const { low } = useSettings()
  const total = Math.min(low ? 20 : 48, Math.max(0,Math.round(count)))
  const target = useMemo(() => new Object3D(),[])
  const data = useMemo(() => {
    const rand = randomSequence(seed)
    return Array.from({ length: total },(_,i) => {
      const a = tau*(i+rand()*.57)/total
      const r = spread*(.74+rand()*.29)
      return [Math.cos(a)*r,Math.sin(a)*r,(rand()-.6)*1.85,.042+.108*rand()**2,a]
    })
  },[total,spread,seed])
  useLayoutEffect(() => {
    for (let i=0;i<total;i++) ref.current.setColorAt(i,new Color(palette[i%palette.length]))
    if (total) ref.current.instanceColor.needsUpdate = true
  },[palette,total])
  useMotion(t => {
    data.forEach(([x,y,z,r,a],i) => {
      const phase = a*4+t
      target.position.set(x+.06*Math.cos(phase), y+.09*Math.sin(phase), z)
      target.scale.set(r,r*(1.26+.2*Math.cos(a*3)),r)
      target.rotation.set(.28*Math.cos(phase),0,a-1.57+.23*Math.sin(phase))
      target.updateMatrix()
      ref.current.setMatrixAt(i,target.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  },speed)
  return <instancedMesh ref={ref} args={[undefined,undefined,total]} frustumCulled={false}>
    <sphereGeometry args={[1,low ? 12 : 20,low ? 8 : 12]} />
    <meshStandardMaterial roughness={.118} metalness={.07} />
  </instancedMesh>
}

import { useMemo } from 'react'
import { Box3, Vector3 } from 'three'

export default function VerifiedModel({ model }) {
  const { center, scale } = useMemo(() => {
    const bounds = new Box3().setFromObject(model)
    const size = bounds.getSize(new Vector3())
    return { center: bounds.getCenter(new Vector3()).negate(), scale: 3.75 / (Math.max(size.x,size.y,size.z) || 1) }
  },[model])
  return <group scale={scale}><group position={center}><primitive object={model} /></group></group>
}

import { lazy } from 'react'
import { Shadow } from '../materials/Surfaces'

const tools = {
  bucket: lazy(() => import('../models/PaintBucket3D')),
  brush: lazy(() => import('../models/PaintBrush3D')),
  roller: lazy(() => import('../models/PaintRoller3D')),
  swatches: lazy(() => import('../models/ColourSwatch3D'))
}

export default function CategoryScene({ tool = 'bucket', ...props }) {
  const Tool = tools[tool] || tools.bucket
  const bucket = tool === 'bucket'
  return <>
    <Shadow />
    <group rotation={[bucket ? .32 : .08, -.16, bucket ? -.14 : .24]} scale={bucket ? 1.48 : 1}>
      <Tool {...props} />
    </group>
  </>
}

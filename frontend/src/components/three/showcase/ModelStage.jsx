import PaintBucket3D from '../models/PaintBucket3D'
import PaintBrush3D from '../models/PaintBrush3D'
import PaintRoller3D from '../models/PaintRoller3D'
import LiquidPaint3D from '../effects/LiquidPaint3D'
import PaintSplash3D from '../effects/PaintSplash3D'
import PaintDroplets3D from '../effects/PaintDroplets3D'
import ColourSphere3D from '../models/ColourSphere3D'
import ColourSwatch3D from '../models/ColourSwatch3D'
import PaintFill3D from '../models/PaintFill3D'
import { Shadow } from '../materials/Surfaces'

const models = {
  PaintBucket3D: [PaintBucket3D,[.29,-.07,-.14],1.48],
  PaintBrush3D: [PaintBrush3D,[.1,-.31,-.48]],
  PaintRoller3D: [PaintRoller3D,[.11,-.32,.23]],
  LiquidPaint3D: [LiquidPaint3D], PaintSplash3D: [PaintSplash3D],
  PaintDroplets3D: [PaintDroplets3D], ColourSphere3D: [ColourSphere3D],
  ColourSwatch3D: [ColourSwatch3D], PaintFill3D: [PaintFill3D]
}
export default function ModelStage({ model, ...settings }) {
  const [Object3D, rotation = [0,0,0], scale = 1] = models[model]
  return <>
    <Shadow width={4.3} y={-2.22} />
    <group rotation={rotation} scale={scale}><Object3D {...settings} /></group>
  </>
}

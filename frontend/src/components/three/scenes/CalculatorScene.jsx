import PaintFill3D from '../models/PaintFill3D'
import { Shadow } from '../materials/Surfaces'

export default function CalculatorScene({ levels, colour = '#11bb9f' }) {
  return <>
    <PaintFill3D levels={levels} colour={colour} />
    <Shadow y={levels?.length === 1 ? -2 : -1.38} width={4.6} />
  </>
}

import ColourSphere3D from '../models/ColourSphere3D'
import ColourSwatch3D from '../models/ColourSwatch3D'
import { Shadow } from '../materials/Surfaces'

export default function ColourStudioScene({ colour, finish, roughness, onSelect, items }) {
  const safeColour = /^#[0-9a-f]{6}$/i.test(colour || '') ? colour : '#ff781f'
  const safeFinish = ['matte', 'glossy', 'satin', 'semi-gloss', 'metallic'].includes(finish) ? finish : 'matte'
  const swatches = (items || []).map(item => Array.isArray(item) ? item : [item.name || 'Illustrative colour', item.hex])
    .filter(item => typeof item[0] === 'string' && /^#[0-9a-f]{6}$/i.test(item[1] || ''))
  return <>
    <Shadow y={-2.38} width={4.4} />
    <ColourSwatch3D items={swatches} mode="spectrum" selected={safeColour} onSelect={onSelect} finish={safeFinish} />
    <group position-z={.35}><ColourSphere3D radius={1.04} colour={safeColour} finish={safeFinish} roughness={roughness} /></group>
  </>
}

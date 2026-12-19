import PaintBucket3D from '../models/PaintBucket3D'
import PaintBrush3D from '../models/PaintBrush3D'
import PaintRoller3D from '../models/PaintRoller3D'
import ColourSphere3D from '../models/ColourSphere3D'
import PaintSplash3D from '../effects/PaintSplash3D'
import { Shadow } from '../materials/Surfaces'

const palette = ['#FF781F', '#62C9F5', '#FF7295', '#A78BFA', '#FFD43B', '#78DFC0']

export default function ProductCatalogueScene() {
  return <>
    <Shadow y={-2.2} width={5.8} opacity={0.16} />
    <group position={[0, -0.55, -0.85]} rotation-z={-0.08} scale={[1.35, 0.92, 1]}>
      <PaintSplash3D palette={palette} count={12} />
    </group>
    <group position={[0.18, -0.18, 0.7]} rotation={[0.05, -0.18, 0]} scale={0.74}>
      <PaintBucket3D colour="#FF781F" finish="glossy" rotationSpeed={0.13} intensity={0.08} />
    </group>
    <group position={[-2.2, -0.06, 0.3]} rotation-z={0.52} rotation-y={-0.16} scale={0.47}>
      <PaintBrush3D colour="#FF7295" rotationSpeed={0.14} intensity={0.07} />
    </group>
    <group position={[2.15, 0.25, 0.1]} rotation-z={-0.48} scale={0.43}>
      <PaintRoller3D colour="#FFD43B" handleColour="#F16A27" rotationSpeed={0.27} intensity={0.07} />
    </group>
    <group position={[-2.35, 1.64, -0.2]} scale={0.32}>
      <ColourSphere3D radius={0.42} colour="#62C9F5" finish="glossy" intensity={0.07} rotationSpeed={0.12} />
    </group>
    <group position={[2.55, -1.33, 0.36]} scale={0.2}>
      <ColourSphere3D radius={0.52} colour="#A78BFA" finish="matte" intensity={0.05} rotationSpeed={0.1} />
    </group>
  </>
}

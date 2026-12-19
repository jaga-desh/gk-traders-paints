import PaintBucket3D from '../models/PaintBucket3D'
import PaintBrush3D from '../models/PaintBrush3D'
import PaintRoller3D from '../models/PaintRoller3D'
import ColourSphere3D from '../models/ColourSphere3D'
import PaintSplash3D from '../effects/PaintSplash3D'
import { Shadow } from '../materials/Surfaces'

const palette = ['#FF781F', '#FF7295', '#A78BFA', '#62C9F5', '#FFD43B']

export default function AboutHeroScene() {
  return <>
    <Shadow y={-2.05} width={4.5} opacity={0.17} />
    <group position={[0, -0.08, -0.5]}>
      <PaintSplash3D palette={palette} scale={0.78} count={11} />
    </group>
    <group position={[0, -0.48, 0.72]} scale={0.63} rotation-y={-0.14}>
      <PaintBucket3D colour="#FF781F" finish="glossy" rotationSpeed={0.12} intensity={0.1} />
    </group>
    <group position={[-2.22, 0.08, 0.82]} rotation-z={-0.66} rotation-y={-0.12} scale={0.39}>
      <PaintBrush3D colour="#FF7295" rotationSpeed={0.12} intensity={0.08} />
    </group>
    <group position={[2.1, -0.1, 0.7]} rotation-z={0.58} scale={0.36}>
      <PaintRoller3D colour="#FFD43B" handleColour="#F16A27" rotationSpeed={0.3} intensity={0.08} />
    </group>
    <group position={[-2.55, 1.78, 0.18]} scale={0.32}>
      <ColourSphere3D radius={0.4} colour="#62C9F5" finish="glossy" intensity={0.07} rotationSpeed={0.16} />
    </group>
  </>
}

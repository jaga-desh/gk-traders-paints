import PaintBrush3D from '../models/PaintBrush3D'
import PaintBucket3D from '../models/PaintBucket3D'
import PaintRoller3D from '../models/PaintRoller3D'
import PaintDroplets3D from '../effects/PaintDroplets3D'
import PaintSplash3D from '../effects/PaintSplash3D'
import { Shadow } from '../materials/Surfaces'

function MessageBubble({ colour }) {
  return <group><mesh><sphereGeometry args={[.44,20,14]}/><meshStandardMaterial color={colour} roughness={.4}/></mesh>
    <mesh position={[-.25,-.28,0]} rotation-z={-.4}><coneGeometry args={[.16,.32,3]}/><meshStandardMaterial color={colour} roughness={.4}/></mesh>
    <mesh position={[-.13,.03,.38]}><sphereGeometry args={[.035,8,8]}/><meshStandardMaterial color="#252525"/></mesh>
    <mesh position={[.02,.03,.42]}><sphereGeometry args={[.035,8,8]}/><meshStandardMaterial color="#252525"/></mesh>
    <mesh position={[.17,.03,.38]}><sphereGeometry args={[.035,8,8]}/><meshStandardMaterial color="#252525"/></mesh></group>
}

export default function ContactScene({ colour = '#ff781f', finish }) {
  return <>
    <Shadow width={5} />
    <group position={[-.45,-.1,0]} rotation={[.16,-.25,.08]} scale={.9}><PaintBucket3D colour={colour} finish={finish}/></group>
    <group position={[1.35,-.75,-.35]} rotation-z={-.4} scale={.48}><PaintBucket3D colour="#62C9F5" intensity={.05}/></group>
    <group position={[-1.9,-.4,.3]} rotation-z={.27} scale={.47}><PaintBrush3D colour="#FF7295" intensity={.05}/></group>
    <group position={[1.8,.35,-.25]} rotation-z={-.35} scale={.4}><PaintRoller3D colour="#FFD43B" intensity={.05}/></group>
    <group position={[-1.3,1.32,.75]} scale={.65}><MessageBubble colour="#78DFC0"/></group>
    <group position={[1.2,1.38,.4]} scale={.55}><MessageBubble colour="#A78BFA"/></group>
    <group position={[0,-.7,-1]} scale={[1.1,.65,1]}><PaintSplash3D palette={[colour,'#FF7295','#62C9F5','#78DFC0']} count={8}/></group>
    <PaintDroplets3D palette={[colour, '#0dbac3', '#ffc323']} spread={2.2} count={11} />
  </>
}

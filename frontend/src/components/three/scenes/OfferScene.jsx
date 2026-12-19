import PaintBucket3D from '../models/PaintBucket3D'
import LiquidPaint3D from '../effects/LiquidPaint3D'
import PaintDroplets3D from '../effects/PaintDroplets3D'
import { Shadow } from '../materials/Surfaces'
import PaintBrush3D from '../models/PaintBrush3D'
import PaintRoller3D from '../models/PaintRoller3D'
import PaintSplash3D from '../effects/PaintSplash3D'

function Gift({ colour, ribbon }) {
  return <group>
    <mesh><boxGeometry args={[.65,.55,.65]}/><meshStandardMaterial color={colour} roughness={.4}/></mesh>
    <mesh position-y={.3}><boxGeometry args={[.73,.09,.73]}/><meshStandardMaterial color={colour} roughness={.4}/></mesh>
    <mesh position-y={.02}><boxGeometry args={[.12,.65,.74]}/><meshStandardMaterial color={ribbon} roughness={.45}/></mesh>
    <mesh position-y={.02}><boxGeometry args={[.74,.65,.12]}/><meshStandardMaterial color={ribbon} roughness={.45}/></mesh>
    <mesh position-y={.43} rotation-z={.7}><torusGeometry args={[.14,.045,8,20,Math.PI*1.6]}/><meshStandardMaterial color={ribbon}/></mesh>
  </group>
}

export default function OfferScene({ colour = '#ff3974', finish, palette }) {
  return <>
    <Shadow width={5.3} />
    <group position={[0,.32,-.85]} scale={1.12}><LiquidPaint3D palette={palette} thickness={1.4} /></group>
    <group position={[0,-.55,-1]} scale={[1.1,.7,1]}><PaintSplash3D count={8} palette={palette}/></group>
    <group rotation={[.32,.1,.24]} position-z={.49}>
      <PaintBucket3D colour={colour} finish={finish} size={1.18} />
    </group>
    <group position={[-2.05,-.5,.1]} rotation-z={.28} scale={.48}><PaintBrush3D colour="#FF7295" intensity={.04}/></group>
    <group position={[2.05,.3,-.2]} rotation-z={-.34} scale={.4}><PaintRoller3D colour="#FFD43B" intensity={.04}/></group>
    <group position={[-1.6,1.35,.5]} rotation-z={-.23} scale={.8}><Gift colour="#62C9F5" ribbon="#fff9ed"/></group>
    <group position={[1.5,-1.05,.8]} rotation-z={.19} scale={.62}><Gift colour="#A78BFA" ribbon="#FFD43B"/></group>
    <PaintDroplets3D spread={2.29} count={11} palette={palette} />
  </>
}

import PaintBucket3D from '../models/PaintBucket3D'
import PaintBrush3D from '../models/PaintBrush3D'
import PaintRoller3D from '../models/PaintRoller3D'
import PaintSplash3D from '../effects/PaintSplash3D'
import PaintDroplets3D from '../effects/PaintDroplets3D'
import { Shadow } from '../materials/Surfaces'
import { useSettings } from '../hooks/useMotion'

export default function HomepageHeroScene({ colour = '#ff6816', finish, interactive = true }) {
  const { low } = useSettings()
  return <>
    <Shadow width={6.7} opacity={.24} y={-2.2} />
    <group position={[0,0,-.73]} scale={[1.63,1.08,1]} rotation-z={.13}>
      <PaintSplash3D palette={[colour,'#fc3264','#00c9bd']} count={0} />
    </group>
    <group position={[-2.16,.04,-.25]} rotation={[.06,.25,.46]} scale={.92}>
      <PaintBrush3D colour="#f9326d" interactive={interactive} />
    </group>
    <group position={[1.91,.7,-.53]} rotation={[.15,-.2,-.42]} scale={.75}>
      <PaintRoller3D colour="#ffbd11" interactive={interactive} />
    </group>
    <group position={[1.86,-.87,.24]} rotation={[.27,-.26,.24]}>
      <PaintBucket3D colour="#06bfc0" finish={finish} size={.79} interactive={interactive} rotationSpeed={.54} />
    </group>
    <group position={[-.35,.06,.54]} rotation={[.31,-.065,-.17]}>
      <PaintBucket3D colour={colour} finish={finish} size={1.32} interactive={interactive} />
    </group>
    <group scale={[1.58,1,1]} position-z={-.4}>
      <PaintDroplets3D count={low ? 10 : 18} spread={2.38} />
    </group>
  </>
}

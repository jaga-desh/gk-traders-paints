import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import { validateLevels } from '../utils/options'
import { Metal, Paint } from '../materials/Surfaces'
import { useSettings } from '../hooks/useMotion'

function Vessel({ percent, colour, x }) {
  const liquid = useRef(null)
  const initial = useRef(percent/100)
  const { speed, segments } = useSettings()
  useFrame(({ invalidate, gl },dt) => {
    const target = percent/100
    const level = liquid.current
    const next = MathUtils.damp(level.scale.y,target,6*speed,Math.min(dt,.08))
    level.scale.y = !speed || Math.abs(target-next)<.0005 ? target : next
    level.visible = level.scale.y > 0
    if (level.scale.y !== target) invalidate()
    if (import.meta.env.DEV && x >= 0) gl.domElement.dataset.fill = String(level.scale.y)
  })
  return <group position-x={x}>
    <mesh><cylinderGeometry args={[1.16,1.16,2.58,segments,1,true]} />
      <meshStandardMaterial transparent opacity={.15} depthWrite={false} color="#b3ddf7" roughness={.23} side={2} />
    </mesh>
    <group ref={liquid} position-y={-1.29} scale-y={initial.current}>
      <mesh position-y={1.29}>
        <cylinderGeometry args={[1.134,1.134,2.58,segments]} /><Paint colour={colour} />
      </mesh>
    </group>
    <mesh position-y={-1.33}><cylinderGeometry args={[1.15,1.15,.085,segments]} /><Metal brushed /></mesh>
    {[-1.29,1.29].map(y => <mesh key={y} position-y={y} rotation-x={Math.PI/2}>
      <torusGeometry args={[1.16,.067,10,segments]} /><Metal />
    </mesh>)}
    {Array.from({ length: 9 },(_,i) => <mesh key={i} position={[0,1.032-i*.258,1.174]}>
      <boxGeometry args={[i === 4 ? .51 : .28,.026,.018]} /><meshStandardMaterial color="#27202d" />
    </mesh>)}
  </group>
}

export default function PaintFill3D({ levels, colour }) {
  const values = validateLevels(levels)
  return <group scale={Math.min(1.21,4.6/(values.length*2.65))} rotation-x={.21}>
    {values.map((value,index) => <Vessel key={index} x={(index-(values.length-1)/2)*2.72} percent={value} colour={colour} />)}
  </group>
}

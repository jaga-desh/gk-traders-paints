import { useLayoutEffect, useMemo, useRef } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Color, DoubleSide, Object3D, Path, Shape } from 'three'
import { useDisposable, useFloat, useSettings } from '../hooks/useMotion'
import { Metal, Paint } from '../materials/Surfaces'
import { grainMap, randomSequence, useMap } from '../materials/textures'
import { surface, tau, bell } from '../utils/geometry'

function handleShape() {
  const s = new Shape()
  s.moveTo(-.6,.25)
  s.lineTo(.6,.25)
  s.bezierCurveTo(.6,-.32,.108,-.054,.133,-.71)
  s.bezierCurveTo(.14,-1.04,.32,-1.51,.156,-1.86)
  s.quadraticCurveTo(0,-2.06,-.156,-1.86)
  s.bezierCurveTo(-.32,-1.51,-.14,-1.04,-.133,-.71)
  s.bezierCurveTo(-.108,-.054,-.6,-.32,-.6,.25)
  const hole = new Path()
  hole.absarc(0,-1.68,.098,0,tau,true)
  s.holes.push(hole)
  return s
}

function Bristles({ low }) {
  const bundle = useRef(null)
  const count = low ? 160 : 360
  useLayoutEffect(() => {
    const random = randomSequence(826)
    const fibre = new Object3D()
    const tone = new Color()
    for (let i=0;i<count;i++) {
      const x = random()-.5
      fibre.position.set(1.22*x,1.15,(i%2 ? 1 : -1) * (.144 + random()*.03))
      fibre.rotation.z = -x * .065 + (random()-.5)*.024
      fibre.scale.set(.006+random()*.012,1.28+random()*.09,.012)
      fibre.updateMatrix()
      bundle.current.setMatrixAt(i,fibre.matrix)
      bundle.current.setColorAt(i,tone.setHSL(.091+random()*.015,.56,.4+random()*.43))
    }
    bundle.current.instanceMatrix.needsUpdate = true
    bundle.current.instanceColor.needsUpdate = true
  }, [count])
  return <instancedMesh ref={bundle} args={[undefined,undefined,count]}>
    <cylinderGeometry args={[.72,1,1,4]} /><meshStandardMaterial roughness={.9} />
  </instancedMesh>
}

export default function PaintBrush3D({ colour = '#fa4164', finish = 'glossy', ...motion }) {
  const float = useFloat(motion)
  const { low } = useSettings()
  const wood = useMap(grainMap,'wood')
  const handle = useMemo(handleShape,[])
  const tip = useDisposable(useMemo(() => {
    const round = x => Math.sign(x) * Math.pow(Math.abs(x),.25)
    return surface(12,low ? 80 : 160,(u,v) => {
      const a = u*tau
      const x = round(Math.sin(a))
      const edge = 1.46 - .071*Math.sin(5*x) - .24*bell(x,-.52,.1) - .105*bell(x,.33,.105)
      const top = 1.944 + x*.04 + .009*Math.sin(17*x)
      const row = [[.85,edge+.058],[.984,edge+.014],[1,edge],[1.02,edge+.015],[1.015,edge+.053],
        [1,(top+edge)/2],[.987,top-.055],[.974,top-.008],[.952,top+.013],[.928,top+.019],
        [.89,top+.02],[.45,top+.022],[0,1.967]][Math.round(12*v)]
      return [x*.693*row[0],row[1],round(Math.cos(a))*.229*row[0]]
    })
  },[low]))
  return <group ref={float}>
    <mesh position-z={-.105}>
      <extrudeGeometry args={[handle,{ depth:.21, bevelSize:.042, bevelThickness:.036, bevelSegments:4, curveSegments:16 }]} />
      <meshStandardMaterial map={wood} roughness={.38} />
    </mesh>
    <RoundedBox args={[1.23,1.23,.32]} radius={.034} position-y={1.135}>
      <meshStandardMaterial color="#deb579" roughness={.83} />
    </RoundedBox>
    <Bristles low={low} />
    <mesh geometry={tip}><Paint colour={colour} finish={finish} side={DoubleSide} /></mesh>
    <RoundedBox args={[1.336,.74,.448]} radius={.063} position-y={.324}><Metal brushed /></RoundedBox>
    {[.065,.545,.61].map(y => <RoundedBox key={y} args={[1.35,.029,.462]} radius={.013} position-y={y}><Metal /></RoundedBox>)}
    {[-1,1].map(side => <group key={side} position-z={side*.219}>
      {[-.478,0,.478].map(x => <mesh position={[x,.24,0]} scale={[1,1,.35]} key={x}>
        <sphereGeometry args={[.053,16,10]} /><Metal />
      </mesh>)}
    </group>)}
    {[[.82,1.89,.11,.076],[-.83,1.29,0,.055],[.95,1.71,0,.035]].map(([x,y,z,r]) =>
      <mesh key={x} position={[x,y,z]} scale-y={1.22}><sphereGeometry args={[r,18,12]} /><Paint colour={colour} /></mesh>)}
  </group>
}

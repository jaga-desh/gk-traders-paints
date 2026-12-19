import { useMemo, useRef } from 'react'
import { Vector2 } from 'three'
import { useFloat, useMotion, useSettings } from '../hooks/useMotion'
import { grainMap, useMap } from '../materials/textures'
import { Metal } from '../materials/Surfaces'
import { curve } from '../utils/geometry'

const profile = pts => pts.map(([r,y]) => new Vector2(r,y))
const pad = profile([[0,-1.34],[.36,-1.34],[.4,-1.33],[.445,-1.3],[.464,-1.25],[.464,1.25],[.445,1.3],[.4,1.33],[0,1.34]])
const grip = profile([[0,-1.94],[.15,-1.94],[.204,-1.91],[.227,-1.81],[.224,-1.72],[.177,-1.46],
  [.154,-1.13],[.18,-.92],[.213,-.86],[.233,-.82],[.233,-.757],[.2,-.726],[.09,-.71],[0,-.71]])

export default function PaintRoller3D({ colour = '#ffc035', handleColour = '#15557a', rotationSpeed = .6, ...motion }) {
  const float = useFloat({ ...motion, rotationSpeed })
  const cylinder = useRef(null)
  const { segments, low } = useSettings()
  const grain = useMap(grainMap, 'nap')
  const frame = useMemo(() => curve([[1.1,1.14,0],[1.37,1.14,0],[1.51,1.108,0],[1.59,.984,0],[1.59,.44,0],
    [1.56,.33,0],[1.46,.25,0],[.14,-.17,0],[.04,-.225,0],[0,-.32,0],[0,-.9,0]]),[])
  useMotion(t => { cylinder.current.rotation.y = t*rotationSpeed })
  return <group ref={float}>
    <group rotation-z={-Math.PI/2} position={[-.13,1.14,0]}>
      <group ref={cylinder}>
        <mesh>
          <latheGeometry args={[pad,segments]} />
          <meshStandardMaterial color={colour} roughness={.54} bumpMap={grain} bumpScale={.11} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[.466,.466,2.49,segments,low ? 48 : 110, true]} />
          <meshStandardMaterial color={colour} roughness={.62} displacementMap={grain} displacementScale={.024}
            bumpMap={grain} bumpScale={.49} />
        </mesh>
      </group>
      {[-1,1].map(side => <group key={side} position-y={side*1.342}>
        <mesh><cylinderGeometry args={[.31,.31,.025,32]} /><meshStandardMaterial color="#fff2db" /></mesh>
        <mesh><cylinderGeometry args={[.188,.188,.061,32]} /><meshStandardMaterial color={handleColour} /></mesh>
        <mesh><cylinderGeometry args={[.091,.091,.08,24]} /><Metal /></mesh>
      </group>)}
    </group>
    <mesh><tubeGeometry args={[frame,64,.054,10,false]} /><Metal /></mesh>
    <mesh><latheGeometry args={[grip,32]} /><meshStandardMaterial color={handleColour} roughness={.36} /></mesh>
    {[-1.83,-1.74,-.785].map(y => <mesh key={y} position-y={y} rotation-x={Math.PI/2}>
      <torusGeometry args={[y> -1 ? .228 : .222,.012,8,32]} /><meshStandardMaterial color="#ff9d20" />
    </mesh>)}
    <mesh position-y={-.68}><cylinderGeometry args={[.099,.13,.131,24]} /><Metal /></mesh>
  </group>
}

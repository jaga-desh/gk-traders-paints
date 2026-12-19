import { useMemo } from 'react'
import { Vector2 } from 'three'
import { useDisposable, useFloat, useSettings } from '../hooks/useMotion'
import { useMap, labelMap } from '../materials/textures'
import { Metal, Paint } from '../materials/Surfaces'
import { surface, curve, polar, tau } from '../utils/geometry'

function dripSheet(segments) {
  // Connect the meniscus, rolled rim, exterior film and rounded drip lips.
  const drops = [[-.79,.52,.12],[-.56,.18,.085],[.58,.35,.095],[.76,.17,.08],[1.03,.59,.14],
    [1.64,.28,.17],[2.36,.43,.17],[-2.34,.35,.095],[-1.58,.45,.115]]
  return surface(14, segments*4, (u,v) => {
    const angle = (u-.5)*tau
    const a = angle - .44*Math.sin(angle)
    const extent = drops.reduce((d,[p,h,w]) => {
      const t = (a-p)/w
      return d + h / (1 + .23*t*t + .47*t**6)
    }, 0)
    const y = .965 - extent - .024*Math.sin(a*9)
    const r = 1 + .037*(y-1)
    const ring = [[.91,1.021],[.963,1.04],[.979,1.084],[1.025,1.099],[1.068,1.068],
      [1.073,1.035],[1.055,1.01],[1.04,.998],[r+.027,y+.045],[r+.036,y+.025],
      [r+.035,y+.007],[r+.023,y-.01],[r+.008,y-.013],[r-.01,y-.005],[r-.02,y+.014]]
    const [radius,height] = ring[Math.round(v*14)]
    return polar(a,radius,height)
  })
}

function Handle({ segments }) {
  const path = useMemo(() => curve(Array.from({ length: 25 }, (_,i) => {
    const a = Math.PI*i/24
    return [1.105*Math.cos(a), .64 - 1.46*Math.sin(a), 1.13*Math.sin(a)]
  })),[])
  return <>
    <mesh><tubeGeometry args={[path, segments, .023, 8, false]} /><Metal color="#b1b3bd" /></mesh>
    {[-1,1].map(side => <group key={side} position={[side*1.025,.64,0]} rotation-z={Math.PI/2}>
      <mesh><cylinderGeometry args={[.138,.138,.095,24]} /><Metal brushed /></mesh>
      <mesh position-y={-.061*side}><cylinderGeometry args={[.087,.087,.055,24]} /><Metal /></mesh>
    </group>)}
  </>
}

export default function PaintBucket3D({ colour = '#ff6412', size = 1, rotationSpeed = .35, intensity = 1,
  lid = false, label = true, finish = 'glossy', interactive = true }) {
  const { segments } = useSettings()
  const float = useFloat({ intensity, rotationSpeed, interactive })
  const map = useMap(labelMap,colour)
  const shell = useMemo(() => [[0,-1.056],[.885,-1.056],[.928,-1.04],[.935,-1],[1.01,.995],
    [1.026,1.036],[1.015,1.068],[.949,1.068],[.94,1.034],[.91,-.98],[0,-.98]].map(p => new Vector2(...p)),[])
  const drips = useDisposable(useMemo(() => dripSheet(segments),[segments]))
  return <group ref={float} scale={size}>
    <mesh><latheGeometry args={[shell,segments]} /><Metal brushed /></mesh>
    {label && <mesh rotation-y={Math.PI}>
      <cylinderGeometry args={[1.012,.944,1.866,segments,1,true]} />
      <meshStandardMaterial map={map} roughness={.55} />
    </mesh>}
    {[[1.016,1.048,.052],[.948,1.056,.021],[1.01,.965,.016],[.936,-1.004,.04],[.941,-.94,.014]].map(([r,y,t]) =>
      <mesh key={y} position-y={y} rotation-x={Math.PI/2}>
        <torusGeometry args={[r,t,10,segments]} /><Metal />
      </mesh>)}
    <Handle segments={segments} />
    {lid ? <group position-y={1.11}>
      <mesh><cylinderGeometry args={[1.06,1.06,.077,segments]} /><Metal /></mesh>
      <mesh position-y={.04}><cylinderGeometry args={[.94,.94,.018,segments]} /><Paint colour={colour} finish={finish} /></mesh>
      <mesh rotation-x={Math.PI/2} position-y={.047}><torusGeometry args={[.975,.027,10,segments]} /><Metal /></mesh>
    </group> : <>
      <mesh position-y={1.018}><cylinderGeometry args={[.954,.954,.025,segments]} /><Paint colour={colour} finish={finish} /></mesh>
      <mesh geometry={drips}><Paint colour={colour} finish={finish} side={2} /></mesh>
    </>}
  </group>
}

import { useMemo, useRef } from 'react'
import { DoubleSide } from 'three'
import { useDisposable, useSettings, useMotion } from '../hooks/useMotion'
import { bell, surface, tau } from '../utils/geometry'
import { carnival } from '../utils/options'
import PaintDroplets3D from './PaintDroplets3D'

// Start angle, sweep and depth for each curling sheet of liquid.
const arcs = {
  circular: [[-.2,3.48,-.25],[2.97,3.29,.15]],
  upward: [[.2,2.85,0]],
  side: [[-1.48,2.8,0]],
  curved: [[2.86,3.77,.1]],
  multicolour: [[-.59,2.23,-.48],[1.61,2.57,-.22],[3.36,2.77,.22]]
}

function splashSurface(start, span, z, low) {
  // Rounded cross sections thicken at the outer lip and narrow into the long fingers.
  const peaks = [[.12,.38,.045],[.285,.74,.039],[.38,.24,.04],[.56,.62,.049],[.68,.19,.04],[.835,.78,.039]]
  return surface(low ? 92 : 148,low ? 14 : 24,(u,v) => {
    const a = start+v*span
    const phase = tau*u
    const edge = .5+.5*Math.cos(phase)
    const taper = Math.sqrt(Math.min(1, v*13, (1-v)*13))
    const length = peaks.reduce((sum,[c,h,w]) => sum+bell(v,c,w)*h,0)
    const radius = 1.31 + .15*Math.sin(a*3+z*4) + .08*Math.cos(a*5)
    const width = (.64 + .21*Math.sin(4*a) + length)*taper
    const r = radius + (edge-.54)*width + edge*length*.33
    const theta = a - (.21+.34*length)*edge**1.7*taper
    const depth = z + .38*Math.sin(a*2.4)+ .45*(edge-.5)**2*taper + .28*length*edge
      + .18*Math.sin(phase)*taper*(.69+.9*edge**4)
    return [r*Math.cos(theta),r*Math.sin(theta),depth]
  })
}

function SplashArc({ spec, colour, index }) {
  const { low } = useSettings()
  const geo = useDisposable(useMemo(() => splashSurface(...spec,low),[spec,low]))
  const mesh = useRef(null)
  useMotion(t => {
    mesh.current.rotation.y = .11 * Math.sin(t+index)
    mesh.current.rotation.z = .035 * Math.cos(t*1.2+index)
  })
  return <mesh ref={mesh} geometry={geo}>
    <meshStandardMaterial color={colour} roughness={.14} metalness={.045} side={DoubleSide} />
  </mesh>
}

export default function PaintSplash3D({ variant = 'multicolour', palette = carnival, scale = 1, count = 15 }) {
  const group = useRef(null)
  const { speed } = useSettings()
  useMotion(t => {
    group.current.scale.setScalar(scale * (speed ? 1-.18*Math.exp(-t*5.4) : 1))
  })
  return <group ref={group}>
    {(arcs[variant] || arcs.multicolour).map((spec,i) =>
      <SplashArc key={i} spec={spec} colour={palette[i%palette.length]} index={i} />)}
    {count > 0 && <PaintDroplets3D palette={palette} spread={2.23} count={count} />}
  </group>
}

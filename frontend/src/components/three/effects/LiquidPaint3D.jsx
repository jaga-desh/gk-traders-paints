import { useMemo, useRef } from 'react'
import { Color, DoubleSide, Float32BufferAttribute, SRGBColorSpace } from 'three'
import { curve, surface, tau } from '../utils/geometry'
import { useFloat, useMotion, useSettings, useDisposable } from '../hooks/useMotion'
import { carnival } from '../utils/options'

const paths = [
  [[-2.14,-.7,.2],[-1.9,.81,.02],[-.93,1.2,-.55],[.38,.08,.24],[1.45,-.68,.72],[2.13,.22,.05]],
  [[-2.1,.51,-.4],[-1.53,-.55,.41],[-.63,-.8,.52],[.45,-.16,-.41],[1.61,1.16,-.57],[2.15,.56,.24]],
  [[-1.78,-.68,-.66],[-1.16,-1.24,-.38],[.07,-1.34,.22],[1.62,-.35,-.25],[1.87,1.48,-.22]]
]

function sweep(points, thickness, detail, colours) {
  const path = curve(points)
  const steps = detail ? 106 : 60
  const sides = detail ? 20 : 12
  const frames = path.computeFrenetFrames(steps,false)
  const values = []
  const shade = new Color()
  const inks = colours.map(c => new Color(c).getHSL({}, SRGBColorSpace))
  const geom = surface(steps,sides,(u,v) => {
    const n = Math.round(v*steps)
    const p = path.getPointAt(v)
    const a = tau*u
    const twist = .65 + Math.sin(v*tau*1.15)*.86
    const taper = Math.sqrt(Math.min(1,v*16,(1-v)*16))
    const w = (.23+.14*Math.sin(v*Math.PI)**2)*thickness*taper
    const x = w*Math.cos(a), y = w*.31*Math.sin(a)
    p.addScaledVector(frames.normals[n],x*Math.cos(twist) - y*Math.sin(twist))
    p.addScaledVector(frames.binormals[n],x*Math.sin(twist) + y*Math.cos(twist))
    const f = v * (inks.length-1)
    const from = inks[Math.floor(f)], to = inks[Math.ceil(f)]
    // Follow the short hue arc so complementary paints retain their saturation.
    const hue = ((to.h - from.h + 1.5) % 1) - .5
    shade.setHSL(from.h + hue*(f%1), from.s + (to.s-from.s)*(f%1),
      from.l + (to.l-from.l)*(f%1), SRGBColorSpace)
    values.push(shade.r,shade.g,shade.b)
    return p.toArray()
  })
  geom.setAttribute('color', new Float32BufferAttribute(values,3))
  const wave = geom.attributes.position.clone()
  for (let i=0;i<wave.count;i++) {
    const t = Math.floor(i/sides)/steps
    wave.setY(i,wave.getY(i)+.17*Math.sin(tau*t*2))
    wave.setZ(i,wave.getZ(i)+.12*Math.cos(tau*t))
  }
  geom.morphAttributes.position = [wave]
  return geom
}

function Strand({ points, palette, index, thickness, speed }) {
  const ref = useRef(null)
  const { low } = useSettings()
  const geo = useDisposable(useMemo(() => sweep(points,thickness,!low,palette),[points,thickness,low,palette]))
  useMotion(t => {
    ref.current.morphTargetInfluences[0] = .5 + .49*Math.sin(index*2+t*1.4)
    ref.current.rotation.x = .13*Math.sin(t+index)
  },speed)
  // Construct the mesh with the morph geometry so Three initializes its influence array.
  return <mesh ref={ref} args={[geo]}>
    <meshStandardMaterial vertexColors roughness={.135} metalness={.08} side={DoubleSide} />
  </mesh>
}

export default function LiquidPaint3D({ palette = carnival, thickness = 1, speed = 1, interactive = true }) {
  const float = useFloat({ interactive, intensity: .5, rotationSpeed: speed*.37 })
  const gradients = useMemo(() => paths.map((_,i) => [palette[i%palette.length],palette[(i+1)%palette.length]]),[palette])
  return <group ref={float}>
    {paths.map((path,i) => <Strand key={i} index={i} points={path} palette={gradients[i]} thickness={thickness} speed={speed} />)}
  </group>
}

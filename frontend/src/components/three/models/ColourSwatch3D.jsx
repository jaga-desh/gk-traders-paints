import { useRef, useState } from 'react'
import { RoundedBox } from '@react-three/drei'
import { useMotion } from '../hooks/useMotion'
import { colours, finishes } from '../utils/options'
import { Paint, Metal } from '../materials/Surfaces'
import { tau } from '../utils/geometry'

function layout(index, count, mode) {
  const f = count === 1 ? 0 : index/(count-1)-.5
  if (mode === 'grid') return [((index%3)-1)*1.22, (Math.ceil(count/3)-1-2*Math.floor(index/3))*.96,0,0]
  if (mode === 'spectrum') {
    const a = tau*index/count
    return [1.68*Math.sin(a),1.68*Math.cos(a),0,-a]
  }
  if (mode === 'stack') return [f*.86,-f*1.21,index*.09,-f*.76]
  const a = -f*1.83
  return [-1.25*Math.sin(a),1.25*Math.cos(a)-.77,index*.106,a]
}

function Card({ item, index, count, mode, width, height, selected, onSelect, finish }) {
  const [hover,setHover] = useState(false)
  const ref = useRef(null)
  const [x,y,z,angle] = layout(index,count,mode)
  const fan = mode === 'fan'
  const active = selected?.toLowerCase() === item[1].toLowerCase()
  useMotion((t,dt) => {
    const target = ref.current
    target.position.z += ((hover ? .18 : 0)-target.position.z) * (1-Math.exp(-10*dt))
    target.rotation.y = .058*Math.sin(t+index)
  })
  return <group position={[x,y,z]} rotation-z={angle} onPointerOver={event => {
    event.stopPropagation()
    setHover(true)
  }} onPointerOut={() => setHover(false)} onClick={event => {
    event.stopPropagation()
    if (event.delta < 6) onSelect?.(item)
  }}>
    <group ref={ref} scale={hover ? 1.04 : 1}>
      <RoundedBox args={[width,height,.076]} radius={.035} smoothness={2}>
        <meshStandardMaterial color={active ? '#393440' : '#fffaf1'} roughness={.52} />
      </RoundedBox>
      <RoundedBox args={[width-.087,height*(fan ? .77 : .82),.026]} radius={.012} smoothness={2} position={[0,fan ? height*.091 : 0,.041]}>
        <Paint colour={item[1]} finish={finish} />
      </RoundedBox>
      {fan && <mesh position={[0,-1.25,.066]} rotation-x={Math.PI/2}>
        <cylinderGeometry args={[.083,.083,.048,24]} /><Metal />
      </mesh>}
    </group>
  </group>
}

export default function ColourSwatch3D({ items = colours, mode = 'fan', selected, onSelect, width, height, finish }) {
  const [w,h] = { grid: [1.1,.84], stack: [1.65,2.37], fan: [.82,3.05], spectrum: [.71,.92] }[mode] || [.82,3.05]
  const ref = useRef(null)
  useMotion(t => {
    ref.current.rotation.y = .16*Math.cos(.52*t)
    ref.current.position.y = .06*Math.sin(t)
  })
  return <group ref={ref}>{items.map((item,i) => <Card key={item[0]} item={item} index={i} count={items.length}
    width={width || w} height={height || h} mode={mode} selected={selected} onSelect={onSelect}
    finish={finish || Object.keys(finishes)[i%4]} />)}</group>
}

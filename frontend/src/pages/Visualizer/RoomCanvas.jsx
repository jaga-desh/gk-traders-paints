import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronsLeftRight } from 'lucide-react'
import { brush, paintRoom } from './paint'

function pointInRoom(canvas, event, snap = false) {
  const rect = canvas.getBoundingClientRect()
  const axis = (value, size) => {
    if (snap && value < .012) return 0
    if (snap && value > .988) return size
    return Math.min(size - 1, Math.max(0, Math.round(value * size)))
  }
  return {
    x:axis((event.clientX - rect.left) / rect.width, canvas.width),
    y:axis((event.clientY - rect.top) / rect.height, canvas.height)
  }
}

export default function RoomCanvas({ room, current, active, mode, points, setPoints, diameter, onMask, painted, compare, setCompare }) {
  const original = useRef(null)
  const stroke = useRef(null)
  const [cursor, setCursor] = useState(null)
  const { source, light } = room
  const { width, height } = source
  const comparing = mode === 'Compare'
  const outlining = mode === 'Outline'
  const size = {width, height}
  useLayoutEffect(() => {
    original.current.getContext('2d').putImageData(source,0,0)
  }, [source])

  useLayoutEffect(() => {
    const ctx = painted.current.getContext('2d')
    const output = ctx.createImageData(width,height)
    paintRoom(source,current,light,output.data)
    ctx.putImageData(output,0,0)
  },[painted,current,source,light,width,height])

  // Draw the live gesture on a separate layer. Commit one history entry on release.
  function start(event) {
    if (!event.isPrimary || event.button !== 0 || comparing) return
    const canvas = event.currentTarget
    const point = pointInRoom(canvas,event,outlining)
    if (outlining) { setPoints(prev => [...prev,point]); return }
    canvas.setPointerCapture(event.pointerId)
    const radius = diameter * width / canvas.getBoundingClientRect().width / 2
    const ctx = canvas.getContext('2d')
    ctx.lineCap = 'round'
    ctx.lineWidth = radius * 2
    ctx.strokeStyle = mode === 'Erase' ? '#FFFFFF' : current.shades[active].hex
    stroke.current = { point, mask:current.mask.slice(), radius, pointer:event.pointerId }
    move(event)
  }

  function move(event) {
    if (!event.isPrimary) return
    const canvas = event.currentTarget
    const point = pointInRoom(canvas,event)
    setCursor(point)
    const state = stroke.current
    if (state?.pointer !== event.pointerId) return
    brush(state.mask,width,state.point,point,state.radius,mode === 'Erase' ? 0 : active+1)
    const ctx = canvas.getContext('2d')
    ctx.beginPath()
    ctx.moveTo(state.point.x,state.point.y)
    ctx.lineTo(point.x+.01,point.y)
    ctx.stroke()
    state.point = point
  }

  function finish(event) {
    if (stroke.current?.pointer !== event.pointerId) return
    const { mask } = stroke.current
    stroke.current = null
    event.currentTarget.getContext('2d').clearRect(0,0,width,height)
    if (event.type === 'pointerup') onMask(mask)
    setCursor(null)
  }

  function handleKey(event) {
    const {x,y} = cursor || {x: Math.floor(width/2),y:Math.floor(height/2)}
    const step = event.shiftKey ? 1 : Math.max(2,Math.round(width/65))
    const directions = {ArrowUp:[0,-step],ArrowDown:[0,step],ArrowLeft:[-step,0],ArrowRight:[step,0]}
    if (directions[event.key]) {
      event.preventDefault()
      const [dx,dy] = directions[event.key]
      setCursor({x:Math.min(width-1,Math.max(0,x+dx)),y:Math.min(height-1,Math.max(0,y+dy))})
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      if (outlining) setPoints(prev => [...prev,{x,y}])
      else {
        const mask = current.mask.slice()
        brush(mask,width,{x,y},{x,y},diameter * width / event.currentTarget.clientWidth / 2,mode === 'Erase' ? 0 : active+1)
        onMask(mask)
      }
    }
  }

  return <div className="rv-frame" style={{aspectRatio:width+'/'+height, '--rv-ratio':width/height}}>
    <canvas ref={painted} {...size} aria-label="Painted room preview"/>
    <canvas ref={original} {...size} aria-hidden="true" style={{clipPath:'inset(0 '+(comparing?100-compare:100)+'% 0 0)'}}/>
    {comparing ? <>
      {compare>16 && <span className="rv-before">Before</span>}
      {compare<84 && <span className="rv-after">After</span>}
      <div className="rv-divider" style={{left:compare+'%'}}><ChevronsLeftRight size={41}/></div>
      <input className="rv-compare" type="range" min="0" max="100" aria-label="Before and after" value={compare}
        aria-valuetext={compare+'% original, '+(100-compare)+'% painted'} onChange={e => setCompare(Number(e.target.value))}/>
    </> : <>
      <canvas {...size} tabIndex={0} role="application"
        aria-label={mode+' wall. Use arrow keys to move, Shift for precision and Space to apply.'}
        className="rv-edit" onPointerDown={start} onPointerMove={move} onPointerLeave={() => setCursor(null)}
        onPointerUp={finish} onLostPointerCapture={finish} onPointerCancel={finish} onKeyDown={handleKey}
        onFocus={() => setCursor({x:Math.floor(width/2),y:Math.floor(height/2)})}/>
      {outlining && <svg viewBox={'0 0 '+width+' '+height} aria-hidden="true">
        <polygon points={points.map(p => p.x+','+p.y).join(' ')} fill={current.shades[active].hex} fillOpacity=".5" stroke="#fff" strokeWidth={width/350}/>
        {points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={width/110} fill="#ff781f" stroke="white" strokeWidth={width/360}/>)}
      </svg>}
      {cursor && <span className="rv-cursor" style={{left:100*cursor.x/width+'%',top:100*cursor.y/height+'%',width:outlining?12:diameter}}/>}
    </>}
  </div>
}

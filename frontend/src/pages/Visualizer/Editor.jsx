import { useEffect, useMemo, useRef, useState } from 'react'
import { Brush, Columns2, Download, Eraser, Layers, Plus, Redo2, RotateCcw, ScanLine, Undo2, VectorSquare } from 'lucide-react'
import { useBusiness } from '../../context/Business'
import { WhatsApp } from '../../components/layout/Contacts'
import { generalMessage } from '../../utils/businessContact'
import { editHistory, outline } from './paint'
import RoomCanvas from './RoomCanvas'
import Shades, { studio } from './Shades'

const tools = {Compare:Columns2, Brush, Erase:Eraser, Outline:VectorSquare}
const messages = {
  Compare:'Drag the divider to compare. Use Brush or Erase to refine the detected area.',
  Brush:'Paint over missed areas or assign them to this wall.',
  Erase:'Brush over furniture or trim to restore the original photo.',
  Outline:'Tap each corner, then fill the wall or erase paint inside the outline.'
}
const initial = room => ({mask:room.mask,shades:[studio[0]]})

export default function Editor({ room, children, detect }) {
  const { business } = useBusiness()
  const [history, setHistory] = useState(() => ({past:[],current:initial(room),future:[]}))
  const { current, past, future } = history
  const [active,setActive] = useState(0)
  const [mode,setMode] = useState(room.detected ? 'Compare' : 'Outline')
  const [points,setPoints] = useState([])
  const [diameter,setDiameter] = useState(28)
  const [compare,setCompare] = useState(40)
  const [error,setError] = useState('')
  const painted = useRef(null)
  const actions = useRef(null)
  const [actionsVisible,setActionsVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setActionsVisible(entry.intersectionRatio > .5),
      {threshold:[0,.5,1], rootMargin:'-80px 0px 0px 0px'})
    observer.observe(actions.current)
    return () => observer.disconnect()
  },[])
  const { mask, shades } = current
  const used = useMemo(() => {
    const ids = new Set()
    for (let id = 1; id <= 4; id++) if (mask.includes(id)) ids.add(id)
    return ids
  }, [mask])
  const chosen = shades.filter((_,i) => used.has(i+1))
  const enquiry = (business.whatsappGeneralMessage || generalMessage) + ' My room preview uses ' +
    chosen.map(c => [c.brand?.name,c.name,c.code,c.hex].filter(Boolean).join(' ')).join(', ') + '. Can I check these shades in store?'

  function changeTool(tool) {
    setPoints([])
    setMode(tool)
  }
  function commit(action) {
    const next = editHistory(history,action)
    setHistory(next)
    setActive(Math.min(active,next.current.shades.length-1))
    if (action.mask !== mask) setPoints([])
    setError('')
  }
  function addWall() {
    commit({...current,shades:[...shades,studio[[0,6,12,20][shades.length]]]})
    setActive(shades.length)
    changeTool('Outline')
  }
  function applyOutline(wall) {
    commit({...current,mask:outline(mask,room.source.width,points,wall)})
    setCompare(0)
    changeTool('Compare')
  }
  function pick(item) {
    commit({...current,shades:shades.map((old,i) => i===active ? item : old)})
    if (mode === 'Compare' && compare > 85) setCompare(40)
  }
  function exportImage() {
    painted.current.toBlob(blob => {
      if (!blob) {setError('Could not save this image. Try a smaller photo.');return}
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'gk-room-preview.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href),30000)
    },'image/png')
  }
  const outlining = mode === 'Outline'
  return <div className="rv-editor">
    <section className="rv-stage" aria-label="Room editor">
      <div className="rv-toolbar">
        <div className="rv-tools">{Object.entries(tools).map(([label,Icon]) =>
          <button key={label} aria-pressed={mode === label} onClick={() => changeTool(label)}><Icon size={17}/>{label}</button>)}</div>
        <div className="rv-history">
          <button title="Undo" aria-label="Undo" disabled={!past.length && !points.length}
            onClick={() => points.length ? setPoints(points.slice(0,-1)) : commit('undo')}><Undo2/></button>
          <button title="Redo" aria-label="Redo" disabled={!future.length || !!points.length} onClick={() => commit('redo')}><Redo2/></button>
          <button title="Reset preview" aria-label="Reset preview" onClick={() => {commit(initial(room));setCompare(40);changeTool(room.detected?'Compare':'Outline')}}><RotateCcw/></button>
        </div>
      </div>
      <div className="rv-mat">
        <RoomCanvas {...{room,current,active,mode,points,setPoints,diameter,painted,compare,setCompare}}
          onMask={mask => commit({...current,mask})}/>
      </div>
      <div className="rv-hints">
        <p>{mode === 'Compare' && !room.detected ? 'Use Outline or Brush to select walls by hand.' : messages[mode]}</p>
        {outlining ? <div className="rv-row">
          <button disabled={!points.length} onClick={() => setPoints([])}>Clear outline</button>
          <button disabled={points.length<3} onClick={() => applyOutline(0)}>Erase inside</button>
          <button disabled={points.length<3} onClick={() => applyOutline(active+1)}>Fill outline</button>
        </div> : mode !== 'Compare' && <label>Brush size <input type="range" min={4} max={85} value={diameter}
          onChange={e => setDiameter(Number(e.target.value))}/> {diameter}px</label>}
        {mode !== 'Compare' && <button onClick={() => commit({...current,mask:new Uint8Array(mask.length)})}>Clear all paint</button>}
        {!room.detected && <button onClick={detect}><ScanLine size={16}/> Retry AI detection</button>}
      </div>
      {children}
    </section>
    <section className="rv-panel" aria-label="Wall colours">
      <h2><Layers size={22}/> Wall colours</h2>
      <div className="rv-walls">
        {shades.map((c,i) => <button key={i} aria-pressed={i===active} onClick={() => {setActive(i);setPoints([])}}>
          <span style={{backgroundColor:c.hex}}/>Wall {i+1}</button>)}
        {shades.length<4 && <button onClick={addWall}><Plus size={16}/> Add wall</button>}
      </div>
      {!used.has(active+1) && <p role="status">Use Outline or Brush to select an area for wall {active+1}.</p>}
      <Shades selected={shades[active]} onPick={pick}/>
      <div className="rv-actions" ref={actions} data-visible={actionsVisible}>
        <button className="pill dark" disabled={!chosen.length} onClick={exportImage}><Download size={18}/> Save PNG</button>
        {chosen.length>0 && business.whatsappEnabled!==false && <WhatsApp number={business.whatsapp} message={enquiry} className="pill"/>}
      </div>
      {error && <p role="alert">{error}</p>}
      <small>Screen colours are approximate. Check a physical swatch before buying.</small>
    </section>
  </div>
}

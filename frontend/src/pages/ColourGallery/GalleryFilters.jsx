import { useEffect, useRef, useState } from 'react'
function FilterControls({filters,updateFilters}) {
  return <div className="colour-filter-panel open"><label>Temperature<select aria-label="Temperature" value={filters.temperature} onChange={e=>updateFilters({temperature:e.target.value})}>{['all','warm','cool','neutral'].map(x=><option key={x}>{x}</option>)}</select></label><label>Lightness<select aria-label="Shade lightness" value={filters.lightness} onChange={e=>updateFilters({lightness:e.target.value})}>{['all','light','medium','dark'].map(x=><option key={x}>{x}</option>)}</select></label><label>Minimum saturation: {filters.saturation}%<input aria-label="Minimum saturation" type="range" min="0" max="100" value={filters.saturation} onChange={e=>updateFilters({saturation:Number(e.target.value)})}/></label><label className="colour-checkbox"><input type="checkbox" checked={filters.pastel} onChange={e=>updateFilters({pastel:e.target.checked})}/> Pastel only</label></div>
}
function Drawer({filters,updateFilters,onClose}) {
  const ref=useRef(null)
  // StrictMode may run setup twice; opening an already-open dialog is unnecessary.
  useEffect(()=>{const dialog=ref.current;if(!dialog.open)dialog.showModal()},[])
  return <dialog ref={ref} className="colour-filter-drawer" id="advanced-colour-filters" aria-labelledby="colour-filter-heading" onClose={onClose}><h3 id="colour-filter-heading">Refine illustrative shades</h3><FilterControls filters={filters} updateFilters={updateFilters}/><button onClick={()=>ref.current.close()}>Apply and close filters</button></dialog>
}
export default function GalleryFilters({filters,updateFilters}) {
  const [mobile,setMobile]=useState(()=>matchMedia('(max-width:700px)').matches)
  const [open,setOpen]=useState(false)
  const trigger=useRef(null)
  useEffect(()=>{const query=matchMedia('(max-width:700px)');const change=()=>{setMobile(query.matches);setOpen(false)};query.addEventListener('change',change);return()=>query.removeEventListener('change',change)},[])
  return mobile?<><button ref={trigger} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}>Show filters</button>{open&&<Drawer filters={filters} updateFilters={updateFilters} onClose={()=>{setOpen(false);trigger.current?.focus()}}/>}</>:<FilterControls filters={filters} updateFilters={updateFilters}/>
}

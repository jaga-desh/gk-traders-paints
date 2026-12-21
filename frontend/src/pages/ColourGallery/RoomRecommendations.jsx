import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Upload } from 'lucide-react'
import { extractDominantColours, recommendColours } from '../../utils/colourRecommendations'
import { contrastText } from '../../utils/paletteStudio'

const max=8*1024*1024
export default function RoomRecommendations({onPick,onAddPalette}) {
 const [form,setForm]=useState({room:'living',light:'balanced',size:'medium',mood:'calm',temperature:'any',existingWall:'#FFF9ED',furniture:'#A78BFA'})
 const [detected,setDetected]=useState([])
 const [photo,setPhoto]=useState('')
 const [error,setError]=useState('')
 const input=useRef(null)
 const photoUrl=useRef('')
 useEffect(()=>()=>{if(photoUrl.current)URL.revokeObjectURL(photoUrl.current)},[])
 const results=recommendColours({...form,furniture:form.furniture,existing:form.existingWall})
 async function analyze(file){
  setError('');setPhoto('');setDetected([])
  if(!file)return
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>max){setError('Choose a JPEG, PNG or WebP photo up to 8 MB.');return}
  let bitmap
  try{
   const bytes=new Uint8Array(await file.slice(0,32).arrayBuffer())
   const png=file.type==='image/png'&&bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71
   const jpg=file.type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216
   const webp=file.type==='image/webp'&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'
   if(!png&&!jpg&&!webp)throw Error('The file content does not match an accepted photo type.')
   bitmap=await createImageBitmap(file)
   if(bitmap.width*bitmap.height>40000000)throw Error('Choose an image smaller than 40 megapixels.')
   const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas')
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale))
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
   const colours=extractDominantColours(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
   setDetected(colours)
   if(colours.length)setForm(previous=>({...previous,existingWall:colours[0].hex,...(colours[1]?{furniture:colours[1].hex}:{})}))
   if(photoUrl.current)URL.revokeObjectURL(photoUrl.current)
   photoUrl.current=URL.createObjectURL(file);setPhoto(photoUrl.current)
  }catch(e){setError(e.message||'Could not read this photo.')}
  finally{bitmap?.close()}
 }
 return <section className="wrap room-recommendations" id="colour-recommendations">
  <p className="eyebrow"><Sparkles size={15}/> Rule-based room recommendations</p>
  <h2>Find a palette for your space</h2>
  <p>Local colour harmonies use your room, light, size, mood and warm or cool preference. These are colour rules, not AI inference or manufacturer advice.</p>
  <div className="recommend-controls">
   {Object.entries({room:['Living room','Bedroom','Kitchen','Bathroom','Exterior'],light:['Bright','Balanced','Low light'],size:['Small','Medium','Large'],mood:['Calm','Lively'],temperature:['Any','Warm','Cool']}).map(([key,values])=><label key={key}>{key==='room'?'Room or surface':key==='light'?'Natural light':key==='size'?'Room size':key==='mood'?'Mood':'Temperature'}<select value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value.toLowerCase().replace(' room','')})}>{values.map(value=><option key={value} value={value.toLowerCase().replace(' room','')}>{value}</option>)}</select></label>)}
  </div>
  <div className="recommend-colour-inputs"><label>Existing wall colour<input aria-label="Existing wall colour" type="color" value={form.existingWall} onChange={e=>setForm({...form,existingWall:e.target.value.toUpperCase()})}/></label><label>Furniture colour<input aria-label="Furniture colour" type="color" value={form.furniture} onChange={e=>setForm({...form,furniture:e.target.value.toUpperCase()})}/></label><small>Choose these manually or use the first two dominant photo colours detected below.</small></div>
  <label className="recommend-upload"><Upload size={18}/> Analyze room colours locally<input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{analyze(e.target.files?.[0]);e.target.value=''}}/><small>Optional image analysis · up to 8 MB · never uploaded</small></label>
  {error&&<p role="alert">{error}</p>}
  {detected.length>0&&<div><h3>Dominant photo colours</h3><div className="recommend-colours">{detected.map((c,i)=><button key={c.hex} title={c.hex} onClick={()=>onPick({hex:c.hex,name:'Photo colour '+(i+1),family:'Photo sample'})} style={{background:c.hex,color:contrastText(c.hex)}}>{c.hex}</button>)}</div><button onClick={()=>{if(photoUrl.current)URL.revokeObjectURL(photoUrl.current);photoUrl.current='';setPhoto('');setDetected([])}}>Clear photo analysis</button></div>}
  <div className="recommend-colours">{results.map(c=><article key={c.hex}><button className="recommend-swatch" onClick={()=>onPick(c)} aria-label={'Select recommendation '+c.hex} style={{background:c.hex,color:contrastText(c.hex)}}>{c.hex}</button><strong>{c.family}</strong><small>{c.reasons.join(' · ')}</small><button onClick={()=>onAddPalette(c)}>Add palette</button><Link to={'/visualizer?hex='+encodeURIComponent(c.hex)}>Try in Room Visualizer</Link><span className="recommend-accent" style={{background:c.accent.hex}}>Accent {c.accent.hex}</span></article>)}</div>
  <small>Recommendations follow the visible rule labels and locally measured room colours. They are illustrative. Verify with a physical sample.</small>
  {photo&&<span className="sr-only" role="status">Photo analysed locally. The image is not sent to a server.</span>}
 </section>
}

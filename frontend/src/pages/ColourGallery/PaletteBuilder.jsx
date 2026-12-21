import { useState } from 'react'
import { useBusiness } from '../../context/Business'
import { whatsappUrl } from '../../utils/businessContact'
import { contrastText, disclaimer, exportData, moveColour, newPalette, normalizeColour, normalizePalettes, paletteCollections, paletteCsv, paletteKey, readStorage, replaceUnlocked, writeStorage } from '../../utils/paletteStudio'

function download(blob,filename) {
  const url=URL.createObjectURL(blob),a=document.createElement('a')
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1500)
}
const fileName = name => name.replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').slice(0,70)||'colour-palette'
function png(palette) {
  const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=760
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image export unavailable')
  ctx.fillStyle='#FFF9ED';ctx.fillRect(0,0,1440,760)
  ctx.fillStyle='#252525';ctx.font='bold 30px sans-serif';ctx.fillText('G.K TRADERS PAINTS  •  COLOUR STUDIO',64,75)
  ctx.font='bold 44px sans-serif';ctx.fillText(palette.name,64,150,1312)
  const width=1312/palette.colours.length
  palette.colours.forEach((c,i)=>{const x=64+i*width;ctx.fillStyle=c.hex;ctx.fillRect(x,205,width-5,345);ctx.fillStyle=contrastText(c.hex);ctx.font='bold 25px sans-serif';ctx.fillText(c.hex,x+14,510,width-30)})
  ctx.fillStyle='#252525';ctx.font='23px sans-serif'
  let line='',y=615
  for(const word of disclaimer.split(' ')){const next=line+word+' ';if(ctx.measureText(next).width>1312){ctx.fillText(line,64,y);y+=32;line=word+' '}else line=next}
  ctx.fillText(line,64,y)
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG generation failed')),'image/png'))
}
export default function PaletteBuilder({palette,setPalette,selected,harmony,notice}) {
  const { business = {} } = useBusiness() || {}
  const [saved,setSaved]=useState(()=>normalizePalettes(readStorage(paletteKey)))
  const shareMessage=`Hello G.K. Traders Paints! I would like to enquire about this colour palette: ${palette.name || 'Custom palette'} — ${palette.colours.map(c=>`${c.name || 'Colour'} ${c.hex}`).join(', ')}. Please help me find suitable paint products.`
  const shareUrl=business.whatsappEnabled !== false ? whatsappUrl(business.whatsapp,shareMessage) : ''
  const update=(changes)=>setPalette(p=>({...p,...changes,updatedAt:new Date().toISOString()}))
  const change=(index,changes)=>setPalette(p=>({...p,updatedAt:new Date().toISOString(),colours:p.colours.map((c,i)=>i===index?{...c,...changes}:c)}))
  const persist=(next)=>{if(!writeStorage(paletteKey,next)){notice('Could not save palettes in this browser.');return false}setSaved(next);return true}
  const save=(p=palette)=>{if(!p.name.trim()||!p.colours.length){notice('Enter a palette name and add at least one colour.');return}const item={...p,name:p.name.trim().slice(0,80),updatedAt:new Date().toISOString()};if(saved.length>=100&&!saved.some(s=>s.id===item.id)){notice('Saved palette limit reached. Delete a palette first.');return}if(persist([item,...saved.filter(s=>s.id!==item.id)])){notice('Palette saved in this browser.');if(p.id===palette.id)setPalette(item)}}
  async function copy(colours){try{await navigator.clipboard.writeText(colours.map(c=>c.hex).join(', '));notice('HEX values copied.')}catch{notice('Clipboard unavailable. Select and copy the visible HEX values.')}}
  async function exportFile(kind){if(!palette.colours.length){notice('Add at least one colour to export.');return}try{const blob=kind==='png'?await png(palette):kind==='csv'?new Blob([paletteCsv(palette)],{type:'text/csv;charset=utf-8'}):new Blob([JSON.stringify(exportData(palette),null,2)],{type:'application/json'});download(blob,fileName(palette.name)+'.'+kind);notice(kind.toUpperCase()+' export prepared.')}catch{notice('Export failed. Please try again.')}}
  function addSelected(){if(palette.colours.length>=6){notice('A palette can contain up to six colours.');return}update({colours:[...palette.colours,normalizeColour(selected)]})}
  return <>
    <section className="wrap palette-collections"><p className="eyebrow">CURATED DIGITAL INSPIRATION</p><h2>Illustrative palette collections</h2><div className="palette-collection-grid">{paletteCollections.map(c=><article className="colour-card" key={c.name}><h3>{c.name}</h3><div className="palette-strip">{c.colours.map(s=><span key={s.hex} style={{background:s.hex}} title={s.hex}/>)}</div><p className="palette-codes">{c.colours.map(s=>s.hex).join(' · ')}</p><div className="colour-actions"><button onClick={()=>setPalette(newPalette(c.name,c.colours))}>Customize {c.name}</button><button onClick={()=>save(newPalette(c.name,c.colours))}>Save</button><button onClick={()=>copy(c.colours)}>Copy HEX</button></div></article>)}</div></section>
    <section id="palette-builder" className="wrap palette-builder"><p className="eyebrow">MAKE IT YOUR OWN</p><h2>Palette builder ({palette.colours.length}/6)</h2><label>Palette name<input maxLength={80} value={palette.name} onChange={e=>update({name:e.target.value})}/></label><div className="colour-actions"><button onClick={()=>setPalette(newPalette())}>New palette</button><button onClick={addSelected} disabled={palette.colours.length>=6}>Add selected colour</button><button onClick={()=>update({colours:replaceUnlocked(palette.colours,selected.hex,harmony)})}>Generate harmony colours</button><button onClick={()=>update({colours:[]})}>Reset palette</button><button onClick={()=>save()}>Save palette</button><button onClick={()=>setPalette(newPalette(palette.name+' copy',palette.colours))}>Duplicate palette</button></div>
    <div className="palette-edit-grid">{palette.colours.map((c,i)=><article className="colour-card" key={i}><div className="palette-edit-swatch" style={{background:c.hex,color:contrastText(c.hex)}}>{c.hex}</div><label>Colour {i+1} name<input maxLength={120} value={c.name} disabled={c.locked} onChange={e=>change(i,{name:e.target.value})}/></label><label>Edit colour {i+1}<input type="color" value={c.hex} disabled={c.locked} onChange={e=>change(i,{hex:e.target.value.toUpperCase()})}/></label><div className="colour-actions"><button aria-pressed={c.locked} onClick={()=>change(i,{locked:!c.locked})}>{c.locked?'Unlock':'Lock'} colour {i+1}</button><button aria-label={`Move colour ${i+1} left`} disabled={!i} onClick={()=>update({colours:moveColour(palette.colours,i,i-1)})}>←</button><button aria-label={`Move colour ${i+1} right`} disabled={i===palette.colours.length-1} onClick={()=>update({colours:moveColour(palette.colours,i,i+1)})}>→</button><button onClick={()=>update({colours:palette.colours.filter((_,j)=>j!==i)})}>Remove colour {i+1}</button></div></article>)}</div>
    {!palette.colours.length&&<p>Add a shade from the library, studio or a collection to begin.</p>}
    <div className="colour-actions">{['PNG','JSON','CSV'].map(kind=><button key={kind} disabled={!palette.colours.length} onClick={()=>exportFile(kind.toLowerCase())}>Export {kind}</button>)}<button disabled={!palette.colours.length} onClick={()=>copy(palette.colours)}>Copy all HEX values</button>{shareUrl&&<a className="button" href={shareUrl} target="_blank" rel="noopener noreferrer" aria-label="Share palette through WhatsApp">Share palette on WhatsApp</a>}</div>
    <h3>Saved palettes</h3>{!saved.length&&<p>No saved palettes yet.</p>}<div className="palette-collection-grid">{saved.map(p=><article className="colour-card" key={p.id}><h4>{p.name}</h4><div className="palette-strip">{p.colours.map((c,i)=><span key={i} style={{background:c.hex}} title={c.hex}/>)}</div><div className="colour-actions"><button onClick={()=>{setPalette({...p,colours:p.colours.map(c=>({...c}))});notice('Saved palette opened.')}}>Open {p.name}</button><button onClick={()=>{if(persist(saved.filter(s=>s.id!==p.id)))notice('Saved palette deleted.')}}>Delete {p.name}</button></div></article>)}</div>
    </section>
  </>
}

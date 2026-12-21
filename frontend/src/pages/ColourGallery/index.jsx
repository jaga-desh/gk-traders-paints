import { lazy, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SceneContainer from '../../components/three/SceneContainer'
import SceneFallback from '../../components/three/fallbacks/SceneFallback'
import { CategoryArt } from '../../components/ui'
import { request } from '../../services/api'
import { hexToRgb, hexToHsl, harmonies, colourFamilies, galleryColours } from '../../utils/colourStudio'
import { contrastText, disclaimer, favouritesKey, harmonyTypes, matchesDigitalFilter, newPalette, normalizeColour, readStorage, writeStorage } from '../../utils/paletteStudio'
import ColourInputs from './ColourInputs'
import PaletteBuilder from './PaletteBuilder'
import VerifiedShades from './VerifiedShades'
import SwatchBook from './SwatchBook'
import GalleryFilters from './GalleryFilters'
import RoomRecommendations from './RoomRecommendations'
import './gallery.css'

const ColourStudioScene=lazy(()=>import('../../components/three/scenes/ColourStudioScene'))
const shades=galleryColours
const familyOptions=['All',...colourFamilies]
const viewModes=['grid','fan','stack','spectrum']
const finishes=['matte','glossy','satin','semi-gloss','metallic']
const lighting={neutral:'bright',daylight:'glossy',warm:'warm',cool:'pastel'}
function validHex(value){return /^#[0-9a-f]{6}$/i.test(value||'')?value.toUpperCase():null}
const filterDefaults={family:'All',query:'',temperature:'all',lightness:'all',pastel:false,saturation:0}
function filtersFrom(params){return {family:familyOptions.includes(params.get('family'))?params.get('family'):'All',query:(params.get('q')||'').slice(0,100),temperature:['warm','cool','neutral'].includes(params.get('temperature'))?params.get('temperature'):'all',lightness:['light','medium','dark'].includes(params.get('lightness'))?params.get('lightness'):'all',pastel:params.get('pastel')==='1',saturation:Math.max(0,Math.min(100,Number(params.get('saturation'))||0))}}
function initialPalette(){const legacy=readStorage('gk-colour-palette');const items=Array.isArray(legacy)?legacy.map(id=>shades.find(c=>c.id===id)).filter(Boolean):[];return newPalette(items.length?'Recovered palette':'My palette',items)}
function loadFavourites(){const value=readStorage(favouritesKey);return Array.isArray(value)?value.map(normalizeColour).filter(Boolean).slice(0,200):[]}
export default function ColourGallery(){
 const [params,setParams]=useSearchParams()
 const [hex,setHex]=useState(()=>validHex(params.get('hex'))||'#FF781F')
 const [selectedName,setSelectedName]=useState('')
 const [finish,setFinish]=useState('matte'),[light,setLight]=useState('neutral'),[zoom,setZoom]=useState(1),[rotation,setRotation]=useState(0),[reset,setReset]=useState(0)
 const [saved,setSaved]=useState(loadFavourites),[compare,setCompare]=useState([]),[palette,setPalette]=useState(initialPalette),[harmony,setHarmony]=useState('analogous'),[notice,setNotice]=useState('')
 const [view,setView]=useState('grid'),[verifiedSelection,setVerifiedSelection]=useState(null)
 const [related,setRelated]=useState({state:'idle',items:[]})
 const filters=filtersFrom(params)
 const filtered=shades.filter(c=>matchesDigitalFilter(c,filters))
 if(view==='spectrum')filtered.sort((a,b)=>hexToHsl(a.hex).h-hexToHsl(b.hex).h)
 const selected={...(shades.find(c=>c.hex===hex)||{name:'Custom shade',family:'Custom',hex}),...(selectedName?{name:selectedName}:{}),...(verifiedSelection?{family:verifiedSelection.family||'Verified shade'}:{}),hex}
 const colors=hexToRgb(hex), hsl=hexToHsl(hex), combos=harmonies(hex,harmony)
 const selectedSlug=verifiedSelection?.slug
 const deepHex=params.get('hex')
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),5000);return()=>clearTimeout(timer)},[notice])
 useEffect(()=>{const next=validHex(deepHex);if(next){setHex(next);setSelectedName('');setVerifiedSelection(null)}},[deepHex])
 useEffect(()=>{if(!selectedSlug){setRelated({state:'idle',items:[]});return}const controller=new AbortController();setRelated({state:'loading',items:[]});request('/colours/'+encodeURIComponent(selectedSlug)+'/products',{signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setRelated({state:'ready',items:data.items||[]})}).catch(()=>{if(!controller.signal.aborted)setRelated({state:'error',items:[]})});return()=>controller.abort()},[selectedSlug])
 const pick=(c)=>{setHex(c.hex.toUpperCase());setSelectedName(c.name);setVerifiedSelection(c.slug?c:null)}
 const changeHex=(value)=>{setHex(value);setSelectedName('');setVerifiedSelection(null)}
 const toggleFavourite=(c)=>{const normalized=normalizeColour(c);const next=saved.some(x=>x.hex===normalized.hex)?saved.filter(x=>x.hex!==normalized.hex):[...saved,normalized].slice(0,200);setSaved(next);if(!writeStorage(favouritesKey,next))setNotice('Favourites could not be saved to this browser.')}
 const toggleCompare=(c)=>{if(compare.some(x=>x.hex===c.hex))setCompare(compare.filter(x=>x.hex!==c.hex));else if(compare.length<4)setCompare([...compare,normalizeColour(c)]);else setNotice('Compare up to four colours at a time.')}
 const addPalette=(c)=>{if(palette.colours.length>=6){setNotice('A palette can contain up to six colours.');return}setPalette(p=>({...p,colours:[...p.colours,normalizeColour(c)],updatedAt:new Date().toISOString()}));setNotice('Colour added to palette.')}
 const updateFilters=(changes)=>{const next={...filters,...changes};setParams(previous=>{const p=new URLSearchParams(previous);for(const [key,val] of Object.entries(next)){const param=key==='query'?'q':key;if(val===filterDefaults[key])p.delete(param);else p.set(param,val===true?'1':String(val))}return p},{replace:true})}
 const copyHex=async()=>{try{await navigator.clipboard.writeText(hex);setNotice('HEX copied.')}catch{setNotice('Clipboard unavailable. Copy the displayed HEX value manually.')}}
 const enquiry='/contact?'+new URLSearchParams({colour:selected.name,colourHex:hex,...(verifiedSelection?.code?{shadeCode:verifiedSelection.code}:{})})
 return <div className="colour-gallery">
<section className="colour-hero"><div className="wrap"><p className="eyebrow">DISCOVER YOUR PERFECT SHADE</p><h1>A World of Colour.<br/>Endless Possibilities.</h1><p>Explore beautiful shades, inspiring combinations and illustrative digital previews.</p><div className="colour-hero-actions">{params.get('returnCalculator')==='1'&&<a className="pill primary" href={'/calculator?hex='+encodeURIComponent(hex)}>{'Return to your paint estimate · '+selected.name}</a>}<a className="pill primary" href="#colour-library">Explore Colours</a><a className="pill outlined" href="#palette-builder">Create Your Palette</a><a className="pill outlined" href="#colour-compare">Compare Shades</a></div><div className="colour-hero-model"><SceneContainer scene={ColourStudioScene} sceneProps={{colour:hex,finish,items:shades.slice(0,8)}} studio="bright" label="Illustrative 3D colour sphere and swatches" fallback={<CategoryArt slug="interior-paints"/>}/></div></div></section>
 <section className="wrap colour-workbench"><h2>Interactive colour studio</h2><p>Illustrative Digital Colours · Preview only; confirm with an approved physical sample.</p><div className="colour-controls"><label>Finish<select aria-label="Finish" value={finish} onChange={e=>setFinish(e.target.value)}>{finishes.map(x=><option key={x}>{x}</option>)}</select></label><label>Lighting<select value={light} onChange={e=>setLight(e.target.value)}>{Object.keys(lighting).map(x=><option key={x}>{x}</option>)}</select></label></div><ColourInputs hex={hex} onChange={changeHex}/><div className="colour-preview-panel"><div className="colour-sphere" style={{background:hex}}><SceneContainer scene={ColourStudioScene} sceneProps={{colour:hex,finish,items:[selected]}} studio={lighting[light]} zoom={zoom} rotation={rotation} reset={reset} label="Interactive 3D colour preview" fallback={<SceneFallback subject="sphere" colour={hex}/>}/></div><div className="colour-actions"><button onClick={()=>setRotation(r=>(r-30)%360)}>Rotate left</button><button onClick={()=>setRotation(r=>(r+30)%360)}>Rotate right</button><button onClick={()=>setZoom(z=>Math.max(.7,z-.1))}>Zoom out</button><button onClick={()=>setZoom(z=>Math.min(1.3,z+.1))}>Zoom in</button><button onClick={()=>{setZoom(1);setRotation(0);setReset(r=>r+1)}}>Reset view</button></div></div><div className="colour-card"><h3>{selected.name} · {hex}</h3><p>RGB {colors.r}, {colors.g}, {colors.b}</p><p>HSL {hsl.h}°, {hsl.s}%, {hsl.l}%</p><p>{selected.family} · {finish} · {light} lighting</p><div className="colour-actions"><button onClick={copyHex}>Copy HEX</button><button aria-pressed={saved.some(c=>c.hex===hex)} onClick={()=>toggleFavourite(selected)}>Save colour</button><button aria-pressed={compare.some(c=>c.hex===hex)} onClick={()=>toggleCompare(selected)}>Add to compare</button><button onClick={()=>addPalette(selected)}>Add to palette</button><a className="pill outlined" href={enquiry}>Enquire about this colour</a></div></div></section>
 <section className="wrap colour-families"><h2>Colour families</h2><p>Illustrative family groupings; use measured tone and saturation filters to refine shades.</p><div className="family-pills">{familyOptions.map(f=><button key={f} aria-pressed={filters.family===f} onClick={()=>updateFilters({family:f})}>{f}</button>)}</div></section>
 <section id="colour-library" className="wrap colour-library"><h2>Illustrative Digital Colours</h2><label>Search colours<input type="search" value={filters.query} maxLength={100} onChange={e=>updateFilters({query:e.target.value})} placeholder="Name, family or HEX"/></label><GalleryFilters filters={filters} updateFilters={updateFilters}/><div className="colour-actions">{Object.keys(filters).filter(k=>filters[k]!==filterDefaults[k]).map(k=><button key={k} onClick={()=>updateFilters({[k]:filterDefaults[k]})}>{k}: {String(filters[k])} ×</button>)}<button onClick={()=>updateFilters(filterDefaults)}>Clear all filters</button></div><p aria-live="polite">{filtered.length} illustrative colours</p><div className="colour-actions" aria-label="Digital swatch book views">{viewModes.map(mode=><button key={mode} aria-pressed={view===mode} onClick={()=>setView(mode)}>{mode} view</button>)}</div><SwatchBook mode={view} items={filtered} onPick={pick}/>{!filtered.length&&<p>No illustrative shades match these filters. Try clearing a filter.</p>}<div className={'colour-grid colour-view-'+view}>{filtered.map(c=><article key={c.id}><button className="colour-tile" style={{background:c.hex,color:contrastText(c.hex)}} aria-label={'Select '+c.name+' '+c.hex} onClick={()=>pick(c)}>{hex===c.hex?'✓':''}</button><strong>{c.name}</strong><code>{c.hex}</code><button aria-pressed={saved.some(x=>x.hex===c.hex)} onClick={()=>toggleFavourite(c)}>Favourite</button><button aria-pressed={compare.some(x=>x.hex===c.hex)} onClick={()=>toggleCompare(c)}>Compare</button><button onClick={()=>addPalette(c)}>Palette +</button></article>)}</div></section>
 <RoomRecommendations onPick={pick} onAddPalette={addPalette}/>
 <VerifiedShades onSelect={pick}/>
 {selectedSlug&&<section className="wrap"><h2>Published products linked to {selected.name}</h2>{related.state==='loading'?<p>Loading linked products…</p>:related.state==='error'?<p>Verified product relationships are unavailable.</p>:related.items.length?<div className="colour-actions">{related.items.map(p=><a key={p.slug} href={'/products/'+encodeURIComponent(p.slug)}>{p.name}</a>)}</div>:<p>No published linked products are listed for this shade.</p>}</section>}
 <section className="wrap"><h2>Harmony generator</h2><label>Colour harmony<select value={harmony} onChange={e=>setHarmony(e.target.value)}>{harmonyTypes.map(x=><option key={x}>{x}</option>)}</select></label><p>Deterministic colour harmony, not AI or a manufacturer recommendation.</p><div className="harmony-row">{combos.map(c=><button key={c.id} style={{background:c.hex,color:contrastText(c.hex)}} onClick={()=>pick(c)}>{c.hex}</button>)}</div></section>
 <PaletteBuilder palette={palette} setPalette={setPalette} selected={selected} harmony={harmony} notice={setNotice}/>
 <section id="colour-compare" className="wrap"><h2>Compare colours ({compare.length}/4)</h2><div className="palette-edit-grid">{compare.map(c=>{const rgb=hexToRgb(c.hex),hsl=hexToHsl(c.hex);return <article key={c.hex} className="colour-card"><div className="palette-edit-swatch" style={{background:c.hex,color:contrastText(c.hex)}}>{c.hex}</div><strong>{c.name}</strong><p>RGB {rgb.r}, {rgb.g}, {rgb.b}</p><p>HSL {hsl.h}°, {hsl.s}%, {hsl.l}%</p><button onClick={()=>toggleCompare(c)}>Remove {c.hex} from comparison</button></article>})}</div><button onClick={()=>setCompare([])}>Clear comparison</button></section>
 <section className="wrap"><h2>Colour favourites ({saved.length})</h2>{!saved.length&&<p>No favourite colours saved yet.</p>}<div className="palette-collection-grid">{saved.map(c=><article className="colour-card" key={c.hex}><button className="colour-tile" style={{background:c.hex,color:contrastText(c.hex)}} onClick={()=>pick(c)}>{c.hex}</button><strong>{c.name}</strong><button onClick={()=>toggleFavourite(c)}>Remove {c.hex} favourite</button></article>)}</div></section>
 <p className="wrap colour-notice" role="status">{notice}</p><footer className="wrap colour-disclaimer">{disclaimer}</footer></div>
}

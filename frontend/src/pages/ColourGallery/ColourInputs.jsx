import { useEffect, useState } from 'react'
import { hexToRgb, hexToHsl, rgbToHex, hslToHex } from '../../utils/colourStudio'
export default function ColourInputs({hex,onChange}) {
 const rgb=hexToRgb(hex)||{r:255,g:120,b:31}; const hsl=hexToHsl(hex)||{h:24,s:100,l:56}
 const [draft,setDraft]=useState({hex,r:rgb.r,g:rgb.g,b:rgb.b,h:hsl.h,s:hsl.s,l:hsl.l})
 const [error,setError]=useState('')
 useEffect(()=>{setDraft({hex,r:rgb.r,g:rgb.g,b:rgb.b,h:hsl.h,s:hsl.s,l:hsl.l});setError('')},[hex,rgb.r,rgb.g,rgb.b,hsl.h,hsl.s,hsl.l])
 const updateRgb=(key,value)=>{setDraft(x=>({...x,[key]:value}));if(value===''||!/^\d+$/.test(value)||Number(value)>255){setError('RGB values must be from 0 to 255.');return}setError('');const next={r:rgb.r,g:rgb.g,b:rgb.b,[key]:Number(value)};onChange(rgbToHex(next))}
 const updateHsl=(key,value)=>{setDraft(x=>({...x,[key]:value}));if(value===''||!/^\d+$/.test(value)||Number(value)>(key==='h'?359:100)){setError('Hue must be 0–359; saturation and lightness must be 0–100.');return}setError('');onChange(hslToHex(key==='h'?Number(value):hsl.h,key==='s'?Number(value):hsl.s,key==='l'?Number(value):hsl.l))}
 return <fieldset className='colour-inputs'><legend>Accessible colour controls</legend><label>Colour wheel<input aria-label='Colour wheel' type='color' value={hex} onChange={e=>onChange(e.target.value.toUpperCase())}/></label><label>HEX<input aria-label='HEX' value={draft.hex} maxLength={7} onChange={e=>{const v=e.target.value.toUpperCase();setDraft(x=>({...x,hex:v}));if(/^#[0-9A-F]{6}$/.test(v)){setError('');onChange(v)}else setError('Enter a complete HEX value such as #FF781F.')}}/></label><div className='colour-number-inputs'>{[['Red','r',255],['Green','g',255],['Blue','b',255]].map(([label,key,max])=><label key={key}>{label}<input aria-label={label} type='number' min='0' max={max} value={draft[key]} onChange={e=>updateRgb(key,e.target.value)}/></label>)}</div><div className='colour-number-inputs'>{[['Hue','h',359],['Saturation','s',100],['Lightness','l',100]].map(([label,key,max])=><label key={key}>{label}<input aria-label={label} type='number' min='0' max={max} value={draft[key]} onChange={e=>updateHsl(key,e.target.value)}/><input aria-label={label+' slider'} type='range' min='0' max={max} value={draft[key]} onChange={e=>updateHsl(key,e.target.value)}/></label>)}</div><button type='button' onClick={()=>{const reset='#FF781F';const rgb=hexToRgb(reset),hsl=hexToHsl(reset);setDraft({hex:reset,...rgb,...hsl});setError('');onChange(reset)}}>Reset colour</button>{error&&<p role='alert'>{error}</p>}</fieldset>
}



import { hexToHsl, galleryColours, harmonies } from './colourStudio.js'

const rules = {
  bedroom: { calm: ['Blues','Purples','Greys'], lively: ['Greens','Pinks','Yellows'] },
  living: { calm: ['Greens','Browns and Earth Tones','Blues'], lively: ['Oranges','Reds','Yellows'] },
  kitchen: { calm: ['Whites and Off-Whites','Greens','Blues'], lively: ['Yellows','Oranges','Greens'] },
  exterior: { calm: ['Whites and Off-Whites','Greys','Browns and Earth Tones'], lively: ['Blues','Greens','Oranges'] },
  bathroom: { calm: ['Blues','Whites and Off-Whites','Greys'], lively: ['Greens','Blues','Purples'] }
}
export const recommendationRules = rules

export function recommendColours({ room='living', light='balanced', size='medium', mood='calm', temperature='any', furniture='#A78BFA', existing='#FFF9ED' }={}) {
  const source=galleryColours
  const furnitureHsl=hexToHsl(furniture)||{h:275}
  const existingHsl=hexToHsl(existing)||{h:50}
  const preferred=rules[room]?.[mood]||rules.living.calm
  const limit=size==='small'?70:220
  const candidates=source.filter(c=>{
    const h=hexToHsl(c.hex)
    return h && preferred.includes(c.family) && h.l<=limit &&
      (light!=='low'||h.l>=48) &&
      (temperature==='any'||(temperature==='warm'?h.h<115||h.h>335:h.h>=115&&h.h<=335)) &&
      Math.abs(h.h-furnitureHsl.h)>18 && Math.abs(h.h-existingHsl.h)>12
  })
  return candidates.slice(0,6).map(c=>({...c,source:'Rule-based room recommendation',reasons:[
    preferred.includes(c.family)?c.family+' suits a '+room:'',light==='low'?'Lighter value can help a dim room':'',
    size==='small'?'Selected from lighter shades for a smaller room':'',
    temperature!=='any'?temperature+' colour preference':'',mood==='calm'?'Calm mood preference':'Lively mood preference'
  ].filter(Boolean),accent:harmonies(c.hex,'complementary')[1]}))
}

export function extractDominantColours(data,width,height,count=5) {
  if(!data||data.length!==width*height*4||!width||!height)throw new Error('Invalid room image pixels')
  const hist=new Map(),step=Math.max(1,Math.floor(Math.sqrt(width*height/40000)))
  for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
    const i=(y*width+x)*4
    if(data[i+3]<128)continue
    const r=data[i]>>4,g=data[i+1]>>4,b=data[i+2]>>4
    const key=(r<<8)|(g<<4)|b
    hist.set(key,(hist.get(key)||0)+1)
  }
  return [...hist].sort((a,b)=>b[1]-a[1]).slice(0,count).map(([key,weight])=>{
    const hex='#'+[key>>8,(key>>4)&15,key&15].map(n=>(n*17).toString(16).padStart(2,'0')).join('').toUpperCase()
    const rgb={r:(key>>8)*17,g:((key>>4)&15)*17,b:(key&15)*17}
    return {hex,weight,rgb}
  })
}

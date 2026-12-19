import { hexToRgb, hexToHsl, harmonies } from './colourStudio.js'

export const disclaimer = 'Digital colour previews are illustrative. Actual paint shades may vary depending on screen settings, lighting, surface preparation, paint finish and manufacturer formulation. Confirm your preferred shade using an approved physical colour sample before purchase.'
export const paletteKey = 'gk-colour-palettes-v2'
export const favouritesKey = 'gk-colour-favourites-v2'
export const harmonyTypes = ['monochromatic','analogous','complementary','split-complementary','triadic','tetradic']
export const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
export function normalizeColour(value) {
  if (!value || typeof value.hex !== 'string' || !/^#[\da-f]{6}$/i.test(value.hex)) return null
  return { name: String(value.name || 'Custom shade').slice(0,120), hex: value.hex.toUpperCase(), locked: value.locked === true }
}
export function readStorage(key, fallback = [], storage) {
  try { return JSON.parse((storage ?? globalThis.localStorage).getItem(key)) ?? fallback } catch { return fallback }
}
export function writeStorage(key, value, storage) {
  try { (storage ?? globalThis.localStorage).setItem(key, JSON.stringify(value)); return true } catch { return false }
}
export function newPalette(name = 'My palette', colours = []) {
  const now = new Date().toISOString()
  return { id: makeId(), name: String(name).slice(0,80), colours: colours.map(normalizeColour).filter(Boolean).slice(0,6), createdAt: now, updatedAt: now }
}
export function normalizePalettes(value) {
  if (!Array.isArray(value)) return []
  return value.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.colours)).slice(0,100).map(p => ({
    id:p.id, name:p.name.trim().slice(0,80)||'My palette', colours:p.colours.map(normalizeColour).filter(Boolean).slice(0,6),
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : null, updatedAt:typeof p.updatedAt === 'string' ? p.updatedAt : null
  }))
}
export function replaceUnlocked(colours, hex, mode) {
  const generated = harmonies(hex,mode)
  if (!generated.length) return colours
  if (!colours.length) return generated.map(normalizeColour)
  let index=0
  return colours.map(c => c.locked ? c : normalizeColour(generated[index++ % generated.length]))
}
export function moveColour(colours, from, to) {
  if (!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=colours.length||to>=colours.length) return colours
  const next=[...colours]; next.splice(to,0,next.splice(from,1)[0]); return next
}
const collections = [
  ['Sunshine Harmony','#FFD43B','#FFB77D','#FF781F','#FFF9ED','#FF7295'],
  ['Ocean Breeze','#008C95','#62C9F5','#78DFC0','#245277','#BFE4ED'],
  ['Lavender Dreams','#A78BFA','#D8C9F7','#8063BC','#F2E9FC','#C5B5D9'],
  ['Earth and Nature','#BA6549','#7F8754','#C99D7A','#DCD0BA','#365C4A'],
  ['Tropical Freshness','#16A085','#B8E46C','#FFB457','#EF6A78','#FDF1C4'],
  ['Royal Elegance','#713E71','#3E58AE','#C9A34B','#BA6F89','#F3ECE2'],
  ['Pastel Paradise','#F5BCCD','#78DFC0','#D4E7F4','#FFE4D1','#FFF5C7'],
  ['Modern Neutrals','#596877','#A2B7A4','#343F51','#EEECE4','#B8B5AA'],
  ['Sunset Glow','#EF6B39','#FFB96A','#FAD6A1','#C85C78','#73466F'],
  ['Forest Harmony','#214E3D','#568466','#91AD75','#D5DDB5','#B59470'],
  ['Coastal Calm','#95CAD1','#D4E8E8','#E8D6B5','#FAF5EA','#597F92'],
  ['Festival Colours','#EF476F','#FFD166','#06D6A0','#118AB2','#A78BFA']
]
export const paletteCollections = collections.map(([name,...hexes])=>({name,colours:hexes.map((hex,i)=>({hex,name:`${name} ${i+1}`,locked:false}))}))
export function exportData(palette) {
  return { name: palette.name, source:'Illustrative digital palette', disclaimer, colours:palette.colours.map((c,i)=>({ position:i+1,name:c.name,hex:c.hex,rgb:hexToRgb(c.hex),hsl:hexToHsl(c.hex),locked:c.locked })) }
}
// Quote all text and neutralize spreadsheet formula injection in user-provided names.
const csvCell = value => { let s=String(value??''); if (/^[\s]*[=+@-]|^[\t\r\n]/.test(s)) s="'"+s; return '"'+s.replaceAll('"','""')+'"' }
export function paletteCsv(palette) {
  const data=exportData(palette)
  return [['Palette','Position','Colour name','HEX','Red','Green','Blue','Hue','Saturation','Lightness','Notice'],...data.colours.map(c=>[data.name,c.position,c.name,c.hex,c.rgb.r,c.rgb.g,c.rgb.b,c.hsl.h,c.hsl.s,c.hsl.l,disclaimer])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n'
}
export function contrastText(hex) {
  const rgb=hexToRgb(hex); if(!rgb)return '#252525'
  const linear = v => { const n=v/255; return n<=.04045?n/12.92:((n+.055)/1.055)**2.4 }
  const l=.2126*linear(rgb.r)+.7152*linear(rgb.g)+.0722*linear(rgb.b)
  return l>.179?'#000000':'#FFFFFF'
}
export function matchesDigitalFilter(c,{family='All',query='',temperature='all',lightness='all',pastel=false,saturation=0}={}) {
  const hsl=hexToHsl(c.hex); if(!hsl)return false
  const {h,s,l}=hsl
  const temp=s<15?'neutral':h<70||h>=330?'warm':'cool'
  const tone=l<35?'dark':l<70?'medium':'light'
  return (family==='All'||c.family===family) && (!query||`${c.name} ${c.family} ${c.hex}`.toLowerCase().includes(query.trim().toLowerCase())) &&
    (temperature==='all'||temp===temperature)&&(lightness==='all'||tone===lightness)&&(!pastel||(l>=70&&s>=15&&s<=75))&&s>=saturation
}

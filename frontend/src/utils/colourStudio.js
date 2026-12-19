export function hexToRgb(hex) {
  const value = String(hex).replace(/^#/, '')
  if (!/^[0-9a-f]{6}$/i.test(value)) return null
  return { r: parseInt(value.slice(0, 2), 16), g: parseInt(value.slice(2, 4), 16), b: parseInt(value.slice(4, 6), 16) }
}
export function rgbToHex({ r, g, b }) {
  if (![r, g, b].every(Number.isFinite)) return null
  return '#' + [r, g, b].map(value => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('').toUpperCase()
}
export function rgbToHsl({ r, g, b }) {
  if (![r, g, b].every(Number.isFinite)) return null
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let h = 0, s = 0, l = (max + min) / 2
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
  }
  return { h: Math.round((h + 360) % 360) % 360, s: Math.round(s * 100), l: Math.round(l * 100) }
}
export function hslToRgb(h, s, l) {
  if (![h, s, l].every(Number.isFinite)) return null
  h = ((h % 360) + 360) % 360
  s = Math.max(0, Math.min(100, s)); l = Math.max(0, Math.min(100, l))
  const c = (1 - Math.abs(2 * l / 100 - 1)) * s / 100
  const x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l / 100 - c / 2
  const [r, g, b] = h < 60 ? [c,x,0] : h < 120 ? [x,c,0] : h < 180 ? [0,c,x] : h < 240 ? [0,x,c] : h < 300 ? [x,0,c] : [c,0,x]
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) }
}
export function hexToHsl(hex) { const rgb = hexToRgb(hex); return rgb ? rgbToHsl(rgb) : null }
export function hslToHex(h, s, l) {
  const rgb = hslToRgb(h,s,l); return rgb ? rgbToHex(rgb) : null
}
const families = [
  ['Whites and Off-Whites',0,10],['Creams and Neutrals',25,18],['Greys',0,0],['Blacks',0,0],
  ['Reds',0,90],['Pinks',335,66],['Oranges',25,86],['Yellows',50,93],['Greens',130,58],
  ['Blues',210,66],['Purples',275,56],['Browns and Earth Tones',28,42],['Pastel Colours',190,48]
]
export const colourFamilies = families.map(([name]) => name)
export const illustrativeColours = families.flatMap(([family,hue,sat], group) =>
  Array.from({ length: 10 }, (_, index) => {
    const h = (hue + (index * 17) + group * 3) % 360
    const s = family === 'Whites and Off-Whites' || family === 'Greys' ? 12 + index : family === 'Blacks' ? 8 + index : sat
    const l = family === 'Blacks' ? 9 + index * 2 : family === 'Whites and Off-Whites' ? 96 - index * 2 : family === 'Greys' ? 18 + index * 7 : 35 + (index * 6) % 48
    const hex = hslToHex(h, s, l)
    return { id: 'digital-' + group + '-' + index, name: family + ' ' + String(index + 1).padStart(2, '0'), family, hex, source: 'Illustrative Digital Colours' }
  }))
// Keep the exact 130 values and labels displayed in the uploaded gallery.
// Family names are inherited illustrative groups; measured filters use actual HEX.
export const galleryColours = colourFamilies.flatMap((family,g)=>Array.from({length:10},(_,i)=>{
  const h=(g*29+i*17)%360, s=(35+(i*7)%60)/100, l=(25+(i*6)%65)/100
  const a=s*Math.min(l,1-l)
  const f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')}
  return {id:g+'-'+i,name:family+' '+(i+1),family,hex:('#'+f(0)+f(8)+f(4)).toUpperCase(),source:'Illustrative Digital Colours'}
}))
export function harmonies(hex, type = 'analogous') {
  const rgb = hexToRgb(hex); if (!rgb) return []
  const { h, s, l } = rgbToHsl(rgb)
  const patterns = { monochromatic: [[0, l],[0,Math.max(12,l-24)],[0,Math.min(90,l+20)],[0,Math.min(96,l+35)]], analogous: [-30,-15,15,30].map(a=>[a,l]), complementary: [[0,l],[180,l]], 'split-complementary': [[0,l],[150,l],[210,l]], triadic: [[0,l],[120,l],[240,l]], tetradic: [[0,l],[90,l],[180,l],[270,l]] }
  const offsets = patterns[type] || patterns.analogous
  return offsets.map(([angle,light], index) => ({ id: 'harmony-' + index, name: 'Harmony ' + (index + 1), family: 'Custom harmony', hex: hslToHex(h + angle, s, light), source: 'Generated digital harmony' }))
}


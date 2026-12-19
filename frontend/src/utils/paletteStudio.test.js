import { describe, expect, it } from 'vitest'
import { galleryColours, colourFamilies } from './colourStudio'
import { contrastText, exportData, matchesDigitalFilter, moveColour, newPalette, normalizePalettes, paletteCollections, paletteCsv, readStorage, replaceUnlocked, writeStorage } from './paletteStudio'

describe('Phase 8 digital palettes and filters',()=>{
  it('retains the original 130 illustrative swatches across 13 groups',()=>{
    expect(galleryColours).toHaveLength(130);expect(colourFamilies).toHaveLength(13)
    for(const f of colourFamilies)expect(galleryColours.filter(c=>c.family===f)).toHaveLength(10)
    expect(galleryColours[0]).toMatchObject({id:'0-0',name:'Whites and Off-Whites 1',hex:'#562929'})
  })
  it('supports all twelve distinct illustrative collections',()=>{
    expect(paletteCollections).toHaveLength(12);expect(new Set(paletteCollections.map(p=>p.name)).size).toBe(12)
    expect(paletteCollections.every(p=>p.colours.every(c=>/^#[0-9A-F]{6}$/.test(c.hex)))).toBe(true)
  })
  it('limits palettes to six colours and rejects invalid stored data',()=>{
    const p=newPalette('Example', [...galleryColours.slice(0,9),{hex:'bad'}]);expect(p.colours).toHaveLength(6)
    expect(normalizePalettes([{id:'x',name:'bad',colours:[{hex:'bad'}]}])[0].colours).toEqual([])
    expect(normalizePalettes('broken')).toEqual([])
  })
  it('preserves locked colours during harmony replacement and ordering',()=>{
    const p=newPalette('Example',galleryColours.slice(0,3));p.colours[1].locked=true
    const next=replaceUnlocked(p.colours,'#00FF00','triadic');expect(next[1]).toEqual(p.colours[1]);expect(next[0].hex).toBe('#00FF00')
    expect(moveColour(next,1,0)[0]).toEqual(next[1]);expect(moveColour(next,0,99)).toEqual(next)
  })
  it('stores and restores multiple complete palettes',()=>{
    const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}
    const p=[newPalette('One',galleryColours.slice(0,2)),newPalette('Two',galleryColours.slice(2,4))]
    expect(writeStorage('test',p,storage)).toBe(true);expect(normalizePalettes(readStorage('test',[],storage))).toEqual(p)
    values.set('test','invalid');expect(readStorage('test',[],storage)).toEqual([])
    expect(writeStorage('test',p,{setItem(){throw Error('blocked')}})).toBe(false)
  })
  it('exports actual ordered colour values and protects formula-like names',()=>{
    const p=newPalette('=example',[{name:'Sample, with "quotes"',hex:'#FF0000'},{name:'Blue',hex:'#0000FF'}]);const data=exportData(p)
    expect(data.colours[0]).toMatchObject({position:1,hex:'#FF0000',rgb:{r:255,g:0,b:0},hsl:{h:0,s:100,l:50}})
    expect(data.colours[1].position).toBe(2);expect(data.disclaimer).toMatch(/physical colour sample/)
    const csv=paletteCsv(p);expect(csv).toContain('"\'=example"');expect(csv).toContain('"Sample, with ""quotes"""');expect(csv).toContain('"#0000FF"')
  })
  it('filters real HEX temperature and tone without using family labels',()=>{
    const c={name:'Red',family:'Reds',hex:'#FF0000'}
    expect(matchesDigitalFilter(c,{temperature:'warm',lightness:'medium',saturation:90})).toBe(true)
    expect(matchesDigitalFilter(c,{temperature:'cool'})).toBe(false)
    expect(matchesDigitalFilter({hex:'#AAAAAA',name:'Grey',family:'Greys'},{temperature:'neutral'})).toBe(true)
    expect(matchesDigitalFilter(c,{pastel:true})).toBe(false)
    expect(matchesDigitalFilter(c,{query:'ff0000',family:'Reds'})).toBe(true)
    expect(contrastText('#FFFFFF')).toBe('#000000');expect(contrastText('#000000')).toBe('#FFFFFF')
  })
})

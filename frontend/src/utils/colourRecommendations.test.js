import {describe,expect,it} from 'vitest'
import {extractDominantColours,recommendColours} from './colourRecommendations.js'
import {hexToHsl} from './colourStudio.js'

describe('local colour recommendations',()=>{
  it('uses room, lighting, size, mood and warm/cool preferences as explicit rules',()=>{
    const options={room:'bedroom',light:'low',size:'small',mood:'calm'}
    const colours=recommendColours(options)
    expect(colours.length).toBeGreaterThan(0)
    expect(colours.every(c=>c.source==='Rule-based room recommendation'&&c.reasons.length)).toBe(true)
    expect(colours.every(c=>['Blues','Purples','Greys'].includes(c.family))).toBe(true)
    expect(colours.every(c=>c.accent?.hex)).toBe(true)
    expect(recommendColours({...options,temperature:'warm'}).every(c=>{const h=hexToHsl(c.hex).h;return h<115||h>335})).toBe(true)
    expect(recommendColours({...options,temperature:'cool'}).every(c=>{const h=hexToHsl(c.hex).h;return h>=115&&h<=335})).toBe(true)
  })
  it('extracts local dominant pixel bins and skips transparent pixels',()=>{
    const data=new Uint8ClampedArray([255,0,0,255,255,0,0,255,0,0,255,255,0,0,255,0])
    expect(extractDominantColours(data,4,1,2).map(x=>x.hex)).toEqual(['#FF0000','#0000FF'])
  })
})

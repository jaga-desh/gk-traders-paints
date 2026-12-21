import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { brush, editHistory, expandWalls, outline, paintRoom, protectFrames, referenceLight } from './paint'
import { decodeRoom, photoSize } from './photo'

describe('Room photo checks', () => {
  it.each(['jpeg','png','webp'])('reads a real %s header and rejects mismatched MIME types', async format => {
    const file = await sharp({create:{width:92,height:116,channels:3,background:'white'}}).toFormat(format).toBuffer()
    expect(photoSize(file,'image/'+format)).toEqual([92,116])
    expect(() => photoSize(file,'image/svg+xml')).toThrow()
  })

  it('rejects oversized files and excessive decoded dimensions before allocating a bitmap', async () => {
    await expect(decodeRoom({size:8388609})).rejects.toThrow(/8 MB/)
    const bytes = new Uint8Array(50)
    const view = new DataView(bytes.buffer)
    for (const [off,value] of [[0,0x89504e47],[4,0x0d0a1a0a],[12,0x49484452],[16,9000],[20,9000]]) view.setUint32(off,value)
    await expect(decodeRoom(new Blob([bytes],{type:'image/png'}))).rejects.toThrow(/40 MP/)
    await expect(decodeRoom(new Blob(['<svg></svg>'],{type:'image/png'}))).rejects.toThrow(/valid JPEG/)
  })
})

describe('Room mask and colour renderer', () => {
  it('protects the inside of a closed frame and never adds paint to model exclusions', () => {
    const data = new Uint8ClampedArray(80*80*4).fill(200)
    for(let i=20;i<=40;i++) for (const p of [20*80+i,40*80+i,i*80+20,i*80+40]) data.fill(15,p*4,p*4+3)
    const mask = new Uint8Array(80*80).fill(1)
    mask[70] = 0
    protectFrames({width:80,height:80,data},mask)
    expect(mask[30*80+30]).toBe(0)
    expect(mask[30*80+50]).toBe(1)
    expect(mask[70]).toBe(0)
  })
  it('expands semantic masks without inventing a wall on an empty prediction', () => {
    const mask = new Uint8Array(64)
    expect(expandWalls({width:8,height:8,mask},40,50).some(Boolean)).toBe(false)
    mask.fill(1,0,32)
    const walls = expandWalls({width:8,height:8,mask},40,50)
    expect(walls.length).toBe(2000)
    expect(walls[20]).toBe(1)
    expect(walls.at(-1)).toBe(0)
  })
  it('retains the order of shadows, texture and highlights, keeping unselected pixels byte-identical', () => {
    const data = new Uint8ClampedArray([30,85,120,130,210,248,11].flatMap(v=>[v,v,v,255]))
    const source = {width:7,data}
    const mask = Uint8Array.of(1,1,1,1,1,1,0)
    const light = referenceLight(source,mask)
    expect(light).toBe(130)
    const out = paintRoom(source,{mask,shades:[{hex:'#008C95'}]},light,new Uint8ClampedArray(data.length))
    for(let i=1;i<6;i++)expect(out[4*i+1]).toBeGreaterThan(out[4*(i-1)+1])
    expect(out.slice(-4)).toEqual(data.slice(-4))
    expect(out[9]).toBeGreaterThan(out[8])
  })
  it('clips brush strokes at row boundaries and keeps two walls independent', () => {
    const first = new Uint8Array(100).fill(1)
    const corners = [{x:3,y:3},{x:7,y:3},{x:7,y:7},{x:3,y:7}]
    const next = outline(first,10,corners,2)
    expect(first[44]).toBe(1)
    expect(next[44]).toBe(2)
    brush(next,10,{x:0,y:1},{x:0,y:9},2,0)
    expect(next[50]).toBe(0)
    expect(next[49]).toBe(1)
    expect(next[44]).toBe(2)
    expect(outline(next,10,corners,0)[44]).toBe(0)
  })
  it('bounds photo edits in memory and clears redo on a new branch', () => {
    let history = {past:[],current:0,future:[]}
    for (let i=1;i<=35;i++) history = editHistory(history,i)
    expect(history.past).toHaveLength(14)
    history=editHistory(history,'undo')
    expect(history.current).toBe(34)
    expect(editHistory(history,'redo').current).toBe(35)
    expect(editHistory(history,42).future).toEqual([])
  })
})

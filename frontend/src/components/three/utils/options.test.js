import { describe, it, expect } from 'vitest'
import { renderBudget, validateLevels, finishes, presets } from './options'
import { surface } from './geometry'

describe('scene configuration', () => {
  it('preserves exact quantities including empty, full and partial buckets', () => {
    const percentages = [0,100,29.875]
    expect(validateLevels(percentages)).toEqual([0,100,29.875])
  })
  it('rejects incorrect fill data without silently changing the amount', () => {
    for (const invalid of [undefined, [], '90', [-.1], [20,100.1], [NaN], [Infinity], ['50'], [null]]) {
      expect(() => validateLevels(invalid)).toThrow(RangeError)
    }
  })
  it('reduces geometry and caps pixel density on mobile and constrained devices', () => {
    for (const params of [[390,8,8],[1200,4,8],[1200,8,2]]) {
      expect(renderBudget('auto',...params)).toEqual({low:true,segments:40,dpr:1})
    }
    expect(renderBudget('auto',900,8,8)).toEqual({low:false,segments:80,dpr:1.5})
    expect(renderBudget('high',390,4,2).dpr).toBe(2)
    expect(renderBudget('low',1440,12,16).low).toBe(true)
  })
  it('offers four studio rigs and distinct material responses', () => {
    expect(Object.keys(presets)).toEqual(['bright','warm','pastel','glossy'])
    expect(finishes.glossy.roughness).toBeLessThan(finishes.satin.roughness)
    expect(finishes.satin.roughness).toBeLessThan(finishes.matte.roughness)
    expect(finishes.metallic.metalness).toBeGreaterThan(.75)
  })
  it('shares the closing seam and produces finite normals', () => {
    const geometry = surface(5,20,(u,v) => [Math.sin(u*2*Math.PI),v,Math.cos(u*2*Math.PI)])
    expect(geometry.attributes.position.count).toBe(120)
    expect(geometry.index.count).toBe(600)
    expect(geometry.attributes.normal.array.every(Number.isFinite)).toBe(true)
    geometry.dispose()
  })
})

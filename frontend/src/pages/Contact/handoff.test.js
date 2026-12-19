import { describe, expect, it } from 'vitest'
import { readHandoff } from './handoff'

describe('contact handoff', () => {
  it('keeps only bounded, typed product and colour context', () => {
    const handoff = readHandoff(new URLSearchParams('productId=9002&productName=Fixture+Paint&colourHex=%23ABCDEF&colour=Digital+Blue'), null)
    expect(handoff.product).toMatchObject({ id:'9002', name:'Fixture Paint' })
    expect(handoff.colour).toMatchObject({ hex:'#ABCDEF', name:'Digital Blue' })
    expect(handoff.type).toBe('product')
  })
  it('reads an estimate from session storage without placing the project in the URL', () => {
    const storage = { getItem: () => JSON.stringify({ name:'Fixture project', mode:'room', rooms:2, netArea:42, paintLitres:7 }) }
    const handoff = readHandoff(new URLSearchParams('estimate=1'), storage)
    expect(handoff.estimate).toMatchObject({ name:'Fixture project', rooms:2, paintLitres:7 })
    expect(handoff.message).toContain('Fixture project')
  })
  it('ignores malformed identifiers and colour HEX values', () => {
    const handoff = readHandoff(new URLSearchParams('productId=abc&offerId=-3&colourHex=%23BADHEX'), null)
    expect(handoff.product).toBeNull()
    expect(handoff.offer).toBeNull()
    expect(handoff.colour).toBeNull()
  })
})

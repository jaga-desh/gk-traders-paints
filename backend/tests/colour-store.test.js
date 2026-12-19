import { describe, expect, it } from 'vitest'
import { colourStore } from '../src/models/colour-store.js'
const row={slug:'fixture-shade',name:'Isolated fixture shade',code:'FIXTURE',hex_value:'#123456',family:'Blues',finish:'matte',brand_name:'Fixture brand',brand_slug:'fixture-brand'}
describe('verified colour repository (SQL fixture, no store data)',()=>{
  it('binds all filter values and only selects published active-brand shades',async()=>{
    const calls=[];const store=colourStore(async(sql,params)=>{calls.push({sql,params});return sql.includes('COUNT(*)')?[{total:1}]:[row]})
    const query={q:"' OR 1=1 --",family:'Blues',brand:'fixture-brand',finish:'matte',sort:'name-desc',page:2,pageSize:12}
    const result=await store.colours(query);expect(result.items[0]).toMatchObject({hex:'#123456',source:'Verified manufacturer shade'});expect(result.total).toBe(1)
    for(const call of calls){expect(call.sql).toContain("c.status='published'");expect(call.sql).toContain("b.status='active'");expect(call.sql).not.toContain(query.q);expect(call.params).toContain('%'+query.q+'%')}
    expect(calls[1].params.slice(-2)).toEqual([12,12]);expect(calls[1].sql).toContain('c.name DESC')
  })
  it('distinguishes missing shades and lists only explicit published product relationships',async()=>{
    const calls=[];const store=colourStore(async(sql,params)=>{calls.push({sql,params});return sql.includes('COUNT(*)')?[{total:0}]:[]})
    expect(await store.colour('missing')).toBeNull();expect(await store.colourProducts('fixture-shade',{page:1,pageSize:24})).toMatchObject({items:[],total:0})
    expect(calls[1].sql).toContain('colour_products');expect(calls[1].sql).toContain("p.status='published'");expect(calls[1].params).toEqual(['fixture-shade'])
  })
  it('omits unpublished colours from published palette details',async()=>{
    const calls=[];const store=colourStore(async(sql,params)=>{calls.push({sql,params});return sql.includes('SELECT id,slug,name')?[{id:1,slug:'fixture',name:'Fixture'}]:[row]})
    expect(await store.palette('fixture')).toMatchObject({slug:'fixture',colours:[{slug:'fixture-shade'}]});expect(calls[0].sql).toContain("status='published'");expect(calls[1].sql).toContain("c.status='published'")
  })
})

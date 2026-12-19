import { describe, expect, it } from 'vitest'
import { managementSchemas, productVariantSchema } from '../src/validators/admin-management.js'
import { stockChange } from '../src/utils/inventory.js'

describe('administrative input boundaries',()=>{
  const product={name:'Isolated test paint',slug:'isolated-test-paint',categoryId:1,brandId:1,sku:'TEST-001'}
  it('accepts a product SKU and rejects direct stock assignment',()=>{
    expect(managementSchemas.products.safeParse(product).success).toBe(true)
    expect(managementSchemas.products.safeParse({...product,stockQuantity:'10'}).success).toBe(false)
  })
  it('rejects role and SQL field mass assignment in product writes',()=>{
    expect(managementSchemas.products.safeParse({...product,role:'owner'}).success).toBe(false)
    expect(managementSchemas.products.safeParse({...product,created_by:1}).success).toBe(false)
  })
  it('rejects invalid monetary precision and negative amounts',()=>{
    for(const priceInr of ['0.001','-1','Infinity','1e5'])expect(managementSchemas.products.safeParse({...product,priceInr}).success).toBe(false)
  })
  it('validates manufacturer colour codes and HEX values',()=>{
    const colour={name:'Test shade',slug:'test-shade',code:'TEST',family:'Neutral',brandId:1,hexValue:'#AABBCC'}
    expect(managementSchemas.colours.safeParse(colour).success).toBe(true)
    expect(managementSchemas.colours.safeParse({...colour,hexValue:'red'}).success).toBe(false)
    expect(managementSchemas.colours.safeParse({...colour,code:''}).success).toBe(false)
  })
  it('rejects duplicate palette entries',()=>{
    expect(managementSchemas.palettes.safeParse({name:'Test palette',slug:'test-palette',colourIds:[1,1]}).success).toBe(false)
  })
  it('validates variants and rejects direct variant stock assignment',()=>{
    expect(productVariantSchema.safeParse({variantCode:'test',priceInr:'120.50',status:'archived'}).success).toBe(true)
    expect(productVariantSchema.safeParse({variantCode:'test',stockQuantity:'5'}).success).toBe(false)
  })
})
describe('decimal-safe inventory',()=>{
  it('distinguishes an unknown opening quantity from zero',()=>{
    expect(stockChange(null,'0','set')).toEqual({previous:null,adjustment:'0.000',next:'0.000'})
    expect(()=>stockChange(null,'1','increase')).toThrow()
  })
  it('adds and subtracts exact thousandths',()=>{
    expect(stockChange('0.100','0.200','increase').next).toBe('0.300')
    expect(stockChange('0.300','0.100','decrease')).toEqual({previous:'0.300',adjustment:'-0.100',next:'0.200'})
  })
  it('rejects negative inventory and overflow',()=>{
    expect(()=>stockChange('0','0.001','decrease')).toThrow()
    expect(()=>stockChange('999999999.999','0.001','increase')).toThrow()
  })
  it('rejects malformed precision and adjustment modes',()=>{
    expect(()=>stockChange('1','0.0001','increase')).toThrow()
    expect(()=>stockChange('1','1','replace')).toThrow()
  })
})

import { describe,it,expect } from 'vitest'
import { importTemplate,parseProductCsv,previewProductImport } from '../src/services/product-import.js'
import { catalogueSchema } from '../src/services/digital-catalogue.js'
import { defaultCatalogue,catalogueProductQuery } from '../../shared/digitalCatalogue.js'

const line='Fixture paint,fixture-paint,FIX-1,berger,metal-paints,"Description, with comma",1L|4L,,,,Satin,Metal'
function repository(existing=[]) { return { execute:async sql=>[sql.includes('FROM brands')?[{id:2,slug:'berger',status:'active'}]:sql.includes('FROM categories')?[{id:5,slug:'metal-paints',status:'active'}]:existing] } }
describe('secure product CSV import',()=>{
  it('parses quoted commas, escaped quotes, CRLF and multiline fields',()=>{
    const row=parseProductCsv('\uFEFF'+importTemplate+line)[0]
    expect(row.values.description).toBe('Description, with comma')
    expect(parseProductCsv(importTemplate+line.replace('"Description, with comma"','"Line one\nLine ""two"""'))[0].values.description).toBe('Line one\nLine "two"')
  })
  it('rejects malformed quoting, unrecognized columns and oversized input',()=>{
    for(const csv of ['name\npaint',importTemplate+'"open',importTemplate+'x'.repeat(24001)])expect(()=>parseProductCsv(csv)).toThrow()
  })
  it('leaves prices, coverage and inventory unset and enforces draft status',async()=>{
    const value=await previewProductImport(importTemplate+line,repository())
    expect(value.valid).toBe(true)
    expect(value.rows[0].product).toMatchObject({priceInr:null,coverage:null,status:'draft',packaging:['1L','4L']})
    expect(value.rows[0].product).not.toHaveProperty('stockQuantity')
  })
  it('rejects duplicate slug, SKU and brand/product identities within a file or database',async()=>{
    expect((await previewProductImport(importTemplate+line+'\n'+line,repository())).valid).toBe(false)
    const result=await previewProductImport(importTemplate+line,repository([{name:'Fixture paint',slug:'fixture-paint',sku:'FIX-1',brand_id:2}]))
    expect(result.rows[0].errors.filter(error=>error.startsWith('Duplicate'))).toHaveLength(3)
  })
  it('rejects unknown brands/categories, formulas, negative prices and unsupported columns',async()=>{
    const bad=line.replace('Fixture paint','=SUM(1)').replace('berger','unknown').replace('metal-paints','unknown')
    expect((await previewProductImport(importTemplate+bad,repository())).valid).toBe(false)
    expect((await previewProductImport(importTemplate+line.replace('1L|4L,,,,','1L|4L,-1,,,'),repository())).valid).toBe(false)
    expect((await previewProductImport(importTemplate+line+',published',repository())).valid).toBe(false)
  })
  it('requires a manufacturer source when coverage is supplied',async()=>{
    expect((await previewProductImport(importTemplate+line.replace('1L|4L,,,,','1L|4L,,10 m2/L,,'),repository())).valid).toBe(false)
  })
  it('rejects credentials in a source URL, binary input and ambiguous headers',async()=>{
    expect(()=>parseProductCsv(importTemplate.replace('name,slug','"name,slug"')+line)).toThrow()
    expect((await previewProductImport(importTemplate+line.replace('paint','pa\0int'),repository())).valid).toBe(false)
    const csv=importTemplate+line.replace('1L|4L,,,,','1L|4L,,10 m2/L,https://example.invalid/test,')
    expect((await previewProductImport(csv.replace('https://','https://user@'),repository())).valid).toBe(false)
    expect((await previewProductImport(csv,repository())).rows[0].product.specifications.coverageSource).toBe('https://example.invalid/test')
  })
})
describe('catalogue publication rules',()=>{
  it('validates bounded configuration and prevents duplicate IDs or unsafe sections',()=>{
    expect(catalogueSchema.safeParse(defaultCatalogue).success).toBe(true)
    expect(catalogueSchema.safeParse({...defaultCatalogue,productIds:['1','1']}).success).toBe(false)
    expect(catalogueSchema.safeParse({...defaultCatalogue,sections:[{title:'Unsafe',brandSlug:'<script>'}]}).success).toBe(false)
  })
  it('never turns an empty selected catalogue into all published products',()=>{
    expect(catalogueProductQuery({...defaultCatalogue,mode:'selected'},{})).toBeNull()
    expect(catalogueProductQuery({...defaultCatalogue,enabled:false},{})).toBeNull()
    expect(catalogueProductQuery({...defaultCatalogue,mode:'selected',productIds:['1']},{ids:['2']})).toBeNull()
  })
  it('preserves selected order, exclusions and requested product filters',()=>{
    expect(catalogueProductQuery({...defaultCatalogue,mode:'selected',productIds:['2','1'],excludedIds:['1']},{brands:['berger'],ids:[]})).toMatchObject({ids:['2','1'],catalogueOrder:['2','1'],excludedIds:['1'],brands:['berger']})
  })
})

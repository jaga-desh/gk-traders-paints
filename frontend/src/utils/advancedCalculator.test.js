import { describe, expect, it } from 'vitest'
import { calculateAdditionalMaterial, calculateProject, convertMeasurement, createEstimate, DEFAULT_PACKS, makeMaterialLine, makeRoom, optimizePackaging, parseProductCoverage, parseProductPackSize, readEstimates, validateEstimate } from './advancedCalculator'

const common = { mode:'room',unit:'m',length:5,width:4,height:3,includeCeiling:false,deductions:[{id:'d1',description:'Opening',width:2,height:2,quantity:1}],walls:[],rooms:[],coats:2,coverage:10,waste:10,primerEnabled:false,packSizes:DEFAULT_PACKS,packPrices:[],price:'',labour:'',additional:'' }

describe('advanced paint calculator',()=>{
  it('matches the required metric room, deductions, coats and wastage example',()=>{
    const result=calculateProject(common)
    expect(result.grossArea).toBe(54)
    expect(result.deductionArea).toBe(4)
    expect(result.netArea).toBe(50)
    expect(result.netArea*common.coats/common.coverage).toBe(10)
    expect(result.paintLitres).toBe(11)
  })
  it('calculates distinct primer coverage and wastage',()=>{
    const result=calculateProject({...common,primerEnabled:true,primerCoverage:20,primerCoats:2,primerWaste:5})
    expect(result.primerLitres).toBeCloseTo(5.25)
  })
  it('sums multiple rooms with individual deductions and ceilings',()=>{
    const rooms=[{...makeRoom('Living Room','m'),length:5,width:4,height:3,deductions:common.deductions},{...makeRoom('Bedroom','m'),length:4,width:3,height:2.5,includeCeiling:true,deductions:[]}]
    const result=calculateProject({...common,mode:'multiple-rooms',rooms})
    expect(result.roomAreas).toHaveLength(2)
    expect(result.roomAreas[0].netArea).toBe(50)
    expect(result.netArea).toBe(97)
  })
  it('combines multiple walls and applies wall-specific deductions',()=>{
    const result=calculateProject({...common,mode:'multiple-walls',walls:[{id:'a',name:'Wall A',width:5,height:3,quantity:1,deductions:common.deductions},{id:'b',name:'Wall B',width:4,height:3,quantity:2,deductions:[]}]})
    expect(result.grossArea).toBe(39)
    expect(result.deductionArea).toBe(4)
    expect(result.netArea).toBe(35)
  })
  it('supports single wall, ceiling and direct area modes',()=>{
    expect(calculateProject({...common,mode:'single-wall',width:4,height:3,quantity:2,deductions:[]}).grossArea).toBe(24)
    expect(calculateProject({...common,mode:'ceiling',length:5,width:4,deductions:[]}).grossArea).toBe(20)
    expect(calculateProject({...common,mode:'direct-area',area:17,deductions:[]}).netArea).toBe(17)
  })
  it('optimizes packages by minimum excess then container count',()=>{
    expect(optimizePackaging(17,[1,4,10,20])).toMatchObject({total:17,leftover:0,count:5,combination:[{size:1,count:3},{size:4,count:1},{size:10,count:1}]})
    expect(optimizePackaging(4,[1,2,4])).toMatchObject({total:4,count:1,combination:[{size:4,count:1}]})
  })
  it('calculates consumption and recommended package costs separately without fabricated price values',()=>{
    const result=calculateProject({...common,price:100,packSizes:[1,4],packPrices:[{size:1,price:130},{size:4,price:400}]})
    expect(result.paintCost).toBe(1100)
    expect(result.packageCost).toBe(1190)
    expect(result.totalCost).toBe(1190)
    expect(calculateProject({...common,price:''}).paintCost).toBeNull()
  })
  it('converts length and area using the supplied exact conversion factor',()=>{
    expect(convertMeasurement(1,'m','ft')).toBeCloseTo(3.280839895)
    expect(convertMeasurement(1,'m','ft',true)).toBeCloseTo(10.763910417)
  })
  it('converts only explicit product coverage units and never assumes missing units',()=>{
    expect(parseProductCoverage('10 m²/L','ft')).toBeCloseTo(107.639104,5)
    expect(parseProductCoverage('10 sq ft per litre','m')).toBeCloseTo(0.92903,4)
    expect(parseProductCoverage('Verified fixture coverage','m')).toBeNull()
  })
  it('calculates configured per-square-metre labour and tax only when supplied',()=>{
    const result=calculateProject({...common,netArea:undefined,labourRate:'50',taxRate:'5',coverage:10,waste:0,price:100})
    expect(result.labourCost).toBe(2500)
    expect(result.taxCost).toBe(175)
    expect(result.totalCost).toBe(3675)
    expect(calculateProject({...common,labourRate:'',taxRate:''}).taxCost).toBeNull()
  })
  it('uses only explicitly stated litre or millilitre product pack sizes',()=>{
    expect(parseProductPackSize('1L')).toBe(1)
    expect(parseProductPackSize('500 ml')).toBe(0.5)
    expect(parseProductPackSize('2 kg')).toBeNull()
  })
  it('estimates additional putty and coating materials only when coverage is provided',()=>{
    expect(calculateAdditionalMaterial({...makeMaterialLine('wallPutty'),coverage:'5',coats:'2',waste:'10',price:'40'},50)).toMatchObject({label:'Wall putty',unit:'kg',quantity:22,cost:880})
    expect(calculateAdditionalMaterial({...makeMaterialLine('waterproofing'),coverage:'',coats:2,waste:10},50).quantity).toBeNull()
    expect(calculateProject({...common,materialLines:[{type:'wallPutty',coverage:'5',coats:2,waste:10,price:40}]}).materialCost).toBe(880)
  })
  it('rejects deductions larger than the surface and prevents non-finite quantities',()=>{
    const result=calculateProject({...common,deductions:[{id:'x',description:'opening',width:100,height:100,quantity:1}]})
    expect(result.valid).toBe(false)
    expect(result.paintLitres).toBeNull()
    expect(Number.isFinite(result.netArea)).toBe(true)
  })
  it('validates saved estimates and safely ignores corrupted storage',()=>{
    const saved=createEstimate(common,'Kitchen')
    expect(validateEstimate(saved)).toBe(true)
    expect(validateEstimate({...saved,state:{...common,mode:'bogus'}})).toBe(false)
    expect(readEstimates({getItem:()=>'{broken'})).toEqual([])
  })
})

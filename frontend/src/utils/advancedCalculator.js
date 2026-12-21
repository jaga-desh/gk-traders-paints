export const METRES_TO_FEET = 3.280839895
export const DEFAULT_PACKS = [0.5, 1, 2, 4, 5, 10, 20]
export const ADDITIONAL_MATERIALS = Object.freeze({wallPutty:{label:'Wall putty',unit:'kg'},waterproofing:{label:'Waterproofing coating',unit:'L'},woodCoating:{label:'Wood coating',unit:'L'},metalCoating:{label:'Metal coating',unit:'L'}})
const validNumber = (value, min = 0, max = 1000000) => {
  const number = Number(value)
  return Number.isFinite(number) && number >= min && number <= max ? number : null
}
const id = () => globalThis.crypto?.randomUUID?.() || 'estimate-' + Date.now() + '-' + Math.random().toString(16).slice(2)
export const makeRoom = (name = 'Room ' + 1, unit = 'm') => ({ id: id(), name, mode: 'room', length: 4, width: 3, height: 2.7, includeCeiling: false, unit, deductions: [] })
export const makeWall = (unit = 'm') => ({ id: id(), name: 'Wall', width: 4, height: 2.7, quantity: 1, unit, deductions: [] })

export function convertMeasurement(value, from, to, area = false) {
  if (from === to) return Number(value)
  const factor = area ? METRES_TO_FEET ** 2 : METRES_TO_FEET
  return from === 'm' ? Number(value) * factor : Number(value) / factor
}

export function parseProductCoverage(value, targetUnit = 'm') {
  if (typeof value !== 'string') return null
  const match = value.trim().match(/^(\d+(?:\.\d+)?)\s*(m²|m2|sqm|sq\.?\s*m|ft²|ft2|sqft|sq\.?\s*ft)\s*(?:\/|per)\s*(?:l|litre|liter)$/i)
  if (!match) return null
  const coverage = Number(match[1])
  const sourceUnit = /^(?:ft|sqft)/i.test(match[2].replace(/\s/g,'')) || /ft/i.test(match[2]) ? 'ft' : 'm'
  return Number.isFinite(coverage) && coverage > 0 ? convertMeasurement(coverage, sourceUnit, targetUnit, true) : null
}

export function parseProductPackSize(value) {
  if (typeof value !== 'string') return null
  const match=value.trim().match(/^(\d+(?:\.\d+)?)\s*(ml|l|litre|liter|litres|liters)$/i)
  if (!match) return null
  const amount=Number(match[1]),litres=/^ml$/i.test(match[2])?amount/1000:amount
  return Number.isFinite(litres)&&litres>0&&litres<=10000?litres:null
}

export function makeMaterialLine(type='wallPutty') {
  if (!ADDITIONAL_MATERIALS[type]) type='wallPutty'
  return {id:id(),type,productId:'',coverage:'',coats:1,waste:'',price:''}
}

export function calculateAdditionalMaterial(line, area) {
  const definition=ADDITIONAL_MATERIALS[line?.type]
  const surface=validNumber(area,0.001),coverage=validNumber(line?.coverage,0.001,100000),coats=validNumber(line?.coats,1,20),waste=validNumber(line?.waste??'',0,100)
  const quantity=definition&&surface&&coverage&&coats&&waste!==null?surface*coats/coverage*(1+waste/100):null
  const price=validNumber(line?.price,0,1e9)
  const cost=quantity!==null&&String(line?.price??'').trim()&&price!==null?quantity*price:null
  return {type:line?.type,label:definition?.label||'Material',unit:definition?.unit||'unit',quantity,cost,coverageValid:coverage!==null}
}

export function validateDeductions(deductions = [], grossArea = Infinity) {
  const items = deductions.map(item => {
    const width = validNumber(item.width, 0.001), height = validNumber(item.height, 0.001), quantity = validNumber(item.quantity, 1, 1000)
    const area = width !== null && height !== null && quantity !== null ? width * height * quantity : null
    return { ...item, area, valid: area !== null }
  })
  const total = items.reduce((sum, item) => sum + (item.area || 0), 0)
  return { items, total, valid: items.every(item => item.valid) && total <= grossArea, exceeds: total > grossArea }
}

export function calculateProject(state) {
  const dimension = value => validNumber(value, 0.001, 100000)
  let grossArea, roomAreas = [], wallAreas = []
  if (state.mode === 'single-wall') {
    const width = dimension(state.width), height = dimension(state.height), quantity = validNumber(state.quantity, 1, 10000)
    grossArea = width && height && quantity ? width * height * quantity : 0
    wallAreas = [{ id: 'single', name: 'Wall', grossArea }]
  } else if (state.mode === 'multiple-walls') {
    wallAreas = (state.walls || []).map(wall => {
      const width = dimension(wall.width), height = dimension(wall.height), quantity = validNumber(wall.quantity, 1, 10000)
      const area = width && height && quantity ? width * height * quantity : 0
      const deductions = validateDeductions(wall.deductions, area)
      return { ...wall, grossArea: area, deductionArea: deductions.total, netArea: Math.max(0,area-deductions.total), valid: deductions.valid && area > 0 }
    })
    grossArea = wallAreas.reduce((sum, wall) => sum + wall.grossArea, 0)
  } else if (state.mode === 'direct-area') {
    grossArea = dimension(state.area) || 0
    wallAreas = [{ id: 'direct', name: 'Direct surface', grossArea }]
  } else if (state.mode === 'ceiling') {
    const length = dimension(state.length), width = dimension(state.width)
    grossArea = length && width ? length * width : 0
    wallAreas = [{ id: 'ceiling', name: 'Ceiling', grossArea }]
  } else {
    const rooms = state.mode === 'multiple-rooms' ? state.rooms || [] : [{ ...state, id: 'main-room', name: 'Room' }]
    roomAreas = rooms.map(room => {
      const length = dimension(room.length), width = dimension(room.width), height = dimension(room.height)
      const wall = length && width && height ? 2 * (length + width) * height : 0
      const ceiling = room.includeCeiling && length && width ? length * width : 0
      const gross = wall + ceiling
      const deductions = validateDeductions(room.deductions, gross)
      return { ...room, wallArea: wall, ceilingArea: ceiling, grossArea: gross, deductions: deductions.items, deductionArea: deductions.total, netArea: Math.max(0, gross - deductions.total), valid: deductions.valid && gross > 0 }
    })
    grossArea = roomAreas.reduce((sum, room) => sum + room.grossArea, 0)
  }
  const globalDeductions = validateDeductions(state.deductions, grossArea)
  if (roomAreas.length) {
    const netArea = roomAreas.reduce((sum, room) => sum + room.netArea, 0)
    const deductionArea = roomAreas.reduce((sum, room) => sum + room.deductionArea, 0)
    return finish({ grossArea, deductionArea, netArea, roomAreas, wallAreas, valid: roomAreas.every(room => room.valid), state })
  }
  const deductionArea = state.mode === 'multiple-walls' ? wallAreas.reduce((sum,wall)=>sum+wall.deductionArea,0) : globalDeductions.total
  const netArea = Math.max(0, grossArea - deductionArea)
  const valid = grossArea > 0 && (state.mode === 'multiple-walls' ? wallAreas.length > 0 && wallAreas.every(wall=>wall.valid) : globalDeductions.valid)
  return finish({ grossArea, deductionArea, netArea, roomAreas, wallAreas, valid, state })
}

function finish(result) {
  const s = result.state
  const coats = validNumber(s.coats, 1, 20)
  const waste = validNumber(s.waste, 0, 100)
  const coverage = validNumber(s.coverage, 0.001, 100000)
  const primerCoats = validNumber(s.primerCoats, 1, 20)
  const primerWaste = validNumber(s.primerWaste, 0, 100)
  const primerCoverage = validNumber(s.primerCoverage, 0.001, 100000)
  const paintLitres = result.valid && coats && coverage && waste !== null ? result.netArea * coats / coverage * (1 + waste / 100) : null
  const primerLitres = result.valid && primerCoats && primerCoverage && primerWaste !== null ? result.netArea * primerCoats / primerCoverage * (1 + primerWaste / 100) : null
  const paintPrice = validNumber(s.price, 0, 1e9), primerPrice = validNumber(s.primerPrice, 0, 1e9)
  const labour = validNumber(s.labour, 0, 1e9), additional = validNumber(s.additional, 0, 1e9)
  const packaging = paintLitres === null ? null : optimizePackaging(paintLitres, s.packSizes || DEFAULT_PACKS)
  const packageCost = packaging && packaging.combination.every(pack => {
    const entry = s.packPrices?.find(item => Number(item.size) === pack.size)
    return entry && String(entry.price ?? '').trim() !== '' && validNumber(entry.price, 0, 1e9) !== null
  }) ? packaging.combination.reduce((sum, pack) => sum + Number(s.packPrices.find(item => Number(item.size) === pack.size).price) * pack.count, 0) : null
  const paintCost = paintLitres !== null && paintPrice !== null && String(s.price ?? '').trim() !== '' ? paintLitres * paintPrice : null
  const primerCost = primerLitres !== null && primerPrice !== null && String(s.primerPrice ?? '').trim() !== '' ? primerLitres * primerPrice : null
  const labourRate = validNumber(s.labourRate, 0, 1e9)
  const labourAreaM2 = s.unit === 'ft' ? result.netArea / METRES_TO_FEET ** 2 : result.netArea
  const labourCost = String(s.labourRate ?? '').trim() && labourRate !== null ? labourAreaM2 * labourRate : String(s.labour ?? '').trim() ? labour : null
  const additionalCost = String(s.additional ?? '').trim() ? additional : null
  const materials=(s.materialLines||[]).map(line=>calculateAdditionalMaterial(line,result.netArea))
  const materialCost=materials.reduce((sum,line)=>sum+(line.cost??0),0)
  const hasMaterialCost=materials.some(line=>line.cost!==null)
  const costs = [packageCost !== null ? packageCost : paintCost, primerCost, labourCost, additionalCost,hasMaterialCost?materialCost:null].filter(value => value !== null)
  const taxRate = validNumber(s.taxRate, 0, 100)
  const taxCost = String(s.taxRate ?? '').trim() && taxRate !== null && costs.length ? costs.reduce((a,b)=>a+b,0) * taxRate / 100 : null
  return { ...result, coats: coats || 0, waste: waste ?? 0, paintLitres, primerLitres, primerEnabled: Boolean(s.primerEnabled), packaging, paintCost, primerCost, packageCost, labourCost,
    additionalCost,materials,materialCost:hasMaterialCost?materialCost:null,taxRate:taxRate ?? null, taxCost, totalCost: costs.length ? costs.reduce((a,b)=>a+b,0)+(taxCost??0) : null,
    coverageValid: coverage !== null, primerCoverageValid: !s.primerEnabled || primerCoverage !== null,
    unit: s.unit === 'ft' ? 'ft²' : 'm²' }
}

export function optimizePackaging(required, sizes = DEFAULT_PACKS) {
  const need = validNumber(required, 0.000001, 1e6)
  const available = [...new Set((sizes || []).map(value => validNumber(typeof value === 'object' ? value.size : value, 0.001, 10000)).filter(Boolean))].sort((a,b)=>a-b)
  if (need === null || !available.length) return null
  // Quantize to 10 ml units. Bounded dynamic program minimizes excess, then container count.
  const scale = 100, target = Math.ceil(need * scale - 1e-9), packs = available.map(size => Math.max(1, Math.round(size * scale)))
  const maxPack = Math.max(...packs), limit = target + maxPack
  if (limit > 2000000) return null
  const dp = Array(limit + 1).fill(null); dp[0] = { count: 0, counts: Array(packs.length).fill(0) }
  for (let amount = 0; amount <= limit; amount++) {
    const current = dp[amount]
    if (!current) continue
    packs.forEach((pack, index) => {
      const next = amount + pack
      if (next > limit) return
      const candidate = { count: current.count + 1, counts: current.counts.slice() }; candidate.counts[index]++
      if (!dp[next] || candidate.count < dp[next].count) dp[next] = candidate
    })
  }
  let best = null
  for (let amount = target; amount <= limit; amount++) if (dp[amount] && (!best || amount < best.amount || amount === best.amount && dp[amount].count < best.count)) best = { amount, ...dp[amount] }
  if (!best) return null
  const combination = best.counts.map((count,index)=>({ size: available[index], count })).filter(item=>item.count)
  const total = combination.reduce((sum,item)=>sum+item.size*item.count,0)
  return { required: need, combination, total, leftover: Math.max(0,total-need), count: best.count }
}

export function createEstimate(state, name = 'Paint estimate') {
  const now = new Date().toISOString()
  return { id: id(), name: String(name).slice(0,100), state: structuredClone(state), createdAt: now, updatedAt: now }
}
export function validateEstimate(value) {
  return Boolean(value && typeof value === 'object' && typeof value.id === 'string' && typeof value.name === 'string' && value.state &&
    ['single-wall','room','multiple-walls','ceiling','multiple-rooms','direct-area'].includes(value.state.mode) && ['m','ft'].includes(value.state.unit) &&
    Array.isArray(value.state.deductions) && Array.isArray(value.state.walls) && Array.isArray(value.state.rooms))
}
export function readEstimates(storage = globalThis.localStorage) {
  try { const value = JSON.parse(storage.getItem('gk-paint-estimates') || '[]'); return Array.isArray(value) ? value.filter(validateEstimate).slice(0,50) : [] }
  catch { return [] }
}
export function downloadText(filename, content, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function estimateSummary(name, result, state) {
  const money=value=>`₹${value.toFixed(2)}`
  const materials=(result.materials||[]).map(item=>`${item.label}: ${item.quantity?.toFixed(2)??'coverage required'} ${item.unit}${item.cost===null?'':' ('+money(item.cost)+')'}`).join('; ')||'None'
  const packs=result.packaging?.combination.map(item=>`${item.count} × ${item.size} L`).join(', ')||'Not available'
  return `${name}\nSurface: ${state.surfaceType||'Not specified'}\nArea: ${result.netArea.toFixed(2)} ${result.unit} net (${result.grossArea.toFixed(2)} gross, ${result.deductionArea.toFixed(2)} deducted)\nPaint: ${result.paintLitres?.toFixed(2) ?? 'Enter coverage'} L; ${state.coats} coats at ${state.coverage||'unknown'} ${result.unit}/L, wastage ${state.waste}%\nPrimer: ${state.primerEnabled ? result.primerLitres?.toFixed(2) ?? 'Enter primer coverage' : 'Not included'}\nAdditional materials: ${materials}\nProduct: ${state.product?.name ? `${state.product.name} (${state.product.brand||'Brand not listed'})` : 'Not selected'}\nPacks: ${packs}${result.totalCost === null ? '\nEstimated total: unavailable' : `\nEstimated total: ${money(result.totalCost)}`}\nColour: ${state.colour?.name || 'Not selected'} ${state.colour?.hex || ''}\nPlanning estimate only. Confirm current product coverage, pack sizes, prices and availability with the store.`
}

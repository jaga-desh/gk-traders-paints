import { describe, expect, it } from 'vitest'
import { calculatePaint } from './calculator'

const defaults = { length: 12, width: 10, height: 9, doors: 2, windows: 2, coats: 2, coverage: 350, price: 120, waste: 10, unit: 'ft' }

describe('paint calculator', () => {
  it('subtracts estimated openings and calculates coats, allowance and optional cost', () => {
    const result = calculatePaint(defaults)
    expect(result.area).toBe(324)
    expect(result.coatArea).toBe(648)
    expect(result.litres).toBeCloseTo(2.036571428)
    expect(result.cost).toBeCloseTo(result.litres * 120)
  })

  it('converts estimated opening areas when measuring in metres', () => {
    const result = calculatePaint({ ...defaults, unit: 'm', length: 4, width: 3, height: 2.7, coverage: 10, price: '' })
    expect(result.area).toBeCloseTo(2 * (4 + 3) * 2.7 - (2 * 21 + 2 * 15) * 0.3048 ** 2)
    expect(result.cost).toBeNull()
  })

  it('includes a ceiling when requested', () => {
    const walls = calculatePaint({ ...defaults, coverage: '' })
    const room = calculatePaint({ ...defaults, coverage: '', includeCeiling: true })
    expect(room.area - walls.area).toBe(120)
  })

  it('does not invent a coverage figure or cost when values are missing', () => {
    const result = calculatePaint({ ...defaults, coverage: '', price: '' })
    expect(result.coverageProvided).toBe(false)
    expect(result.litres).toBeNull()
    expect(result.cost).toBeNull()
  })

  it('rejects out-of-range inputs rather than returning an unsafe estimate', () => {
    const result = calculatePaint({ ...defaults, length: -5, coats: 99 })
    expect(result.dimensionsValid).toBe(false)
    expect(result.area).toBe(0)
    expect(result.litres).toBeNull()
  })
})

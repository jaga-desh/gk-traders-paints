import { describe, expect, it } from 'vitest'
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, hexToHsl, hslToHex, harmonies } from './colourStudio'

describe('colour conversion and harmony utilities', () => {
  it('converts HEX and RGB primaries exactly', () => {
    expect(hexToRgb('#FF0000')).toEqual({ r: 255, g: 0, b: 0 })
    expect(rgbToHex({ r: 0, g: 128, b: 255 })).toBe('#0080FF')
    expect(hexToHsl('#00FF00')).toEqual({ h: 120, s: 100, l: 50 })
  })
  it('converts HSL including hue wrap and grayscale', () => {
    expect(hslToRgb(360, 100, 50)).toEqual({ r: 255, g: 0, b: 0 })
    expect(hslToHex(-120, 100, 50)).toBe('#0000FF')
    expect(rgbToHsl({ r: 128, g: 128, b: 128 })).toEqual({ h: 0, s: 0, l: 50 })
  })
  it('rejects invalid hexadecimal and nonnumeric conversions', () => {
    expect(hexToRgb('#xyz')).toBeNull()
    expect(rgbToHex({ r: NaN, g: 0, b: 0 })).toBeNull()
    expect(hslToRgb(NaN, 20, 30)).toBeNull()
    expect(hexToHsl('bad')).toBeNull()
  })
  it('generates hue relationships for supported harmony types', () => {
    for (const [type, count] of [['monochromatic',4],['analogous',4],['complementary',2],['split-complementary',3],['triadic',3],['tetradic',4]]) {
      expect(harmonies('#FF0000', type)).toHaveLength(count)
      expect(harmonies('#FF0000', type).every(item => /^#[0-9A-F]{6}$/.test(item.hex))).toBe(true)
    }
    expect(harmonies('bad')).toEqual([])
  })
})

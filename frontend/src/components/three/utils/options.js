export const colours = [
  ['Tangerine', '#ff781f'], ['Sunshine', '#ffd43b'], ['Coral', '#ff7295'],
  ['Lavender', '#a78bfa'], ['Sky', '#62c9f5'], ['Mint', '#78dfc0']
]
export const carnival = ['#ff6412', '#06bcb7', '#fa3865', '#8651d9', '#ffbb10']
export const finishes = {
  glossy: { roughness: 0.16, metalness: 0.04 },
  'semi-gloss': { roughness: 0.28, metalness: 0.035 },
  satin: { roughness: 0.36, metalness: 0.035 },
  matte: { roughness: 0.85, metalness: 0 },
  metallic: { roughness: 0.25, metalness: 0.84 }
}
export const presets = {
  bright: { name: 'Bright commercial', key: '#fffaf4', fill: '#eff6ff', intensity: 1.65, reflections: 0.83 },
  warm: { name: 'Warm cream', key: '#ffdfba', fill: '#fff7ee', intensity: 1.85, reflections: 0.8 },
  pastel: { name: 'Soft pastel', key: '#fff2fc', fill: '#cdeaff', intensity: 1.45, reflections: 0.94 },
  glossy: { name: 'Glossy product', key: '#ffffff', fill: '#e6eeff', intensity: 1.3, reflections: 1.1 }
}

export function renderBudget(quality, width, cores, memory) {
  const constrained = width < 680 || cores <= 4 || memory <= 4
  const low = quality === 'low' || (quality === 'auto' && constrained)
  const dpr = low ? 1 : quality === 'high' ? 2 : 1.5
  return { low, dpr, segments: low ? 40 : 80 }
}

export function validateLevels(levels) {
  if (!Array.isArray(levels) || !levels.length ||
    levels.some(value => !Number.isFinite(value) || value < 0 || value > 100)) {
    throw new RangeError('Supply one fill percentage from 0 to 100 for each bucket.')
  }
  return levels
}

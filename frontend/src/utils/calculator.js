const finite = value => {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function bounded(value, min, max, fallback = null) {
  const number = finite(value)
  return number !== null && number >= min && number <= max ? number : fallback
}

export function calculatePaint(input) {
  const unit = input.unit === 'm' ? 'm' : 'ft'
  const length = bounded(input.length, 0.1, 1000)
  const width = bounded(input.width, 0.1, 1000)
  const height = bounded(input.height, 0.1, 1000)
  const doors = bounded(input.doors, 0, 40)
  const windows = bounded(input.windows, 0, 60)
  const coats = bounded(input.coats, 1, 6)
  const waste = bounded(input.waste, 0, 50)
  const coverage = bounded(input.coverage, 0.1, 10000)
  const price = bounded(input.price, 0, 1000000)
  const coverageProvided = String(input.coverage ?? '').trim() !== ''
  const priceProvided = String(input.price ?? '').trim() !== ''
  const dimensionsValid = [length, width, height, doors, windows, coats, waste].every(value => value !== null)
  const factor = unit === 'm' ? 0.3048 ** 2 : 1
  const roomLength = length ?? 0
  const roomWidth = width ?? 0
  const roomHeight = height ?? 0
  const grossWalls = 2 * (roomLength + roomWidth) * roomHeight
  const openingArea = (doors ?? 0) * 21 * factor + (windows ?? 0) * 15 * factor
  const walls = Math.max(0, grossWalls - openingArea)
  const ceiling = input.includeCeiling ? roomLength * roomWidth : 0
  const area = dimensionsValid ? walls + ceiling : 0
  const coatArea = coverage !== null ? area * coats : null
  const litres = dimensionsValid && coverage !== null && area > 0
    ? coatArea / coverage * (1 + waste / 100)
    : null
  const cost = litres !== null && price !== null && priceProvided ? litres * price : null

  return {
    area,
    coatArea,
    coats: coats ?? 0,
    waste: waste ?? 0,
    coverageProvided,
    priceProvided,
    dimensionsValid,
    litres,
    cost
  }
}

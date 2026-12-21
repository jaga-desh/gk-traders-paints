import { hexToRgb } from '../../utils/colourStudio.js'

const luma = (pixels, i) => (54 * pixels[i] + 183 * pixels[i + 1] + 19 * pixels[i + 2]) / 256

// A local majority suppresses isolated predictions. Upsample the resulting
// field at pixel centres so the mask lines up with the original photograph.
export function expandWalls({ mask, width: w, height: h }, width, height) {
  const field = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let hits = 0, area = 0
      for (let j = Math.max(0, y - 2); j <= Math.min(h - 1, y + 2); j++) {
        for (let i = Math.max(0, x - 2); i <= Math.min(w - 1, x + 2); i++) {
          hits += mask[j * w + i]
          area++
        }
      }
      field[y * w + x] = hits / area
    }
  }
  const result = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    const fy = Math.max(0, (y + .5) * h / height - .5)
    const row = Math.floor(fy) * w, next = Math.min(row + w, (h - 1) * w)
    const dy = fy % 1
    for (let x = 0; x < width; x++) {
      const fx = Math.max(0, (x + .5) * w / width - .5)
      const a = Math.floor(fx), b = Math.min(w - 1, a + 1), dx = fx % 1
      const top = field[row + a] * (1 - dx) + field[row + b] * dx
      const bottom = field[next + a] * (1 - dx) + field[next + b] * dx
      if (top * (1 - dy) + bottom * dy > .56) result[y * width + x] = 1
    }
  }
  return result
}

// Estimate typical illumination from the upper midtones of the original
// selection. Keep this stable as brush strokes move pixels between walls.
export function referenceLight(source, mask) {
  const hist = new Uint32Array(256)
  let count = 0
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    hist[Math.round(luma(source.data, i * 4))]++
    count++
  }
  if (!count) return 180
  let target = count * .65
  for (let i = 0; i < 256; i++) {
    target -= hist[i]
    if (target <= 0) return Math.max(45, Math.min(242, i))
  }
  return 180
}

// Protect light areas enclosed by dark picture frames. Work only inside the
// original model prediction. This pass can remove paint but cannot add any.
export function protectFrames(source, mask) {
  const {data, width, height} = source
  const limit = referenceLight(source,mask) * .5
  const visited = new Uint8Array(mask.length)
  const queue = new Int32Array(mask.length)
  for (let i = 0; i < mask.length; i++) visited[i] = luma(data,i*4) < limit ? 1 : 0
  for (let start = 0; start < mask.length; start++) {
    if (visited[start] || !mask[start]) continue
    let left = width, right = 0, top = height, bottom = 0
    let length = 1
    queue[0] = start
    visited[start] = 1
    for (let pos = 0; pos < length; pos++) {
      const index = queue[pos]
      const x = index % width, y = Math.floor(index / width)
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
      if (x > 0 && !visited[index-1]) { visited[index-1]=1; queue[length++]=index-1 }
      if (x+1 < width && !visited[index+1]) { visited[index+1]=1; queue[length++]=index+1 }
      if (y > 0 && !visited[index-width]) { visited[index-width]=1; queue[length++]=index-width }
      if (y+1 < height && !visited[index+width]) { visited[index+width]=1; queue[length++]=index+width }
    }
    const w = right-left+1, h = bottom-top+1
    if (left < 2 || top < 2 || right >= width-2 || bottom >= height-2 ||
        Math.min(w,h) < 12 || w*h > .2 * mask.length || length < .64 * w*h) continue
    for (let row = top-2; row <= bottom+2; row++) mask.fill(0,row*width+left-2,row*width+right+3)
  }
  return mask
}

export function paintRoom(source, { mask, shades }, light, output) {
  const { data, width } = source
  const ramp = shades.map(({ hex }) => {
    const { r, g, b } = hexToRgb(hex)
    const table = new Uint8ClampedArray(256 * 3)
    for (let level = 0; level < 256; level++) {
      // Multiply in shadow, roll towards white in highlights. Retain fine
      // luminance variation even for very bright or very dark paint.
      const shade = Math.min(1, level / light)
      const shine = Math.max(0, level - light) / Math.max(65, 255 - light)
      for (const [c, value] of [r,g,b].entries()) {
        table[level * 3 + c] = value * shade + (255 - value) * shine
      }
    }
    return table
  })
  output.set(data)
  for (let i = 0; i < mask.length; i++) {
    const wall = mask[i]
    if (!wall) continue
    const j = 4 * i, k = 3 * Math.round(luma(data, j))
    const table = ramp[wall - 1]
    const edge = mask[i - 1] !== wall || mask[i + 1] !== wall || mask[i - width] !== wall || mask[i + width] !== wall
    const opacity = edge ? .57 : .91
    for (let c = 0; c < 3; c++) {
      output[j + c] = data[j + c] + (table[k + c] - data[j + c]) * opacity
    }
  }
  return output
}

// Each pixel belongs to exactly one wall. Zero always restores the source.
export function brush(mask, width, from, to, radius, wall) {
  const height = mask.length / width
  const dx = to.x - from.x, dy = to.y - from.y
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(1, radius / 3)))
  for (let s = 0; s <= steps; s++) {
    const x = from.x + dx * s / steps, y = from.y + dy * s / steps
    for (let j = Math.max(0, Math.ceil(y - radius)); j <= Math.min(height - 1, y + radius); j++) {
      const half = Math.sqrt(Math.max(0, radius ** 2 - (y - j) ** 2))
      mask.fill(wall, j * width + Math.max(0, Math.ceil(x - half)), j * width + Math.min(width, Math.floor(x + half) + 1))
    }
  }
}

export function outline(mask, width, points, wall) {
  const next = mask.slice()
  for (let y = 0; y < mask.length / width; y++) {
    const cuts = []
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length]
      if ((a.y > y) === (b.y > y)) continue
      cuts.push(Math.ceil(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)))
    }
    cuts.sort((a,b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) next.fill(wall, y * width + cuts[i], y * width + cuts[i + 1])
  }
  return next
}

export function editHistory(history, action) {
  const { past, current, future } = history
  if (action === 'undo') return past.length ? { past: past.slice(0,-1), current: past.at(-1), future: [current, ...future] } : history
  if (action === 'redo') return future.length ? { past: [...past,current], current: future[0], future: future.slice(1) } : history
  return { past: [...past.slice(-13), current], current: action, future: [] }
}

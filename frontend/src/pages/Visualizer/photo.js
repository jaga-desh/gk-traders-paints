const maxBytes = 8 * 1024 * 1024
const invalid = () => new Error('Choose a valid JPEG, PNG or WebP photo up to 8 MB.')

// Read dimensions before decoding, including progressive JPEG and lossless WebP.
export function photoSize(bytes, mime) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const tag = (i, n = 4) => String.fromCharCode(...bytes.subarray(i, i + n))
  if (bytes.length < 30 || bytes.length > maxBytes) throw invalid()
  if (mime === 'image/png' && v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && tag(12) === 'IHDR') {
    return [v.getUint32(16), v.getUint32(20)]
  }
  if (mime === 'image/webp' && tag(0) === 'RIFF' && tag(8) === 'WEBP') {
    if (tag(12) === 'VP8X' && !(bytes[20] & 2)) {
      const u24 = i => v.getUint16(i, true) + bytes[i + 2] * 65536
      return [1 + u24(24), 1 + u24(27)]
    }
    if (tag(12) === 'VP8L' && bytes[20] === 47) {
      const size = v.getUint32(21, true)
      return [1 + (size & 16383), 1 + ((size >>> 14) & 16383)]
    }
    if (tag(12) === 'VP8 ' && tag(23, 3) === '\x9d\x01\x2a') return [v.getUint16(26, true) & 16383, v.getUint16(28, true) & 16383]
  }
  if (mime === 'image/jpeg' && v.getUint16(0) === 0xffd8) {
    for (let i = 2; i + 8 < bytes.length && bytes[i] === 255;) {
      if (bytes[i + 1] === 255) { i++; continue }
      const length = v.getUint16(i + 2)
      if (length < 2 || i + length + 2 > bytes.length) break
      if ([192, 193, 194].includes(bytes[i + 1])) return [v.getUint16(i + 7), v.getUint16(i + 5)]
      i += length + 2
    }
  }
  throw invalid()
}

function validateDimensions(width, height) {
  if (Math.min(width, height) < 64 || width * height > 40000000 || Math.max(width, height) > 12000 || Math.max(width,height) / Math.min(width,height) > 5) {
    throw new Error('Choose a room photo of at least 64 × 64 pixels, up to 40 MP, without an extreme crop.')
  }
}

export async function decodeRoom(file) {
  if (!file?.size || file.size > maxBytes) throw invalid()
  validateDimensions(...photoSize(new Uint8Array(await file.arrayBuffer()), file.type))
  const bitmap = await createImageBitmap(file).catch(() => { throw invalid() })
  try {
    validateDimensions(bitmap.width, bitmap.height)
    const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return { canvas, source: ctx.getImageData(0, 0, canvas.width, canvas.height) }
  } finally { bitmap.close() }
}

export async function readSample(name, signal) {
  const path = '/images/visualizer/' + name
  const photo = await fetch(path + '.jpg', { signal })
  if (!photo.ok) throw new Error('Sample photo unavailable. Try another room.')
  return decodeRoom(await photo.blob())
}

// DeepLab generated the three bundled maps. The reading nook also has manual
// corrections. Only sample IDs use these. User images always run inference.
export async function sampleMask(name, signal) {
  const response = await fetch('/images/visualizer/' + name + '.mask', { signal })
  const mask = new Uint8Array(await response.arrayBuffer())
  if (!response.ok || mask.length !== 513 * 337 || mask.some(value => value > 1)) throw new Error('Sample mask unavailable. Retry wall detection.')
  return { mask, width: 513, height: 337 }
}

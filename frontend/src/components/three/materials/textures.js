import { useEffect, useMemo } from 'react'
import { CanvasTexture, EquirectangularReflectionMapping, RepeatWrapping, SRGBColorSpace } from 'three'

export function canvasMap(width, height, draw, colour = true) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const texture = new CanvasTexture(canvas)
  if (colour) texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Textures are scoped to the mounted owner. R3F releases the declarative geometries and materials.
export function useMap(factory, value) {
  const map = useMemo(() => factory(value), [factory, value])
  useEffect(() => () => map.dispose(), [map])
  return map
}

export function studioMap() {
  const map = canvasMap(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    for (const [t, colour] of [[0,'#eef1f6'],[.25,'#999da3'],[.46,'#35353d'],[.54,'#14151a'],
      [.58,'#797774'],[.72,'#cac8c4'],[1,'#a09d9a']]) g.addColorStop(t,colour)
    ctx.fillStyle = g
    ctx.fillRect(0,0,w,h)
    for (const [x,y,a,b] of [[8,42,70,87],[117,65,13,101],[175,35,47,89],[270,70,64,49],
      [346,41,11,94],[407,60,50,80],[473,25,11,125]]) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x,y,a,b)
    }
  })
  map.mapping = EquirectangularReflectionMapping
  return map
}

export function randomSequence(seed) {
  let x = seed
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    return x / 4294967296
  }
}

export function grainMap(kind) {
  const rng = randomSequence(57)
  const wood = kind === 'wood'
  const map = canvasMap(256,256,(ctx,w,h) => {
    const data = ctx.createImageData(w,h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y*w+x)*4
      const v = wood ? 206 + 14 * Math.sin(x * .42 + 2 * Math.sin(y*.03)) +
        12 * Math.sin(.09*x + y*.01) + rng()*20 : rng()*255
      data.data.set(wood ? [v, v*.72, v*.43, 255] : [v,v,v,255], i)
    }
    ctx.putImageData(data,0,0)
  }, wood)
  map.wrapS = map.wrapT = RepeatWrapping
  if (!wood) map.repeat.set(kind === 'nap' ? .72 : 3,kind === 'nap' ? .67 : 2)
  return map
}

export function labelMap(colour) {
  return canvasMap(1536, 512, (ctx,w,h) => {
    ctx.fillStyle = '#fffaf0'
    ctx.fillRect(0,0,w,h)
    for (const [layer, ink] of ['#ffb814','#ef4379','#8751d4','#00bba4',colour].entries()) {
      ctx.fillStyle = ink
      ctx.beginPath()
      for (let x=0; x<=w; x+=2) {
        const a = 2*Math.PI*x/w
        ctx.lineTo(x,391 + layer*25 + Math.sin(4*a+layer*.72)*36 + Math.cos(2*a+layer)*14)
      }
      ctx.lineTo(w,h)
      ctx.lineTo(0,h)
      ctx.fill()
    }
    ctx.textAlign = 'center'
    for (const x of [w*.5, 0, w]) {
      ctx.fillStyle = '#201f20'
      ctx.font = '900 139px "Sora Variable", Arial, sans-serif'
      ctx.fillText('G.K', x, 180)
      ctx.font = '900 85px "Sora Variable", Arial, sans-serif'
      ctx.fillText('TRADERS', x, 262, 403)
      ctx.font = '800 44px "Sora Variable", Arial, sans-serif'
      ctx.fillText('P A I N T S', x, 321)
    }
  })
}

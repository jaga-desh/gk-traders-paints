import { BufferGeometry, Float32BufferAttribute, Vector3, CatmullRomCurve3 } from 'three'

// Parametric surfaces share the seam vertices so reflected strips stay continuous.
export function surface(rows, sides, point, closed = true) {
  const vertices = [], faces = [], uv = []
  const stride = closed ? sides : sides + 1
  for (let j=0;j<=rows;j++) for (let i=0;i<stride;i++) {
    const u = i/sides, v = j/rows
    vertices.push(...point(u,v))
    uv.push(u,v)
    if (j === rows || i === sides) continue
    const a = j*stride + i, b = j*stride + (i+1)%stride
    faces.push(a,b,b+stride,a,b+stride,a+stride)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv,2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

export function curve(points) {
  return new CatmullRomCurve3(points.map(p => new Vector3(...p)))
}

export const tau = Math.PI*2
export const bell = (x, center, width) => Math.exp(-(((x-center) / width) ** 2))
export const polar = (a, r, y) => [r*Math.sin(a), y, r*Math.cos(a)]

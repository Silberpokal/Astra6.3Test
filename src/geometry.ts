import * as T from 'three/webgpu'

export type Point = [number, number, number]
export type Tint = number | T.Color
export const tau = Math.PI * 2
export const clamp = T.MathUtils.clamp
export const smooth = T.MathUtils.smoothstep
export const mix = T.MathUtils.lerp
export const paint = (a: Tint, b: Tint, t: number) => new T.Color(a).lerp(new T.Color(b), clamp(t, 0, 1))

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function hash(x: number, y: number) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y)
  const u = smooth(x - i, 0, 1), v = smooth(y - j, 0, 1)
  return mix(mix(hash(i,j), hash(i+1,j), u), mix(hash(i,j+1), hash(i+1,j+1), u), v)
}

const rgb = new T.Color()
const facets = new T.IcosahedronGeometry(1).getAttribute('position')

// Die statischen Formen eines Abschnitts teilen sich einen Zeichenvorgang.
export class Shapes {
  vertices: number[] = []
  colors: number[] = []
  indices: number[] = []

  point(p: Point, c: Tint) {
    this.vertices.push(...p)
    rgb.set(c)
    this.colors.push(rgb.r, rgb.g, rgb.b)
    return this.vertices.length / 3 - 1
  }

  tri(a: Point, b: Point, c: Point, color: Tint) {
    this.indices.push(this.point(a,color), this.point(b,color), this.point(c,color))
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: Tint) {
    const i = this.point(a,color)
    this.point(b,color); this.point(c,color); this.point(d,color)
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }

  box(x:number,y:number,z:number,w:number,h:number,d:number,color:Tint, top = 1) {
    const corners = (a:number,s:number): Point[] => [[x-w*s/2,a,z-d*s/2],[x+w*s/2,a,z-d*s/2],[x+w*s/2,a,z+d*s/2],[x-w*s/2,a,z+d*s/2]]
    const a = corners(y-h/2,1), b = corners(y+h/2,top)
    for (let i=0;i<4;i++) {
      const j = (i+1)%4
      this.quad(a[i],b[i],b[j],a[j],color)
    }
    this.quad(b[3],b[2],b[1],b[0],color)
    this.quad(a[0],a[1],a[2],a[3],color)
  }

  rod(a:Point,b:Point,r:number,s:number,color:Tint,n=8) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b)
    const axis = end.clone().sub(start).normalize()
    const dir = new T.Vector3(1,0,0)
    if (Math.abs(axis.x) > .95) dir.set(0,0,1)
    dir.cross(axis).normalize()
    const ring = (p:T.Vector3, w:number) => Array.from({length:n},(_,i) =>
      dir.clone().applyAxisAngle(axis, i*tau/n).multiplyScalar(w).add(p).toArray())
    const l = ring(start,r), h = ring(end,s)
    for (let i=0;i<n;i++) {
      const j = (i+1)%n
      this.quad(l[i],l[j],h[j],h[i],color)
      if (s) this.tri(b,h[i],h[j],color)
    }
  }

  lump(x:number,y:number,z:number,w:number,h:number,d:number,c:Tint, twist=0) {
    const cs = Math.cos(twist), sn = Math.sin(twist)
    for (let i=0;i<facets.count;i++) {
      const a = facets.getX(i), b = facets.getY(i), f = facets.getZ(i)
      this.indices.push(this.point([x + w*(a*cs-f*sn+.13*b),y+h*b,z+d*(f*cs+a*sn)],c))
    }
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }

  mesh(scene:T.Scene, material:T.Material, shadows=true) {
    const mesh = new T.Mesh(this.geometry(), material)
    mesh.castShadow = mesh.receiveShadow = shadows
    scene.add(mesh)
    return mesh
  }
}

export const matte = new T.MeshLambertNodeMaterial({vertexColors:true, side:T.DoubleSide})
export const pigment = new T.MeshBasicNodeMaterial({vertexColors:true, side:T.DoubleSide})

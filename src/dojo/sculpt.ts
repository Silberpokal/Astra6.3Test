import * as T from 'three/webgpu'
import { noise, Shapes, tau, type Point, type Tint } from '../geometry'

type Ring=[y:number,w:number,d?:number,x?:number,z?:number]

/** Ergänzt Shapes um weich schattierte Körper: gedrechselte Formen, Ovale, Röhren, Felsen. */
export class Sculpt extends Shapes {
  grid(u:number,v:number,color:(a:number,b:number)=>Tint,at:(a:number,b:number)=>Point) {
    const start=this.vertices.length/3
    for(let j=0;j<=v;j++) for(let i=0;i<=u;i++) {
      this.point(at(i/u,j/v),color(i/u,j/v))
      const k=start+j*(u+1)+i
      if(i<u && j<v) this.indices.push(k,k+u+1,k+1,k+1,k+u+1,k+u+2)
    }
    return this
  }
  oval(x:number,y:number,z:number,w:number,h:number,d:number,color:Tint,tilt=0,n=14) {
    const c=Math.cos(tilt),s=Math.sin(tilt)
    return this.grid(n,Math.max(5,Math.floor(n*.66)),()=>color,(u,v)=>{
      const r=Math.sin(v*Math.PI),a=w*r*Math.cos(u*tau),b=-h*Math.cos(v*Math.PI)
      return [x+a*c-b*s,y+b*c+a*s,z-d*r*Math.sin(u*tau)]
    })
  }
  /** Drehkörper um die Hochachse bei (x,z); flache Kanten durch doppelte Ringe. */
  lathe(x:number,z:number,color:Tint,rings:Ring[],n=20) {
    return this.grid(n,rings.length-1,()=>color,(u,v)=>{
      const [y,w,d=w,a=0,b=0]=rings[Math.round(v*(rings.length-1))]
      return [x+a+w*Math.cos(u*tau),y,z+b-d*Math.sin(u*tau)]
    })
  }
  /** Röhre entlang einer Punktfolge [x,y,z,radius]. */
  tube(color:Tint,points:[number,number,number,number][],n=8) {
    const line=points.map(([x,y,z])=>new T.Vector3(x,y,z)),dir=new T.Vector3(),axis=new T.Vector3()
    return this.grid(n,points.length-1,()=>color,(u,v)=>{
      const j=Math.round(v*(points.length-1))
      dir.subVectors(line[Math.min(line.length-1,j+1)],line[Math.max(0,j-1)]).normalize()
      axis.set(Math.abs(dir.x)>.9?0:1,Math.abs(dir.x)>.9?1:0,0).cross(dir).normalize()
      return axis.applyAxisAngle(dir,-u*tau).multiplyScalar(points[j][3]).add(line[j]).toArray()
    })
  }
  /** Seilwicklung um einen Pfosten: ein echtes gewundenes Seil statt einer Textur. */
  rope(x:number,z:number,y0:number,y1:number,radius:number,r:number,color:Tint,turns:number) {
    const points:[number,number,number,number][]=[]
    const n=Math.ceil(turns*12)
    for(let i=0;i<=n;i++) {
      const a=i/n*turns*tau
      points.push([x+radius*Math.cos(a),y0+(y1-y0)*i/n,z+radius*Math.sin(a),r])
    }
    return this.tube(color,points,5)
  }
  /** Verwitterter Felsblock. Moos liegt oben, weil die Farbe der Neigung folgt. */
  boulder(x:number,y:number,z:number,w:number,h:number,d:number,seed:number,stone:Tint,moss:Tint,detail=3) {
    const ball=new T.IcosahedronGeometry(1,detail),p=ball.getAttribute('position')
    const c=new T.Color(),a=new T.Color(stone),b=new T.Color(moss),found=new Map<string,number>()
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i),v=p.getY(i),t=p.getZ(i)
      const key=`${Math.round(u*900)},${Math.round(v*900)},${Math.round(t*900)}`
      let k=found.get(key)
      if(k===undefined) {
        const n=noise(u*2.1+seed,v*2.1+t*1.7+seed*.37),m=noise(u*5.3-seed,t*5.1+v*4.7)
        // Kanten brechen: Flächen auf wenige Richtungen ziehen, dann Rauschen darüberlegen.
        const flat=Math.max(Math.abs(u),Math.abs(v)*1.04,Math.abs(t))
        const r=(.62+.38/Math.max(.62,flat))*(.8+n*.3+m*.1)
        c.copy(a).multiplyScalar(.74+n*.34+m*.2).lerp(b,T.MathUtils.smoothstep(v+m*.5-.25,.22,.6))
        k=this.point([x+u*w*r,y+v*h*r,z+t*d*r],c)
        found.set(key,k)
      }
      this.indices.push(k)
    }
    return this
  }
  /** Teil als eigenes Netz mit Schatten in eine Gruppe hängen. */
  into(parent:T.Object3D,material:T.Material,shadows=true) {
    const mesh=new T.Mesh(this.geometry(),material)
    mesh.castShadow=mesh.receiveShadow=shadows
    parent.add(mesh)
    return mesh
  }
}

/** Vier weiße Punkte je Fläche mit UV, für Vorhänge und Wasser. */
export function sheet(u:number,v:number,at:(a:number,b:number)=>Point) {
  const g=new T.BufferGeometry(),pos:number[]=[],uv:number[]=[],index:number[]=[]
  for(let j=0;j<=v;j++) for(let i=0;i<=u;i++) {
    pos.push(...at(i/u,j/v));uv.push(i/u,j/v)
    const k=j*(u+1)+i
    if(i<u && j<v) index.push(k,k+1,k+u+1,k+1,k+u+2,k+u+1)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

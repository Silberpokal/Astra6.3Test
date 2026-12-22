import * as T from 'three/webgpu'
import { clamp, mix, noise, random, tau, type Point, type Tint } from '../geometry'

/** Farbe fest oder aus Lage auf der Form: u rundum, v entlang, p im Modellraum. */
export type Shade=Tint|((u:number,v:number,p:T.Vector3)=>Tint)
type Heat=number|((u:number,v:number)=>number)
/** Knochen fest oder als [a, b, Anteil b]. */
export type Skin=number|((u:number,v:number)=>readonly [number,number,number])
export type Form={
  /** Eigenleuchten 0..n, siehe arena-skin.ts. */
  heat?:Heat
  bone?:Skin
  /** Kanten statt weicher Übergänge. */
  flat?:boolean
  /** Unrunde Oberfläche: Anteil am Radius. */
  rough?:number
}
export type Tube=Form&{
  n?:number
  /** Zwischenschritte je Abschnitt (Catmull-Rom). */
  steps?:number
  /** Feste Oben-Richtung für spiegelbildliche Körper. */
  up?:Point
  /** Radius-Faktor aus Winkel (0 = Seite, π/2 = oben) und Länge. */
  profile?:(a:number,v:number)=>number
  open?:boolean
}

const rgb=new T.Color(),q=new T.Vector3(),tangent=new T.Vector3(),side=new T.Vector3(),top=new T.Vector3(),axis=new T.Vector3()
const vec=(p:Point)=>new T.Vector3(p[0],p[1],p[2])
const bend=(a:number,b:number,c:number,d:number,t:number)=>
  .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)

/** Weiche Kurve durch alle Punkte, jeder Eintrag darf beliebig viele Zahlen tragen. */
export function curve<N extends number[]>(points:N[],steps:number):N[] {
  const out:N[]=[],n=points.length
  for(let i=0;i<n-1;i++) for(let j=0;j<steps;j++) {
    const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(n-1,i+2)]
    out.push(b.map((_,k)=>bend(a[k],b[k],c[k],d[k],j/steps)) as N)
  }
  out.push([...points[n-1]] as N)
  return out
}

/** Formen aus Flächen, Röhren und Klingen in einem einzigen Zeichenvorgang. */
/** Lage für `place`. Gilt für alle Formen zugleich: Zierrat in einem festen Aufbau steht so am selben Ort wie dieser. */
const shared={frame:new T.Matrix4(),mirrored:false}
export class Mold {
  readonly pos:number[]=[]
  readonly col:number[]=[]
  readonly heat:number[]=[]
  readonly index:number[]=[]
  readonly bones:number[]=[]
  readonly weights:number[]=[]
  private rng:()=>number
  constructor(readonly skinned=false,seed=7) {this.rng=random(seed)}

  /** Alles in `draw` relativ zu Lage, Drehung und Größe. */
  place(at:Point,turn:Point,size:number|Point,draw:()=>void) {
    const old=shared.frame,was=shared.mirrored
    const s=typeof size==='number'?[size,size,size]:size
    shared.frame=old.clone().multiply(new T.Matrix4().compose(vec(at),
      new T.Quaternion().setFromEuler(new T.Euler(turn[0],turn[1],turn[2],'YXZ')),new T.Vector3(s[0],s[1],s[2])))
    shared.mirrored=shared.frame.determinant()<0
    draw()
    shared.frame=old
    shared.mirrored=was
  }
  /** Dieselbe Form links und rechts; s = -1 oder 1 steht für die Seite. */
  both(draw:(s:number)=>void) {for(const s of [-1,1]) this.place([0,0,0],[0,0,0],[s,1,1],()=>draw(s))}

  private vertex(p:T.Vector3,u:number,v:number,shade:Shade,form:Form) {
    rgb.set(typeof shade==='function'?shade(u,v,p):shade)
    p.applyMatrix4(shared.frame)
    this.pos.push(p.x,p.y,p.z)
    this.col.push(rgb.r,rgb.g,rgb.b)
    const h=form.heat??0
    this.heat.push(typeof h==='function'?h(u,v):h)
    if(this.skinned) {
      const b=form.bone??0
      if(typeof b==='number') {this.bones.push(b,0,0,0);this.weights.push(1,0,0,0)}
      else {
        const [i,j,w]=b(u,v)
        this.bones.push(i,j,0,0)
        this.weights.push(1-clamp(w,0,1),clamp(w,0,1),0,0)
      }
    }
    return this.pos.length/3-1
  }
  private face(a:number,b:number,c:number) {
    if(shared.mirrored) this.index.push(a,c,b)
    else this.index.push(a,b,c)
  }

  /** Fläche aus einer Funktion; `loop` schließt sie rundum ohne Naht. */
  grid(nu:number,nv:number,f:(u:number,v:number,out:T.Vector3)=>void,shade:Shade,form:Form={},loop=false) {
    if(form.flat) {
      const at=(i:number,j:number)=>this.point(f,i/nu,j/nv,shade,form)
      for(let j=0;j<nv;j++) for(let i=0;i<nu;i++) {
        this.face(at(i,j),at(i+1,j),at(i+1,j+1))
        this.face(at(i,j),at(i+1,j+1),at(i,j+1))
      }
      return
    }
    const start=this.pos.length/3,row=loop?nu:nu+1
    for(let j=0;j<=nv;j++) for(let i=0;i<row;i++) this.point(f,i/nu,j/nv,shade,form)
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++) {
      const k=loop?(i+1)%nu:i+1,a=start+j*row,b=a+row
      this.face(a+i,a+k,b+k)
      this.face(a+i,b+k,b+i)
    }
  }
  private point(f:(u:number,v:number,out:T.Vector3)=>void,u:number,v:number,shade:Shade,form:Form) {
    f(u,v,q)
    return this.vertex(q,u,v,shade,form)
  }

  /** Röhre entlang einer Linie; `size` ist Radius oder [Breite, Höhe] je Punkt. */
  tube(path:Point[],size:(number|[number,number])[],shade:Shade,o:Tube={}) {
    const {n=9,steps=1,rough=0,profile}=o
    const raw=path.map((p,i)=>{const s=size[Math.min(i,size.length-1)];return [...p,...(typeof s==='number'?[s,s]:s)]})
    const line=steps>1?curve(raw,steps):raw
    const m=line.length-1,frames:number[][]=[]
    for(let i=0;i<=m;i++) {
      const a=line[Math.max(0,i-1)],b=line[Math.min(m,i+1)]
      tangent.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      if(o.up) side.set(o.up[0],o.up[1],o.up[2]).cross(tangent)
      else if(i) side.set(frames[i-1][0],frames[i-1][1],frames[i-1][2]).addScaledVector(tangent,-tangent.dot(side))
      else side.set(Math.abs(tangent.y)>.92?1:0,Math.abs(tangent.y)>.92?0:1,0).cross(tangent)
      if(side.lengthSq()<1e-5) side.set(1,0,0)
      side.normalize()
      top.copy(tangent).cross(side)
      frames.push([side.x,side.y,side.z,top.x,top.y,top.z])
    }
    const seed=rough?this.rng()*99:0
    const ring=(a:number,i:number,v:number,out:T.Vector3)=>{
      const [x,y,z,w,h]=line[i],f=frames[i]
      let r=profile?profile(a,v):1
      if(rough) r*=1+rough*(noise(Math.cos(a)*1.7+seed,Math.sin(a)*1.7+i*.71)*2-1)
      const c=Math.cos(a)*Math.max(0,w)*r,s=Math.sin(a)*Math.max(0,h)*r
      out.set(x+f[0]*c+f[3]*s,y+f[1]*c+f[4]*s,z+f[2]*c+f[5]*s)
    }
    const start=this.pos.length/3
    this.grid(n,m,(u,v,out)=>ring(u*tau,Math.round(v*m),v,out),shade,o,true)
    if(o.open) return
    for(const [i,v] of [[0,0],[m,1]]) {
      const [x,y,z,w]=line[i]
      if(w<.004) continue
      if(o.flat) {
        for(let j=0;j<n;j++) {
          const c=this.vertex(q.set(x,y,z),0,v,shade,o)
          ring(j*tau/n,i,v,q);const a=this.vertex(q,j/n,v,shade,o)
          ring((j+1)*tau/n,i,v,q);const b=this.vertex(q,(j+1)/n,v,shade,o)
          if(i) this.face(c,a,b);else this.face(c,b,a)
        }
      } else {
        const c=this.vertex(q.set(x,y,z),0,v,shade,o),k=start+i*n
        for(let j=0;j<n;j++) if(i) this.face(c,k+j,k+(j+1)%n);else this.face(c,k+(j+1)%n,k+j)
      }
    }
  }
  /** Geschlossener Reif in der Ebene mit der Normalen `up`. */
  ring(center:Point,up:Point,radius:number,width:number|[number,number],shade:Shade,o:Tube&{seg?:number,from?:number,to?:number}={}) {
    const {seg=48,from=0,to=tau}=o
    axis.set(...up).normalize()
    const a=new T.Vector3(Math.abs(axis.x)>.9?0:1,Math.abs(axis.x)>.9?1:0,0).cross(axis).normalize()
    const b=axis.clone().cross(a),path:Point[]=[]
    for(let i=0;i<=seg;i++) {
      const t=from+(to-from)*i/seg,c=Math.cos(t)*radius,s=Math.sin(t)*radius
      path.push([center[0]+a.x*c+b.x*s,center[1]+a.y*c+b.y*s,center[2]+a.z*c+b.z*s])
    }
    this.tube(path,[width],shade,{n:6,up,open:to-from>tau-.01,...o})
  }
  ball(c:Point,r:number|Point,shade:Shade,o:Form&{n?:number}={}) {
    const [a,b,d]=typeof r==='number'?[r,r,r]:r,{n=12,rough=0}=o,seed=rough?this.rng()*99:0
    this.grid(n,Math.max(4,Math.round(n*.62)),(u,v,out)=>{
      const s=Math.sin(v*Math.PI),x=s*Math.cos(u*tau),y=-Math.cos(v*Math.PI),z=s*Math.sin(u*tau)
      const f=rough?1+rough*(noise(x*1.8+seed+y,z*1.8+seed-y*1.3)*2-1):1
      out.set(c[0]+a*x*f,c[1]+b*y*f,c[2]+d*z*f)
    },shade,o,true)
  }
  /** Drehkörper aus [Radius, Höhe]. */
  lathe(c:Point,profile:[number,number][],shade:Shade,o:Form&{n?:number}={}) {
    const m=profile.length-1
    this.grid(o.n??16,m,(u,v,out)=>{
      const [r,y]=profile[Math.round(v*m)]
      out.set(c[0]+r*Math.cos(u*tau),c[1]+y,c[2]-r*Math.sin(u*tau))
    },shade,o,true)
  }
  /** Säule mit n Kanten und schräger Kappe. */
  prism(c:Point,r:number,h:number,n:number,shade:Shade,o:Form&{tilt?:number,twist?:number,taper?:number}={}) {
    const {tilt=0,twist=0,taper=1}=o
    const at=(a:number,lift:number,w:number,out:T.Vector3)=>{
      const x=r*w*Math.cos(a+twist),z=r*w*Math.sin(a+twist)
      out.set(c[0]+x,c[1]+lift*h+lift*tilt*x,c[2]+z)
    }
    this.grid(n,1,(u,v,out)=>at(-u*tau,v,mix(1,taper,v),out),shade,{...o,flat:true})
    this.grid(n,1,(u,v,out)=>at(-u*tau,1,taper*(1-v),out),shade,{...o,flat:true})
  }
  /** Gebogene, zugespitzte Klinge mit Grat: für Federn, Dornen, Schuppen und Schwerter. */
  blade(path:Point[],width:number[],thick:number,face:Point,shade:Shade,o:Tube={}) {
    this.tube(path,width.map(w=>[w,Math.min(thick,w*.8)] as [number,number]),shade,{
      n:4,steps:3,up:face,profile:a=>Math.abs(Math.cos(2*a))>.5?1:.75,...o})
  }
  /** Kantiger Fels; `seed` macht jeden anders. */
  rock(c:Point,r:Point,shade:Shade,o:Form={}) {
    const g=facets,seed=this.rng()*200,turn=this.rng()*tau,cs=Math.cos(turn),sn=Math.sin(turn)
    for(let i=0;i<g.count;i+=3) {
      const ids:number[]=[]
      for(let j=0;j<3;j++) {
        const x=g.getX(i+j),y=g.getY(i+j),z=g.getZ(i+j)
        const f=.72+.56*noise(x*1.6+seed+y*.9,z*1.6-y*1.1+seed)
        ids.push(this.vertex(q.set(c[0]+r[0]*f*(x*cs-z*sn),c[1]+r[1]*f*y,c[2]+r[2]*f*(z*cs+x*sn)),turn/tau,(y+1)/2,shade,o))
      }
      this.face(ids[0],ids[1],ids[2])
    }
  }
  box(c:Point,size:Point,shade:Shade,o:Form&{taper?:number}={}) {
    const [w,h,d]=size,k=o.taper??1
    const at=(x:number,y:number,z:number):Point=>{const s=y>0?k:1;return [c[0]+x*w*s/2,c[1]+y*h/2,c[2]+z*d*s/2]}
    const quad=(p:Point[])=>{
      const i=p.map(([x,y,z],j)=>this.vertex(q.set(x,y,z),j%2,(y-c[1])/h+.5,shade,o))
      this.face(i[0],i[1],i[2]);this.face(i[0],i[2],i[3])
    }
    quad([at(-1,-1,1),at(1,-1,1),at(1,1,1),at(-1,1,1)])
    quad([at(1,-1,-1),at(-1,-1,-1),at(-1,1,-1),at(1,1,-1)])
    quad([at(1,-1,1),at(1,-1,-1),at(1,1,-1),at(1,1,1)])
    quad([at(-1,-1,-1),at(-1,-1,1),at(-1,1,1),at(-1,1,-1)])
    quad([at(-1,1,1),at(1,1,1),at(1,1,-1),at(-1,1,-1)])
    quad([at(-1,-1,-1),at(1,-1,-1),at(1,-1,1),at(-1,-1,1)])
  }
  quad(a:Point,b:Point,c:Point,d:Point,shade:Shade,o:Form={}) {
    const i=[a,b,c,d].map((p,j)=>this.vertex(q.set(p[0],p[1],p[2]),j===1||j===2?1:0,j>1?1:0,shade,o))
    this.face(i[0],i[1],i[2]);this.face(i[0],i[2],i[3])
  }
  tri3(a:Point,b:Point,c:Point,shade:Shade,heat=0) {
    const i=[a,b,c].map(p=>this.vertex(q.set(p[0],p[1],p[2]),0,0,shade,{heat}))
    this.face(i[0],i[1],i[2])
  }
  /** Kette aus verschränkten Gliedern. */
  chain(a:Point,b:Point,sag:number,link:number,shade:Shade,o:Form={}) {
    const length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),m=Math.max(2,Math.round(length/(link*1.35)))
    const at=(t:number):Point=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-sag*4*t*(1-t),mix(a[2],b[2],t)]
    for(let i=0;i<m;i++) {
      const p=vec(at(i/m)),e=vec(at((i+1)/m)),d=e.clone().sub(p).normalize()
      const s=new T.Vector3(0,1,0).cross(d).normalize()
      if(i%2) s.cross(d)
      const c=p.add(e).multiplyScalar(.5),path:Point[]=[]
      for(let j=0;j<=10;j++) {
        const t=j*tau/10,x=Math.cos(t)*link*.95,y=Math.sin(t)*link*.5
        path.push([c.x+d.x*x+s.x*y,c.y+d.y*x+s.y*y,c.z+d.z*x+s.z*y])
      }
      this.tube(path,[link*.17],shade,{n:5,open:true,...o})
    }
  }

  get count() {return this.pos.length/3}
  geometry() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    g.setAttribute('heat',new T.Float32BufferAttribute(this.heat,1))
    if(this.skinned) {
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.bones,4))
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4))
    }
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
  mesh(parent:T.Object3D,material:T.Material,shadows=true) {
    const mesh=new T.Mesh(this.geometry(),material)
    mesh.castShadow=mesh.receiveShadow=shadows
    parent.add(mesh)
    return mesh
  }
}
const facets=new T.IcosahedronGeometry(1,1).getAttribute('position')

/** Knochen in Modellkoordinaten anlegen. In Ruhe ist jede Drehung null: Achsen bleiben Modellachsen. */
export class Rig {
  readonly root=new T.Group()
  readonly bones:T.Bone[]=[]
  readonly rest:T.Vector3[]=[]
  private names=new Map<string,number>()
  add(name:string,parent:string|null,p:Point) {
    const bone=new T.Bone(),up=parent===null?-1:this.id(parent)
    bone.position.set(...p)
    if(up>=0) {bone.position.sub(this.rest[up]);this.bones[up].add(bone)}
    else this.root.add(bone)
    this.names.set(name,this.bones.length)
    this.bones.push(bone)
    this.rest.push(vec(p))
    return this.bones.length-1
  }
  /** Knochenkette; liefert die Nummern. */
  chain(name:string,parent:string|null,points:Point[]) {
    return points.map((p,i)=>this.add(`${name}${i}`,i?`${name}${i-1}`:parent,p))
  }
  id(name:string) {
    const i=this.names.get(name)
    if(i===undefined) throw new Error(`Knochen fehlt: ${name}`)
    return i
  }
  get(name:string) {return this.bones[this.id(name)]}
  /** Gewicht entlang einer Kette: v läuft von 0 am ersten bis 1 hinter dem letzten Knochen. */
  along(ids:number[],from=0,to=1) {
    const n=ids.length
    return (_:number,v:number):readonly [number,number,number]=>{
      const t=clamp((v-from)/(to-from),0,.9999)*n-.5,i=Math.floor(t)
      return [ids[clamp(i,0,n-1)],ids[clamp(i+1,0,n-1)],t-i]
    }
  }
  mesh(mold:Mold,material:T.Material) {
    this.root.updateMatrixWorld(true)
    const mesh=new T.SkinnedMesh(mold.geometry(),material)
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=true
    this.root.add(mesh)
    mesh.bind(new T.Skeleton(this.bones),new T.Matrix4())
    return mesh
  }
  dispose() {
    this.root.removeFromParent()
    this.root.traverse(o=>{if(o instanceof T.Mesh) {o.geometry.dispose();if(o instanceof T.SkinnedMesh) o.skeleton.dispose()}})
  }
}

const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3()
const qa=new T.Quaternion(),qb=new T.Quaternion()
/** Zwei Glieder bis zum Ziel beugen. Ziel und Knierichtung im Raum des Elternknochens von `hip`. */
export function reach(hip:T.Bone,knee:T.Bone,foot:T.Bone,target:T.Vector3,pole:T.Vector3) {
  const l1=knee.position.length(),l2=foot.position.length()
  A.copy(target).sub(hip.position)
  const d=clamp(A.length(),Math.abs(l1-l2)+.001,(l1+l2)*.9995)
  A.normalize()
  const x=(l1*l1-l2*l2+d*d)/(2*d),y=Math.sqrt(Math.max(0,l1*l1-x*x))
  B.copy(pole).addScaledVector(A,-pole.dot(A)).normalize()
  C.copy(A).multiplyScalar(x).addScaledVector(B,y)
  D.copy(A).multiplyScalar(d).sub(C).normalize()
  hip.quaternion.setFromUnitVectors(A.copy(knee.position).normalize(),C.normalize())
  qa.setFromUnitVectors(A.copy(foot.position).normalize(),D)
  knee.quaternion.copy(qb.copy(hip.quaternion).invert()).multiply(qa)
}

import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { clamp, noise, random, tau, type Point } from '../geometry'
import { surface, type Dye, type Stuff } from './stuff'

// Baukasten für alle Bauwerke: Formen mit glatten Normalen und Maserung, verschachtelte Orte,
// Kollision aus denselben Maßen. Ein fertiger Kit wird zu höchstens fünf Zeichenvorgängen.

type Grid=(u:number,v:number)=>Point
const sphere=(detail:number)=>{
  const g=new T.IcosahedronGeometry(1,detail).getAttribute('position')
  return Array.from({length:g.count},(_,i)=>[g.getX(i),g.getY(i),g.getZ(i)] as Point)
}
const small=sphere(1),big=sphere(2),huge=sphere(3)
const sub=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a:Point,b:Point):Point=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=(a:Point):Point=>{
  const l=Math.hypot(...a)||1
  return [a[0]/l,a[1]/l,a[2]/l]
}
export const lerp=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
const free=99

export class Layer {
  position:number[]=[]
  normal:number[]=[]
  dye:number[]=[]
  tex:number[]=[]
  edge:number[]=[]
  index:number[]=[]
  private du=0
  private dv=0
  constructor(private readonly kit:Kit) {}
  get count() {return this.position.length/3}

  /** Jedes Bauteil beginnt an einer anderen Stelle der Maserung. */
  private shift() {
    this.du=(this.du*1.37+.381)%1
    this.dv=(this.dv*1.91+.617)%1
  }

  private vertex(p:Point,n:Point,c:Dye,u:number,v:number,hu=free,hv=free) {
    const e=this.kit.matrix.elements,[x,y,z]=p,[a,b,f]=n
    const py=e[1]*x+e[5]*y+e[9]*z+e[13]
    this.position.push(e[0]*x+e[4]*y+e[8]*z+e[12],py,e[2]*x+e[6]*y+e[10]*z+e[14])
    const nx=e[0]*a+e[4]*b+e[8]*f,ny=e[1]*a+e[5]*b+e[9]*f,nz=e[2]*a+e[6]*b+e[10]*f
    const l=Math.hypot(nx,ny,nz)||1
    this.normal.push(nx/l,ny/l,nz/l)
    const k=py<this.kit.foot+1.1?.64+.36*clamp((py-this.kit.foot)/1.1,0,1):1
    this.dye.push(Math.sqrt(clamp(c.r*k,0,1))*255,Math.sqrt(clamp(c.g*k,0,1))*255,Math.sqrt(clamp(c.b*k,0,1))*255,c.s*28)
    const s=c.s
    const across=s===surface.wood?1.35:s===surface.straw?1.9:s===surface.planks?.9:s===surface.masonry?.31:s===surface.rock?.21:.24
    const along=s===surface.wood||s===surface.planks?.1:s===surface.straw?.15:across
    this.tex.push(u*across+this.du,v*along+this.dv)
    this.edge.push(u,v,hu,hv)
    return this.position.length/3-1
  }

  /** Ebene Fläche a→b→c→d, gegen den Uhrzeigersinn von außen gesehen. */
  quad(a:Point,b:Point,c:Point,d:Point,color:Dye,lengthwise=false) {
    this.shift()
    const n=unit(cross(sub(c,a),sub(d,b)))
    const w=(Math.hypot(...sub(b,a))+Math.hypot(...sub(c,d)))/4,h=(Math.hypot(...sub(d,a))+Math.hypot(...sub(c,b)))/4
    const s:[Point,number,number][]=[[a,-w,-h],[b,w,-h],[c,w,h],[d,-w,h]]
    const i=this.count
    for(const [p,u,v] of s) if(lengthwise) this.vertex(p,n,color,v,u,h,w);else this.vertex(p,n,color,u,v,w,h)
    this.index.push(i,i+1,i+2,i,i+2,i+3)
  }

  tri(a:Point,b:Point,c:Point,color:Dye) {
    this.shift()
    const n=unit(cross(sub(b,a),sub(c,a))),flat=Math.abs(n[1])>.7
    const i=this.count
    for(const p of [a,b,c]) this.vertex(p,n,color,flat||Math.abs(n[2])>Math.abs(n[0])?p[0]:p[2],flat?p[2]:p[1])
    this.index.push(i,i+1,i+2)
  }

  private block(c:Point,x:Point,y:Point,z:Point,hx:number,hy:number,hz:number,color:Dye,top:number) {
    this.shift()
    const at=(a:number,b:number,d:number):Point=>{
      const t=b>0?top:1
      return [c[0]+x[0]*a*t+y[0]*b+z[0]*d*t,c[1]+x[1]*a*t+y[1]*b+z[1]*d*t,c[2]+x[2]*a*t+y[2]*b+z[2]*d*t]
    }
    const face=(p:Point,q:Point,r:Point,s:Point,ha:number,hb:number,upright:boolean)=>{
      const n=unit(cross(sub(r,p),sub(s,q)))
      const turn=!upright&&ha>hb,i=this.count
      for(const [k,u,v] of [[p,-ha,-hb],[q,ha,-hb],[r,ha,hb],[s,-ha,hb]] as const)
        if(turn) this.vertex(k,n,color,v,u,hb,ha);else this.vertex(k,n,color,u,v,ha,hb)
      this.index.push(i,i+1,i+2,i,i+2,i+3)
    }
    const wall=color.s===surface.masonry
    face(at(hx,-hy,hz),at(hx,-hy,-hz),at(hx,hy,-hz),at(hx,hy,hz),hz,hy,wall)
    face(at(-hx,-hy,-hz),at(-hx,-hy,hz),at(-hx,hy,hz),at(-hx,hy,-hz),hz,hy,wall)
    face(at(-hx,-hy,hz),at(hx,-hy,hz),at(hx,hy,hz),at(-hx,hy,hz),hx,hy,wall)
    face(at(hx,-hy,-hz),at(-hx,-hy,-hz),at(-hx,hy,-hz),at(hx,hy,-hz),hx,hy,wall)
    face(at(-hx,hy,hz),at(hx,hy,hz),at(hx,hy,-hz),at(-hx,hy,-hz),hx,hz,false)
    face(at(-hx,-hy,-hz),at(hx,-hy,-hz),at(hx,-hy,hz),at(-hx,-hy,hz),hx,hz,false)
  }

  box(x:number,y:number,z:number,w:number,h:number,d:number,color:Dye,top=1) {
    this.block([x,y,z],[1,0,0],[0,1,0],[0,0,1],w/2,h/2,d/2,color,top)
  }

  /** Balken von a nach b, `w` waagerecht und `h` hochkant gemessen. */
  beam(a:Point,b:Point,w:number,h:number,color:Dye) {
    const axis=unit(sub(b,a))
    const side=unit(cross(axis,Math.abs(axis[1])>.98?[0,0,1]:[0,1,0]))
    this.block(lerp(a,b,.5),side,cross(side,axis),[-axis[0],-axis[1],-axis[2]],w/2,h/2,Math.hypot(...sub(b,a))/2,color,1)
  }

  rod(a:Point,b:Point,r:number,s:number,color:Dye,n=10) {
    this.tube([a,b],t=>r+(s-r)*t,color,n)
  }

  /** Runder Strang entlang der Punkte, an beiden Enden geschlossen. */
  tube(points:Point[],radius:number|((t:number)=>number),color:Dye|((t:number)=>Dye),n=7) {
    this.shift()
    const last=points.length-1
    const r=typeof radius==='number'?()=>radius:radius
    const c=typeof color==='function'?color:()=>color
    let side:Point=[0,0,0],run=0
    const start=this.count,rim:Point[]=[]
    for(let i=0;i<=last;i++){
      const axis=unit(sub(points[Math.min(last,i+1)],points[Math.max(0,i-1)]))
      if(i===0) side=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0]))
      const over=unit(cross(side,axis))
      side=unit(cross(axis,over))
      if(i) run+=Math.hypot(...sub(points[i],points[i-1]))
      const w=r(i/last),slope=last?(r(Math.max(0,i-1)/last)-r(Math.min(last,i+1)/last))*last/Math.max(.01,Math.hypot(...sub(points[last],points[0])))/(i&&i<last?2:1):0
      for(let j=0;j<=n;j++){
        const a=j*tau/n,u=Math.cos(a),v=Math.sin(a)
        const d:Point=[side[0]*u+over[0]*v,side[1]*u+over[1]*v,side[2]*u+over[2]*v]
        const p=points[i],at:Point=[p[0]+d[0]*w,p[1]+d[1]*w,p[2]+d[2]*w]
        if(j<n && (!i || i===last)) rim.push(at)
        this.vertex(at,[d[0]+axis[0]*slope,d[1]+axis[1]*slope,d[2]+axis[2]*slope],c(i/last),a*w,run)
      }
    }
    for(let i=0;i<last;i++) for(let j=0;j<n;j++){
      const k=start+i*(n+1)+j
      this.index.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
    }
    for(const i of [0,last]){
      const w=r(i/last)
      if(w<.004) continue
      const axis=unit(i?sub(points[last],points[last-1]):sub(points[0],points[1])),k=this.count
      for(let j=0;j<n;j++) this.vertex(rim[(i?n:0)+j],axis,c(i/last),Math.cos(j*tau/n)*w,Math.sin(j*tau/n)*w)
      for(let j=1;j<n-1;j++) if(i) this.index.push(k,k+j+1,k+j);else this.index.push(k,k+j,k+j+1)
    }
  }

  /** Drehkörper: Profil aus [Radius, Höhe] von unten nach oben. */
  lathe(x:number,y:number,z:number,profile:[number,number][],color:Dye,n=16,round=false) {
    this.shift()
    const normal=(i:number):[number,number]=>{
      const [a,b]=[profile[i],profile[i+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1
      return [(b[1]-a[1])/l,(a[0]-b[0])/l]
    }
    let run=0
    for(let i=0;i<profile.length-1;i++){
      const here=normal(i),start=this.count
      const length=Math.hypot(profile[i+1][0]-profile[i][0],profile[i+1][1]-profile[i][1])
      for(const e of [0,1]){
        const [r,h]=profile[i+e]
        let [p,q]=here
        const next=e?i+1:i-1
        if(round && next>=0 && next<profile.length-1){
          const o=normal(next)
          p+=o[0];q+=o[1]
        }
        for(let j=0;j<=n;j++){
          const a=j*tau/n,u=Math.sin(a),v=Math.cos(a)
          this.vertex([x+u*r,y+h,z+v*r],[u*p,q,v*p],color,a*Math.max(profile[i][0],profile[i+1][0]),run+e*length)
        }
      }
      run+=length
      for(let j=0;j<n;j++){
        const k=start+j
        this.index.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
      }
    }
  }

  private ball(points:Point[],x:number,y:number,z:number,w:number,h:number,d:number,color:Dye,twist:number,jag:number) {
    this.shift()
    const cs=Math.cos(twist),sn=Math.sin(twist),k=this.count,seed=this.du*37
    const out=points.map(([a,b,c]):Point=>{
      const r=jag?1+(noise(a*1.7+seed,b*1.6+c*1.4+seed)-.5)*jag*1.5+(noise(c*4+seed,b*4.2-a*3+seed)-.5)*jag*.6:1
      return [x+w*r*(a*cs-c*sn),y+h*r*b,z+d*r*(c*cs+a*sn)]
    })
    for(let i=0;i<points.length;i+=3){
      const flat=jag?unit(cross(sub(out[i+1],out[i]),sub(out[i+2],out[i]))):null
      for(let j=i;j<i+3;j++){
        const [a,b,c]=points[j],p=out[j]
        let n=unit([(a*cs-c*sn)/w,b/h,(c*cs+a*sn)/d])
        if(flat) n=unit([n[0]+flat[0]*1.6,n[1]+flat[1]*1.6,n[2]+flat[2]*1.6])
        const up=Math.abs(b)>.7
        this.vertex(p,n,color,up?p[0]-x:Math.abs(a)>Math.abs(c)?p[2]-z:p[0]-x,up?p[2]-z:p[1]-y)
      }
    }
    for(let i=0;i<points.length;i++) this.index.push(k+i)
  }

  lump(x:number,y:number,z:number,w:number,h:number,d:number,color:Dye,twist=0) {
    this.ball(small,x,y,z,w,h,d,color,twist,0)
  }
  orb(x:number,y:number,z:number,r:number,color:Dye) {
    this.ball(big,x,y,z,r,r,r,color,0,0)
  }
  /** Kantiger Fels. `jag` 0..1 bestimmt die Zerklüftung. */
  boulder(x:number,y:number,z:number,w:number,h:number,d:number,color:Dye,twist=0,jag=.5) {
    this.ball(Math.max(w,h,d)>2.4?huge:big,x,y,z,w,h,d,color,twist,jag)
  }

  /** Gekrümmte Fläche f(u,v), u und v in 0..1. Für Dächer ist v die Fallrichtung von der Traufe zum First. */
  sheet(f:Grid,nu:number,nv:number,color:Dye|((u:number,v:number)=>Dye),options:{up?:boolean,along?:0|2,flip?:boolean,turn?:boolean}={}) {
    this.shift()
    const {up,along,flip,turn}=options
    const c=typeof color==='function'?color:()=>color
    const at:Point[]=[]
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) at.push(f(i/nu,j/nv))
    const point=(i:number,j:number)=>at[clamp(i,0,nu)+clamp(j,0,nv)*(nu+1)]
    const start=this.count,w=nu+1
    const mid=cross(sub(point(nu,nv>>1),point(0,nv>>1)),sub(point(nu>>1,nv),point(nu>>1,0)))
    const sign=(up?mid[1]<0:!!flip)?-1:1
    const lengths=new Float32Array(w)
    for(let j=0;j<=nv;j++){
      let run=0
      for(let i=0;i<=nu;i++){
        const p=point(i,j)
        if(j) lengths[i]+=Math.hypot(...sub(p,point(i,j-1)))
        if(i) run+=Math.hypot(...sub(p,point(i-1,j)))
        const n=unit(cross(sub(point(i+1,j),point(i-1,j)),sub(point(i,j+1),point(i,j-1))))
        const u=along===undefined?run:p[along],v=lengths[i]
        this.vertex(p,[n[0]*sign,n[1]*sign,n[2]*sign],c(i/nu,j/nv),turn?v:u,turn?u:v)
      }
    }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){
      const k=start+j*w+i
      if(sign>0) this.index.push(k,k+1,k+w+1,k,k+w+1,k+w)
      else this.index.push(k,k+w+1,k+1,k,k+w,k+w+1)
    }
  }

  geometry() {
    const job=this.bake()
    for(;;) {
      const step=job.next()
      if(step.done) return step.value
    }
  }
  /** Zahlenlisten in Häppchen in Puffer legen, Hülle gleich mitrechnen. */
  *bake():Generator<void,T.BufferGeometry> {
    const g=new T.BufferGeometry(),n=this.count
    const place=new Float32Array(n*3),turn=new Float32Array(n*3),dye=new Uint8Array(n*4),tex=new Float32Array(n*2),edge=new Float32Array(n*4)
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
    for(let i=0;i<n;i++) {
      for(let k=0;k<3;k++) {
        const v=this.position[i*3+k]
        place[i*3+k]=v;turn[i*3+k]=this.normal[i*3+k]
        if(v<low[k]) low[k]=v
        if(v>high[k]) high[k]=v
      }
      for(let k=0;k<4;k++) {dye[i*4+k]=Math.round(this.dye[i*4+k]);edge[i*4+k]=this.edge[i*4+k]}
      tex[i*2]=this.tex[i*2];tex[i*2+1]=this.tex[i*2+1]
      if(i%9000===8999) yield
    }
    const index=n>65535?new Uint32Array(this.index):new Uint16Array(this.index)
    g.setAttribute('position',new T.BufferAttribute(place,3))
    g.setAttribute('normal',new T.BufferAttribute(turn,3))
    g.setAttribute('dye',new T.BufferAttribute(dye,4,true))
    g.setAttribute('tex',new T.BufferAttribute(tex,2))
    g.setAttribute('edge',new T.BufferAttribute(edge,4))
    g.setIndex(new T.BufferAttribute(index,1))
    g.boundingBox=new T.Box3(new T.Vector3(low[0],low[1],low[2]),new T.Vector3(high[0],high[1],high[2]))
    g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
    return g
  }
}

type Solid={x:number,y:number,z:number,w:number,h:number,d:number,q:T.Quaternion,round:boolean}
type Motion=(part:T.Object3D,t:number)=>void
/** Bewohner eines Orts. `y` ist die Standhöhe in der Welt; fehlt sie, gilt das Gelände. */
export type Station={x:number,z:number,y?:number,role:string,look:number,yaw?:number,rx?:number,rz?:number}
export type Built={update(t:number,distance:number):void,dispose():void,people:Station[]}

export class Kit {
  readonly matrix=new T.Matrix4()
  readonly y:number
  readonly rng:()=>number
  /** Silhouette und tragende Teile. */
  readonly hull=new Layer(this)
  /** Feine Arbeiten, nur aus der Nähe sichtbar. */
  readonly trim=new Layer(this)
  readonly glow=new Layer(this)
  readonly cloth=new Layer(this)
  readonly people:Station[]=[]
  /** Unterkante des laufenden Bauteils: Dort dunkelt der Stein nach. */
  foot=-Infinity
  private readonly solids:Solid[]=[]
  private readonly walk:number[]=[]
  private readonly walkIndex:number[]=[]
  private readonly parts:{layer:Layer,glow:boolean,at:T.Matrix4,move:Motion}[]=[]
  private readonly stack:T.Matrix4[]=[]

  constructor(readonly x:number,readonly z:number,readonly land:(x:number,z:number)=>number,seed:number,y=land(x,z)) {
    this.y=y
    this.rng=random(seed)
    for(let i=0;i<4;i++) this.rng()
  }

  between(a:number,b:number) {return a+(b-a)*this.rng()}
  pick<V>(list:readonly V[]):V {return list[Math.floor(this.rng()*list.length)%list.length]}
  chance(p:number) {return this.rng()<p}
  /** Derselbe Werkstoff, jedes Stück in eigenem Ton. */
  vary(c:Dye,k=.22):Dye {
    const s=1+(this.rng()-.5)*2*k,w=1+(this.rng()-.5)*k*.4
    return {r:c.r*s*w,g:c.g*s,b:c.b*s/w,s:c.s}
  }

  /** Lokaler Ort. Alles in `build` rechnet von dort aus, +z ist vorn. */
  at(x:number,y:number,z:number,yaw:number,build:()=>void,tilt=0,roll=0,scale=1) {
    this.stack.push(this.matrix.clone())
    const turn=new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,roll,'YXZ'))
    this.matrix.multiply(new T.Matrix4().compose(new T.Vector3(x,y,z),turn,new T.Vector3().setScalar(scale)))
    build()
    this.matrix.copy(this.stack.pop()!)
  }
  /** Weltkoordinaten eines lokalen Punkts. */
  place(x:number,y:number,z:number) {
    const p=new T.Vector3(x,y,z).applyMatrix4(this.matrix)
    return {x:p.x+this.x,y:p.y+this.y,z:p.z+this.z}
  }
  /** Geländehöhe am lokalen Punkt, in lokalen Höhen. Gilt für aufrechte Orte. */
  ground(x:number,z:number) {
    const p=this.place(x,0,z),s=this.matrix.elements[5]
    return (this.land(p.x,p.z)-p.y)/s
  }
  /** Stellt ein Bauwerk auf den Hang: Nullpunkt auf Geländehöhe, Sockel nach unten dunkel. */
  plant(x:number,z:number,yaw:number,build:()=>void,scale=1) {
    const y=this.ground(x,z),foot=this.foot
    this.at(x,y,z,yaw,()=>{
      this.foot=this.matrix.elements[13]-.1
      build()
    },0,0,scale)
    this.foot=foot
  }
  /** Tiefster und höchster Punkt unter einem rechteckigen Grundriss. */
  span(w:number,d:number,x=0,z=0) {
    let low=Infinity,high=-Infinity
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++){
      const h=this.ground(x+i*w/4,z+j*d/4)
      low=Math.min(low,h);high=Math.max(high,h)
    }
    return {low,high}
  }

  solid(x:number,y:number,z:number,w:number,h:number,d:number) {this.push(x,y,z,w,h,d,false)}
  /** Aufrechter Zylinder. */
  post(x:number,y:number,z:number,r:number,h:number) {this.push(x,y,z,r*2,h,r*2,true)}
  private push(x:number,y:number,z:number,w:number,h:number,d:number,round:boolean) {
    const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3()
    this.matrix.decompose(p,q,s)
    p.set(x,y,z).applyMatrix4(this.matrix)
    this.solids.push({x:p.x,y:p.y,z:p.z,w:w*s.x,h:h*s.x,d:d*s.x,q,round})
  }
  /** Alles, was `build` in die Silhouette zeichnet, ist begehbar und hält stand. */
  firm(build:()=>void) {
    const {hull}=this,v=hull.position.length,k=hull.index.length,offset=this.walk.length/3-v/3
    build()
    for(let i=v;i<hull.position.length;i++) this.walk.push(hull.position[i])
    for(let i=k;i<hull.index.length;i++) this.walkIndex.push(hull.index[i]+offset)
  }
  /** Unsichtbare schiefe Ebene, z. B. über Stufen. Reihenfolge wie `quad`. */
  ramp(a:Point,b:Point,c:Point,d:Point) {
    const k=this.walk.length/3
    for(const p of [a,b,c,d]) {
      const q=new T.Vector3(...p).applyMatrix4(this.matrix)
      this.walk.push(q.x,q.y,q.z)
    }
    this.walkIndex.push(k,k+1,k+2,k,k+2,k+3)
  }
  /** Bewegtes Teil mit eigenem Drehpunkt. Ohne Kollision. */
  part(x:number,y:number,z:number,build:(shape:Layer)=>void,move:Motion,glow=false) {
    this.at(x,y,z,0,()=>{
      const layer=new Layer(this),at=this.matrix.clone(),foot=this.foot
      this.matrix.identity()
      this.foot=-Infinity
      build(layer)
      this.foot=foot
      this.matrix.copy(at)
      this.parts.push({layer,glow,at,move})
    })
  }
  resident(role:string,look:number,x:number,y:number|null,z:number,yaw=0,rx=0,rz=0) {
    const p=this.place(x,y??0,z),e=this.matrix.elements
    this.people.push({x:p.x,z:p.z,y:y===null?undefined:p.y,role,look,yaw:yaw+Math.atan2(e[8],e[10]),rx,rz})
  }

  /** Stellt alles sofort auf. */
  raise(scene:T.Scene,world:R.World|null,stuff:Stuff,range={far:560,near:150}):Built {
    const job=this.erect(scene,world,stuff,range)
    for(;;) {
      const step=job.next()
      if(step.done) return step.value
    }
  }
  /** Dasselbe in Häppchen. Wird der Bau abgebrochen (`return`), bleibt nichts zurück. */
  *erect(scene:T.Scene,world:R.World|null,stuff:Stuff,range={far:560,near:150}):Generator<void,Built> {
    const group=new T.Group(),details:T.Mesh[]=[],colliders:R.Collider[]=[]
    group.position.set(this.x,this.y,this.z)
    let standing=false
    const clear=()=>{
      scene.remove(group)
      group.traverse(o=>{if(o instanceof T.Mesh) o.geometry.dispose()})
      for(const c of colliders) world!.removeCollider(c,false)
      colliders.length=0
    }
    const mesh=(geometry:T.BufferGeometry,material:T.Material,shadow:boolean)=>{
      const m=new T.Mesh(geometry,material)
      m.castShadow=m.receiveShadow=shadow
      return m
    }
    try {
      for(const [layer,material,fine] of [[this.hull,stuff.solid,false],[this.glow,stuff.glow,false],
        [this.trim,stuff.solid,true],[this.cloth,stuff.cloth,true]] as const) {
        if(!layer.index.length) continue
        const m=mesh(yield* layer.bake(),material,layer!==this.glow)
        group.add(m)
        if(fine) {
          m.layers.set(1)
          details.push(m)
        }
        yield
      }
      const parts:{m:T.Mesh,move:Motion}[]=[]
      for(const {layer,glow,at,move} of this.parts) {
        const frame=new T.Group(),m=mesh(layer.geometry(),glow?stuff.glow:stuff.solid,!glow)
        frame.applyMatrix4(at)
        frame.add(m)
        group.add(frame)
        parts.push({m,move})
      }
      group.updateMatrixWorld(true)
      yield
      if(world) {
        for(const [i,{x,y,z,w,h,d,q,round}] of this.solids.entries()) {
          colliders.push(world.createCollider(
            (round?R.ColliderDesc.cylinder(h/2,w/2):R.ColliderDesc.cuboid(w/2,h/2,d/2))
              .setTranslation(x+this.x,y+this.y,z+this.z).setRotation(q)))
          if(i%60===59) yield
        }
        // Begehbare Flächen in Stücken: ein großes Netz hielte das Bild an.
        const {walk,walkIndex}=this,most=2400
        for(let i=0;i<walkIndex.length;i+=most) {
          const part=walkIndex.slice(i,i+most)
          let low=Infinity,high=-1
          for(const k of part) {if(k<low) low=k;if(k>high) high=k}
          colliders.push(world.createCollider(R.ColliderDesc.trimesh(new Float32Array(walk.slice(low*3,high*3+3)),
            new Uint32Array(part.map(k=>k-low)),R.TriMeshFlags.FIX_INTERNAL_EDGES).setTranslation(this.x,this.y,this.z)))
          yield
        }
      }
      scene.add(group)
      standing=true
      return {people:this.people,update(t,distance){
        group.visible=distance<range.far
        if(!group.visible) return
        const close=distance<range.near
        for(const m of details) m.visible=close
        if(distance<range.near*2.4) for(const {m,move} of parts) move(m,t)
      },dispose:clear}
    } finally {if(!standing) clear()}
  }
}

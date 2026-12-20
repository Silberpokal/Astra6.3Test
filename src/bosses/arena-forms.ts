import * as T from 'three/webgpu'
import { mix, noise, paint, smooth, tau, type Point, type Tint } from '../geometry'
import { Mold, type Form, type Shade } from './arena-mold'

/** Baustelle einer Arena. Ursprung ist die Mitte auf Bodenhöhe, Süden (+Z) ist der Eingang. */
export type Site={
  group:T.Group
  rng:()=>number
  /** Feste Aufbauten mit Kollision. */
  hard:Mold
  /** Zierrat ohne Kollision, gleiches Material. */
  soft:Mold
  skin(material:T.Material):void
  floor(material:T.Material,radius?:number):void
  add<O extends T.Object3D>(object:O):O
  /** Nur Kollision, nicht sichtbar. */
  block(x:number,y:number,z:number,w:number,h:number,d:number,turn?:number):void
  tick(update:(t:number,dt:number)=>void):void
}
export type Builder=(s:Site)=>Generator<void,void>

export const at=(a:number,r:number,h=0):Point=>[r*Math.sin(a),h,r*Math.cos(a)]
export const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
/** Abstand eines Winkels zum Südeingang. */
export const gate=(a:number)=>Math.abs(turned(a))

/** Fläche mit Fließrichtung für stream(): x quer, y entlang (Meter), Gischt. */
export function flowing(nu:number,nv:number,f:(u:number,v:number)=>[number,number,number,number,number,number]) {
  const pos:number[]=[],flow:number[]=[],index:number[]=[]
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) {
    const p=f(i/nu,j/nv)
    pos.push(p[0],p[1],p[2]);flow.push(p[3],p[4],p[5])
    if(i<nu && j<nv) {const k=j*(nu+1)+i;index.push(k,k+1,k+nu+2,k,k+nu+2,k+nu+1)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('flow',new T.Float32BufferAttribute(flow,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Laubwolke aus einzelnen Blättern, außen hell und innen dunkel. */
export function foliage(m:Mold,c:Point,r:Point,count:number,size:number,dark:Tint,light:Tint,rng:()=>number,heat=0) {
  const n=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3()
  for(let i=0;i<count;i++) {
    const h=rng()*2-1,t=rng()*tau,w=Math.sqrt(1-h*h),d=.45+.6*Math.sqrt(rng())
    n.set(w*Math.cos(t),h,w*Math.sin(t))
    p.set(c[0]+n.x*r[0]*d,c[1]+n.y*r[1]*d,c[2]+n.z*r[2]*d)
    n.x+=(rng()-.5)*1.5;n.y+=rng()*.9;n.z+=(rng()-.5)*1.5
    a.set(rng()-.5,rng()-.5,rng()-.5).cross(n).normalize()
    b.copy(n).cross(a).normalize()
    const s=size*(.6+rng()*.8),l=s*1.5
    const q=(u:number,v:number):Point=>[p.x+a.x*u*s+b.x*v*l,p.y+a.y*u*s+b.y*v*l-.12*v*v*l,p.z+a.z*u*s+b.z*v*l]
    const shade=paint(dark,light,clamp01((h+1)*.42+(d-.45)*.5+rng()*.2))
    m.quad(q(-.5,0),q(0,-.8),q(.5,0),q(0,.8),shade,{heat})
  }
}
const clamp01=(x:number)=>Math.min(1,Math.max(0,x))

/** Baum oder Koralle: verzweigt sich, ruft an jeder Spitze `tip`. */
export function branches(m:Mold,from:Point,dir:T.Vector3,length:number,radius:number,depth:number,shade:(depth:number)=>Shade,
  rng:()=>number,o:{spread?:number,rise?:number,split?:number,bend?:number,n?:number,shrink?:number}&Form,tip?:(p:Point,d:T.Vector3)=>void) {
  const {spread=.75,rise=.12,split=3,bend=.22,n=7,shrink=.72}=o
  const path:Point[]=[from],d=dir.clone().normalize(),p=new T.Vector3(...from),size=[radius]
  const steps=depth>2?4:3
  for(let i=1;i<=steps;i++) {
    d.x+=(rng()-.5)*bend*2;d.z+=(rng()-.5)*bend*2;d.y+=(rng()-.4)*bend+rise*.4
    d.normalize()
    p.addScaledVector(d,length/steps)
    path.push([p.x,p.y,p.z])
    size.push(radius*(1-.42*i/steps))
  }
  m.tube(path,size,shade(depth),{n:Math.max(4,n-(4-Math.min(4,depth))),steps:depth>1?2:1,rough:.14,heat:o.heat,open:depth>0})
  if(depth<=0) {tip?.([p.x,p.y,p.z],d);return}
  const side=new T.Vector3(rng()-.5,.1,rng()-.5).cross(d).normalize(),start=rng()*tau
  for(let i=0;i<split;i++) {
    const b=d.clone().addScaledVector(side.clone().applyAxisAngle(d,start+i*tau/split),spread*(.7+rng()*.6))
    b.y+=rise
    const k=i && rng()<.35?steps-1:steps
    branches(m,path[k],b,length*shrink*(.8+rng()*.4),size[k]*.82,depth-1,shade,rng,o,tip)
  }
}

/** Kannelierte Säule mit Sockel und Kapitell; `broken` schneidet sie schräg ab. */
export function column(m:Mold,[x,y,z]:Point,r:number,h:number,body:Tint,trim:Tint,o:{broken?:boolean,n?:number,bands?:number[],tilt?:Point}={}) {
  const {n=14,broken=false,bands=[]}=o
  m.place([x,y,z],o.tilt??[0,0,0],1,()=>{
    m.lathe([0,0,0],[[r*1.7,-1],[r*1.7,.5*r],[r*1.45,.62*r],[r*1.5,.95*r],[r*1.12,1.15*r]],body,{n})
    const drum=(a:number)=>1-.06*Math.abs(Math.sin(a*n/2))
    const path:Point[]=[0,.25,.5,.75,1].map(t=>[0,mix(r,h,t),0])
    m.tube(path,[r*1.06,r*1.04,r,r*.95,r*.88],body,{n:n*2,profile:drum})
    for(const t of bands) m.lathe([0,h*t,0],[[r*1.02,-.14*r],[r*1.16,-.08*r],[r*1.16,.08*r],[r*1.02,.14*r]],trim,{n})
    if(broken) for(let i=0;i<5;i++) m.rock([Math.cos(i*1.4)*r*.5,h+.1*r*i,Math.sin(i*1.4)*r*.5],[r*.5,r*(.5+.2*i),r*.5],body)
    else m.lathe([0,h,0],[[r*.9,-.1*r],[r*1.1,0],[r*1.15,.2*r],[r*1.5,.7*r],[r*1.6,.75*r],[r*1.6,1.1*r],[0,1.1*r]],body,{n})
  })
}

/** Geschwungenes Walmdach mit hochgezogenen Ecken. */
export function eaves(m:Mold,[x,y,z]:Point,w:number,h:number,tile:Tint,tile2:Tint,ridge:Tint,under:Tint,rng:()=>number,inner=.26) {
  for(let a=0;a<4;a++) {
    const dx=Math.round(Math.sin(a*tau/4)),dz=Math.round(Math.cos(a*tau/4))
    const p=(u:number,t:number,lip=0):Point=>{
      const r=w*(1-(1-inner)*t)
      return [x+r*(dx+u*dz),y+h*(t*t*.75+t*.25+.3*u**4*(1-t)**1.5)+lip,z+r*(dz-u*dx)]
    }
    m.grid(14,6,(u,v,o)=>{const k=p(u*2-1,v);o.set(k[0],k[1],k[2])},(u,v)=>paint(tile,tile2,(Math.floor(u*28)%2)*.5+v*.3+rng()*.2))
    for(let i=-7;i<=7;i++) {const u=i/7;m.tube([p(u,0,.05),p(u,.5,.07),p(u,1,.05)],[.055*w**.5,.05*w**.5,.04*w**.5],tile2,{n:4,steps:2,open:true})}
    for(let i=-5;i<5;i++) m.quad(p(i/5,0,.06),p((i+1)/5,0,.06),p((i+1)/5,0,-.05*w),p(i/5,0,-.05*w),ridge)
    m.grid(8,1,(u,v,o)=>{const k=p(u*2-1,0,-.05*w),c=.45*v;o.set(mix(k[0],x,c),mix(k[1],y-.02*w,v),mix(k[2],z,c))},under)
    m.tube([p(1,0,.1),p(1,.35,.14),p(1,.7,.12),p(1,1,.1)],[.032*w,.03*w,.028*w,.026*w],ridge,{n:6,steps:3})
    m.tube([p(1,.05,.1),p(1,-.03,.25),p(1,-.05,.08*w+.3)],[.034*w,.026*w,.004],ridge,{n:6,steps:2})
  }
}

/** Torii; Blick entlang z. */
export function torii(m:Mold,c:Point,turn:number,s:number,red:Tint,dark:Tint,gold:Tint,solid?:(x:number,y:number,z:number,w:number,h:number,d:number)=>void) {
  m.place(c,[0,turn,0],s,()=>{
    for(const k of [-1,1]) {
      m.tube([[k*3.7,-1,0],[k*3.6,.7,0],[k*3.3,7.4,0]],[.52,.44,.36],red,{n:12})
      m.lathe([k*3.62,0,0],[[.75,-1],[.75,.35],[.6,.5],[.56,.9],[.45,.95]],dark,{n:12})
      for(const h of [1.1,6.2,6.9]) m.lathe([k*mix(3.6,3.32,h/7),h,0],[[.4,-.05],[.5,-.03],[.5,.05],[.4,.07]],gold,{n:12})
    }
    m.box([0,5.9,0],[8.4,.46,.36],red)
    m.box([0,6.75,0],[.8,1.3,.34],dark)
    m.box([0,6.75,0],[.6,1.05,.42],gold)
    const arc=(lift:number)=>Array.from({length:9},(_,i):Point=>{const t=i/4-1;return [t*5.3,7.55+lift+.55*t**4,0]})
    m.tube(arc(0),[[.3,.26]],red,{n:8,up:[0,1,0]})
    m.tube(arc(.48),[[.46,.24]],dark,{n:8,up:[0,1,0]})
    m.tube(arc(.7),[[.36,.1]],gold,{n:6,up:[0,1,0]})
  })
  if(solid) for(const k of [-1,1]) solid(c[0]+k*3.5*s*Math.cos(turn),c[1]+3.5*s,c[2]-k*3.5*s*Math.sin(turn),.9*s,8*s,.9*s)
}

/** Sechskantbasalt als geschlossenes Feld zwischen zwei Radien. */
export function basalt(m:Mold,o:{from:number,to:number,size:number,height:(a:number,r:number)=>number,shade:(a:number,r:number,h:number)=>Tint,heat?:(a:number,r:number)=>number},rng:()=>number) {
  const {size,from,to}=o,n=Math.ceil(to/size/1.5)
  for(let i=-n;i<=n;i++) for(let j=-n;j<=n;j++) {
    const x=size*1.5*i,z=size*Math.sqrt(3)*(j+(i&1)/2),r=Math.hypot(x,z),a=Math.atan2(x,z)
    if(r<from || r>to) continue
    const h=o.height(a,r)
    if(h<=.05) continue
    const c=o.shade(a,r,h),heat=o.heat?.(a,r)??0
    m.prism([x,-1.2,z],size*.995,h+1.2,6,(_,v)=>paint(c,0x08070c,.62*(1-v)),{tilt:(rng()-.5)*.28,heat:(_,v)=>heat*Math.max(0,1-v*1.6)})
  }
}

/** Kristallbüschel. */
export function crystals(m:Mold,c:Point,count:number,size:number,low:Tint,high:Tint,rng:()=>number,heat=0,lean=.5) {
  for(let i=0;i<count;i++) {
    const a=rng()*tau,w=rng()*lean,l=size*(.45+rng()*.85)*(1-w*.5),d=size*.16*rng()*count**.5
    const base:Point=[c[0]+Math.cos(a)*d,c[1]-size*.15,c[2]+Math.sin(a)*d]
    const tip:Point=[base[0]+Math.cos(a)*w*l,c[1]+l,base[2]+Math.sin(a)*w*l]
    const mid:Point=[mix(base[0],tip[0],.78),mix(base[1],tip[1],.78),mix(base[2],tip[2],.78)]
    const r=l*(.1+rng()*.08)
    m.tube([base,mid,tip],[r*.8,r,.001],(_,v)=>paint(low,high,v),{n:6,flat:true,heat:(_,v)=>heat*v})
  }
}

/** Unregelmäßiger Ring loser Steine am Rand. */
export function boulders(m:Mold,count:number,from:number,to:number,size:number,shade:Tint,shade2:Tint,rng:()=>number,gap=.3) {
  for(let i=0;i<count;i++) {
    const a=rng()*tau
    if(gate(a)<gap) continue
    const r=mix(from,to,rng()),s=size*(.4+rng()**2*1.4)
    m.rock(at(a,r,s*.2),[s*(.8+rng()*.5),s*(.6+rng()*.6),s*(.8+rng()*.5)],paint(shade,shade2,rng()))
  }
}

export const wobble=(a:number,k:number,seed=0)=>noise(Math.sin(a)*k+seed+40,Math.cos(a)*k-seed+40)
export {mix,noise,paint,smooth,tau}

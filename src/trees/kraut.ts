import * as T from 'three/webgpu'
import { clamp, random, Shapes, tau, type Point, type Tint } from '../geometry'
import { golden, ramp, type Ramp } from './kit'

// Unterwuchs: Gräser, Blumen, Pilze und Polster aus wenigen gebogenen Flächen, ein Satz je Biom.

type Dice=()=>number
type Lean=readonly [number,number]
type Blade={sag?:number,steps?:number,leaf?:boolean,fold?:number,curl?:number,pow?:number}
type Ring=readonly [radius:number,height:number,tone?:number]

const root=(r:number,a:number,y=-.06):Point=>[Math.cos(a)*r,y,Math.sin(a)*r]
/** Gekippter Punkt: lean neigt die Achse, a und b liegen in der Scheibe, h auf der Achse. */
const tilt=([x,y,z]:Point,[u,v]:Lean,a:number,h:number,b:number):Point=>[x+a+u*h,y+h-a*u-b*v,z+b+v*h]
/** Bogen nach außen. sag zieht das Ende wieder nach unten. */
const arc=([x,y,z]:Point,a:number,reach:number,rise:number,n=3,sag=0,pow=1.6):Point[]=>Array.from({length:n+1},(_,i)=>{
  const t=i/n,r=reach*t**pow
  return [x+Math.cos(a)*r,y+rise*(t-sag*t*t),z+Math.sin(a)*r]
})

class Herb extends Shapes {
  /** Leuchten der hellen Enden und Nachgiebigkeit im Wind für alles Folgende. */
  glow=0
  flex=1
  private shine=1
  private natures:number[]=[]

  point(p:Point,c:Tint) {
    this.natures.push(this.glow*this.shine,this.flex)
    return super.point(p,c)
  }
  private dot(p:Point,t:number,tone:Ramp) {
    this.shine=clamp(t,0,1)
    const k=this.point(p,tone(t))
    this.shine=1
    return k
  }
  lit(glow:number,draw:()=>void) {
    const before=this.glow
    this.glow=glow
    draw()
    this.glow=before
  }
  private stitch(a:number[],b:number[]) {
    for(let i=1;i<Math.max(a.length,b.length);i++) {
      if(a.length===1) this.indices.push(a[0],b[i-1],b[i])
      else if(b.length===1) this.indices.push(a[i-1],b[0],a[i])
      else this.indices.push(a[i-1],b[i-1],a[i],b[i-1],b[i],a[i])
    }
  }

  /** Halm oder Blatt. fold knickt es an einer helleren Mittelrippe. */
  blade([x,y,z]:Point,a:number,reach:number,rise:number,width:number,tone:Ramp,{sag=0,steps=3,leaf=false,fold=0,curl=0,pow=leaf?1.1:1.7}:Blade={}) {
    let last:number[]=[]
    for(let i=0;i<=steps;i++){
      const t=i/steps,b=a+curl*t,r=reach*t**pow,w=width*.5*(leaf?Math.sin(Math.PI*(.07+.93*t**.8))**.8:(1-t)**.6)
      const px=x+Math.cos(b)*r,py=y+rise*(t-sag*t*t),pz=z+Math.sin(b)*r,u=-Math.sin(b)*w,v=Math.cos(b)*w
      const row=i===steps?[this.dot([px,py,pz],t,tone)]:[this.dot([px-u,py+w*fold,pz-v],t,tone),
        ...(fold?[this.dot([px,py,pz],t+.16,tone)]:[]),this.dot([px+u,py+w*fold,pz+v],t-.05,tone)]
      if(i) this.stitch(last,row)
      last=row
    }
  }
  /** Kleinstes Blättchen: zwei Dreiecke mit Knick. */
  kite([x,y,z]:Point,a:number,reach:number,rise:number,width:number,tone:Ramp,fold=.25) {
    const u=Math.cos(a),v=Math.sin(a),w=width*.5
    const k=this.dot([x,y,z],0,tone)
    this.dot([x+u*reach*.5-v*w,y+rise*.55+w*fold,z+v*reach*.5+u*w],.5,tone)
    this.dot([x+u*reach,y+rise,z+v*reach],1,tone)
    this.dot([x+u*reach*.5+v*w,y+rise*.55+w*fold,z+v*reach*.5-u*w],.62,tone)
    this.indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  stalk(path:Point[],r0:number,r1:number,tone:Ramp,sides=3) {
    const n=path.length-1,axis=new T.Vector3(),side=new T.Vector3(),cross=new T.Vector3(),ref=new T.Vector3(.21,.13,.97)
    let last:number[]=[]
    path.forEach(([x,y,z],i)=>{
      const p=path[Math.max(0,i-1)],q=path[Math.min(n,i+1)],t=i/n,r=r0+(r1-r0)*t
      axis.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize()
      side.crossVectors(axis,ref).normalize()
      cross.crossVectors(side,axis)
      const row:number[]=[]
      for(let j=0;j<sides;j++){
        const a=j/sides*tau,c=Math.cos(a)*r,s=Math.sin(a)*r
        row.push(this.dot([x+side.x*c+cross.x*s,y+side.y*c+cross.y*s,z+side.z*c+cross.z*s],t,tone))
      }
      row.push(row[0])
      if(i) this.stitch(last,row)
      last=row
    })
  }
  /** Drehkörper von unten nach oben. */
  turned(at:Point,rings:readonly Ring[],tone:Ramp,sides=6,lean:Lean=[0,0]) {
    let last:number[]=[]
    rings.forEach((ring,i)=>{
      const [r,h]=ring,t=ring[2]??i/(rings.length-1)
      const row=r<.0005?[this.dot(tilt(at,lean,0,h,0),t,tone)]:Array.from({length:sides},(_,j)=>
        this.dot(tilt(at,lean,Math.cos(j/sides*tau)*r,h,Math.sin(j/sides*tau)*r),t,tone))
      if(row.length>1) row.push(row[0])
      if(i) this.stitch(last,row)
      last=row
    })
  }
  bead(at:Point,r:number,tone:Ramp) {this.turned(at,[[0,-r,.5],[r,0,.8],[0,r,1]],tone,4)}
  /** Blüte: cup hebt die Blattspitzen, wide ist die Breite je Blatt. */
  bloom(at:Point,r:number,petals:number,tone:Ramp,{lean=[0,0] as Lean,cup=.2,wide=1,pointed=false,turn=0,heart,eye=.28}:
    {lean?:Lean,cup?:number,wide?:number,pointed?:boolean,turn?:number,heart?:Ramp,eye?:number}={}) {
    for(let j=0;j<petals;j++){
      const a=turn+tau*j/petals,u=Math.cos(a),v=Math.sin(a),w=Math.PI/petals*wide,shade=(j%3)*.07-.07
      const p=(d:number,b:number,h:number,t:number)=>this.dot(tilt(at,lean,r*(u*d-v*b*w),r*h,r*(v*d+u*b*w)),t+shade,tone)
      const k=p(.08,0,0,0)
      p(.6,-.86,cup*.44,.5);p(pointed?.82:.97,pointed?-.42:-.56,cup*.82,.8)
      p(pointed?1.24:.98,0,cup,1)
      p(pointed?.82:.97,pointed?.42:.56,cup*.86,.85);p(.6,.86,cup*.48,.55)
      this.indices.push(k,k+1,k+2,k,k+2,k+3,k,k+3,k+4,k,k+4,k+5)
    }
    if(heart) this.turned(at,[[r*eye,0,0],[r*eye*.82,r*eye*.5,.5],[0,r*eye*.74,1]],heart,6,lean)
  }
  /** Kristallnadel mit ebenen Flächen. */
  crystal(at:Point,lean:Lean,length:number,r:number,tone:Ramp,sides=4) {
    const p=(j:number,h:number,k:number)=>tilt(at,lean,Math.cos(j/sides*tau)*r*k,h*length,Math.sin(j/sides*tau)*r*k)
    for(let j=0;j<sides;j++){
      const t=j%2*.12,k=this.dot(p(j,0,1),t,tone)
      this.dot(p(j,.7,.8),.7-t,tone);this.dot(p(j+1,.7,.8),.66-t,tone);this.dot(p(j+1,0,1),t,tone);this.dot(p(j,1,0),1,tone)
      this.indices.push(k,k+1,k+3,k+1,k+2,k+3,k+1,k+4,k+2)
    }
  }

  geometry() {
    const g=super.geometry()
    g.setAttribute('nature',new T.Float32BufferAttribute(this.natures,2))
    return g
  }
}

// ---------------------------------------------------------------- Bausteine

const leafy=ramp(0x1d4a2a,0x4d8a38,0xaad05a),straw=ramp(0x7a6a34,0xc4a860,0xf4e2a6)

function rosette(g:Herb,n:number,reach:number,rise:number,width:number,tone:Ramp,o:Blade={}) {
  for(let i=0;i<n;i++){
    const q=i/n
    g.blade(root(.02,i*golden),i*golden,reach*(1-.55*q),rise*(.4+.6*q),width*(1-.3*q),tone,{leaf:true,fold:.5,sag:.25,steps:2,...o})
  }
}
/** Stängel; liefert Spitze und Neigung für die Blüte. */
function stem(g:Herb,r:number,a:number,reach:number,height:number,tone:Ramp,{sag=0,thick=.012,n=3,pow=1.6}={}) {
  const path=arc(root(r,a),a,reach,height,n,sag,pow),top=path[n],p=path[n-1]
  g.stalk(path,thick,thick*.6,tone)
  const k=1/Math.max(.02,Math.hypot(top[0]-p[0],top[1]-p[1],top[2]-p[2])),lean:Lean=[(top[0]-p[0])*k,(top[2]-p[2])*k]
  return {path,top,lean}
}
function toad(g:Herb,at:Point,h:number,r:number,cap:Ramp,gill:number,foot:Ramp,{lean=[0,0] as Lean,dome=.6,glow=0,under=0,sides=7}={}) {
  const top:Point=[at[0]+lean[0]*h,at[1]+h,at[2]+lean[1]*h]
  g.stalk([at,[at[0]+lean[0]*h*.35,at[1]+h*.5,at[2]+lean[1]*h*.35],top],r*.3,r*.17,foot,4)
  g.lit(under,()=>g.turned(top,[[r*.97,-r*.17,1],[r*.16,-r*.05,1]],ramp(gill,gill),sides,lean))
  g.lit(glow,()=>g.turned(top,[[r*.97,-r*.17,.1],[r,r*.02,.4],[r*.66,r*dome*.74,.8],[0,r*dome,1]],cap,sides,lean))
}
function fern(g:Herb,rng:Dice,tone:Ramp,n=6,length=.66) {
  for(let i=0;i<n;i++){
    const a=i*golden+rng()*.4,l=length*(.75+rng()*.4),path=arc(root(.03,a),a,l,l*1.05,8,.6,1.15),spin=.3*(rng()-.5)
    g.blade(path[0],a,l,l*1.05,.022,t=>tone(.2+.3*t),{steps:4,sag:.6,pow:1.15})
    for(let j=1;j<8;j++) for(const side of [-1,1]){
      const t=j/8,w=l*.34*Math.sin(Math.PI*(.16+.8*t))**.8
      g.kite(path[j],a+spin*t+side*(1.25-.45*t),w,w*(.16-.3*t),w*.42,s=>tone(.12+.5*s+.36*t+(side>0?.05:0)))
    }
  }
}
/** Blütenkerze aus kleinen Blättchen rund um den oberen Teil eines Stängels. */
function candle(g:Herb,path:Point[],from:number,n:number,size:number,tone:Ramp,rise=.6) {
  const last=path.length-1
  for(let i=0;i<n;i++){
    const t=i/n,u=(from+(1-from)*t)*last,k=Math.min(last-1,Math.floor(u)),f=u-k,[p,q]=[path[k],path[k+1]],s=size*(1-.62*t)
    g.kite([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,p[2]+(q[2]-p[2])*f],i*golden,s,s*rise,s*.9,c=>tone(.5*c+.5*t))
  }
}
/** Polster aus dichten Blättchen mit Sternblüten darauf. */
function cushion(g:Herb,rng:Dice,tone:Ramp,petals:Ramp,r:number,h:number,flowers:number,raise=.02) {
  g.turned([0,-.03,0],[[r,0,.05],[r*.94,h*.5,.35],[r*.6,h*.9,.6],[0,h,.7]],tone,8)
  for(let i=0;i<30;i++){
    const q=(i+.5)/30,d=r*Math.sqrt(q)*.97,a=i*golden,y=h*Math.sqrt(Math.max(0,1-q*.9))-.045
    g.kite([Math.cos(a)*d,y,Math.sin(a)*d],a+rng()-.5,.05+.03*q,.05*(1-q)+.012,.04,tone)
  }
  for(let i=0;i<flowers;i++){
    const q=(i+.4)/flowers,d=r*Math.sqrt(q)*.9,a=i*golden+1,at:Point=[Math.cos(a)*d,h*Math.sqrt(1-q*.9)+raise*(.6+rng()*.6),Math.sin(a)*d]
    if(raise>.03) g.blade([at[0],at[1]-raise-.03,at[2]],a,0,raise+.03,.012,tone,{steps:1})
    for(let j=0;j<5;j++) g.kite(at,j*tau/5+i,.04,.014,.034,petals)
  }
}

// ---------------------------------------------------------------- Pflanzen

const plants={
  // 0 Smaragdwald
  farn:(g,rng)=>fern(g,rng,ramp(0x0f4230,0x3f8f3a,0xc8ec6c)),
  sauerklee(g,rng) {
    for(let i=0;i<9;i++){
      const a=i*golden,r=.05+.27*Math.sqrt(i/9),[x,,z]=root(r,a),h=.09+.1*rng()
      g.blade([x,-.04,z],a,.03,h+.04,.014,leafy,{steps:1})
      g.bloom([x+Math.cos(a)*.03,h,z+Math.sin(a)*.03],.085,3,ramp(0x2a6a34,0x66b048,0xb6e070),{wide:.92,cup:.16,turn:rng()*tau,lean:[rng()*.4-.2,rng()*.4-.2]})
    }
    for(let i=0;i<3;i++){
      const {top,lean}=stem(g,.07,i*2.1,.07,.2+.05*i,leafy,{n:2,thick:.007})
      g.bloom(top,.055,5,ramp(0xd8a0c8,0xfff0fa,0xffffff),{lean,cup:.5})
    }
  },
  glocken(g) {
    rosette(g,6,.3,.3,.05,leafy,{pow:1.5})
    for(let i=0;i<3;i++){
      const a=i*golden+.4,{path}=stem(g,.04,a,.24+.04*i,.66-.11*i,ramp(0x2c5a34,0x5a6a7c,0x7a60a0),{sag:.34,n:5,pow:2.2})
      for(let j=0;j<4;j++){
        const p=path[2+Math.min(3,j)],s=1-.13*j,side=a+(j%2?.8:-.8),at:Point=[p[0]+Math.cos(side)*.04,p[1]-.012,p[2]+Math.sin(side)*.04]
        g.turned(at,[[.044*s,-.085*s,1],[.027*s,-.05*s,.6],[0,0,0]],ramp(0x3c2c94,0x6a62e0,0xb4b4ff),5)
      }
    }
  },
  steinpilz(g) {
    const cap=ramp(0xe0b070,0xa4562a,0x8a3c1e,0xc87a44),foot=ramp(0xb09a78,0xe8d8b4,0xfff4d8)
    toad(g,[0,-.06,0],.21,.15,cap,0xe8c47c,foot,{lean:[.06,.03]})
    toad(g,[.19,-.05,.08],.13,.095,cap,0xe8c47c,foot,{lean:[.2,.1],dome:.75})
    toad(g,[-.08,-.05,.17],.085,.07,cap,0xe8c47c,foot,{lean:[-.15,.2],dome:.85})
    for(let i=0;i<9;i++) g.kite(root(.2+.04*(i%3),i*golden,-.03),i*1.7,.08,.09,.04,ramp(0x2a5a2a,0x6a9c3a,0xc0da6a))
  },
  // 1 Aschengrat
  glutdistel(g) {
    const skin=ramp(0x1c1214,0x4c2a2a,0x9a5a40)
    for(let i=0;i<7;i++) g.blade(root(.02,i*golden),i*golden,.26-.012*i,.16+.02*i,.07,ramp(0x1c1214,0x5a2a24,0xe0683a),{leaf:true,fold:.9,sag:.3,steps:2})
    for(const [a,h,s] of [[.5,.62,1],[3,.44,.8]]){
      const {top,lean,path}=stem(g,.02,a,.12,h,skin,{thick:.016})
      for(let i=0;i<6;i++) g.kite(path[1+i%2],i*golden,.1*s,.05,.028,skin)
      g.turned(top,[[0,-.02,.2],[.052*s,.02*s,.4],[.056*s,.07*s,.6],[.03*s,.11*s,.8]],skin,6,lean)
      g.lit(1.1,()=>{for(let i=0;i<13;i++) g.kite(tilt(top,lean,0,.07*s,0),i*golden,(.035+.05*(i%3)/2)*s,.15*s-.03*(i%3)*s,.026*s,ramp(0xc02408,0xff6a1c,0xffd870))})
    }
  },
  aschenaloe(g) {g.lit(.75,()=>rosette(g,13,.36,.34,.1,ramp(0x1e1418,0x40242a,0x6a2a28,0xff6a2a),{steps:3,fold:.8}))},
  feuerlilie(g) {
    rosette(g,6,.26,.22,.04,ramp(0x2a1a14,0x6a4426,0xb8803a),{pow:1.4})
    for(const [a,h,s] of [[1,.55,1],[3.6,.38,.8]]){
      const {top,lean}=stem(g,.03,a,.1,h,ramp(0x2a1a14,0x6a3a22,0x8a3a1c),{thick:.014})
      g.lit(.42,()=>{
        g.bloom(top,.15*s,6,ramp(0x5a0c08,0xe8320c,0xffc23c),{lean,cup:1.05,pointed:true,wide:1.1})
        g.bloom(top,.1*s,5,ramp(0xa01808,0xff8a1c,0xfff0a0),{lean,cup:1.5,pointed:true,turn:.5})
      })
    }
  },
  kohlepilz(g) {
    const cap=ramp(0xff7a2a,0x3a2624,0x241a1c,0x54403c),foot=ramp(0x2a1c1c,0x6a4034,0xd06a34)
    for(const [x,z,h,r,u,v] of [[0,0,.25,.13,.05,.1],[.17,.06,.16,.09,.25,.05],[-.12,.12,.12,.075,-.2,.2],[.05,-.16,.09,.06,.1,-.3]])
      toad(g,[x,-.05,z],h,r,cap,0xff8a2c,foot,{lean:[u,v],under:1.2,dome:.5,sides:6})
  },
  // 2 Salzmeer
  salzblume(g,rng) {
    g.flex=0
    g.lit(.14,()=>{for(let i=0;i<9;i++){
      const a=i*golden,k=Math.sqrt(i/9)
      g.crystal(root(.11*k,a,-.04),[Math.cos(a)*k*.9,Math.sin(a)*k*.9],(.3-.15*k)*(.8+.4*rng()),.032,ramp(0xd89a9c,0xf8dcd4,0xffffff))
    }})
  },
  strandflieder(g) {
    rosette(g,7,.2,.1,.085,ramp(0x3c5a4c,0x7c9a78,0xc8d0a0))
    for(let i=0;i<3;i++){
      const a=i*golden,{top}=stem(g,.03,a,.1,.4+.07*i,ramp(0x4a6a50,0x8a8a78,0xa890b0),{thick:.009})
      for(let j=0;j<5;j++){
        const b=j*tau/5+i,r=.1+.03*(j%2),at:Point=[top[0]+Math.cos(b)*r,top[1]+.06,top[2]+Math.sin(b)*r]
        g.blade(top,b,r,.06,.01,ramp(0x8a8a78,0xa890b0),{steps:2,pow:1})
        for(let k=0;k<4;k++) g.kite(at,b+k*1.6,.045,.03,.035,ramp(0x8a50c0,0xc898f0,0xfff0ff))
      }
    }
  },
  strandhafer(g,rng) {
    for(let i=0;i<15;i++) g.blade(root(.02+.06*rng(),i*golden),i*golden,.2+.3*rng(),.6+.4*rng(),.026,ramp(0x7c8660,0xc4bc80,0xfff2c0),{sag:.32})
    for(let i=0;i<3;i++){
      const {path}=stem(g,.03,i*2+1,.14,.95-.1*i,straw,{thick:.008,n:4})
      candle(g,path,.66,9,.07,ramp(0xa88a50,0xe8cc8c,0xfff6d0),1.5)
    }
  },
  steinauge(g,rng) {
    g.flex=.1
    const skins=[ramp(0x7c6a5a,0xb8a488,0xe8d0b0),ramp(0x6a7468,0xa0ac8c,0xd8dcb8),ramp(0x8a5c5c,0xc89088,0xf0c8b8)]
    for(let i=0;i<6;i++){
      const a=i*golden,r=.2*Math.sqrt(i/6),[x,,z]=root(r,a),s=.05+.025*rng(),b=rng()*tau
      for(const k of [-1,1]) g.turned([x+Math.cos(b)*s*.72*k,-.02,z+Math.sin(b)*s*.72*k],[[s*.7,-.03,0],[s*.86,s*.7,.5],[s*.55,s*1.15,1],[0,s*1.1,.7]],skins[i%3],5)
    }
    g.bloom([.02,.075,.02],.1,11,ramp(0xff9ad0,0xffe0f4,0xffffff),{cup:.22,heart:ramp(0xd89a1c,0xffe070),wide:.8})
  },
  // 3 Reifgebirge
  schneegloeckchen(g) {
    for(let i=0;i<7;i++) g.blade(root(.04,i*golden),i*golden,.12,.26+.03*(i%3),.036,ramp(0x3a6a72,0x7ab0a4,0xe0f4ec),{sag:.1,steps:2})
    for(let i=0;i<4;i++){
      const a=i*golden+.5,{top}=stem(g,.03,a,.14,.42-.04*i,ramp(0x4a7a70,0x8abc9c),{sag:.3,n:4,pow:2.6,thick:.008})
      for(let j=0;j<5;j++) g.kite(top,j*tau/5,.034,-.1,.05,ramp(0xb4dcc0,0xf4ffff,0xffffff))
    }
  },
  eisblume(g) {
    g.flex=0
    const ice=ramp(0x3a86cc,0xa8e0ff,0xffffff)
    g.lit(.34,()=>{
      for(let i=0;i<8;i++) g.crystal([0,-.03,0],[Math.cos(i*tau/8)*.92,Math.sin(i*tau/8)*.92],.27-.05*(i%2),.03,ice)
      for(let i=0;i<5;i++) g.crystal([0,-.03,0],[Math.cos(i*tau/5+.3)*.5,Math.sin(i*tau/5+.3)*.5],.25,.026,ice)
      g.crystal([0,-.03,0],[0,0],.3,.032,ice)
    })
  },
  edelweiss(g) {
    rosette(g,6,.17,.12,.045,ramp(0x5a7c78,0xa0bcae,0xeef6ec))
    for(const [a,h,s] of [[0,.34,1],[2.2,.27,.86],[4.3,.2,.74]]){
      const {top,lean}=stem(g,.02,a,.12,h,ramp(0x6a8c84,0xc0d4c4),{thick:.01})
      g.bloom(top,.1*s,8,ramp(0xb8c8c0,0xf2f8f2,0xffffff),{lean,cup:.06,pointed:true,wide:1.1})
      g.bloom([top[0],top[1]+.012,top[2]],.062*s,6,ramp(0xd8dcc0,0xfffff8),{lean,cup:.2,pointed:true,turn:.4,heart:ramp(0xc89420,0xffe884),eye:.46})
    }
  },
  schneepolster:(g,rng)=>cushion(g,rng,ramp(0x2c5a66,0x7aa8a4,0xf4ffff),ramp(0xc04a90,0xff9ad0,0xffe4f4),.27,.15,9),
  // 4 Sternensteppe
  sternlilie(g) {
    for(let i=0;i<8;i++) g.blade(root(.03,i*golden),i*golden,.24,.36,.035,ramp(0x1c1450,0x4a3aa8,0x9a86ff),{sag:.35,steps:2})
    for(const [a,h,s] of [[.4,.62,1],[3.2,.44,.78]]){
      const {top,lean}=stem(g,.02,a,.14,h,ramp(0x1c1450,0x4a3aa8,0x7a60e0))
      g.lit(.85,()=>g.bloom(top,.17*s,6,ramp(0x6a30e0,0xb490ff,0xffffff),{lean,cup:.22,pointed:true,wide:.78,heart:ramp(0xffc850,0xfff8c0),eye:.2}))
    }
  },
  mondkugel(g) {
    for(let i=0;i<6;i++) g.blade(root(.03,i*golden),i*golden,.3,.24,.05,ramp(0x1a1a58,0x3c4aa0,0x8a9cf0),{sag:.5,steps:2})
    for(const [a,h,s] of [[0,.86,1],[2.3,.62,.8],[4.4,.42,.62]]){
      const {top}=stem(g,.02,a,.1,h,ramp(0x24205c,0x5a50b0,0x8a78e0),{thick:.011})
      g.lit(.7,()=>{for(let i=0;i<24;i++){
        const y=1-(i+.5)/12,q=Math.sqrt(1-y*y)
        g.kite([top[0],top[1]+.05*s,top[2]],i*golden,q*.1*s,y*.1*s,.042*s,ramp(0x5a4ad0,0xa0c0ff,0xffffff))
      }})
    }
  },
  nebelspirale(g) {
    for(let i=0;i<4;i++){
      const a=i*golden,h=.62-.1*i,u=Math.cos(a),v=Math.sin(a)
      const path=Array.from({length:13},(_,j):Point=>{
        const t=j/12,s=Math.max(0,(t-.4)/.6),w=s*8.4,r=.12*(1-.72*s)
        const out=.05+.12*Math.min(1,t/.4)**1.6+(s?r*Math.sin(w)+.02*s:0),y=h*Math.min(1,t/.4)-(s?.12-r*Math.cos(w):0)
        return [u*out,y-.05,v*out]
      })
      g.lit(.5,()=>g.stalk(path,.02,.007,ramp(0x221a60,0x3a6ab0,0x5ae0d8,0xffb8f4)))
    }
    for(let i=0;i<6;i++) g.kite(root(.03,i),i*golden,.2,.1,.05,ramp(0x1c1450,0x4a3aa8,0x8a78e0))
  },
  kometenschweif(g) {
    for(let i=0;i<4;i++){
      const {path}=stem(g,.03,i*golden,.4,.72-.08*i,ramp(0x1c1450,0x4a3a9a,0x8060d8),{sag:.45,n:6,pow:1.9,thick:.009})
      g.lit(1,()=>path.slice(2).forEach(([x,y,z],j)=>g.bead([x,y-.02,z],.014+.0055*j,ramp(0xb060ff,0xffb0f0,0xfff4d8))))
    }
    for(let i=0;i<5;i++) g.blade(root(.03,i*golden),i*golden+1,.24,.24,.03,ramp(0x1c1450,0x4a3aa8,0x9a86ff),{sag:.4,steps:2})
  },
  // 5 Sonnenweiden und Blütenpass
  mohn(g) {
    for(let i=0;i<7;i++) g.blade(root(.03,i*golden),i*golden,.2,.2,.04,leafy,{leaf:true,sag:.35,steps:2})
    for(const [a,h,s] of [[.3,.58,1],[2.5,.44,.86],[4.5,.34,.72]]){
      const {top,lean}=stem(g,.03,a,.12,h,ramp(0x3a6a30,0x7a9a48),{thick:.009})
      const tone=ramp(0x40080c,0xe42a14,0xff7a48)
      g.bloom(top,.125*s,4,tone,{lean,cup:.5,wide:1.5})
      g.bloom([top[0],top[1]+.01,top[2]],.1*s,4,tone,{lean,cup:.72,wide:1.4,turn:.8,heart:ramp(0x1c1018,0x4a5a30),eye:.24})
    }
  },
  kornblume(g) {
    for(let i=0;i<8;i++) g.blade(root(.03,i*golden),i*golden,.14,.34,.018,ramp(0x3a6244,0x7a9c70,0xc4d4a0),{steps:2})
    for(const [a,h,s] of [[.8,.6,1],[2.9,.48,.9],[5,.36,.78]]){
      const {top,lean}=stem(g,.02,a,.12,h,ramp(0x3a6244,0x7a9c70),{thick:.008})
      g.turned(top,[[0,-.03,0],[.022*s,0,.5],[.016*s,.03,1]],ramp(0x3a5a30,0x8a9c58),5,lean)
      for(let i=0;i<9;i++) g.kite(tilt(top,lean,0,.02,0),i*tau/9,.105*s,.04*s,.055*s,ramp(0x1c2ca8,0x3a68f4,0x9ac0ff),.6)
      for(let i=0;i<7;i++) g.kite(tilt(top,lean,0,.025,0),i*tau/7+.3,.04*s,.07*s,.022*s,ramp(0x4a1c90,0x8a40e0,0xe0a0ff))
    }
  },
  sonnenhut(g) {
    rosette(g,6,.28,.2,.11,leafy)
    for(const [a,h,s] of [[.2,.84,1],[2.8,.58,.82]]){
      const {top,lean,path}=stem(g,.03,a,.12,h,ramp(0x3a5a28,0x7c9440),{thick:.014})
      g.kite(path[1],a+1,.16,.08,.06,leafy);g.kite(path[2],a-1.6,.12,.07,.05,leafy)
      g.bloom(top,.17*s,11,ramp(0xc86a08,0xffb81c,0xffec70),{lean,cup:-.34,wide:.92})
      g.turned(top,[[.062*s,-.012,0],[.06*s,.03*s,.4],[.036*s,.066*s,.75],[0,.076*s,1]],ramp(0x2c140c,0x6a2c14,0xd07a20),7,lean)
    }
  },
  schafgarbe(g) {
    rosette(g,7,.2,.22,.04,ramp(0x2c5434,0x5c8a48,0xa4c070),{pow:1.5})
    for(let i=0;i<3;i++){
      const a=i*golden,{top}=stem(g,.03,a,.1,.58-.09*i,ramp(0x3c6238,0x84985c),{thick:.011})
      for(let j=0;j<10;j++){
        const b=j*golden,r=.026*Math.sqrt(j)*1.18
        g.turned([top[0]+Math.cos(b)*r,top[1]+.02-r*r*2,top[2]+Math.sin(b)*r],[[0,-.03,0],[.026,0,.7],[0,.016,1]],i===1?ramp(0x8a8a50,0xf4d448,0xfff4a0):ramp(0x8a9a70,0xf4ecd8,0xffffff),5)
      }
    }
  },
  hafer(g) {
    for(let i=0;i<7;i++) g.blade(root(.03,i*golden),i*golden,.26,.5,.03,ramp(0x6a7c2c,0xc0ac48,0xffe89c),{sag:.35})
    for(let i=0;i<4;i++){
      const a=i*golden+.6,{path}=stem(g,.03,a,.3,.98-.1*i,straw,{sag:.22,n:5,pow:2.1,thick:.008})
      candle(g,path,.5,11,.085,ramp(0xb87a24,0xf0bc54,0xfff4c4),-.5)
    }
  },
  // 6 Nebelmoor und Seeufer
  rohrkolben(g) {
    for(let i=0;i<8;i++) g.blade(root(.05,i*golden),i*golden,.2,.72+.09*(i%4),.046,ramp(0x1c4a34,0x4a8a50,0xb0cc7a),{sag:.06})
    for(let i=0;i<3;i++){
      const {top,lean}=stem(g,.06,i*golden+1,.08,1.02-.16*i,ramp(0x3c5c34,0x8a9850),{thick:.013})
      g.turned(top,[[.01,-.01,0],[.034,.02,.4],[.036,.2,.7],[.008,.235,1]],ramp(0x4a2414,0x7c4220,0xb8733c),6,lean)
      g.blade(tilt(top,lean,0,.22,0),0,.01,.12,.014,straw,{steps:1})
    }
  },
  wollgras(g,rng) {
    for(let i=0;i<9;i++) g.blade(root(.03,i*golden),i*golden,.16,.36+.12*rng(),.016,ramp(0x2c4c34,0x6a8a54,0xc4b880),{steps:2})
    for(let i=0;i<6;i++){
      const {top}=stem(g,.04,i*golden+.5,.18,.44+.16*rng(),ramp(0x3c5a3a,0x9c9c6a),{sag:.1,n:2,thick:.007})
      for(let j=0;j<10;j++) g.kite([top[0],top[1]+.01,top[2]],j*golden,.034+.026*(j%3),.062-.034*(j%4),.048,ramp(0xc8c8b0,0xfafaf0,0xffffff),.5)
    }
  },
  sonnentau(g) {
    for(let i=0;i<9;i++){
      const a=i*golden,r=.11+.08*(i%3)/2,y=.02+.045*(i%4),at:Point=[Math.cos(a)*r,y,Math.sin(a)*r]
      g.blade([0,-.04,0],a,r,y+.04,.02,ramp(0x3c5a2c,0x9a8c3c,0xd0503c),{steps:2,pow:1})
      g.turned(at,[[.036,0,0],[.03,.016,.6],[0,.022,1]],ramp(0x7a1c24,0xd83c3c,0xff8a6a),5)
      g.lit(.9,()=>{for(let j=0;j<6;j++) g.kite(at,j*tau/6+i,.052,.036,.013,ramp(0xc02c3c,0xff7a7a,0xffe8c8))})
    }
    const {top,lean}=stem(g,0,.6,.05,.3,ramp(0x7a3c2c,0xb07050),{thick:.006})
    g.bloom(top,.045,5,ramp(0xe8b0c0,0xffffff),{lean,cup:.4})
  },
  irrlicht(g) {
    const cap=ramp(0x8affd0,0x1c8a8c,0x2aa89c,0x9affe0),foot=ramp(0x5a9a8c,0xb0e8d0,0xf0fff0)
    for(const [x,z,h,r,u,v] of [[0,0,.3,.085,.1,0],[.13,.06,.21,.065,.2,.1],[-.09,.1,.16,.055,-.2,.2],[.04,-.14,.12,.045,0,-.3],[-.14,-.05,.09,.036,-.3,-.1]])
      toad(g,[x,-.05,z],h,r,cap,0xa0ffd8,foot,{lean:[u,v],dome:.95,glow:.75,under:1.2,sides:6})
  },
  dotterblume(g) {
    for(let i=0;i<8;i++) g.blade(root(.03,i*golden),i*golden,.22,.14+.02*i,.17,ramp(0x174a30,0x3c8a44,0x8ac85a),{leaf:true,fold:.35,sag:.3,steps:3,pow:1})
    for(const [a,h,s] of [[0,.3,1],[2.1,.25,.9],[4.2,.2,.8]]){
      const {top,lean}=stem(g,.04,a,.14,h,leafy,{thick:.011})
      g.bloom(top,.085*s,6,ramp(0xd08a00,0xffd21c,0xfff47a),{lean,cup:.42,wide:1.15,heart:ramp(0xb07a08,0xffec6a)})
    }
  },
  // 7 Korallenschlucht
  anemone(g,rng) {
    const flesh=ramp(0x8a2a5c,0xe8608a,0xffb0a8)
    g.turned([0,-.06,0],[[.1,0,0],[.08,.1,.4],[.115,.2,.8],[.07,.19,.3]],flesh,8)
    g.lit(.4,()=>{for(let i=0;i<24;i++){
      const a=i*golden,q=i/24
      g.blade([Math.cos(a)*.09*(1-.5*q),.13,Math.sin(a)*.09*(1-.5*q)],a,.2-.13*q,.12+.16*q,.034,ramp(0xd04a80,0xff9aa0,0xfffbd0),{sag:.35,steps:2,curl:.5*(rng()-.5),pow:1.2})
    }})
  },
  seefaecher(g,rng) {
    g.flex=.35
    const tone=ramp(0x7a1c50,0xe0407a,0xffa05a,0xfff0b0)
    function grow(p:Point,a:number,length:number,r:number,n:number,turn:number,t:number) {
      const q:Point=[p[0]+Math.sin(a)*length*Math.cos(turn),p[1]+Math.cos(a)*length,p[2]+Math.sin(a)*length*Math.sin(turn)+(rng()-.5)*.02]
      g.stalk([p,q],r,r*.75,c=>tone(t+c*.2))
      if(n) for(const s of [-1,1]) grow(q,a+s*(.34+.16*rng()),length*(.76+.14*rng()),r*.72,n-1,turn,t+.2)
    }
    grow([0,-.06,0],0,.17,.024,4,.2,0)
    grow([.06,-.06,.12],.2,.11,.017,3,1.5,.1)
  },
  roehrenwurm(g) {
    for(let i=0;i<6;i++){
      const a=i*golden,h=.4-.045*i,path=arc(root(.035+.02*i,a),a,.09,h,2,0,1.5),top=path[2],crown=i%3===0?ramp(0x9a1c3c,0xff4a5a,0xffe0c0):i%3===1?ramp(0x1c6a8a,0x3ad0d0,0xe8fff0):ramp(0xb05a1c,0xffa83c,0xfff4c0)
      g.flex=.2
      g.stalk(path,.02,.028,ramp(0x8a6a60,0xd0b098,0xffecd8),5)
      g.flex=.8
      g.lit(.35,()=>{for(let j=0;j<10;j++) g.kite(top,j*tau/10,.07-.02*(j%2),.055+.03*(j%2),.028,crown)})
    }
  },
  seeigel(g) {
    g.flex=0
    g.turned([0,0,0],[[0,-.05,0],[.09,-.02,.2],[.1,.04,.4],[.06,.1,.6],[0,.12,.7]],ramp(0x1c0c30,0x4a2070,0x8a4ab0),8)
    for(let i=0;i<40;i++){
      const y=1-(i+.5)/30,q=Math.sqrt(Math.max(0,1-y*y)),l=.2+.05*(i%3)
      g.kite([0,.035,0],i*golden,q*l,y*l,.018,ramp(0x2c1048,0x7a3ab8,0xffb8f0),0)
    }
  },
  // 8 Donnerhochland
  heide(g,rng) {
    for(let i=0;i<9;i++){
      const a=i*golden,{path}=stem(g,.05*Math.sqrt(i),a,.16+.12*rng(),.3+.2*rng(),ramp(0x2c2a4c,0x5a5a6a,0x7a70a0),{n:2,thick:.008})
      candle(g,path,.25,12,.055,i%3?ramp(0x5a2a9a,0xb06ae8,0xffc8ff):ramp(0x8a3a8a,0xf08ad8,0xffe8ff),-.3)
    }
  },
  blitzdistel(g) {
    const steel=ramp(0x1c2450,0x4a64a8,0xc0e0ff)
    for(let i=0;i<8;i++) g.blade(root(.02,i*golden),i*golden,.26-.014*i,.12+.03*i,.065,steel,{leaf:true,fold:1,sag:.3,steps:2})
    for(const [a,h,s] of [[.6,.74,1],[2.8,.52,.8],[4.6,.36,.62]]){
      const {top,lean}=stem(g,.02,a,.14,h,steel,{thick:.012}),core=tilt(top,lean,0,.03*s,0)
      for(let i=0;i<8;i++) g.kite(top,i*tau/8,.12*s,-.02*s,.03*s,steel)
      g.turned(top,[[0,-.015,0],[.046*s,.02*s,.4],[.038*s,.07*s,.7],[0,.09*s,1]],ramp(0x1c2058,0x3a50b0,0x7ab0ff),6,lean)
      g.lit(1.2,()=>{for(let i=0;i<16;i++){
        const y=1-(i+.5)/13,q=Math.sqrt(Math.max(0,1-y*y))
        g.kite(core,i*golden,q*.11*s,y*.11*s+.02,.014*s,ramp(0x3a6aff,0x8ad0ff,0xffffff),0)
      }})
    }
  },
  sturmhut(g) {
    for(let i=0;i<5;i++){
      const {top}=stem(g,.02,i*golden,.2,.2+.03*i,leafy,{n:2,thick:.007})
      g.bloom(top,.1,5,ramp(0x1c3c44,0x3c7a68,0x8ab88c),{pointed:true,cup:-.1,wide:.7,turn:i})
    }
    for(const [a,h,s] of [[0,.95,1],[2.4,.7,.8]]){
      const {path}=stem(g,.02,a,.1,h,ramp(0x2c4c50,0x4a5a80),{n:4,thick:.012})
      candle(g,path,.45,20,.095*s,ramp(0x1c1c80,0x4a50e0,0xb0b8ff),.75)
    }
  },
  steinbrech:(g,rng)=>cushion(g,rng,ramp(0x3a2440,0x6a5c80,0xd09ab0),ramp(0xc8b0e8,0xfaf4ff,0xffffff),.24,.1,8,.11),
  // 9 Schattenblüte
  spinnenlilie(g) {
    for(let i=0;i<7;i++) g.blade(root(.03,i*golden),i*golden,.22,.3,.028,ramp(0x180a2c,0x40206a,0x8a4ac0),{sag:.4,steps:2})
    for(const [a,h,s] of [[.4,.74,1],[3.1,.52,.8]]){
      const {top}=stem(g,.02,a,.08,h,ramp(0x200c34,0x5a1c5c,0xa02c70),{thick:.011}),tone=ramp(0x7a0840,0xff2a7c,0xffa8d4)
      g.lit(.6,()=>{
        for(let i=0;i<7;i++) g.blade(top,i*tau/7,.17*s,.16*s,.036*s,tone,{sag:1.15,pow:1,curl:.25})
        for(let i=0;i<8;i++) g.blade(top,i*tau/8+.4,.24*s,.2*s,.009,ramp(0xff2a7c,0xff9ad0,0xfff4c0),{pow:.75,steps:3})
      })
    }
  },
  nachtkelch(g) {
    rosette(g,7,.28,.16,.13,ramp(0x180a30,0x3c2068,0x8a50c8),{fold:.35})
    for(const [a,h,s] of [[.2,.5,1],[2.4,.36,.84],[4.5,.25,.7]]){
      const {top,lean}=stem(g,.02,a,.16,h,ramp(0x1c0c30,0x4a2470,0x70409a),{sag:.1})
      g.turned(top,[[.008,-.01,0],[.024*s,.06*s,.35],[.04*s,.13*s,.65],[.1*s,.19*s,1]],ramp(0x241048,0x5a2c9c,0x9a60e8,0xe8b8ff),8,lean)
      g.lit(1.2,()=>g.turned(top,[[.094*s,.188*s,.35],[.034*s,.13*s,.8],[0,.07*s,1]],ramp(0xb060ff,0xff8af0,0xfff0c8),8,lean))
    }
  },
  dornranke(g) {
    for(let i=0;i<4;i++){
      const a=i*golden,{path}=stem(g,.04,a,.62-.06*i,.95-.1*i,ramp(0x140818,0x3c1a40,0x7a3068),{sag:.8,n:7,pow:1.2,thick:.02})
      for(let j=1;j<7;j++) for(const s of [-1,1]) g.kite(path[j],a+s*1.3+j,.06,.05,.016,ramp(0x2a1030,0x8a3a78,0xffa0d8),0)
      const p=path[4]
      for(let j=0;j<5;j++) g.kite([p[0],p[1]+.02,p[2]],j*tau/5,.06,.035,.05,ramp(0xa01c70,0xff5ab0,0xffd0ec))
    }
  },
  blutfarn:(g,rng)=>{g.lit(.22,()=>fern(g,rng,ramp(0x1c0a2e,0x5a1c68,0xd83a94,0xffa0d0)))},
  // 10 und 11 Blütenpass, Seeufer
  wiesenfarn:(g,rng)=>fern(g,rng,ramp(0x1a5a3c,0x5aa844,0xd8f07c),6,.58),
  margerite(g) {
    rosette(g,6,.16,.14,.05,leafy)
    for(const [a,h,s] of [[.2,.48,1],[2.3,.37,.9],[4.4,.27,.78]]){
      const {top,lean}=stem(g,.03,a,.13,h,ramp(0x3c6a30,0x86a850),{thick:.009})
      g.bloom(top,.1*s,13,ramp(0xd8d4c0,0xfffdf4,0xffffff),{lean,cup:.05,wide:.9,heart:ramp(0xc87a08,0xffc81c,0xfff08a),eye:.32})
    }
  },
  sternbluete(g) {
    rosette(g,7,.2,.14,.05,ramp(0x1f5040,0x5c9a5c,0xb8d88c))
    for(const [a,h,s] of [[0,.44,1],[2.5,.33,.84],[4.4,.23,.7]]){
      const {top,lean}=stem(g,.02,a,.12,h,ramp(0x3c6a44,0x9a8a78),{thick:.009})
      g.bloom(top,.1*s,5,ramp(0xb8206a,0xff78b4,0xffd4e8),{lean,cup:.24,pointed:true,wide:1.1})
      g.bloom([top[0],top[1]+.008,top[2]],.06*s,5,ramp(0xd03a7c,0xffb0d0,0xfff0f6),{lean,cup:.5,pointed:true,turn:.6,heart:ramp(0xe0a030,0xfff0a0),eye:.34})
    }
  },
  lupine(g) {
    for(let i=0;i<5;i++){
      const {top}=stem(g,.02,i*golden,.2,.18+.04*i,leafy,{n:2,thick:.007})
      g.bloom(top,.1,7,ramp(0x2a5c3c,0x5c9c58,0xb0d484),{pointed:true,cup:.2,wide:.8,turn:i})
    }
    for(const [a,h,s,c] of [[0,.9,1,0],[2.3,.7,.86,1],[4.3,.52,.74,0]]){
      const {path}=stem(g,.02,a,.1,h,ramp(0x3c6a44,0x6a6a90),{n:4,thick:.012})
      candle(g,path,.42,21,.085*s,c?ramp(0xa03c9c,0xf08ad0,0xfff0fa):ramp(0x3c2ca8,0x8070f0,0xf0d8ff),.5)
    }
  },
  iris(g) {
    for(let i=0;i<8;i++) g.blade(root(.04,i*golden),i*golden,.14,.5+.04*(i%3),.045,ramp(0x1f5640,0x58986a,0xbcdca0),{sag:.08,steps:2})
    for(const [a,h,s] of [[.5,.62,1],[3.2,.46,.84]]){
      const {top}=stem(g,.03,a,.1,h,ramp(0x2c6244,0x7aa068)),tone=ramp(0xffe070,0x4a5ae8,0xa8c0ff)
      for(let i=0;i<3;i++){
        g.blade(top,i*tau/3,.14*s,.07*s,.1*s,tone,{leaf:true,fold:.3,sag:1.9,steps:3,pow:.9})
        g.blade(top,i*tau/3+1.05,.06*s,.15*s,.075*s,ramp(0x3c3cc0,0x8a98ff,0xe8eeff),{leaf:true,fold:.5,steps:2,pow:1.6})
      }
    }
  }
} satisfies Record<string,(g:Herb,rng:Dice)=>void>

export type Plant=keyof typeof plants

// ---------------------------------------------------------------- Gräser

type Turf={tone:Ramp,n:number,reach:number,rise:number,width:number,sag?:number,curl?:number,ears?:number,fleshy?:number}
/** Grasform je Biom 0..9, dann Blütenpass und Seeufer. */
const turfs:Turf[]=[
  {tone:ramp(0x1f4f2c,0x5a9a3e,0xc2e472),n:13,reach:.42,rise:.66,width:.042,sag:.5},
  {tone:ramp(0x241416,0x7a2e1c,0xff8a3c),n:12,reach:.17,rise:.34,width:.034},
  {tone:ramp(0x6a8458,0xb8c484,0xf4c8b0),n:6,reach:.12,rise:.3,width:.019,fleshy:.7},
  {tone:ramp(0x5f87a8,0xb4d4ea,0xffffff),n:13,reach:.2,rise:.32,width:.033,sag:.1},
  {tone:ramp(0x2c2268,0x8a6ae0,0xf2e2ff),n:13,reach:.46,rise:.78,width:.03,sag:.42,curl:.5},
  {tone:ramp(0x7c8a26,0xc8b63c,0xffe88a),n:11,reach:.28,rise:.66,width:.034,sag:.25,ears:3},
  {tone:ramp(0x24402e,0x5c8c4a,0xb4c07a),n:13,reach:.18,rise:.82,width:.024,sag:.05},
  {tone:ramp(0xa03c5a,0xf08a70,0xfff0c0),n:6,reach:.16,rise:.28,width:.02,fleshy:1.35},
  {tone:ramp(0x2c3264,0x7078b8,0xd2d4ff),n:13,reach:.5,rise:.42,width:.034,sag:.55},
  {tone:ramp(0x2a1038,0x82309a,0xff70c8),n:12,reach:.34,rise:.5,width:.044,sag:.55,curl:1.9},
  {tone:ramp(0x2f5a2c,0x84b848,0xf0f29a),n:15,reach:.3,rise:.6,width:.038,sag:.25},
  {tone:ramp(0x2c5a3a,0x6aa85c,0xd0ec9c),n:14,reach:.26,rise:.72,width:.036,sag:.15}
]
/** Grundfarbe je Wuchsort. turf() und tuft() tragen nur Abweichungen davon, die Instanzfarbe bringt den Ton. */
export const tints=turfs.map(t=>t.tone(.66))

function cached<K>(make:(key:K)=>T.BufferGeometry) {
  const known=new Map<K,T.BufferGeometry>()
  return (key:K)=>{
    let g=known.get(key)
    if(!g) known.set(key,g=make(key))
    return g
  }
}

/** Grasbüschel mit eigener Form. Als Instanzfarbe gehört `tints[b]` dazu. */
export const turf=cached((b:number)=>{
  const g=new Herb(),rng=random(b*311+29),{tone,n,reach,rise,width,sag=0,curl=0,ears=0,fleshy}=turfs[b],base=tints[b]
  const own:Ramp=t=>{const c=tone(t);return c.setRGB(c.r/base.r,c.g/base.g,c.b/base.b)}
  for(let i=0;i<n;i++){
    const a=i*golden+rng()*.5,k=.7+rng()*.55,at=root(.03+.2*Math.sqrt(i/n),a,-.09)
    if(!fleshy) {g.blade(at,a,reach*k,rise*(1.25-.45*k)+.09,width*(.8+.4*rng()),own,{sag,curl,steps:sag>.4?3:2});continue}
    // Fleischige Triebe: Queller im Salz, Korallengras in der Schlucht.
    const path=arc(at,a,reach*k,rise*k+.09,2,0,1.4)
    g.stalk(path,width,width*fleshy,own)
    g.kite(path[1],a+1.2,.06,.09,.03,own,0);g.kite(path[1],a-1.4,.05,.07,.03,own,0)
  }
  for(let i=0;i<ears;i++){
    const path=arc(root(.08,i*golden+1,-.09),i*golden+1,.16,.86-.08*i,3,.12,1.9)
    g.blade(path[0],i*golden+1,.16,.86-.08*i,.014,own,{sag:.12,pow:1.9})
    candle(g,path,.7,6,.07,own,1.4)
  }
  return g.geometry()
})
/** Blume, Pilz oder Polster. Farben stehen fertig in den Eckpunkten. */
export const bloomOf=cached((kind:Plant)=>{
  const g=new Herb()
  plants[kind](g,random(kind.length*97+kind.charCodeAt(0)))
  return g.geometry()
})

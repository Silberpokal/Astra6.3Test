import * as T from 'three/webgpu'
import { attribute, cameraPosition, cos, dot, mix as blend, normalWorld, positionLocal, positionWorld, reflect, sin, smoothstep, uniform, vec3, vertexColor } from 'three/tsl'
import { arms } from './arms'
import { type Gesture, swingAim, tip, windBlue } from './choreography'
import { clamp, mix, smooth, tau, type Point, type Tint } from './geometry'
import { clock, sample, sun } from './weather'

const gold=0xf2b84a,brass=0xb8782c,pearl=0xfff3d6,ink=0x241a35,steel=0xd7e4f2
const {sin:sn,cos:cs,PI}=Math
const rgb=new T.Color()

type Trait={glow?:number,metal?:number}
type Path=(u:number)=>Point
/** Baut glatte Flächen mit drei Eigenschaften je Punkt: Leuchten, Metall, Faltwinkel. */
class Forge {
  pos:number[]=[]
  col:number[]=[]
  trait:number[]=[]
  idx:number[]=[]
  /** Faltwinkel für alles, was danach entsteht (Fächer). */
  fold=0

  sheet(n:number,m:number,point:(u:number,v:number)=>Point,color:Tint|((u:number,v:number)=>Tint),{glow=0,metal=0}:Trait={}) {
    const start=this.pos.length/3
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) {
      const u=i/n,v=j/m
      this.pos.push(...point(u,v))
      rgb.set(typeof color==='function'?color(u,v):color)
      this.col.push(rgb.r,rgb.g,rgb.b)
      this.trait.push(glow,metal,this.fold)
      if(i<n && j<m) {
        const a=start+j*(n+1)+i
        this.idx.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)
      }
    }
  }
  tube(path:Path,n:number,radius:(u:number)=>number,color:Tint|((u:number,v:number)=>Tint),trait:Trait={},sides=10,flat=1) {
    const a=new T.Vector3(),b=new T.Vector3(),along=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),ref=new T.Vector3()
    const frames=Array.from({length:n+1},(_,i)=>{
      const u=i/n
      a.set(...path(Math.max(0,u-.01)));b.set(...path(Math.min(1,u+.01)))
      along.subVectors(b,a).normalize()
      ref.set(0,0,1)
      if(Math.abs(along.z)>.9) ref.set(1,0,0)
      side.crossVectors(along,ref).normalize()
      up.crossVectors(side,along)
      return {c:path(u),s:side.toArray() as Point,u:up.toArray() as Point,r:radius(u)}
    })
    this.sheet(sides,n,(u,v)=>{
      const f=frames[Math.round(v*n)],x=cs(u*tau)*f.r,y=sn(u*tau)*f.r*flat
      return [f.c[0]+f.s[0]*x+f.u[0]*y,f.c[1]+f.s[1]*x+f.u[1]*y,f.c[2]+f.s[2]*x+f.u[2]*y]
    },typeof color==='function'?(u,v)=>color(v,u):color,trait)
  }
  /** Gedrehter Körper um die Hochachse: Paare aus Höhe und Radius. */
  turned(profile:readonly (readonly [number,number])[],color:Tint,trait:Trait={},sides=18,x=0,z=0) {
    for(let j=0;j<profile.length-1;j++) this.sheet(sides,1,(u,v)=>{
      const [y,r]=profile[j+Math.round(v)]
      return [x+cs(-u*tau)*r,y,z+sn(-u*tau)*r]
    },color,trait)
  }
  orb(x:number,y:number,z:number,w:number,h:number,d:number,color:Tint,trait:Trait={},n=14) {
    this.sheet(n,Math.ceil(n*.6),(u,v)=>[x+w*sn(v*PI)*cs(-u*tau),y-h*cs(v*PI),z+d*sn(v*PI)*sn(-u*tau)],color,trait)
  }
  /** Geschliffener Stein: flache Seiten, zwei Spitzen. */
  gem(x:number,y:number,z:number,r:number,up:number,down:number,color:Tint,trait:Trait={glow:1},sides=6,lean=0) {
    for(let i=0;i<sides;i++) {
      const p=(k:number,h:number):Point=>[x+r*cs(k*tau/sides)+lean*h,y+h,z+r*sn(k*tau/sides)]
      const shade=.72+.28*sn(i*2.1),tint=rgb.set(color).multiplyScalar(shade).getHex()
      this.sheet(1,1,(u,v)=>v?[x+lean*up,y+up,z]:p(i+1-u,up*.12),tint,trait)
      this.sheet(1,1,(u,v)=>v?[x-lean*down,y-down,z]:p(i+u,up*.12),rgb.set(tint).multiplyScalar(.75).getHex(),trait)
    }
  }
  ring(x:number,y:number,z:number,r:number,w:number,color:Tint,trait:Trait={metal:1},axis:'x'|'y'|'z'='z',n=26) {
    this.tube(u=>{
      const a=u*tau,p=r*cs(a),q=r*sn(a)
      return axis==='z'?[x+p,y+q,z]:axis==='y'?[x+p,y,z+q]:[x,y+p,z+q]
    },n,()=>w,color,trait,7)
  }
  /** Klinge mit Rücken, Hohlkehle und heller Schneide in Richtung +x des Verlaufs. */
  blade(path:Path,n:number,width:(u:number)=>number,thick:number,tint:{flat:Tint,edge:Tint,spine:Tint,core?:Tint},edgeGlow=.5) {
    const a=new T.Vector3(),b=new T.Vector3()
    const frames=Array.from({length:n+1},(_,i)=>{
      const u=i/n
      a.set(...path(Math.max(0,u-.02)));b.set(...path(Math.min(1,u+.02))).sub(a).normalize()
      return {c:path(u),x:b.y,y:-b.x,w:width(u)}
    })
    const face=(p:number,pz:number,q:number,qz:number,color:Tint,trait:Trait)=>this.sheet(1,n,(u,v)=>{
      const f=frames[Math.round(v*n)],k=mix(p,q,u)*f.w,z=mix(pz,qz,u)*thick*Math.min(1,f.w*14)
      return [f.c[0]+f.x*k,f.c[1]+f.y*k,f.c[2]+z]
    },color,trait)
    const metal={metal:1},shine={metal:.6,glow:edgeGlow}
    for(const s of [1,-1]) {
      face(-1,0,-.42,s,tint.spine,metal)
      face(-.42,s,.06,s*.62,tint.core??tint.flat,{metal:.8,glow:tint.core===undefined?0:1})
      face(.06,s*.62,.5,s*.8,tint.flat,metal)
      face(.5,s*.8,1,0,tint.edge,shine)
    }
  }
  /** Griff mit gekreuzter Wicklung. */
  grip(from:number,to:number,r:number,base:Tint,wrap:Tint,turns=5) {
    this.turned([[from,r*.92],[mix(from,to,.5),r*1.06],[to,r*.95]],base)
    for(const s of [-1,1]) this.tube(u=>{
      const a=s*u*tau*turns
      return [cs(a)*r*1.08,mix(from,to,u),sn(a)*r*1.08]
    },turns*10,()=>r*.2,wrap,{},5)
  }
  tassel(x:number,y:number,z:number,length:number,color:Tint) {
    for(let i=0;i<5;i++) {
      const a=i*tau/5
      this.tube(u=>[x+.03*cs(a)*u+.05*sn(u*4+i),y-length*u,z+.03*sn(a)*u+.04*u*u],7,u=>.012*(1-.5*u),color,{},5)
    }
    this.orb(x,y,z,.028,.034,.028,gold,{metal:1},10)
  }
  feather(x:number,y:number,z:number,angle:number,length:number,width:number,color:Tint,trait:Trait={}) {
    const dx=cs(angle),dy=sn(angle)
    for(const s of [-1,1]) this.sheet(2,9,(u,v)=>{
      const w=width*sn(PI*Math.min(1,.12+v*.9))**.8*(u*2-1),bow=.16*length*v*v
      return [x+dx*length*v-dy*(w+bow),y+dy*length*v+dx*(w+bow),z+s*(.014*(1-Math.abs(u*2-1))+.002)]
    },(_,v)=>rgb.set(color).lerp(new T.Color(0xffffff),v*.35).getHex(),trait)
  }
  geometry() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    g.setAttribute('aTrait',new T.Float32BufferAttribute(this.trait,3))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    return g
  }
}

// ---------------------------------------------------------------------- Formen
// Hand im Ursprung, Klinge nach +y, Schneide nach +x, Flachseite ±z.

function fist(f:Forge) {
  const red=0xc22a35,c=arms[0].light
  f.turned([[.3,.142],[.29,.15],[.17,.128],[.05,.112],[-.02,.104]],red)
  for(const y of [.28,.06]) f.ring(0,y,0,y>.1?.148:.117,.014,gold,{metal:1},'y')
  for(let i=0;i<6;i++) {
    const a=i*tau/6+.3
    f.sheet(4,6,(u,v)=>{
      const b=a+(u-.5)*.95*sn(PI*Math.min(1,.2+v*.8)),r=.142+.1*v*v+.012*sn(u*PI)
      return [cs(b)*r,.27+.17*v,sn(b)*r]
    },(_,v)=>rgb.set(red).lerp(new T.Color(0xffa25e),v).getHex(),{glow:.12})
  }
  // Handrücken und Knöchel zeigen in Schlagrichtung (−y).
  f.orb(0,-.015,0,.102,.088,.096,ink)
  f.sheet(12,4,(u,v)=>{
    const a=u*tau,r=.104*(1-v*.35)
    return [cs(-a)*r,-.03-.07*v,sn(-a)*r]
  },brass,{metal:1})
  for(let i=0;i<4;i++) f.gem(-.066+i*.044,-.092,-.03-.012*sn(i*1.05),.025,.02,.075,c,{glow:1.4},5)
  f.gem(0,.16,-.12,.042,.07,.07,c,{glow:1.5},6)
  f.ring(0,.16,-.117,.058,.009,gold,{metal:1})
}

function moon(f:Forge) {
  const c=arms[1].light
  f.grip(-.34,.3,.033,0x1c4f78,pearl,4)
  f.turned([[-.4,0],[-.385,.03],[-.36,.044],[-.335,.034]],gold,{metal:1})
  f.turned([[.29,.036],[.31,.062],[.35,.05],[.4,.066],[.43,.03]],gold,{metal:1})
  const cy=.82,arc=(r:number,from:number,to:number,x=0):Path=>u=>{
    const a=mix(from,to,u)
    return [x+r*cs(a),cy+r*sn(a),0]
  }
  f.blade(arc(.5,2.15,-2.15,-.1),34,u=>.005+.155*sn(PI*u)**.8,.03,{flat:0xbfeef5,edge:0xf7ffff,spine:0x1f6f96,core:c},.8)
  f.tube(arc(.35,1.95,-1.95,-.11),24,u=>.016+.012*sn(PI*u),gold,{metal:1},7)
  // Aufhängung und Perle in der offenen Mitte.
  f.tube(u=>[mix(0,-.08,u),mix(.42,cy-.14,u),0],8,u=>.026-.006*u,gold,{metal:1})
  f.ring(-.1,cy,0,.16,.017,gold)
  f.orb(-.1,cy,0,.098,.098,.07,pearl,{glow:.9})
  for(let i=0;i<8;i++) {
    const a=i*tau/8
    f.gem(-.1+.205*cs(a),cy+.205*sn(a),0,.015,.034,.034,c,{glow:1.2},4)
  }
  f.tassel(0,-.4,0,.34,0x2aa7c4)
}

function staff(f:Forge) {
  const c=arms[2].light,violet=0x9a5cff
  f.tube(u=>[.012*sn(u*9),mix(-.62,.98,u),.01*cs(u*8)],22,u=>.034+.008*sn(u*23),0x46295c,{},10)
  for(const y of [-.52,-.1,.14,.5,.78]) f.turned([[y-.028,.044],[y-.018,.058],[y+.018,.058],[y+.028,.044]],gold,{metal:1})
  f.gem(0,-.64,0,.046,.03,.16,violet,{glow:.8})
  f.tube(u=>{
    const a=u*tau*2.4
    return [cs(a)*.05,mix(.16,.76,u),sn(a)*.05]
  },40,()=>.009,c,{glow:1.5},5)
  f.turned([[.92,.046],[.98,.09],[1.04,.075],[1.1,.03]],gold,{metal:1})
  for(let i=0;i<4;i++) {
    const a=i*tau/4
    f.tube(u=>{
      const r=.06+.31*sn(PI*Math.min(1,u*.86))**.9*(1-.22*u)
      return [cs(a)*r,1+.82*u,sn(a)*r]
    },16,u=>.042*(1-u)**.7+.002,i%2?gold:0x7a45c9,{metal:1},7,.7)
    f.gem(cs(a)*.335,1.27,sn(a)*.335,.028,.06,.06,c,{glow:1.5},4)
  }
  f.gem(0,1.3,0,.135,.36,.23,violet,{glow:1.2},6)
  f.gem(.055,1.2,.06,.06,.2,.12,0xd2a6ff,{glow:1.2},5,.28)
  f.ring(0,1.28,0,.255,.011,c,{glow:1.6},'y',34)
}

function twin(f:Forge,side:number) {
  const c=side<0?windBlue:arms[3].light,deep=side<0?0x274fa8:0x9c3d8f
  f.grip(-.14,.1,.03,ink,c,3)
  f.turned([[-.2,0],[-.18,.034],[-.15,.03]],gold,{metal:1})
  f.blade(u=>[.2*sn(u*2.5)-.03*u,.12+.92*u,0],22,u=>.076*(1-u**3)*(.72+.4*u)+.002,.022,
    {flat:0xe9f2ff,edge:0xffffff,spine:deep,core:c},.9)
  // Gegenläufige kleine Klinge schützt die Hand.
  f.blade(u=>[.085+.12*sn(u*2.2),.06-.42*u,0],14,u=>.036*(1-u**2)+.002,.016,{flat:0xdfe9ff,edge:0xffffff,spine:deep},.7)
  for(let i=0;i<3;i++) f.feather(0,.1,0,side*(2.5-.42*i),.28-.05*i,.034,i?pearl:c,{glow:.25,metal:.4})
  f.orb(0,.11,0,.045,.05,.036,gold,{metal:1},10)
  f.gem(0,.11,.036,.02,.03,.03,c,{glow:1.6},5)
  f.tassel(0,-.2,0,.2,c)
}

function sky(f:Forge) {
  const c=arms[4].light
  f.grip(-.32,.06,.029,0x1d3a7c,pearl,5)
  f.turned([[-.39,0],[-.375,.03],[-.345,.042],[-.31,.03]],gold,{metal:1})
  f.blade(u=>[.1*u*u,.1+1.3*u,0],26,u=>.052*(1-u**7)*(1-.18*u)+.001,.021,{flat:0xe4efff,edge:0xffffff,spine:0x9db8de,core:c},1)
  f.turned([[.05,.03],[.07,.054],[.1,.05],[.14,.03]],gold,{metal:1})
  for(const s of [-1,1]) for(let i=0;i<4;i++)
    f.feather(s*.02,.085,0,s>0?.1+.3*i:PI-.1-.3*i,.3-.045*i,.036-.004*i,i===0?gold:i%2?pearl:0xcfe6ff,{metal:i?.2:1,glow:i?.12:0})
  f.gem(0,.09,.045,.026,.044,.044,c,{glow:1.6},6)
  f.gem(0,.09,-.045,.026,.044,.044,c,{glow:1.6},6)
  f.tassel(0,-.39,0,.3,0x5aa2ff)
}

const ribs=11
function fan(f:Forge) {
  const c=arms[5].light
  for(let i=0;i<ribs;i++) {
    const k=(i-(ribs-1)/2)/((ribs-1)/2)
    f.fold=k*1.16
    const z=(i-ribs/2)*.0052,outer=i===0 || i===ribs-1
    f.sheet(1,5,(u,v)=>[(u-.5)*(outer?.04:.022)*(1-.3*v),-.06+.72*v,z+.004],outer?ink:0x3a1420,{metal:.3})
    f.sheet(1,5,(u,v)=>[(.5-u)*(outer?.04:.022)*(1-.3*v),-.06+.72*v,z-.004],outer?ink:0x3a1420,{metal:.3})
    f.gem(0,.66,z,.018,.1,.03,0xffd9a0,{metal:1,glow:.5},4)
    if(i===ribs-1) continue
    // Blatt bis zur nächsten Rippe, leicht geknickt.
    const step=1.16*2/(ribs-1)
    for(const s of [-1,1]) f.sheet(2,8,(u,v)=>{
      const r=.2+.45*v,a=(s>0?u:1-u)*step
      return [sn(a)*r,cs(a)*r,z+.0026+.014*sn(u*PI)+s*.0012]
    },(_,v)=>rgb.set(0x8f1626).lerp(new T.Color(v>.72?0xffd873:c),smooth(v,.05,.95)).getHex(),{glow:.35})
  }
  f.fold=0
  f.orb(0,-.04,0,.034,.034,.044,gold,{metal:1},12)
  f.ring(0,-.075,0,.026,.008,gold)
  f.tassel(0,-.1,0,.26,0xff5b2e)
}

function spear(f:Forge) {
  const c=arms[6].light,aqua=0x2aa8b5
  f.tube(u=>[0,mix(-.92,1.2,u),0],16,()=>.027,0xf6e8d2,{},10)
  f.tube(u=>{
    const a=u*tau*7
    return [cs(a)*.03,mix(-.8,1.1,u),sn(a)*.03]
  },90,()=>.009,aqua,{glow:.3},5)
  f.turned([[-1.02,0],[-.97,.03],[-.92,.042],[-.88,.028]],gold,{metal:1})
  f.turned([[1.08,.03],[1.12,.058],[1.18,.05],[1.24,.068],[1.28,.03]],gold,{metal:1})
  f.blade(u=>[0,1.24+.74*u,0],18,u=>.004+.088*sn(PI*Math.min(1,.22+u*.78))**1.2,.026,{flat:0xd9fbff,edge:0xffffff,spine:0x8fe8ee,core:aqua},.8)
  f.blade(u=>[0,1.24+.74*u,0],18,u=>-.004-.088*sn(PI*Math.min(1,.22+u*.78))**1.2,.026,{flat:0xd9fbff,edge:0xffffff,spine:0x8fe8ee,core:aqua},.8)
  // Korallenäste wachsen um den Ansatz.
  for(let i=0;i<7;i++) {
    const a=i*2.4,s=.75+.3*sn(i*5)
    const branch=(u:number,k=0):Point=>{
      const r=(.04+.2*u*s)*(1+k*.4),h=1.18+.3*u*s+.06*sn(u*5+i)+k*.12
      return [cs(a+k*u*.8)*r,h,sn(a+k*u*.8)*r]
    }
    f.tube(u=>branch(u),10,u=>.026*(1-.55*u),c,{glow:.18},7)
    f.tube(u=>branch(.45+.5*u,u),6,u=>.017*(1-.5*u),0xffb3b8,{glow:.2},6)
    f.orb(...branch(1),.022,.022,.022,pearl,{glow:.7},8)
  }
  f.orb(0,1.21,.065,.034,.034,.03,pearl,{glow:1},10)
  f.tassel(.03,1.1,0,.4,aqua)
}

function handle(f:Forge) {
  const c=arms[7].light
  f.grip(-.15,.13,.03,0x2d3357,c,3)
  f.turned([[.12,.03],[.15,.055],[.19,.05],[.22,.02]],steel,{metal:1})
  f.ring(0,.25,0,.04,.013,steel)
  f.turned([[-.2,0],[-.185,.036],[-.15,.032]],steel,{metal:1})
  f.gem(0,-.17,.036,.018,.026,.026,c,{glow:1.4},5)
}
/** Sichel am Kettenende, Spitze nach +y. */
function hook(f:Forge) {
  const c=arms[7].light
  f.turned([[-.1,.02],[-.06,.06],[0,.074],[.06,.05],[.1,.02]],0x5b6a92,{metal:1},8)
  f.gem(0,0,.06,.03,.05,.05,c,{glow:1.7},6)
  f.gem(0,0,-.06,.03,.05,.05,c,{glow:1.7},6)
  for(const s of [-1,1]) f.blade(u=>[s*(.05+.28*sn(u*2.3)),.04+.46*u-.1*u*u,0],16,u=>s*(.052*(1-u**2)+.002),.02,
    {flat:0xcfe9e4,edge:0xffffff,spine:0x56658f,core:c},.9)
  f.gem(0,.08,0,.035,.34,.04,steel,{metal:1},4)
}

function bow(f:Forge) {
  const c=arms[8].light,violet=0x7b52e0
  const limb=(s:number):Path=>u=>[0,s*(.1+.84*u),-.02+.34*u*u-.3*Math.max(0,u-.72)*1.6]
  f.turned([[-.12,.028],[-.06,.04],[0,.034],[.06,.04],[.12,.028]],0x4a2c86)
  for(const y of [-.11,.11]) f.ring(0,y,0,.038,.011,gold,{metal:1},'y')
  for(const s of [-1,1]) {
    f.tube(limb(s),20,u=>.036*(1-.62*u),(u:number)=>rgb.set(violet).lerp(new T.Color(0xf7ecff),u).getHex(),{metal:.5,glow:.12},8,.62)
    f.tube(u=>{const p=limb(s)(u);return [p[0],p[1],p[2]-.034+.02*u]},18,u=>.012*(1-.6*u),gold,{metal:1},6)
    for(let i=0;i<4;i++) {
      const p=limb(s)(.18+.25*i)
      f.gem(0,p[1],p[2]-.05,.02,.045-.006*i,.045-.006*i,c,{glow:1.7},4)
    }
    f.feather(0,s*.2,.01,s>0?1.95:-1.95,.24,.04,0xe8dcff,{glow:.2})
    const tip=limb(s)(1)
    f.gem(0,tip[1],tip[2],.03,.09,.09,c,{glow:1.7},4)
  }
}
function arrow(f:Forge) {
  // Entlang +y, Nocke im Ursprung.
  f.tube(u=>[0,.86*u,0],4,()=>.009,0xfff6c9,{glow:1.8},6)
  f.gem(0,.86,0,.03,.18,.05,arms[8].light,{glow:2},4)
  for(let i=0;i<3;i++) {
    const a=i*tau/3
    f.sheet(1,3,(u,v)=>[cs(a)*(.01+.05*u*sn(PI*(.2+.7*v))),.02+.2*v,sn(a)*(.01+.05*u*sn(PI*(.2+.7*v)))],0xcdb4ff,{glow:1})
  }
}

function odachi(f:Forge) {
  const c=arms[9].light
  f.grip(-.5,.1,.033,0x1a0d2b,0x8a4bd1,7)
  f.turned([[-.57,0],[-.555,.034],[-.52,.044],[-.49,.033]],0xbfa7e0,{metal:1})
  f.blade(u=>[.04*u-.26*u*u,.14+1.86*u,0],34,u=>.083*(1-.12*u)*(1-u**12)+.001,.026,{flat:0x3c2a5c,edge:0xf3e2ff,spine:0x170b28,core:0x6a35b0},1.2)
  // Blütenstichblatt.
  for(let i=0;i<6;i++) {
    const a=i*tau/6
    f.sheet(6,4,(u,v)=>{
      const b=a+(u-.5)*1.06*(1-.35*v*v),r=.035+.13*v-.02*Math.abs(u-.5)*v
      return [cs(b)*r,.11+.02*v*v,sn(b)*r]
    },(_,v)=>rgb.set(0x2a1440).lerp(new T.Color(c),v*v).getHex(),{metal:.6,glow:.25})
  }
  f.turned([[.09,.036],[.1,.054],[.13,.054],[.15,.034]],gold,{metal:1})
  for(let i=0;i<5;i++) {
    const u=.12+.17*i,y=.14+1.86*u
    f.gem(.04*u-.26*u*u-.03,y,0,.012,.05,.05,c,{glow:1.6},4)
  }
  f.tassel(0,-.57,0,.42,0x7a2fd0)
}

const recipes:readonly {right?:(f:Forge)=>void,left?:(f:Forge)=>void}[]=[
  {right:fist,left:fist},{right:moon},{right:staff},{right:f=>twin(f,1),left:f=>twin(f,-1)},{right:sky},
  {right:fan,left:fan},{right:spear},{right:handle,left:handle},{left:bow},{right:odachi}
]
const shelf=new Map<string,T.BufferGeometry>()
function shape(name:string,build:(f:Forge)=>void) {
  let geometry=shelf.get(name)
  if(!geometry) {
    const f=new Forge()
    build(f)
    shelf.set(name,geometry=f.geometry())
  }
  return geometry
}

// ---------------------------------------------------------------------- Material

function lacquer() {
  const heat=uniform(0),spread=uniform(0),flash=uniform(new T.Color(0xffffff))
  const m=new T.MeshPhongNodeMaterial({side:T.DoubleSide,vertexColors:true,shininess:70})
  const trait=attribute<'vec3'>('aTrait','vec3'),glow=trait.x,metal=trait.y
  // positionLocal statt positionGeometry: Die Kettenglieder sind Instanzen und wären sonst alle am selben Ort.
  const angle=trait.z.mul(spread).negate(),p=positionLocal
  m.positionNode=vec3(p.x.mul(cos(angle)).sub(p.y.mul(sin(angle))),p.x.mul(sin(angle)).add(p.y.mul(cos(angle))),p.z)
  const view=cameraPosition.sub(positionWorld).normalize(),normal=normalWorld
  const brushed=sample(p.xy.mul(vec3(1.7,.37,0).xy).add(p.z)).g
  const ray=reflect(view.negate(),normal)
  const shine=blend(vec3(.2,.17,.27),vec3(.78,.95,1.2),smoothstep(-.45,.55,ray.y.add(brushed.sub(.5).mul(.35))))
    .add(vec3(1.5,1.02,.55).mul(dot(ray,sun).saturate().pow(18)))
  const rim=dot(view,normal).abs().oneMinus().pow(3)
  const tint=vertexColor().rgb
  m.colorNode=vec3(brushed.mul(.22).add(.88)).mul(metal.mul(-.45).add(1))
  m.specularNode=vec3(metal.mul(.5).add(.1))
  const pulse=sin(clock.mul(3.1).add(p.y.mul(5))).mul(.16).add(.92)
  m.emissiveNode=tint.mul(shine).mul(metal).mul(.62)
    .add(tint.mul(glow).mul(pulse).mul(heat.mul(1.9).add(.72)))
    .add(flash.mul(heat).mul(rim.mul(.85).add(.1)))
    .add(tint.mul(.07)).add(vec3(1,.7,.4).mul(rim).mul(.16))
  return {m,heat,spread,flash}
}

// ---------------------------------------------------------------------- Führung

type Stance={ready:Point,edge:Point,rest:Point,restEdge:Point}
/** Richtung der Klinge und der Schneide im Raum der Figur: kampfbereit und getragen. Für rechts; links gespiegelt. */
const stances:readonly Stance[]=[
  {ready:[0,1,0],edge:[1,0,0],rest:[0,1,0],restEdge:[1,0,0]},
  {ready:[.1,.78,-.45],edge:[-.2,.3,-1],rest:[.3,-.24,.92],restEdge:[0,-1,0]},
  {ready:[-.18,.95,-.3],edge:[-1,0,0],rest:[.04,1,.12],restEdge:[-1,0,0]},
  {ready:[-.2,.42,-.88],edge:[0,-1,0],rest:[.22,-.3,.92],restEdge:[0,-1,0]},
  {ready:[-.28,.56,-.78],edge:[0,-1,-.6],rest:[.26,-.22,.94],restEdge:[0,-1,0]},
  {ready:[.12,.86,-.42],edge:[1,0,0],rest:[.1,-.8,.35],restEdge:[1,0,0]},
  {ready:[-.12,.16,-1],edge:[1,0,0],rest:[.12,.6,.79],restEdge:[1,0,0]},
  {ready:[0,.7,-.5],edge:[1,0,0],rest:[0,.9,-.2],restEdge:[1,0,0]},
  {ready:[.1,1,-.12],edge:[1,0,0],rest:[.1,.42,.9],restEdge:[1,0,0]},
  {ready:[.5,.04,.86],edge:[.4,-1,0],rest:[.16,.56,.81],restEdge:[0,.8,-.6]}
]

const links=34
/** Waffen einer Hand. Aufrufform wie früher in player.ts: liefert die Funktion pro Bild. */
export function equipment(hand:T.Object3D,coat:T.Object3D,side:number) {
  const skin=lacquer(),tools:(T.Mesh|undefined)[]=[]
  const string:T.Mesh[]=[]
  let dart:T.Mesh|undefined,chain:T.InstancedMesh|undefined,blade:T.Mesh|undefined
  function mesh(name:string,build:(f:Forge)=>void,parent:T.Object3D) {
    const item=new T.Mesh(shape(name,build),skin.m)
    item.castShadow=true
    parent.add(item)
    return item
  }
  /** Erst bauen, wenn die Waffe das erste Mal in der Hand liegt. */
  function forge(id:number) {
    const recipe=recipes[id],build=side>0?recipe?.right:recipe?.left
    if(!build || tools[id]) return tools[id]
    const tool=tools[id]=mesh(`${id}${id===3?side:''}`,build,hand)
    if(id===8) {
      dart=mesh('arrow',arrow,tool)
      for(let i=0;i<2;i++) {
        const line=new T.Mesh(new T.CylinderGeometry(.005,.005,1,5),new T.MeshBasicNodeMaterial({color:new T.Color(2.2,1.9,1.2)}))
        tool.add(line)
        string.push(line)
      }
    }
    if(id===7) {
      const f=new Forge()
      f.tube(u=>[.034*cs(u*tau),.062*sn(u*tau),0],14,()=>.0115,steel,{metal:1},6)
      chain=new T.InstancedMesh(f.geometry(),skin.m,links)
      chain.instanceMatrix.setUsage(T.DynamicDrawUsage)
      chain.frustumCulled=false
      chain.castShadow=true
      blade=mesh('hook',hook,coat.parent??hand)
      blade.frustumCulled=false
      ;(coat.parent??hand).add(chain)
    }
    return tool
  }
  const dir=new T.Vector3(),edge=new T.Vector3(),next=new T.Vector3(),cross=new T.Vector3(),basis=new T.Matrix4()
  const ready=new T.Quaternion(),carried=new T.Quaternion(),swing=new T.Quaternion(),back=new T.Quaternion()
  const grip=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3(),pose=new T.Object3D(),up=new T.Vector3(0,1,0)
  function aim(out:T.Quaternion,y:T.Vector3,x:T.Vector3) {
    y.normalize()
    x.addScaledVector(y,-x.dot(y))
    if(x.lengthSq()<1e-4) x.set(y.y,-y.x,0)
    x.normalize()
    cross.crossVectors(x,y)
    return out.setFromRotationMatrix(basis.makeBasis(x,y,cross))
  }
  const point=(out:T.Vector3,[x,y,z]:Point)=>out.set(x*side,y,z)
  let turning=0,heat=0

  function drag(a:Gesture,t:number,guard:number,shown:boolean) {
    if(!chain || !blade) return
    chain.visible=blade.visible=shown
    if(!shown) return
    // Hand im Raum der Figur; die Kette hängt an Nami, nicht am Arm.
    grip.set(0,-.528-.2,0).applyQuaternion(hand.quaternion).add(hand.position).applyQuaternion(coat.quaternion).add(coat.position)
    const st=a.st,active=a.strike && st && (a.both || a.hand===side) && st.motion!=='kick' && st.motion!=='punch'
    const reach=active?st.reach*.94:0,out=active?smooth(a.sweep,.02,.42)*(1-smooth(a.progress,Math.max(.72,a.contact+.2),1)):0
    const length=mix(mix(.46,.78,guard),reach,out),twirl=t*(active?13:8.5)*side
    for(let j=0;j<=links;j++) {
      const v=j/links
      if(out>.02 && st) {
        if(st.motion==='thrust') next.set(.5*Math.sin(v*9-t*30)*(1-out)*v,.12*Math.sin(v*7+t*20)*(1-out),-1)
        else swingAim(st,clamp(a.sweep-.24*v*(1-a.sweep*.6),0,1),next)
        if(st.form==='ring') next.applyAxisAngle(up,-a.turn)
      } else next.set(0,-1,0)
      // In Bereitschaft kreist die Sichel neben dem Körper, sonst baumelt sie.
      dir.set(side*.22,-Math.cos(twirl-v*.5),Math.sin(twirl-v*.5)).lerp(from.set(.1*Math.sin(t*1.7+v),-1,.16*Math.sin(t*2.3+v*1.4)),1-Math.max(guard,Number(!!active)))
      dir.normalize().lerp(next,out).normalize()
      to.copy(grip).addScaledVector(dir,length*v)
      if(st && out>.3 && to.y<.12) to.y=.12
      if(j) {
        pose.position.lerpVectors(edge,to,.5)
        next.subVectors(to,edge)
        const gap=next.length()
        pose.quaternion.setFromUnitVectors(up,next.divideScalar(Math.max(gap,.001)))
        pose.rotateY(j%2*1.57)
        const size=gap<.02?.35:.8+.5*out
        pose.scale.set(size,Math.max(.25,gap/.112),size)
        pose.updateMatrix()
        chain.setMatrixAt(j-1,pose.matrix)
        if(j===links) {
          blade.position.copy(to)
          blade.quaternion.setFromUnitVectors(up,next)
          blade.scale.setScalar(1+.35*out)
        }
      }
      edge.copy(to)
    }
    chain.instanceMatrix.needsUpdate=true
  }

  return (id:number,a:Gesture,air:number,t:number,guard:number)=>{
    const scale=(1-air)*(1-.94*a.tuck)*(1-.88*a.call),shown=scale>.04
    for(let i=0;i<tools.length;i++) if(tools[i]) tools[i]!.visible=i===id && shown
    const tool=shown?forge(id):tools[id]
    if(id!==7 || !shown || !tool) {if(chain) chain.visible=blade!.visible=false}
    if(!tool || !shown) return
    tool.visible=true
    const st=a.st,wanted=a.echo*(a.heavy?1:.6)+(a.finisher?a.wind*.8:0)+a.load*(.55+.18*Math.sin(t*26))+.5*a.parry
    heat+=(wanted-heat)*.45
    skin.heat.value=heat
    skin.flash.value.setHex(a.finisher || a.load>.98?arms[id].core:arms[id].light)
    skin.spread.value+=((id===5?clamp(guard*1.1+a.arc+Number(a.cast),0,1):0)-skin.spread.value)*.2
    tool.scale.setScalar(scale*(1+.08*heat))
    tool.position.set(0,-.528,0)
    if(id===0) {tool.quaternion.identity();return}

    const stance=stances[id]
    aim(carried,point(dir,stance.rest),point(edge,stance.restEdge))
    aim(ready,point(dir,stance.ready),point(edge,stance.edge))
    ready.slerp(back.setFromAxisAngle(cross.set(1,0,0),.05*Math.sin(2*t+side)).multiply(ready),1)
    carried.slerp(ready,smooth(guard,0,1))
    let weight=0,thrust=0
    const mineToo=a.both || a.hand===side || id===3 || id===5
    if(a.strike && st && mineToo && st.motion!=='kick' && st.motion!=='punch') {
      weight=clamp(a.wind+a.drive+a.follow*.8,0,1)
      if(st.motion==='shot') aim(swing,dir.set(side*.1,1,-.04),edge.set(1,0,0))
      else if(st.motion==='thrust') {
        const way=tip(st)
        if(way==='front') {
          aim(swing,dir.set(0,-.25*Math.sin(st.tilt)+.06,-1),edge.set(0,-1,0))
          // Nur ein langer Schaft gleitet durch die Hände. Griffe bleiben in der Faust.
          thrust=(.62*a.drive-.42*a.wind)*(id===2 || id===6?1:.1)
        } else {
          if(way==='down') aim(swing,dir.set(0,-1,-.12),edge.set(0,0,1))
          else aim(swing,dir.set(.4*side,-.1-.1*a.drive,.9),edge.set(.4*side,-1,0))
          // Steckt bis kurz nach dem Treffer, dann zurück in die Bereitschaft.
          weight=smooth(a.progress,0,a.contact*.5)*(1-smooth(a.progress,a.contact+.34,1))
        }
      } else {
        // Dieselbe Bahn, auf der resonance.ts die Lichtspur zieht. Beim Wirbel dreht der Körper, die Klinge bleibt fast stehen.
        const ring=st.form==='ring',u=ring?.06+.16*a.sweep:a.sweep
        swingAim(st,u,dir)
        swingAim(st,Math.min(1,u+.02),next)
        edge.subVectors(next,dir)
        if(u>.97) {swingAim(st,u-.02,next);edge.subVectors(dir,next)}
        if(id===3 && side<0 && !ring) {dir.x*=-1;edge.x*=-1}
        aim(swing,dir,edge)
      }
      carried.slerp(swing,smooth(weight,0,.85))
    }
    if(a.parry) {
      aim(swing,dir.set(-.94*side,.34,-.3),edge.set(0,.2,-1))
      carried.slerp(swing,a.parry)
    }
    turning=id===2 && a.motion==='spin'?turning+.5:0
    if(turning) carried.multiply(back.setFromAxisAngle(cross.set(0,0,1),turning))
    back.copy(hand.quaternion).invert().multiply(swing.copy(coat.quaternion).invert())
    if(thrust) tool.position.add(next.set(0,thrust,0).applyQuaternion(carried).applyQuaternion(back))
    tool.quaternion.copy(back).multiply(carried)

    if(id===7) drag(a,t,guard,shown)
    if(id===8 && dart) {
      const pull=a.motion==='shot' || (st?.volley && a.strike)?smooth(a.wind,0,1):0
      const nock=.29+.52*pull
      for(const [i,line] of string.entries()) {
        from.set(0,(i?-1:1)*.94,.187)
        to.set(0,0,mix(.187,nock,Math.min(1,pull*1.4)))
        line.position.lerpVectors(from,to,.5)
        next.subVectors(to,from)
        line.scale.y=next.length()
        line.quaternion.setFromUnitVectors(up,next.normalize())
      }
      dart.visible=pull>.05
      dart.position.set(0,0,nock)
      dart.rotation.set(-PI/2,0,0)
      dart.scale.setScalar(.6+.4*pull+.5*a.load)
    }
  }
}

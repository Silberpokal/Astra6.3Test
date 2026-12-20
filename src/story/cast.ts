import * as T from 'three/webgpu'
import { cameraPosition, dot, normalWorld, positionGeometry, positionWorld, sin, uniform, vec2, vec3, vertexColor } from 'three/tsl'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, type Point, smooth, tau } from '../geometry'
import { floor } from '../terrain'
import { clock, sample, sun } from '../weather'

// Die sprechenden Figuren. Gleiche Maße und Formen wie Nami (tools/models.mjs), aber mit Ellbogen,
// Brauen und Mund, damit sie in Nahaufnahmen spielen können. Blickrichtung ist −Z, yaw zählt wie die Kamera.

const damp=T.MathUtils.damp
type Ring=[y:number,w:number,d?:number,z?:number,wave?:number]

/** Weiche Drehkörper und Züge mit geteilten Punkten. */
export class Clay {
  private pos:number[]=[]
  private col:number[]=[]
  private idx:number[]=[]
  grid(color:number,u:number,v:number,f:(u:number,v:number)=>Point) {
    const c=new T.Color(color)
    for(let j=0;j<=v;j++) for(let i=0;i<=u;i++){
      const a=this.pos.length/3
      this.pos.push(...f(i/u,j/v))
      this.col.push(c.r,c.g,c.b)
      if(i<u && j<v) this.idx.push(a,a+u+1,a+1,a+1,a+u+1,a+u+2)
    }
    return this
  }
  oval(color:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0,n=14) {
    const c=Math.cos(tilt),s=Math.sin(tilt)
    return this.grid(color,n,Math.max(5,Math.floor(n*.66)),(u,v)=>{
      const r=Math.sin(v*Math.PI),dx=w*r*Math.cos(u*tau),dy=-h*Math.cos(v*Math.PI)
      return [x+dx*c-dy*s,y+dy*c+dx*s,z+d*r*Math.sin(u*tau)]
    })
  }
  form(color:number,rings:Ring[],n=24) {
    return this.grid(color,n,rings.length-1,(u,v)=>{
      const [y,w,d=w,z=0,wave=0]=rings[Math.round(v*(rings.length-1))]
      return [w*Math.cos(u*tau),y+Math.sin(u*tau*6)*wave,z+d*Math.sin(u*tau)]
    })
  }
  /** Zug durch Punkte [x,y,z,r]. */
  stroke(color:number,points:[number,number,number,number][],n=8) {
    const vs=points.map(([x,y,z])=>new T.Vector3(x,y,z)),dir=new T.Vector3(),axis=new T.Vector3()
    return this.grid(color,n,points.length-1,(u,v)=>{
      const j=Math.round(v*(points.length-1))
      dir.copy(vs[Math.min(vs.length-1,j+1)]).sub(vs[Math.max(0,j-1)]).normalize()
      axis.set(Math.abs(dir.x)>.95?0:1,Math.abs(dir.x)>.95?1:0,0)
      return axis.cross(dir).normalize().applyAxisAngle(dir,-u*tau).multiplyScalar(points[j][3]).add(vs[j]).toArray()
    })
  }
  geometry() {
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    g.setIndex(this.idx)
    g=mergeVertices(g,1e-4)
    g.computeVertexNormals()
    return g
  }
}

function rimlight() {
  const view=cameraPosition.sub(positionWorld).normalize()
  const rim=dot(view,normalWorld).abs().oneMinus().pow(3)
  return {rim,gold:vec3(1,.59,.21).mul(rim).mul(dot(normalWorld,sun).add(.31).saturate())}
}
function fabric(gloss:number,sway=0) {
  const m=new T.MeshPhongNodeMaterial({side:T.DoubleSide,vertexColors:true,shininess:30})
  const p=positionGeometry
  m.colorNode=vec3(sample(vec2(p.x.add(p.z),p.y).mul(1.9)).g.mul(.2).add(.91))
  m.specularNode=vec3(gloss)
  m.emissiveNode=rimlight().gold.mul(.83).add(vertexColor().rgb.mul(.062))
  if(sway) {
    const low=p.y.mul(-1.4).saturate()
    m.positionNode=p.add(vec3(sin(clock.mul(2.1).add(p.y.mul(5))).mul(.034),0,sin(clock.mul(1.7).add(p.x.mul(6))).mul(.045)).mul(low.pow(1.4)).mul(sway))
  }
  return m
}
/** Erinnerung: dieselbe Figur als Lichtschleier. `strength` 0..1 blendet sie ein. */
export const recall={strength:uniform(1),tint:uniform(new T.Color(0x9fe8ff))}
function veil() {
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:true,vertexColors:false})
  const {rim}=rimlight()
  const shimmer=sample(positionWorld.xy.mul(.7).add(vec2(clock.mul(.04),clock.mul(-.09)))).g
  m.colorNode=recall.tint.mul(vertexColor().rgb.dot(vec3(.4,.5,.2)).mul(.7).add(.28).add(rim.mul(2.1)))
  m.opacityNode=rim.mul(.75).add(.34).mul(shimmer.mul(.5).add(.68)).mul(recall.strength).saturate()
  return m
}
let wool:ReturnType<typeof fabric>|undefined,robe:ReturnType<typeof fabric>|undefined,ghost:ReturnType<typeof veil>|undefined
const materials=()=>({wool:wool??=fabric(.045),robe:robe??=fabric(.06,1),ghost:ghost??=veil()})

type Cut='bun'|'band'|'braid'|'long'|'tail'|'bald'|'bob'
type Look={
  tall:number,girth:number,skin:number,hair:number,cut:Cut
  cloth:number,trim:number,inner:number,sash:number
  /** Gewand bis zum Boden statt Jacke und Hose. */
  gown?:boolean
  trousers:number,iris:number,child?:boolean,old?:boolean,beard?:boolean
  /** Ruhehaltung und wie sehr beim Reden die Hände mitreden. */
  rest:Posing,hands:number,pitch:number
  streak?:boolean,scarf?:number,mask?:boolean,cloak?:number,hat?:'straw'|'cone'|'hood',apron?:number,scar?:boolean
  back?:'satchel'|'odachi'|'bokken'
}
export type Posing='idle'|'talk'|'crossed'|'hips'|'behind'|'kneel'|'seiza'|'bow'|'point'|'cheer'|'mourn'|'guard'|'slash'|'hammer'
  |'afraid'|'lie'|'reach'|'offer'|'hold'|'work'|'look'|'hug'
export type Mood='calm'|'smile'|'sad'|'angry'|'afraid'|'stern'|'surprised'

const ink=0x22213b,gold=0xffbf52,rice=0xffeac2,red=0xea2531,leather=0x643044
const person=(look:Partial<Look>):Look=>({tall:1,girth:1,skin:0xffbd8b,hair:0x2c1d30,cut:'bun',cloth:0x7a3f4c,trim:gold,inner:rice,
  sash:0x3e253b,trousers:0x35283e,iris:0x5a3a2c,rest:'idle',hands:.6,pitch:220,...look})

export const looks={
  yuna:person({tall:.95,skin:0xf6bd95,hair:0xe9e6ee,cut:'bun',cloth:0x8e1f35,trim:0xffcb6b,inner:0xfff1d8,sash:0x2c2340,gown:true,
    old:true,iris:0x6d5a3a,hands:.45,pitch:205,back:'satchel'}),
  ren:person({tall:1.06,girth:1.12,skin:0xc98257,hair:0x271c29,cut:'band',cloth:0x3c566f,trim:0xdf4836,inner:0xe9d7b8,sash:0x75412b,
    trousers:0x3d3247,iris:0x3c2a22,hands:1.35,pitch:150,apron:0x7a4a2d}),
  sora:person({tall:1.05,skin:0xf0b088,hair:0x878ba0,cut:'braid',cloth:0x25365f,trim:0x9fd4e6,inner:0xe8eef2,sash:0x0f1a33,
    trousers:0x1a2546,iris:0x4d7d96,rest:'behind',hands:.18,pitch:180,scar:true,back:'bokken'}),
  akane:person({tall:1.04,hair:0x231a2c,cut:'long',cloth:0x3a2a52,trim:0xc9a06a,inner:0xe9dccd,sash:0x7a1a2c,trousers:0x2a2140,
    iris:0x7a4a2c,hands:.35,pitch:195,streak:true,scarf:0xb04a4a}),
  kagerou:person({tall:1.06,hair:0x1c1524,cut:'long',cloth:0x2a1b42,trim:0xd14bff,inner:0x1b1230,sash:0x14101f,trousers:0x18122a,
    iris:0x000000,hands:.1,pitch:120,streak:true,mask:true,cloak:0x1f1433,scarf:0xb04a4a,back:'odachi'}),
  hana:person({tall:.93,girth:1.16,skin:0xe2a274,hair:0xcfc6c0,cut:'bun',cloth:0xb07a24,trim:0xffe19a,inner:0xfff1d8,sash:0x6a3d22,
    gown:true,old:true,rest:'hips',hands:.8,pitch:190,hat:'straw',apron:0xefe0bf}),
  koji:person({tall:1.02,girth:.9,skin:0xc99068,hair:0x5a6a68,cut:'tail',cloth:0x2f5a52,trim:0x9df0c4,inner:0xd8e6d4,sash:0x23342f,
    trousers:0x26403a,iris:0x4c8a72,old:true,hat:'cone',rest:'work',hands:.25,pitch:140,beard:true}),
  gon:person({tall:1.12,girth:1.42,skin:0xa9623d,hair:0x3a2420,cut:'bald',cloth:0x7c2f20,trim:0xff9a44,inner:0xe3c7a0,sash:0x3b2320,
    trousers:0x33262c,rest:'crossed',hands:.7,pitch:105,apron:0x4b2c22,beard:true}),
  mio:person({tall:.74,skin:0xe8a06e,hair:0x7a2f2c,cut:'bob',cloth:0xff7f9a,trim:0xfff0d2,inner:0xfff0d2,sash:0x2a7d86,trousers:0x2a7d86,
    iris:0x2a7d86,child:true,rest:'hips',hands:1.2,pitch:330}),
  shizu:person({tall:1.01,girth:.92,hair:0x3b2b4c,cut:'long',cloth:0xd9d3ec,trim:0xff82ba,inner:0xffffff,sash:0x7a5aa0,gown:true,
    iris:0x7a5aa0,hands:.5,pitch:225}),
  tetsu:person({tall:1.1,girth:1.15,skin:0xd89a74,hair:0x4a4468,cut:'tail',cloth:0x4a4080,trim:0xa99bff,inner:0xe5e0ff,sash:0x241f45,
    trousers:0x2d2850,iris:0x7a6ad0,rest:'crossed',hands:.6,pitch:130}),
  tomo:person({tall:.98,girth:1.22,skin:0xf2b893,hair:0xe8f2f8,cut:'bob',cloth:0x55789c,trim:0xe4faff,inner:0xf4fbff,sash:0x27415b,gown:true,
    old:true,beard:true,rest:'behind',hands:.4,pitch:125}),
  iku:person({tall:.9,girth:.95,skin:0xe6ab86,hair:0xf2ecf6,cut:'bun',cloth:0x5c2f7c,trim:0xff9edb,inner:0xf3e2ff,sash:0x2a1440,gown:true,
    old:true,rest:'seiza',hands:.3,pitch:230}),
  seki:person({tall:1.03,girth:.94,skin:0xf0bd98,hair:0x2c2a55,cut:'bob',cloth:0x3c3a78,trim:0xff9edb,inner:0xeae6ff,sash:0x1d1b40,
    iris:0xc06aa0,hands:.8,pitch:210}),
  klein:person({tall:.66,hair:0x2c1d30,cut:'bob',cloth:0x1e8590,trim:gold,inner:rice,sash:red,trousers:ink,child:true,hands:1,pitch:360,scarf:red}),
  bauer:person({tall:1.02,girth:1.05,skin:0xc98257,cut:'band',cloth:0xa07a3a,trim:0xffe19a,trousers:0x4a3a2c,hat:'straw'}),
  krieger:person({tall:1.1,girth:1.2,cut:'tail',cloth:0x3c4858,trim:0xb4c6d4,sash:0x1f2732,trousers:0x2a3038,rest:'guard',back:'odachi'}),
  lauferin:person({tall:1.03,hair:0x231a2c,cut:'tail',cloth:0x10445b,trim:gold,inner:rice,sash:red,trousers:ink,scarf:red,hands:.4,pitch:195})
} satisfies Record<string,Look>
export type Name=keyof typeof looks

function model(look:Look) {
  const {skin,hair,cloth,trim,inner,sash,gown,trousers,child,old,girth:g}=look
  const torso=new Clay(),skirt=new Clay(),head=new Clay(),upper=new Clay(),fore=new Clay(),thigh=new Clay(),shin=new Clay()
  const eyes=new Clay(),brow=new Clay(),mouth=new Clay(),gape=new Clay(),back=new Clay(),mane=new Clay(),cape=new Clay()
  // Rumpf
  torso.form(inner,[[.5,.15*g,.13],[.575,.107,.107],[.63,.083,.083]])
  torso.form(cloth,[[-.06,.2*g,.155],[.1,.186*g,.142],[.27,.208*g,.158],[.4,.226*g,.162],[.47,.218*g,.155],[.53,.175*g,.138],[.585,.105,.108]])
  torso.form(sash,[[-.02,.208*g,.163],[.1,.198*g,.155],[.15,.2*g,.157]])
  torso.form(trim,[[.056,.205*g,.161],[.078,.205*g,.161]])
  for(const s of [-1,1]) torso.stroke(s>0?trim:inner,[[s*.1,.575,-.085,.022],[s*.03,.42,-.172*g,.026],[-s*.07,.24,-.172*g,.027],[-s*.11,.13,-.156*g,.02]])
  torso.oval(trim,0,.066,-.168*g,.036,.036,.018)
  if(look.apron) {
    const a=look.apron
    torso.grid(a,10,6,(u,v)=>{const b=(u-.5)*1.7;return [.2*g*Math.sin(b),.4-.36*v,-.176*g*Math.cos(b)-.006]})
    skirt.grid(a,10,6,(u,v)=>{const b=(u-.5)*1.9;return [(.22+.07*v)*g*Math.sin(b),.02-.36*v,-(.19+.075*v)*g*Math.cos(b)-.008]})
    torso.stroke(0x3b2320,[[-.14,.4,-.14,.013],[-.12,.56,-.06,.013],[0,.585,.11,.013],[.12,.56,-.06,.013],[.14,.4,-.14,.013]])
  }
  // Rock oder langes Gewand
  const hem=gown?-.71:-.27
  skirt.form(cloth,gown?[[.03,.2*g,.155],[-.15,.225*g,.18],[-.42,.27*g,.222],[hem,.31*g,.265,0,.008]]:
    [[.03,.2*g,.155],[-.1,.25*g,.195],[hem,.31*g,.25,0,.018]])
  skirt.form(trim,gown?[[hem+.02,.313*g,.268,0,.008],[hem+.06,.309*g,.263,0,.008]]:[[hem+.01,.313*g,.253,0,.018],[hem+.038,.309*g,.249,0,.018]])
  if(gown) for(let j=0;j<5;j++) {
    const a=j*tau/5+.3,r=.272
    skirt.oval(trim,r*g*Math.cos(a)*1.02,-.49+.03*Math.sin(a*3),.226*Math.sin(a)*1.06,.026,.026,.026,0,8)
  }
  // Kopf
  const skull=child?1.06:1
  head.oval(skin,0,0,-.034,.205*skull,.216*skull,.199*skull,0,22)
  head.oval(skin,0,-.115,-.075,.132,.1,.13,0,16)
  head.oval(0xe58a63,0,-.052,-.233*skull,.018,.015,.016,0,8)
  for(const s of [-1,1]) {
    head.oval(skin,s*.205*skull,-.02,-.02,.028,.05,.034,0,10)
    head.oval(0xff866f,s*.125,-.066,-.188*skull,.034,.013,.012,0,8)
    if(old) head.stroke(0xc08464,[[s*.05,-.06,-.224,.002],[s*.078,-.09,-.211,.004],[s*.08,-.118,-.2,.002]])
    if(!look.mask) head.oval(trim,s*.212*skull,-.084,-.02,.013,.02,.013,0,8)
  }
  if(look.scar) head.stroke(0xd9745c,[[-.06,.1,-.213,.003],[-.085,.03,-.227,.006],[-.1,-.045,-.216,.003]])
  // Haare
  if(look.cut!=='bald') {
    head.oval(hair,0,.05,.034,.234*skull,.236*skull,.214*skull,0,22)
    for(let j=-3;j<=3;j++) {
      const x=j*.056,side=Math.abs(j)/3
      head.stroke(hair,[[x*.5,.278,-.01,.002],[x*.72,.258,-.09,.04],[x*.95,.198,-.168,.05],[x*1.18+.015,.108-.05*side,-.205+.03*side,.026],[x*1.24+.028,.07-.1*side,-.208+.05*side,.002]])
    }
    for(const s of [-1,1]) head.stroke(hair,[[s*.1,.25,-.04,.002],[s*.17,.16,-.1,.05],[s*.213,.02,-.095,.042],[s*.206,-.11,-.09,.024],[s*.19,-.2,-.085,.002]])
  } else head.stroke(hair,[[-.205,-.02,0,.03],[-.17,-.02,.12,.04],[0,-.02,.165,.04],[.17,-.02,.12,.04],[.205,-.02,0,.03]])
  if(look.cut==='bun') {
    head.oval(hair,0,.27,.09,.12,.11,.12)
    head.oval(red,0,.232,.08,.098,.03,.098)
    head.stroke(gold,[[-.24,.23,.13,.006],[0,.27,.09,.012],[.24,.31,.05,.007]])
    head.oval(gold,.25,.315,.048,.03,.03,.03)
  }
  if(look.cut==='band') {
    head.form(0xdf4836,[[.085,.222,.224,-.006],[.13,.226,.226,-.004],[.16,.22,.22,0]])
    for(const s of [-1,1]) head.stroke(0xdf4836,[[0,.12,.22,.028],[s*.07,.05,.29,.03],[s*.1,-.08,.31,.008]])
    if(!look.hat) for(let j=0;j<7;j++) {const a=j*tau/7;head.stroke(hair,[[.07*Math.cos(a),.2,.03+.07*Math.sin(a),.07],[.13*Math.cos(a),.31,.03+.13*Math.sin(a),.035],[.16*Math.cos(a),.355,.04+.17*Math.sin(a),.002]])}
  }
  if(look.cut==='braid') {
    head.oval(hair,0,-.04,.17,.1,.12,.08)
    for(let j=0;j<7;j++) mane.oval(j%2?hair:0xa5a9bb,.018*(j%2?1:-1),-.16-j*.075,.22+.01*j,.058-.004*j,.055,.055,j%2?.5:-.5,10)
    mane.oval(red,0,-.69,.29,.038,.03,.038)
    mane.stroke(hair,[[0,-.7,.29,.035],[.01,-.79,.3,.02],[0,-.85,.31,.002]])
  }
  if(look.cut==='tail') {
    head.oval(red,0,.17,.215,.055,.04,.045)
    for(const s of [-1,0,1]) mane.stroke(hair,[[s*.02,.17,.22,.05],[s*.06,.1,.36,.062],[s*.09,-.12,.39,.052],[s*.1,-.34,.34,.002]])
  }
  if(look.cut==='bob') {
    mane.form(hair,[[.08,.232,.22,.03],[-.05,.243,.222,.045],[-.16,.232,.2,.06],[-.2,.18,.15,.07]])
    for(const s of [-1,1]) mane.stroke(hair,[[s*.2,.06,-.09,.045],[s*.225,-.07,-.09,.042],[s*.2,-.19,-.08,.004]])
  }
  if(look.cut==='long') {
    for(let j=-3;j<=3;j++) {
      const x=j*.062,w=look.streak && j===2?0xf2f0f6:hair
      mane.stroke(w,[[x*.7,.2,.1,.002],[x,.1,.15,.07],[x*1.15,-.16,.2-.012*j*j,.07],[x*1.3,-.46,.25-.01*j*j,.06],[x*1.36,-.74-.03*(j%2),.26,.003]])
    }
    for(const s of [-1,1]) mane.stroke(look.streak && s>0?0xf2f0f6:hair,[[s*.09,.255,-.06,.002],[s*.14,.19,-.13,.032],[s*.2,.05,-.15,.03],[s*.205,-.18,-.14,.026],[s*.17,-.4,-.15,.002]])
  }
  if(look.beard) {
    const c=hair
    for(let j=-2;j<=2;j++) head.stroke(c,[[j*.052,-.115,-.186+.014*j*j,.034],[j*.048,-.2,-.2+.014*j*j,.036],[j*.024,-.31-.03*(2-Math.abs(j)),-.18,.002]])
    for(const s of [-1,1]) head.stroke(c,[[0,-.083,-.234,.016],[s*.05,-.086,-.226,.019],[s*.105,-.12,-.19,.003]])
  }
  if(look.hat==='straw' || look.hat==='cone') {
    const c=look.hat==='cone'?0xb79a63:0xe6b65c
    const w=look.hat==='cone'?.43:.5,h=look.hat==='cone'?.42:.3
    head.form(c,[[.1,w],[.13,w*.92],[h*.82,w*.34],[h+.06,.03]],40)
    for(let i=0;i<28;i++) {const a=i*tau/28;head.stroke(0xc7934a,[[w*.99*Math.cos(a),.115,w*.99*Math.sin(a),.005],[w*.35*Math.cos(a),h*.83,w*.35*Math.sin(a),.003],[.03*Math.cos(a),h+.06,.03*Math.sin(a),.002]],4)}
    head.form(trim,[[.2,w*.69],[.235,w*.6]],32)
  }
  // Augen, Brauen und Mund sind eigene Teile, damit sie spielen.
  const size=child?1.22:old?.82:1
  for(const s of [-1,1]) {
    eyes.oval(0xfff8ee,s*.086,0,.004,.034*size,.034*size,.012,0,12)
    eyes.oval(ink,s*.085,0,-.004,.025*size,.034*size,.012,0,12)
    eyes.oval(look.iris,s*.085,-.009,-.011,.018*size,.018*size,.008,0,10)
    eyes.oval(0xffffff,s*.079,.012,-.015,.008*size,.01*size,.006,0,8)
    eyes.stroke(ink,[[s*.047,.021*size,-.005,.003],[s*.084,.041*size,-.006,.008],[s*.128,.016*size,.01,.005]])
  }
  brow.stroke(old?0xd8d2da:hair,[[-.036,-.004,.004,.004],[0,.004,-.004,.0095],[.04,-.006,.016,.004]])
  mouth.stroke(0x962d3b,[[-.034,.008,.006,.003],[-.016,-.001,0,.0055],[0,-.004,-.002,.006],[.016,-.001,0,.0055],[.034,.008,.006,.003]])
  gape.oval(0x5a1626,0,0,0,.028,.02,.01,0,12)
  gape.oval(0xe0626a,0,-.009,-.004,.018,.008,.007,0,10)
  if(look.mask) {
    head.oval(0xf7f0e6,0,.004,-.07,.2,.235,.185,0,22)
    head.oval(0xf7f0e6,0,-.065,-.235,.074,.062,.1,0,14)
    head.oval(0x1b1230,0,-.048,-.335,.021,.016,.014,0,8)
    for(const s of [-1,1]) {
      head.stroke(0xf7f0e6,[[s*.11,.17,-.09,.085],[s*.15,.31,-.07,.05],[s*.165,.4,-.05,.002]])
      head.stroke(0xc8233a,[[s*.115,.2,-.15,.03],[s*.15,.3,-.112,.022],[s*.16,.35,-.09,.002]])
      head.stroke(0x120c1c,[[s*.045,-.002,-.257,.006],[s*.09,.022,-.243,.018],[s*.145,.052,-.205,.003]])
      head.stroke(0xc8233a,[[s*.05,-.04,-.262,.004],[s*.1,-.02,-.245,.008],[s*.165,.03,-.19,.002]])
      head.stroke(0xc8233a,[[s*.06,-.1,-.245,.003],[s*.12,-.1,-.215,.007],[s*.17,-.085,-.16,.002]])
    }
    head.stroke(0xc8233a,[[0,.225,-.185,.004],[0,.14,-.238,.016],[0,.06,-.252,.004]])
  }
  if(look.hat==='hood' || look.cloak) {
    const c=look.cloak??cloth
    cape.grid(c,28,10,(u,v)=>{
      const a=(u-.5)*tau*.83+Math.PI/2,r=.23+.2*v+.05*Math.sin(u*tau*5)*v
      return [r*1.14*g*Math.cos(a),.585-.07*Math.min(1,v*5)-1.16*v,.02+r*Math.sin(a)]
    })
    cape.grid(look.trim,28,1,(u,v)=>{
      const a=(u-.5)*tau*.83+Math.PI/2,r=.423+.05*Math.sin(u*tau*5)
      return [r*1.14*g*Math.cos(a),-.63-.03*v,.02+r*Math.sin(a)*1.005]
    })
    torso.form(c,[[.46,.29*g,.215],[.58,.2,.185],[.64,.15,.15]])
    torso.oval(look.trim,0,.52,-.215,.035,.035,.02)
  }
  if(look.scarf!==undefined) {
    const c=look.scarf,y=look.cloak?.05:0
    torso.form(c,[[.49+y,.215,.19],[.56+y,.215,.185],[.63+y,.165,.15]])
    torso.oval(c,-.06,.54+y,-.195,.06,.055,.05)
    for(const s of [-1,1]) back.grid(c,2,10,(u,v)=>[(u-.5)*(.11-.03*v)+s*.05,.54+y-.5*v+.02*Math.sin(v*9),.17+.16*v+.02*Math.cos(v*7+s)])
  }
  if(look.back==='satchel') {
    back.oval(0x9c452d,.24,-.02,.02,.06,.13,.16)
    back.stroke(0x5f2c22,[[.2,.08,-.06,.016],[.02,.33,-.185,.016],[-.16,.54,-.06,.016],[-.12,.5,.12,.016],[.2,.1,.1,.016]])
    for(let j=0;j<3;j++) back.oval(0xffecc3,.25,.12,-.06+.06*j,.05,.07,.012)
  }
  if(look.back==='odachi') {
    back.stroke(0x1d1426,[[-.34,-.62,.26,.018],[0,.06,.25,.034],[.3,.62,.22,.034]])
    back.oval(gold,.31,.635,.219,.06,.02,.05,-.5)
    back.stroke(0x7a1a2c,[[.32,.66,.218,.024],[.44,.88,.208,.026]])
    back.oval(look.trim,.45,.895,.207,.03,.03,.03)
  }
  if(look.back==='bokken') back.stroke(0x8a5a34,[[-.3,-.42,.2,.014],[0,.08,.19,.022],[.26,.5,.17,.026],[.3,.57,.165,.026]])
  // Glieder
  upper.form(cloth,[[.062,.012],[.048,.05*g],[.012,.08*g],[-.05,.09*g],[-.16,.095*g],[-.27,.104*g]],18)
  fore.form(cloth,[[.03,.1*g],[-.08,.118*g],[-.19,.142*g,.15]],16)
  fore.form(trim,[[-.17,.14*g,.148],[-.2,.144*g,.152]],16)
  fore.form(inner,[[-.188,.13*g,.137],[-.14,.07,.07]],16)
  fore.oval(skin,0,-.255,0,.056,.075,.046,0,12)
  fore.oval(skin,0,-.25,-.044,.019,.046,.022,0,8)
  thigh.oval(trousers,0,-.18,0,.108*g,.25,.115)
  shin.form(trousers,[[.04,.09],[-.12,.083],[-.27,.07]],14)
  shin.form(leather,[[-.36,.06],[-.25,.075],[-.21,.072]],14)
  shin.oval(ink,0,-.345,-.042,.078,.058,.142)
  return {torso,skirt,head,upper,fore,thigh,shin,eyes,brow,mouth,gape,back,mane,cape}
}
type Parts=Record<keyof ReturnType<typeof model>,T.BufferGeometry|null>
const library=new Map<Name,Parts>()
function parts(name:Name) {
  let made=library.get(name)
  if(!made) {
    made={} as Parts
    for(const [key,clay] of Object.entries(model(looks[name]))) {
      const geometry=clay.geometry()
      made[key as keyof Parts]=geometry.getAttribute('position').count?geometry:null
    }
    library.set(name,made)
  }
  return made
}

const fields=['lift','pitch','bend','twist','lean','nod','look','tilt',
  'la','lo','lt','le','ra','ro','rt','re','lh','lw','lk','rh','rw','rk'] as const
type Posture=Record<typeof fields[number],number>
const blank=():Posture=>Object.fromEntries(fields.map(f=>[f,0])) as Posture
/** Winkel je Haltung. a = Arm vor, o = Arm ab, t = Drehung, e = Ellbogen, h = Bein vor, w = Bein ab, k = Knie. */
const postures:Record<Posing,(p:Posture,t:number)=>void>={
  idle(p){p.lo=p.ro=.16;p.le=p.re=.3;p.la=p.ra=.06},
  talk(p){p.lo=p.ro=.18;p.le=p.re=.45;p.la=p.ra=.12},
  crossed(p){p.la=p.ra=.72;p.lo=p.ro=.08;p.lt=-.95;p.rt=.95;p.le=1.62;p.re=1.5;p.bend=.04},
  hips(p){p.lo=p.ro=.72;p.la=p.ra=-.28;p.le=p.re=1.35;p.lt=.95;p.rt=-.95;p.bend=.05},
  behind(p){p.la=p.ra=-.5;p.lo=p.ro=.2;p.lt=-.55;p.rt=.55;p.le=p.re=.75;p.bend=.07;p.nod=-.03},
  kneel(p){p.lift=-.37;p.lh=1.5;p.lk=-1.5;p.rh=-.12;p.rk=-1.55;p.la=.95;p.le=.5;p.ra=.2;p.re=.4;p.ro=.2;p.bend=-.16},
  seiza(p){p.lift=-.56;p.lh=p.rh=1.36;p.lw=p.rw=.1;p.lk=p.rk=-2.72;p.la=p.ra=.62;p.le=p.re=.72;p.lt=-.3;p.rt=.3},
  bow(p){p.bend=-.72;p.nod=-.24;p.la=p.ra=.34;p.lo=p.ro=.08;p.le=p.re=.25},
  point(p){p.ra=1.46;p.ro=.12;p.re=.1;p.lo=.2;p.le=.4;p.twist=.14;p.bend=-.06},
  cheer(p,t){const s=Math.sin(t*9);p.la=2.7+.16*s;p.ra=2.7-.16*s;p.lo=p.ro=.36;p.le=p.re=.34;p.lift=.05*Math.abs(Math.sin(t*6));p.nod=.16},
  mourn(p){p.bend=-.3;p.nod=-.5;p.la=p.ra=.86;p.le=p.re=1.86;p.lt=-.5;p.rt=.5},
  guard(p,t){p.lift=-.07;p.twist=-.34;p.look=.3;p.ra=.95;p.re=1.02;p.rt=.25;p.la=1.12;p.le=.86;p.lt=-.46;p.lh=.5;p.lk=-.42;p.rh=-.36;p.rk=-.22;p.lw=p.rw=.14;p.bend=-.08+.01*Math.sin(t*2)},
  slash(p){p.lift=-.1;p.twist=.62;p.look=-.4;p.ra=1.2;p.ro=.5;p.re=.14;p.la=1.1;p.le=.3;p.lt=-.6;p.lh=.82;p.lk=-.6;p.rh=-.55;p.rk=-.12;p.bend=-.28},
  hammer(p,t){const k=t*.5%1,up=smooth(k,0,.55)*(1-smooth(k,.62,.74));p.ra=.75+1.65*up;p.re=.85+.5*up;p.ro=.1;p.la=.8;p.le=.75;p.lt=-.3;p.bend=-.28+.16*up;p.nod=-.3;p.lh=.24;p.lk=-.22},
  afraid(p,t){const s=.02*Math.sin(t*23);p.la=p.ra=1.02+s;p.lo=p.ro=.06;p.le=p.re=2+s;p.lt=-.46;p.rt=.46;p.bend=-.2;p.nod=.07;p.lift=-.07;p.lh=p.rh=.24;p.lk=p.rk=-.46},
  lie(p){p.pitch=1.5;p.lift=-.62;p.lo=.7;p.ro=.5;p.le=.3;p.re=.5;p.lw=.12;p.rw=.16;p.rk=-.3;p.look=.5},
  reach(p){p.ra=1.28;p.re=.28;p.ro=.06;p.la=.2;p.lo=.16;p.le=.36;p.bend=-.17;p.lh=.2;p.lk=-.12},
  offer(p){p.la=p.ra=1.02;p.le=p.re=.62;p.lo=p.ro=.02;p.lt=-.2;p.rt=.2;p.bend=-.14;p.nod=-.1},
  hold(p){p.la=p.ra=.82;p.le=p.re=1.28;p.lt=-.5;p.rt=.5;p.bend=-.05;p.nod=-.22},
  work(p,t){const s=Math.sin(t*1.5);p.ra=1.05+.3*s;p.re=.8-.3*s;p.la=.85+.3*s;p.le=1.02-.28*s;p.lt=-.4;p.bend=-.14-.08*s;p.nod=-.16},
  look(p){p.ra=2.25;p.re=1.92;p.ro=.36;p.rt=.3;p.nod=.24;p.bend=.08;p.lo=.2;p.le=.35},
  hug(p){p.la=p.ra=1.3;p.le=p.re=1.15;p.lt=-.62;p.rt=.62;p.lo=p.ro=.16;p.bend=-.1;p.nod=-.2;p.tilt=.16}
}
const faces:Record<Mood,[raise:number,slant:number,open:number,curve:number]>={
  calm:[0,0,1,.5],smile:[.012,-.1,.82,1.45],sad:[.012,-.42,.78,-.85],angry:[-.016,.46,.86,-.75],
  afraid:[.032,-.36,1.24,-.6],stern:[-.012,.24,.8,-.15],surprised:[.04,-.06,1.3,.1]
}

export interface Figure {
  readonly name:Name
  readonly look:Look
  readonly root:T.Group
  readonly head:T.Object3D
  /** Linke und rechte Hand, zum Anhängen von Dingen. */
  readonly hands:[T.Group,T.Group]
  /** Blickrichtung, 0 = Norden, wächst nach Osten. */
  yaw:number
  turnTo:number|null
  pose:Posing
  mood:Mood
  speaking:boolean
  /** Punkt, den die Augen suchen; null = geradeaus. */
  gaze:T.Vector3|null
  /** Feste Bodenhöhe statt Gelände, z. B. auf der Veranda. */
  level:number|null
  readonly position:T.Vector3
  readonly walking:boolean
  /** Zurück in die Ruhehaltung. */
  rest():void
  place(x:number,z:number,yaw?:number):void
  walk(x:number,z:number,speed?:number):void
  /** Beendet jede laufende Bewegung sofort am Ziel (überspringen). */
  settle():void
  face(target:number|{x:number,z:number}):void
  update(dt:number,t:number):void
  /** Weltposition des Gesichts für die Kamera. */
  eyeLine(out:T.Vector3):T.Vector3
  dispose():void
}
/** Baut eine Figur. `memory` = Lichtschleier aus einer Erinnerung. Aufrufer hängt `root` in die Szene und ruft `update`. */
export function figure(name:Name,memory=false):Figure {
  const look:Look=looks[name],shapes=parts(name),{wool,robe,ghost}=materials()
  const root=new T.Group(),body=new T.Group()
  root.name=`Figur ${name}`
  root.add(body)
  const casts=!memory && !look.mask
  function part(parent:T.Object3D,key:keyof Parts,x=0,y=0,z=0,material:T.Material=wool) {
    const geometry=shapes[key]
    const mesh=geometry?new T.Mesh(geometry,memory?ghost:material):new T.Group()
    if(mesh instanceof T.Mesh) {mesh.castShadow=casts;mesh.receiveShadow=!memory}
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  const hips=new T.Group()
  hips.position.y=.78
  body.add(hips)
  const skirt=part(hips,'skirt',0,0,0,robe)
  const torso=part(hips,'torso')
  part(torso,'back')
  const cape=part(torso,'cape',0,0,0,robe)
  const head=part(torso,'head',0,.73,-.018)
  part(head,'mane',0,0,0,robe)
  const eyes=part(head,'eyes',0,-.014,-.219)
  const brows=[-1,1].map(s=>{
    const b=part(head,'brow',s*.086,.066,-.211)
    b.scale.x=s
    return b
  })
  const mouth=part(head,'mouth',0,-.112,-.2),gape=part(head,'gape',0,-.118,-.203)
  if(look.mask) for(const o of [eyes,mouth,gape,...brows]) o.visible=false
  const arms=[-1,1].map(s=>{
    const shoulder=part(torso,'upper',s*.212*look.girth**.7,.45,0)
    const elbow=part(shoulder,'fore',0,-.25,0)
    const hand=new T.Group()
    hand.position.set(0,-.27,-.02)
    elbow.add(hand)
    return {s,shoulder,elbow,hand}
  })
  const legs=[-1,1].map(s=>{
    const hip=part(hips,'thigh',s*.11,-.024,0)
    return {s,hip,knee:part(hip,'shin',0,-.364,0)}
  })
  root.scale.setScalar(look.tall)
  const now=blank(),goal=blank()
  let destination:{x:number,z:number,speed:number}|null=null
  let stride=0,pace=0,talk=0,open=0,seat=0
  const face=[0,0,1,.5]
  const seed=name.length*1.7+name.charCodeAt(0)*.37
  const self:Figure={
    name,look,root,head,hands:arms.map(a=>a.hand) as [T.Group,T.Group],

    yaw:0,turnTo:null,pose:look.rest,mood:'calm',
    speaking:false,
    gaze:null,
    level:null,
    get position(){return root.position},
    get walking(){return !!destination},
    rest(){self.pose=look.rest;self.mood='calm';self.speaking=false},
    place(x:number,z:number,yaw=self.yaw){
      destination=null
      root.position.set(x,self.level??floor(x,z),z)
      self.yaw=yaw;self.turnTo=null
      root.rotation.y=-yaw
    },
    walk(x:number,z:number,speed=1.6){destination={x,z,speed}},
    settle(){
      if(destination) self.place(destination.x,destination.z,self.turnTo??self.yaw)
      else if(self.turnTo!==null) self.yaw=self.turnTo
      self.turnTo=null
    },
    face(target:number|{x:number,z:number}){
      self.turnTo=typeof target==='number'?target:Math.atan2(target.x-root.position.x,root.position.z-target.z)
    },
    update(dt:number,t:number){
      if(!root.visible) return
      const p=root.position
      let speed=0
      if(destination) {
        const dx=destination.x-p.x,dz=destination.z-p.z,d=Math.hypot(dx,dz)
        speed=Math.min(destination.speed,d/Math.max(dt,.001))
        if(d<.04) destination=null
        else {
          p.x+=dx/d*speed*dt;p.z+=dz/d*speed*dt
          const turn=Math.atan2(dx,-dz)-self.yaw
          self.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*9))
        }
      } else if(self.turnTo!==null) {
        const turn=self.turnTo-self.yaw,a=Math.atan2(Math.sin(turn),Math.cos(turn))
        self.yaw+=a*(1-Math.exp(-dt*6))
        if(Math.abs(a)<.01) self.turnTo=null
        else pace=Math.max(pace,Math.min(.35,Math.abs(a)*.4))
      }
      p.y=self.level??damp(p.y,floor(p.x,p.z),14,dt)
      root.rotation.y=-self.yaw
      pace=damp(pace,speed,9,dt)
      stride+=pace*dt*4.3/look.tall
      talk=damp(talk,Number(self.speaking),6,dt)
      const walk=smooth(pace,.1,1.4),run=smooth(pace,2.6,5)
      for(const f of fields) goal[f]=0
      postures[self.pose](goal,t+seed)
      // Wer geht, lässt die Haltung der Beine los.
      const settled=1-walk
      for(const f of ['lift','pitch','lh','lw','lk','rh','rw','rk'] as const) goal[f]*=settled
      const breath=Math.sin(t*1.9+seed),sway=Math.sin(t*.83+seed)
      goal.bend+=.014*breath-.1*walk-.17*run
      goal.twist+=.02*sway*settled
      goal.nod+=.02*Math.sin(t*1.3+seed)+(old(look)?-.05:0)
      goal.tilt+=.03*sway
      if(self.gaze) {
        const a=Math.atan2(self.gaze.x-p.x,p.z-self.gaze.z)-self.yaw-now.twist
        goal.look+=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.95,.95)
        const d=Math.hypot(self.gaze.x-p.x,self.gaze.z-p.z)
        goal.nod+=clamp(Math.atan2(self.gaze.y-p.y-1.5*look.tall,Math.max(.6,d)),-.5,.6)
      }
      if(talk>.01) {
        // Reden geht durch den ganzen Körper, nicht nur durch den Mund.
        const k=talk*look.hands,u=t*(1.9+.5*look.hands)+seed
        goal.nod+=talk*.05*Math.sin(t*5.1+seed);goal.tilt+=talk*.045*Math.sin(t*2.3)
        if(['idle','talk','hips','behind','crossed'].includes(self.pose) && k>.3) {
          const rise=.5+.5*Math.sin(u),other=.5+.5*Math.sin(u*.71+2)
          goal.ra+=k*(.34+.46*rise);goal.re+=k*(.5+.5*Math.sin(u*1.63));goal.ro+=k*.14*other
          goal.la+=k*.26*other;goal.le+=k*.42*other
        }
      }
      const swing=Math.sin(stride)*walk,amp=.58+.3*run
      goal.lh+=amp*swing;goal.rh-=amp*swing
      goal.lk-=walk*(.1+(.62+.6*run)*Math.max(0,Math.cos(stride)));goal.rk-=walk*(.1+(.62+.6*run)*Math.max(0,-Math.cos(stride)))
      if(look.gown) {goal.lh*=.55;goal.rh*=.55;goal.lk*=.6;goal.rk*=.6}
      goal.la-=.5*swing;goal.ra+=.5*swing
      goal.le+=walk*.2+run*.8;goal.re+=walk*.2+run*.8
      goal.lift+=walk*.026*Math.cos(stride*2)-.02*run
      const quick=self.pose==='slash'?26:self.pose==='hammer'?18:self.pose==='cheer' || self.pose==='afraid'?13:walk>.2?13:6.5
      for(const f of fields) now[f]=damp(now[f],goal[f],quick,dt)
      seat=damp(seat,self.pose==='seiza'?1:self.pose==='kneel'?.62:0,6,dt)
      body.position.y=0
      hips.position.y=.78+now.lift
      hips.rotation.set(now.pitch,0,0)
      skirt.rotation.set(-.2*now.lift-.06*walk,now.twist*.3,0)
      skirt.scale.set(1+.1*seat+.03*Math.abs(swing),1-seat*(look.gown?.72:.35),1+.34*seat+.05*Math.abs(swing))
      torso.rotation.set(now.bend,-now.twist,now.lean,'YXZ')
      torso.scale.set(1+.007*breath,1,1+.018*breath)
      cape.rotation.set(-now.bend*.8+.16*walk+.3*run,0,0)
      head.rotation.set(now.nod,-now.look,now.tilt,'YXZ')
      for(const {s,shoulder,elbow} of arms) {
        const left=s<0
        shoulder.rotation.set(left?now.la:now.ra,(left?now.lt:now.rt),s*(left?now.lo:now.ro),'YXZ')
        elbow.rotation.x=left?now.le:now.re
      }
      for(const {s,hip,knee} of legs) {
        const left=s<0
        hip.rotation.set(left?now.lh:now.rh,0,s*(left?now.lw:now.rw))
        knee.rotation.x=left?now.lk:now.rk
      }
      if(look.mask) return
      const want=faces[self.mood]
      for(let i=0;i<4;i++) face[i]=damp(face[i],want[i],8,dt)
      const blink=1-.94*(1-smooth(Math.abs((t+seed)%4.3-3.4),.02,.11))
      eyes.scale.y=face[2]*blink
      brows.forEach((b,i)=>{
        const s=i?1:-1
        b.position.y=.066+face[0]+.008*talk*Math.sin(t*3.1+seed)
        b.rotation.z=s*face[1]
      })
      const syllable=talk*(.35+.65*Math.max(0,Math.sin(t*15.3+Math.sin(t*6.1)*2.2)))
      open=damp(open,Math.max(syllable,self.mood==='surprised'?.55:self.mood==='afraid'?.22:0),24,dt)
      gape.visible=open>.07
      gape.scale.set(.75+.35*open,.25+1.05*open,1)
      mouth.visible=open<.3
      mouth.scale.set(1+.14*Math.abs(face[3]),face[3]*1.15,1)
    },
    eyeLine(out){return out.set(root.position.x,root.position.y+(1.5+now.lift)*look.tall,root.position.z)},
    dispose(){root.removeFromParent()}
  }
  return self
}
const old=(look:Look)=>!!look.old

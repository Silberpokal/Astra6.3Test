import { noise, random, type Point } from '../geometry'
import { type Brush, Clay, coat, type Cut, fade, flat, over, then } from './clay'
import type { Kind } from './kinds'
import { limbs, quad, tail, type Plan } from './quad'

// Steinbock, Wildpferd und Sturmyak: Huftiere, an Hörnern, Mähne und Zotteln zu erkennen.

const ibex:Plan={
  hips:[0,.84,-.36],chest:[0,.86,-.04],neck:[0,.86,.34],nape:[0,1.06,.45],head:[0,1.2,.53],eyes:[0,1.235,.64],ear:[.07,1.25,.55],
  tail:[[0,.92,-.54],[0,.92,-.58],[0,.9,-.62],[0,.88,-.65]],
  front:[[.11,.78,.24],[.135,.56,.17],[.125,.31,.2],[.125,0,.2]],
  hind:[[.11,.79,-.35],[.145,.58,-.23],[.125,.37,-.46],[.125,0,-.41]],
  muzzle:[0,1.1,.85],drop:.52,seat:.4,supple:.5,curl:.35,perk:.6,bow:[1,.3,-.62],stoop:.22
}
const ibexRig=quad(ibex)
type GoatLook={top:number,low:number,ink:number,dark:number,beard:number,iris:number,
  /** Ersetzt die Hörner. */
  crown?(c:Clay,s:number):void}
const goats=(o:GoatLook)=>(q:number)=>{
    const c=new Clay(q)
    const pelt=coat({top:o.top,low:o.low,at:-.4,soft:.6,ink:o.ink,mark:.5,grain:.55})
    const body=then(pelt,over(o.dark,d=>fade(d.y,.5,.3)*fade(d.nz,-.5,.3)+fade(d.ny,.75,.95)*.55),over(o.low,d=>fade(d.z,-.5,-.56)*fade(d.y,.95,.85)))
    const trunk=c.loft([
      [0,.86,-.56,.085,.1,0],[0,.84,-.48,.16,.185,0],[0,.82,-.32,.195,.225,0],[0,.79,-.1,.2,.215,.5],[0,.78,.1,.205,.235,1],[0,.81,.27,.185,.245,1],
      [0,.91,.39,.14,.2,1.8],[0,1.03,.46,.108,.15,2.6],[0,1.14,.52,.092,.12,3.4],[0,1.2,.55,.082,.095,3.9]
    ],{brush:body,sides:17,steps:4,wrap:[5,3]})
    limbs(c,ibex,trunk,body,[[.075,.15],[.07,.105],[.05,.062],[.037,.045],[.037,.042],[.026,.031],[.031,.036]],
      [[.1,.18],[.088,.14],[.056,.078],[.038,.05],[.033,.046],[.027,.033],[.031,.037]],{hoof:.045,color:0x1f1a1c})
    tail(c,ibex,[0,.83,-.69],[.03,.04,.036,.026,.008],then(pelt,over(o.dark,d=>fade(d.s,.2,.7))))
    const face=then(pelt,over(o.low,d=>fade(d.z,.76,.82)+fade(d.ny,-.2,-.7)*.7),over(o.dark,d=>fade(d.ny,.5,.85)*fade(d.z,.6,.72)*fade(d.z,.82,.76)*.8))
    c.loft([[0,1.215,.48,.062,.075,4],[0,1.24,.55,.092,.1,4],[0,1.22,.64,.086,.092,4],[0,1.17,.73,.063,.07,4],[0,1.135,.8,.052,.055,4],[0,1.125,.84,.045,.045,4]],{brush:face,sides:14,steps:3})
    c.ball([0,1.145,.872],[.034,.022,.014],4,flat(0x2a1f20,{grain:0}),{sides:8})
    for(const s of [1,-1]){
      const i=s>0?0:1
      c.eye([s*.08,1.245,.645],.026,5,{iris:o.iris,out:[s,.06,.4]})
      c.leaf([s*.075,1.265,.55],[s*.21,1.3,.5],.04,[s*.1,.3,1],6+i,pelt,{camber:-.5,peak:.5,bend:-.1})
      c.leaf([s*.085,1.268,.557],[s*.195,1.297,.512],.026,[s*.1,.3,1],6+i,flat(0xe3c2ad,{grain:.3}),{camber:-.5,peak:.5,bend:-.1})
      if(o.crown) {o.crown(c,s);continue}
      // Hörner: ein Meter Bogen mit tiefen Jahresringen.
      const path:Point[]=[[.042,1.3,.57],[.055,1.46,.575],[.085,1.64,.5],[.125,1.77,.34],[.165,1.79,.14],[.2,1.7,-.04],[.22,1.56,-.14]]
      const rings=c.fine?30:9,cuts:Cut[]=[]
      for(let j=0;j<=rings;j++){
        const t=j/rings*(path.length-1),k=Math.min(path.length-2,Math.floor(t)),u=t-k
        const at=(axis:number)=>{
          const p=[path[Math.max(0,k-1)],path[k],path[k+1],path[Math.min(path.length-1,k+2)]].map(v=>v[axis])
          return .5*(2*p[1]+(p[2]-p[0])*u+(2*p[0]-5*p[1]+4*p[2]-p[3])*u*u+(3*p[1]-p[0]-3*p[2]+p[3])*u**3)
        }
        const r=(.05*(1-j/rings)**.7+.006)*(c.fine?(j%2?1.13:.9):1)
        cuts.push([at(0)*s,at(1),at(2),r*.78,r,4])
      }
      c.loft(cuts,{brush:then(flat(0x5c4a3e,{grain:.5}),d=>{d.tint.multiplyScalar(.75+.5*fade(Math.sin(d.s*rings*Math.PI),-.6,.6))},over(0x2b2223,d=>fade(d.s,.6,1)*.7)),sides:9,steps:1,caps:[0,1.5]})
    }
    c.fluff(trunk,{count:80,length:[.06,.13],width:.016,flow:[0,-1,-.25],lift:.3,seed:8,where:(_x,y,z)=>fade(z,.3,.42)*fade(y,1.15,1)})
    for(let i=0;i<(c.fine?14:5);i++){
      const a=i*2.4,r=.018*Math.sqrt(i/14)
      c.leaf([Math.cos(a)*r,1.1,.77+Math.sin(a)*r*1.5],[Math.cos(a)*r*1.4,.94-.03*(i%3),.735+Math.sin(a)*r],.012,[Math.cos(a),0,Math.sin(a)],4,flat(i%3?o.beard:o.ink),{steps:3,root:.8})
    }
    return c
}
export const steinbock:Kind={
  name:'Steinbock',biome:3,...ibexRig,size:[1,1.22],radius:.6,
  ways:{move:'ground',walk:1.05,run:7.5,herd:[3,6],space:3,fear:7.5,curious:.35,range:26,slope:1.5,
    mood:{graze:3.4,rest:1.6,roam:2.2,watch:2.4,play:.8}},
  sculpt:goats({top:0x7d6553,low:0xe9dcc8,ink:0x53402f,dark:0x3a2c27,beard:0x4a392f,iris:0xd9a13a}),
  pose:ibexRig.pose
}

const horse:Plan={
  hips:[0,1.28,-.55],chest:[0,1.28,-.1],neck:[0,1.2,.5],nape:[0,1.62,.78],head:[0,1.88,.93],eyes:[0,1.885,1.08],ear:[.055,2.0,.95],
  tail:[[0,1.37,-.84],[0,1.22,-.99],[0,.98,-1.05],[0,.72,-1.07]],
  front:[[.15,1.15,.38],[.175,.85,.28],[.16,.47,.32],[.16,0,.32]],
  hind:[[.15,1.18,-.54],[.19,.87,-.36],[.165,.55,-.71],[.165,0,-.63]],
  muzzle:[0,1.62,1.45],drop:.82,seat:.6,supple:.38,curl:.3,curve:.03,perk:-.16,bow:[1,.42,-.5],stoop:.24,lift:.17
}
const horseRig=quad(horse)
type HorseLook={top:number,low:number,ink:number,sock:number,dapple:number,blaze:number,muzzle:number,mane:readonly [number,number],
  /** Leuchten von Mähne, Blesse und Fesseln. */
  ember:number}
const horses=(o:HorseLook)=>(q:number)=>{
    const c=new Clay(q),rng=random(55)
    const pelt=coat({top:o.top,low:o.low,at:-.5,soft:.8,ink:o.ink,mark:.3,grain:.28})
    const body=then(pelt,over(o.sock,d=>fade(d.y,.62,.4)),over(o.mane[1],d=>o.ember*fade(d.y,.2,.08),o.ember),over(o.dapple,d=>.35*fade(noise(d.x*11+d.z*9,d.y*11),.55,.75)*fade(d.ny,-.2,.5)))
    const trunk=c.loft([
      [0,1.27,-.86,.1,.125,0],[0,1.23,-.76,.2,.235,0],[0,1.21,-.56,.25,.285,0],[0,1.15,-.26,.24,.275,.4],[0,1.12,.05,.25,.295,1],[0,1.14,.32,.235,.315,1],
      [0,1.24,.52,.175,.285,1.6],[0,1.44,.67,.118,.215,2.2],[0,1.66,.81,.088,.16,2.8],[0,1.82,.91,.075,.125,3.6]
    ],{brush:body,sides:19,steps:4,wrap:[5,2]})
    limbs(c,horse,trunk,body,[[.1,.21],[.092,.15],[.064,.085],[.05,.06],[.05,.056],[.032,.04],[.038,.046]],
      [[.13,.26],[.122,.21],[.076,.115],[.05,.068],[.046,.066],[.035,.043],[.04,.048]],{hoof:.066,color:0x2a2022},.18)
    const face=then(pelt,over(o.blaze,d=>fade(Math.abs(d.x),.034,.018)*fade(d.ny,.1,.5)*fade(d.z,1.0,1.06),o.ember),over(o.muzzle,d=>fade(d.z,1.34,1.44)*.9))
    c.loft([[0,1.88,.88,.068,.1,4],[0,1.885,.98,.092,.13,4],[0,1.82,1.1,.084,.118,4],[0,1.73,1.23,.061,.08,4],[0,1.665,1.34,.055,.064,4],[0,1.64,1.41,.052,.052,4]],{brush:face,sides:15,steps:3})
    for(const s of [1,-1]){
      const i=s>0?0:1
      c.eye([s*.083,1.888,1.06],.03,5,{iris:o.ember?0xffb03a:0x4a2512,glow:o.ember,out:[s,.06,.45]})
      c.ball([s*.032,1.655,1.442],[.014,.018,.012],4,flat(0x150d10,{grain:0}),{sides:7})
      c.leaf([s*.045,1.985,.945],[s*.07,2.15,.945],.036,[s*.35,0,1],6+i,pelt,{camber:-.7,root:.75,peak:.3})
      c.leaf([s*.048,1.99,.953],[s*.07,2.125,.953],.023,[s*.35,0,1],6+i,flat(0x5d3524,{grain:.3}),{camber:-.7,root:.75,peak:.3})
    }
    // Mähne: Strähnen in zwei Lagen, die nach beiden Seiten fallen und nach hinten wehen.
    const strand:Brush=d=>{d.tint.setHex(o.mane[0]).lerp(d.ink.setHex(o.mane[1]),fade(d.s,.1,.9));d.ink.copy(d.tint);d.grain=.5;d.glow=o.ember*fade(d.s,.25,1)}
    const crest:readonly [number,number,number][]=[[2.0,.98,4],[1.96,.88,3.4],[1.84,.78,3],[1.7,.68,2.6],[1.56,.57,2.2],[1.44,.45,1.6],[1.4,.34,1]]
    const locks=c.fine?120:34
    for(let i=0;i<locks;i++){
      const t=i/(locks-1)*(crest.length-1),k=Math.min(crest.length-2,Math.floor(t)),u=t-k
      const y=crest[k][0]+(crest[k+1][0]-crest[k][0])*u,z=crest[k][1]+(crest[k+1][1]-crest[k][1])*u,j=crest[k][2]+(crest[k+1][2]-crest[k][2])*u
      const s=i%5<2?-1:1,l=(.34+rng()*.24)*(1-.3*t/(crest.length-1))
      c.leaf([s*.01,y-.02,z],[s*(.15+rng()*.1),y-l*(.5+rng()*.3),z-l*(.4+rng()*.5)],.042+rng()*.02,[s*.8,.8,-.2],j,strand,{steps:4,root:.75,peak:.35,bend:-.28,camber:.3})
    }
    for(let i=0;i<(c.fine?14:5);i++) c.leaf([(rng()-.5)*.05,2.0,.96],[(rng()-.5)*.13,1.9-rng()*.09,1.16+rng()*.05],.026,[0,.7,1],4,strand,{steps:4,root:.8,bend:.16})
    const dock=tail(c,horse,[0,.56,-1.06],[.04,.05,.04,.03,.012],strand)
    void dock
    for(let i=0;i<(c.fine?58:16);i++){
      const t=rng()**1.4*2.6,k=Math.floor(t),u=t-k,a=horse.tail[k],b=horse.tail[Math.min(3,k+1)]
      const p:Point=[(rng()-.5)*.05,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u],l=.42+rng()*.3
      c.leaf(p,[p[0]*3+(rng()-.5)*.16,p[1]-l,p[2]-.06-rng()*.2],.042,[(rng()-.5),.2,-1],[Math.min(10.9,8+t),11],strand,{steps:4,root:.6,bend:.14})
    }
    return c
}
export const wildpferd:Kind={
  name:'Wildpferd',biome:5,...horseRig,size:[.96,1.12],radius:.9,
  ways:{move:'ground',walk:1.5,run:13,herd:[4,7],space:4.6,fear:8,curious:.6,range:42,slope:.6,
    mood:{graze:4.4,roam:3,watch:1.4,play:1.5,rest:.8,drink:1}},
  sculpt:horses({top:0xa8571f,low:0xd99a56,ink:0xc98748,sock:0x2b1a18,dapple:0xe9b066,blaze:0xfff6e8,muzzle:0x3a2220,mane:[0xd9b480,0xfff3d8],ember:0}),
  pose:horseRig.pose
}

const yak:Plan={
  hips:[0,1.12,-.58],chest:[0,1.18,-.1],neck:[0,1.14,.5],nape:[0,1.16,.7],head:[0,1.16,.86],eyes:[0,1.2,1.0],ear:[.13,1.2,.86],
  tail:[[0,1.2,-.88],[0,1.02,-.98],[0,.8,-1.0],[0,.58,-1.0]],
  front:[[.17,.98,.36],[.2,.7,.28],[.19,.38,.33],[.19,0,.33]],
  hind:[[.17,1.0,-.56],[.22,.74,-.4],[.19,.44,-.7],[.19,0,-.62]],
  muzzle:[0,.93,1.22],drop:.62,seat:.5,supple:.3,curl:.2,curve:.02,perk:-.2,bow:[1,.5,-.5],stoop:.16,lift:.12,gallops:true
}
const yakRig=quad(yak)
type YakLook={top:number,low:number,ink:number,frost:number,
  /** Strähnen am Bauch, Fellspitzen, Schnauze. */
  skirt:number,tip:number,nose:number,iris:number,glow:number
  /** Ersetzt die Hörner. */
  crown?(c:Clay,s:number):void,extra?(c:Clay):void}
const yaks=(o:YakLook)=>(q:number)=>{
    const c=new Clay(q),rng=random(140)
    const pelt=coat({top:o.top,low:o.low,at:-.1,soft:1.2,ink:o.ink,mark:.4,grain:.7})
    const body=then(pelt,over(o.frost,d=>.55*fade(d.ny,.62,.95)))
    const trunk=c.loft([
      [0,1.16,-.9,.12,.14,0],[0,1.1,-.78,.25,.28,0],[0,1.08,-.54,.3,.34,0],[0,1.08,-.24,.3,.36,.4],[0,1.12,.06,.32,.4,1],[0,1.15,.32,.31,.41,1],
      [0,1.13,.54,.25,.33,1.7],[0,1.13,.7,.19,.23,2.6],[0,1.15,.82,.15,.17,3.5]
    ],{brush:body,sides:19,steps:4,wrap:[5,2]})
    limbs(c,yak,trunk,body,[[.13,.2],[.12,.16],[.085,.1],[.066,.075],[.062,.068],[.048,.054],[.056,.062]],
      [[.16,.24],[.15,.2],[.095,.12],[.066,.08],[.06,.074],[.05,.056],[.056,.064]],{hoof:.078,color:0x15141f},.2)
    // Zottelrock: lange Strähnen rund um den Rumpf bis fast auf den Boden.
    c.fluff(trunk,{count:o.skirt,length:[.3,.52],width:.034,flow:[0,-1,-.12],lift:.16,droop:.1,seed:2,where:(_x,y,z,ny)=>fade(ny,.45,-.2)*fade(y,.75,.95)*fade(z,.66,.5)})
    c.fluff(trunk,{count:170,length:[.12,.22],width:.034,flow:[0,-.6,-1],lift:.35,seed:21,tip:o.tip,where:(_x,_y,_z,ny)=>fade(ny,.2,.6)})
    const face=then(pelt,over(o.nose,d=>fade(d.z,1.08,1.16)*.9),over(o.low,d=>fade(d.z,.95,.88)*.5))
    const skull=c.loft([[0,1.17,.8,.12,.14,4],[0,1.19,.9,.16,.165,4],[0,1.14,1.0,.145,.15,4],[0,1.04,1.1,.11,.115,4],[0,.965,1.18,.098,.09,4],[0,.945,1.22,.086,.072,4]],{brush:face,sides:15,steps:3})
    c.fluff(skull,{count:70,length:[.12,.22],width:.026,flow:[0,-1,.35],lift:.35,seed:13,where:(_x,y,z)=>fade(y,1.2,1.3)*fade(z,1.06,.98)})
    c.fluff(skull,{count:44,length:[.1,.2],width:.02,flow:[0,-1,-.2],lift:.2,seed:17,where:(_x,_y,z,ny)=>fade(ny,-.1,-.6)*fade(z,1.16,1.06)})
    const horn=then(flat(0xe9e2f5,{grain:.5}),over(0x3a3560,d=>fade(d.s,.35,0)),over(0x6fc8ff,d=>fade(d.s,.55,.95),.8))
    for(const s of [1,-1]){
      const i=s>0?0:1
      c.eye([s*.135,1.185,1.0],.03,5,{iris:o.iris,glow:o.glow,out:[s,.05,.6]})
      c.ball([s*.045,.965,1.275],[.022,.018,.012],4,flat(0x1a1828,{grain:0}),{sides:7})
      c.leaf([s*.13,1.22,.86],[s*.35,1.15,.82],.06,[0,.3,1],6+i,pelt,{camber:-.5,peak:.5,bend:-.1})
      if(o.crown) {o.crown(c,s);continue}
      c.loft([[s*.1,1.3,.88,.06,.06,4],[s*.28,1.34,.88,.055,.055,4],[s*.46,1.42,.93,.044,.044,4],[s*.53,1.6,.98,.03,.03,4],[s*.47,1.78,.98,.007,.007,4]],{brush:horn,sides:10,steps:4,caps:[0,1.5]})
      if(c.fine) for(let j=0;j<7;j++){
        // Kleine Funkenzacken an den Hornspitzen.
        const a=rng()*Math.PI*2,h=1.6+rng()*.2,x=s*(.5-rng()*.04)
        c.leaf([x,h,.98],[x+Math.cos(a)*.11,h+.05+rng()*.07,.98+Math.sin(a)*.11],.007,[0,1,.2],4,flat(0x8fdcff,{glow:1.7,grain:0}),{steps:2,root:1})
      }
    }
    tail(c,yak,[0,.42,-1.0],[.05,.05,.045,.045,.02],pelt)
    for(let i=0;i<(c.fine?30:10);i++){
      const t=1+rng()*1.8,k=Math.floor(t),u=t-k,a=yak.tail[k],b=yak.tail[Math.min(3,k+1)]
      const p:Point=[(rng()-.5)*.05,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u],l=.28+rng()*.22
      c.leaf(p,[p[0]*3.4,p[1]-l,p[2]-.04-rng()*.12],.034,[rng()-.5,.2,-1],[Math.min(10.9,8+t),11],pelt,{steps:3,root:.7,bend:.1})
    }
    o.extra?.(c)
    return c
}
export const sturmyak:Kind={
  name:'Sturmyak',biome:8,...yakRig,size:[.98,1.2],radius:1,
  ways:{move:'ground',walk:.95,run:7.5,herd:[3,5],space:4.4,fear:4.5,curious:.45,range:28,slope:.8,
    mood:{graze:4.4,rest:2.2,roam:2,watch:1}},
  sculpt:yaks({top:0x3f3f63,low:0x23233d,ink:0x6f71a8,frost:0x9c9bd0,skirt:420,tip:0x8c8dc4,nose:0xb9b7d6,iris:0x8fd8ff,glow:.5}),
  pose:yakRig.pose
}

/** Korallenziege: klettert in den roten Wänden, trägt Korallen statt Hörnern. */
export const korallenziege:Kind={
  ...steinbock,name:'Korallenziege',biome:7,size:[.85,1.05],
  ways:{...steinbock.ways,herd:[3,5],curious:.6,fear:6},
  sculpt:goats({top:0xf2c4ae,low:0xfff3e8,ink:0xd98f7c,dark:0xb5574f,beard:0xffe1d0,iris:0x2a7d86,crown(c,s) {
    const reef=then(flat(0xe8505f,{grain:.5}),over(0xffb9a0,d=>fade(d.s,.45,.95)),over(0xfff0dc,d=>fade(d.s,.92,1),.5))
    const stem=(path:readonly Point[],r:number)=>c.loft(path.map((p,i):Cut=>[p[0]*s,p[1],p[2],r*(1-.55*i/(path.length-1)),r*(1-.55*i/(path.length-1)),4]),{brush:reef,sides:8,steps:3,caps:[0,1]})
    stem([[.045,1.3,.56],[.075,1.42,.55],[.13,1.53,.5],[.17,1.66,.47]],.03)
    stem([[.085,1.44,.545],[.07,1.55,.6],[.085,1.66,.63]],.021)
    stem([[.13,1.53,.5],[.215,1.58,.5],[.265,1.68,.52]],.02)
    stem([[.12,1.51,.51],[.13,1.58,.42],[.12,1.69,.38]],.019)
    if(c.fine) for(const p of [[.17,1.67,.47],[.085,1.67,.63],[.265,1.69,.52],[.12,1.7,.38]] as Point[]) c.ball([p[0]*s,p[1],p[2]],[.018,.016,.018],4,flat(0xffe3cf,{glow:.35,grain:0}),{sides:8})
  }})
}
/** Ascheross: Fell wie erkaltete Lava, die Mähne ist es nicht. */
export const ascheross:Kind={
  ...wildpferd,name:'Ascheross',biome:1,
  ways:{...wildpferd.ways,herd:[2,4],curious:.35,fear:9},
  sculpt:horses({top:0x2f282d,low:0x54444a,ink:0x120d11,sock:0x171116,dapple:0x7a5a52,blaze:0xff8a3a,muzzle:0x120d11,mane:[0xb32a12,0xffb347],ember:.85})
}
/** Zottelrind: die Kuh der Dörfer, mit Blütenkranz zwischen den Hörnern. */
export const zottelrind:Kind={
  ...sturmyak,name:'Zottelrind',biome:-1,tame:'yard',size:[.88,1],
  ways:{...sturmyak.ways,herd:[2,3],space:3.6,fear:1.3,curious:.7,walk:.85,run:6,range:13,mood:{graze:5,rest:2.6,roam:1.6,watch:.8}},
  sculpt:yaks({top:0xa9592a,low:0x7a3a1e,ink:0x5e2812,frost:0xd99a5c,skirt:150,tip:0xd58c4c,nose:0xe7b9a4,iris:0x4a2a16,glow:0,crown(c,s) {
    c.loft([[s*.1,1.3,.87,.055,.055,4],[s*.27,1.31,.87,.05,.05,4],[s*.43,1.38,.92,.038,.038,4],[s*.5,1.52,.98,.007,.007,4]],
      {brush:then(flat(0xf0dfc0,{grain:.4}),over(0x4a3426,d=>fade(d.s,.72,1))),sides:10,steps:4,caps:[0,1.4]})
  },extra(c) {
    const rng=random(31),blooms=c.fine?9:4
    for(let i=0;i<blooms;i++) {
      const a=(i/(blooms-1)-.5)*2.3,p:Point=[Math.sin(a)*.14,1.335-.05*Math.abs(a),.93+.03*Math.cos(a)],color=[0xffd9e6,0xfff0c4,0xff9ab5][i%3]
      for(let j=0;j<5;j++) {const b=j*Math.PI*.4+rng();c.leaf(p,[p[0]+Math.cos(b)*.036,p[1]+.02,p[2]+Math.sin(b)*.036],.016,[0,1,.2],4,flat(color,{grain:.1}),{steps:2,root:.45})}
      c.ball([p[0],p[1]+.013,p[2]],[.009,.007,.009],4,flat(0xf2b33a,{grain:0}),{sides:6})
    }
  }})
}
/** Dorfziege: gescheckt, frech, mit kurzen Hörnern. */
export const dorfziege:Kind={
  ...steinbock,name:'Dorfziege',biome:-1,tame:'yard',size:[.74,.88],
  ways:{...steinbock.ways,herd:[2,4],space:2.2,fear:1.2,curious:1,walk:.95,run:6,range:13,mood:{graze:3.6,rest:1.4,roam:2.2,watch:1.2,play:1.4}},
  sculpt:goats({top:0xf1e6d2,low:0xffffff,ink:0x8a6a4e,dark:0x7a5238,beard:0xfff4e0,iris:0xe0b04a,crown(c,s) {
    c.loft([[s*.042,1.3,.57,.03,.036,4],[s*.055,1.4,.545,.026,.031,4],[s*.085,1.48,.47,.018,.022,4],[s*.115,1.5,.38,.005,.006,4]],
      {brush:then(flat(0x8b7560,{grain:.6}),over(0x43352d,d=>fade(d.s,.6,1))),sides:9,steps:4,caps:[0,1.4]})
  }})
}
/** Moorbüffel: schwer, nass und meistens mit einem kleinen Garten auf dem Rücken. */
export const moorbueffel:Kind={
  ...sturmyak,name:'Moorbüffel',biome:6,size:[1,1.18],
  ways:{...sturmyak.ways,herd:[2,4],fear:3.6,curious:.5,walk:.8,mood:{graze:4,rest:3,roam:1.8,watch:.8,drink:1.4}},
  sculpt:yaks({top:0x4a4438,low:0x2a2a22,ink:0x23211a,frost:0x7d8a4c,skirt:110,tip:0x6b7a45,nose:0x8f8a78,iris:0xd9c46a,glow:.15,crown(c,s) {
    // Flache Hörner, die erst zur Seite und dann nach hinten schwingen.
    c.loft([[s*.1,1.28,.86,.07,.05,4],[s*.3,1.29,.8,.066,.042,4],[s*.52,1.3,.64,.054,.034,4],[s*.6,1.36,.44,.036,.024,4],[s*.54,1.44,.3,.008,.008,4]],
      {brush:then(flat(0x5d564c,{grain:.7}),over(0x2b2822,d=>fade(d.s,.55,1))),sides:10,steps:4,caps:[0,1.3]})
  },extra(c) {
    const rng=random(66),n=c.fine?110:34
    for(let i=0;i<n;i++) {
      const z=.4-rng()*1.1,a=(rng()-.5)*1.5,x=Math.sin(a)*.27,y=1.1+Math.cos(a)*(z>-.1?.38:.33),l=.05+rng()*.1,b=rng()*Math.PI*2
      c.leaf([x,y-.02,z],[x+Math.sin(a)*l*.5+Math.cos(b)*.04,y+l,z+Math.sin(b)*.04],.016+rng()*.01,[Math.cos(b),.2,Math.sin(b)],z>-.15?1:0,
        flat(i%4?0x6f9a3c:0xa9c45a,{grain:.3}),{steps:2,root:.7})
      if(c.fine && i%13===0) c.ball([x,y+l,z],[.02,.016,.02],z>-.15?1:0,flat(i%2?0xfff3dc:0x9df0c4,{glow:i%2?.1:.7,grain:0}),{sides:7})
    }
  }})
}

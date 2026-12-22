import { mix, noise, random, tau, type Point } from '../geometry'
import { type Brush, Clay, coat, type Cut, fade, flat, over, then, weave } from './clay'
import { type Beast, lid, type Kind } from './kinds'
import { limbs, quad, tail, type Plan } from './quad'
import { type Joint, leg, type Skeleton } from './rig'

// Wolkenschaf, Schweine und Goldhuhn. Rind und Ziege stehen bei den Huftieren, sie teilen deren Bauplan.

/** Punkt und Gelenk auf einem Rumpf aus Querschnitten: z entlang des Körpers, a rundum (Pi/2 = oben). */
function skin(cuts:readonly Cut[],z:number,a:number,out=1):{p:Point,joint:number} {
  let i=1
  while(i<cuts.length-1 && cuts[i][2]<z) i++
  const u=cuts[i-1],v=cuts[i],t=Math.min(1,Math.max(0,(z-u[2])/(v[2]-u[2]))),m=(k:number)=>mix(u[k],v[k],t)
  return {p:[Math.cos(a)*m(3)*out,m(1)+Math.sin(a)*m(4)*out,z],joint:m(5)}
}

const sheep:Plan={
  hips:[0,.68,-.3],chest:[0,.68,-.04],neck:[0,.69,.27],nape:[0,.8,.37],head:[0,.88,.43],eyes:[0,.905,.53],ear:[.075,.92,.45],
  tail:[[0,.72,-.46],[0,.64,-.5],[0,.56,-.51],[0,.49,-.51]],
  front:[[.1,.58,.2],[.12,.41,.14],[.11,.21,.17],[.11,0,.17]],
  hind:[[.1,.6,-.29],[.13,.43,-.19],[.112,.26,-.37],[.112,0,-.33]],
  muzzle:[0,.79,.72],drop:.36,seat:.3,supple:.4,curl:.3,curve:.02,perk:.3,bow:[1,.35,-.55],stoop:.2
}
const sheepRig=quad(sheep)
export const wolkenschaf:Kind={
  name:'Wolkenschaf',biome:-1,tame:'yard',...sheepRig,size:[.95,1.12],radius:.5,
  ways:{move:'ground',walk:.85,run:5.6,herd:[4,6],space:1.7,fear:1.6,curious:.7,range:15,slope:.8,
    mood:{graze:5.4,rest:2.4,roam:1.6,watch:.9,play:.4}},
  sculpt(q) {
    const c=new Clay(q),rng=random(1207)
    const wool:Brush=coat({top:0xfff6e6,low:0xe6d9d6,at:-.2,soft:1.1,ink:0xcdbfc9,mark:.35,grain:.5})
    const dark=coat({top:0x51464f,low:0x6d5d62,at:-.2,soft:.8,ink:0x2e272f,mark:.3,grain:.3})
    const cuts:Cut[]=[
      [0,.68,-.47,.1,.11,0],[0,.67,-.4,.19,.2,0],[0,.665,-.24,.225,.235,0],[0,.655,-.04,.225,.23,.5],[0,.66,.14,.215,.23,1],[0,.685,.27,.17,.2,1.2],
      [0,.75,.35,.125,.145,2.3],[0,.82,.4,.095,.105,3.2],[0,.875,.44,.08,.085,3.8]
    ]
    const trunk=c.loft(cuts,{brush:wool,sides:18,steps:3,wrap:[4,4]})
    limbs(c,sheep,trunk,dark,[[.07,.13],[.062,.09],[.043,.05],[.031,.036],[.029,.033],[.023,.027],[.026,.03]],
      [[.09,.16],[.08,.12],[.05,.066],[.034,.043],[.03,.04],[.024,.029],[.027,.031]],{hoof:.038,color:0x1f1a1e},.05)
    // Wolle: runde Flocken, dicht versetzt, jede etwas anders. Sie lösen den Umriss auf wie eine Wolke.
    const count=c.fine?96:44
    for(let i=0;i<count;i++) {
      const v=(i+.5)/count,z=-.45+v*.74,a=i*2.399963,{p,joint}=skin(cuts,z,a,.95)
      const r=(.062+rng()*.03)*(1-.35*fade(z,.2,.32))*(c.fine?1:1.35)
      if(Math.sin(a)<-.75 && c.fine && i%2) continue
      c.ball(p,[r,r*.92,r],Math.min(joint,1),wool,{sides:8,wrap:[2,1.4]})
    }
    // Haube auf der Stirn.
    for(let i=0;i<(c.fine?9:4);i++) {const a=i*2.4,r=.016*Math.sqrt(i);c.ball([Math.cos(a)*r,.965-.006*i*.6,.44+Math.sin(a)*r],[.036,.03,.034],4,wool,{sides:7})}
    const dock=c.ball([0,.66,-.5],[.055,.085,.05],8,wool,{sides:9})
    c.fluff(dock,{count:20,length:[.03,.05],width:.014,flow:[0,-1,-.3],lift:.4,seed:4})
    c.loft([[0,.885,.4,.062,.07,4],[0,.905,.46,.08,.084,4],[0,.888,.54,.07,.075,4],[0,.845,.62,.048,.053,4],[0,.812,.69,.041,.041,4],[0,.803,.715,.034,.03,4]],
      {brush:then(dark,over(0x8d7a7c,d=>fade(d.z,.68,.73)*.7)),sides:14,steps:4})
    c.ball([0,.82,.738],[.02,.012,.008],4,flat(0x1c1519,{grain:0}),{sides:8})
    for(const s of [1,-1]) {
      const i=s>0?0:1
      c.eye([s*.068,.91,.535],.0225,5,{iris:0xd9a03a,out:[s,.06,.4]})
      c.leaf([s*.07,.925,.45],[s*.215,.9,.42],.038,[s*.1,.35,1],6+i,dark,{camber:-.5,peak:.5,bend:-.18,steps:5})
      c.leaf([s*.082,.927,.457],[s*.198,.905,.431],.024,[s*.1,.35,1],6+i,flat(0xc99a94,{grain:.3}),{camber:-.5,peak:.5,bend:-.18,steps:4})
      // Schneckenhörner mit Jahresringen.
      const rings=c.fine?26:9,horn:Cut[]=[]
      for(let j=0;j<=rings;j++) {
        const u=j/rings,b=.7-u*5.2,r=.074*(1-.45*u),w=(.028*(1-u)**.7+.004)*(c.fine?(j%2?1.1:.92):1)
        horn.push([s*(.05+.075*u),.955+Math.sin(b)*r-.045,.43+Math.cos(b)*r-.05,w,w,4])
      }
      c.loft(horn,{brush:then(flat(0xc9ad86,{grain:.5}),over(0x6d5642,d=>fade(d.s,.5,1)*.8)),sides:8,steps:1,caps:[0,1.3]})
    }
    void tail
    return c
  },
  pose:sheepRig.pose
}

const pig:Plan={
  hips:[0,.48,-.34],chest:[0,.48,-.05],neck:[0,.48,.26],nape:[0,.5,.36],head:[0,.51,.42],eyes:[0,.575,.55],ear:[.085,.635,.45],
  tail:[[0,.58,-.52],[0,.6,-.57],[0,.57,-.6],[0,.59,-.63]],
  front:[[.11,.38,.19],[.135,.26,.14],[.125,.13,.17],[.125,0,.17]],
  hind:[[.11,.4,-.31],[.145,.28,-.22],[.125,.15,-.38],[.125,0,-.34]],
  muzzle:[0,.4,.8],drop:.25,seat:.2,supple:.4,curl:.2,lift:.05,bow:[.8,.4,-.2],stoop:.2,fold:[.8,.6]
}
const pigRig=quad(pig)
type PigLook={top:number,low:number,ink:number,patch:number,snout:number,hoof:number,iris:number,
  /** Zahl der Borsten auf dem Kamm, ihre Spitzen, Hauer. */
  bristle:number,tip:number,tusks:boolean,moss?:boolean}
const pigs=(o:PigLook)=>(q:number)=>{
    const c=new Clay(q),rng=random(5005)
    const pelt=then(coat({top:o.top,low:o.low,at:-.35,soft:.8,ink:o.ink,mark:.3,grain:o.bristle>150?.65:.22}),
      over(o.patch,d=>fade(noise(d.x*5+d.z*4+9,d.y*5+d.z*2),.56,.62)*.85))
    const cuts:Cut[]=[
      [0,.5,-.52,.07,.08,0],[0,.49,-.46,.155,.165,0],[0,.475,-.32,.205,.22,0],[0,.46,-.08,.21,.215,.5],[0,.465,.12,.2,.22,1],[0,.48,.26,.175,.2,1.3],
      [0,.5,.36,.145,.165,2.6],[0,.515,.43,.12,.135,3.7]
    ]
    const trunk=c.loft(cuts,{brush:pelt,sides:19,steps:4,wrap:[4,3]})
    limbs(c,pig,trunk,pelt,[[.075,.12],[.066,.086],[.046,.052],[.038,.042],[.036,.04],[.03,.034],[.032,.036]],
      [[.1,.17],[.09,.125],[.054,.068],[.04,.05],[.036,.046],[.031,.036],[.033,.037]],{hoof:.04,color:o.hoof},.1)
    c.loft([[0,.585,-.5,.016,.016,8],[.03,.62,-.545,.014,.014,8.6],[.012,.575,-.575,.012,.012,9.4],[-.026,.6,-.56,.01,.01,10.2],[-.008,.635,-.6,.004,.004,11]],{brush:pelt,sides:8,steps:5})
    const face=then(pelt,over(o.snout,d=>fade(d.z,.68,.76)*.8))
    c.loft([[0,.52,.37,.115,.125,4],[0,.545,.45,.132,.135,4],[0,.525,.54,.112,.115,4],[0,.475,.64,.074,.078,4],[0,.445,.72,.058,.058,4],[0,.44,.765,.06,.055,4]],{brush:face,sides:16,steps:4,caps:[1,.25]})
    // Rüsselscheibe mit Nasenlöchern
    c.ball([0,.44,.782],[.061,.054,.016],4,flat(o.snout,{grain:.15}),{sides:14})
    for(const s of [1,-1]) {
      const i=s>0?0:1
      c.ball([s*.022,.443,.797],[.011,.017,.005],4,flat(0x3c1f20,{grain:0}),{sides:8})
      c.eye([s*.087,.582,.553],.0185,5,{iris:o.iris,out:[s,.1,.6]})
      c.leaf([s*.075,.64,.45],[s*.15,.665,.6],.07,[s*.3,1,.2],6+i,pelt,{camber:-.3,root:.75,peak:.35,bend:-.32,steps:6})
      c.leaf([s*.078,.632,.455],[s*.147,.655,.585],.052,[s*.3,1,.2],6+i,flat(o.snout,{grain:.3}),{camber:-.3,root:.7,peak:.35,bend:-.32,steps:5})
      if(o.tusks) c.loft([[s*.05,.42,.7,.014,.014,4],[s*.085,.435,.725,.012,.012,4],[s*.098,.485,.735,.003,.003,4]],{brush:flat(0xfff3d6,{grain:.1}),sides:7,steps:3,caps:[0,1]})
    }
    c.fluff(trunk,{count:o.bristle,length:o.tusks?[.05,.1]:[.015,.03],width:.007,flow:[0,.25,-1],lift:o.tusks?.42:.25,seed:8,tip:o.tip,where:(x,_y,z,ny)=>fade(ny,.4,.8)*fade(Math.abs(x),.12,.03)+(o.tusks?.35*fade(ny,-.2,.3)*fade(z,-.5,-.3):0)})
    if(o.moss) for(let i=0;i<(c.fine?60:18);i++) {
      const {p,joint}=skin(cuts,.24-rng()*.6,Math.PI/2+(rng()-.5)*1.3,.98),b=rng()*tau,l=.03+rng()*.04
      c.leaf(p,[p[0]+Math.cos(b)*.02,p[1]+l,p[2]+Math.sin(b)*.02-.01],.01,[Math.cos(b),.2,Math.sin(b)],Math.min(1,joint),flat(i%5?0x6f9a3c:0xb7dc5a,{grain:.2}),{steps:2,root:.6})
    }
    return c
}
/** Fleckenschwein vom Hof. */
export const fleckenschwein:Kind={
  name:'Fleckenschwein',biome:-1,tame:'yard',...pigRig,size:[.92,1.1],radius:.48,
  ways:{move:'ground',walk:.7,run:4.6,herd:[2,4],space:1.5,fear:1.2,curious:.9,range:10,slope:.7,
    mood:{graze:4.6,rest:3,roam:2,sit:.5,play:.7}},
  sculpt:pigs({top:0xf0b2a2,low:0xffd8cb,ink:0xd98a7e,patch:0x4a3436,snout:0xe88f88,hoof:0x5b4440,iris:0x3a2418,bristle:120,tip:0xfff0e4,tusks:false}),
  pose:pigRig.pose
}
/** Moosschwein: der wilde Verwandte aus dem Smaragdwald, mit Hauern und einem grünen Rücken. */
export const moosschwein:Kind={
  ...fleckenschwein,name:'Moosschwein',biome:0,tame:undefined,size:[1.02,1.25],
  ways:{...fleckenschwein.ways,run:8,herd:[2,5],space:2,fear:5.5,curious:.35,range:24,slope:.9,mood:{graze:5,rest:1.6,roam:2.8,watch:.8}},
  sculpt:pigs({top:0x4a3a32,low:0x6d5a4a,ink:0x241b18,patch:0x5a4838,snout:0x6a4c48,hoof:0x1f1816,iris:0x6b3a18,bristle:340,tip:0x9a7f62,tusks:true,moss:true})
}

// ---------- Goldhuhn: zwei Beine, zwei Flügel. Gelenke 0–8 heißen wie beim Vierbeiner, 6 und 7 sind die Flügel.
const roost:Joint[]=[[-1,0,.235,0],[0,0,.245,.04],[1,0,.29,.095],[2,0,.36,.125],[3,0,.415,.14],[4,0,.43,.16],
  [1,.08,.29,.05],[1,-.08,.29,.05],[0,0,.29,-.09]]
for(const s of [1,-1]) {const u=roost.length;roost.push([0,s*.047,.195,.005],[u,s*.055,.145,.05],[u+1,s*.05,.085,-.015])}
const claws=[1,-1].map((s,i)=>leg(roost,9+i*3,[s*.05,0,.01],i?[.5,.5,.5]:[0,0,0],false,[0,0,1]))
const step=new Float32Array(4),rest=new Float32Array(3)
function strut(k:Skeleton,a:Beast,t:number) {
  const f=a.feet!,s=a.scale,p=f.phase*tau,walk=Math.min(1,a.speed/.35),{fall,limp,side,kick,grip,joy,seed}=a,alive=1-limp
  const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),low=Math.max(a.lie,a.sit*.8),panic=Math.max(a.fear*.8,a.fight,kick)*alive
  // Der Kopf bleibt in der Welt stehen und schnellt dann nach vorn: so laufen Hühner.
  const u=(f.phase*2)%1,thrust=(u<.32?u/.32:1-(u-.32)/.68)-.5
  const topple=-side*Math.PI*.47*fall
  let up=-.125*low+Math.abs(Math.sin(p))*.008*walk+Math.sin(t*2+seed*9)*.002*alive
  if(fall) up=mix(.235+up,.085,fall)-.235*Math.cos(topple)
  const slip=Math.sin(topple)*.235*s
  k.reset()
  k.place(a.x+slip*cs,f.height+up*s,a.z-slip*sn,a.yaw,.5*a.graze*(1-fall)+.12*a.fear*(1-fall),topple+.07*Math.sin(p)*walk*(1-fall)-side*joy*.1,s)
  k.bend(0,0,.1*Math.sin(p)*walk+.2*a.fight*Math.sin(t*15))
  const peck=a.graze*(1-walk)*Math.max(0,Math.sin(t*2.1+seed*30))*Math.max(0,Math.sin(t*13+seed*5))
  k.move(3,0,0,.045*thrust*walk);k.move(2,0,0,.02*thrust*walk)
  k.bend(2,1.05*a.graze*(1-fall)+.5*peck-.25*grip+.9*limp,a.lookYaw*.25+side*.25*joy)
  k.bend(3,.5*a.graze*(1-fall)+.3*peck-.3*grip+.5*limp,a.lookYaw*.3+side*.3*limp)
  // Ruckartige Blicke.
  const glance=(Math.sin(Math.floor(t*1.7+seed*8)*12.9)*.5)*(1-a.graze)*alive*(1-joy)
  k.bend(4,-.75*a.graze*(1-fall)-.4*grip-.3*a.fear+.2*limp,a.lookYaw*.4+glance,.25*glance)
  k.stretch(5,1,mix(lid(t,seed,a.sleep)*(1-.6*joy),.3,limp),1)
  for(const [i,q] of [1,-1].entries()) k.bend(6+i,0,q*.25*panic,q*(panic*(.75+.75*Math.sin(t*27+i*.4))+.28*limp+.12*joy))
  k.bend(8,-.2*a.alert+.25*a.fear+.4*limp,.1*Math.sin(p)*walk)
  k.solve()
  for(const [i,l] of claws.entries()) {
    f.at(i,s,step)
    let pitch=step[3]?.9*Math.sin(Math.PI*step[3]):0
    if(fall>.001) {
      const thrash=kick*Math.sin(t*(12+i)+i*2)
      k.point(0,l.sole[0],l.sole[1]+.05,l.sole[2]-.02+.06*thrash,rest)
      rest[1]=Math.max(f.ground(rest[0],rest[2])+.012*s,rest[1])
      for(let j=0;j<3;j++) step[j]=mix(step[j],rest[j],fall)
      pitch=mix(pitch,.7,fall)
    }
    k.limb(l,step[0],step[1],step[2],pitch,0,topple)
  }
}
export const goldhuhn:Kind={
  name:'Goldhuhn',biome:-1,tame:'home',joints:roost,legs:claws,shape:{length:.2,reach:.9,lift:.05,gallops:false},size:[1.05,1.3],radius:.2,
  ways:{move:'ground',walk:.42,run:3.2,herd:[4,6],space:.9,fear:1.1,curious:.8,range:7,slope:.7,
    mood:{graze:5,roam:3,watch:1.4,rest:1}},
  sculpt(q) {
    const c=new Clay(q),rng=random(88)
    const plume=(d:{x:number,y:number,z:number,ny:number,s:number})=>fade(noise(d.x*24+d.z*20,d.y*24),.45,.7)
    const body:Brush=then(coat({top:0xc9762c,low:0xf3c878,at:-.3,soft:.9,ink:0x7a3214,mark:.7,grain:.5}),over(0xf7d488,d=>.4*plume(d)))
    const print={weave:weave.feather,wrap:[3,9] as const}
    const trunk=c.loft([[0,.285,-.15,.02,.025,0],[0,.262,-.11,.062,.066,0],[0,.24,-.03,.088,.092,0],[0,.24,.05,.084,.09,.8],[0,.27,.1,.062,.07,1.5],[0,.32,.122,.043,.046,2.4],[0,.375,.133,.031,.032,3.4],[0,.41,.14,.028,.028,3.9]],
      {brush:body,sides:15,steps:4,...print})
    c.fluff(trunk,{count:90,length:[.03,.05],width:.012,flow:[0,-1,-.35],lift:.22,seed:3,tip:0xffe6a8,where:(_x,y,z)=>fade(z,.06,.11)*fade(y,.25,.3)})
    for(const s of [1,-1]) {
      const i=s>0?0:1
      // Schwungfedern liegen fächerförmig am Körper.
      for(let j=0;j<(c.fine?8:4);j++) {
        const v=j/(c.fine?7:3)
        c.leaf([s*.078,.295-.015*v,.06-.02*v],[s*(.098-.01*v),.255-.055*v,-.1-.025*v],.026,[s,.25,0],6+i,then(flat(0xd98436,{grain:.5}),over(0x5a2412,d=>fade(d.s,.6,1)),over(0xffd27a,d=>fade(d.s,.93,1),.25)),{steps:4,root:.6,peak:.5,camber:.35})
      }
      c.eye([s*.022,.428,.158],.0075,5,{iris:0xf0a02a,out:[s,.1,.35]})
      c.ball([s*.009,.388,.172],[.007,.016,.007],4,flat(0xd8342a,{grain:.2}),{sides:7})
      // Ständer und Zehen
      const u=9+i*3,shank=flat(0xe9a93f,{grain:.4})
      const thigh=c.loft([[s*.043,.215,.0,.036,.045,u],[s*.05,.175,.03,.03,.036,u],[s*.055,.145,.05,.017,.019,u+.5],[s*.052,.11,.01,.0095,.01,u+1],[s*.05,.085,-.015,.0075,.0085,u+1.5],[s*.05,.04,-.003,.0065,.007,u+2],[s*.05,.012,.008,.0075,.008,u+2]],
        {brush:then(body,over(0xe9a93f,d=>fade(d.y,.14,.115))),sides:9,steps:3})
      c.melt(thigh,trunk,.03,.5)
      for(const a of [-.5,0,.5,Math.PI]) {
        const l=a===Math.PI?.022:.042
        c.loft([[s*.05,.011,.008,.006,.006,u+2],[s*.05+Math.sin(a)*l*.6,.008,.008+Math.cos(a)*l*.6,.005,.005,u+2],[s*.05+Math.sin(a)*l,.004,.008+Math.cos(a)*l,.0018,.0018,u+2]],{brush:shank,sides:6,steps:2})
      }
    }
    c.loft([[0,.41,.118,.022,.024,4],[0,.424,.14,.029,.03,4],[0,.42,.163,.022,.023,4],[0,.414,.178,.012,.012,4]],{brush:body,sides:13,steps:3,...print})
    c.loft([[0,.414,.175,.0095,.011,4],[0,.411,.192,.0065,.0075,4],[0,.404,.206,.0015,.002,4]],{brush:flat(0xf3b13f,{grain:.1}),sides:8,steps:3})
    for(let j=0;j<5;j++) c.ball([0,.452-.002*Math.abs(j-1.5),.158-j*.0115],[.0045,.0125-.0018*Math.abs(j-1.5),.0085],4,flat(0xd8342a,{grain:.2}),{sides:8})
    // Schwanz: Bogenfedern, deren Spitzen wie Glut schimmern.
    for(let j=0;j<(c.fine?13:7);j++) {
      const v=(j/(c.fine?12:6)-.5)*2,l=.15+.05*(1-Math.abs(v))+rng()*.02
      c.leaf([v*.02,.29,-.125],[v*.075,.29+l*.85,-.125-l*.62],.019,[v*.4,.45,-1],8,then(flat(0x5a2412,{grain:.5}),over(0x1f5a5a,d=>fade(d.s,.3,.7)),over(0xffb347,d=>fade(d.s,.86,1),.5)),{steps:5,root:.5,peak:.6,bend:-.3,camber:.3})
    }
    return c
  },
  pose:strut
}

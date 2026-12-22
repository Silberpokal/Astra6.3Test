import { noise, random, tau, type Point } from '../geometry'
import { type Brush, Clay, coat, type Cut, fade, flat, over, then } from './clay'
import type { Kind } from './kinds'
import { limbs, quad, tail, type Plan } from './quad'

// Dachs, Seeotter, Feldmaus, Laternenigel und Hase: die Kleinen am Boden.

const badger:Plan={
  hips:[0,.28,-.26],chest:[0,.29,-.04],neck:[0,.29,.24],nape:[0,.31,.33],head:[0,.325,.39],eyes:[0,.355,.51],ear:[.07,.395,.42],
  tail:[[0,.3,-.41],[0,.28,-.46],[0,.26,-.51],[0,.24,-.55]],
  front:[[.1,.25,.17],[.13,.15,.12],[.125,.065,.17],[.125,0,.185]],
  hind:[[.1,.25,-.25],[.14,.16,-.18],[.125,.07,-.3],[.125,0,-.27]],
  muzzle:[0,.275,.68],drop:.13,seat:.13,supple:.7,curve:.05,lift:.05,stoop:.1,skull:1.18,fold:[.8,.7]
}
const badgerRig=quad(badger)
export const dachs:Kind={
  name:'Dachs',biome:0,...badgerRig,size:[1.1,1.3],radius:.4,
  ways:{move:'ground',walk:.75,run:5.2,herd:[1,3],space:1.8,fear:5,curious:.6,range:20,slope:.8,
    mood:{graze:3.4,roam:3,rest:1.4,sit:.6,play:.8}},
  sculpt(q) {
    const c=new Clay(q)
    const pelt=coat({top:0xa39a94,low:0x1c171a,at:-.12,soft:.45,ink:0x5f5752,mark:.5,grain:.7})
    const body=then(pelt,over(0x1c171a,d=>fade(d.y,.17,.11)))
    const trunk=c.loft([
      [0,.28,-.43,.08,.08,0],[0,.285,-.35,.16,.145,0],[0,.285,-.2,.19,.165,.2],[0,.285,-.02,.19,.162,1],[0,.29,.14,.165,.15,1],[0,.305,.26,.125,.122,1.8],
      [0,.32,.36,.1,.1,3],[0,.328,.42,.088,.09,3.8]
    ],{brush:body,sides:17,steps:4,wrap:[4,4]})
    limbs(c,badger,trunk,body,[[.06,.09],[.056,.07],[.045,.05],[.041,.044],[.04,.043],[.04,.042],[.044,.046]],
      [[.075,.11],[.066,.085],[.048,.056],[.041,.046],[.039,.045],[.039,.043],[.043,.046]],{paw:.05,color:0xd9cdbd,claw:.55},.08)
    c.fluff(trunk,{count:260,length:[.07,.13],width:.015,flow:[0,-.75,-.9],lift:.24,seed:3,tip:0xd8d0c8,where:(_x,_y,z,ny)=>fade(ny,-.35,.05)*fade(z,.34,.22)})
    const brush=tail(c,badger,[0,.23,-.6],[.04,.046,.042,.034,.01],then(pelt,over(0xe6ddd2,d=>fade(d.s,.3,.8))))
    c.fluff(brush,{count:40,length:[.05,.08],width:.011,flow:[0,-.2,-1],lift:.35,seed:6})
    // Weißer Kopf mit zwei schwarzen Streifen durch Augen und Ohren.
    const stripe=(d:{x:number,y:number,z:number})=>fade(Math.abs(Math.abs(d.x)-(.056-.032*fade(d.z,.5,.64))),.027,.016)*fade(d.y,.305,.325)*fade(d.z,.665,.63)
    const face=then(flat(0xfbf4ea,{grain:.4}),over(0x18131a,stripe),over(0x1c171a,d=>fade(d.ny,-.55,-.85)*fade(d.z,.6,.5)))
    c.loft([[0,.33,.37,.078,.08,4],[0,.342,.44,.1,.09,4],[0,.335,.51,.083,.074,4],[0,.312,.58,.05,.049,4],[0,.3,.64,.036,.036,4]],{brush:face,sides:20,steps:5})
    c.ball([0,.306,.678],[.024,.02,.016],4,flat(0x181217,{grain:0}),{sides:8})
    for(const s of [1,-1]){
      c.eye([s*.058,.36,.535],.0155,5,{iris:0x3a2418,out:[s*.7,.2,.7]})
      c.ball([s*.08,.402,.418],[.03,.032,.014],s>0?6:7,then(flat(0x18131a),over(0xfff8ee,d=>fade(d.y,.41,.424))),{sides:9,turn:[0,s*.4,0]})
    }
    return c
  },
  pose:badgerRig.pose
}

const otter:Plan={
  hips:[0,.2,-.28],chest:[0,.21,-.04],neck:[0,.22,.2],nape:[0,.255,.28],head:[0,.285,.34],eyes:[0,.33,.435],ear:[.075,.34,.36],
  tail:[[0,.2,-.42],[0,.17,-.56],[0,.14,-.7],[0,.115,-.83]],
  front:[[.07,.17,.15],[.1,.1,.11],[.095,.045,.155],[.095,0,.165]],
  hind:[[.075,.18,-.27],[.115,.11,-.2],[.105,.055,-.31],[.105,0,-.27]],
  muzzle:[0,.255,.5],drop:.09,seat:.09,supple:1.3,curve:-.02,lift:.045,stoop:.08,skull:1.15,bound:true,rolls:true,fold:[.7,.6]
}
const otterRig=quad(otter)
export const seeotter:Kind={
  name:'Seeotter',biome:7,...otterRig,size:[1.2,1.45],radius:.35,
  ways:{move:'ground',walk:.9,run:5.5,herd:[2,5],space:1.5,fear:4.5,curious:1,range:18,slope:.9,
    mood:{show:3.2,play:2.6,roam:2.2,rest:1.4,sit:1.4,drink:1}},
  sculpt(q) {
    const c=new Clay(q)
    const pelt=coat({top:0x6a4230,low:0xb98e6c,at:-.5,soft:.6,ink:0x432a20,mark:.5,grain:.5})
    const trunk=c.loft([
      [0,.2,-.43,.06,.055,0],[0,.2,-.36,.102,.095,0],[0,.205,-.22,.122,.115,0],[0,.205,-.04,.112,.108,.8],[0,.21,.1,.108,.108,1],[0,.23,.2,.096,.1,1.8],
      [0,.262,.28,.088,.09,2.7],[0,.288,.335,.084,.084,3.7]
    ],{brush:pelt,sides:17,steps:4,wrap:[4,4]})
    limbs(c,otter,trunk,pelt,[[.042,.06],[.038,.046],[.03,.033],[.027,.03],[.026,.029],[.027,.03],[.03,.032]],
      [[.056,.08],[.05,.064],[.035,.042],[.028,.032],[.027,.031],[.028,.032],[.032,.036]],{paw:.034,color:0x2a1c1a,long:1.6},.06)
    c.loft([[0,.2,-.36,.07,.062,8],[0,.19,-.48,.062,.046,8.3],[0,.16,-.62,.054,.034,9.3],[0,.13,-.78,.044,.025,10.4],[0,.11,-.92,.022,.013,11]],{brush:pelt,sides:12,steps:4,wrap:[3,4]})
    const face=then(pelt,over(0xf0d9bd,d=>fade(d.z,.385,.45)+fade(d.ny,-.05,-.5)),over(0x6a4230,d=>fade(d.ny,.55,.85)*fade(d.z,.47,.43)))
    c.loft([[0,.288,.3,.07,.074,4],[0,.312,.36,.1,.09,4],[0,.308,.42,.096,.082,4],[0,.288,.465,.068,.058,4],[0,.278,.488,.05,.042,4]],{brush:face,sides:16,steps:3})
    for(const s of [1,-1]){
      c.ball([s*.027,.27,.497],[.034,.027,.024],4,flat(0xfbecd6,{grain:.2}),{sides:9})
      c.eye([s*.053,.334,.45],.02,5,{iris:0x241510,out:[s*.55,.1,1]})
      c.ball([s*.086,.352,.36],[.02,.022,.012],s>0?6:7,then(pelt,over(0xd9ab88,d=>fade(d.nz,.4,.8))),{sides:8})
      if(c.fine) for(let i=0;i<4;i++) c.loft([[s*.045,.272-.006*i,.505,.0012,.0012,4],[s*.11,.28-.016*i,.5,.001,.001,4],[s*.15,.262-.022*i,.475,.0004,.0004,4]],{brush:flat(0xfff8ea),sides:4,steps:2})
    }
    c.ball([0,.295,.517],[.021,.015,.012],4,flat(0x21161a,{grain:0}),{sides:8})
    // Lieblingsmuschel: klemmt immer unter der Brust.
    const shell=flat(0xff9c9a,{grain:.3})
    for(let i=0;i<7;i++){
      const a=(i-3)*.3
      c.leaf([0,.098,.1],[Math.sin(a)*.052,.092-.002*Math.abs(i-3),.1+Math.cos(a)*.056],.012,[0,-1,0],1,i%2?shell:flat(0xffd2bd,{grain:.3}),{steps:2,root:.4,peak:.8,blunt:.8,camber:.5})
    }
    return c
  },
  pose:otterRig.pose
}

const mouse:Plan={
  hips:[0,.085,-.06],chest:[0,.088,-.005],neck:[0,.09,.048],nape:[0,.096,.062],head:[0,.1,.075],eyes:[0,.122,.112],ear:[.034,.145,.08],
  tail:[[0,.06,-.118],[0,.035,-.175],[0,.028,-.235],[0,.034,-.295]],
  front:[[.03,.066,.034],[.042,.042,.02],[.036,.018,.042],[.036,0,.048]],
  hind:[[.04,.07,-.05],[.056,.048,-.024],[.046,.018,-.08],[.046,0,-.058]],
  muzzle:[0,.084,.162],drop:.035,seat:.04,supple:1,curve:-.06,lift:.02,reach:1.15,stoop:.1,skull:1.25,bound:true,fold:[.6,.5]
}
const mouseRig=quad(mouse)
export const feldmaus:Kind={
  name:'Feldmaus',biome:5,...mouseRig,size:[1.5,1.9],radius:.16,
  ways:{move:'ground',walk:.6,run:4.2,herd:[4,8],space:.7,fear:3.4,curious:.8,range:11,slope:.9,
    mood:{graze:3,sit:3.4,roam:3.4,play:1.2,rest:.6}},
  sculpt(q) {
    const c=new Clay(q)
    const pelt=coat({top:0xc08a4e,low:0xfff3e0,at:-.35,soft:.4,ink:0x8a5a2c,mark:.45,grain:.5})
    const trunk=c.loft([
      [0,.078,-.122,.022,.022,0],[0,.084,-.1,.048,.046,0],[0,.089,-.058,.062,.06,0],[0,.088,-.01,.055,.054,.8],[0,.09,.032,.046,.047,1],[0,.098,.06,.042,.043,2.6],[0,.102,.076,.042,.042,3.7]
    ],{brush:pelt,sides:15,steps:3,wrap:[4,14]})
    const pink=flat(0xf2b3a4)
    limbs(c,mouse,trunk,pelt,[[.018,.026],[.016,.019],[.011,.012],[.009,.01],[.0085,.0095],[.0085,.0095],[.01,.011]],
      [[.028,.042],[.026,.034],[.014,.018],[.01,.012],[.009,.011],[.009,.011],[.0105,.012]],{paw:.0125,color:0xf2b3a4,long:1.7},.03)
    tail(c,mouse,[0,.052,-.35],[.011,.008,.006,.0045,.002],flat(0xd99a86,{grain:.3}))
    c.loft([[0,.102,.058,.034,.036,4],[0,.113,.085,.048,.045,4],[0,.11,.112,.042,.038,4],[0,.098,.138,.024,.022,4],[0,.092,.157,.011,.01,4]],{brush:pelt,sides:15,steps:3,wrap:[4,14]})
    c.ball([0,.094,.168],[.0065,.0055,.005],4,pink,{sides:7})
    for(const s of [1,-1]){
      const i=s>0?0:1
      c.eye([s*.0315,.122,.121],.0115,5,{iris:0x160d0c,out:[s*.7,.1,.7]})
      c.leaf([s*.026,.145,.08],[s*.068,.202,.066],.029,[s*.2,0,1],6+i,pelt,{camber:-.45,root:.5,peak:.55,blunt:.66,steps:5})
      c.leaf([s*.029,.149,.084],[s*.066,.196,.071],.0225,[s*.2,0,1],6+i,flat(0xf6bcae,{grain:.2}),{camber:-.45,root:.5,peak:.55,blunt:.62,steps:5})
      if(c.fine) for(let j=0;j<3;j++) c.loft([[s*.012,.092,.152,.0006,.0006,4],[s*.045,.099-.008*j,.15,.0005,.0005,4],[s*.066,.094-.012*j,.138,.0002,.0002,4]],{brush:flat(0xffffff),sides:4,steps:2})
    }
    // Ein Weizenkorn am Halm, quer im Maul.
    c.loft([[-.07,.086,.166,.0016,.0016,4],[.05,.088,.164,.0016,.0016,4]],{brush:flat(0xd9a83a),sides:5,steps:1})
    for(let i=0;i<8;i++) c.ball([.056+i*.0062,.0885+(i%2?.0035:-.0035),.164],[.0065,.0042,.0042],4,flat(i%2?0xf2c552:0xe0a838,{grain:.2}),{sides:6})
    return c
  },
  pose:mouseRig.pose
}

const hog:Plan={
  hips:[0,.115,-.08],chest:[0,.12,-.005],neck:[0,.11,.07],nape:[0,.108,.095],head:[0,.105,.115],eyes:[0,.124,.165],ear:[.045,.15,.12],
  tail:[[0,.07,-.155],[0,.062,-.17],[0,.056,-.185],[0,.05,-.2]],
  front:[[.045,.07,.05],[.06,.042,.035],[.055,.02,.06],[.055,0,.065]],
  hind:[[.048,.072,-.07],[.066,.046,-.05],[.058,.02,-.095],[.058,0,-.078]],
  muzzle:[0,.078,.225],drop:.032,seat:.03,supple:.3,lift:.018,stoop:.04,skull:1.15,fold:[.5,.4],reach:1.1
}
const hogRig=quad(hog)
export const laternenigel:Kind={
  name:'Laternenigel',biome:9,...hogRig,size:[1.5,1.9],radius:.22,
  ways:{move:'ground',walk:.5,run:2.6,herd:[2,5],space:1.2,fear:3,curious:.9,range:14,slope:.8,
    mood:{graze:3.6,roam:3.4,rest:1.6,play:.6}},
  sculpt(q) {
    const c=new Clay(q),rng=random(77)
    const belly=coat({top:0x2a1f45,low:0xb9a0c8,at:-.5,soft:.4,grain:.5})
    const trunk=c.loft([
      [0,.105,-.155,.05,.045,0],[0,.118,-.125,.092,.085,0],[0,.125,-.06,.112,.105,.3],[0,.125,.01,.11,.102,1],[0,.117,.065,.088,.085,1.4],[0,.108,.1,.058,.06,3]
    ],{brush:belly,sides:16,steps:3,wrap:[3,8]})
    limbs(c,hog,trunk,belly,[[.026,.034],[.024,.028],[.018,.02],[.015,.016],[.014,.015],[.014,.015],[.016,.017]],
      [[.032,.042],[.028,.034],[.02,.024],[.015,.018],[.014,.017],[.014,.016],[.016,.018]],{paw:.019,color:0xd9b8d8,claw:.4},.04)
    const face=coat({top:0xc9a9cf,low:0xf3e2ee,at:-.1,soft:.8,grain:.4})
    c.loft([[0,.106,.09,.052,.054,4],[0,.11,.125,.058,.054,4],[0,.1,.165,.038,.036,4],[0,.09,.2,.02,.02,4],[0,.088,.222,.012,.012,4]],{brush:face,sides:14,steps:3,wrap:[3,9]})
    c.ball([0,.091,.234],[.0115,.0105,.01],4,flat(0x1c1020,{grain:0}),{sides:8})
    for(const s of [1,-1]){
      c.eye([s*.036,.12,.163],.0115,5,{iris:0x1c1020,out:[s*.6,.15,.8]})
      c.ball([s*.049,.15,.125],[.018,.02,.008],s>0?6:7,then(face,over(0xe9b7cf,d=>fade(d.nz,.3,.8))),{sides:8})
    }
    // Stacheln; jede sechste trägt eine glimmende Blütenknospe.
    const count=c.fine?250:80,wide=c.fine?.0055:.011
    for(let i=0;i<count;i++){
      const v=(i+.5)/count,z=-.15+v*.235,a=i*2.399963
      const u=Math.cos(a)*1.45,r=Math.sqrt(Math.max(0,1-((z+.035)/.14)**2))
      const n:Point=[Math.sin(u)*.95,Math.cos(u),(z+.035)*5.4-.45],l=Math.hypot(...n)
      const p:Point=[Math.sin(u)*.104*Math.max(.35,r),.122+Math.cos(u)*.096*Math.max(.35,r),z]
      if(p[1]<.095) continue
      const len=.052+rng()*.03,tip:Point=[p[0]+n[0]/l*len,p[1]+n[1]/l*len,p[2]+n[2]/l*len-.012],j=z<-.04?0:1
      const bud=i%6===0
      c.leaf(p,tip,wide,[n[2],.3,-n[0]],j,d=>{d.tint.setHex(0x33234f).lerp(d.ink.setHex(bud?0xff9df0:0xe6cdf2),fade(d.s,.35,1));d.ink.copy(d.tint);d.grain=0},{steps:2,root:1,peak:.1,camber:.6})
      if(bud) {
        c.ball(tip,[.0085,.0105,.0085],j,flat(0xff86e8,{glow:1.5,grain:0}),{sides:7})
        if(c.fine) for(let k=0;k<4;k++){
          const b=k*tau/4+i
          c.leaf(tip,[tip[0]+Math.cos(b)*.016,tip[1]+.013,tip[2]+Math.sin(b)*.016],.006,[0,1,0],j,flat(0xffc9f4,{glow:.7,grain:0}),{steps:2,root:.5})
        }
      }
    }
    return c
  },
  pose:hogRig.pose
}

const hare:Plan={
  hips:[0,.2,-.12],chest:[0,.2,-.01],neck:[0,.21,.11],nape:[0,.245,.145],head:[0,.28,.17],eyes:[0,.315,.22],ear:[.03,.36,.16],
  tail:[[0,.2,-.2],[0,.205,-.215],[0,.21,-.23],[0,.215,-.245]],
  front:[[.045,.17,.09],[.055,.11,.07],[.048,.045,.1],[.048,0,.11]],
  hind:[[.055,.18,-.1],[.085,.115,-.02],[.068,.04,-.16],[.068,0,-.1]],
  muzzle:[0,.262,.3],drop:.09,seat:.06,supple:1.1,lift:.05,reach:1.35,stoop:.14,skull:1.15,bound:true,fold:[.9,.5]
}
const hareRig=quad(hare)
type HareLook={top:number,low:number,ink:number,fleck:number,tip:number,iris:number,glow?:number,extra?(c:Clay):void}
const hares=(o:HareLook)=>(q:number)=>{
    const c=new Clay(q)
    const pelt=coat({top:o.top,low:o.low,at:-.4,soft:.5,ink:o.ink,mark:.5,grain:.5})
    const body=then(pelt,over(o.fleck,d=>.3*fade(noise(d.x*22,d.z*22),.5,.8)))
    const trunk=c.loft([
      [0,.19,-.205,.04,.045,0],[0,.195,-.165,.088,.095,0],[0,.2,-.09,.105,.115,0],[0,.195,0,.09,.095,.8],[0,.2,.07,.078,.085,1],[0,.222,.115,.06,.068,1.9],[0,.255,.15,.05,.056,2.9],[0,.28,.172,.05,.054,3.8]
    ],{brush:body,sides:16,steps:4,wrap:[4,7]})
    limbs(c,hare,trunk,body,[[.03,.045],[.027,.034],[.02,.023],[.017,.019],[.0165,.018],[.0165,.018],[.019,.021]],
      [[.058,.09],[.052,.07],[.028,.036],[.02,.025],[.019,.024],[.019,.022],[.022,.025]],{paw:.023,color:o.low,long:2},.06)
    c.loft([[0,.284,.14,.044,.046,4],[0,.302,.18,.062,.06,4],[0,.297,.225,.054,.05,4],[0,.28,.265,.034,.034,4],[0,.274,.287,.024,.024,4]],{brush:then(body,over(o.low,d=>fade(Math.hypot(Math.abs(d.x)-.05,d.y-.312,d.z-.222),.026,.012))),sides:15,steps:3,wrap:[4,7]})
    c.ball([0,.284,.307],[.011,.008,.007],4,flat(0xd9857f,{grain:0}),{sides:7})
    for(const s of [1,-1]){
      const i=s>0?0:1
      c.eye([s*.049,.31,.222],.0165,5,{iris:o.iris,glow:o.glow,out:[s,.1,.35]})
      c.leaf([s*.024,.345,.165],[s*.06,.56,.11],.029,[s*.25,.1,1],6+i,then(body,over(o.tip,d=>fade(d.s,.82,.95))),{camber:-.6,root:.6,peak:.55,bend:-.06,steps:6})
      c.leaf([s*.026,.352,.172],[s*.058,.535,.121],.0185,[s*.25,.1,1],6+i,flat(0xf0bda9,{grain:.3}),{camber:-.6,root:.6,peak:.55,bend:-.06,steps:5})
    }
    const scut=c.ball([0,.212,-.222],[.04,.042,.036],8,flat(0xffffff,{grain:.5}),{sides:10})
    c.fluff(scut,{count:40,length:[.02,.035],width:.007,flow:[0,.5,-1],lift:.7,seed:4})
    c.fluff(trunk,{count:26,length:[.03,.05],width:.009,flow:[0,-1,-.2],lift:.35,seed:5,tip:0xffffff,where:(_x,y,z,_n,nz)=>fade(z,.08,.13)*fade(nz,0,.5)*fade(y,.27,.24)})
    o.extra?.(c)
    return c
}
export const hase:Kind={
  name:'Hase',biome:5,...hareRig,size:[1.1,1.35],radius:.26,
  ways:{move:'ground',walk:1.2,run:8,herd:[2,4],space:1.8,fear:6,curious:.6,range:24,slope:.9,
    mood:{graze:4,sit:2.4,roam:2.6,play:1.4,watch:1.4,rest:.8}},
  sculpt:hares({top:0xb08c66,low:0xfff6e6,ink:0x77573c,fleck:0xf3dcc0,tip:0x3b2a22,iris:0x5a2f14}),
  pose:hareRig.pose
}
export const schneehase:Kind={
  ...hase,name:'Schneehase',biome:3,size:[1.15,1.4],
  ways:{...hase.ways,herd:[2,5]},
  sculpt:hares({top:0xf1f5fd,low:0xffffff,ink:0xb9c8de,fleck:0xdfe8f6,tip:0x2b2a38,iris:0x33262a})
}
/** Wolpertinger: ein Hase mit Geweih und Flügelchen. Fliegen kann er nicht, er weiß es nur noch nicht. */
export const wolpertinger:Kind={
  ...hase,name:'Wolpertinger',biome:8,size:[1.35,1.6],
  ways:{...hase.ways,herd:[2,3],curious:.9,fear:4.5},
  sculpt:hares({top:0x6f679f,low:0xe4dff6,ink:0x3a3566,fleck:0x9b92cf,tip:0x8fdcff,iris:0x9fe6ff,glow:.5,extra(c) {
    const horn=then(flat(0xd9c8a8,{grain:.5}),over(0x8fdcff,d=>fade(d.s,.6,1),1.1))
    const feather=then(flat(0xf3f0ff,{grain:.5}),over(0x8f86cc,d=>fade(d.s,.55,1)))
    for(const s of [1,-1]) {
      c.loft([[s*.018,.352,.19,.0075,.0075,4],[s*.045,.41,.18,.0065,.0065,4],[s*.085,.455,.185,.005,.005,4],[s*.095,.505,.2,.0015,.0015,4]],{brush:horn,sides:6,steps:3,caps:[0,1.2]})
      c.loft([[s*.045,.41,.18,.0055,.0055,4],[s*.06,.45,.215,.004,.004,4],[s*.062,.485,.235,.001,.001,4]],{brush:horn,sides:5,steps:2,caps:[0,1.2]})
      c.loft([[s*.085,.455,.185,.0045,.0045,4],[s*.125,.475,.175,.003,.003,4],[s*.145,.5,.18,.001,.001,4]],{brush:horn,sides:5,steps:2,caps:[0,1.2]})
      const n=c.fine?7:4
      for(let i=0;i<n;i++) {
        const u=i/(n-1)
        c.leaf([s*.07,.265-.012*u,.03-.03*u],[s*(.13+.09*(1-u)),.33+.07*(1-u)-.07*u,-.07-.075*Math.sin(u*2.4)],.026,[s,.25,.1],1,feather,{steps:4,root:.5,peak:.6,camber:.25,bend:.1})
      }
    }
  }})
}
export type { Brush, Cut }

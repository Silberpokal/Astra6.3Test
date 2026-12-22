import { noise, random, tau, type Point } from '../geometry'
import { type Brush, Clay, coat, type Cut, fade, flat, over, then, weave } from './clay'
import type { Kind } from './kinds'
import { limbs, quad, tail, type Plan } from './quad'

// Schneeleopard, Schattenkatze und Fuchs: geschmeidige Jäger, die hier niemanden jagen.

const whisker=flat(0xf5f3ff,{grain:0})
function whiskers(c:Clay,at:Point,length:number) {
  if(!c.fine) return
  for(const s of [1,-1]) for(let i=0;i<3;i++){
    const from:Point=[at[0]*s,at[1]-.004*i,at[2]],r=length*.009
    c.loft([[...from,r,r,4],[from[0]+s*length*.6,from[1]+length*(.1-.1*i),from[2]-length*.12,r*.8,r*.8,4],
      [from[0]+s*length,from[1]+length*(.03-.14*i),from[2]-length*.34,r*.2,r*.2,4]],{brush:whisker,sides:4,steps:2})
  }
}

const snow:Plan={
  hips:[0,.6,-.42],chest:[0,.6,-.08],neck:[0,.61,.34],nape:[0,.68,.45],head:[0,.735,.54],eyes:[0,.79,.66],ear:[.075,.865,.58],
  tail:[[0,.62,-.56],[0,.5,-.78],[0,.38,-.98],[0,.33,-1.2]],
  front:[[.11,.55,.26],[.125,.36,.19],[.115,.13,.25],[.115,0,.27]],
  hind:[[.105,.56,-.4],[.135,.38,-.27],[.115,.19,-.5],[.115,0,-.43]],
  muzzle:[0,.67,.78],drop:.39,seat:.34,supple:1.15,fold:[1.1,.85],curve:-.09,perk:-.16,lift:.1,stoop:.14,skull:1.22
}
const snowRig=quad(snow)
export const schneeleopard:Kind={
  name:'Schneeleopard',biome:3,...snowRig,size:[1,1.15],radius:.55,
  ways:{move:'ground',walk:.95,run:8.5,herd:[1,2],space:3,fear:7,curious:.7,range:34,slope:1.05,
    mood:{rest:2.4,sit:2,roam:3,watch:1.6,play:.7}},
  sculpt(q) {
    const c=new Clay(q)
    const pelt=coat({top:0xb9bcc6,low:0xfdfaf2,at:-.1,soft:.9,ink:0x34343f,mark:.92,grain:.4})
    const print={weave:weave.rosette,wrap:[2,2.1] as const}
    const body=then(pelt,over(0xfffdf6,d=>fade(d.ny,-.25,-.75)))
    const trunk=c.loft([
      [0,.6,-.58,.07,.085,0],[0,.6,-.5,.13,.155,0],[0,.585,-.34,.152,.175,0],[0,.565,-.12,.145,.158,.5],[0,.565,.08,.152,.175,1],
      [0,.585,.26,.152,.185,1],[0,.635,.39,.13,.16,1.7],[0,.69,.48,.118,.135,2.6],[0,.735,.55,.105,.115,3.6]
    ],{brush:body,sides:18,steps:4,...print})
    const parts=limbs(c,snow,trunk,body,[[.075,.13],[.07,.095],[.056,.065],[.05,.055],[.048,.052],[.05,.055],[.054,.06]],
      [[.095,.17],[.09,.135],[.062,.08],[.046,.056],[.044,.054],[.046,.052],[.052,.058]],{paw:.068,color:0x3b3942,claw:.1,...print,wrap:[1,2.2]})
    void parts
    // Der Schwanz ist fast so lang wie der Rumpf und dick wie ein Arm.
    const plume=c.loft([[0,.62,-.52,.05,.05,8],[0,.56,-.68,.058,.058,8.4],[0,.45,-.88,.064,.064,9.2],[0,.36,-1.09,.07,.07,10.2],[0,.35,-1.3,.072,.07,11],[0,.42,-1.47,.05,.05,11]],
      {brush:then(pelt,over(0x3a3a45,d=>fade(d.s,.88,.95)+.9*fade(Math.abs((d.s*9)%1-.5),.17,.08)*fade(d.s,.4,.55))),sides:11,steps:4,...print,wrap:[1,2.1]})
    c.fluff(plume,{count:90,length:[.05,.09],width:.014,flow:[0,-.2,-1],lift:.5,seed:3})
    const face=then(pelt,over(0xfffdf4,d=>fade(d.z,.68,.74)*fade(d.ny,.75,.2)+fade(d.ny,-.1,-.5)),
      over(0xfffdf4,d=>fade(Math.hypot(Math.abs(d.x)-.055,d.y-.835,d.z-.645),.035,.015)),
      over(0x2c2b33,d=>.85*fade(Math.abs(d.a-.25)*tau*.1,.012,.005)*fade(d.ny,.7,.9)*(fade(Math.sin(d.z*110),.1,.7))*fade(d.z,.69,.64)))
    c.loft([[0,.745,.48,.09,.09,4],[0,.778,.555,.134,.12,4],[0,.772,.635,.132,.112,4],[0,.742,.69,.1,.084,4],[0,.726,.722,.074,.06,4]],
      {brush:face,sides:16,steps:3,weave:weave.rosette,wrap:[2,3.4]})
    for(const s of [1,-1]) {
      c.ball([s*.034,.706,.735],[.044,.036,.038],4,then(flat(0xfffaf0),over(0x3b3a44,d=>.75*fade(Math.abs((d.y-.708)*130%1),.5,.2)*fade(Math.abs(d.x),.038,.05))),{sides:9})
      c.eye([s*.07,.792,.69],.031,5,{iris:0x9fe6c4,glow:.2,out:[s*.5,.08,1],tall:.92})
      const i=s>0?0:1
      c.leaf([s*.078,.845,.585],[s*.135,.912,.565],.05,[s*.25,-.1,1],6+i,then(pelt,over(0x3a3a45,d=>fade(d.s,.45,.8)*.8)),{camber:-.5,root:.95,peak:.35,blunt:.62})
      c.leaf([s*.081,.848,.594],[s*.127,.898,.578],.034,[s*.25,-.1,1],6+i,flat(0xe9c9c2,{grain:.4}),{camber:-.5,root:.95,peak:.35,blunt:.55})
    }
    c.ball([0,.729,.767],[.024,.016,.013],4,flat(0xd98a8c,{grain:0}),{sides:8})
    c.loft([[0,.69,.765,.018,.012,4],[0,.672,.748,.034,.022,4],[0,.675,.7,.04,.028,4]],{brush:flat(0xfffaf0),sides:8})
    whiskers(c,[.052,.712,.765],.15)
    c.fluff(trunk,{count:70,length:[.05,.09],width:.016,flow:[0,-1,-.3],lift:.35,seed:5,tip:0xffffff,where:(_x,y,z)=>fade(z,.3,.42)*fade(y,.68,.6)})
    c.fluff(trunk,{count:60,length:[.035,.06],width:.014,flow:[0,-.6,-1],lift:.3,seed:9,tip:0xffffff,where:(_x,_y,_z,ny)=>fade(ny,-.2,-.6)})
    return c
  },
  pose:snowRig.pose
}

const cat:Plan={
  hips:[0,.5,-.34],chest:[0,.5,-.06],neck:[0,.52,.27],nape:[0,.62,.35],head:[0,.7,.41],eyes:[0,.745,.51],ear:[.055,.81,.44],
  tail:[[0,.54,-.46],[0,.62,-.62],[0,.76,-.74],[0,.92,-.78]],
  front:[[.075,.46,.21],[.085,.3,.15],[.075,.11,.2],[.075,0,.21]],
  hind:[[.075,.47,-.33],[.1,.32,-.22],[.08,.16,-.42],[.08,0,-.36]],
  muzzle:[0,.66,.6],drop:.335,seat:.29,supple:1.2,fold:[1.1,.85],curve:.02,perk:.06,lift:.09,stoop:.14,skull:1.32
}
const catRig=quad(cat)
export const schattenkatze:Kind={
  name:'Schattenkatze',biome:9,...catRig,size:[.95,1.1],radius:.42,
  ways:{move:'ground',walk:.9,run:8,herd:[1,3],space:2.4,fear:5.5,curious:1,range:26,slope:1,
    mood:{sit:3,rest:2,roam:2.6,watch:1.4,play:1.4}},
  sculpt(q) {
    const c=new Clay(q),rng=random(909)
    const pelt=coat({top:0x1b1230,low:0x4a2c78,at:-.35,soft:.9,ink:0x6f3fb4,mark:.22,grain:.5})
    // Leuchtende Adern: nur die Tinte ist hell, also leuchtet auch nur das Muster.
    const veins:Brush=d=>{d.ink.setHex(0xc65cff);d.mark=.9*fade(noise(d.x*6+d.z*5+3,d.y*6),.4,.62)*fade(d.ny,-.3,.3);d.glow=.9}
    const body=then(pelt,veins,over(0x8b57d6,d=>fade(d.y,.16,.02)*.7,.3))
    const trunk=c.loft([
      [0,.5,-.46,.05,.06,0],[0,.5,-.4,.088,.105,0],[0,.49,-.27,.098,.12,0],[0,.475,-.1,.092,.105,.5],[0,.475,.06,.1,.122,1],
      [0,.49,.19,.1,.132,1],[0,.54,.29,.078,.105,1.8],[0,.62,.36,.062,.078,2.7],[0,.69,.41,.06,.068,3.7]
    ],{brush:body,sides:16,steps:4,weave:weave.plate,wrap:[1,1.6]})
    limbs(c,cat,trunk,body,[[.05,.09],[.046,.064],[.034,.042],[.028,.032],[.026,.03],[.026,.03],[.03,.034]],
      [[.062,.12],[.058,.092],[.038,.052],[.027,.034],[.026,.034],[.025,.03],[.029,.034]],{paw:.038,color:0xe6b8ff,weave:weave.plate,wrap:[1,2]})
    // Zwei Schweife aus einem Ansatz; die Enden lösen sich in Schattenflammen auf.
    const smoke=then(pelt,over(0xb14dff,d=>fade(d.s,.55,1),1.25))
    for(const s of [1,-1]){
      const plume=c.loft([[0,.52,-.43,.03,.03,8],[s*.02,.57,-.55,.032,.032,8.5],[s*.07,.69,-.68,.034,.034,9.4],[s*.13,.84,-.75,.038,.038,10.3],[s*.17,1.0,-.74,.036,.036,11],[s*.16,1.14,-.67,.01,.01,11]],
        {brush:smoke,sides:9,steps:4})
      c.fluff(plume,{count:46,length:[.06,.14],width:.016,flow:[s*.2,1,-.1],lift:.45,seed:31+s,tip:0xe78bff,tipGlow:1.5,where:(_x,y)=>fade(y,.74,1)})
    }
    c.loft([[0,.695,.37,.052,.056,4],[0,.725,.43,.082,.078,4],[0,.722,.49,.08,.072,4],[0,.696,.535,.056,.05,4],[0,.682,.565,.04,.036,4]],
      {brush:then(pelt,over(0x4a2c78,d=>fade(d.ny,-.1,-.6)*.8),over(0xf0b4ff,d=>fade(Math.hypot(d.x,(d.z-.475)*.7),.022,.012)*fade(d.ny,.6,.85)*fade(Math.hypot(d.x,(d.z-.475)*.7),.002,.01),1.7)),sides:15,steps:3})
    for(const s of [1,-1]){
      const i=s>0?0:1
      c.eye([s*.046,.738,.526],.0235,5,{iris:0xffd24a,glow:1.9,out:[s*.5,.06,1],tall:.86})
      c.ball([s*.019,.674,.576],[.024,.02,.02],4,flat(0x34205a,{grain:.4}),{sides:8})
      c.leaf([s*.046,.785,.43],[s*.085,.925,.405],.038,[s*.28,-.05,1],6+i,pelt,{camber:-.6,root:.95,peak:.12})
      c.leaf([s*.05,.79,.437],[s*.082,.9,.413],.025,[s*.28,-.05,1],6+i,flat(0x9a52e0,{glow:.4,grain:.3}),{camber:-.6,root:.95,peak:.12})
    }
    c.ball([0,.69,.592],[.012,.009,.008],4,flat(0xe78bff,{glow:.4,grain:0}),{sides:7})
    whiskers(c,[.034,.676,.584],.12)
    // Schatten, der vom Rücken abblättert.
    c.fluff(trunk,{count:64,length:[.05,.12],width:.014,flow:[0,.35,-1],lift:.55,seed:12,tip:0x8a3fe0,tipGlow:.8,where:(_x,_y,_z,ny)=>fade(ny,.35,.85)})
    void rng
    return c
  },
  pose:catRig.pose
}

type TomLook={top:number,low:number,ink:number,
  /** Stärke der Tigerstreifen, weiße Pfoten und Brust, Farbe der Schwanzspitze. */
  stripe:number,white:number,tip:number,iris:number,nose:number,
  /** Leuchtendes Mal auf der Stirn. */
  mark?:number}
const pet:Plan={...cat,muzzle:[0,.655,.585],perk:-.3,curve:-.05,skull:1.36,
  tail:[[0,.53,-.44],[0,.5,-.58],[0,.47,-.73],[0,.47,-.89]]}
const petRig=quad(pet)
/** Hauskatzen: kleiner und runder als die Wildnis, mit Tigerfell und weißen Socken. */
const toms=(o:TomLook)=>(q:number)=>{
    const c=new Clay(q)
    const base=coat({top:o.top,low:o.low,at:-.45,soft:.7,ink:o.ink,mark:.25,grain:.42})
    const bars=(d:{x:number,y:number,z:number})=>fade(Math.sin(d.z*58+noise(d.y*9,d.z*7)*4.5+d.y*9),.15,.75)
    const pelt=then(base,over(o.ink,d=>o.stripe*bars(d)*fade(d.ny,-.55,.1)))
    const socks=over(0xfffaf2,d=>o.white*(fade(d.y,.17,.1)+fade(d.z,.12,.22)*fade(d.ny,.15,-.35)))
    const body=then(pelt,over(o.ink,d=>o.stripe*.7*fade(Math.abs(d.x),.02,.008)*fade(d.ny,.6,.9)),socks)
    const trunk=c.loft([
      [0,.5,-.46,.055,.065,0],[0,.495,-.4,.095,.112,0],[0,.48,-.27,.11,.13,0],[0,.465,-.1,.104,.118,.5],[0,.465,.06,.108,.126,1],
      [0,.485,.19,.104,.134,1],[0,.54,.29,.084,.11,1.8],[0,.62,.36,.07,.085,2.7],[0,.69,.41,.066,.074,3.7]
    ],{brush:body,sides:18,steps:4,wrap:[4,3]})
    limbs(c,pet,trunk,body,[[.052,.092],[.048,.066],[.036,.043],[.031,.034],[.029,.032],[.03,.033],[.033,.037]],
      [[.066,.125],[.062,.096],[.041,.054],[.03,.037],[.028,.036],[.028,.033],[.032,.037]],{paw:.042,color:o.nose})
    const plume=c.loft([[0,.525,-.41,.036,.036,8],[0,.505,-.54,.037,.037,8.6],[0,.475,-.69,.038,.038,9.6],[0,.465,-.84,.038,.038,10.6],[0,.47,-.97,.034,.034,11],[0,.48,-1.05,.012,.012,11]],
      {brush:then(base,over(o.ink,d=>o.stripe*fade(Math.sin(d.s*44),.1,.7)),over(o.tip,d=>fade(d.s,.8,.88))),sides:11,steps:4,wrap:[3,3]})
    c.fluff(plume,{count:60,length:[.03,.055],width:.01,flow:[0,-.1,-1],lift:.4,seed:41})
    const face=then(base,over(o.ink,d=>o.stripe*.9*fade(Math.abs(Math.abs(d.x)-.022),.009,.003)*fade(d.ny,.5,.8)*fade(d.z,.5,.46)),
      over(o.ink,d=>o.stripe*.7*fade(Math.abs(Math.sin(d.y*120)),.35,.1)*fade(Math.abs(d.nx),.55,.85)*fade(d.z,.5,.46)),
      over(0xfffaf2,d=>Math.max(o.white,.35)*(fade(d.z,.525,.55)*fade(Math.abs(d.x),.05,.03)+fade(d.ny,-.1,-.6))))
    c.loft([[0,.695,.37,.056,.06,4],[0,.725,.425,.088,.081,4],[0,.722,.485,.088,.076,4],[0,.697,.53,.062,.054,4],[0,.683,.555,.04,.036,4]],{brush:face,sides:17,steps:4,wrap:[3,6]})
    if(o.mark!==undefined) c.leaf([0,.795,.462],[0,.765,.517],.011,[0,.7,.7],4,flat(o.mark,{glow:.9,grain:0}),{steps:4,root:.1,peak:.6})
    for(const s of [1,-1]){
      const i=s>0?0:1
      c.eye([s*.045,.735,.522],.0232,5,{iris:o.iris,glow:.12,out:[s*.5,.06,1],tall:.95})
      c.ball([s*.018,.677,.57],[.026,.021,.02],4,flat(0xfff8ee,{grain:.25}),{sides:9})
      c.ball([s*.05,.69,.533],[.03,.028,.03],4,face,{sides:9})
      c.leaf([s*.047,.785,.43],[s*.083,.885,.41],.04,[s*.28,-.05,1],6+i,pelt,{camber:-.6,root:.95,peak:.12,steps:5})
      c.leaf([s*.05,.789,.437],[s*.08,.866,.418],.026,[s*.28,-.05,1],6+i,flat(0xf0b5a8,{grain:.3}),{camber:-.6,root:.95,peak:.12,steps:4})
    }
    c.ball([0,.692,.588],[.0115,.0085,.008],4,flat(o.nose,{grain:0}),{sides:8})
    whiskers(c,[.034,.678,.58],.13)
    c.fluff(trunk,{count:44,length:[.03,.06],width:.011,flow:[0,-1,-.2],lift:.34,seed:15,where:(_x,y,z,_n,nz)=>fade(z,.17,.27)*fade(nz,-.1,.4)*fade(y,.66,.58)})
    return c
}
const tom=(name:string,look:TomLook):Kind=>({
  name,biome:-1,tame:'home',...petRig,size:[.6,.7],radius:.3,
  ways:{move:'ground',walk:.62,run:5.2,herd:[1,2],space:1.6,fear:1.1,curious:1,range:7,slope:.9,
    mood:{sit:3.4,rest:3,roam:2.4,watch:1,play:1.2}},
  sculpt:toms(look),pose:petRig.pose
})
export const rotkater=tom('Rotkater',{top:0xd98140,low:0xffe3bd,ink:0xa04a18,stripe:.85,white:.9,tip:0xfff3e2,iris:0x9fc24a,nose:0xe58f88})
export const mondkatze=tom('Mondkatze',{top:0x5d6684,low:0xb9c2dc,ink:0x353c58,stripe:.35,white:0,tip:0xdfe8ff,iris:0xffc94a,nose:0x4a4358,mark:0xcfe4ff})
export const glueckskatze=tom('Glückskatze',{top:0xf7eee0,low:0xffffff,ink:0x4a3630,stripe:.5,white:1,tip:0xd98140,iris:0x6fb7c9,nose:0xeb9a94})

const fox:Plan={
  hips:[0,.4,-.26],chest:[0,.4,-.04],neck:[0,.42,.2],nape:[0,.5,.27],head:[0,.565,.32],eyes:[0,.605,.41],ear:[.05,.67,.35],
  tail:[[0,.42,-.36],[0,.38,-.5],[0,.33,-.64],[0,.3,-.78]],
  front:[[.06,.36,.17],[.07,.24,.125],[.06,.1,.16],[.06,0,.17]],
  hind:[[.06,.37,-.25],[.08,.26,-.17],[.065,.14,-.32],[.065,0,-.27]],
  muzzle:[0,.52,.55],drop:.265,seat:.21,supple:1,curve:.02,perk:-.1,lift:.07,stoop:.14,skull:1.2
}
const foxRig=quad(fox)
type FoxLook={top:number,low:number,ink:number,mark:number,sock:number,bib:number,tip:number,ear:number,iris:number,
  /** Leuchten von Pfoten und Schwanzspitze. */
  ember:number}
const foxes=(o:FoxLook)=>(q:number)=>{
    const c=new Clay(q)
    const pelt=coat({top:o.top,low:o.low,at:-.42,soft:.5,ink:o.ink,mark:o.mark,grain:.45})
    const body=then(pelt,over(o.sock,d=>fade(d.y,.2,.09),o.ember),over(o.bib,d=>fade(d.z,.2,.28)*fade(d.nz,.1,.7)))
    const trunk=c.loft([
      [0,.4,-.37,.045,.05,0],[0,.4,-.31,.078,.092,0],[0,.39,-.2,.086,.104,0],[0,.38,-.06,.08,.095,.5],[0,.38,.07,.086,.106,1],[0,.395,.16,.084,.11,1],
      [0,.44,.23,.066,.09,1.8],[0,.505,.28,.056,.072,2.7],[0,.555,.32,.054,.062,3.7]
    ],{brush:body,sides:15,steps:4,wrap:[4,3]})
    limbs(c,fox,trunk,body,[[.042,.076],[.036,.05],[.025,.032],[.02,.024],[.019,.022],[.018,.021],[.021,.024]],
      [[.052,.1],[.046,.072],[.029,.04],[.02,.026],[.019,.026],[.018,.022],[.021,.025]],{paw:.027,color:0x1a1213})
    const brush=c.loft([[0,.415,-.33,.03,.03,8],[0,.4,-.42,.05,.05,8.3],[0,.35,-.57,.1,.098,9.3],[0,.31,-.72,.112,.106,10.4],[0,.3,-.86,.078,.072,11],[0,.31,-.95,.012,.012,11]],
      {brush:then(pelt,over(o.tip,d=>fade(d.s,.72,.82),o.ember*1.3)),sides:12,steps:4,wrap:[3,3]})
    c.fluff(brush,{count:100,length:[.05,.1],width:.014,flow:[0,-.1,-1],lift:.42,seed:4})
    const face=then(pelt,over(o.bib,d=>fade(d.ny,.1,-.3)*fade(d.z,.36,.43)+fade(d.z,.42,.47)*fade(Math.abs(d.x),.018,.034)*fade(d.ny,.75,.4)))
    c.loft([[0,.565,.28,.046,.05,4],[0,.59,.335,.078,.072,4],[0,.585,.39,.074,.066,4],[0,.556,.44,.042,.042,4],[0,.54,.49,.026,.027,4],[0,.533,.53,.018,.018,4]],{brush:face,sides:14,steps:3})
    c.ball([0,.541,.544],[.013,.011,.01],4,flat(0x1c1216,{grain:0}),{sides:7})
    for(const s of [1,-1]){
      const i=s>0?0:1
      c.eye([s*.05,.598,.42],.0165,5,{iris:o.iris,glow:o.ember,out:[s*.7,.08,.8],tall:.95})
      c.leaf([s*.046,.64,.335],[s*.075,.78,.315],.04,[s*.25,-.05,1],6+i,then(pelt,over(o.ear,d=>fade(d.s,.45,.7))),{camber:-.6,root:.95,peak:.14})
      c.leaf([s*.05,.645,.342],[s*.074,.755,.323],.027,[s*.25,-.05,1],6+i,flat(0xffe9d2,{grain:.4}),{camber:-.6,root:.95,peak:.14})
    }
    c.fluff(trunk,{count:46,length:[.04,.075],width:.012,flow:[0,-1,-.2],lift:.4,seed:6,tip:o.bib,where:(_x,y,z,_n,nz)=>fade(z,.18,.26)*fade(nz,0,.5)*fade(y,.52,.46)})
    void tail
    return c
}
export const fuchs:Kind={
  name:'Fuchs',biome:0,...foxRig,size:[1,1.15],radius:.35,
  ways:{move:'ground',walk:.95,run:8,herd:[1,3],space:2.2,fear:6,curious:.9,range:30,slope:.95,
    mood:{sit:1.6,rest:1.4,roam:3.2,watch:1.2,play:2,graze:.6}},
  sculpt:foxes({top:0xd4551c,low:0xfff1dc,ink:0x9c3410,mark:.4,sock:0x2a1a1c,bib:0xfff4e2,tip:0xfff6e6,ear:0x23161a,iris:0xc77a1e,ember:0}),
  pose:foxRig.pose
}
/** Glutfuchs: Asche im Fell, Glut in Pfoten und Schwanz. */
export const glutfuchs:Kind={
  ...fuchs,name:'Glutfuchs',biome:1,size:[1.05,1.22],
  ways:{...fuchs.ways,herd:[1,3],curious:.6,fear:6.5},
  sculpt:foxes({top:0x3a2d31,low:0x7d4a3a,ink:0x150e12,mark:.6,sock:0xff6a1e,bib:0xc9a08c,tip:0xffa53a,ear:0xff7a2a,iris:0xffd24a,ember:.9})
}
export type { Brush, Cut }

import { noise, random, tau, type Point } from '../geometry'
import { Clay, coat, type Cut, fade, flat, over, then, type Brush } from './clay'
import type { Kind } from './kinds'
import { limbs, quad, tail, type Plan } from './quad'

// Mooshirsch und Sternenreh teilen den Körperbau, nicht das Aussehen.

const plan:Plan={
  hips:[0,1.1,-.46],chest:[0,1.12,-.08],neck:[0,1.1,.44],nape:[0,1.5,.6],head:[0,1.78,.72],eyes:[0,1.835,.84],ear:[.06,1.9,.75],
  tail:[[0,1.16,-.7],[0,1.12,-.76],[0,1.06,-.8],[0,1.0,-.83]],
  front:[[.1,1.04,.28],[.135,.77,.2],[.13,.42,.235],[.13,0,.235]],
  hind:[[.11,1.03,-.45],[.145,.78,-.3],[.13,.5,-.6],[.13,0,-.54]],
  muzzle:[0,1.74,1.08],drop:.7,seat:.5,supple:.5,curl:.25,curve:.1,perk:.5,bow:[1,.35,-.72]
}
const torso:Cut[]=[
  [0,1.1,-.7,.09,.11,0],[0,1.07,-.62,.165,.2,0],[0,1.04,-.44,.205,.25,0],[0,1.0,-.2,.19,.225,.4],[0,.97,.04,.205,.25,1],
  [0,.99,.26,.2,.275,1],[0,1.08,.43,.158,.25,1.4],[0,1.26,.52,.115,.185,2],[0,1.48,.6,.085,.13,2.6],[0,1.66,.68,.07,.1,3.1],[0,1.79,.74,.066,.085,3.7]
]
const skull:Cut[]=[
  [0,1.83,.68,.056,.07,4],[0,1.862,.76,.1,.104,4],[0,1.85,.85,.1,.1,4],[0,1.81,.925,.07,.076,4],[0,1.778,.99,.054,.058,4],[0,1.765,1.05,.05,.047,4]
]
const thin=[[.07,.15],[.066,.115],[.046,.064],[.033,.044],[.031,.037],[.021,.026],[.025,.03]] as const
const thick=[[.1,.2],[.09,.16],[.058,.085],[.034,.048],[.028,.044],[.022,.028],[.026,.031]] as const

function head(c:Clay,brush:Brush,iris:number,nose:number,glow=0) {
  c.loft(skull,{brush,sides:14,steps:3,caps:[1,.9]})
  c.ball([0,1.79,1.078],[.033,.024,.02],4,flat(nose,{grain:0}),{sides:8})
  for(const s of [1,-1]) c.eye([s*.081,1.858,.866],.034,5,{iris,glow,out:[s,.08,.42],tall:1.18})
}
function ears(c:Clay,back:Brush,inner:number) {
  for(const [i,s] of [1,-1].entries()){
    c.leaf([s*.055,1.895,.745],[s*.25,1.985,.70],.056,[s*.1,.35,1],6+i,back,{camber:-.5,root:.36,peak:.5,bend:-.1,steps:5})
    c.leaf([s*.07,1.9,.753],[s*.228,1.974,.712],.037,[s*.1,.35,1],6+i,flat(inner,{grain:.2}),{camber:-.42,root:.3,peak:.5,bend:-.1,steps:4})
  }
}

/** Geweih als verzweigte Züge; liefert die Spitzen für Moos, Blüten oder Sterne. */
function antlers(c:Clay,brush:Brush,beam:readonly Point[],tines:readonly [from:number,tip:Point,bend:Point][],r:number) {
  const tips:Point[]=[],hang:Point[]=[]
  for(const s of [1,-1]){
    for(const p of beam.slice(2,-1)) hang.push([p[0]*s,p[1],p[2]])
    const side=(p:Point):Point=>[p[0]*s,p[1],p[2]]
    c.loft(beam.map((p,i):Cut=>[...side(p),r*(1-i/beam.length*.8),r*(1-i/beam.length*.8),4]),{brush,sides:8,steps:3,caps:[0,1.4],wrap:[2,5]})
    for(const [from,tip,bend] of tines){
      const a=beam[from],w=r*(.78-from/beam.length*.45)
      c.loft([[...side(a),w,w,4],[...side([(a[0]+tip[0])/2+bend[0],(a[1]+tip[1])/2+bend[1],(a[2]+tip[2])/2+bend[2]]),w*.8,w*.8,4],
        [...side(tip),w*.2,w*.2,4]],{brush,sides:7,steps:3,caps:[0,1],wrap:[2,5]})
      tips.push(side(tip))
      hang.push(side([(a[0]+tip[0])/2+bend[0],(a[1]+tip[1])/2+bend[1],(a[2]+tip[2])/2+bend[2]]))
    }
    tips.push(side(beam[beam.length-1]))
  }
  return {tips,hang}
}
/** Punkt auf der Rumpfoberfläche: Stelle entlang des Körpers, Winkel (Pi/2 = oben). */
function surface(z:number,a:number,w=.96,h=.97):Point {
  let i=1
  while(i<torso.length-2 && torso[i][2]<z) i++
  const p=torso[i-1],n=torso[i],t=(z-p[2])/(n[2]-p[2]),m=(k:number)=>p[k]+(n[k]-p[k])*t
  return [Math.cos(a)*m(3)*w,m(1)+Math.sin(a)*m(4)*h,z]
}

const rig=quad(plan)

export const mooshirsch:Kind={
  name:'Mooshirsch',biome:0,...rig,size:[.92,1.18],radius:.7,
  ways:{move:'ground',walk:1.15,run:9.5,herd:[2,5],space:4.2,fear:9,curious:.55,range:30,slope:.75,
    mood:{graze:5,rest:1.4,roam:2.2,watch:1.6,play:.4,drink:1}},
  sculpt(q) {
    const c=new Clay(q),rng=random(81)
    const moss=(d:{x:number,y:number,z:number,ny:number})=>fade(d.ny+(noise(d.x*14+d.z*11,d.z*13)-.5)*.9,.42,.8)
    const pelt=coat({top:0x8a4a26,low:0xe9c79a,at:-.2,soft:.7,ink:0x5d2d17,mark:.42,grain:.5})
    const body=then(pelt,
      over(0x5c3018,d=>fade(d.y,.62,.36)*.85),
      over(0xfff0d4,d=>fade(.17-Math.hypot(d.x*.8,d.y-1.05),0,.06)*fade(-d.z,.58,.66)),
      over(0xe8c99c,d=>fade(d.z,.4,.6)*fade(d.nz,.2,.8)*fade(d.y,1.02,1.3)*.8),
      over(0x5f8f2e,d=>moss(d)*fade(d.y,.98,1.12)*(1-fade(d.z,.32,.56)))
    )
    const trunk=c.loft(torso,{brush:body,sides:18,steps:4,wrap:[5,2.4]})
    limbs(c,plan,trunk,body,thin,thick,{hoof:.042,color:0x2b1c1a})
    tail(c,plan,[0,.95,-.85],[.03,.045,.04,.028,.01],then(pelt,over(0xfff3dc,d=>fade(-d.ny,-.1,.5))))
    head(c,then(pelt,
      over(0xf6dfbd,d=>fade(-d.ny,.1,.7)*fade(d.z,.8,.95)),
      over(0x4a2415,d=>fade(d.ny,.55,.9)*fade(d.z,.86,1.0)*.8),
      over(0xf9e7c8,d=>fade(.05-Math.hypot(Math.abs(d.x)-.085,d.y-1.858,d.z-.865),0,.022)*.8)),0x6b3714,0x231516)
    ears(c,pelt,0xf3cfae)
    c.fluff(trunk,{count:90,length:[.06,.12],width:.017,flow:[0,-1,-.15],lift:.26,seed:19,where:(_x,y,z,_n,nz)=>fade(z,.36,.5)*fade(nz,-.2,.35)*fade(y,1.42,1.25)})
    c.fluff(trunk,{count:40,length:[.05,.09],width:.014,flow:[0,-.8,-.4],lift:.3,seed:23,where:(_x,_y,z,_n,nz)=>fade(z,-.52,-.64)*fade(nz,0,-.5)})
    // Moospolster auf Widerrist und Rücken, mit kleinen Halmen.
    const tuft:Brush=d=>{d.tint.setHex(0x4c7d24).lerp(d.ink.setHex(0xb7dc5a),d.s);d.ink.copy(d.tint);d.grain=.2}
    const count=c.fine?70:22
    for(let i=0;i<count;i++){
      const z=.34-rng()*.92,a=(rng()-.5)*1.5,[x,y]=surface(z,Math.PI/2-a)
      const l=.035+rng()*.05,turn=rng()*tau
      c.leaf([x,y-.01,z],[x+Math.sin(a)*l+Math.sin(turn)*.03,y+l,z-.03+Math.cos(turn)*.03],.012+rng()*.008,[Math.sin(turn),.2,Math.cos(turn)],z>-.1?1:0,tuft,{steps:2,root:.6})
    }
    const bark=then(flat(0x8d6a48,{grain:.7}),over(0xd9bd8e,d=>fade(d.y,2.25,2.62)),over(0x6f9a36,d=>fade(d.ny+(noise(d.x*30,d.z*30)-.5)*.8,.1,.5)))
    const {tips,hang}=antlers(c,bark,[[.045,1.915,.745],[.1,2.02,.69],[.21,2.16,.63],[.33,2.34,.63],[.385,2.54,.71],[.34,2.72,.82]],
      [[1,[.13,2.1,.98],[.02,-.05,.02]],[2,[.3,2.35,.9],[.02,-.04,.02]],[3,[.53,2.5,.58],[.03,-.04,0]],[4,[.52,2.75,.64],[.03,-.03,0]],[4,[.36,2.72,.5],[.02,0,-.04]]],.03)
    // Hängendes Moos und kleine leuchtende Blüten an den Enden.
    for(const p of hang) for(let j=0;j<(c.fine?5:2);j++){
      const a=rng()*tau,v=.05+rng()*.11
      c.leaf([p[0]+Math.cos(a)*.016,p[1]-.005,p[2]+Math.sin(a)*.016],[p[0]+Math.cos(a)*.03,p[1]-v,p[2]+Math.sin(a)*.03],.013,[Math.cos(a),0,Math.sin(a)],4,tuft,{steps:3,root:.8,peak:.2})
    }
    for(const p of tips) {
      if(c.fine) for(let j=0;j<5;j++){
        const a=j*tau/5
        c.leaf(p,[p[0]+Math.cos(a)*.026,p[1]+.012,p[2]+Math.sin(a)*.026],.011,[0,1,0],4,flat(0xfff2c8,{glow:.35,grain:0}),{steps:2,root:.5})
      }
    }
    return c
  },
  pose:rig.pose
}

export const sternenreh:Kind={
  name:'Sternenreh',biome:4,...rig,size:[.74,.92],radius:.55,
  ways:{move:'ground',walk:1.2,run:10,herd:[3,6],space:3.4,fear:8,curious:.8,range:34,slope:.8,
    mood:{graze:3.6,rest:1.8,roam:2,watch:1.5,play:1.6}},
  sculpt(q) {
    const c=new Clay(q),rng=random(404)
    const night=coat({top:0x2c2f7a,low:0xa69be8,at:-.3,soft:.9,ink:0x151647,mark:.5,grain:.34})
    const body=then(night,
      over(0x7b54c9,d=>fade(noise(d.x*5+d.z*4,d.y*5-d.z*3),.5,.78)*.55),
      over(0xf1e6ff,d=>fade(.15-Math.hypot(d.x*.8,d.y-1.05),0,.06)*fade(-d.z,.58,.66),.25),
      over(0xd6f2ff,d=>fade(d.y,.3,.02)*.9,.55)
    )
    const trunk=c.loft(torso.map(([x,y,z,w,h,j]):Cut=>[x,y+.01,z,w*(z<.4?.9:.86),h*(z<.4?.88:.86),j]),{brush:body,sides:18,steps:4,wrap:[5,2.4]})
    limbs(c,plan,trunk,body,thin.map(([w,h])=>[w*.9,h*.86] as const),thick.map(([w,h])=>[w*.9,h*.86] as const),{hoof:.04,color:0xbfe8ff})
    tail(c,plan,[0,.93,-.9],[.028,.05,.045,.03,.008],then(night,over(0xeadfff,d=>d.s,.5)))
    head(c,then(night,over(0xd9d2ff,d=>fade(-d.ny,.1,.7)*fade(d.z,.8,.95)),
      over(0xe8f4ff,d=>fade(.018-Math.abs(d.x),0,.01)*fade(d.ny,.3,.7)*fade(d.z,.78,.84),.9)),0x9fe9ff,0x141033,1.3)
    ears(c,night,0xb9a6ff)
    // Sternbilder auf den Flanken: Punkte, verbunden durch feine Lichtlinien.
    const star=flat(0xe9f6ff,{glow:1.9,grain:0}),line=flat(0x9ab8ff,{glow:.75,grain:0})
    for(const s of [1,-1]) for(const group of [[[-.56,.5],[-.44,.95],[-.3,.62],[-.16,.86],[-.04,.4]],[[.06,1.05],[.18,.7],[.3,.95],[.34,.42]]]) {
      let last:Point|undefined
      for(const [z,a] of group){
        const p=surface(z,a,.9,.9),joint=z<-.2?0:1
        p[0]*=s
        const r=.011+rng()*.008
        c.ball(p,[r,r,r],joint,star,{sides:6})
        if(last && c.fine && Math.abs(last[2]-p[2])<.3 && (last[2]<-.2)===(p[2]<-.2)) c.loft([[...last,.0028,.0028,joint],[...p,.0028,.0028,joint]],{brush:line,sides:4,steps:1,caps:[0,0]})
        last=p
      }
    }
    if(c.fine) for(let i=0;i<46;i++){
      const z=.36-rng()*.96,p=surface(z,.35+rng()*1.2,.9,.9),r=.0035+rng()*.004
      p[0]*=rng()<.5?-1:1
      c.ball(p,[r,r,r],z<-.2?0:1,star,{sides:5})
    }
    // Mondsichel-Geweih: zwei große Bögen, deren Spitzen sich fast berühren.
    const horn=then(flat(0xcfe0ff,{glow:.35,grain:.1}),over(0xffffff,d=>fade(d.y,2.1,2.5),1.25))
    const {tips}=antlers(c,horn,[[.04,1.915,.745],[.14,2.0,.7],[.27,2.16,.68],[.31,2.36,.71],[.22,2.53,.77],[.08,2.6,.82]],
      [[2,[.42,2.24,.64],[.02,-.02,0]],[3,[.46,2.44,.68],[.02,-.02,0]]],.024)
    for(const p of tips) c.ball(p,[.017,.017,.017],4,star,{sides:6})
    return c
  },
  pose:rig.pose
}

/** Salzantilope: heller als der Boden, auf dem sie steht. Nur der Streifen und die Hörner verraten sie. */
export const salzantilope:Kind={
  name:'Salzantilope',biome:2,...rig,size:[.82,1],radius:.6,
  ways:{move:'ground',walk:1.25,run:11.5,herd:[3,6],space:4,fear:10,curious:.4,range:44,slope:.7,
    mood:{graze:2.6,rest:1.6,roam:3.2,watch:2.2,play:.8}},
  sculpt(q) {
    const c=new Clay(q)
    const pelt=coat({top:0xead9c4,low:0xffffff,at:-.15,soft:.5,ink:0xc4a88a,mark:.3,grain:.32})
    const body=then(pelt,
      over(0x4a3a44,d=>fade(Math.abs(d.y-.93+.05*d.z),.055,.03)*fade(Math.abs(d.z+.08),.44,.36)*fade(Math.abs(d.nx),.35,.7)),
      over(0x5a4650,d=>fade(d.y,.42,.3)*fade(d.nz,-.2,.5)*.8),
      over(0xffffff,d=>fade(.2-Math.hypot(d.x*.8,d.y-1.05),0,.06)*fade(-d.z,.56,.64)),
      over(0x9fe6f2,d=>fade(d.y,.16,.03)*.8,.35))
    const trunk=c.loft(torso.map(([x,y,z,w,h,j]):Cut=>[x,y,z,w*(z<.4?.92:.84),h*(z<.4?.9:.84),j]),{brush:body,sides:18,steps:4,wrap:[5,2.4]})
    limbs(c,plan,trunk,body,thin.map(([w,h])=>[w*.88,h*.86] as const),thick.map(([w,h])=>[w*.9,h*.88] as const),{hoof:.04,color:0x3a3440})
    tail(c,plan,[0,.9,-.88],[.026,.034,.03,.04,.012],then(pelt,over(0x3a2e38,d=>fade(d.s,.35,.7))))
    head(c,then(pelt,
      over(0x3f323c,d=>fade(Math.abs(Math.abs(d.x)-.055),.026,.014)*fade(d.z,.84,.9)*fade(d.y,1.77,1.8)),
      over(0x3f323c,d=>fade(d.ny,.5,.85)*fade(d.z,.8,.86)*fade(d.z,1.0,.94)*fade(Math.abs(d.x),.036,.02))),0x2a4a5a,0x2b2228)
    ears(c,pelt,0xf2cfc0)
    const rings=c.fine?26:8
    for(const s of [1,-1]) {
      const cuts:Cut[]=[]
      for(let j=0;j<=rings;j++) {
        const u=j/rings,r=(.026*(1-u)**.8+.003)*(c.fine && u<.72?(j%2?1.14:.88):1)
        cuts.push([s*(.04+.11*u+.03*Math.sin(u*3.1)),1.92+.78*u,.74-.34*u*u-.05*Math.sin(u*3.1),r,r,4])
      }
      c.loft(cuts,{brush:then(flat(0x453844,{grain:.4}),over(0xbfeaf2,d=>fade(d.s,.62,1),.55)),sides:8,steps:1,caps:[0,1.4]})
    }
    return c
  },
  pose:rig.pose
}

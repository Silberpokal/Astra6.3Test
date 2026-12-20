import { clamp, mix, tau } from '../geometry'
import { golden, polar, up, v, type Leafage, type Ramp, type Sprout, type V, type Wood } from './kit'
import type { Tile } from './leaves'

// Wuchsformen, aus denen die Arten der Biome entstehen.

export type Range=readonly [number,number]
const between=([a,b]:Range,t:number)=>mix(a,b,t)

type Limbs={wood:Wood,count:number,
  /** Ansatz am Stamm (0..1), Winkel zur Senkrechten, Länge: jeweils unten -> oben. */
  from:number,to:number,pitch:Range,length:Range,
  lift?:number,wander?:number,steps?:number,
  /** Nebenäste je Ast und Größe der Laubballen. */
  twigs?:number,puff?:Range,flat?:number,thick?:number,turn?:number,sides?:number,
  /** Richtungsfilter: 1 = rundum, sonst Gewicht je Himmelsrichtung. */
  bias?:(a:number)=>number,ends?:(path:V[],radius:number,t:number,i:number)=>void}

/** Äste rund um einen Stamm, mit Nebenästen und Laubballen an allen Enden. */
export function limbs(b:Sprout,trunk:V[],r0:number,r1:number,o:Limbs) {
  for(let i=0;i<o.count;i++){
    const t=o.count>1?i/(o.count-1):1,s=mix(o.from,o.to,t),a=(o.turn??0)+i*golden+b.span(-.3,.3)
    const weight=o.bias?.(a)??1,pitch=between(o.pitch,t)+b.span(-.14,.14),length=between(o.length,t)*b.span(.82,1.15)*weight
    if(weight<.05) continue
    const r=mix(r0,r1,s**(o.wood.taper??.8))*(o.thick??.56)
    const dir=polar(a,Math.sin(pitch),Math.cos(pitch))
    const path=b.grow(b.at(trunk,s),dir,length,{steps:o.steps??5,wander:o.wander??.4,lift:o.lift??.5})
    b.tube(path,r,r*.22,{...o.wood,sides:o.sides??5,lobes:0,depth:0,flare:0,cap:false,jag:0,keep:false})
    const puff=between(o.puff??[1,1],t)
    if(o.puff) b.puff(path[path.length-1],v(puff,puff*(o.flat??.72),puff))
    o.ends?.(path,r,t,i)
    const twigs=o.twigs??2
    for(let j=0;j<twigs;j++){
      const u=mix(.42,.86,twigs>1?j/(twigs-1):.5),side=j%2?1:-1
      const d=b.heading(path,u).applyAxisAngle(up,side*b.span(.65,1.15)).addScaledVector(up,b.span(-.05,.35))
      const twig=b.grow(b.at(path,u),d,length*b.span(.3,.46),{steps:3,wander:.4,lift:o.lift??.4})
      b.tube(twig,r*.42,r*.1,{...o.wood,sides:3,lobes:0,depth:0,flare:0,cap:false,jag:0,keep:false})
      const q=puff*b.span(.62,.86)
      if(o.puff) b.puff(twig[twig.length-1],v(q,q*(o.flat??.72),q))
      o.ends?.(twig,r*.4,t,i)
    }
  }
}

type Conifer={height:number,start:number,layers:number,per:number,radius:(t:number)=>number,wood:Wood,thick:number,
  tiles:readonly Tile[],tone:Ramp,
  /** Anstieg am Stamm, Durchhang zur Spitze, Breite der Wedel im Verhältnis zur Länge. */
  rise?:number,droop?:number,width?:number,fold?:number,light?:Range,lean?:V[],steps?:number,glow?:number}

/** Nadelbaum aus Quirlen gefalteter Wedel. Unten dunkel, an den Spitzen hell. */
export function conifer(b:Sprout,o:Conifer) {
  const trunk=o.lean ?? b.grow(v(0,-.4,0),v(0,1,0),o.height+.2,{steps:8,wander:.04,lift:.2})
  b.tube(trunk,o.thick,o.thick*.1,{sides:8,keep:true,...o.wood})
  const skip=b.far?Math.max(1,Math.ceil(o.layers*5/46)):1
  for(let i=0;i<o.layers;i++){
    const t=i/(o.layers-1),s=mix(o.start/o.height,.97,t**.93),base=b.at(trunk,s),r=o.radius(t)
    const n=Math.max(4,Math.round(o.per*(1-.42*t))),turn=b.rng()*tau
    const jitter=Array.from({length:n},()=>[b.span(-.22,.22),b.span(.78,1.16),b.span(-.12,.12)])
    if(i%skip) continue
    const count=b.far?Math.min(n,t<.5?6:4):n
    for(let j=0;j<count;j++){
      const [da,k,dy]=jitter[j],a=turn+j/count*tau+da,length=r*k
      const path=Array.from({length:(o.steps??4)+1},(_,m)=>{
        const q=m/(o.steps??4)
        return base.clone().add(polar(a,length*q,length*((o.rise??.2)*q-(o.droop??.5)*q*q+dy*q)))
      })
      const tile=o.tiles[j%o.tiles.length],[dark,bright]=o.light??[0,1],shift=b.span(-.06,.06)
      const width=length*(o.width??.8)*(b.far?1.55:1)
      b.strip(path,q=>width*mix(.62,1,Math.sin(Math.PI*Math.min(1,q*.9+.12))),{tile,fold:o.fold??.42,round:v(base.x*.4,base.y-length*.5,base.z*.4),
        glow:o.glow,loose:.35,sides:b.far && t<.4?1:0,
        tone:(q,e)=>o.tone(mix(dark,bright,q*.74+.16*t+shift)+(e?0:.07)).multiplyScalar(mix(.34,1,clamp(q*1.5,0,1)))})
    }
  }
  // Dunkle Zweige dicht am Stamm schließen die Lücken zwischen den Quirlen.
  for(let i=0;i<7;i++){
    const q=i/6,r=o.radius(q)*.46
    b.puff(b.at(trunk,mix(o.start/o.height+.03,.9,q)),v(r,Math.max(r*.8,o.height*.05),r),-.2)
  }
  b.foliage({tiles:o.tiles,tone:t=>o.tone(mix(o.light?.[0]??0,o.light?.[1]??1,t*.62)).multiplyScalar(.6),cards:64,distant:10,glow:o.glow,flat:1,standing:.6})
  const top=trunk[trunk.length-1]
  for(let j=0;j<2;j++) b.strip([top.clone().add(v(0,-o.height*.07,0)),top.clone().add(v(0,o.height*.035,0))],
    ()=>o.height*.062,{tile:o.tiles[0],tone:t=>o.tone(.55+.4*t)},polar(j*Math.PI/2,1))
}

/** Rosette aus Wedeln: Farne, Palmen, Schöpfe. */
export function crest(b:Sprout,at:V,count:number,length:number,o:{tile:Tile,tone:Ramp,width:number,rise?:Range,droop?:number,
  steps?:number,fold?:number,glow?:number,distant?:number,dark?:number}) {
  for(let i=0;i<count;i++){
    const t=i/Math.max(1,count-1),a=i*golden+b.span(-.2,.2),l=length*b.span(.8,1.12),rise=between(o.rise??[1.1,.1],t)+b.span(-.1,.1)
    if(b.far && i%Math.max(1,Math.round(count/(o.distant??7)))) continue
    const steps=o.steps??5,points=[at.clone()],d=polar(a,Math.cos(rise),Math.sin(rise)),p=at.clone()
    for(let j=0;j<steps;j++){
      p.addScaledVector(d,l/steps)
      points.push(p.clone())
      d.y-=(o.droop??1.5)/steps*(1+j*.25)
      d.normalize()
    }
    const shade=b.span(-.1,.1)-.16*t
    b.strip(points,()=>o.width*l*(b.far?1.5:1),{tile:o.tile,fold:o.fold??.3,glow:o.glow,loose:.6,sides:b.far?1:0,
      tone:q=>o.tone(.3+.62*q+shade).multiplyScalar(mix(o.dark??.5,1,clamp(q*2.2,0,1)))})
  }
}

/** Hängende Bänder unter einem Ast. */
export function drape(b:Sprout,from:V,length:number,width:number,o:{tile:Tile,tone:Ramp,glow?:number,steps?:number,drift?:V,cross?:boolean}) {
  const steps=o.steps??4,points=Array.from({length:steps+1},(_,i)=>{
    const t=i/steps,p=from.clone().add(v(0,-length*t,0))
    return o.drift?p.addScaledVector(o.drift,t*(1-t*.5)):p
  })
  const a=b.rng()*tau
  for(let i=0;i<(o.cross && !b.far?2:1);i++) b.strip(points,()=>width*(b.far?1.8:1),{tile:o.tile,glow:o.glow,loose:1.6,lean:.4,
    round:v(0,from.y*.6,0),tone:t=>o.tone(.25+.7*t)},polar(a+i*1.5,1))
}

/** Wurzeln, die vom Stammfuß über den Boden laufen. */
export function roots(b:Sprout,count:number,length:number,thick:number,wood:Wood,high=.5,spread=1) {
  for(let i=0;i<count;i++){
    const a=i/count*tau+b.span(-.3,.3),l=length*b.span(.7,1.2)
    const path=Array.from({length:5},(_,j)=>{
      const t=j/4
      return polar(a+Math.sin(t*3+i)*.22,.1+l*t**spread,high*(1-t)**1.7-.14*t+Math.sin(t*6+i)*.04)
    })
    b.tube(path,thick*b.span(.75,1.1),thick*.16,{...wood,sides:5,flare:0,lobes:0,depth:0,cap:false,jag:0,keep:false})
  }
}

/** Pilz: Stiel, gewölbter Hut mit heller Krempe und Lamellen auf der Unterseite. */
export function toadstool(b:Sprout,at:V,height:number,r:number,o:{cap:Ramp,stem:Ramp,glow?:number,lean?:V,dome?:number,sides?:number}) {
  const path=b.grow(at,(o.lean??v(0,0,0)).clone().add(up),height,{steps:4,wander:.18,lift:.3}),top=path[path.length-1],d=b.heading(path,1)
  b.tube(path,r*.2,r*.11,{tone:o.stem,sides:6,flare:.5,grain:[2,.8],glow:(o.glow??0)*.3,keep:true})
  const h=r*(o.dome??.55)
  b.lathe(top,d,[[r*.1,-h*.12,0],[r*.62,-h*.02,.12],[r*.97,-h*.16,.3],[r*1.02,-h*.02,1],[r*.86,h*.36,.82],[r*.55,h*.76,.66],[r*.2,h*.97,.56],[.01,h,.54]],
    {tone:o.cap,sides:o.sides??14,wobble:.1,lobes:9,depth:.012,grain:[4,1.2],glow:t=>(o.glow??0)*(t<.4?1.5:.45)})
}

/** Bündel aus Kristallen oder Säulen: hoch in der Mitte, nach außen kürzer und geneigter. */
export function shards(b:Sprout,count:number,o:{height:number,radius:number,spread:number,lean?:number,tone:Ramp,sides?:number,tip?:number,
  taper?:number,glow?:number,kind?:number,flat?:boolean,cover?:number,skew?:number,at?:V}) {
  for(let i=0;i<count;i++){
    const t=Math.sqrt(i/count),a=i*golden+b.span(-.3,.3),lean=t*(o.lean??.6)*b.span(.7,1.2)
    const h=o.height*(1-.66*t)*b.span(.78,1.15),r=o.radius*(1-.42*t)*b.span(.8,1.15)
    if(b.far && i>count*.55) continue
    b.prism(polar(a,o.spread*t,-.25).add(o.at??v(0,0,0)),polar(a,Math.sin(lean),Math.cos(lean)),h,r,{tone:o.tone,sides:o.sides,tip:o.tip,taper:o.taper,
      glow:o.glow,kind:o.kind,flat:o.flat,cover:o.cover,skew:o.skew})
  }
}

/** Zapfen, Dornen und kurze Stacheln entlang eines Astes. */
export function spikes(b:Sprout,path:V[],count:number,length:number,thick:number,wood:Wood,dir:(i:number,d:V)=>V) {
  if(b.far) return
  for(let i=0;i<count;i++){
    const t=mix(.12,.97,(i+.5)/count),from=b.at(path,t),d=dir(i,b.heading(path,t)).normalize(),l=length*b.span(.45,1.2)
    b.tube([from.clone().addScaledVector(d,-thick),from.clone().addScaledVector(d,l*.45),from.clone().addScaledVector(d,l)],thick,.004,{...wood,sides:4})
  }
}
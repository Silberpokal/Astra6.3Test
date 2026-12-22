import { burst, place, sing, tone, type Curve, type Throat } from '../acoustics'
import { clamp } from '../geometry'

// Clawds Stimme: helle Vokale aus der gemeinsamen Kehle, darüber ein leiser Rechteckton wie aus einem alten Spielgerät.

export type Cry='hallo'|'freude'|'frage'|'staunen'|'liebe'|'stolz'|'aua'|'angst'|'trauer'|'wut'|'hmpf'|'gaehn'|'schnarch'|'kicher'|'juhu'|'nies'
type Speaker={x:number,y:number,z:number,scale:number,seed:number}
const rnd=(a:number,b:number)=>a+Math.random()*(b-a)
const open:Throat['mouth']=[[[900,1700,1300],3,1],[[2500,3100,2700],4,.4]]
const narrow:Throat['mouth']=[[[600,900,700],3.4,1],[2100,4,.3]]
const mm:Throat['mouth']=[[[420,560,430],2.6,1],[1300,4,.16]]

/** [Tonhöhen, Länge, Pegel, Mund, Verzögerung] */
type Note=[number[],number,number,Throat['mouth'],number?]
const words:Record<Cry,()=>Note[]>={
  hallo:()=>[[[620,760],.13,.3,open],[[820,1040,960],.22,.32,open,.15]],
  freude:()=>[[[780,1020],.1,.28,open],[[980,1300],.1,.28,open,.11],[[1180,1560,1420],.18,.26,open,.22]],
  frage:()=>[[[560,600],.12,.24,narrow],[[680,1120],.24,.28,open,.14]],
  staunen:()=>[[[520,980,1180],.36,.3,[[[500,1500,1100],3,1],[2500,4,.3]]]],
  liebe:()=>[[[520,640,560],.42,.2,mm],[[640,780,620],.5,.18,mm,.4]],
  stolz:()=>[[[600,600],.12,.26,narrow],[[800,800],.12,.26,open,.14],[[1000,1010],.3,.28,open,.28]],
  aua:()=>[[[1250,1750,900],.24,.36,open]],
  angst:()=>[0,1,2].map((i):Note=>[[1050+i*60,1220,1000],.12,.24,open,i*.14]),
  trauer:()=>[[[760,700,560],.44,.24,narrow],[[640,560,430],.6,.22,narrow,.46]],
  wut:()=>[[[330,420,300],.2,.36,narrow],[[360,480,310],.26,.38,narrow,.22]],
  hmpf:()=>[[[430,520,300],.22,.3,mm]],
  gaehn:()=>[[[430,700,760,520,340],1.05,.24,[[[500,1200,1100,420],2.6,1],[2300,4,.2]]]],
  schnarch:()=>[[[210,250,190],.7,.13,mm]],
  kicher:()=>Array.from({length:5},(_,i):Note=>[[1000+rnd(-60,160),1240-i*50],.075,.24,open,i*.095]),
  juhu:()=>[[[620,900],.14,.3,open],[[900,1500,1380],.5,.34,open,.15]],
  nies:()=>[[[620,900],.2,.2,narrow],[[1500,700],.12,.4,open,.3]]
}
const pitch=(s:Speaker)=>clamp(1.02/Math.sqrt(Math.max(.2,s.scale)),.72,1.75)*(.9+.2*s.seed)

export function cry(name:Cry,who:Speaker,level=1) {
  const out=place('voices',{x:who.x,y:who.y+.4,z:who.z},9*Math.max(.7,who.scale),.22)
  if(!out) return
  const k=pitch(who)*rnd(.97,1.04)
  for(const [hz,length,loud,mouth,delay=0] of words[name]()) {
    sing(out,{pitch:hz,length,level:loud*level,mouth,delay,breath:name==='gaehn' || name==='schnarch'?.6:.05,
      waver:name==='angst'?[17,.05]:name==='liebe'?[6,.03]:undefined,shake:name==='schnarch'?[22,.8]:undefined},k)
    if(name!=='gaehn' && name!=='schnarch') tone(out,hz.map(h=>h*k) as Curve,length*.8,loud*.05*level,{type:'square',delay,attack:.01})
  }
  if(name==='nies') burst(out,[3800,1800],.7,.16,.22*level,{delay:.3})
}

export type Bump='tapp'|'plop'|'boing'|'platt'|'kuller'|'klopf'|'sprung'
/** Körper auf Boden. */
export function bump(name:Bump,who:Speaker,power=1) {
  const out=place('effects',who,name==='tapp'?3.4:9,.12)
  if(!out) return
  const v=rnd(.9,1.12)/Math.sqrt(Math.max(.25,who.scale))
  if(name==='tapp') {tone(out,[430*v,300*v],.035,.05*power,{type:'triangle'});burst(out,1900*v,1.6,.02,.03*power)}
  if(name==='plop') {tone(out,[250*v,130*v],.1,.24*power,{type:'triangle'});burst(out,[800,350],.8,.08,.12*power,{type:'lowpass'})}
  if(name==='sprung') tone(out,[260*v,520*v],.13,.1*power,{type:'triangle'})
  if(name==='boing') {tone(out,[150*v,520*v,300*v,460*v,360*v],.5,.24*power,{type:'triangle'});tone(out,[300*v,1040*v,600*v],.34,.06*power)}
  if(name==='platt') {tone(out,[150,48],.24,.5*power);burst(out,[1300,300],.7,.16,.4*power,{type:'lowpass'});tone(out,[900*v,240*v],.3,.09*power,{type:'triangle',delay:.05})}
  if(name==='kuller') {tone(out,[210*v,140*v],.07,.24*power,{type:'triangle'});burst(out,900*v,1.4,.05,.12*power)}
  if(name==='klopf') tone(out,[620*v,520*v],.05,.12*power,{type:'triangle'})
}

/** Tanzmusik: ein Schlag der kleinen Weise. `step` zählt Achtel. */
const tune=[0,null,7,5,7,null,9,null,12,null,9,7,5,null,7,null,0,null,7,5,7,9,12,null,14,12,9,7,5,2,0,null] as const
export function groove(step:number,at:{x:number,y:number,z:number}) {
  const out=place('effects',at,14,.3)
  if(!out) return
  const n=tune[step%tune.length],root=293.66
  if(n!==null) {
    const hz=root*2**(n/12)
    tone(out,hz,.5,.17,{type:'triangle'});tone(out,hz*4,.09,.03);tone(out,hz*2,.2,.05)
  }
  if(step%4===0) {tone(out,[128,52],.2,.42);tone(out,root/2*2**([0,0,5,7][Math.floor(step/8)%4]/12),.42,.12,{type:'triangle'})}
  if(step%4===2) {burst(out,1700,.9,.09,.16);tone(out,[330,230],.07,.1,{type:'triangle'})}
  if(step%2===1) burst(out,6500,1.2,.035,.05)
}
/** Surren eines kleinen Bambusrotors. */
export function whirr(at:{x:number,y:number,z:number},power=1) {
  const out=place('effects',at,4.5,.1)
  if(!out) return
  burst(out,[420,900,1250],1.8,.7,.1*power,{attack:.12,soft:true})
  tone(out,[70,150,190],.7,.05*power,{type:'triangle',attack:.12})
}

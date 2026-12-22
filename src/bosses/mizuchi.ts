import * as T from 'three/webgpu'
import { stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait } from './shared-duel'
import { grain, Sculpt, skin, type Rig } from './shared-sculpt'
import { spikes } from './shared-spikes'

const {sin,cos,PI,exp,hypot,abs,min,max}=Math
const wisp=0x9dffd0,gold=0xd0a044,ivory=0xeadfba,night=0x0b2320,jade=0x2f8a70,bog=0x4c6b2c,lotus=0xff9cc6,red=0xb8322c
/** Wirbel im Abstand von einem Meter, der Kopf sitzt auf dem nullten. */
const count=38,tailFrom=count-13
const girth=(i:number)=>i<3?mix(.78,.84,i/3):i<13?mix(.84,1.24,smooth(i,3,13)):mix(1.24,.12,((i-13)/(count-14))**1.3)

/** Wasserdrache aus dem Nebelmoor: Laterne vor der Stirn, Seerosen auf dem Rücken, ein altes Boot im Moos. */
export function mizuchiModel(parent:T.Object3D):Rig {
  const s=new Sculpt(),rng=random(61),b=(i:number)=>`b${i}`,spine:string[]=[]
  for(let i=0;i<count;i++) {s.bone(b(i),null,[0,0,-i]);spine.push(b(i))}
  s.bone('jaw','b0',[0,-.2,.55]).bone('stalk','b0',[0,.95,.75]).bone('arch','stalk',[0,2.15,1.35]).bone('hook','arch',[0,2.65,2.9]).bone('lamp','hook',[0,2.3,3.95])
    .bone('boat','b17',[0,.75,-17.4])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.bone(`hood${k}`,'b0',[q*.5,.1,-.35]).bone(`beard${k}`,'b0',[q*.3,-.1,2.75]).bone(`curl${k}`,`beard${k}`,[q*1.5,-.45,2.7]).bone(`wisp${k}`,`curl${k}`,[q*2.5,-1.2,1.9])
      .bone(`fin${k}`,'b6',[q*1,-.2,-6])
  }
  const hideColor=(t:number,a:number,x:number,y:number,z:number)=>{
    const v=a*24/tau,cell=.5+.5*sin(-z*tau*1.5+(Math.floor(v)%2)*PI),n=grain(x*1.3,y*1.3,z*.9)
    const back=smooth(cos(a),-.25,.75),flank=paint(paint(jade,0x7fd0a0,cell*.55),night,back*.85+.1*n)
    const band=smooth(sin(-z*1.05+cos(a)*1.6),.72,.95)
    return paint(paint(flank,0x0a1716,band*.75),paint(ivory,0x9fae7c,cell*.6),smooth(cos(a),-.5,-.72))
  }
  // Leib: Bauchschienen und Schuppengrate stecken schon in der Form.
  s.tube(Array.from({length:count},(_,i):Point=>[0,0,-i]),Array.from({length:count},(_,i)=>girth(i)),{bones:spine,sides:26,per:10,color:hideColor,
    form:(t,a)=>{const z=t*(count-1);return 1+.05*(1-(z*2.6)%1)*smooth(cos(a),-.45,-.65)+.09*smooth(cos(a),.86,1)+.025*sin(a*13+z*9)},rough:.05,grit:1.2,wide:.94})
  // Schuppen: Dachziegel auf Rücken und Flanken
  for(let j=0;j<100;j++) for(let i=0;i<9;i++) {
    const z=.3+j*.35,r=girth(z),a=(i-4+(j%2)*.5)*.42,x=sin(a)*r*.95,y=cos(a)*r,l=.5*(.35+.65*r)
    if(z>count-2.4) continue
    const tone=paint(paint(night,jade,.25+.75*abs(a)/1.9),0x9fe0b0,rng()*.22)
    s.blade([x*.98,y*.98,-z],[x*1.08,y*1.08+.03,-z-l],.44*(.3+.7*r),{bones:spine,color:t=>paint(tone,i%4===0?gold:0xbfe8c0,t*t*.55),face:[sin(a),cos(a),0],bend:.1,rows:3})
  }
  // Rückenkamm: Segelstacheln, dazwischen Haut
  for(let j=0;j<55;j++) {
    const z=1.2+j*.62,r=girth(z),h=(.55+.45*sin(j*.9)**2)*(.45+.65*r)*(1-smooth(z,26,37)*.5)
    s.blade([0,r*.9,-z],[0,r+h,-z-.72],.5,{bones:spine,color:t=>paint(paint(0x16403a,0x2f8a70,t),0xf2a7c4,t*t*.9),glow:t=>t*t*.18,face:[1,0,0],bend:.05,rows:5,point:.3,flutter:t=>.02+t*t*.09})
  }
  for(let i=2;i<count-3;i++) for(const q of [-1,1]) {
    const r=girth(i+.4)
    s.ball([q*r*.93,-r*.22,-i-.4],[.05,.085*(.5+r*.5),.13],{bones:spine,color:wisp,glow:2,detail:5})
  }
  // Moos, Farn und Seerosen
  for(let i=0;i<44;i++) {
    const z=4+rng()*26,r=girth(z),a=(rng()-.5)*1.5,x=sin(a)*r*.95,y=cos(a)*r
    s.ball([x,y,-z],[.32+rng()*.3,.16+rng()*.1,.35+rng()*.4],{bones:spine,color:(t,_,u,v,w)=>paint(0x24401c,0x8fae44,grain(u*3,v*3,w*3)*1.2),rough:.4,grit:3.4,detail:6})
    for(let j=0;j<4;j++) {const c=rng()*tau,l=.45+rng()*.5;s.blade([x,y+.05,-z],[x+sin(c)*l*.6,y+l,-z+cos(c)*l*.6],.1,{bones:spine,color:t=>paint(bog,0xc4d873,t),flutter:t=>t*.08,bend:.25,rows:3})}
  }
  for(let i=0;i<17;i++) {
    const z=5.2+i*1.5+rng()*.5,r=girth(z),a=(i%2?1:-1)*(.35+rng()*.55),x=sin(a)*r,y=cos(a)*r+.12,w=.42+rng()*.26
    if(abs(z-17.4)<1.8) continue
    s.ball([x,y,-z],[w,.05,w],{bones:spine,color:(t,c)=>paint(0x2f6a3a,0x9ccf6a,.5+.5*sin(c*9)),form:(u,_,v)=>1-.5*exp(-20*(Math.atan2(v,u)-1)**2),detail:7,turn:[0,rng()*6,-a*.7],flutter:.004})
    for(let ring=0;ring<2;ring++) for(let j=0;j<7;j++) {
      const c=j*tau/7+ring*.45,l=ring?.2:.36
      s.blade([x,y+.04,-z],[x+sin(c)*l,y+(ring?.42:.26),-z+cos(c)*l],.19,{bones:spine,color:t=>paint(0xfff2f6,lotus,t),glow:.12,flutter:.01,face:[-sin(c)*.6,1,-cos(c)*.6],bend:-.22,rows:4})
    }
    s.ball([x,y+.14,-z],.075,{bones:spine,color:0xffd860,glow:.8,detail:5})
  }
  // Das Boot derer, die er nicht mehr ans Ufer bekam, mit Totenlaterne
  const keel=(u:number):Point=>[0,.72+.62*(u*2-1)**4,-17.4+(u*2-1)*2.15]
  for(let i=0;i<9;i++) {
    const a=(i-4)*.36
    s.tube(Array.from({length:7},(_,j):Point=>{const u=j/6,[,y,z]=keel(u),w=.86*(1-(u*2-1)**2*.93);return [sin(a)*w,y+.55*(1-cos(a))*1.15,z]}),[.05,.1,.12,.12,.12,.1,.05],
      {bones:'boat',sides:6,per:3,wide:1.7,up:[sin(a),-cos(a),0],color:(t,_,x,y,z)=>paint(paint(0x3a2820,0x86694a,grain(x*5,y*5,z*1.2)),bog,smooth(grain(x*2,y*2,z*2),.55,.75)),rough:.2,grit:4})
  }
  for(const z of [-16.5,-17.6,-18.6]) s.tube([[-.7,1.12,z],[0,1.1,z],[.7,1.12,z]],.075,{bones:'boat',sides:6,color:0x6d5440})
  s.tube([[0,.8,-18.9],[.05,2.2,-19.1],[.05,2.95,-18.6],[.05,2.9,-18]],[.07,.06,.05,.03],{bones:'boat',sides:6,per:4,color:0x3a2a22})
  const lantern=(at:Point,k:number,bone:string)=>{
    const [x,y,z]=at
    s.ball([x,y,z],[.24*k,.33*k,.24*k],{bones:bone,color:0xeafff2,glow:2.2,detail:8,form:(_,h)=>1+.06*sin(h*22)})
    for(const h of [-1,1]) s.ball([x,y+h*.33*k,z],[.17*k,.06*k,.17*k],{bones:bone,color:0x2a1a16,detail:6})
    s.tube([[x,y-.36*k,z],[x,y-.62*k,z],[x,y-.95*k,z]],[.03*k,.07*k,.02*k],{bones:bone,sides:5,color:red,flutter:t=>t*.05})
  }
  lantern([.05,2.45,-18],1,'boat')

  // Kopf: schmaler Drachenschädel, Elfenbeinmaske mit Goldrand und Tusche
  const skull=(t:number,a:number,x:number,y:number,z:number)=>{
    const mask=smooth(z,.15,.75)*smooth(y,-.12,.04),line=abs(abs(x)-(.13+.09*sin(z*2.1)))
    const lack=paint(paint(night,jade,grain(x*3,y*3,z*2)*.8),0x9fe0b0,smooth(sin(z*16+(Math.floor(a*4)%2)*PI),.5,1)*.25)
    const face=paint(paint(0xfffbea,0xd9dcc0,grain(x*3,y*3,z*3)*.7),0x174a42,.85*(1-smooth(line,.025,.05))*smooth(z,.5,.9))
    return paint(lack,paint(face,red,.85*smooth(z,2.55,2.95)*smooth(y,.02,.1)*(1-smooth(abs(x),.1,.2))),mask)
  }
  s.tube([[0,0,-.9],[0,.14,-.1],[0,.3,.7],[0,.22,1.4],[0,.06,2.1],[0,.02,2.75],[0,-.04,3.12]],[.68,.78,.76,.56,.4,.36,.2],{bones:'b0',sides:30,per:9,color:skull,rough:.03,grit:3,
    form:(t,a)=>1-.24*smooth(cos(a),-.35,-.75)*smooth(t,.25,.4)-.1*max(0,cos(a*2))*sin(t*PI)+.09*max(0,cos(a*4+PI))*smooth(t,.3,.55),wide:1.08})
  s.tube([[0,-.28,.3],[0,-.36,1],[0,-.33,1.8],[0,-.3,2.5],[0,-.24,2.85]],[.5,.44,.33,.26,.12],{bones:'jaw',sides:20,per:7,wide:1.12,rough:.04,grit:3,
    color:(t,a,x,y,z)=>y>-.24?0x5c2030:paint(paint(jade,night,.4),ivory,smooth(z,.8,1.7)),form:(t,a)=>1-.5*smooth(cos(a),.2,.8)})
  s.tube([[0,-.24,.8],[0,-.16,1.6],[0,-.12,2.3],[.05,-.04,2.7]],[.2,.18,.12,.02],{bones:'jaw',sides:8,per:4,color:0xc4566a,wide:1.4})
  for(let i=0;i<11;i++) for(const q of [-1,1]) {
    const u=i/10,z=mix(1.05,3,u),w=mix(.47,.2,u**1.4),l=(i%4===2?.42:.2)*(i===9?1.7:1)
    s.shard([q*w,-.02,z],[q*(w+.03),-.08-l,z+.05],.05,{bones:'b0',color:t=>paint(0xd8c68c,0xfffbe8,t),sides:5})
    if(i<9) s.shard([q*(w-.07),-.2,z-.12],[q*(w-.03),-.04+(i%3===1?.24:.06),z-.1],.045,{bones:'jaw',color:t=>paint(0xd8c68c,0xfffbe8,t),sides:5})
  }
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    // Auge: Mandel in Lack, glimmende Iris, Schlitz
    s.ball([q*.58,.5,1.18],[.13,.2,.36],{bones:'b0',color:0x07100f,detail:9,turn:[.18,q*.34,0]})
    s.ball([q*.65,.51,1.24],[.09,.14,.25],{bones:'b0',color:0xe8ff7a,glow:2.7,detail:9,turn:[.18,q*.34,0]})
    s.ball([q*.73,.51,1.27],[.03,.13,.035],{bones:'b0',color:0x050807,detail:6,turn:[.18,q*.34,0]})
    s.tube([[q*.2,.5,2.05],[q*.5,.72,1.62],[q*.74,.88,1.1],[q*.98,1.08,.45],[q*1.45,1.42,-.4]],[.05,.12,.13,.1,.01],{bones:'b0',sides:8,per:5,color:t=>paint(gold,0xffe7a0,t),rough:.08})
    s.tube([[q*.36,.24,2],[q*.68,.22,1.35],[q*.86,.1,.7],[q*1.08,.12,-.05],[q*1.5,.3,-.7]],[.05,.12,.17,.13,.01],{bones:'b0',sides:8,per:4,color:(t,a,x,y,z)=>paint(ivory,jade,smooth(t,.2,.8)),rough:.1})
    s.ball([q*.17,.26,2.84],[.13,.12,.2],{bones:'b0',color:0xf0e4c0,detail:7});s.ball([q*.2,.27,2.98],[.065,.05,.09],{bones:'b0',color:0x120a0a,detail:6})
    // Geweih aus Mooreiche mit bemoosten Enden
    const own='b0',wood=(t:number,a:number,x:number,y:number,z:number)=>paint(paint(0x4a3a2c,0xcdb88a,smooth(t,.1,.95)),bog,smooth(grain(x*3,y*3,z*3),.62,.8)*(1-t))
    const horn=(p:Point[],w:number)=>s.tube(p,p.map((_,i)=>max(.012,w*(1-i/(p.length-1))**.7)),{bones:own,sides:9,per:6,color:wood,rough:.2,grit:3,form:t=>1+.07*sin(t*50)})
    horn([[q*.42,.8,.25],[q*.78,1.5,-.35],[q*1.25,2.15,-1.35],[q*1.3,2.75,-2.6],[q*1.75,3.45,-3.5]],.24)
    horn([[q*.8,1.5,-.4],[q*1.35,1.95,-.1],[q*1.85,2.7,-.2]],.13)
    horn([[q*1.2,2.1,-1.3],[q*1.85,2.45,-1.45],[q*2.35,3.15,-1.95]],.13)
    horn([[q*1.28,2.55,-2.2],[q*.95,3.2,-2.35],[q*.95,3.85,-2.9]],.1)
    for(let i=0;i<9;i++) {const u=rng(),x=q*mix(.85,1.3,u),y=mix(1.6,2.6,u),z=mix(-.5,-2.3,u);s.blade([x,y,z],[x+q*(rng()-.3)*.2,y-.6-rng()*.7,z-.1],.12,{bones:own,color:t=>paint(bog,0xb9cc78,t),flutter:t=>t*t*.16,face:[0,0,1],rows:4})}
    // Kiemenfächer: aufgestellt wirkt der Kopf doppelt so groß
    for(let i=0;i<9;i++) {
      const u=i/8,a=mix(-.85,1.35,u),l=mix(1.5,2.5,sin(u*PI)),from:Point=[q*.52,.08+u*.42,-.25-.1*sin(u*PI)],tip:Point=[q*(.52+cos(a)*l*.82),.1+sin(a)*l,-.75-l*.42]
      s.blade(from,tip,.72,{bones:`hood${k}`,color:(t,c)=>paint(paint(0x12433c,0x3fae8a,t*1.3),lotus,smooth(t,.5,1)*.95),glow:t=>.1+t*t*.35,face:[0,.1,1],bend:.1,rows:7,point:.62,flutter:t=>.012+t*t*.05})
      s.tube([from,[mix(from[0],tip[0],.5),mix(from[1],tip[1],.5),mix(from[2],tip[2],.5)+.12],[tip[0]*1.05,tip[1]*1.05,tip[2]*1.02]],[.06,.045,.01],{bones:`hood${k}`,sides:6,per:5,color:t=>paint(gold,0xfff0c0,t)})
    }
    // Barteln
    s.tube([[q*.24,-.02,2.8],[q*.85,.02,3],[q*1.5,-.45,2.7],[q*2.1,-1.05,2.35],[q*2.5,-1.2,1.9],[q*2.95,-1,1.3],[q*3.3,-1.3,.6]],[.09,.08,.065,.055,.045,.03,.008],
      {bones:[`beard${k}`,`curl${k}`,`wisp${k}`],sides:7,per:6,color:t=>paint(0xf0e4c0,0x6fd0a8,t),glow:t=>smooth(t,.6,1)*.8})
    for(let i=0;i<9;i++) s.blade([q*(.1+i*.045),-.5,2.35-i*.24],[q*(.16+i*.08),-1.35-rng()*.6-i*.05,2-i*.3],.16,{bones:'jaw',color:t=>paint(0x3a5a26,0xd2dc8a,t),flutter:t=>t*t*.2,face:[0,0,1]})
    // Mähne aus Wasserkraut
    for(let i=0;i<38;i++) {
      const u=rng(),z=mix(-.2,-7,u),r=girth(-z),a=q*(.15+rng()*1.15),l=1+rng()*1.5,x=sin(a)*r,y=cos(a)*r
      s.blade([x*.95,y*.95,z],[x*1.35,y*1.1+.35-l*.25,z-l*1.15],.24+rng()*.14,{bones:spine,color:t=>paint(paint(0x17382a,0x3f7a3c,rng()*.7),0xcfe08a,t*t*.9),flutter:t=>t*t*.24,face:[sin(a),cos(a),0],rows:5,bend:.2})
    }
    // Brustflossen wie zerrissene Ärmel
    for(let i=0;i<7;i++) {const u=i/6,l=2.6-u*.9;s.blade([q*.92,-.25,-6-u*.7],[q*(1+l*.9),-.9-u*.7,-6.7-u*1.8],.7,{bones:`fin${k}`,color:t=>paint(0x174a42,lotus,smooth(t,.35,1)),glow:t=>t*t*.25,face:[0,1,.2],bend:.16,rows:6,point:.6,flutter:t=>.02+t*t*.12})}
  }
  // Angel und Irrlicht: eine Tempellaterne, die niemand mehr abholt
  s.tube([[0,.75,.7],[0,1.45,.85],[0,2.15,1.35],[0,2.62,2.1],[0,2.65,2.9],[0,2.5,3.6],[0,2.72,3.95]],[.15,.1,.08,.065,.05,.04,.02],{bones:['stalk','arch','hook'],sides:8,per:6,color:t=>paint(night,gold,t),rough:.1})
  s.ball([0,1.95,3.95],[.34,.42,.34],{bones:'lamp',color:0xe8fff4,glow:3.2,detail:12,form:(x,y,z)=>1+.05*cos(Math.atan2(z,x)*8)})
  for(let i=0;i<8;i++) {const a=i*tau/8;s.tube([[sin(a)*.12,2.42,3.95+cos(a)*.12],[sin(a)*.39,2.1,3.95+cos(a)*.39],[sin(a)*.37,1.75,3.95+cos(a)*.37],[sin(a)*.12,1.5,3.95+cos(a)*.12]],.022,{bones:'lamp',sides:5,per:4,color:gold})}
  for(let i=0;i<6;i++) {const a=i*tau/6;s.blade([0,2.62,3.95],[sin(a)*.62,2.36,3.95+cos(a)*.62],.62,{bones:'lamp',color:t=>paint(0x24160f,gold,smooth(t,.7,1)),bend:-.12,rows:4,point:.8})}
  s.ball([0,1.48,3.95],[.16,.07,.16],{bones:'lamp',color:gold,detail:6})
  for(let i=0;i<3;i++) s.blade([(i-1)*.07,1.45,3.95],[(i-1)*.14,.65-(i%2)*.25,3.95],.09,{bones:'lamp',color:t=>paint(red,0xffc0a0,t),flutter:t=>t*t*.12,face:[0,0,1]})
  // Splitter in der Kehle, von Goldadern gehalten; sitzt vorn, wenn er sich aufrichtet
  s.ball([0,-.8,-5],[.44,.16,.6],{bones:spine,color:0x0f2b28,detail:9})
  s.shard([0,-.92,-4.3],[0,-.98,-5.8],.3,{bones:spine,color:0xbfffe6,glow:2.8,sides:6,waist:.45})
  for(let i=0;i<8;i++) {const a=i*tau/8+.2;s.tube([[sin(a)*.2,-.98,-5+cos(a)*.34],[sin(a)*.42,-.93,-5+cos(a)*.6],[sin(a+.3)*.66,-.72,-5+cos(a+.3)*.98]],[.05,.045,.008],{bones:spine,sides:5,per:3,color:0xffd88a,glow:.5})}
  // Schwanz: breiter Fächer wie ein Lotosblatt
  for(let i=0;i<9;i++) {
    const u=(i-4)/4,l=2.9-abs(u)*.9
    s.blade([0,0,2.4-count-abs(u)*.2],[0,u*l*.72,1.8-count-l*(1-abs(u)*.35)],.72,{bones:[b(count-3),b(count-2),b(count-1)],color:t=>paint(paint(0x12433c,0x3fae8a,t*1.3),lotus,smooth(t,.45,1)),glow:t=>t*t*.4,face:[1,0,0],bend:.05,rows:6,point:.62,flutter:t=>t*t*.06})
  }
  return s.rig(parent,skin({scale:.34,stretch:[1.2,1.2,.7],relief:.3,contrast:.75,rim:0xa8ffd8,rimPower:2.9,gloss:.4,shine:52}))
}

type Reins='sink'|'h'|'fwd'|'side'|'pitch'|'turn'|'roll'|'jaw'|'hood'|'hump'|'gaze'|'lure'|'tremble'|'tail'|'slam'|'whip'|'boat'
const still:Record<Reins,number>={sink:0,h:7.7,fwd:2.4,side:0,pitch:.05,turn:0,roll:0,jaw:0,hood:.25,hump:1,gaze:1,lure:1,tremble:0,tail:0,slam:-.2,whip:0,boat:1}
const hidden:Partial<Record<Reins,number>>={sink:1,hump:0,h:2.5,fwd:1.5}

/** Leib aus Kettenwirbeln. Stehend hebt sich der Hals aus dem Moor; schwimmend folgt alles genau der Bahn des Kopfs. */
export function mizuchiBody(parent:T.Object3D,origin:{x:number,y:number,z:number},splash:(x:number,z:number,power:number)=>void) {
  const rig=mizuchiModel(parent),{root}=rig,pose=rein(still)
  root.position.set(origin.x,origin.y,origin.z)
  const list=()=>Array.from({length:count},()=>new T.Vector3())
  const at=list(),trail=list(),old=list(),crest=list(),chart=Array.from({length:420},()=>new T.Vector3()),far=new Float32Array(420)
  const curve=Array.from({length:33},()=>new T.Vector3()),head=new T.Vector3(),look=new T.Vector3(),c1=new T.Vector3(),c2=new T.Vector3(),c3=new T.Vector3()
  const v=new T.Vector3(),u=new T.Vector3(),side=new T.Vector3(),basis=new T.Matrix4(),turnTo=new T.Euler(0,0,0,'YXZ'),facing=new T.Quaternion(),q=new T.Quaternion()
  const spine=Array.from({length:count},(_,i)=>rig.get(`b${i}`)),below=new Array<boolean>(count).fill(true)
  /** Wo der Hals aus dem Boden kommt; Schwanzwurzel und Blickpunkt. Alles relativ zur Arenamitte. */
  const base=new T.Vector3(),stem=new T.Vector3(),goal=new T.Vector3(0,1,15)
  const holes=Array.from({length:10},()=>({x:0,z:0,r:0,on:false}))
  let neck=12,yaw=0,breath=0,melt=1,meltTime=1,swim=false,reach=0,samples=0,lag=0,lean=0,before=0,open=0
  function remember(seconds:number) {for(let i=0;i<count;i++) old[i].copy(at[i]);melt=0;meltTime=seconds}
  function lay() {for(let i=0;i<count;i++) trail[i].set(base.x-sin(yaw)*i*.8,0,base.z-cos(yaw)*i*.8)}
  function along(s:number,out:T.Vector3) {
    if(s<=0) return out.copy(chart[0]).setY(chart[0].y+s)
    if(s>=far[samples-1]) return out.copy(chart[samples-1]).setY(chart[samples-1].y-(s-far[samples-1]))
    let a=0,b=samples-1
    while(b-a>1) {const m=(a+b)>>1;if(far[m]>s) b=m;else a=m}
    return out.lerpVectors(chart[a],chart[b],(s-far[a])/max(.001,far[b]-far[a]))
  }
  function stand(dt:number,p:typeof still) {
    const fs=sin(yaw),fc=cos(yaw),down=p.sink*13
    head.set(base.x+fs*p.fwd+fc*p.side,p.h-down+.12*sin(breath*1.3),base.z+fc*p.fwd-fs*p.side)
    const want=turn(yaw,Math.atan2(goal.x-head.x,goal.z-head.z)),flat=hypot(goal.x-head.x,goal.z-head.z)
    const tilt=Math.atan2(head.y-1.4,max(3,flat-2))
    turnTo.set(p.pitch+p.gaze*clamp(tilt*.75,-.4,.85)+.03*sin(breath*1.3+.6),yaw+p.turn+p.gaze*clamp(want,-.9,.9)*.8,p.roll+.04*sin(breath*.7)+.05*p.tremble*sin(breath*43))
    facing.setFromEuler(turnTo)
    look.set(0,0,1).applyQuaternion(facing)
    const d=hypot(head.x-base.x,head.z-base.z)
    c1.copy(head).addScaledVector(look,-2.4-d*.16)
    c1.y+=.5
    c2.set(base.x-fs*(1.7-d*.06)-fc*p.side*.2,max(1.5,min(5,p.h*.62+d*.1))-down,base.z-fc*(1.7-d*.06)+fs*p.side*.2)
    c3.set(base.x,-2.3-down,base.z)
    for(let i=0;i<=32;i++) {
      const t=i/32,a=1-t
      curve[i].set(0,0,0).addScaledVector(head,a*a*a).addScaledVector(c1,3*a*a*t).addScaledVector(c2,3*a*t*t).addScaledVector(c3,t*t*t)
    }
    let k=0,done=0,i=0,length=0
    for(;i<count;i++) {
      while(k<32 && done+curve[k].distanceTo(curve[k+1])<i) {done+=curve[k].distanceTo(curve[k+1]);k++}
      if(k>=32) break
      at[i].lerpVectors(curve[k],curve[k+1],(i-done)/max(.001,curve[k].distanceTo(curve[k+1])))
      // Leben im Hals: eine Welle läuft vom Boden zum Kopf.
      const w=smooth(i,0,4)*smooth(at[i].y+down,-1,2.5)*(.34+.5*p.tremble)
      const g=sin(i*.62+breath*1.5)*w+lag*sin(min(1,i/8)*PI)*-1.6
      at[i].x+=fc*g;at[i].z-=fs*g
    }
    neck=length=i
    // Der Rest taucht in Bögen hinter ihm auf und ab und zieht nach wie eine Kette.
    let ground=0
    const f=1-exp(-dt*1.7)
    for(let j=length;j<count;j++) {
      const wave=(g:number)=>{const e=smooth(g,.4,3.4);return -2.3+(6*p.hump)*e*sin(clamp((g-.4)/7-breath*.012,0,99)*PI)**2}
      const slope=(wave(ground+.3)-wave(ground))/.3,step=1/Math.sqrt(1+slope*slope),prev=j===length?base:trail[j-1],here=trail[j]
      v.copy(here).sub(prev).setY(0)
      if(j===length) u.set(-fs*.45+fc*.9,0,-fc*.45-fs*.9)
      else {
        const older=j===length+1?base:trail[j-2]
        u.copy(prev).sub(older).setY(0).applyAxisAngle(side.set(0,1,0),.115*step+.05*sin(breath*.6+j*.5))
      }
      if(v.lengthSq()<1e-4) v.copy(u)
      v.normalize().lerp(u.normalize(),j===length?1:f)
      if(v.lengthSq()<1e-4) v.copy(u)
      here.copy(prev).addScaledVector(v.normalize(),step).setY(0)
      const r=hypot(here.x,here.z)
      if(r>23) {here.x*=23/r;here.z*=23/r}
      ground+=step
      at[j].copy(here).setY(wave(ground)-down*.5)
    }
    for(let j=0;j<length;j++) trail[j].copy(at[j]).setY(0)
    if(p.tail>.001) {
      // Der Schwanz schlägt an ganz anderer Stelle aus dem Boden.
      const rise=mix(-13.5,-.7,p.tail),ds=sin(p.whip),dc=cos(p.whip)
      at[tailFrom].set(stem.x,rise,stem.z)
      let angle=0
      for(let j=tailFrom+1;j<count;j++) {
        const n=(j-tailFrom)/12,hit=min(1,.35+n*2.2)*PI*.5
        angle=p.slam>=0?mix(-.25*n,hit,p.slam):mix(-.25*n,-1.9*n,-p.slam)
        angle+=.16*sin(breath*5-n*5)*(1-clamp(p.slam,0,1))
        at[j].copy(at[j-1])
        at[j].x+=sin(angle)*ds;at[j].z+=sin(angle)*dc;at[j].y+=cos(angle)
        if(p.slam>.5) at[j].y=max(at[j].y,rise+.7+.45)
      }
    }
  }
  function frame() {
    for(let i=0;i<count;i++) {
      const a=at[max(0,i-1)],b=at[min(count-1,i+1)]
      v.copy(a).sub(b)
      if(v.lengthSq()<1e-5) v.set(0,0,1)
      v.normalize()
      if(!i) {
        if(!swim) {v.lerp(look,smooth(melt,.3,1)).normalize();u.set(0,1,0).applyQuaternion(facing)}
        else {u.copy(crest[0]);u.y+=.12}
      } else {
        u.copy(crest[i-1])
        // Waagerechte Stücke drehen den Rücken nach oben, senkrechte behalten ihre Drehung.
        u.y+=(swim || i>=neck?2.6:.4)*(1-abs(v.y))
      }
      u.addScaledVector(v,-u.dot(v))
      if(u.lengthSq()<1e-5) u.set(-v.z,0,v.x).addScaledVector(v,.01)
      u.normalize()
      crest[i].copy(u)
      side.crossVectors(u,v)
      spine[i].position.copy(at[i])
      spine[i].quaternion.setFromRotationMatrix(basis.makeBasis(side,u,v))
    }
  }
  return {rig,root,pose,at,base,stem,goal,holes,spine,
    get yaw(){return yaw},set yaw(v:number){yaw=v},get swim(){return swim},get length(){return far[samples-1]??0},get reach(){return reach},
    lay,remember,
    /** Bahn des Kopfs: `way` füllt Punkte für u 0..1. */
    route(n:number,way:(u:number,out:T.Vector3)=>void) {
      samples=min(chart.length,n)
      for(let i=0;i<samples;i++) {way(i/(samples-1),chart[i]);far[i]=i?far[i-1]+chart[i].distanceTo(chart[i-1]):0}
      reach=0;swim=true
    },
    glide(d:number) {reach+=d},
    /** Wieder als Hals an dieser Stelle, zunächst unter dem Boden. */
    plant(x:number,z:number,sunk=true) {
      swim=false
      base.set(x,0,z)
      if(sunk) {pose.set(hidden);melt=1} else remember(.5)
      lay()
    },
    /** Weglänge, bei der die Bahn dem Punkt am nächsten kommt; erst ab `from` suchen. */
    when(i:number) {return far[min(samples-1,i)]},
    update(dt:number) {
      breath+=dt
      pose.update(dt)
      const p=pose.v
      const speed=dt>0?turn(before,yaw)/dt:0
      before=yaw
      lean=mix(lean,clamp(speed*.5+p.side*.04,-.6,.6),1-exp(-dt*4))
      lag=lean
      rig.reset()
      spine[0].scale.setScalar(1.22)
      if(swim) for(let i=0;i<count;i++) along(reach-i,at[i])
      else stand(dt,p)
      if(melt<1) {
        melt=min(1,melt+dt/meltTime)
        for(let i=0;i<count;i++) at[i].lerpVectors(old[i],at[i],ease.soft(melt))
      }
      frame()
      const jaw=swim?.5+.2*sin(breath*9):p.jaw,hood=swim?-.2:p.hood
      open=mix(open,hood,1-exp(-dt*10))
      rig.get('jaw').rotation.x=.03+jaw*.62+.012*sin(breath*1.3)
      rig.get('stalk').rotation.set(-.1*sin(breath*1.1)-lean*.1-.3*jaw,0,-lean*.5+.06*sin(breath*.9))
      rig.get('arch').rotation.set(.09*sin(breath*1.1-.7),0,-lean*.4)
      rig.get('hook').rotation.set(.1*sin(breath*1.1-1.3),0,0)
      const lamp=rig.get('lamp')
      // Die Laterne hängt immer nach unten.
      lamp.updateWorldMatrix(true,false)
      lamp.parent!.getWorldQuaternion(q)
      lamp.quaternion.copy(q.invert()).slerp(facing.identity(),swim?.7:.25)
      lamp.rotateX(.18*sin(breath*1.9)).rotateZ(.16*sin(breath*1.4)-lean)
      lamp.scale.setScalar(p.lure)
      for(const s of [-1,1]) {
        const k=s<0?'L':'R'
        rig.get(`hood${k}`).rotation.set(0,s*(.95-open*1.15+.05*sin(breath*1.3+.4)),s*(-.12+.22*open+.03*sin(breath*2.1)))
        rig.get(`beard${k}`).rotation.set(.12*sin(breath*1.2+s),s*.1*sin(breath*.8)-lean*.6,s*(.12*sin(breath*1.5)-jaw*.2))
        rig.get(`curl${k}`).rotation.set(.2*sin(breath*1.2+s-.8),-lean*.8,s*.18*sin(breath*1.5-.8))
        rig.get(`wisp${k}`).rotation.set(.3*sin(breath*1.2+s-1.6),-lean,s*.25*sin(breath*1.5-1.6))
        rig.get(`fin${k}`).rotation.set(.1*sin(breath*1.7),0,s*(.1+.25*sin(breath*1.7-.5)+.4*open))
      }
      const boat=rig.get('boat')
      boat.scale.setScalar(max(.001,p.boat))
      boat.rotation.z=.05*sin(breath*1.2)
      // Wo der Leib den Boden durchstößt, wirft er Schlamm auf.
      let n=0
      for(let i=0;i<count;i++) {
        const under=at[i].y<0
        if(under!==below[i]) {
          below[i]=under
          if(melt>=1 && (i<2 || i%4===0)) splash(origin.x+at[i].x,origin.z+at[i].z,i<2?1:girth(i)*.45)
        }
        if(i && under!==at[i-1].y<0 && n<holes.length) {
          const a=at[i-1],b=at[i],t=clamp(a.y/(a.y-b.y||1),0,1),h=holes[n++]
          h.x=mix(a.x,b.x,t);h.z=mix(a.z,b.z,t);h.r=girth(i-1+t);h.on=true
        }
      }
      while(n<holes.length) holes[n++].on=false
      rig.hide.flash.value=max(0,rig.hide.flash.value-dt*5)
    }}
}

const lines={
  wake:'Leise. Unter dir schlafen achthundert.',
  storm:'Der Wind hat sie ertränkt. Und du bringst ihn zurück.',
  names:'Jeder Name brennt noch! Jeder einzelne!',
  free:'Dann dürfen die Lichter jetzt ausgehen.',
  keep:'Eins lassen wir an. Für den Heimweg.'
}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  function splash(x:number,z:number,p:number) {
    sparks.burst('dust',x,arena.y+.2,z,Math.round(3+7*p),{color:0x34483a,blend:0x7d9a78,radius:1.2*p+.3,rim:true,speed:2.6*p+.6,up:3.4*p,size:1.9*p+.5,life:1,gravity:3})
    sparks.burst('leaf',x,arena.y+.4,z,Math.round(2+6*p),{color:0x28452c,blend:0x93b060,speed:3*p+1,up:6*p+1,size:.36,life:1.2,gravity:9})
    if(p>.8) {sparks.ring(x,z,6,0x9fd8c0,1.4);stage.shake=max(stage.shake,.25)}
  }
  const body=mizuchiBody(c.scene,arena,splash),{rig,pose,base,at,goal}=body,hide=rig.hide
  // Hände der Ertrunkenen, ein Vorrat für alles, was aus dem Moor greift
  const hands=spikes(c.scene,s=>{
    s.tube([[0,-.25,0],[.03,.25,.02],[0,.62,0]],[.13,.085,.1],{bones:'x',sides:8,per:4,color:(t,a,x,y,z)=>paint(0x22382e,0x8fb59a,t*.8+grain(x*9,y*9,z*9)*.3),rough:.25,grit:7})
    s.ball([0,.68,0],[.13,.13,.07],{bones:'x',color:0x86ab92,rough:.15,grit:6,detail:6})
    for(let i=0;i<5;i++) {
      const a=(i-2)*.32+(i===0?-.35:0),l=i===0?.2:.32-abs(i-2.4)*.04
      s.tube([[sin(a)*.1,.72+(i?.02:-.06),0],[sin(a)*(.1+l*.55),.76+cos(a)*l*.55,.05],[sin(a)*(.1+l*.8),.74+cos(a)*l*.95,.15],[sin(a)*(.1+l*.8),.7+cos(a)*l,.24]],[.036,.032,.026,.008],{bones:'x',sides:6,per:3,color:t=>paint(0x7ba38a,0xd9ffe6,t),glow:t=>smooth(t,.6,1)*1.3})
    }
    for(let i=0;i<4;i++) {const a=i*1.7;s.blade([sin(a)*.1,.4,cos(a)*.1],[sin(a)*.24,-.05,cos(a)*.24],.09,{bones:'x',color:0x6f8f3e,flutter:.02})}
  },arena.y,64,hide)
  // Schlammkragen an jeder Durchstoßstelle
  const mud=new Sculpt(),rng=random(5)
  for(let i=0;i<13;i++) {
    const a=i*tau/13,r=1.18+rng()*.18
    mud.ball([sin(a)*r,.02,cos(a)*r],[.36+rng()*.16,.22+rng()*.17,.34+rng()*.14],{bones:'x',color:(t,_,x,y,z)=>paint(paint(0x1b241d,0x4c4a34,grain(x*4,y*4,z*4)),0x5f7f36,smooth(y,.12,.34)*.7),rough:.35,grit:2.6,detail:6})
    if(i%2) for(let j=0;j<3;j++) {const l=.5+rng()*.7;mud.blade([sin(a)*r*1.1,.1,cos(a)*r*1.1],[sin(a)*(r+.35)+rng()*.3-.15,l,cos(a)*(r+.35)+rng()*.3-.15],.08,{bones:'x',color:t=>paint(bog,0xb9cc78,t),flutter:t=>t*.06,rows:3})}
  }
  const collars=new T.InstancedMesh(mud.geometry(),hide.material,body.holes.length)
  collars.instanceMatrix.setUsage(T.DynamicDrawUsage)
  collars.frustumCulled=false
  collars.receiveShadow=true
  c.scene.add(collars)
  const knot=new T.Object3D()

  const spot=new T.Vector3(arena.x,arena.y,arena.z),focus={x:arena.x,y:arena.y,z:arena.z},v=new T.Vector3(),w=new T.Vector3(),from=new T.Vector3()
  const camera=film(focus)
  let stuck=0,ghost=0,talk=0,cue=0,scene:Cut[]=[],bow=0
  const shade=new T.Color(1,1,1),moods=[new T.Color(1,1,1),new T.Color(.62,.95,1.25),new T.Color(1.5,.62,1.35)]
  const once=(n:number,t:number,when:number,f:()=>void)=>{if(cue===n && t>=when) {cue++;f()}}

  const px=()=>player.x-arena.x,pz=()=>player.z-arena.z
  const aim=()=>Math.atan2(px()-base.x,pz()-base.z)
  const range=()=>hypot(px()-base.x,pz()-base.z)
  function hold(p:T.Vector3,r:number) {const d=hypot(p.x,p.z);if(d>r) {p.x*=r/d;p.z*=r/d}return p}
  function face(goalYaw:number,rate:number,dt:number) {const d=turn(body.yaw,goalYaw);body.yaw+=clamp(d,-rate*dt,rate*dt);return abs(d)}
  function collar() {
    body.holes.forEach((k,i)=>{
      knot.position.set(arena.x+k.x,arena.y-.04,arena.z+k.z)
      knot.rotation.y=k.x*.7+i
      knot.scale.setScalar(k.on?max(.25,k.r):.0001)
      knot.updateMatrix()
      collars.setMatrixAt(i,knot.matrix)
    })
    collars.instanceMatrix.needsUpdate=true
  }
  /** Wo Nami zuschlagen kann: am Hals, am liegenden Kopf oder am nächsten Bogen. */
  function strikeable(dt:number) {
    v.copy(base)
    if(body.swim) {
      let best=1e9
      for(let i=0;i<count;i++) {
        if(at[i].y<-1.3 || at[i].y>2.6) continue
        const d=hypot(at[i].x-px(),at[i].z-pz())
        if(d<best) {best=d;v.copy(at[i])}
      }
      if(best>1e8) v.set(spot.x-arena.x,0,spot.z-arena.z)
    } else if(at[0].y<2.9 && pose.v.sink<.2) v.copy(at[0])
    const k=1-exp(-dt*14)
    spot.x=mix(spot.x,arena.x+v.x,k);spot.z=mix(spot.z,arena.z+v.z,k);spot.y=arena.y
  }
  /** Szenen blicken zur Arenamitte, damit keine Kamera in den Aufbauten steht. */
  const inward=()=>hypot(base.x,base.z)>5?Math.atan2(-base.x,-base.z):body.yaw
  function settle(dt:number) {
    goal.set(px(),1.2,pz())
    body.update(dt)
    hands.update(dt)
    collar()
    strikeable(dt)
  }
  function season(dt:number) {
    shade.lerp(moods[view.phase-1],1-exp(-dt*1.6))
    hide.season.value.copy(shade)
  }
  function blink(power=1) {
    rig.at('lamp',from,0,-.35,0)
    sparks.burst('glow',from.x,from.y,from.z,3,{color:0xeafff2,blend:wisp,speed:.3,size:4.2*power,life:.24,shine:2.4})
    sparks.ring(from.x,from.z,3*power,wisp,2.6,from.y)
    pose.set({lure:1.9})
    pose.to({lure:.55},.16,ease.out)
  }
  function roar(power=1) {
    rig.at('b0',from,0,0,2)
    sparks.ring(from.x,from.z,14*power,wisp,2.6)
    sparks.ring(arena.x+base.x,arena.z+base.z,19*power,0x9fd8c0,2.2)
    sparks.burst('dust',from.x,from.y,from.z,Math.round(18*power),{color:0x7da08c,blend:0xc8f0d8,speed:7,size:3,life:1.3,gravity:0})
    sparks.burst('leaf',arena.x+base.x,arena.y+3,arena.z+base.z,Math.round(30*power),{color:0x6f8f3e,blend:lotus,speed:9,up:4,size:.45,life:2.2,gravity:3})
    stage.shake=max(stage.shake,.5*power)
  }
  function grasp(x:number,z:number,r:number,n:number,size=2) {
    for(let i=0;i<n;i++) {const a=i*2.4,d=r*Math.sqrt((i+.5)/n);hands.rise(x+sin(a)*d,z+cos(a)*d,size*(.7+.5*Math.random()),{delay:d*.03,hold:.65,lean:(Math.random()-.5)*.5,yaw:a})}
    sparks.burst('dust',x,arena.y+.2,z,7,{color:0x34483a,blend:0x7d9a78,radius:r,speed:1.5,up:3,size:2,life:1,gravity:1})
    sparks.burst('glow',x,arena.y+1,z,2,{color:wisp,speed:.5,size:3,life:.4})
  }
  function* sinkAway(seconds=.5):Play {
    pose.to({...hidden,jaw:0,hood:-.1,pitch:.4},seconds,ease.in)
    yield* wait(seconds)
  }
  function* rise(x:number,z:number,seconds=.65):Play {
    v.set(x,0,z);hold(v,14)
    body.plant(v.x,v.z)
    body.yaw=aim()
    pose.to({sink:0,h:still.h,fwd:still.fwd,pitch:still.pitch,hood:.5,gaze:1},seconds,ease.back)
    pose.to({hump:1},1.1)
    splash(arena.x+v.x,arena.z+v.z,1.2)
    yield* wait(seconds)
  }

  // ---------------------------------------------------------------- Angriffe
  /** Das Irrlicht blinkt, dann ist der Kopf da. Wer erst beim Blinken weicht, lässt ihn im Schlamm stecken. */
  function* lunge():Play {
    const times=view.phase>2?2:1
    for(let i=0;i<times;i++) {
      const delay=i?.85:view.phase>1?1.05:1.25
      duelist.tell('Irrlichtstoß',delay)
      pose.to({h:6.2,fwd:-.8,hood:1,jaw:.15,pitch:-.1,lure:.55,hump:.75,side:0},delay*.45,ease.out)
      yield* wait(delay*.4,(u,dt)=>face(aim(),4.5,dt))
      if(view.phase>1 && !i) {blink(.5);yield* wait(.14)}
      const yaw=body.yaw=aim(),x=arena.x+base.x+sin(yaw)*2,z=arena.z+base.z+cos(yaw)*2,left=delay*.6-(view.phase>1 && !i?.14:0)
      let dodged=false
      h.line(x,z,yaw,14.5,3.6,{delay:left,hold:.2,damage:22,push:12,color:wisp,quiet:true,touched:r=>{
        if(r==='parry') duelist.shake(.28)
        if(r==='dodge') dodged=true
      }})
      yield* wait(left-.3)
      blink(1.25)
      pose.to({jaw:1,gaze:0,pitch:.1},.14)
      yield* wait(.17)
      pose.to({fwd:12.4,h:.85,pitch:.16,hood:.1},.15,ease.in)
      yield* wait(.15)
      pose.to({jaw:.1},.08)
      rig.at('b0',from,0,0,2.4)
      stage.shake=max(stage.shake,.5)
      splash(from.x,from.z,1.4)
      sparks.burst('shard',from.x,arena.y+.6,from.z,18,{color:wisp,speed:10,up:5,size:.45,life:.6})
      if(i<times-1) {
        yield* wait(.28)
        pose.to({fwd:1,h:6,jaw:0},.4,ease.soft)
        continue
      }
      // Verbissen im Schlamm: die große Lücke.
      stuck=dodged?2.6:1.9
      if(dodged && !talk) {talk=1;c.say('Beim Blinken. Nicht vorher.','Nami')}
      const all=stuck
      yield* wait(all,u=>{pose.v.roll=.22*sin(u*all*17)*(1-u);pose.v.pitch=.2+.06*sin(u*all*23)})
      stuck=0
      splash(from.x,from.z,.9)
    }
    pose.to({fwd:still.fwd,h:still.h,pitch:still.pitch,roll:0,jaw:0,hood:.25,gaze:1,lure:1,hump:1},.6,ease.back)
    yield* wait(.6)
  }
  /** Zwei schnelle Bisse quer; nah und gut zu parieren. */
  function* bite():Play {
    let q=Math.random()<.5?1:-1
    for(let i=0;i<view.phase;i++) {
      const delay=i?.62:.95
      duelist.tell('Kieferhieb',delay)
      pose.to({side:-q*4.6,h:4.4,fwd:1.6,roll:q*.5,turn:q*.6,jaw:.9,hood:.7},delay*.65,ease.out)
      yield* wait(delay*.5,(u,dt)=>face(aim(),3.4,dt))
      h.cone(arena.x+base.x,arena.z+base.z,body.yaw,10,1,{delay:delay*.5,hold:.15,damage:15,push:9,color:0xffd67a,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.24)}})
      yield* wait(delay*.5-.06)
      pose.to({side:q*5,fwd:5.4,h:1.7,roll:-q*.3,turn:-q*.5,gaze:.2},.22,ease.out)
      for(let k=0;k<4;k++) {
        yield* wait(.055)
        rig.at('b0',from,0,0,2.6)
        sparks.burst('leaf',from.x,from.y,from.z,4,{color:0x5f8f52,blend:0xcfe08a,speed:5,size:.4,life:1.1,gravity:4})
        sparks.burst('shard',from.x,from.y,from.z,3,{color:0xffe6a8,speed:5,size:.4,life:.4})
      }
      pose.to({jaw:.05},.08)
      q=-q
    }
    pose.to({side:0,h:still.h,fwd:still.fwd,roll:0,turn:0,gaze:1,jaw:0,hood:.25},.6)
    yield* wait(.85)
  }
  /** Der Schwanz kommt aus einer anderen Richtung. */
  function* whip():Play {
    pose.to({hump:0,h:7.4,fwd:.6,pitch:-.05},.35)
    yield* wait(.36,(u,dt)=>face(aim(),2,dt))
    const n=min(3,view.phase+1)
    let a=aim()+(Math.random()<.5?1:-1)*1.9
    for(let i=0;i<n;i++) {
      const delay=i?.8:1.1
      v.set(px()+sin(a)*8.5,0,pz()+cos(a)*8.5);hold(v,20)
      body.stem.copy(v)
      const yaw=Math.atan2(px()-v.x,pz()-v.z)
      pose.set({whip:yaw,slam:-.1,tail:0})
      splash(arena.x+v.x,arena.z+v.z,1.1)
      duelist.tell('Schwanzpeitsche',delay)
      pose.to({tail:1},delay*.42,ease.back)
      pose.to({slam:-.75},delay*.7,ease.soft)
      const x=arena.x+v.x,z=arena.z+v.z
      h.line(x,z,yaw,13,3.2,{delay,hold:.14,damage:17,push:8,color:wisp,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.18)},struck:()=>{
        stage.shake=max(stage.shake,.45)
        for(let k=1;k<7;k++) splash(x+sin(yaw)*k*1.9,z+cos(yaw)*k*1.9,.5)
      }})
      yield* wait(delay-.16)
      pose.to({slam:1},.16,ease.in)
      yield* wait(.42)
      if(view.phase>1 && i===n-1) {
        // Zum Schluss fegt er flach herum: springen.
        h.cone(x,z,yaw,12.5,1.5,{delay:.75,hold:.2,damage:14,push:9,color:0xffd67a,quiet:true,height:1.1})
        duelist.tell('Schwanzfeger',.75)
        pose.to({whip:yaw-1.35},.6,ease.soft)
        yield* wait(.68)
        pose.to({whip:yaw+1.5},.26,ease.out)
        for(let k=0;k<4;k++) {yield* wait(.07);splash(arena.x+at[count-3].x,arena.z+at[count-3].z,.45)}
        yield* wait(.25)
      }
      pose.to({tail:0},.26,ease.in)
      yield* wait(.28)
      a+=2.1
    }
    pose.set({slam:-.2})
    pose.to({hump:1,h:still.h,fwd:still.fwd,pitch:still.pitch},.9)
    yield* wait(.8)
  }
  /** Irrlichter lösen sich aus der Laterne. Pariert fliegen sie heim. */
  function* wisps():Play {
    duelist.tell('Irrlichter',1)
    pose.to({h:7.8,fwd:1.4,pitch:-.25,hood:.8},.6)
    pose.to({lure:1.7},.9)
    yield* wait(.75,(u,dt)=>face(aim(),2.4,dt))
    const n=[4,6,9][view.phase-1]
    for(let i=0;i<n;i++) {
      rig.at('lamp',from,0,-.35,0)
      const a=(i/n-.5)*3.4,x=from.x+cos(body.yaw)*sin(a)*3.4,z=from.z-sin(body.yaw)*sin(a)*3.4,y=from.y+cos(a)*1.6-.6
      const speed=12.5+view.phase
      v.set(x,y,z);w.set(player.x-x,player.y+1.1-y,player.z-z).setLength(speed)
      h.shot(v,w,.42,4,{delay:.55,damage:10,push:4,color:i%3===2?lotus:wisp},.55)
      sparks.burst('glow',x,y,z,2,{color:wisp,speed:.6,size:2,life:.4})
      pose.set({lure:1.35});pose.to({lure:1.7},.15)
      yield* wait(.24,(u,dt)=>face(aim(),1.6,dt))
    }
    pose.to({h:still.h,fwd:still.fwd,pitch:still.pitch,lure:1,hood:.25},.7)
    yield* wait(1.1)
  }
  /** Fauler Atem in drei Fächern hintereinander. */
  function* breathe():Play {
    const delay=1.15,q=Math.random()<.5?1:-1
    duelist.tell('Moorhauch',delay)
    pose.to({h:5.4,fwd:.4,jaw:.3,hood:1,pitch:-.3,turn:-q*.8,gaze:.35},.8,ease.out)
    yield* wait(.35,(u,dt)=>face(aim(),4,dt))
    const yaw=body.yaw
    for(let i=0;i<3;i++) h.cone(arena.x+base.x,arena.z+base.z,yaw+q*(i-1)*.74,17,.37,{delay:delay-.35+i*.42,hold:.5,every:.5,damage:13,push:5,unblockable:true,quiet:true})
    yield* wait(delay-.35)
    pose.to({jaw:1,pitch:.1,h:4,fwd:3},.15)
    pose.to({turn:q*.8},1.35,ease.line)
    yield* wait(1.4,()=>{
      rig.at('b0',from,0,-.1,2.8)
      v.set(sin(body.yaw+pose.v.turn),-.24,cos(body.yaw+pose.v.turn)).multiplyScalar(15)
      sparks.burst('dust',from.x,from.y,from.z,2,{color:0x6fae86,blend:0xc6f2a8,dir:v,speed:3,size:3.6,life:1,gravity:0,drag:.7})
      if(Math.random()<.4) sparks.burst('glow',from.x,from.y,from.z,1,{color:wisp,dir:v,speed:2,size:1.1,life:.8,drag:.6})
    })
    pose.to({jaw:0,turn:0,gaze:1,h:still.h,fwd:still.fwd,pitch:still.pitch,hood:.25},.7)
    yield* wait(1.2)
  }
  /** Drei Sprünge über den Platz; der ganze Leib folgt derselben Bahn. */
  function* leaps():Play {
    duelist.tell('Drei Bögen',1)
    yield* sinkAway(.5)
    const n=3,way:number[]=[],speed=27
    let x=base.x,z=base.z,a=aim()
    for(let i=0;i<n;i++) {
      const d=i?13:clamp(range()+1.5,8,16)
      v.set(x+sin(a)*d,0,z+cos(a)*d);hold(v,17)
      way.push(x,z,v.x,v.z)
      const ex=v.x,ez=v.z
      a=Math.atan2(-ex,-ez)+(i%2?-1:1)*(.55+Math.random()*.35)
      x=ex+sin(a)*3.4;z=ez+cos(a)*3.4
    }
    const per=66
    body.route(per*n,(u,out)=>{
      const s=min(n-.0001,u*n),i=Math.floor(s),f=min(1,(s-i)*1.12),o=i*4,g=max(0,(s-i)-1/1.12)/(1-1/1.12)
      out.set(mix(way[o],way[o+2],f),-3+10.4*sin(f*PI)**.85,mix(way[o+1],way[o+3],f))
      if(g>0 && i<n-1) {out.x=mix(way[o+2],way[o+4],g);out.z=mix(way[o+3],way[o+5],g);out.y=-3-1.4*sin(g*PI)}
    })
    for(let i=0;i<n;i++) {
      const lx=arena.x+way[i*4+2],lz=arena.z+way[i*4+3],when=body.when(Math.floor((i+.82)*per))/speed+.1
      h.circle(lx,lz,4.4,{delay:when,hold:.15,damage:20,push:10,unblockable:true,quiet:true,struck:()=>{
        splash(lx,lz,1.7)
        sparks.ring(lx,lz,9,wisp,2.6)
        stage.shake=max(stage.shake,.55)
        h.wave(lx,lz,4,13,1.3,{delay:.04,damage:9,color:wisp})
      }})
    }
    yield* wait(.1)
    const total=body.length+15
    while(body.reach<total) {const dt=yield;body.glide(speed*dt)}
    yield* rise(way[n*4-2]*.6,way[n*4-1]*.6)
    yield* wait(1.1)
  }
  /** Der Leib zieht einen Ring um Nami und schnürt ihn zu. Über den Rücken springen oder durch die Lücke. */
  function* coil():Play {
    duelist.tell('Würgeschlinge',1.9)
    yield* sinkAway(.45)
    v.set(px(),0,pz());hold(v,12)
    const cx=v.x,cz=v.z,r=8.2,start=Math.atan2(base.x-cx,base.z-cz),speed=33,q=Math.random()<.5?1:-1,turns=1.7
    body.route(400,(u,out)=>{
      const a=start+q*u*turns*tau,k=smooth(u,.62,.97),d=mix(r,2.4,k)
      out.set(cx+sin(a)*d,mix(-3,.05,smooth(u,0,.09))+(u>.09?.32*sin(u*60):0),cz+cos(a)*d)
    })
    const closing=body.when(Math.floor(400*.64))/speed,shut=(body.length-body.when(Math.floor(400*.64)))/speed
    h.wave(arena.x+cx,arena.z+cz,r,1.6,1.9,{delay:closing,hold:shut,damage:17,push:3,color:wisp,height:1.25})
    if(!ghost++) c.say('Er macht den Kreis zu. Drüber!','Nami')
    while(body.reach<body.length) {
      const dt=yield
      body.glide(speed*dt)
      if(Math.random()<dt*30) splash(arena.x+at[0].x,arena.z+at[0].z,.45)
    }
    // Und aus der Mitte kommt der Kopf.
    h.circle(arena.x+cx,arena.z+cz,4.6,{delay:.75,hold:.12,damage:19,push:11,unblockable:true,quiet:true,struck:()=>{splash(arena.x+cx,arena.z+cz,1.8);grasp(arena.x+cx,arena.z+cz,4,9)}})
    duelist.tell('Schlund der Mitte',.75)
    yield* wait(.72,(u,dt)=>body.glide(30*dt))
    yield* rise(cx,cz,.45)
    pose.set({jaw:1});pose.to({jaw:0},.8)
    yield* wait(1.5)
  }
  /** Die Ertrunkenen greifen nach oben. Zwischen den Kreisen bleibt immer ein Weg. */
  function* drowned():Play {
    duelist.tell('Hände der Tiefe',1.3)
    pose.to({h:3.4,fwd:3.6,pitch:.35,hood:1,gaze:.2,hump:.6},.8)
    pose.to({lure:2},1)
    yield* wait(.7,u=>{hide.heat.value=1.3+u*1.5})
    const turnBy=Math.random()*tau
    for(let i=0;i<5;i++) {
      blink(.8)
      const x=player.x,z=player.z
      h.circle(x,z,2.7,{delay:.95,hold:.3,damage:15,push:2,color:wisp,quiet:true,struck:()=>grasp(x,z,2.3,7)})
      for(let k=0;k<6;k++) {
        const a=turnBy+i*.5+k*tau/6,r=i%2?8.5:15,gx=arena.x+sin(a)*r,gz=arena.z+cos(a)*r
        if(hypot(gx-x,gz-z)<5) continue
        h.circle(gx,gz,2.9,{delay:.95,hold:.3,damage:13,push:2,color:lotus,quiet:true,struck:()=>grasp(gx,gz,2.4,4)})
      }
      yield* wait(.62,(u,dt)=>face(aim(),1,dt))
    }
    yield* wait(.5)
    pose.to({h:7.6,pitch:-.45,jaw:1},.3,ease.out)
    h.wave(arena.x+base.x,arena.z+base.z,3,26,1.6,{delay:.55,damage:13,color:wisp})
    yield* wait(.5)
    roar(.8)
    hide.heat.value=1.3
    pose.to({h:2.4,fwd:6,pitch:.25,jaw:.35,hood:0,lure:.7},.9)
    yield* wait(2.1)
    pose.to({h:still.h,fwd:still.fwd,pitch:still.pitch,jaw:0,hood:.25,gaze:1,lure:1,hump:1},.7)
    yield* wait(.7)
  }

  const duelist=duel(c,{
    max:1450,poise:260,gates:[.66,.33],pause:[1.4,1.05,.8],stagger:5.2,
    moves:[
      {name:'lunge',run:lunge,far:18,weight:1.7},{name:'bite',run:bite,far:12,weight:1.8},{name:'whip',run:whip,weight:1.2,again:6},
      {name:'wisps',run:wisps,near:5,again:8},{name:'breathe',run:breathe,again:9},
      {name:'leaps',run:leaps,from:2,again:13,weight:1.4},{name:'coil',run:coil,from:2,again:15,weight:1.4},
      {name:'drowned',run:drowned,from:3,again:17,weight:1.5}
    ],
    roam(dt) {
      const off=face(aim(),1.3+view.phase*.25,dt),d=range()
      // Er pflügt langsam durch den Schlamm heran.
      const speed=d>9 && off<.8?2.2+view.phase*.4:d<4.5?-1.2:0
      base.x+=sin(body.yaw)*speed*dt;base.z+=cos(body.yaw)*speed*dt
      hold(base,14)
      if(speed && Math.random()<dt*6) splash(arena.x+base.x,arena.z+base.z,.35)
    },
    broke() {
      stuck=0
      if(body.swim) body.plant(clamp(spot.x-arena.x,-13,13),clamp(spot.z-arena.z,-13,13),false)
      else body.remember(.3)
      pose.set({tail:0,sink:0,lure:1})
      pose.to({h:.95,fwd:6.6,side:1.6,pitch:.2,roll:.35,jaw:.55,hood:-.2,gaze:0,hump:.7,turn:-.3,lure:.6},.55,ease.out)
      hide.heat.value=.35
      sparks.ring(spot.x,spot.z,11,0xfff0c0,3)
      rig.at('b0',from)
      sparks.burst('shard',from.x,from.y,from.z,34,{color:0xfff0c0,blend:wisp,speed:12,up:3,size:.6,life:.8})
      stage.shake=max(stage.shake,.5)
    },
    rose() {
      hide.heat.value=1+(view.phase-1)*.3
      pose.rest(.7,'boat')
      h.wave(arena.x+base.x,arena.z+base.z,3,16,1.5,{delay:.55,damage:10,color:wisp})
    },
    fell() {
      if(body.swim) body.plant(clamp(spot.x-arena.x,-12,12),clamp(spot.z-arena.z,-12,12),false)
      else body.remember(.3)
      pose.set({tail:0,sink:0})
      pose.to({h:1,fwd:5.8,side:0,pitch:.12,roll:.12,jaw:.3,hood:-.3,gaze:.2,hump:.55,turn:0,tremble:.5,lure:.5},1,ease.out)
      hide.heat.value=.3
      c.say('Seine Laterne flackert nur noch.','Momo')
      c.say('Der Splitter steckt im Hals. Ich hole ihn raus.','Nami')
    },
    armor:()=>stuck>0?1.5:1,
    struck(blow,damage) {
      hide.flash.value=blow.finisher?1.4:.75
      v.copy(blow.from).sub(spot).setY(0).normalize()
      const x=spot.x+v.x*1.2,z=spot.z+v.z*1.2,y=blow.from.y+1.2
      sparks.burst('shard',x,y,z,blow.finisher?34:8,{color:0xeafff2,blend:0x6fd0a8,speed:blow.finisher?13:7,up:2,size:.42,life:.5})
      sparks.burst('leaf',x,y+.5,z,blow.finisher?20:3,{color:0x7fa24a,blend:lotus,speed:4,up:2,size:.36,life:1.3,gravity:4})
      if(stuck>0 && damage>0) duelist.shake(.045)
    }
  })
  duelist.stand(spot)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[5.5,1.2,17],to:[4,1.3,15.6],look:[.6,1.5,4],lookTo:[.4,1.7,4],fov:36},
    {at:3,from:[-5.6,1.3,14.5],to:[-4.2,1.5,12.6],look:[0,1.3,4.6],lookTo:[0,2.5,4.6],fov:38},
    {at:5.6,from:[13,1.4,17],to:[17,2.6,19],look:[0,3,-1],lookTo:[-1,4.6,-3],fov:52},
    {at:8,from:[2.4,2.2,19.5],to:[1.2,3.4,16.5],look:[.6,6.4,2],lookTo:[.6,7.4,2.4],fov:50,ease:ease.out}
  ]
  const ending=12.2
  body.lay()
  pose.set({...hidden,sink:.37,fwd:3,h:3.3,gaze:0,lure:.8,hood:-.3})
  settle(0)
  spot.set(arena.x,arena.y,arena.z)

  return {
    name:view.name,position:spot,radius:2.1,height:7,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=wisp;stage.mood.strength=smooth(t,0,3)*.5;stage.mood.dark=.34*smooth(t,0,2.5)*(1-.5*smooth(t,8,10))
      if(t>900) {
        cue=99
        body.plant(0,0)
        body.yaw=0
        pose.set(still)
        hide.heat.value=1
        settle(0)
        return true
      }
      if(t<=dt) cue=0
      camera.play(t,intro,ending)
      hide.heat.value=.55+.45*smooth(t,3.2,4)+.7*smooth(t,8.7,9)*(1-smooth(t,10.4,11.6))
      // Erst ist da nur ein Licht über dem Moor.
      if(t<3 && Math.random()<dt*9) {rig.at('lamp',from,0,-.35,0);sparks.burst('glow',from.x,from.y,from.z,1,{color:wisp,speed:.5,size:2.2,life:.9})}
      once(0,t,1.4,()=>{pose.to({lure:1.4},.12);sparks.ring(arena.x,arena.z+6,7,0x9fd8c0,1)})
      once(1,t,1.7,()=>pose.to({lure:.9},.5))
      once(2,t,2.7,()=>{pose.to({sink:0,h:2.4,fwd:3.2,pitch:.05,lure:1},2,ease.soft);splash(arena.x,arena.z+4.5,1)})
      once(3,t,3.7,()=>c.say(lines.wake))
      once(4,t,5.5,()=>{pose.to({sink:0,h:7.8,fwd:1.6,pitch:.05,gaze:.6},1.5,ease.back);splash(arena.x,arena.z,1.6);stage.shake=.4})
      once(5,t,6,()=>{pose.to({hump:1},1.5,ease.out);stage.shake=.45})
      once(6,t,8.3,()=>pose.to({h:6.4,fwd:.2,pitch:.35,gaze:0,hood:-.2},.5))
      once(7,t,8.9,()=>{pose.to({h:8.4,fwd:3.4,pitch:.2,hood:1.1,jaw:1,lure:1.6},.32,ease.out);roar(1.4);c.card()})
      once(8,t,9.3,()=>pose.to({tremble:1},.2))
      once(9,t,10.6,()=>{pose.to({tremble:0,jaw:0},.4);pose.rest(1.1)})
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      duelist.fight(dt)
      season(dt)
      // Der Hals ist fest, die Bögen auch; unter ihnen hindurch darf man laufen.
      for(let i=3;i<count-4;i++) if(at[i].y>-.7 && at[i].y<1.5) block(player,arena.x+at[i].x,arena.z+at[i].z,girth(i)*.95,arena.y+at[i].y+.7)
      // Seelenlichter steigen auf, je später, desto mehr.
      if(Math.random()<dt*(1+view.phase*2.5)) {
        const a=Math.random()*tau,r=Math.sqrt(Math.random())*22
        sparks.burst('glow',arena.x+sin(a)*r,arena.y+.3,arena.z+cos(a)*r,1,{color:view.phase>2?lotus:wisp,blend:0xeafff2,speed:.3,up:1.4,size:.7,life:3,gravity:-.3})
      }
      if(view.phase>1 && Math.random()<dt*5) {
        const a=Math.random()*tau,r=6+Math.random()*18
        sparks.burst('dust',arena.x+sin(a)*r,arena.y+.5,arena.z+cos(a)*r,1,{color:0x86a596,speed:.8,size:4.5,life:3,gravity:0})
      }
      stage.mood.dark=mix(stage.mood.dark,.12+view.phase*.08,1-exp(-dt))
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0;stuck=0
        if(body.swim) body.plant(clamp(spot.x-arena.x,-12,12),clamp(spot.z-arena.z,-12,12),false)
        else body.remember(.4)
        hands.clear()
        pose.set({tail:0,slam:-.2})
        pose.rest(.35,'boat')
        pose.to({h:3.2,fwd:3.4,pitch:.45,gaze:0,tremble:1,hood:-.3,lure:.4},.6,ease.out)
        bow=inward()
        focus.x=arena.x+base.x;focus.z=arena.z+base.z
        scene=phase===2?[
          {at:0,from:[6.5,2.4,11.5],to:[5.6,2.2,10.6],look:[0,3,2],lookTo:[0,3.4,2],fov:46,blend:.35},
          {at:1.7,from:[-10,2.2,12],to:[-13,3.4,14],look:[0,5,-.5],lookTo:[0,6,-1],fov:56}
        ]:[{at:0,from:[-2.6,1.8,11.5],to:[-1.8,1.7,9.8],look:[0,3,3.4],lookTo:[0,3.3,3.4],fov:40,blend:.35},
          {at:1.8,from:[2,1.6,15],to:[1,2.6,18],look:[0,5.6,2],lookTo:[0,6.6,1],fov:56}]
        camera.reset()
      }
      const strong=1+(phase-1)*.3
      if(t>900) {
        pose.set(still);pose.set({boat:.001})
        hide.heat.value=strong
        hide.season.value.copy(shade.copy(moods[phase-1]))
        settle(0)
        duelist.next(phase===2?'leaps':'drowned')
        return true
      }
      body.yaw+=turn(body.yaw,bow)*(1-exp(-dt*7))
      camera.play(t,scene,4.2,bow)
      hide.heat.value=strong+1.4*smooth(t,.6,1.9)*(1-smooth(t,3.2,4.1))
      once(0,t,.4,()=>c.say(phase===2?lines.storm:lines.names))
      if(t>1.3) season(dt*2.6)
      once(1,t,1.85,()=>{
        // Er schüttelt ab, was auf ihm gewachsen ist.
        pose.to({h:7.8,fwd:2.8,pitch:phase===2?-.12:.12,jaw:1,hood:1.15,lure:1.7,hump:1.12},.35,ease.out)
        roar(1.4)
        if(phase===2) {
          rig.at('boat',from)
          sparks.burst('shard',from.x,from.y+.6,from.z,40,{color:0x8a6a48,blend:0x4a3428,shine:1,speed:10,up:6,size:.8,life:1.3,gravity:10})
          sparks.burst('dust',from.x,from.y,from.z,14,{color:0x3c4a36,speed:5,up:3,size:2.6,life:1.4})
          pose.to({boat:.001},.12)
        }
        for(let i=5;i<26;i+=3) sparks.burst('leaf',arena.x+at[i].x,arena.y+max(.5,at[i].y),arena.z+at[i].z,12,{color:phase===2?0x8fc0d0:lotus,blend:phase===2?0x5f8f52:0xffe0f0,speed:6,up:4,size:.5,life:2.4,gravity:2.4})
        for(let i=0;i<16;i++) {const a=i*tau/16;hands.rise(arena.x+base.x+sin(a)*(5+i%3),arena.z+base.z+cos(a)*(5+i%3),1.8,{delay:i*.03,hold:1.3,yaw:a})}
      })
      once(2,t,3.3,()=>{pose.to({tremble:0},.3);pose.rest(.8,'boat')})
      settle(dt)
      if(t<4.2) return false
      duelist.next(phase===2?'leaps':'drowned')
      return true
    },
    outro(t,dt) {
      if(t<=dt || cue===99) {
        cue=0
        camera.reset()
        body.remember(.4)
        bow=body.yaw=inward()
        focus.x=arena.x+base.x;focus.z=arena.z+base.z
        pose.to({tremble:0,jaw:0,h:4.6,fwd:2.6,pitch:-.25,gaze:0,hood:0,roll:0},1.2)
      }
      if(t>900) return true
      camera.play(t,[
        {at:0,from:[5,2.4,14.5],to:[3.8,3,12.5],look:[0,3.6,2.4],lookTo:[0,4.4,2.6],fov:48},
        {at:4.2,from:[-6.5,1.6,14.5],to:[-5,1.7,13],look:[0,1.9,5],lookTo:[0,1.7,5.6],fov:42},
        {at:8.6,from:[1,2.4,15],to:[.4,7,23],look:[0,2.4,3],lookTo:[0,3.6,0],fov:50}
      ],13,bow)
      rig.at('b5',from,0,-1,0)
      once(0,t,.15,()=>{
        sparks.ring(from.x,from.z,12,0xeafff4,3.4,from.y)
        sparks.burst('shard',from.x,from.y,from.z,60,{color:0xd8fff0,blend:wisp,speed:15,size:.6,life:1.1,gravity:2})
      })
      if(t>.8 && t<4.2) sparks.burst('glow',from.x+sin(bow)*(1+t*.4),from.y+smooth(t,1,4)*2.6,from.z+cos(bow)*(1+t*.4),1,{color:0xd8fff0,speed:.4,size:1.7,life:.5})
      if(t>2) {shade.lerp(moods[0],1-exp(-dt*1.3));hide.season.value.copy(shade)}
      hide.heat.value=.3+.5*smooth(t,2.5,4.5)*(1-smooth(t,9.5,11.5)*.7)
      stage.mood.dark=.3*(1-smooth(t,3,7))
      once(1,t,4.2,()=>{pose.to({h:1.15,fwd:5.2,pitch:.08,turn:-.25,roll:.1,hump:.8,lure:.9},2.4);c.say(lines.free)})
      once(2,t,7.4,()=>c.say(lines.keep,'Nami'))
      // Achthundert Lichter steigen aus dem Moor.
      if(t>4.6 && t<11.6) for(let i=0;i<2;i++) if(Math.random()<dt*34) {
        const a=Math.random()*tau,r=2+Math.sqrt(Math.random())*17
        sparks.burst('glow',arena.x+sin(a)*r,arena.y+.2,arena.z+cos(a)*r,1,{color:0xfff0c0,blend:wisp,speed:.3,up:2.6,size:.95,life:4.2,gravity:-.5,drag:.4})
      }
      once(3,t,9,()=>{pose.to({sink:.5,hump:0,pitch:.3},3.6,ease.in);sparks.ring(focus.x,focus.z,18,0xb9ffe0,2)})
      const fade=smooth(t,10,12.8)
      hide.gone.value=fade*1.02
      hide.edge.value.set(0xb9ffe0)
      if(fade>0 && fade<1) for(const i of [1,4,8]) sparks.burst('leaf',arena.x+at[i].x+(Math.random()-.5)*2,arena.y+max(.2,at[i].y),arena.z+at[i].z+(Math.random()-.5)*2,1,{color:lotus,blend:0xeafff2,up:2.4,speed:1.2,size:.42,life:2.6,gravity:-.6,drag:.6})
      settle(dt)
      return t>=13
    },
    dispose() {
      c.scene.remove(collars)
      collars.geometry.dispose();collars.dispose()
      hands.dispose()
      rig.dispose()
    }
  }
}

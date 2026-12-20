import * as T from 'three/webgpu'
import { type Blow, stage, type Target } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait, walker } from './shared-duel'
import { grain, Sculpt, skin, type Rig } from './shared-sculpt'
import { spikes } from './shared-spikes'

const {sin,cos,PI}=Math
const bark=0x4a3327,pale=0x9a7650,moss=0x5f8f2e,deep=0x2c4a1d,bone=0xeadfc2,glow=0x7fffb0

/** Wandelnder Waldhirsch, 14 m hoch. Der Leib ist aus Wurzeln geflochten, das Geweih ist ein Baum. */
export function oruModel(parent:T.Object3D):Rig {
  const s=new Sculpt(),rng=random(7)
  s.bone('body',null,[0,5.6,-.2]).bone('chest','body',[0,6,1.6]).bone('rump','body',[0,5.7,-1.9])
    .bone('neck','chest',[0,6.9,2.8]).bone('nape','neck',[0,8.2,3.7]).bone('head','nape',[0,9.2,4.2]).bone('jaw','head',[0,8.85,4.75])
    .bone('tail','rump',[0,6.1,-3.3])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.bone(`fore${k}`,'chest',[q*1.15,5.5,2.1]).bone(`knee${k}`,`fore${k}`,[q*1.2,2.75,2.5]).bone(`hoof${k}`,`knee${k}`,[q*1.2,.55,2.2])
      .bone(`hind${k}`,'rump',[q*1.1,5.4,-2.1]).bone(`hock${k}`,`hind${k}`,[q*1.25,2.6,-3.2]).bone(`heel${k}`,`hock${k}`,[q*1.25,.55,-2.6])
      .bone(`ear${k}`,'head',[q*.62,9.75,3.95])
      .bone(`antler${k}`,'head',[q*.42,10.05,4.1]).bone(`crown${k}`,`antler${k}`,[q*2.4,11.95,3.6])
  }
  const spine=['rump','body','chest','neck'] as const
  // Oben Moos, an den Flanken Rinde.
  const coat=(t:number,a:number,x:number,y:number,z:number)=>{
    const n=grain(x*1.1,y*1.1,z*1.1),top=cos(a)*.75+n*.9-.15
    return paint(paint(bark,pale,grain(x*2.4,y*.8,z*2.4)*.8),paint(deep,moss,n*1.2),smooth(top,.5,.85))
  }
  const ridge=(t:number,a:number)=>1+.045*sin(a*7+t*9)+.03*sin(a*13-t*21)
  s.tube([[0,5.9,-3.5],[0,6,-2.5],[0,5.85,-.9],[0,5.95,.8],[0,6.35,2],[0,6.7,2.75]],[.55,1.35,1.28,1.5,1.5,1.05],
    {bones:spine,sides:26,per:7,color:coat,form:ridge,rough:.2,grit:1.1,wide:.86})
  s.tube([[0,6.3,2.2],[0,7.2,3],[0,8.1,3.6],[0,9,4]],[1.25,.98,.76,.62],{bones:['chest','neck','nape','head'],sides:20,per:6,color:coat,form:ridge,rough:.18,grit:1.4})
  // Geflochtene Wurzeln über Rumpf und Hals; in den Fugen glimmt es.
  for(let i=0;i<15;i++) {
    const a0=i*tau/15,spin=(i%2?1:-1)*(1.1+rng()*.9),path:Point[]=[]
    for(let j=0;j<=6;j++) {
      const u=j/6,z=mix(-3.1,2.5,u),a=a0+spin*u,r=mix(1.24,1.5,sin(u*PI))*(1.02+.05*sin(j*2+i))
      path.push([sin(a)*r*.88,5.95+smooth(u,.6,1)*.5+cos(a)*r,z])
    }
    const w=.13+rng()*.15,lit=i%3===0
    s.tube(path,[w*.4,w,w*1.2,w*1.1,w,w*.9,w*.35],{bones:spine,sides:7,per:4,rough:.2,grit:2.4,
      color:(t,a,x,y,z)=>lit?paint(bark,0x2f5a45,.5):coat(t,a+.9,x,y,z),glow:lit?.0:0})
    if(i%3===1) s.tube(path.map(([x,y,z]):Point=>[x*1.03,5.95+(y-5.95)*1.03,z+.2]),[.01,.05,.07,.06,.07,.05,.01],{bones:spine,sides:5,per:4,color:glow,glow:1.35})
  }
  for(let i=0;i<9;i++) {
    const a0=i*tau/9,path:Point[]=[]
    for(let j=0;j<=4;j++) {
      const u=j/4,a=a0+u*1.5*(i%2?1:-1),r=mix(1.28,.66,u)
      path.push([sin(a)*r,mix(6.3,9.1,u)+cos(a)*r*.55,mix(2.4,4,u)-cos(a)*r*.75])
    }
    const w=.11+rng()*.1
    s.tube(path,[w*.6,w,w,w*.8,w*.3],{bones:['chest','neck','nape','head'],sides:6,per:4,rough:.2,color:coat})
  }
  // Brustkorb mit dem Splitter
  s.ball([0,5.75,3.1],[.62,.72,.5],{bones:'chest',color:0x1d3326,rough:.2})
  s.shard([0,5.1,3.35],[.06,6.5,3.62],.34,{bones:'chest',color:0xbfffe6,glow:2.6,sides:6,waist:.45})
  for(let i=0;i<6;i++) {
    const q=i%2?1:-1,y=5.15+(i>>1)*.55
    s.tube([[q*1.15,y+.35,2.3],[q*.98,y+.2,3.1],[q*.42,y,3.72],[q*.16,y-.18,3.78]],[.2,.17,.12,.04],{bones:'chest',sides:6,color:pale,rough:.2})
  }
  // Beine: Keule, Sprunggelenk, Huf aus Wurzelwerk
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    const leg=(t:number,a:number,x:number,y:number,z:number)=>paint(coat(t,a+.6,x,y,z),0x2c2019,smooth(y,2.4,.4)*.75)
    s.tube([[q*.95,6.4,1.7],[q*1.2,5.2,2.15],[q*1.22,3.9,2.4],[q*1.2,2.75,2.5],[q*1.2,1.6,2.35],[q*1.2,.5,2.2]],[.75,.82,.5,.4,.27,.34],
      {bones:[`fore${k}`,`knee${k}`,`hoof${k}`],sides:14,per:5,color:leg,form:ridge,rough:.22,grit:1.7})
    s.tube([[q*.85,6.3,-1.8],[q*1.2,5.1,-1.75],[q*1.28,3.9,-2.3],[q*1.25,2.7,-3.2],[q*1.25,1.6,-2.95],[q*1.25,.5,-2.6]],[.85,1.05,.66,.42,.28,.34],
      {bones:[`hind${k}`,`hock${k}`,`heel${k}`],sides:14,per:5,color:leg,form:ridge,rough:.22,grit:1.7})
    for(const [foot,z] of [[`hoof${k}`,2.25],[`heel${k}`,-2.55]] as const) {
      for(const c of [-1,1]) s.ball([q*1.2+c*.2,.28,z+.24],[.25,.4,.5],{bones:foot,color:0x1f1613,rough:.12,detail:7})
      for(let i=0;i<7;i++) {
        const a=i*tau/7+rng()*.5,r=.75+rng()*.5
        s.tube([[q*1.2,.95,z],[q*1.2+sin(a)*.36,.5,z+cos(a)*.36],[q*1.2+sin(a)*r,.06,z+cos(a)*r]],[.14,.13,.02],{bones:foot,sides:5,per:3,color:bark,rough:.2})
      }
    }
    // Hängende Flechten an Schenkeln und Bauch
    for(let i=0;i<9;i++) {
      const z=mix(-2.6,2.4,rng()),y=4.95+rng()*.3,x=q*(.35+rng()*.75),l=.7+rng()*1.1
      s.blade([x,y,z],[x+q*.06,y-l,z-.08],.17+rng()*.1,{bones:spine,color:(t)=>paint(deep,0x9fc65a,t),flutter:t=>t*t*.34,face:[0,0,1],rows:4})
    }
  }
  // Kopf: Maske aus blankem Holz, kurze Schnauze, schwere Brauen, Hauer wie beim Moschushirsch
  s.ball([0,9.3,4.2],[.74,.78,.82],{bones:'head',color:(t,a,x,y,z)=>coat(t,0,x,y,z),rough:.15})
  const mark=new T.Color(0xc23a2a)
  const face=(t:number,a:number,x:number,y:number,z:number)=>{
    const wood=paint(0xf4ead0,0xa98d66,smooth(grain(x*2.6,y*1.1,z*2.6),.5,.95)*.7)
    // Aufgemalte Streifen wie auf einer Tempelmaske
    const stripe=Math.abs(Math.abs(x)-(.2+.1*sin(z*2.2)))
    return z<6.02 && y>8.9?wood.lerp(mark,.9*(1-smooth(stripe,.03,.06))):wood
  }
  s.tube([[0,9.85,4.42],[0,9.68,4.95],[0,9.22,5.48],[0,8.9,5.92],[0,8.76,6.12]],[.42,.56,.41,.28,.17],{bones:'head',sides:28,per:9,color:face,rough:.05,grit:2.2,
    form:(t,a)=>1+.2*Math.max(0,cos(a*2+PI))**2*sin(t*2.6)*(1-t)-.1*Math.max(0,cos(a))**3+.06*Math.max(0,cos(a*3))*t})
  s.tube([[0,8.92,4.75],[0,8.68,5.3],[0,8.55,5.78]],[.34,.24,.13],{bones:'jaw',sides:12,per:6,color:face,rough:.08,wide:.95})
  s.ball([0,8.86,6.16],[.19,.13,.12],{bones:'head',color:0x1a1210,detail:8})
  s.shard([0,9.62,5.36],[0,10.28,5.12],.15,{bones:'head',color:0xbfffe6,glow:1.8,sides:6,waist:.4})
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.ball([q*.42,9.46,5.1],[.15,.15,.24],{bones:'head',color:0x0c0807,detail:8,turn:[.5,q*.35,0]})
    s.ball([q*.49,9.47,5.17],[.075,.07,.17],{bones:'head',color:glow,glow:3.4,detail:8,turn:[.55,q*.35,0]})
    // Brauen laufen in die Geweihstangen über
    s.tube([[q*.1,9.36,5.56],[q*.36,9.66,5.3],[q*.58,9.86,4.82],[q*.5,10.1,4.3]],[.07,.16,.2,.26],{bones:'head',sides:9,per:5,color:(t,a,x,y,z)=>paint(0xe9dcb8,bark,smooth(t,.35,.9)),rough:.16,grit:3})
    s.tube([[q*.26,8.98,5.62],[q*.34,8.55,5.78],[q*.3,8.02,5.66]],[.085,.07,.012],{bones:'head',sides:7,per:5,color:t=>paint(0xfff6dc,0xd9b878,1-t)})
    s.blade([q*.6,9.72,4],[q*1.95,10.05,3.35],.66,{bones:`ear${k}`,color:(t,c)=>c?paint(moss,0x9fbe56,t):paint(0x7a4a3a,0xc98a6a,t),face:[0,.2,1],bend:.22,rows:7})
    for(let i=0;i<7;i++) s.blade([q*(.04+i*.05),8.6-i*.015,5.35-i*.16],[q*(.06+i*.09),7.35+rng()*.5+i*.05,5.2-i*.2],.17,
      {bones:'jaw',color:t=>paint(0x6f8f3a,0xe3ecb0,t),flutter:t=>t*t*.22,face:[0,0,1]})
    // Mähne aus Flechten an Hals und Brust
    for(let i=0;i<26;i++) {
      const u=rng(),y=mix(6.6,9.2,u),z=mix(2.7,4,u),w=mix(1.22,.66,u),b=.35+rng()*1.5,x=q*sin(b)*w,l=1+rng()*1.5
      s.blade([x,y+cos(b)*w*.35,z-cos(b)*w*.7],[x*1.3+q*.1,y-l,z-cos(b)*w*.9-.15],.26+rng()*.14,
        {bones:['chest','neck','nape','head'],color:t=>paint(paint(deep,moss,rng()*.6),0xb9d070,t*.85),flutter:t=>t*t*.26,face:[q,.2,0],rows:5})
    }
  }
  // Das heilige Seil: Einmal hat ihn jemand verehrt.
  const rope:Point[]=Array.from({length:15},(_,i)=>{const a=i*tau/14;return [sin(a)*1.38,7.15+cos(a)*.62,3.05-cos(a)*1.12]})
  s.tube(rope,.2,{bones:['chest','neck'],sides:12,per:7,color:(t,a)=>paint(0xf3dfa8,0x9a6f35,.5+.5*cos(a*3-t*150)),form:(t,a)=>1+.2*cos(a*3-t*150)})
  for(let i=0;i<7;i++) {
    const a=PI+(i-3)*.42,x=sin(a)*1.42,y=7.02+cos(a)*.62,z=3.12-cos(a)*1.2
    s.ball([x,y-.1,z+.04],.2,{bones:['chest','neck'],color:0xe9cf8a,detail:6})
    for(let j=0;j<4;j++) s.blade([x+(j%2?-.1:.1),y-.2-j*.28,z+.08],[x+(j%2?.12:-.12),y-.56-j*.28,z+.1],.34,
      {bones:['chest','neck'],color:0xfffaf0,flutter:.05+j*.05,face:[0,0,1],bend:0,rows:2,point:.5})
  }
  // Geweih: Stamm, Äste, Kronen
  for(const q of [-1,1]) {
    const k=q<0?'L':'R',own=[`antler${k}`,`crown${k}`]
    const trunk:Point[]=[[q*.42,9.9,4.1],[q*1.15,10.95,4.05],[q*2.4,11.95,3.6],[q*3.5,13.2,2.9],[q*3.95,14.9,2.5]]
    s.tube(trunk,[.42,.37,.32,.25,.1],{bones:own,sides:12,per:6,color:coat,form:ridge,rough:.2,grit:2})
    const tips:[Point,number][]=[[trunk[4],1.1]]
    const branch=(from:Point,dir:Point,length:number,w:number,depth:number)=>{
      const mid:Point=[from[0]+dir[0]*length*.5,from[1]+dir[1]*length*.5-.1,from[2]+dir[2]*length*.5]
      const end:Point=[from[0]+dir[0]*length,from[1]+dir[1]*length+length*.14,from[2]+dir[2]*length]
      s.tube([from,mid,end],[w,w*.72,w*.26],{bones:own,sides:7,per:4,color:coat,rough:.2,grit:2})
      tips.push([end,depth?1:.8])
      if(depth) for(const f of [-1,1]) {
        const a=f*(.55+rng()*.4),d=new T.Vector3(...dir).applyAxisAngle(new T.Vector3(0,.25,1).normalize(),a).applyAxisAngle(new T.Vector3(0,1,0),f*.5*rng())
        branch(mid,[d.x,Math.max(.12,d.y),d.z],length*.62,w*.55,depth-1)
      }
    }
    // Vordere Sprossen bleiben kahl und spitz: damit stößt er zu.
    for(const [from,tip] of [[trunk[1],[q*1.5,11.5,6]],[trunk[2],[q*3,12.4,6.1]]] as [Point,Point][])
      s.tube([from,[mix(from[0],tip[0],.45),mix(from[1],tip[1],.3)-.1,mix(from[2],tip[2],.55)],tip],[.24,.17,.015],{bones:own,sides:9,per:6,color:(t,a,x,y,z)=>paint(coat(t,a,x,y,z),0xf1e2bd,smooth(t,.25,.7)),rough:.12})
    branch(trunk[2],[q*.95,.3,-.1],2.7,.2,1)
    branch(trunk[2],[q*.2,.75,-.65],2.3,.17,1)
    branch(trunk[3],[q*.95,.35,.3],2.4,.18,1)
    branch(trunk[3],[-q*.5,.85,-.1],2.4,.17,1)
    branch(trunk[3],[q*.35,.5,-.9],2.2,.15,1)
    branch(trunk[4],[-q*.35,.55,.65],1.5,.09,0)
    // Laub in lockeren Büscheln, nach außen gedreht
    for(const [tip,size] of tips) for(let i=0;i<Math.round(34*size);i++) {
      const a=rng()*tau,h=rng()*1.7-.6,r=Math.sqrt(Math.max(0,1-(h-.2)**2*.6)),reach=(.65+rng()*.95)*size
      const d:Point=[cos(a)*r,h*.75,sin(a)*r]
      const from:Point=[tip[0]+d[0]*reach*.55,tip[1]+d[1]*reach*.55,tip[2]+d[2]*reach*.55]
      const tone=paint(paint(0x2b6228,0x7fb338,rng()),0xd6ea7a,smooth(h,.3,1.1)*.7)
      const l=.46+rng()*.38
      s.blade(from,[from[0]+d[0]*l+.1*(rng()-.5),from[1]+d[1]*l-.16,from[2]+d[2]*l+.1*(rng()-.5)],.32+rng()*.16,
        {bones:`crown${k}`,color:t=>paint(tone,0xf3ffb0,t*.22),flutter:.035+rng()*.04,face:[d[0]*.4,1,d[2]*.4],rows:3,bend:.2})
    }
    // Leuchtende Früchte an Ranken
    for(let i=0;i<7;i++) {
      const [tip]=tips[1+i*2%(tips.length-1)],l=.8+rng()*1.4
      const x=tip[0]+(rng()-.5)*.5,z=tip[2]+(rng()-.5)*.5
      s.tube([[x,tip[1],z],[x+.05,tip[1]-l*.6,z],[x,tip[1]-l,z]],.025,{bones:`crown${k}`,sides:4,color:deep,flutter:.02})
      s.ball([x,tip[1]-l-.16,z],[.15,.23,.15],{bones:`crown${k}`,color:glow,glow:1.9,detail:6})
    }
  }
  // Rücken: Moospolster, Pilze, kleine Farne
  for(let i=0;i<30;i++) {
    const z=mix(-3.2,2.1,rng()),a=(rng()-.5)*1.9,r=1.36,x=sin(a)*r*.86,y=6+cos(a)*r+smooth(z,1,2.2)*.35
    if(i%3) s.ball([x,y-.08,z],[.4+rng()*.35,.2+rng()*.12,.4+rng()*.3],{bones:spine,color:(t,b,u,v,w)=>paint(deep,0x86ad3c,grain(u*3,v*3,w*3)*1.2),rough:.35,grit:3,detail:7})
    else {
      const h=.3+rng()*.35
      s.tube([[x,y-.1,z],[x+.04,y+h,z+.05]],[.07,.05],{bones:spine,sides:6,color:0xe8d9b8})
      s.ball([x+.04,y+h+.03,z+.05],[.2+rng()*.14,.13,.2+rng()*.14],{bones:spine,color:t=>t<.62?paint(0xd8572f,0xf2a24a,rng()*.5):0xf3e6c8,detail:7})
    }
    if(i%2) for(let j=0;j<6;j++) {
      const b=j*tau/6+rng(),l=.5+rng()*.45
      s.blade([x,y,z],[x+sin(b)*l*.8,y+l*.62,z+cos(b)*l*.8],.15,{bones:spine,color:t=>paint(0x3f6f26,0xa9cf55,t),flutter:t=>t*.07,bend:.3})
    }
  }
  s.tube([[0,6.2,-3.3],[0,6.25,-3.9],[0,5.7,-4.5]],[.32,.34,.08],{bones:'tail',sides:9,color:coat,rough:.2})
  for(let i=0;i<12;i++) s.blade([(rng()-.5)*.4,6.1,-3.8-rng()*.3],[(rng()-.5)*1.1,4.6+rng()*.7,-4.7-rng()*.5],.28,{bones:'tail',color:t=>paint(deep,0x9cc24c,t),flutter:t=>t*t*.2,face:[0,.4,-1]})
  const hide=skin({scale:.3,stretch:[1.5,.55,1.2],relief:.5,rim:0xffdc9c,rimPower:3,contrast:1.1})
  return s.rig(parent,hide)
}

type Reins='drop'|'pitch'|'nod'|'neck'|'sway'|'rear'|'sweep'|'jaw'|'fold'|'roll'|'shiver'
const still:Record<Reins,number>={drop:0,pitch:0,nod:0,neck:0,sway:0,rear:0,sweep:0,jaw:0,fold:0,roll:0,shiver:0}

/** Haltung und Schritt; ohne Kampf auch als ruhende Gestalt in der Welt. */
export function oruBody(parent:T.Object3D,ground:number,land:(x:number,z:number,speed:number)=>void) {
  const rig=oruModel(parent),{root}=rig,pose=rein(still)
  const steps=walker([{name:'foreL',x:-1.2,z:2.3,group:0},{name:'foreR',x:1.2,z:2.3,group:1},{name:'hindL',x:-1.25,z:-2.5,group:1},{name:'hindR',x:1.25,z:-2.5,group:0}],
    {stride:2.5,lift:1.25,time:.46,land})
  const foot=new T.Vector3(),free=new T.Vector3(),inverse=new T.Matrix4()
  let yaw=0,breath=0,lag=0
  root.position.y=ground
  return {rig,root,pose,steps,
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*1.5),slow=sin(breath*.63)
      root.rotation.y=yaw
      steps.update(root.position,yaw,dt)
      rig.reset()
      const body=rig.get('body'),lift=-v.drop*4.15-v.fold*.2+air*.05+v.rear*1.15
      body.position.y+=lift
      body.position.z-=v.rear*1.3
      body.rotation.set(v.pitch-v.rear*.72+air*.008,0,v.roll+slow*.012+sin(breath*47)*.02*v.shiver)
      rig.get('chest').rotation.set(-.06*v.rear+air*.018,v.sweep*.22+v.sway*.1,0)
      rig.get('rump').rotation.set(v.rear*.3,-v.sweep*.12,0)
      // Der Hals fängt die Bewegung des Rumpfs ab und läuft ihr nach.
      lag=mix(lag,v.sweep,1-Math.exp(-dt*9))
      rig.get('neck').rotation.set(v.neck*.75+v.rear*.35+air*.02,v.sweep*.5+v.sway*.3+slow*.05,lag*.12)
      rig.get('nape').rotation.set(v.neck*.6+v.rear*.2,lag*.42+v.sway*.3,0)
      rig.get('head').rotation.set(v.nod+v.neck*.25-air*.02,lag*.3+v.sway*.35,-lag*.22+slow*.03+sin(breath*39)*.03*v.shiver)
      rig.get('jaw').rotation.x=v.jaw*.55
      rig.get('tail').rotation.set(.1*air,.3*sin(breath*1.9),0)
      for(const q of [-1,1]) {
        const k=q<0?'L':'R',twitch=Math.exp(-30*sin(breath*1.1+q*.6)**2)
        rig.get(`ear${k}`).rotation.set(0,q*(.25*twitch-.5*v.neck),q*(.12*sin(breath*2.1+q)-.35*v.jaw))
        rig.get(`antler${k}`).rotation.set(-.03*lag,0,q*.012*air-.05*lag)
        rig.get(`crown${k}`).rotation.set(.02*sin(breath*1.7+q),0,-.06*lag+.015*sin(breath*1.2+q))
      }
      root.updateMatrixWorld(true)
      inverse.copy(root.matrixWorld).invert()
      steps.feet.forEach((f,i)=>{
        foot.copy(f.at).applyMatrix4(inverse)
        const front=i<2,q=i%2?1:-1,k=q<0?'L':'R'
        if(v.fold) {
          // Liegend: Vorderläufe untergeschlagen, Hinterläufe seitlich.
          free.set(q*(front?1.15:1.9),0,front?3.5:-.9)
          foot.lerp(free,v.fold)
        }
        if(front && v.rear>.001) {
          free.set(q*1.1,5.9+.5*sin(breath*9+q*1.6)*v.rear,4.1+.35*cos(breath*9+q))
          foot.lerp(free,smooth(v.rear,.05,.75))
        }
        foot.y+=.55
        if(front) rig.reach(`fore${k}`,`knee${k}`,`hoof${k}`,foot,[0,.15,1],.5*v.rear+.6*v.fold)
        else rig.reach(`hind${k}`,`hock${k}`,`heel${k}`,foot,[0,.1,-1],.2*v.fold)
      })
      rig.hide.flash.value=Math.max(0,rig.hide.flash.value-dt*5)
    }}
}

const asleep={drop:1,fold:1,neck:.5,nod:-.42,pitch:.02}
const lines={
  wake:'Wer … tritt … auf meine Wurzeln.',
  bloom:'Sie haben den Wind gefällt. Wie einen Baum.',
  wither:'Ich halte den Wald fest! Ich halte ihn!',
  free:'Es ist still geworden, kleine Botin. Endlich gut still.'
}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const land=(x:number,z:number,speed:number)=>{
    const p=Math.min(1,.35+speed*.09)
    sparks.burst('dust',x,arena.y+.2,z,Math.round(5*p+2),{color:0x6f6248,blend:0x9aa36a,radius:.9,rim:true,speed:2.4*p,up:.8,size:1.7*p+.5,life:.9,gravity:-.2})
    stage.shake=Math.max(stage.shake,.055*p)
  }
  const body=oruBody(c.scene,arena.y,land),{rig,root,pose}=body,hide=rig.hide
  const roots=spikes(c.scene,s=>{
    for(let i=0;i<3;i++) {
      const a=i*tau/3+.4,r=.2
      s.tube([[sin(a)*r*2,-.2,cos(a)*r*2],[sin(a+.7)*r*1.6,.35,cos(a+.7)*r*1.6],[sin(a+1.6)*r*.7,.75,cos(a+1.6)*r*.7],[sin(a+2.4)*.03,1.1-i*.15,cos(a+2.4)*.03]],[.2,.16,.1,.015],
        {bones:'x',sides:7,per:4,color:(t,b,x,y,z)=>paint(paint(bark,pale,grain(x*9,y*4,z*9)),moss,smooth(t,.6,1)*.5),rough:.25,grit:5})
      s.blade([sin(a+1.4)*.1,.6,cos(a+1.4)*.1],[sin(a+1.1)*.42,.82,cos(a+1.1)*.42],.2,{bones:'x',color:0x8fc24a,flutter:.02})
    }
  },arena.y,72,skin({scale:1.3,stretch:[1.4,.5,1.4],relief:.4}))
  const pos=root.position,at=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3()
  const camera=film(arena)
  root.position.set(arena.x,arena.y,arena.z)
  let pace=0,stuck=0,breakable=false,scene:Cut[]=[],roared=false,bow=0
  const autumn=new T.Color(1,1,1),leafs=[new T.Color(1,1,1),new T.Color(2.3,1.15,.5),new T.Color(3,.5,.32)]

  const clampField=(p:T.Vector3,r:number)=>{
    const x=p.x-arena.x,z=p.z-arena.z,d=Math.hypot(x,z)
    if(d>r) {p.x=arena.x+x*r/d;p.z=arena.z+z*r/d}
  }
  function face(goal:number,rate:number,dt:number) {
    const d=turn(body.yaw,goal)
    body.yaw+=clamp(d,-rate*dt,rate*dt)
    return Math.abs(d)
  }
  function go(speed:number,dt:number) {
    pace=mix(pace,speed,1-Math.exp(-dt*3))
    pos.x+=sin(body.yaw)*pace*dt
    pos.z+=cos(body.yaw)*pace*dt
    clampField(pos,arena.radius-7)
  }
  const ahead=(d:number)=>{v.set(pos.x+sin(body.yaw)*d,arena.y,pos.z+cos(body.yaw)*d);return v}
  function roar(power=1) {
    rig.at('head',at,0,-.4,2)
    sparks.ring(pos.x,pos.z,13*power,glow,2.6)
    sparks.burst('leaf',at.x,at.y+2,at.z,Math.round(46*power),{color:0xd8c24a,blend:0x7fae3a,speed:9,up:3,size:.5,life:2.6,gravity:1.6,drag:1.1,radius:2})
    stage.shake=Math.max(stage.shake,.45*power)
  }
  function eruption(x:number,z:number,radius:number,n:number,size:number) {
    for(let i=0;i<n;i++) {
      const a=i*2.4,r=radius*Math.sqrt((i+.5)/n)
      roots.rise(x+sin(a)*r,z+cos(a)*r,size*(.75+.5*Math.random()),{delay:r*.02,hold:.55,lean:(Math.random()-.2)*.5,yaw:a})
    }
    sparks.burst('dust',x,arena.y+.3,z,12,{color:0x5d4a36,blend:0x8a9a55,radius,speed:2,up:3,size:2.6,life:1.1,gravity:.4})
  }

  // ---------------------------------------------------------------- Angriffe
  /** Aufbäumen und niederstampfen. */
  function* stomp():Play {
    const hard=view.phase>1
    for(let i=0;i<(view.phase>2?2:1);i++) {
      yield* wait(i?.1:.35,(u,dt)=>face(angleTo(pos,player),2.4,dt))
      const delay=i?.95:1.3
      duelist.tell('Wurzelbruch',delay)
      pose.to({rear:1,nod:-.35,jaw:.4},delay*.62,ease.out)
      const p=ahead(4.4),x=p.x,z=p.z
      h.circle(x,z,hard?7:6,{delay,damage:18,color:glow,quiet:true,struck:()=>{
        eruption(x,z,hard?6.4:5.4,22,2.1)
        stage.shake=Math.max(stage.shake,.5)
        sparks.ring(x,z,9,glow)
        if(hard) h.wave(x,z,6,25,1.5,{delay:.05,damage:12,color:glow})
      }})
      yield* wait(delay*.8)
      pose.to({rear:0,pitch:.16,nod:.2,jaw:0},delay*.2,ease.in)
      yield* wait(delay*.2)
      pose.to({pitch:0,nod:0},.6)
      yield* wait(.55)
    }
  }
  /** Ansturm mit gesenktem Geweih. Wer ihn ins Leere laufen lässt, findet es im Boden verkeilt. */
  function* charge():Play {
    yield* wait(.3,(u,dt)=>face(angleTo(pos,player),3,dt))
    const delay=view.phase>1?1:1.25
    duelist.tell('Ansturm',delay)
    pose.to({neck:.95,nod:.35,drop:.12,pitch:.06},delay*.55)
    yield* wait(delay*.45,(u,dt)=>{face(angleTo(pos,player),2.2,dt);go(-1.6,dt)})
    const yaw=body.yaw,length=24
    h.line(pos.x+sin(yaw)*2,pos.z+cos(yaw)*2,yaw,length,5.6,{delay:delay*.55,hold:.78,damage:24,color:glow,quiet:true,push:13,touched:r=>{if(r==='parry') breakable=true}})
    yield* wait(delay*.55,(u,dt)=>{if(u>.35) sparks.burst('dust',pos.x-sin(yaw)*3,arena.y+.3,pos.z-cos(yaw)*3,1,{color:0x75674a,speed:2,up:2,size:1.8,life:.8,gravity:0})})
    const from=pos.clone(),to=from.clone().add(w.set(sin(yaw)*(length-5),0,cos(yaw)*(length-5)))
    clampField(to,arena.radius-5)
    pose.to({pitch:.12,drop:.2},.12)
    yield* wait(.72,u=>{
      pos.lerpVectors(from,to,u*u*(3-2*u)*.4+u*.6)
      sparks.burst('dust',pos.x,arena.y+.3,pos.z,2,{color:0x75674a,blend:0x8da05a,radius:2,speed:2,up:2.4,size:2.4,life:.9,gravity:0})
      sparks.burst('leaf',pos.x,arena.y+9,pos.z,1,{color:0xbcd35a,speed:4,size:.5,life:1.8,gravity:2,radius:3})
    })
    pace=0
    stage.shake=Math.max(stage.shake,.55)
    const tip=ahead(5.2)
    eruption(tip.x,tip.z,2.2,9,1.5)
    sparks.burst('shard',tip.x,arena.y+.4,tip.z,18,{color:0xcfae74,speed:9,up:5,size:.5,life:.7})
    // Verkeilt: die Lücke, auf die alles hinausläuft.
    stuck=view.phase>2?2:2.7
    pose.to({neck:1.15,nod:.5,drop:.3,pitch:.2},.18,ease.out)
    yield* wait(stuck,u=>{pose.v.sway=.16*sin(u*26)*(1-u);hide.heat.value=1+.5*sin(u*40)})
    stuck=0;breakable=false
    hide.heat.value=1
    pose.to({neck:0,nod:-.3,drop:0,pitch:-.05,sway:0},.4,ease.back)
    sparks.burst('dust',tip.x,arena.y+.6,tip.z,10,{color:0x6b5a3f,speed:5,up:4,size:1.6,life:.9})
    yield* wait(.5)
    pose.to({nod:0,pitch:0},.4)
  }
  /** Weiter Hieb mit dem Geweih; gut zu parieren. */
  function* sweep():Play {
    const times=view.phase>1?2:1
    let side=Math.random()<.5?1:-1
    for(let i=0;i<times;i++) {
      const delay=i?.62:.95
      duelist.tell('Geweihfeger',delay)
      pose.to({sweep:-side*1.25,neck:.5,nod:.25,drop:.1},delay*.75)
      yield* wait(delay*.6,(u,dt)=>face(angleTo(pos,player),2.2,dt))
      h.cone(pos.x,pos.z,body.yaw,11.5,.95,{delay:delay*.4,hold:.16,damage:16,push:9,color:0xffd67a,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.3)}})
      yield* wait(delay*.4)
      pose.to({sweep:side*1.35,neck:.75},.2,ease.out)
      for(let k=0;k<4;k++) {
        yield* wait(.05)
        rig.at(k%2?'crownL':'crownR',at)
        sparks.burst('leaf',at.x,at.y-2,at.z,5,{color:0xc4d64e,blend:0x5f8f2e,speed:6,size:.5,life:1.6,gravity:2,dir:w.set(cos(body.yaw)*side*8,0,-sin(body.yaw)*side*8)})
      }
      side=-side
      yield* wait(.16)
    }
    pose.to({sweep:0,neck:0,nod:0,drop:0},.5)
    yield* wait(.4)
  }
  /** Die Krone schüttelt Früchte ab; jede reißt ein Loch in den Boden. */
  function* seeds():Play {
    duelist.tell('Dornensaat',1.1)
    pose.to({nod:-.4,neck:-.3},.4)
    const n=[5,8,11][view.phase-1]
    for(let i=0;i<n;i++) {
      yield* wait(i?.17:.5,(u,dt)=>{pose.v.sway=.5*sin(i*2.6+u*3);face(angleTo(pos,player),1.4,dt)})
      const a=i*2.4,r=i%3===0?0:2.5+Math.random()*5.5,x=player.x+sin(a)*r,z=player.z+cos(a)*r
      rig.at(i%2?'crownL':'crownR',at,0,1,0)
      const fly=1.05
      h.circle(x,z,2.5,{delay:fly,damage:13,color:glow,quiet:true,struck:()=>eruption(x,z,1.9,7,1.5)})
      // Wurfbahn: in `fly` Sekunden genau dorthin.
      h.shot(at,w.set((x-at.x)/fly,(arena.y-at.y)/fly+.5*14*fly,(z-at.z)/fly),.36,3,{delay:0,damage:8,fall:14,color:glow})
    }
    pose.to({nod:0,neck:0,sway:0},.5)
    yield* wait(.7)
  }
  /** Ein Huf auf den Boden, und die Wurzeln laufen los. */
  function* furrow():Play {
    const n=view.phase+1
    for(let i=0;i<n;i++) {
      const delay=i?.6:.95
      duelist.tell('Wurzelspur',delay)
      pose.to({pitch:-.1,drop:-.04,nod:-.15},delay*.5)
      yield* wait(delay*.35,(u,dt)=>face(angleTo(pos,player),3,dt))
      for(const spread of view.phase>2?[-.34,0,.34]:[0]) {
        const yaw=angleTo(pos,player)+spread,x=pos.x+sin(yaw)*3,z=pos.z+cos(yaw)*3
        h.line(x,z,yaw,23,2.6,{delay:delay*.65,hold:.34,damage:14,color:glow,quiet:true,struck:()=>{
          for(let k=0;k<15;k++) roots.rise(x+sin(yaw)*k*1.55+(Math.random()-.5),z+cos(yaw)*k*1.55+(Math.random()-.5),1.4+Math.random()*.9,{delay:k*.016,hold:.35,yaw:yaw,lean:.35})
          stage.shake=Math.max(stage.shake,.28)
        }})
      }
      yield* wait(delay*.65)
      pose.to({pitch:.08,drop:.05,nod:.1},.12,ease.in)
      yield* wait(.2)
    }
    pose.to({pitch:0,drop:0,nod:0},.4)
    yield* wait(.45)
  }
  // Knospen ziehen Kraft aus dem Boden. Wer sie zertritt, nimmt Oru die Haltung.
  type Bud=Target & {hp:number,age:number,mesh:T.Mesh}
  const buds:Bud[]=[]
  const budShape=new Sculpt()
  budShape.ball([0,.95,0],[.62,.95,.62],{bones:'x',color:t=>paint(0xd4ffdf,0x2f7a3f,smooth(t,.1,.7)),glow:t=>1.2*(1-smooth(t,0,.55)),form:(x,y,z)=>1+.09*sin(Math.atan2(z,x)*5)})
  for(let i=0;i<7;i++) budShape.blade([sin(i*.9)*.3,.1,cos(i*.9)*.3],[sin(i*.9)*.95,1.25,cos(i*.9)*.95],.6,{bones:'x',color:t=>paint(0x24491f,0x93c24a,t),bend:.35,flutter:.02,face:[sin(i*.9),.6,cos(i*.9)]})
  const budGeometry=budShape.geometry(),budHide=skin({scale:.8})
  function wilt(b:Bud,burst:boolean) {
    c.battle.targets.delete(b)
    c.scene.remove(b.mesh)
    buds.splice(buds.indexOf(b),1)
    const {x,z}=b.position
    sparks.burst('leaf',x,arena.y+1.2,z,16,{color:0x9ccc4e,speed:5,up:3,size:.5,life:1.6,gravity:3})
    sparks.burst('glow',x,arena.y+1.2,z,5,{color:glow,speed:3,size:1.2,life:.5})
    if(!burst) return
    // Aufgegangen: heilt ihn ein wenig und sprengt den Platz.
    duelist.heal(view.max*.03)
    h.circle(x,z,4.2,{delay:.5,damage:14,color:glow,struck:()=>eruption(x,z,3.6,12,1.7),quiet:true})
  }
  function* call():Play {
    duelist.tell('Ruf des Waldes',1.6)
    pose.to({nod:-.75,neck:-.55,jaw:1,pitch:-.12},.7)
    yield* wait(.8)
    roar()
    const n=view.phase>2?4:3,start=Math.random()*tau
    for(let i=0;i<n;i++) {
      const a=start+i*tau/n,r=11+Math.random()*5
      const mesh=new T.Mesh(budGeometry,budHide.material)
      mesh.castShadow=true
      mesh.position.set(arena.x+sin(a)*r,arena.y,arena.z+cos(a)*r)
      c.scene.add(mesh)
      const bud:Bud={name:'Wurzelknospe',position:mesh.position,radius:.9,height:2.2,hp:34,age:0,mesh,get alive(){return this.hp>0},
        hit(blow:Blow) {
          if(this.hp<=0) return
          this.hp-=blow.damage
          this.mesh.scale.setScalar(1.25)
          if(this.hp>0) return
          wilt(this,false)
          duelist.shake(.22)
        }}
      buds.push(bud)
      c.battle.targets.add(bud)
      sparks.burst('dust',mesh.position.x,arena.y+.2,mesh.position.z,8,{color:0x5d4a36,speed:3,up:2,size:1.6,life:.9})
    }
    if(!bow++) c.say('Die Knospen! Er trinkt aus dem Boden.','Nami')
    yield* wait(.8)
    pose.to({nod:0,neck:0,jaw:0,pitch:0},.6)
    yield* wait(.4)
  }
  /** Drei Ringe mit verschobenem Takt: springen oder durchrollen. */
  function* pulseRings():Play {
    duelist.tell('Herzschlag des Waldes',1.5)
    pose.to({drop:.42,nod:.3,neck:.3},1)
    yield* wait(.7,(u)=>{hide.heat.value=1+u*1.6})
    for(let i=0;i<3;i++) {
      h.wave(pos.x,pos.z,3.5,27,1.5,{delay:.75,damage:13,color:i===1?0xffd67a:glow,hold:1.7,struck:()=>{
        stage.shake=Math.max(stage.shake,.3)
        sparks.ring(pos.x,pos.z,8,glow)
        for(let k=0;k<10;k++) roots.rise(pos.x+sin(k*.63)*4,pos.z+cos(k*.63)*4,1.6,{yaw:k*.63,lean:.4,hold:.3})
      }})
      yield* wait(i===1?.52:.86)
    }
    yield* wait(.7)
    hide.heat.value=1
    pose.to({drop:0,nod:0,neck:0},.6)
    yield* wait(.5)
  }

  const duelist=duel(c,{
    max:1150,poise:260,gates:[.66,.33],pause:[1.5,1.1,.8],stagger:5.2,
    moves:[
      {name:'stomp',run:stomp,far:10,weight:1.2},{name:'charge',run:charge,near:7,weight:1.5,again:7},
      {name:'sweep',run:sweep,far:11,weight:1.3},{name:'furrow',run:furrow,near:6},
      {name:'seeds',run:seeds,near:5,again:8},{name:'call',run:call,from:2,again:22,weight:1.2},
      {name:'rings',run:pulseRings,from:3,again:13,weight:1.4}
    ],
    roam(dt) {
      const d=Math.hypot(player.x-pos.x,player.z-pos.z),yaw=angleTo(pos,player),off=face(yaw,.95+view.phase*.18,dt)
      go(d>8 && off<.7?2.6+view.phase*.5:d<4?-1.4:0,dt)
      pose.v.sway=mix(pose.v.sway,clamp(turn(body.yaw,yaw),-.8,.8),1-Math.exp(-dt*4))
    },
    broke() {
      stuck=0
      pose.to({drop:.62,pitch:.12,neck:.85,nod:.5,jaw:.5,fold:.2,sweep:0,rear:0,sway:0},.5,ease.out)
      hide.heat.value=.35
      sparks.ring(pos.x,pos.z,11,0xfff0c0,3)
      rig.at('head',at)
      sparks.burst('shard',at.x,at.y,at.z,34,{color:0xfff0c0,blend:glow,speed:12,up:3,size:.6,life:.8})
    },
    rose() {
      hide.heat.value=1
      pose.rest(.7)
      h.wave(pos.x,pos.z,3,15,1.5,{delay:.55,damage:10,color:glow})
    },
    fell() {
      pose.to({drop:.8,fold:.55,pitch:.1,neck:.9,nod:.42,jaw:.35,rear:0,sweep:0,sway:0,shiver:.6},1.1,ease.out)
      hide.heat.value=.3
      c.say('Er fällt. Jetzt, Nami.','Momo')
      c.say('Der Splitter sitzt in der Brust. Einmal noch.','Nami')
      for(const b of [...buds]) wilt(b,false)
    },
    armor:()=>stuck>0?1.5:1,
    struck(blow,damage) {
      hide.flash.value=blow.finisher?1.4:.75
      v.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+v.x*2.2,z=pos.z+v.z*2.2,y=blow.from.y+1.3
      sparks.burst('shard',x,y,z,blow.finisher?34:8,{color:0xfff2c4,blend:0xd7a35e,speed:blow.finisher?13:7,up:2,size:.42,life:.5})
      sparks.burst('leaf',x,y+1,z,blow.finisher?22:4,{color:0x9cba45,speed:4,up:2,size:.42,life:1.5,gravity:3})
      if(stuck>0 && damage>0) duelist.shake(.045)
    }
  })
  duelist.stand(pos)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[9,1.2,21],to:[4.5,1.5,18],look:[0,5.2,1],lookTo:[0,5.6,1],fov:44},
    {at:3.1,from:[-3.6,1.9,11.4],to:[-2.6,2.1,10.4],look:[0,3.1,4.8],lookTo:[0,3.4,4.8],fov:27,ease:ease.line},
    {at:5.3,from:[9,1.2,10],to:[11,1.4,12.5],look:[0,5,1],lookTo:[0,8.4,1.4],fov:50},
    {at:7.7,from:[1.4,5.2,16],to:[.6,6,12.6],look:[0,8.4,3],lookTo:[0,9.2,3.4],fov:46,ease:ease.out}
  ]
  const ending=12.2
  let cue=0
  const once=(n:number,t:number,at:number,f:()=>void)=>{if(cue===n && t>=at) {cue++;f()}}
  function settle(dt:number) {
    body.update(dt)
    roots.update(dt)
  }
  function season(dt:number) {
    autumn.lerp(leafs[view.phase-1],1-Math.exp(-dt*1.6))
    hide.season.value.copy(autumn)
  }
  pose.set(asleep)
  body.yaw=0
  settle(0)

  return {
    name:view.name,position:pos,radius:2.7,height:9,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=glow;stage.mood.strength=smooth(t,0,3)*.5;stage.mood.dark=.25*smooth(t,0,3)
      if(t>900) {
        cue=99
        pose.set(still)
        hide.heat.value=1
        settle(0)
        return true
      }
      camera.play(t,intro,ending)
      hide.heat.value=.15+.85*smooth(t,3.4,4.2)+.6*smooth(t,8.6,9)*(1-smooth(t,10.4,11.6))
      once(0,t,1.1,()=>{stage.shake=.12;sparks.burst('leaf',arena.x,arena.y+6,arena.z,16,{color:0x8fb545,speed:3,radius:4,size:.5,life:2.6,gravity:1.4})})
      once(1,t,3.7,()=>{c.say(lines.wake);sparks.burst('glow',...rig.at('head',at,0,.1,.8).toArray(),6,{color:glow,speed:.6,size:1.3,life:.8})})
      once(2,t,5.4,()=>{
        pose.to({drop:.35,fold:0,pitch:-.16},1.1,ease.soft)
        stage.shake=.5
        for(let i=0;i<14;i++) roots.rise(arena.x+sin(i*.45)*(4+i%3),arena.z+cos(i*.45)*(4+i%3),1.3+Math.random(),{delay:i*.05,hold:.7})
        sparks.burst('dust',arena.x,arena.y+.5,arena.z,34,{color:0x6b5a3f,blend:0x8a9a55,radius:5,speed:3,up:3,size:3.4,life:1.8,gravity:.2})
      })
      once(3,t,6.5,()=>{pose.to({drop:0,pitch:0,neck:-.1,nod:-.1},1.1,ease.back);stage.shake=.35})
      once(4,t,8.2,()=>pose.to({neck:.35,nod:.3},.45))
      once(5,t,8.75,()=>{pose.to({rear:.85,neck:-.1,nod:-.3,jaw:1},.6,ease.out);roar(1.5);c.card()})
      once(6,t,10.4,()=>pose.to({rear:0,pitch:.14,neck:.1,nod:.1,jaw:.2},.32,ease.in))
      once(7,t,10.72,()=>{
        stage.shake=.7
        sparks.ring(arena.x,arena.z+4,16,glow,3)
        eruption(arena.x,arena.z+4.2,5,20,1.8)
        pose.rest(.9)
      })
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      duelist.fight(dt)
      season(dt)
      for(const b of [...buds]) {
        b.age+=dt
        b.mesh.scale.setScalar(mix(b.mesh.scale.x,.2+.8*Math.min(1,b.age*2)+.28*smooth(b.age,6,10)+.05*sin(b.age*(4+b.age)),1-Math.exp(-dt*12)))
        if(b.age>10.5) wilt(b,true)
      }
      // Beine und Rumpf sind fest, zwischen den Beinen darf man stehen.
      for(const f of body.steps.feet) if(f.at.y<arena.y+.8) block(player,f.at.x,f.at.z,.85,arena.y+4)
      budHide.heat.value=1+.3*sin(dt)
      if(view.phase>1 && Math.random()<dt*5) {
        rig.at(Math.random()<.5?'crownL':'crownR',at,0,1,0)
        sparks.burst('leaf',at.x,at.y,at.z,1,{color:view.phase>2?0xe2502a:0xe0a52e,speed:1.4,radius:2,size:.5,life:3.4,gravity:.9,drag:2})
      }
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0;roared=false
        for(const b of [...buds]) wilt(b,false)
        const d=turn(0,body.yaw)
        scene=[
          {at:0,from:[6.5,2,11],to:[5.2,2.6,9.6],look:[0,6,2],lookTo:[0,8,3],fov:50,blend:.35},
          {at:1.7,from:[-1.5,1.6,10],to:[-.6,3.4,11.6],look:[0,10,3],lookTo:[0,9.6,3],fov:56}]
        bow=d
        camera.reset()
        pose.rest(.25)
        pose.to({drop:.5,neck:.8,nod:.4,shiver:1},.45,ease.out)
      }
      if(t>900) {
        pose.set(still)
        hide.heat.value=1
        hide.season.value.copy(autumn.copy(leafs[phase-1]))
        settle(0)
        duelist.next(phase===2?'call':'rings')
        return true
      }
      // Die Fahrt dreht sich mit dem Boss und beginnt an seinem Platz.
      const follow=scene.map(s=>({...s}))
      const shift=(p:Point):Point=>[p[0]+(pos.x-arena.x)*cos(bow)-(pos.z-arena.z)*sin(bow),p[1],p[2]+(pos.x-arena.x)*sin(bow)+(pos.z-arena.z)*cos(bow)]
      for(const s of follow) {s.from=shift(s.from);if(s.to) s.to=shift(s.to);s.look=shift(s.look);if(s.lookTo) s.lookTo=shift(s.lookTo)}
      camera.play(t,follow,4,bow)
      hide.heat.value=1+1.5*smooth(t,.5,1.8)*(1-smooth(t,3,3.9))
      once(0,t,.5,()=>c.say(phase===2?lines.bloom:lines.wither))
      if(t>1.4) season(dt*2.6)
      if(!roared && t>1.9) {
        roared=true
        pose.to({drop:0,rear:.6,neck:-.5,nod:-.65,jaw:1,shiver:.2},.4,ease.out)
        roar(1.6)
        for(const k of ['crownL','crownR']) {
          rig.at(k,at)
          sparks.burst('leaf',at.x,at.y+1,at.z,60,{color:phase===2?0xffb52e:0xff4a2a,blend:phase===2?0xe8d24a:0xb01f2c,speed:10,up:2,radius:2,size:.55,life:3,gravity:1.2,drag:1.3})
        }
      }
      once(1,t,3.2,()=>{pose.to({rear:0,pitch:.12},.25,ease.in)})
      once(2,t,3.45,()=>{stage.shake=.6;pose.rest(.5);sparks.ring(pos.x,pos.z,14,glow,3);eruption(...ahead(4).toArray().filter((_,i)=>i!==1) as [number,number],4,14,1.7)})
      settle(dt)
      if(t<4) return false
      duelist.next(phase===2?'call':'rings')
      return true
    },
    outro(t,dt) {
      if(t<=dt || cue===99) {
        cue=0
        camera.reset()
        bow=body.yaw
        pose.to({shiver:0},.5)
        stage.mood.strength=.5
      }
      if(t>900) return true
      const shift=(p:Point):Point=>[p[0]+(pos.x-arena.x)*cos(bow)-(pos.z-arena.z)*sin(bow),p[1],p[2]+(pos.x-arena.x)*sin(bow)+(pos.z-arena.z)*cos(bow)]
      camera.play(t,[
        {at:0,from:shift([3.6,2.2,10.5]),to:shift([2.4,2.6,9.2]),look:shift([0,3.6,3]),lookTo:shift([0,4.4,3]),fov:42},
        {at:4.2,from:shift([-6,1.3,12]),to:shift([-7.5,2.6,14.5]),look:shift([0,5,2]),lookTo:shift([0,6.4,1]),fov:46},
        {at:8.6,from:shift([0,3,13]),to:shift([0,8,21]),look:shift([0,4.5,2]),lookTo:shift([0,8.5,0]),fov:48}
      ],13,bow)
      rig.at('chest',at,0,.2,2.2)
      once(0,t,.15,()=>{
        sparks.ring(at.x,at.z,12,0xeafff4,3.4,at.y)
        sparks.burst('shard',at.x,at.y,at.z,60,{color:0xd8fff0,blend:glow,speed:15,size:.6,life:1.1,gravity:2})
        pose.to({drop:.86,fold:.75,neck:.5,nod:.2,jaw:0,pitch:.04},1.6)
      })
      if(t>1 && t<4.4) sparks.burst('glow',at.x,at.y+smooth(t,1,4)*3.4,at.z+.4,1,{color:0xd8fff0,speed:.5,size:1.5,life:.5})
      // Das Laub kehrt in den Frühling zurück.
      if(t>2.2) {autumn.lerp(leafs[0],1-Math.exp(-dt*1.3));hide.season.value.copy(autumn)}
      hide.heat.value=.3+.7*smooth(t,3,5.5)
      stage.mood.dark=.25*(1-smooth(t,2,6))
      once(1,t,4.3,()=>{pose.to({neck:.82,nod:.15,fold:1,drop:1},2.4);c.say(lines.free)})
      if(t>4.5 && t<11 && Math.random()<dt*16) sparks.burst('leaf',pos.x+(Math.random()-.5)*16,arena.y+10,pos.z+(Math.random()-.5)*16,1,{color:0xffc6dd,blend:0xd9f08a,speed:.8,size:.42,life:5,gravity:.7,drag:2})
      once(2,t,8.7,()=>{pose.to({neck:-.05,nod:-.05},2.2);sparks.ring(pos.x,pos.z,18,0xb9ffd5,2)})
      // Er geht in den Wald zurück, aus dem er gemacht ist.
      const fade=smooth(t,9.6,12.6)
      hide.gone.value=fade*1.02
      hide.edge.value.set(0xd9ff9a)
      if(fade>0 && fade<1) for(let i=0;i<2;i++) sparks.burst('leaf',pos.x+(Math.random()-.5)*6,arena.y+2+Math.random()*9,pos.z+(Math.random()-.5)*8,1,{color:0xe6ffb0,blend:0x7fc24a,up:3,speed:1.5,size:.5,life:2.6,gravity:-1,drag:.6})
      settle(dt)
      return t>=13
    },
    dispose() {
      for(const b of [...buds]) {c.battle.targets.delete(b);c.scene.remove(b.mesh)}
      budGeometry.dispose();budHide.material.dispose()
      roots.dispose()
      rig.dispose()
    }
  }
}

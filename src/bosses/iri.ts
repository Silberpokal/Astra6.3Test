import * as T from 'three/webgpu'
import { cameraPosition, dot, normalWorld, positionWorld, sin as wave, vec3 } from 'three/tsl'
import { regions, stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import { clock } from '../weather'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait } from './shared-duel'
import { grain, Sculpt, skin, type Rig } from './shared-sculpt'

const {sin,cos,PI}=Math
/** Fallende Flanke: 0 über `high`, 1 unter `low`. */
const fall=(x:number,high:number,low:number)=>1-smooth(x,low,high)
const night=0x17123f,dusk=0x3a2f86,rose=0xff9edb,gold=0xe8b45c,pale=0xfff0cc,pearl=0xf1e6ff,mint=0xbfffe6
const globe=1.75,bands=[2.95,3.85,4.8] as const

/** Das Himmelsauge: Augapfel aus Perlmutt, Lider aus Lack, drei Sternreifen, sechs Schwingen aus Nacht. Ursprung ist die Augenmitte. */
export function iriModel(parent:T.Object3D):Rig {
  const s=new Sculpt(),rng=random(44)
  s.bone('core',null,[0,0,0]).bone('gaze','core',[0,0,0]).bone('eye','gaze',[0,0,0]).bone('pupil','eye',[0,0,globe]).bone('splinters','pupil',[0,0,globe+.1])
    .bone('lidU','gaze',[0,0,0]).bone('lidD','gaze',[0,0,0]).bone('halo','core',[0,0,-1.6]).bone('ring0','core',[0,0,0]).bone('ring1','core',[0,0,0]).bone('ring2','core',[0,0,0])
    .bone('tail0','core',[0,-1.4,-.5]).bone('tail1','tail0',[0,-2.5,-.6]).bone('tail2','tail1',[0,-3.6,-.6]).bone('tail3','tail2',[0,-4.6,-.5])
  // Schwingenpaare: Mitte, oben, unten
  const arms:readonly (readonly [Point,Point,Point])[]=[[[1,.5,-1.5],[4.9,2.2,-2],[8.1,2.9,-2.3]],[[.8,1.2,-1.7],[2.9,4.6,-2.2],[4.7,7.2,-2.6]],[[.8,-.7,-1.6],[3,-2.4,-2],[5.1,-3.3,-2.3]]]
  for(const q of [-1,1]) for(const [j,[root,elbow]] of arms.entries()) {
    const k=`wing${q<0?'L':'R'}${j}`
    s.bone(k,'core',[root[0]*q,root[1],root[2]]).bone(`${k}b`,k,[elbow[0]*q,elbow[1],elbow[2]])
  }
  // Auge: Ringe um die Blickachse, damit Iris und Rand scharf bleiben
  const angles=[PI,2.8,2.45,2.1,1.8,1.5,1.25,1.05,.92,.82,.76,.71,.66,.6,.54,.48,.42,.36,.31,.27,.2,.1,0]
  const iris=(t:number,a:number,x:number,y:number,z:number)=>{
    const r=Math.hypot(x,y)/globe
    if(z<0 || r>.69) {
      const vein=fall(Math.abs(sin(a*9+grain(x*2.4,y*2.4,z*2.4)*9)),.16,0)*smooth(r,.66,.9)
      return paint(paint(pearl,0xb9a2f2,grain(x*1.6,y*1.6,z*1.6)*.9),gold,vein*.55)
    }
    if(r>.63) return paint(0x120c33,0x2a1c66,.5+.5*sin(a*40))
    const u=(r-.27)/.36,ray=.5+.5*sin(a*31+sin(a*7)*2.2+u*3)
    return paint(paint(paint(0xffd98a,0xff7fc8,smooth(u,0,.42)),paint(0x6a4be0,0x37c8d8,ray),smooth(u,.34,.95)),0xffffff,.42*ray**4)
  }
  s.tube(angles.map((a):Point=>[0,0,cos(a)*globe]),angles.map(a=>Math.max(.01,sin(a)*globe)),{bones:'eye',sides:72,per:2,color:iris,glow:t=>t>.42?.62*smooth(t,.42,.52):.03})
  s.tube(Array.from({length:33},(_,i):Point=>{const a=i*tau/32;return [sin(a)*globe*.655,cos(a)*globe*.655,globe*.765]}),.045,{bones:'eye',sides:7,per:3,color:gold,glow:.8})
  s.ball([0,0,globe*.965],[.5,.5,.1],{bones:'pupil',color:0x05030f,detail:18})
  s.tube(Array.from({length:25},(_,i):Point=>{const a=i*tau/24;return [sin(a)*.5,cos(a)*.5,globe*.985]}),.03,{bones:'pupil',sides:6,per:3,color:pale,glow:1.7})
  // Das Herz: ein großer Splitter in der Pupille, neun kleine kreisen darum.
  s.shard([0,-.3,globe+.03],[0,.36,globe+.13],.15,{bones:'pupil',color:mint,glow:3,sides:7,waist:.5})
  for(let i=0;i<9;i++) {
    const a=i*tau/9,c=paint(regions[i<4?i:i+1].color,0xffffff,.25)
    s.shard([sin(a)*.26,cos(a)*.26,globe+.09],[sin(a)*.42,cos(a)*.42,globe+.12],.04,{bones:'splinters',color:c,glow:2.6,sides:5,waist:.45})
  }
  // Lider: zwei Kuppeln, die sich über die Querachse schließen, mit goldenen Rippen und Strahlenwimpern
  const lid=globe*1.075
  for(const f of [1,-1]) {
    const bone=f>0?'lidU':'lidD',arc=[.0,.12,.3,.5,.72,.95,1.2,1.42,PI/2]
    s.tube(arc.map((a):Point=>[0,f*sin(a)*lid,0]),arc.map(a=>Math.max(.01,cos(a)*lid)),{bones:bone,sides:60,per:3,up:[0,0,1],
      color:(t,a,x,y,z)=>{const n=grain(x*1.5,y*1.5,z*1.5),line=fall(Math.abs(sin(a*12+t*3)),.09,.02)+fall(Math.abs(sin(t*15)),.1,.03);return paint(paint(0x2a1f66,0x120d38,n),gold,Math.min(1,line)*.85)},glow:.05})
    s.tube(Array.from({length:41},(_,i):Point=>{const a=i*tau/40;return [sin(a)*lid*1.008,f*.02,cos(a)*lid*1.008]}),.075,{bones:bone,sides:9,per:2,color:(t,a)=>paint(gold,pale,.5+.5*sin(a*2+t*200)),glow:.12})
    const n=f>0?21:15
    for(let i=0;i<n;i++) {
      const a=(i/(n-1)-.5)*2.7,l=(f>0?1.5:.85)*(.62+.38*cos(a))*(i%2?.72:1),b:Point=[sin(a)*lid*1.02,f*.03,cos(a)*lid*1.02]
      s.blade(b,[b[0]+sin(a)*l*.9,f*l*.62,b[2]+cos(a)*l*.42],.17,{bones:bone,face:[0,1,.3],bend:-.16*f,rows:6,color:t=>paint(gold,0xffe9f6,t),glow:t=>.2+.9*t*t,point:.3})
    }
    for(let i=0;i<7;i++) {const a=(i/6-.5)*2,r=lid*1.03;s.ball([sin(a)*r*.86,f*lid*.5,cos(a)*r*.86],[.07,.07,.05],{bones:bone,color:i%2?rose:pale,glow:1.3,detail:6})}
  }
  // Strahlenkranz
  for(let i=0;i<40;i++) {
    const a=i*tau/40,long=i%4===0?1.55:i%2?.55:.95,r=2.02
    s.blade([sin(a)*r,cos(a)*r,-1.65],[sin(a)*(r+long),cos(a)*(r+long),-1.95],i%4?.2:.34,{bones:'halo',face:[0,0,1],bend:.05,rows:4,color:t=>paint(gold,pale,t),glow:t=>.14+.5*t*t,point:.25})
  }
  s.tube(Array.from({length:41},(_,i):Point=>{const a=i*tau/40;return [sin(a)*2.05,cos(a)*2.05,-1.62]}),.13,{bones:'halo',sides:9,per:2,color:(t,a)=>paint(gold,0x8a5a2a,.5+.5*sin(t*250+a))})
  // Sternreifen mit Gradteilung; die zehn Steine sind die Farben der Hüter.
  let stone=0
  for(const [i,r] of bands.entries()) {
    const bone=`ring${i}`,w=[.2,.24,.28][i]
    s.tube(Array.from({length:65},(_,j):Point=>{const a=j*tau/64;return [sin(a)*r,cos(a)*r,0]}),w,{bones:bone,sides:10,per:2,up:[0,0,1],wide:.34,form:(t,a)=>Math.abs(cos(a))>.72?1.04:.9,
      color:(t,a,x,y,z)=>paint(paint(gold,0x9a6a34,.6*grain(x*2,y*2,z*2)),night,Math.abs(cos(a))<.55?.75:0),glow:.05})
    for(const f of [-1,1]) s.tube(Array.from({length:65},(_,j):Point=>{const a=j*tau/64;return [sin(a)*r,cos(a)*r,f*w*1.02]}),.045,{bones:bone,sides:6,per:2,color:pale,glow:.35})
    const n=[60,72,90][i]
    for(let j=0;j<n;j++) {
      const a=j*tau/n,long=j%6===0
      s.tube([[sin(a)*(r+.07),cos(a)*(r+.07),long?-w*.8:-w*.35],[sin(a)*(r+.07),cos(a)*(r+.07),long?w*.8:w*.35]],long?.03:.016,{bones:bone,sides:4,per:1,color:long?rose:pale,glow:long?1.5:.6})
    }
    for(let j=0;j<[4,3,3][i];j++) {
      const a=j*tau/[4,3,3][i]+i*.6,c=regions[stone++].color,p:Point=[sin(a)*r,cos(a)*r,0]
      s.ball(p,[.3,.3,.3],{bones:bone,color:(t)=>paint(c,0xffffff,.5*(1-t)),glow:1.15,detail:12})
      s.tube(Array.from({length:17},(_,k):Point=>{const b=k*tau/16;return [p[0]+sin(a)*sin(b)*.4,p[1]+cos(a)*sin(b)*.4,cos(b)*.4]}),.05,{bones:bone,sides:6,per:2,color:gold})
      for(const f of [-1,1]) s.shard([p[0]+sin(a)*.34*f,p[1]+cos(a)*.34*f,0],[p[0]+sin(a)*(f>0?1.05:.78)*f,p[1]+cos(a)*(f>0?1.05:.78)*f,0],.09,{bones:bone,color:pale,glow:.5,sides:4})
    }
  }
  // Schwingen: Federn aus Nacht, an den Spitzen Morgenrot
  for(const q of [-1,1]) for(const [j,[root,elbow,tip]] of arms.entries()) {
    const k=`wing${q<0?'L':'R'}${j}`,own=[k,`${k}b`],size=[1,.86,.72][j]
    const on=(u:number):Point=>{const f=u<.5?u*2:u*2-1,a=u<.5?root:elbow,b=u<.5?elbow:tip;return [mix(a[0],b[0],f)*q,mix(a[1],b[1],f)+.35*sin(u*PI),mix(a[2],b[2],f)]}
    s.tube([on(0),on(.25),on(.5),on(.78),on(1)],[.3,.27,.22,.14,.03].map(v=>v*size),{bones:own,sides:12,per:6,color:(t,a)=>paint(night,gold,smooth(sin(t*70),.6,1)*.7),glow:.04})
    const dx=tip[0]-root[0],dy=tip[1]-root[1],l=Math.hypot(dx,dy),d:Point=[dx/l*q,dy/l,0],n:Point=[q*dy/l,-dx/l,0]
    for(const [layer,count,reach,width] of [[0,20,3.5,.62],[1,18,2.2,.54],[2,17,1.2,.44]] as const) for(let i=0;i<count;i++) {
      const u=(i+.4)/count,p=on(u),m=u**1.7*.95,len=reach*size*(.62+.5*sin(u*PI*.86))*(layer?1:.86+.5*u),z=.09*layer
      const v=new T.Vector3(mix(n[0],d[0],m),mix(n[1],d[1],m),-.12+.05*layer).normalize()
      const tone=paint(night,layer===1?0x33277a:0x241b5c,rng())
      s.blade([p[0],p[1],p[2]+z],[p[0]+v.x*len,p[1]+v.y*len,p[2]+z+v.z*len],width*size,{bones:own,face:[0,0,1],bend:.05,rows:8,point:.62,
        color:(t,c)=>paint(paint(tone,dusk,Math.abs(c)*.6+.25*t),layer===2?gold:paint(rose,0xffe2b0,rng()*.4),smooth(t,layer===2?.72:.66,1)*.95),
        glow:t=>.05+.85*smooth(t,.7,1),flutter:t=>.0215+t*t*.1})
    }
    // Sterne im Gefieder
    for(let i=0;i<22;i++) {
      const u=rng(),p=on(u),m=u**1.7*.95,far=rng()*2.3*size,z=p[2]+.24,x=p[0]+mix(n[0],d[0],m)*far,y=p[1]+mix(n[1],d[1],m)*far,r=.035+rng()**3*.09
      s.shard([x,y-r*1.6,z],[x,y+r*1.6,z],r*.55,{bones:own,color:rng()<.4?rose:0xffffff,glow:2.4,sides:4,waist:.5})
      s.shard([x-r*1.6,y,z],[x+r*1.6,y,z],r*.4,{bones:own,color:0xffffff,glow:2,sides:4,waist:.5})
    }
  }
  // Schleppe und Pendel
  const chain=['tail0','tail1','tail2','tail3'] as const
  for(let i=0;i<46;i++) {
    const a=i*2.4,r=.25+.5*rng(),l=2.4+rng()*1.7
    s.blade([sin(a)*r,-1.35-rng()*.3,-.5+cos(a)*r*.6],[sin(a)*r*2.1,-1.6-l,-.6+cos(a)*r*1.3],.42,{bones:chain,face:[sin(a),0,cos(a)],bend:.09,rows:9,point:.5,
      color:(t,c)=>paint(paint(night,dusk,Math.abs(c)*.6+rng()*.12),i%5?rose:pale,smooth(t,.7,1)),glow:t=>.8*smooth(t,.74,1),flutter:t=>.0215+t*t*.16})
  }
  for(let i=0;i<13;i++) s.ball([0,-1.7-i*.215,-.2],[.085,.1,.085],{bones:chain,color:i%3?gold:pale,glow:i%3?.05:.7,detail:7})
  s.ball([0,-4.62,-.2],[.3,.42,.3],{bones:'tail3',color:t=>paint(pale,gold,t),glow:.25,detail:14,form:(x,y)=>y>0?1-.45*y:1})
  s.shard([0,-5,-.2],[0,-5.75,-.2],.13,{bones:'tail3',color:mint,glow:2,sides:6,waist:.25})
  for(const f of [-1,1]) s.tube(Array.from({length:13},(_,i):Point=>{const a=(i/12-.5)*2.6;return [f*(.36+.34*cos(a)),-4.55+sin(a)*.62,-.2]}),[...Array(13).keys()].map(i=>.012+.05*sin(i/12*PI)),{bones:'tail3',sides:7,per:3,color:gold,glow:.1})
  return s.rig(parent,skin({scale:.34,relief:.07,rim:0xffb8ea,rimPower:2.6,gloss:.3,shine:52,contrast:.5}))
}

const still={h:5.5,lid:.62,gap:0,pupil:1,spin:1,flap:1,spread:1,sweep:0,lean:0,tilt:0,shiver:0,halo:1,upper:0,lower:0,rings:1,lids:1,down:0}
function iriBody(parent:T.Object3D,ground:number) {
  const rig=iriModel(parent),{root}=rig,pose=rein(still)
  const spin=[0,0,0],lag=[0,0,0,0],axis=[new T.Vector3(.35,1,.1),new T.Vector3(1,.25,.3),new T.Vector3(-.5,1,.55)].map(v=>v.normalize())
  const q=new T.Quaternion(),base=new T.Quaternion(),flat=new T.Quaternion(),euler=new T.Euler(),before=new T.Vector3()
  let yaw=0,breath=0,last=0,twist=0,speed=0,look=.3,aside=0,beat=0,blink=1.6,shut=0
  return {rig,root,pose,
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    /** Ziel des Blicks, relativ zum Leib. */
    look(down:number,side:number,dt:number) {look=mix(look,down,1-Math.exp(-dt*6));aside=mix(aside,side,1-Math.exp(-dt*7))},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*1.15)
      if(dt>0) {
        twist=mix(twist,clamp(turn(last,yaw)/dt,-3,3),1-Math.exp(-dt*5))
        speed=mix(speed,Math.min(20,Math.hypot(root.position.x-before.x,root.position.z-before.z)/dt),1-Math.exp(-dt*5))
      }
      before.copy(root.position);last=yaw
      root.position.y=ground+v.h+.22*air*(1-v.down)
      root.rotation.set(0,yaw,0)
      rig.reset()
      rig.get('core').rotation.set(v.lean+Math.min(.22,speed*.02),0,v.tilt-twist*.07+sin(breath*47)*.012*v.shiver)
      rig.get('gaze').rotation.set(look*.55,aside*.4,0,'YXZ')
      rig.get('eye').rotation.set(look*.5+.03*sin(breath*3.7)*v.shiver,aside*.6+.02*sin(breath*.9),0,'YXZ')
      rig.get('pupil').scale.set(v.pupil,v.pupil,1)
      rig.get('splinters').rotation.z=breath*.8*v.spin
      // Ein Lidschlag ab und zu, sonst wirkt das Auge wie Glas.
      if((blink-=dt)<0) {blink=2.4+Math.random()*3.4;shut=1}
      shut=Math.max(0,shut-dt*4.5)
      const lid=v.lid*(1-Math.sin(shut*PI)*.9)
      rig.get('lidU').rotation.x=-1.22*lid;rig.get('lidD').rotation.x=.92*lid
      for(const k of ['lidU','lidD']) rig.get(k).scale.setScalar(Math.max(.001,v.lids))
      const halo=rig.get('halo')
      halo.rotation.z=breath*.09;halo.scale.setScalar(v.halo*(1+.025*sin(breath*2.1)))
      for(let i=0;i<3;i++) {
        const ring=rig.get(`ring${i}`)
        spin[i]+=dt*[.62,-.48,.36][i]*v.spin
        base.setFromAxisAngle(axis[i],spin[i]+i*1.3)
        // Offen: alle Reifen liegen in einer Ebene um das Auge, der Weg ist frei.
        flat.setFromEuler(euler.set(0,0,spin[i]*.6))
        ring.quaternion.copy(q.slerpQuaternions(base,flat,smooth(v.gap,0,1)))
        ring.scale.setScalar(Math.max(.001,v.rings*(1+v.gap*.1)))
      }
      beat+=dt*(1.7+speed*.12)*v.flap
      for(const s of [-1,1]) for(let j=0;j<3;j++) {
        const k=`wing${s<0?'L':'R'}${j}`,w=rig.get(k),o=rig.get(`${k}b`),flap=sin(beat-j*.55),late=sin(beat-j*.55-.9)
        const size=j===0?1:j===1?v.upper:v.lower,fold=1-v.spread
        w.scale.setScalar(Math.max(.001,size))
        // Schlag nach vorn (`sweep`), Falten vor das Auge (`spread` 0)
        w.rotation.set(0,s*(-fold*1.05-v.sweep*.95+.12*late+.05*j)-twist*.05,s*(.16*flap*(j===2?-.7:1)-.3*v.down*(j===1?1.4:1)-fold*.12-v.sweep*.1),'YXZ')
        o.rotation.set(0,s*(-fold*1.25-v.sweep*.5+.14*late),s*(.2*late*(j===2?-.7:1)-.34*v.down))
      }
      for(let i=0;i<4;i++) {
        lag[i]=mix(lag[i],i?lag[i-1]:clamp(-twist*.12,-.4,.4),1-Math.exp(-dt*(7-i*1.2)))
        rig.get(`tail${i}`).rotation.set(.05*sin(breath*1.5-i*.9)+speed*.022+v.down*(i?.25:.7),0,lag[i]+.06*sin(breath*1.1-i*.7))
      }
      rig.hide.flash.value=Math.max(0,rig.hide.flash.value-dt*5)
    }}
}

// ------------------------------------------------------------------ Sternbilder
type Figure={points:readonly Point[],lines:readonly (readonly [number,number])[]}
/** Was die anderen Hüter waren, aus Licht nachgezeichnet. +z ist vorn. */
const figures={
  blade:{points:[[0,0,-2.4],[0,0,0],[.9,0,.1],[-.9,0,.1],[0,.45,.2],[0,.55,4],[0,1.05,7.6],[0,1.95,11],[0,-.4,.2],[0,-.3,4],[0,.25,7.6]],
    lines:[[0,1],[2,1],[1,3],[4,5],[5,6],[6,7],[8,9],[9,10],[10,7],[4,8],[5,9],[6,10]]},
  hammer:{points:[[0,0,0],[0,3,0],[0,5.4,0],[-1.7,5.4,-1.1],[1.7,5.4,-1.1],[1.7,5.4,1.1],[-1.7,5.4,1.1],[-1.7,7.6,-1.1],[1.7,7.6,-1.1],[1.7,7.6,1.1],[-1.7,7.6,1.1]],
    lines:[[0,1],[1,2],[3,4],[4,5],[5,6],[6,3],[7,8],[8,9],[9,10],[10,7],[3,7],[4,8],[5,9],[6,10],[2,3],[2,5]]},
  crane:{points:[[0,0,-1.8],[0,.2,.6],[0,.9,2.2],[0,1.5,3.3],[0,1.2,5],[1.6,.7,.8],[4,1.7,.2],[7,.7,-1.6],[3.6,-.1,-1.7],[-1.6,.7,.8],[-4,1.7,.2],[-7,.7,-1.6],[-3.6,-.1,-1.7],[.9,0,-5],[-.9,0,-5],[0,.2,-6]],
    lines:[[4,3],[3,2],[2,1],[1,0],[1,5],[5,6],[6,7],[7,8],[8,0],[1,9],[9,10],[10,11],[11,12],[12,0],[0,13],[0,14],[0,15]]},
  stag:{points:[[0,0,1.6],[.8,1,.4],[-.8,1,.4],[1.2,2,0],[2.6,3.1,0],[4.4,3.6,.2],[5.6,5,0],[3.4,5,0],[2.2,4.9,.2],[-1.2,2,0],[-2.6,3.1,0],[-4.4,3.6,.2],[-5.6,5,0],[-3.4,5,0],[-2.2,4.9,.2]],
    lines:[[0,1],[0,2],[1,2],[1,3],[3,4],[4,5],[5,6],[4,7],[3,8],[2,9],[9,10],[10,11],[11,12],[10,13],[9,14]]},
  /** Ein kleiner Drache mit zu großen Ohren. */
  momo:{points:[[-3.4,.4,0],[-2.4,-.4,0],[-1.2,-.3,0],[-.2,.5,0],[.9,.8,0],[1.7,1.7,0],[2.7,2.1,0],[3.5,1.6,0],[2.5,1.1,0],[1.5,2.9,0],[2.5,3.1,0],[.1,2.2,0],[-1.2,2.6,0],[.8,-.4,0],[-1,-1.3,0]],
    lines:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,4],[5,9],[6,10],[3,11],[11,12],[12,2],[4,13],[2,14]]}
} satisfies Record<string,Figure>
type Slot={figure:Figure,x:number,y:number,z:number,yaw:number,pitch:number,roll:number,size:number,drawn:number,rate:number,glow:number,want:number,tone:number}
type Thread={x:number,z:number,u:number,w:number,age:number,delay:number,glow:number,hit:number}

/** Alle Linien und Sterne sind gestreckte Oktaeder in einem Zeichenvorgang. */
function heavens(scene:T.Scene,ground:number) {
  const cap=330,m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending})
  const core=dot(normalWorld,cameraPosition.sub(positionWorld).normalize()).abs()
  m.colorNode=vec3(core.mul(1.5).add(.55)).mul(wave(clock.mul(7).add(positionWorld.x.mul(2)).add(positionWorld.z)).mul(.16).add(.9))
  const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1,0),m,cap)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const tint=new T.Color(),paintbox=new T.Color(),pen=new T.Object3D(),turnTo=new T.Matrix4(),e=new T.Euler(0,0,0,'YXZ'),a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<cap;i++) mesh.setColorAt(i,tint.set(0))
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=3
  scene.add(mesh)
  const slots:Slot[]=Array.from({length:5},()=>({figure:figures.blade,x:0,y:0,z:0,yaw:0,pitch:0,roll:0,size:1,drawn:0,rate:3,glow:0,want:0,tone:rose}))
  const net:Thread[]=Array.from({length:22},()=>({x:0,z:0,u:0,w:0,age:9,delay:1,glow:0,hit:0}))
  const ray={from:new T.Vector3(),to:new T.Vector3(),power:0,want:0}
  let n=0
  function put(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:T.Color,power:number) {
    if(n>=cap) return
    pen.position.set(x,y,z)
    pen.scale.set(sx,sy,sz)
    pen.updateMatrix()
    mesh.setMatrixAt(n,pen.matrix)
    mesh.setColorAt(n++,tint.copy(color).multiplyScalar(power))
  }
  function line(p:T.Vector3,q:T.Vector3,wide:number,color:T.Color,power:number,part=1) {
    const x=mix(p.x,q.x,part),y=mix(p.y,q.y,part),z=mix(p.z,q.z,part)
    pen.position.copy(p)
    pen.lookAt(x,y,z)
    put((p.x+x)/2,(p.y+y)/2,(p.z+z)/2,wide,wide,Math.hypot(x-p.x,y-p.y,z-p.z)/2+wide,color,power)
  }
  const star=(p:T.Vector3,size:number,color:T.Color,power:number)=>{pen.rotation.set(0,clock.value*1.4,0);put(p.x,p.y,p.z,size*.55,size,size*.55,color,power)}
  return {slots,net,ray,
    draw(i:number,name:keyof typeof figures,o:Partial<Slot>) {Object.assign(slots[i],{pitch:0,roll:0,yaw:0,size:1,rate:3,tone:rose,...o,figure:figures[name],drawn:0,glow:0,want:1})},
    fade(i:number) {slots[i].want=0},
    thread(i:number,x:number,z:number,u:number,w:number,delay:number) {Object.assign(net[i],{x,z,u,w,delay,age:0,glow:0,hit:0})},
    clear() {for(const s of slots) s.want=0;for(const t of net) t.age=99;ray.want=0},
    update(dt:number) {
      n=0
      pen.rotation.set(0,0,0)
      for(const s of slots) {
        s.glow=mix(s.glow,s.want,1-Math.exp(-dt*(s.want>s.glow?14:9)))
        if(!s.want && s.glow<.02) {s.glow=0;continue}
        s.drawn=Math.min(1,s.drawn+dt*s.rate)
        paintbox.set(s.tone)
        turnTo.makeRotationFromEuler(e.set(s.pitch,s.yaw,s.roll)).scale(a.set(s.size,s.size,s.size)).setPosition(s.x,s.y,s.z)
        const all=s.figure.lines.length,k=s.drawn*all
        s.figure.lines.forEach(([i,j],at)=>{
          if(at>k) return
          a.set(...s.figure.points[i]).applyMatrix4(turnTo);b.set(...s.figure.points[j]).applyMatrix4(turnTo)
          const part=Math.min(1,k-at)
          line(a,b,.085*s.size,paintbox,s.glow*2.2,part)
          line(a,b,.3*s.size,paintbox,s.glow*.34,part)
          star(b,.46*s.size,paintbox,s.glow*3.4*part)
          if(!at) star(a,.46*s.size,paintbox,s.glow*3.4)
        })
      }
      paintbox.set(rose)
      for(const t of net) {
        t.age+=dt
        const over=t.age-t.delay
        if(over>.55) continue
        const part=Math.min(1,t.age/Math.min(.28,t.delay*.5)),flash=over>0?3.4*(1-over/.55):.75+.6*(t.age/t.delay)
        a.set(t.x,ground+.3+(over>0?.25:0),t.z);b.set(t.u,ground+.3+(over>0?.25:0),t.w)
        line(a,b,over>0?.16*(1-over):.05,paintbox,flash,part)
        star(a,over>0?.5:.26,paintbox,flash*1.8);if(part>=1) star(b,over>0?.5:.26,paintbox,flash*1.8)
      }
      ray.power=mix(ray.power,ray.want,1-Math.exp(-dt*(ray.want>ray.power?22:10)))
      if(ray.power>.02) {
        paintbox.set(0xff5a78)
        line(ray.from,ray.to,.62*ray.power,paintbox,.8*ray.power)
        paintbox.set(0xffe6f4)
        line(ray.from,ray.to,.24*ray.power,paintbox,2.6*ray.power)
      }
      mesh.count=n
      mesh.visible=n>0
      if(n) mesh.instanceMatrix.needsUpdate=mesh.instanceColor!.needsUpdate=true
    },
    dispose() {scene.remove(mesh);mesh.geometry.dispose();mesh.dispose();m.dispose()}}
}

const lines={
  wake:'Fürchtet euch nicht. Es fehlt nur noch der Kleine.',
  name:'Der Kleine heißt Momo. Und er fehlt niemandem außer mir.',
  hint:'Die Reifen gehen auf. Jetzt!',
  dream:'Ich trage, was die Hüter träumen. Sieh hin.',
  whole:'Ein ganzes Herz irrt nicht.',
  mine:'Meins ist oft genug gebrochen. Es schlägt noch.',
  show:'Dann zeig es mir.',
  fell:'Mach das Auge zu. Nur kurz.',
  stars:'So viele Sterne. Ich habe nie einen gefragt.',
  sleep:'Nimm es, Botin. Ich bin sehr müde.',
  watch:'Schlaf. Ich pass auf.'
}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const body=iriBody(c.scene,arena.y),{rig,root,pose}=body,hide=rig.hide
  const sky=heavens(c.scene,arena.y)
  /** Fußpunkt unter dem Auge: hier trifft Nami, auch wenn es schwebt. */
  const pos=new T.Vector3(arena.x,arena.y,arena.z)
  const at=new T.Vector3(),w=new T.Vector3(),site={x:arena.x,y:arena.y,z:arena.z}
  const camera=film(site)
  const tints=[new T.Color(1,1,1),new T.Color(1.15,1,1.45),new T.Color(1.7,.85,1.05),new T.Color(.8,1.7,1.75)],tint=new T.Color(1,1,1)
  const spots=Array.from({length:9},()=>({x:0,z:0}))
  let bare=0,hinted=false,cue=0,heading=0,veil=0,haste=2,vx=0,vz=0,side=1,drift=0,stare=true

  // ---------------------------------------------------------------- Helfer
  function inside(p:{x:number,z:number},r:number) {
    const x=p.x-arena.x,z=p.z-arena.z,d=Math.hypot(x,z)
    if(d>r) {p.x=arena.x+x*r/d;p.z=arena.z+z*r/d}
  }
  function face(goal:number,rate:number,dt:number) {
    const d=turn(body.yaw,goal)
    body.yaw+=clamp(d,-rate*dt,rate*dt)
    return Math.abs(d)
  }
  /** Schweben hat Masse: Tempo läuft weich an und aus. */
  function drive(x:number,z:number,dt:number,grip=2.2) {
    const k=1-Math.exp(-dt*grip)
    vx=mix(vx,x,k);vz=mix(vz,z,k)
    pos.x+=vx*dt;pos.z+=vz*dt
    inside(pos,15)
  }
  const near=()=>Math.hypot(player.x-pos.x,player.z-pos.z)
  /** Die Reifen öffnen sich für `seconds`. */
  function lay(seconds:number) {
    if(bare<=0) {
      rig.at('eye',at,0,0,globe)
      sparks.ring(pos.x,pos.z,7,pale,2.6)
      sparks.burst('shard',at.x,at.y,at.z,18,{color:gold,blend:pale,speed:8,up:2,size:.4,life:.7})
      if(!hinted) {hinted=true;c.say(lines.hint,'Nami')}
    }
    bare=Math.max(bare,seconds)
  }
  const met=(part:number)=>(r:string)=>{
    if(r!=='parry') return
    duelist.shake(part)
    c.slow(.3,.16)
    lay(2.6)
  }
  function column(x:number,z:number,color:number,n=10) {
    for(let i=0;i<n;i++) sparks.burst('glow',x+(Math.random()-.5)*.8,arena.y+i*1.1,z+(Math.random()-.5)*.8,1,{color,speed:.4,up:3,size:1.7-.09*i,life:.45})
    sparks.burst('shard',x,arena.y+.2,z,14,{color,blend:0xffffff,speed:6,up:8,size:.5,life:.7,gravity:12})
  }
  function* rest(seconds:number,open=true):Play {
    if(open) lay(seconds+.3)
    pose.to({h:open?3.3:4.6,sweep:0,spread:1,lean:.12,flap:.6,lid:open?.8:.62},.55)
    yield* wait(seconds,(u,dt)=>{drive(0,0,dt);face(angleTo(pos,player),.8,dt)})
    pose.to({h:5.5,lean:0,flap:1,lid:.62},.7)
    yield* wait(.25,(u,dt)=>drive(0,0,dt))
  }

  // ---------------------------------------------------------------- Angriffe
  /** Schwingen schlagen vor dem Auge zusammen. Antwort auf alle, die nur drunterstehen. */
  function* beat():Play {
    const n=view.phase>2?2:1
    for(let i=0;i<n;i++) {
      const delay=i?.7:1
      duelist.tell('Schwingenschlag',delay)
      pose.to({spread:1,sweep:-.75,lean:-.22,h:6.1,lid:1},delay*.7,ease.out)
      h.circle(pos.x,pos.z,7.2,{delay,damage:16,push:12,color:rose,quiet:true,touched:met(.2),struck:()=>{
        stage.shake=Math.max(stage.shake,.35)
        sparks.ring(pos.x,pos.z,11,rose,2.8)
        sparks.burst('dust',pos.x,arena.y+.4,pos.z,26,{color:0x5a4a86,blend:rose,radius:3,rim:true,speed:9,up:1.4,size:2.4,life:.9,gravity:0})
        sparks.burst('leaf',pos.x,arena.y+4,pos.z,20,{color:0x2a1f66,blend:rose,radius:3,speed:7,up:1,size:.7,life:2,gravity:1.6})
      }})
      yield* wait(delay-.1,(u,dt)=>drive(0,0,dt))
      pose.to({sweep:1.1,lean:.28,h:4.2},.14,ease.in)
      yield* wait(.34)
    }
    pose.to({sweep:0,lean:0},.5)
    yield* rest(1.1)
  }
  /** Die Klinge der Schatten: ein Schwert aus Sternen fegt über den Platz. */
  function* blade():Play {
    const n=view.phase===4?4:view.phase>1?3:2
    for(let i=0;i<n;i++) {
      const delay=i?(view.phase>3?.52:.64):1.15,s=side=-side
      duelist.tell('Sternbild · Klinge',delay)
      const slot=sky.slots[0]
      if(!i) sky.draw(0,'blade',{x:pos.x,y:arena.y+2.6,z:pos.z,yaw:body.yaw+s*1.7,roll:s*PI/2,size:1.08,rate:2.2,tone:0xd98bff})
      pose.to({tilt:s*.22,h:5,sweep:-.2},delay*.6)
      const from=slot.yaw
      yield* wait(delay*.42,(u,dt)=>{face(angleTo(pos,player),2.6,dt);if(near()>9) drive(sin(body.yaw)*5,cos(body.yaw)*5,dt);slot.x=pos.x;slot.z=pos.z;slot.yaw=from+turn(from,body.yaw+s*1.75)*ease.soft(u);slot.roll=mix(slot.roll,s*PI/2,u)})
      const yaw=body.yaw,x=pos.x,z=pos.z
      h.cone(x,z,yaw,12.4,1.12,{delay:delay*.58,hold:.14,damage:16,push:8,color:0xd98bff,quiet:true,touched:met(.17)})
      yield* wait(delay*.58-.1,(u,dt)=>{drive(0,0,dt,6);slot.x=x;slot.z=z;slot.yaw=yaw+s*(1.75+.18*ease.out(u))})
      pose.to({tilt:-s*.2,sweep:.3},.2,ease.out)
      yield* wait(.2,u=>{
        slot.yaw=yaw+s*mix(1.93,-1.75,ease.soft(u))
        for(let k=0;k<3;k++) {const r=4+k*3.6;sparks.burst('shard',x+sin(slot.yaw)*r,arena.y+1.6,z+cos(slot.yaw)*r,2,{color:0xf0c8ff,blend:rose,speed:1.6,size:.42,life:.45,gravity:2})}
      })
      stage.shake=Math.max(stage.shake,.18)
      yield* wait(.08)
    }
    sky.fade(0)
    pose.to({tilt:0,sweep:0},.4)
    yield* rest(1.25)
  }
  /** Der Hammer des Sturms, in seinem Takt: lang, kurz, kurz. */
  function* hammer():Play {
    const rhythm=view.phase>2?[1.15,.55,.55,.95,.5]:[1.25,.62,.62]
    pose.to({h:6.4,lean:-.1},.5)
    for(const [i,delay] of rhythm.entries()) {
      duelist.tell('Sternbild · Hammer',delay)
      // Der Hammer holt seitlich aus, damit ihn das Auge nicht verdeckt.
      const slot=1+i%2,aim=angleTo(pos,player),yaw=aim+(i%2?1.25:-1.25)
      at.copy(player);inside(at,23)
      const x=at.x,z=at.z
      sky.draw(slot,'hammer',{x:x-sin(yaw)*6.5,y:arena.y+.9,z:z-cos(yaw)*6.5,yaw,pitch:-.35,rate:3.4/delay,tone:0x9fb0ff})
      h.circle(x,z,4.2,{delay,damage:17,push:8,color:0x9fb0ff,quiet:true,touched:met(.19),struck:()=>{
        stage.shake=Math.max(stage.shake,.42)
        sparks.ring(x,z,8,0x9fb0ff,3)
        column(x,z,0xc6d0ff,6)
        if(view.phase>1 && i===rhythm.length-1) h.wave(x,z,4,20,1.4,{delay:.12,damage:12,color:0x9fb0ff})
      }})
      yield* wait(delay-.16,(u,dt)=>{face(aim,2,dt);drive(0,0,dt);sky.slots[slot].pitch=-.35-.35*ease.out(u)})
      yield* wait(.16,u=>{sky.slots[slot].pitch=mix(-.7,PI/2,ease.in(u))})
      sky.fade(slot)
    }
    yield* rest(1.35)
  }
  /** Der Sturz des Phönix: Kraniche aus Glut ziehen brennende Bahnen. Nur ausweichen. */
  function* crane():Play {
    const n=[1,2,3,4][view.phase-1]
    duelist.tell('Sternbild · Kranich',1.2+(n-1)*.35)
    pose.to({h:7.4,lean:-.2,lid:.9,flap:1.6},.6,ease.out)
    for(let i=0;i<n;i++) {
      const yaw=angleTo(pos,player)+(i?(i%2?1:-1)*(.7+.35*i):0),x=player.x-sin(yaw)*15,z=player.z-cos(yaw)*15,slot=1+i
      sky.draw(slot,'crane',{x,y:arena.y+9,z,yaw,pitch:.5,rate:2.4,size:.9,tone:0xff8a4a})
      h.line(x,z,yaw,30,3.8,{delay:1.2,hold:.5,damage:18,push:9,unblockable:true,quiet:true})
      yield* wait(.35,(u,dt)=>drive(0,0,dt))
      const s=sky.slots[slot]
      flights.push({s,slot,x,z,yaw,t:-.8})
    }
    yield* wait(1.55,(u,dt)=>{drive(0,0,dt);face(angleTo(pos,player),1,dt)})
    yield* rest(1.2)
  }
  type Flight={s:Slot,slot:number,x:number,z:number,yaw:number,t:number}
  const flights:Flight[]=[]
  /** Kraniche fliegen für sich weiter, während der nächste schon ansetzt. */
  function soar(dt:number) {
    for(let i=flights.length-1;i>=0;i--) {
      const f=flights[i]
      f.t+=dt
      if(f.t<0) {f.s.y=arena.y+9+.4*sin(f.t*9);continue}
      const u=Math.min(1,f.t/.5),d=30*u
      f.s.x=f.x+sin(f.yaw)*d;f.s.z=f.z+cos(f.yaw)*d
      f.s.y=arena.y+1.5+7.5*(1-u*2)**2*(u<.5?1:1.2)
      f.s.pitch=mix(.55,-.5,u)
      sparks.burst('shard',f.s.x,arena.y+.5,f.s.z,3,{color:0xff8a4a,blend:0xffd98a,radius:1.6,speed:2,up:5,size:.5,life:.7,gravity:6})
      sparks.burst('glow',f.s.x,arena.y+.8,f.s.z,1,{color:0xff7a3a,speed:.3,size:2.6,life:.5})
      if(u>=1) {sky.fade(f.slot);flights.splice(i,1)}
    }
  }
  /** Der Herzschlag des Waldes: Ringe mit verschobenem Takt, überspringen. */
  function* stag():Play {
    const n=view.phase>2?4:3
    duelist.tell('Sternbild · Geweih',1.3)
    sky.draw(3,'stag',{x:pos.x,y:arena.y+8.5,z:pos.z,yaw:body.yaw,rate:1.4,size:1.1,tone:0x7fffb0})
    pose.to({h:4.6,lid:.4,spread:.75},.8)
    yield* wait(.65,(u,dt)=>{drive(0,0,dt,5);hide.heat.value=1+u})
    for(let i=0;i<n;i++) {
      h.wave(pos.x,pos.z,3.2,27,1.5,{delay:.7,damage:12,color:i%2?pale:0x7fffb0,hold:1.65,struck:()=>{
        stage.shake=Math.max(stage.shake,.24)
        sparks.ring(pos.x,pos.z,8,0x7fffb0,2.4)
        pose.to({h:4.1},.1);pose.to({h:4.6},.35)
      }})
      yield* wait(i%2?.5:.82,(u,dt)=>{const s=sky.slots[3];s.y=arena.y+8.5+.3*sin(u*PI);face(angleTo(pos,player),1,dt)})
    }
    yield* wait(.6)
    sky.fade(3)
    hide.heat.value=1
    yield* rest(1.1)
  }
  /** Sternbilder auf dem Boden: Linie um Linie gezeichnet, dann schlagen alle zugleich ein. Wer liest, steht richtig. */
  function* chart():Play {
    const n=[5,6,7,8][view.phase-1],times=view.phase>3?2:1
    pose.to({h:7.2,lid:1,pupil:.7},.6)
    for(let k=0;k<times;k++) {
      const total=k?1.7:2.1
      duelist.tell('Sternkarte',total)
      // Der Zug läuft im Zickzack über Nami hinweg.
      const base=Math.random()*tau
      for(let i=0;i<=n;i++) {
        const a=base+i*2.45,r=i===1?1.5:5+6.5*((i*.618)%1)
        spots[i].x=player.x+sin(a)*r;spots[i].z=player.z+cos(a)*r
        inside(spots[i],24)
      }
      const step=.13
      for(let i=0;i<n;i++) {
        const a=spots[i],b=spots[i+1],delay=total-i*step
        sky.thread(i,a.x,a.z,b.x,b.z,delay)
        h.line(a.x,a.z,angleTo(a,b),Math.hypot(b.x-a.x,b.z-a.z),1.9,{delay,hold:.16,damage:16,push:5,color:rose,quiet:true,touched:met(.12),struck:()=>{
          for(let j=0;j<5;j++) {const u=(j+.5)/5;sparks.burst('shard',mix(a.x,b.x,u),arena.y+.2,mix(a.z,b.z,u),2,{color:rose,blend:0xffffff,speed:1.4,up:8,size:.5,life:.55,gravity:10})}
        }})
        yield* wait(step,(u,dt)=>drive(0,0,dt))
      }
      yield* wait(total-n*step+.05,(u,dt)=>{drive(0,0,dt);face(angleTo(pos,player),1.2,dt)})
      stage.shake=Math.max(stage.shake,.34)
      yield* wait(.25)
    }
    pose.to({pupil:1},.4)
    yield* rest(1.35)
  }
  /** Kometen, einer davon immer genau auf Nami. */
  function* comets():Play {
    const n=[5,7,9,12][view.phase-1]
    duelist.tell('Sternenfall',1)
    pose.to({h:7.6,lid:1,lean:-.25,pupil:.8},.6,ease.out)
    yield* wait(.45,(u,dt)=>drive(0,0,dt))
    for(let i=0;i<n;i++) {
      const a=i*2.4,r=i%3?3+Math.random()*6:0,x=player.x+sin(a)*r,z=player.z+cos(a)*r,color=regions[(i*3+1)%10].color
      h.circle(x,z,2.4,{delay:.95,damage:12,color,quiet:true,touched:met(.08),struck:()=>{column(x,z,color,5);sparks.ring(x,z,4,color,2.4)}})
      h.shot(at.set(x-5,arena.y+17,z-3),w.set(5/.95,-17/.95,3/.95),.34,.95,{delay:0,damage:4,color})
      yield* wait([.3,.24,.2,.15][view.phase-1],(u,dt)=>{drive(sin(body.yaw+PI/2)*side*2.4,cos(body.yaw+PI/2)*side*2.4,dt);face(angleTo(pos,player),1.4,dt)})
    }
    pose.to({pupil:1},.4)
    yield* wait(.7)
    yield* rest(1.1)
  }
  /** Der Blick: ein Strahl zieht wie ein Uhrzeiger über den Platz. Mit ihm laufen oder hindurchrollen. */
  function* gaze():Play {
    const n=11,s=side=-side,span=1.5,step=.115
    duelist.tell('Der Blick',1.25)
    pose.to({h:6.2,lid:1,pupil:.55,gap:.4,spread:1},.7,ease.out)
    yield* wait(.45,(u,dt)=>{face(angleTo(pos,player),2.4,dt);drive(0,0,dt,5);hide.heat.value=1+u*1.6;rig.at('pupil',at,0,0,.2);if(Math.random()<.5) sparks.burst('glow',at.x+(Math.random()-.5)*5,at.y+(Math.random()-.5)*5,at.z+(Math.random()-.5)*5,1,{color:rose,speed:.2,size:.8,life:.35})})
    const mid=body.yaw,x=pos.x,z=pos.z
    for(let i=0;i<n;i++) h.line(x,z,mid+s*(i/(n-1)-.5)*span,27,2,{delay:.8+i*step,hold:.12,damage:18,push:7,unblockable:true,quiet:true})
    yield* wait(.8,(u,dt)=>{drive(0,0,dt,8);face(mid-s*span*.5,2,dt)})
    stare=false
    sky.ray.want=1
    yield* wait(n*step,(u,dt)=>{
      drive(0,0,dt,8)
      const yaw=mid+s*(u-.5)*span
      body.yaw=yaw
      rig.at('pupil',sky.ray.from,0,0,.1)
      sky.ray.to.set(x+sin(yaw)*27,arena.y+.1,z+cos(yaw)*27)
      stage.shake=Math.max(stage.shake,.12)
      for(let k=0;k<3;k++) {const r=4+Math.random()*22;sparks.burst('shard',x+sin(yaw)*r,arena.y+.1,z+cos(yaw)*r,1,{color:0xff8ab0,blend:0xffffff,speed:2,up:6,size:.45,life:.5,gravity:9})}
    })
    sky.ray.want=0
    stare=true
    hide.heat.value=1
    pose.to({pupil:1.25,gap:0},.5)
    yield* rest(1.7)
  }
  /** Ebbe und Flut in Sternform: Der Himmel teilt den Platz, erst die einen Felder, dann die anderen. */
  function* tides():Play {
    const times=view.phase>3?3:2,base=body.yaw+PI/8
    duelist.tell('Ebbe und Flut',1.35)
    pose.to({h:6.6,spread:.4,spin:2.5,lid:.3},.6)
    for(let k=0;k<times;k++) {
      const delay=k?1.05:1.35
      for(let i=0;i<4;i++) h.cone(pos.x,pos.z,base+(i*2+k%2)*PI/4,26,PI/8-.02,{delay,hold:.22,damage:15,color:k%2?0x70eaff:0x9ff0ff,quiet:true,push:3,touched:met(.12),struck:()=>{
        const a=base+(i*2+k%2)*PI/4
        for(let r=3;r<24;r+=2.6) sparks.burst('dust',pos.x+sin(a)*r,arena.y+.4,pos.z+cos(a)*r,2,{color:0x70eaff,blend:0xffffff,radius:r*.3,speed:1,up:4,size:1.6,life:.7,gravity:3})
      }})
      yield* wait(delay-.1,(u,dt)=>drive(0,0,dt,6))
      pose.to({spread:1,h:5.6},.12,ease.in)
      yield* wait(.12)
      stage.shake=Math.max(stage.shake,.26)
      pose.to({spread:.45,h:6.6},.5)
    }
    yield* wait(.25)
    pose.to({spin:1,spread:1},.5)
    yield* rest(1.3)
  }
  /** Letzte Phase: alle Hüter zugleich, und danach fällt es. */
  function* zenith():Play {
    duelist.tell('Zenit',1.4)
    pose.to({h:8.4,lid:1,pupil:.6,spin:4,lean:-.3},.8,ease.out)
    yield* wait(.8,(u,dt)=>drive((arena.x-pos.x)*1.6,(arena.z-pos.z)*1.6,dt,4))
    const {x,z}=pos
    // Geweih und Klinge
    sky.draw(3,'stag',{x,y:arena.y+11,z,yaw:body.yaw,rate:3,size:1.2,tone:0x7fffb0})
    h.wave(x,z,3,27,1.5,{delay:.6,damage:12,color:0x7fffb0,hold:1.5})
    yield* wait(.85,(u,dt)=>face(angleTo(pos,player),3,dt))
    for(let i=0;i<2;i++) {
      const s=i?-1:1,yaw=angleTo(pos,player),slot=sky.slots[0]
      if(!i) sky.draw(0,'blade',{x,y:arena.y+2.6,z,yaw:yaw+s*1.9,roll:s*PI/2,size:1.5,rate:4,tone:0xd98bff})
      h.cone(x,z,yaw,17,1.1,{delay:.62,hold:.14,damage:15,push:7,color:0xd98bff,quiet:true,touched:met(.17)})
      const from=slot.yaw
      yield* wait(.5,u=>{slot.yaw=mix(from,yaw+s*1.9,ease.soft(u))})
      yield* wait(.2,u=>{slot.yaw=yaw+s*mix(1.9,-1.8,ease.soft(u));sparks.burst('shard',x+sin(slot.yaw)*11,arena.y+1.6,z+cos(slot.yaw)*11,4,{color:0xf0c8ff,speed:2,size:.5,life:.5})})
    }
    sky.fade(0);sky.fade(3)
    // Hammer
    for(let i=0;i<3;i++) {
      const delay=i?.55:.85,slot=1+i%2,yaw=angleTo(pos,player)+(i%2?1.25:-1.25),gx=player.x,gz=player.z
      sky.draw(slot,'hammer',{x:gx-sin(yaw)*6.5,y:arena.y+.9,z:gz-cos(yaw)*6.5,yaw,pitch:-.6,rate:5,tone:0x9fb0ff})
      h.circle(gx,gz,4,{delay,damage:15,color:0x9fb0ff,quiet:true,touched:met(.17),struck:()=>{stage.shake=Math.max(stage.shake,.36);sparks.ring(gx,gz,7,0x9fb0ff,3);column(gx,gz,0xc6d0ff,5)}})
      yield* wait(delay-.14)
      yield* wait(.14,u=>{sky.slots[slot].pitch=mix(-.6,PI/2,ease.in(u))})
      sky.fade(slot)
    }
    // Der Sturz: das Auge selbst
    at.copy(player);inside(at,14)
    const gx=at.x,gz=at.z
    duelist.tell('Der letzte Stern',1.3)
    h.circle(gx,gz,6.4,{delay:1.3,damage:22,push:12,unblockable:true,quiet:true,struck:()=>{
      stage.shake=Math.max(stage.shake,.8)
      sparks.ring(gx,gz,16,mint,3.4)
      for(let i=0;i<10;i++) column(gx+sin(i*.63)*4,gz+cos(i*.63)*4,regions[i].color,4)
      h.wave(gx,gz,6,24,1.4,{delay:.25,damage:12,color:mint,hold:1.3})
    }})
    pose.to({h:12,spread:.2,lean:.4},.8,ease.out)
    yield* wait(1.12,(u,dt)=>{pos.x=mix(x,gx,ease.soft(u));pos.z=mix(z,gz,ease.soft(u));vx=vz=0;rig.at('core',at);sparks.burst('glow',at.x,at.y,at.z,1,{color:mint,speed:1,size:2.4,life:.5})})
    pose.to({h:2.7},.18,ease.in)
    yield* wait(.18)
    pose.to({spread:1,down:.8,spin:.3,pupil:1.3,lid:.7,lean:.1,shiver:.6},.4,ease.out)
    lay(4.2)
    yield* wait(3.8)
    pose.to({h:5.5,down:0,spin:1,pupil:1,shiver:0,lean:0,lid:.8},.8)
    yield* wait(.6)
  }

  const duelist=duel(c,{
    max:2600,poise:340,gates:[.75,.5,.25],pause:[1.5,1.2,.95,.6],stagger:5.6,
    moves:[
      {name:'beat',run:beat,far:7,weight:1.2,again:5},{name:'blade',run:blade,far:14,weight:1.4,again:6},
      {name:'chart',run:chart,weight:1.5,again:9},{name:'comets',run:comets,near:4,weight:1.1,again:9},
      {name:'stag',run:stag,weight:1,again:12},{name:'crane',run:crane,weight:1.2,again:9,from:2},{name:'hammer',run:hammer,weight:1.4,again:9,from:2},
      {name:'gaze',run:gaze,from:3,weight:1.5,again:12},{name:'tides',run:tides,from:3,weight:1.3,again:13},
      {name:'zenith',run:zenith,from:4,weight:2,again:20}
    ],
    roam(dt) {
      const d=near(),yaw=angleTo(pos,player)
      face(yaw,1.25+view.phase*.15,dt)
      if((drift-=dt)<0) {drift=1.6+Math.random()*1.6;side=-side}
      const f=d>9?3.4+view.phase*.5:d<3.5?-1.2:0
      drive(sin(yaw)*f+cos(yaw)*side*1.5,cos(yaw)*f-sin(yaw)*side*1.5,dt)
    },
    broke() {
      sky.clear();flights.length=0
      stare=true;vx=vz=0
      bare=9
      pose.to({h:2.5,down:1,spin:.12,lid:.45,lids:pose.v.lids,pupil:1.35,lean:.16,tilt:.12,sweep:0,spread:1,flap:.35,shiver:.8,gap:1},.55,ease.out)
      hide.heat.value=.55
      stage.shake=Math.max(stage.shake,.6)
      sparks.ring(pos.x,pos.z,12,pale,3)
      rig.at('eye',at)
      sparks.burst('shard',at.x,at.y,at.z,50,{color:gold,blend:pale,speed:14,up:4,size:.6,life:1})
    },
    rose() {
      bare=0
      hide.heat.value=1
      pose.to({h:5.5,down:0,spin:1,lid:.62,pupil:1,lean:0,tilt:0,flap:1,shiver:0,sweep:0},.8)
      h.wave(pos.x,pos.z,3,16,1.4,{delay:.6,damage:10,color:rose})
    },
    fell() {
      sky.clear();flights.length=0
      stare=true;vx=vz=0
      bare=99
      pose.to({h:2.5,down:1,spin:.06,lid:.8,pupil:1.4,lean:.14,tilt:-.08,sweep:0,spread:1,flap:.25,shiver:.5,gap:1},1.2,ease.out)
      hide.heat.value=.5
      c.say(lines.fell,'Nami')
    },
    armor:blow=>bare>0?1.45:blow.finisher?.9:.62,
    struck(blow,damage) {
      hide.flash.value=blow.finisher?1.3:bare>0?.7:.35
      w.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+w.x*1.4,z=pos.z+w.z*1.4,y=blow.from.y+1.5
      sparks.burst('shard',x,y,z,blow.finisher?38:9,{color:bare>0?mint:gold,blend:0xffffff,speed:blow.finisher?13:7,up:3,size:.42,life:.55})
      if(bare<=0) {sparks.burst('glow',x,y,z,1,{color:gold,speed:.2,size:1.3,life:.16});return}
      sparks.burst('leaf',x,y+1,z,blow.finisher?16:3,{color:0x2a1f66,blend:rose,speed:4,up:2,size:.5,life:1.6,gravity:2})
      if(damage>0) duelist.shake(.012)
    }
  })
  duelist.stand(pos)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[5,1,19],to:[2,1.4,17],look:[0,5.5,0],lookTo:[0,6.4,0],fov:54,ease:ease.line},
    {at:3.6,from:[-6,3.2,10.5],to:[-3.6,4.4,9.5],look:[0,5.6,0],lookTo:[0,5.6,0],fov:50},
    {at:6.1,from:[1.6,5.3,7.4],to:[.7,5.4,6.1],look:[0,5.6,0],lookTo:[0,5.55,.6],fov:36,ease:ease.line},
    {at:9,from:[3,1.1,15],to:[4.2,1.5,20],look:[0,6.2,0],lookTo:[0,6.6,0],fov:54,ease:ease.out}
  ]
  const ending=12.8
  const once=(n:number,t:number,when:number,f:()=>void)=>{if(cue===n && t>=when) {cue++;f()}}
  function settle(dt:number) {
    hide.gone.value+=clamp(veil-hide.gone.value,-haste*dt,haste*dt)
    root.visible=hide.gone.value<1
    root.position.x=pos.x;root.position.z=pos.z
    if(stare) body.look(clamp(Math.atan2(root.position.y-player.y-1.4,Math.max(2,near())),-.4,1.05),clamp(turn(body.yaw,angleTo(pos,player)),-.8,.8),dt)
    else body.look(.42,0,dt)
    body.update(dt)
    soar(dt)
    sky.update(dt)
  }
  function season(dt:number) {
    tint.lerp(tints[view.phase-1],1-Math.exp(-dt*1.8))
    hide.season.value.copy(tint)
  }
  function ready(phase:number) {
    pose.set({...still,upper:phase>1?1:0,lower:phase>2?1:0,lids:phase>3?.001:1,rings:phase>3?1.22:1,lid:phase>3?1:.62})
    bare=0;vx=vz=0
    veil=hide.gone.value=0
    hide.heat.value=1
    stare=true
    hide.season.value.copy(tint.copy(tints[phase-1]))
    settle(0)
  }
  hide.edge.value.set(0xffd0f0)
  hide.blink.value.set(0xffe6f6)
  veil=hide.gone.value=1.02
  pose.set({h:5.6,lid:0,spread:0,rings:.001,halo:.001,flap:.4})
  settle(0)
  const heart=new T.Vector3()

  return {
    name:view.name,position:pos,radius:2.1,height:9,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=rose;stage.mood.strength=smooth(t,0,3)*.55;stage.mood.dark=.45*smooth(t,0,2.5)
      if(t>900) {
        cue=99
        pos.set(arena.x,arena.y,arena.z)
        body.yaw=0
        stage.mood.dark=.3
        sky.clear()
        ready(1)
        return true
      }
      camera.play(t,intro,ending)
      // Neun Splitter kommen heim.
      if(t<3.9) for(let i=0;i<9;i++) {
        const u=smooth(t,i*.16,3.7),a=i*tau/9+u*5.5,r=17*(1-u)**.8,color=regions[i<4?i:i+1].color
        if(u<1 && Math.random()<.75) sparks.burst('glow',arena.x+sin(a)*r,arena.y+1.5+4.1*u+sin(t*3+i)*.4,arena.z+cos(a)*r,1,{color,blend:0xffffff,speed:.15,size:.9+.4*u,life:.55,shine:2.2})
      }
      once(0,t,2.6,()=>{veil=0;haste=.75})
      once(1,t,3.7,()=>{
        rig.at('core',at)
        sparks.ring(arena.x,arena.z,14,0xffffff,3)
        sparks.burst('glow',at.x,at.y,at.z,10,{color:mint,speed:2,size:4,life:.8,shine:2.4})
        stage.shake=.3
        pose.to({rings:1},1.5,ease.back);pose.to({halo:1},2.1,ease.back)
        pose.set({spin:6});pose.to({spin:1},2.4,ease.out)
      })
      once(2,t,6.5,()=>{pose.to({lid:.5},1.5);sparks.burst('glow',...rig.at('pupil',at,0,0,.2).toArray(),3,{color:mint,speed:.2,size:1.6,life:.8})})
      once(3,t,6.9,()=>c.say(lines.wake))
      once(4,t,9.15,()=>{
        pose.to({spread:1,lid:1,flap:1.3},.55,ease.back);pose.to({h:6.6},.8,ease.out)
        c.card()
        stage.shake=.55
        rig.at('core',at)
        sparks.ring(arena.x,arena.z,20,rose,3)
        sparks.burst('leaf',at.x,at.y,at.z,70,{color:0x2a1f66,blend:rose,speed:13,up:2,size:.7,life:3,gravity:1.2,drag:1.1,radius:2})
        sparks.burst('shard',at.x,at.y,at.z,50,{color:pale,blend:rose,speed:15,size:.6,life:1.3,gravity:2})
      })
      once(5,t,10.9,()=>{c.say(lines.name,'Nami');pose.to({h:5.5,lid:.62,flap:1},1.4)})
      hide.heat.value=.6+.4*smooth(t,6.4,7.2)+1.1*smooth(t,9,9.3)*(1-smooth(t,10.4,11.8))
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      stage.mood.dark=mix(stage.mood.dark,.3+.05*view.phase,1-Math.exp(-dt))
      bare-=dt
      const goal=bare>0?1:0
      if(!duelist.broken) pose.v.gap=mix(pose.v.gap,goal,1-Math.exp(-dt*(goal?9:3.5)))
      duelist.fight(dt)
      season(dt)
      if(pose.v.h<4) block(player,pos.x,pos.z,1.25,arena.y+5)
      if(Math.random()<dt*(4+view.phase*3)) {
        rig.at(`wing${Math.random()<.5?'L':'R'}${Math.floor(Math.random()*Math.min(3,view.phase))}b`,at,0,-.5,0)
        sparks.burst('glow',at.x,at.y,at.z,1,{color:view.phase>3?mint:rose,blend:0xffffff,speed:.5,radius:1.6,size:.5,life:1.4,gravity:.7,shine:1.5})
      }
      settle(dt)
    },
    turn(phase,t,dt) {
      const last=phase===4,length=last?7:4.4
      if(t<=dt) {
        cue=0;bare=0
        sky.clear();flights.length=0
        stare=true
        heading=angleTo(pos,player)
        inside(pos,9)
        Object.assign(site,{x:pos.x,z:pos.z})
        body.yaw=heading
        vx=vz=0
        camera.reset()
        pose.to({h:4.4,lid:.05,spread:.25,sweep:.2,lean:.1,tilt:0,down:.2,gap:0,pupil:1,shiver:1,spin:.4,flap:.5},.6,ease.out)
      }
      if(t>900) {
        ready(phase)
        duelist.next(['','','hammer','gaze','zenith'][phase])
        return true
      }
      camera.play(t,last?[
        {at:0,from:[4.6,1.8,14.5],to:[2.8,3,11.5],look:[0,4.4,0],lookTo:[0,4.8,0],fov:46,blend:.35},
        {at:2.3,from:[-1,4.9,8.2],to:[-.5,5,6.8],look:[0,5.2,0],lookTo:[0,5.3,.4],fov:38,ease:ease.line},
        {at:4.7,from:[3,1,15],to:[4.4,1.4,20],look:[0,6.4,0],lookTo:[0,7,0],fov:56,ease:ease.out}
      ]:[
        {at:0,from:[-4.6,1.8,14.5],to:[-3,2.6,12.5],look:[0,4.6,0],lookTo:[0,5,0],fov:48,blend:.35},
        {at:1.8,from:[2,1.5,15],to:[3.2,1.8,18.5],look:[0,6,0],lookTo:[0,6.6,0],fov:54,ease:ease.out}
      ],length,heading)
      const burst=last?4.75:1.95
      hide.heat.value=1+1.5*smooth(t,burst-.9,burst)*(1-smooth(t,length-1.2,length))
      once(0,t,.7,()=>{if(!last) c.say(phase===2?lines.dream:lines.whole);else c.say(lines.mine,'Nami')})
      if(last) once(1,t,3.1,()=>{
        // Die Lider splittern: Von jetzt an kann es nicht mehr wegsehen.
        pose.to({lids:.001},.1,ease.in);pose.set({lid:1})
        rig.at('eye',at,0,0,globe)
        stage.shake=.4
        sparks.burst('shard',at.x,at.y,at.z,70,{color:gold,blend:0x5a48b0,speed:11,up:3,size:.55,life:1.3,gravity:7})
        c.say(lines.show)
      })
      once(last?2:1,t,burst,()=>{
        pose.to({h:6.8,lid:1,spread:1,sweep:0,lean:-.12,down:0,shiver:.1,spin:3.5,flap:1.4},.5,ease.back)
        pose.to(phase===2?{upper:1}:phase===3?{lower:1}:{rings:1.22},.8,ease.back)
        stage.shake=.6
        rig.at('core',at)
        sparks.ring(pos.x,pos.z,18,last?mint:rose,3.2)
        sparks.burst('leaf',at.x,at.y,at.z,60,{color:0x2a1f66,blend:last?mint:rose,speed:13,up:2,size:.7,life:2.6,gravity:1.2,drag:1.1,radius:2})
        sparks.burst('shard',at.x,at.y,at.z,60,{color:pale,blend:last?mint:rose,speed:16,size:.6,life:1.2,gravity:2})
        if(last) for(let i=0;i<10;i++) column(pos.x+sin(i*tau/10)*8,pos.z+cos(i*tau/10)*8,regions[i].color,7)
        // Die Bilder der Hüter ziehen auf.
        sky.draw(0,last?'crane':phase===2?'hammer':'stag',{x:pos.x+(phase===2?-9:0),y:arena.y+(phase===2?4:11),z:pos.z-3,yaw:heading,rate:1.2,size:phase===3?1.3:1,tone:last?mint:phase===2?0x9fb0ff:0x7fffb0})
      })
      if(t>burst-.4) season(dt*2)
      once(last?3:2,t,length-.9,()=>{sky.fade(0);pose.to({h:5.5,lid:last?1:.62,lean:0,spin:1,flap:1,shiver:0},.8)})
      settle(dt)
      if(t<length) return false
      ready(phase)
      duelist.next(['','','hammer','gaze','zenith'][phase])
      return true
    },
    outro(t,dt) {
      if(t<=dt || cue>90) {
        cue=0;bare=99
        sky.clear();flights.length=0
        heading=angleTo(pos,player)
        inside(pos,10)
        Object.assign(site,{x:pos.x,z:pos.z})
        body.yaw=heading
        camera.reset()
        veil=0
        // Die Lider kehren zurück: Es darf wieder schlafen.
        pose.to({h:3.8,down:.35,spin:.15,shiver:0,tilt:0,lean:.05,flap:.4,lids:1,lid:.8,pupil:1.2,gap:1,spread:.9},2)
      }
      if(t>900) return true
      camera.play(t,[
        {at:0,from:[4.6,1.8,16.5],to:[3,2.4,13],look:[0,4.4,0],lookTo:[0,4,.4],fov:44},
        {at:4.4,from:[-4.2,1.8,13],to:[-5.2,2.2,16],look:[0,4,0],lookTo:[0,5,0],fov:48},
        {at:8.8,from:[1.5,1.2,14],to:[2,1.3,17],look:[0,4,0],lookTo:[0,8.4,-2],fov:52}
      ],14,heading)
      stage.mood.dark=.45*(1-smooth(t,3,10));stage.mood.strength=.55
      hide.heat.value=.6+.3*sin(t*1.1)*(1-smooth(t,6,9))
      rig.at('pupil',at,0,0,.3)
      once(0,t,.2,()=>{
        sparks.ring(at.x,at.z,14,0xeafff4,3.4,at.y)
        sparks.burst('shard',at.x,at.y,at.z,70,{color:0xd8fff0,blend:mint,speed:14,size:.55,life:1.2,gravity:2})
      })
      once(1,t,1.8,()=>c.say(lines.stars))
      // Das Herz löst sich und sinkt vor Nami.
      if(t>2.4) {
        const u=smooth(t,2.6,8.5)
        heart.set(mix(at.x,pos.x+sin(heading)*3.4,u),mix(at.y,arena.y+2.3,u)+sin(t*2)*.12,mix(at.z,pos.z+cos(heading)*3.4,u))
        sparks.burst('glow',heart.x,heart.y,heart.z,1,{color:mint,blend:0xffffff,speed:.12,size:1.9,life:.32,shine:2.4})
        if(Math.random()<.4) sparks.burst('shard',heart.x,heart.y,heart.z,1,{color:regions[Math.floor(t*4)%10].color,speed:1.2,size:.3,life:.8,gravity:-.6})
      }
      once(2,t,4.8,()=>{c.say(lines.sleep);pose.to({lid:.32},2.2);pose.to({spread:.35,h:4.6,down:0},3)})
      once(3,t,8.3,()=>{c.say(lines.watch,'Nami');pose.to({lid:0},1.6)})
      once(4,t,8.9,()=>{sky.draw(4,'momo',{x:pos.x-sin(heading)*2,y:arena.y+8.5,z:pos.z-cos(heading)*2,yaw:heading,rate:.42,size:1.35,tone:0xffe6b0})})
      if(t>4) {tint.lerp(tints[0],1-Math.exp(-dt));hide.season.value.copy(tint)}
      // Es wird wieder Himmel.
      const fade=smooth(t,9.4,12.8)
      veil=fade*1.02;haste=30
      if(fade>0 && fade<1) for(let i=0;i<3;i++) {
        const a=Math.random()*tau,r=Math.random()*6
        sparks.burst('glow',pos.x+sin(a)*r,arena.y+1.5+Math.random()*8,pos.z+cos(a)*r,1,{color:rose,blend:0xffffff,speed:.4,up:3.2,size:.5,life:2.4,gravity:-1.2,drag:.4,shine:1.8})
      }
      settle(dt)
      return t>=14
    },
    dispose() {
      sky.dispose()
      rig.dispose()
    }
  }
}

import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { clamp, mix, random, smooth, tau } from '../geometry'
import { chart, type Beat, type Grade, type Kit, type Script, type Tally, wait } from './kit'
import { place } from './layout'
import { fabric, lacquer, thatch, timber } from './materials'
import { Sculpt } from './sculpt'
import type { Station } from './station'

const wood=0x8a5a38,dark=0x35283a,gold=0xe0ac52
/** Arme: Winkel am Rotor, Höhe, Länge. Blau = parieren, grün = darunter wegtauchen. */
const arms=[
  {angle:0,y:1.12,reach:.98,key:'parry'},
  {angle:tau*.28,y:1.52,reach:1.04,key:'dodge'},
  {angle:tau*.52,y:1.16,reach:.98,key:'parry'},
  {angle:tau*.77,y:1.5,reach:1.04,key:'dodge'}
] as const
const front=-Math.PI/2

export type Spin={beats:Beat[],angles:number[]}
/** Drehplan: Zu jedem Schlag steht genau der passende Arm vor Nami. */
export function spinPlan(keys:readonly ('parry'|'dodge'|'light')[],gaps:readonly number[],turns:boolean,seed:number):Spin {
  const rng=random(seed),beats:Beat[]=[],angles:number[]=[]
  let at=1.5,theta=0,dir=1
  keys.forEach((key,i)=>{
    const choices=arms.map((arm,j)=>({arm,j})).filter(({arm})=>arm.key===(key==='light'?'parry':key))
    const {arm,j}=choices[Math.floor(rng()*choices.length)]
    // Nächste Drehung in Laufrichtung, mindestens eine Achteldrehung, damit der Schwung lesbar bleibt.
    let move=((front-arm.angle-theta)*dir%tau+tau)%tau
    if(move<.8) move+=tau
    theta+=move*dir
    angles.push(key==='light'?theta+dir*.7:theta)
    if(key==='light') theta+=dir*.7
    beats.push({at,key,tag:j})
    if(turns && key==='parry' && rng()>.45) dir=-dir
    at+=gaps[i%gaps.length]
  })
  return {beats,angles}
}

export interface Dummy extends Station {
  readonly stand:T.Vector3
  readonly contact:T.Vector3
  run(plan:Spin,o:{window:number,perfect:number,lead:number,size?:number,judge?(b:Beat,i:number,g:Grade):void,stop?():boolean,silent?:boolean}):Script<Tally>
  /** Trifft Nami: Sie wird zurückgestoßen. */
  bump():void
  whirl(speed:number):void
}

/** Drehende Holzpuppe. Wer pariert, hält sie kurz auf; wer schläft, bekommt den Arm ab. */
export function turningDummy(k:Kit):Dummy {
  const base=place('dummy'),rotor=new T.Group()
  rotor.position.copy(base)
  k.root.add(rotor)
  const foot=new Sculpt(),trunk=new Sculpt(),soft=new Sculpt(),bands=new Sculpt()
  foot.lathe(0,0,dark,[[0,.5],[.07,.5],[.09,.46],[.13,.45],[.14,.3],[.3,.27],[.31,.001]],28)
  foot.lathe(0,0,gold,[[.07,.505],[.09,.505]],28)
  for(let i=0;i<6;i++) {const a=i*tau/6;foot.box(.4*Math.cos(a),.11,.4*Math.sin(a),.09,.06,.09,gold)}
  trunk.lathe(0,0,wood,[[.3,.15],[.36,.19],[.7,.2],[.72,.17],[.78,.17],[.8,.205],[1.3,.21],[1.32,.175],[1.38,.175],[1.4,.2],[1.74,.185],[1.8,.12]],24)
  trunk.lathe(0,0,dark,[[.71,.185],[.79,.185]],24);trunk.lathe(0,0,dark,[[1.31,.19],[1.39,.19]],24)
  // Kopf mit gemaltem Gesicht: streng, ein wenig schief.
  soft.oval(0,1.98,0,.17,.2,.17,0xd9b777,.06,18)
  soft.rope(0,0,1.78,1.84,.11,.02,0xa87b38,2)
  bands.lathe(0,0,0xb8323c,[[2.02,.176],[2.07,.17]],20)
  for(const s of [-1,1]) {
    bands.tube(0x2a1d2c,[[s*.03,2.0,-.17,.004],[s*.07,1.985,-.16,.012],[s*.11,2.01,-.13,.004]],5)
    bands.tube(0xb8323c,[[0,2.04,.165,.02],[s*.06,1.96,.24,.022],[s*.1,1.82,.25,.004]],5)
  }
  bands.tube(0x2a1d2c,[[-.04,1.9,-.155,.004],[0,1.895,-.165,.009],[.05,1.905,-.15,.004]],5)
  for(const arm of arms) {
    const c=Math.cos(arm.angle),s=Math.sin(arm.angle),tone=arm.key==='parry'?0x2f7fbf:0x2c9a70
    trunk.tube(0xa8774a,[[0,arm.y,0,.052],[c*arm.reach*.5,arm.y,s*arm.reach*.5,.046],[c*arm.reach,arm.y,s*arm.reach,.042]],9)
    soft.oval(c*arm.reach,arm.y,s*arm.reach,.1,.1,.1,0xd9b777,0,12)
    bands.tube(tone,[[c*arm.reach*.62,arm.y,s*arm.reach*.62,.062],[c*arm.reach*.84,arm.y,s*arm.reach*.84,.064]],10)
    bands.tube(tone,[[c*arm.reach*.8,arm.y-.05,s*arm.reach*.8,.03],[c*arm.reach*.81,arm.y-.22,s*arm.reach*.81,.034],[c*arm.reach*.83,arm.y-.36,s*arm.reach*.83,.003]],5)
  }
  const still=foot.into(k.root,lacquer)
  still.position.copy(base)
  trunk.into(rotor,timber);soft.into(rotor,thatch);bands.into(rotor,fabric)
  k.world.createCollider(R.ColliderDesc.cylinder(1,.24).setTranslation(base.x,base.y+1,base.z))
  k.world.createCollider(R.ColliderDesc.cylinder(.07,.5).setTranslation(base.x,base.y+.07,base.z))

  const stand=place('dummy',0,0,-1.12),contact=place('dummy',0,1.14,-.94),high=place('dummy',0,1.56,-1.02),chest=place('dummy',0,1.1,-.24)
  const p=new T.Vector3()
  let angle=0,spin=0,wobble=0,wobbling=0,back=0,previous=0
  let running=false
  function bump() {
    back=.42
    k.nami.play('fall',.05,.36,.3,.16)
    k.sound.thud(.5);k.cam.jolt(.05)
    k.sparks.burst('dust',stand.x,stand.y+.9,stand.z,7,{color:0xe9d8b8,speed:1.3,size:.3,life:.6})
  }
  function* run(plan:Spin,o:Parameters<Dummy['run']>[1]):Script<Tally> {
    const {beats,angles}=plan
    running=true;spin=0
    const start=angle
    // Plan auf den jetzigen Winkel aufsetzen, damit nichts springt.
    const shift=Math.round(start/tau)*tau
    try {
      return yield* chart(k,beats,{...o,size:o.size??.46,alias:{heavy:'parry',jump:'dodge'},
        where:(b,_,out)=>out.copy(b.key==='parry'?contact:b.key==='dodge'?high:chest),
        frame(time,dt,next) {
          const i=beats.findIndex(b=>b.at>time)
          const target=i<0?beats.length-1:i
          const from=target?angles[target-1]+shift:start,to=angles[target]+shift
          const t0=target?beats[target-1].at:.4,t1=beats[target].at
          const u=clamp((time-t0)/(t1-t0),0,1)
          angle=i<0?to+(to-from)/(t1-t0)*(time-t1)*Math.exp(-(time-t1)*3):mix(from,to,u**1.55)
          if(Math.abs(angle-previous)>dt*3.4 && Math.random()<dt*5) k.sound.whoosh(.35)
          const b=beats[next]
          if(b && !k.nami.acting) k.nami.rest(b.key==='parry'?'block':b.key==='dodge'?'squat':'punch',b.key==='dodge'?.12:0)
        },
        judge(b,i,g,pressed) {
          k.effort(.45)
          if(!g) {if(b.key!=='light') bump();else if(pressed) k.sound.miss()}
          else if(b.key==='parry') {
            k.nami.play('block',i%2?.5:0,i%2?.75:.25,.12,.14)
            wobbling+=g*1.6
            k.sound.wood(1.1);k.sound.parry(g*.5)
            k.sparks.burst('shard',contact.x,contact.y,contact.z,6+g*5,{color:0xffe3a6,blend:0x9fdcff,speed:3,size:.08,life:.35,gravity:4})
            k.sparks.burst('glow',contact.x,contact.y,contact.z,g*3,{color:0x9fdcff,speed:1.4,size:.28,life:.28})
            k.cam.jolt(.02*g)
          } else if(b.key==='dodge') {
            k.nami.play('squat',.15,.5,.1,.2)
            k.sound.whoosh(.9)
            k.sparks.burst('leaf',high.x,high.y,high.z,2+g*2,{color:0xbfe3a0,speed:2.6,size:.1,life:1,gravity:1.2})
          } else {
            k.nami.play('punch',.12,.48,.24)
            wobbling+=2.2
            k.sound.drum(.8);k.cam.jolt(.03)
            k.sparks.burst('shard',chest.x,chest.y,chest.z,12,{color:0xd9b777,blend:wood,shine:.9,speed:2.6,size:.06,life:.6})
          }
          o.judge?.(b,i,g)
        }})
    } finally {running=false;k.nami.rest('')}
  }
  return {
    id:'dummy',name:'Drehende Puppe',stat:'focus',detail:'Parieren und wegtauchen',reach:{spot:stand,radius:1.9},stand,contact,bump,run,
    whirl(speed) {spin=speed},
    *train(level) {
      k.nami.put(stand);k.nami.face(Math.PI,true)
      k.cam.cut(place('dummy',-2.6,1.62,-2.5,p),place('dummy',.1,1.1,-.5),36,1)
      const rng=random(level*17+3),n=10+level,keys=Array.from({length:n},(_,i)=>{
        const u=rng()
        return i>1 && u>.8?'light':u>.42?'parry':'dodge'
      }) as ('parry'|'dodge'|'light')[]
      const pace=1.42-level*.072
      k.panel.hints(['parry','Parade'],['dodge','Wegtauchen'],['light','Schlag'])
      const tally=yield* run(spinPlan(keys,[pace,pace*.82,pace*1.12],level>=3,level+5),{window:.19-level*.007,perfect:.075-level*.002,lead:.8})
      yield* wait(.4)
      return tally.ratio>=.7
    },
    update(dt) {
      if(!running) {angle+=spin*dt;spin*=Math.exp(-dt*.9)}
      previous=angle
      wobbling+=(-wobble*260-wobbling*7)*dt
      wobble=clamp(wobble+wobbling*dt,-.06,.06)
      rotor.rotation.set(wobble*.8,-angle,wobble,'YXZ')
      if(back>0) {
        back=Math.max(0,back-dt)
        if(running) k.nami.position.z=stand.z-.34*smooth(back,0,.3)
      }
    },
    reset() {running=false;spin=0;wobble=wobbling=back=0}
  }
}

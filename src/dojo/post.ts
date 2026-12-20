import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { clamp, random, tau } from '../geometry'
import { chart, type Beat, type Grade, type Kit, type Script, wait } from './kit'
import { place } from './layout'
import { lacquer, thatch, timber, wear } from './materials'
import { Sculpt } from './sculpt'
import type { Station } from './station'

const wood=0x9a6a42,dark=0x3a2a38,straw=0xd9b56a,cord=0xb5883f
/** Phrasen aus vier Zählzeiten. L = Faust, K = schwerer Tritt, . = Pause. */
const phrases=['L.L.','L.K.','LL.K','L.LK','LLLK','L.KL','LLK.','KLLK']

/** Schlagpfosten: federt im Boden, das Stroh franst mit den Jahren aus. */
export function strikingPost(k:Kit):Station & {strike(power:number,side:number):void} {
  const base=place('post'),pivot=new T.Group()
  pivot.position.copy(base)
  k.root.add(pivot)
  const foot=new Sculpt(),beam=new Sculpt(),pad=new Sculpt(),frays=new Sculpt()
  foot.box(0,.05,0,.9,.1,.74,dark);foot.box(0,.14,0,.58,.1,.46,wood,.94)
  for(const [x,z] of [[-.36,-.28],[.36,-.28],[-.36,.28],[.36,.28]]) foot.lathe(x,z,0xd8a955,[[.1,.045],[.125,.04],[.13,.001]],10)
  for(const s of [-1,1]) foot.tube(wood,[[s*.36,.1,.12,.035],[s*.1,.66,.06,.03]],7)
  // Unten schlank, damit er federt; oben breit für die Schlagfläche.
  for(let i=0;i<6;i++) beam.box(0,.2+.24*i,.02-.006*i,.17+.012*i,.246,.085-.004*i,i%2?wood:0xa27349,.99)
  beam.box(0,1.66,-.012,.27,.05,.1,dark)
  beam.lathe(0,-.01,0xd8a955,[[1.68,.05],[1.7,.06],[1.75,.03],[1.77,.001]],12)
  pad.rope(0,-.03,.98,1.42,.105,.021,straw,11)
  pad.rope(0,-.03,.97,1.01,.112,.024,cord,2);pad.rope(0,-.03,1.39,1.43,.112,.024,cord,2)
  pad.oval(0,1.2,-.1,.13,.2,.06,straw)
  const rng=random(91)
  for(let i=0;i<46;i++) {
    const a=rng()*tau,y=1+rng()*.42,l=.05+.1*rng(),x=.12*Math.cos(a),z=-.03+.12*Math.sin(a)
    frays.tube(i%3?straw:0xf0d894,[[x,y,z,.004],[x*(1+l*5),y+(rng()-.6)*l,z*(1+l*4),.003],[x*(1+l*9),y-l*.9,z*(1+l*7),.001]],4)
  }
  const still=foot.into(k.root,lacquer)
  still.position.copy(base)
  beam.into(pivot,timber);pad.into(pivot,thatch)
  const fray=frays.into(pivot,thatch,false)
  k.world.createCollider(R.ColliderDesc.cuboid(.16,.85,.12).setTranslation(base.x,base.y+.85,base.z))
  k.world.createCollider(R.ColliderDesc.cuboid(.45,.1,.37).setTranslation(base.x,base.y+.1,base.z))

  let tilt=0,speed=0,lean=0,sway=0
  const spot=place('post',0,0,-.92),hit=place('post',0,1.2,-.2),kick=place('post',0,1.02,-.2),p=new T.Vector3()
  function strike(power:number,side:number) {
    speed+=1.9*power;sway+=side*.9*power
    const at=side?hit:kick
    k.sparks.burst('dust',at.x,at.y,at.z,Math.round(3+4*power),{color:0xe9d3a0,speed:.9,size:.26,life:.7,up:.25,radius:.1})
    k.sparks.burst('shard',at.x,at.y,at.z,Math.round(5+12*power),{color:straw,blend:wood,shine:.9,speed:2.3*power+.6,up:1,size:.055,life:.7,gravity:8})
    k.sound.drum(.55+.55*power);k.sound.wood(.5*power)
    k.cam.jolt(.012+.03*power)
  }
  let hand=1
  return {
    id:'post',name:'Schlagpfosten',stat:'power',detail:'Takt halten',reach:{spot,radius:1.9},strike,
    *train(level):Script<boolean> {
      k.nami.put(spot);k.nami.face(Math.PI,true)
      k.nami.rest('punch',0)
      k.cam.cut(place('post',2.7,1.45,-2.1,p),place('post',-.1,1.05,-.45),36,1)
      const tempo=78+level*6.5,unit=60/tempo/(level>6?1.25:1)
      const beats:Beat[]=[],rng=random(level*31+7)
      for(let bar=0;bar<4+Math.floor(level/3);bar++) {
        const phrase=phrases[Math.min(phrases.length-1,Math.floor(rng()*(2.4+level*.62)))]
        ;[...phrase].forEach((c,i)=>{if(c!=='.') beats.push({at:1.5+(bar*4+i)*unit,key:c==='L'?'light':'heavy',tag:i})})
      }
      k.panel.hints(['light','Faust'],['heavy','Tritt'])
      let pulse=1.5-4*unit
      const tally=yield* chart(k,beats,{window:.18-level*.006,perfect:.07-level*.002,lead:Math.min(.9,unit*1.9),size:.4,
        where:(b,_,out)=>out.copy(b.key==='heavy'?kick:hit),
        frame(time) {
          // Der Takt liegt auf dem Rand der Trommel, der Schlag in ihrer Mitte.
          if(time>=pulse) {k.sound.rim();pulse+=unit}
          if(time>beats[beats.length>>1].at && time<beats[beats.length>>1].at+.03) k.cam.move(place('post',-2.2,1.2,-2.2,p),place('post',.05,1.1,-.4),33,4)
        },
        judge:(b,_,grade:Grade,pressed)=>{
          if(b.key==='heavy') k.nami.play('kick',hand>0?.1:.6,hand>0?.46:.96,.36)
          else {hand=-hand;k.nami.play('punch',hand>0?.12:.62,hand>0?.48:.98,.27)}
          k.effort(.35+beats.length*.01)
          if(grade) {
            strike(grade===2?1:.62,b.key==='heavy'?0:hand)
            if(grade===2) {k.pace=.35;k.sparks.burst('glow',hit.x,hit.y,hit.z,5,{color:0xffd27a,speed:1.8,size:.2,life:.32})}
          } else if(pressed) {k.sound.miss();sway+=hand*.5}
        }})
      k.pace=1
      yield* wait(.3)
      return tally.ratio>=.72
    },
    update(dt) {
      speed+=(-tilt*420-speed*9)*dt;tilt=clamp(tilt+speed*dt,-.1,.16)
      sway+=(-lean*420-sway*9)*dt;lean=clamp(lean+sway*dt,-.1,.1)
      pivot.rotation.set(tilt,0,-lean)
      fray.scale.set(1+.4*wear.value,1,1+.4*wear.value)
      fray.geometry.setDrawRange(0,Math.floor(fray.geometry.index!.count/3*(.12+.88*wear.value))*3)
    },
    reset() {tilt=speed=lean=sway=0;hand=1}
  }
}

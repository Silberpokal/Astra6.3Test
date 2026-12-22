import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { clamp, mix, smooth, tau } from '../geometry'
import { holding, type Kit, type Script, wait } from './kit'
import { place } from './layout'
import { stone, thatch, timber } from './materials'
import { Sculpt } from './sculpt'
import type { Station } from './station'

const sizes=[.24,.29,.34,.39,.45]
/** Fünf Hebesteine im Seil. Der eigene Ring ist die Kraft, das Band die Last: zu wenig sinkt, zu viel zittert. */
export function liftingStones(k:Kit):Station & {readonly count:number,bounce(from:number,to:number,power:number):void} {
  const bed=new Sculpt(),at=place('stones')
  for(const s of [-1,1]) bed.box(s*.42,.05,0,.1,.1,7.6,0x5a3c30)
  for(let i=-5;i<=5;i++) bed.box(0,.1,i*.74,1,.045,.12,0x8a6040)
  const rack=bed.into(k.root,timber)
  rack.position.copy(at)
  const rocks=sizes.map((r,i)=>{
    const body=new Sculpt(),rope=new Sculpt(),group=new T.Group()
    body.boulder(0,0,0,r*1.06,r*.94,r*1.02,i*3.7+1,[0x8c8794,0x7c8088,0x8f8a84,0x77747f,0x6a6a78][i],0x77806a,3)
    for(const a of [0,Math.PI/2]) {
      const loop:[number,number,number,number][]=[]
      for(let j=0;j<=22;j++) {const b=j*tau/22;loop.push([r*1.02*Math.cos(b)*Math.cos(a),r*.94*Math.sin(b),r*1.02*Math.cos(b)*Math.sin(a),.021+.002*i])}
      rope.tube(0xcaa053,loop,6)
    }
    // Knoten zählen das Gewicht.
    for(let j=0;j<=i;j++) rope.oval((j-i/2)*.07,r*1.02,0,.032,.03,.034,0xe2bd72,0,8)
    body.into(group,stone);rope.into(group,thatch)
    const home=new T.Vector3(at.x,at.y+.12+r*.86,at.z-2.6+i*1.3)
    group.position.copy(home)
    group.rotation.y=i*1.3
    k.root.add(group)
    k.world.createCollider(R.ColliderDesc.ball(r*.95).setTranslation(home.x,home.y,home.z))
    return {group,home,r,rise:0,speed:0}
  })
  const force=holding(k,{rise:1.15,fall:1.02,inertia:7}),p=new T.Vector3(),q=new T.Vector3(),front=new T.Vector3()
  const spot=place('stones',-1.05,0,-2.6)
  let falling=-1,speed=0

  function* lift(i:number,level:number):Script<boolean> {
    const {group,home,r}=rocks[i]
    const stand=p.set(home.x-.95,at.y,home.z).clone(),load=.45+i*.12+level*.03
    k.nami.put(stand);k.nami.face(Math.PI/2,true);k.nami.rest('squat',.5)
    if(i===0) k.cam.cut(q.set(stand.x-1.5,at.y+1.15,stand.z-2.7),front.set(stand.x+.4,at.y+.85,stand.z),38,1)
    else k.cam.move(q.set(stand.x-1.5+.25*i,at.y+1.15-.07*i,stand.z-2.7+.2*i),front.set(stand.x+.4,at.y+.85,stand.z),38-i,.9)
    yield* wait(.7)
    force.set(.1)
    let height=0,over=0,clock=0,grace=1.4
    const hand=new T.Vector3()
    for(;;) {
      const dt=yield
      clock+=dt;grace-=dt
      // Die Last wandert: ruhig beim Ansetzen, unruhig über Kopf.
      const center=clamp(.3+.34*height+.1*Math.sin(clock*(1.1+level*.09))+.07*height*Math.sin(clock*2.7+i),.2,.82)
      const band=.17-level*.008-.012*i
      const v=force.step(dt,center),off=v-center
      const good=Math.abs(off)<band
      if(good) height=Math.min(1,height+dt*(.36-load*.12))
      else if(off<0) height=Math.max(0,height-dt*(grace>0?0:.22))
      over=off>band?over+dt:Math.max(0,over-dt*1.6)
      k.effort(.4+.6*height)
      const shiver=over*.03*Math.sin(clock*47)+(good?0:.006*Math.sin(clock*39))
      k.nami.rest('squat',.5*(1-height)+shiver)
      hand.set(stand.x+.44+shiver,at.y+mix(.36+r*.4,1.12,ease3(height)),stand.z)
      group.position.lerpVectors(home,hand,smooth(height,0,.12))
      group.position.y=Math.max(group.position.y,home.y)
      const tone=good?0x8ff5d0:off>0?0xff5a48:0xffc354
      k.marks.ring(group.position,.95,center,0xfff1cf,.55,band*.95)
      k.marks.ring(group.position,.95,Math.max(.06,v),tone,1,.045,good?.12:.04)
      k.panel.bead(i,height>.5?'on':'')
      if(over>.95) {
        falling=i;speed=0
        k.nami.play('fall',0,.5,.4,.4)
        k.sound.miss()
        yield* wait(1.1)
        return false
      }
      if(height>=1) break
    }
    k.wish.key=''
    k.panel.bead(i,'best');k.sound.chime(i)
    k.nami.rest('squat',0)
    yield* wait(.45,()=>{group.position.set(stand.x+.44,at.y+1.12,stand.z)})
    falling=i;speed=0
    k.nami.play('squat',0,.25,.2,.2)
    yield* wait(.55)
    return true
  }
  const ease3=(x:number)=>x*x*(3-2*x)
  return {
    count:rocks.length,
    /** Eine Bebenwelle lässt die Steine `from` bis `to` (ohne `to`) hochspringen. */
    bounce(from,to,power) {for(let i=from;i<Math.min(to,rocks.length);i++) {rocks[i].speed=power*(1.1-.05*i);rocks[i].rise=.001}},
    id:'stones',name:'Hebesteine',stat:'vigor',detail:'Halten, ohne zu reißen',reach:{spot,radius:2},
    *train(level) {
      const n=Math.min(5,3+Math.floor(level/3))
      k.panel.hints(['light','Halten = Kraft']);k.panel.beads(n)
      let slips=0
      for(let i=0;i<n;) {
        if(yield* lift(i,level)) i++
        else if(++slips>2) return false
      }
      return true
    },
    update(dt) {
      for(const [i,s] of rocks.entries()) {
        if(!s.rise) continue
        s.speed-=9.8*dt;s.rise+=s.speed*dt
        if(s.rise<=0) {
          s.rise=0
          k.sound.thud(.4+i*.1);k.cam.jolt(.03)
          k.sparks.burst('dust',s.home.x,at.y+.1,s.home.z,9,{color:0xd9c4a2,speed:1.6,size:.4,life:.8,up:.2,radius:.4,rim:true})
        }
        s.group.position.set(s.home.x,s.home.y+s.rise,s.home.z)
        s.group.rotation.z=s.rise*.3*(i%2?1:-1)
      }
      if(falling<0) return
      const {group,home}=rocks[falling]
      speed+=14*dt
      group.position.x=T.MathUtils.damp(group.position.x,home.x,7,dt)
      group.position.z=T.MathUtils.damp(group.position.z,home.z,7,dt)
      group.position.y-=speed*dt
      if(group.position.y>home.y) return
      group.position.copy(home)
      k.sound.thud(.5+falling*.14);k.cam.jolt(.05+.02*falling)
      k.sparks.burst('dust',home.x,at.y+.1,home.z,14,{color:0xd9c4a2,speed:1.9,size:.42,life:.9,up:.3,radius:.4,rim:true})
      k.sparks.burst('shard',home.x,at.y+.12,home.z,8,{color:0x9a6a42,shine:.8,speed:2,up:1.2,size:.06,life:.6})
      falling=-1
    },
    reset() {falling=-1;speed=0;for(const s of rocks) {s.rise=0;s.group.position.copy(s.home);s.group.rotation.z=0}}
  }
}

import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { clamp, mix, random, smooth, tau } from '../geometry'
import { chart, type Beat, type Kit, type Script, wait } from './kit'
import { place } from './layout'
import { foliage, thatch, timber } from './materials'
import { Sculpt } from './sculpt'
import type { Station } from './station'

const count=14,reach=1.6,cut=1.82,length=3.5,meet=.73
type Pole={side:number,z:number,angle:number,speed:number,state:'up'|'fall'|'cut'|'down',clock:number,grow:number,
  at:T.Vector3,v:T.Vector3,spin:T.Vector3,turn:T.Euler}

export interface Lane extends Station {
  readonly length:number
  /** Mitte der Bahn; `u` 0..1 von Nord nach Süd. */
  point(u:number,dx?:number,dy?:number,out?:T.Vector3):T.Vector3
  readonly poles:readonly Pole[]
  /** Stange neigt sich so, dass sie in `seconds` über der Mitte steht. */
  drop(i:number,seconds:number):void
  slice(i:number,power:number):void
  crash(i:number):void
  regrow():void
  sword(on:boolean):void
}

/** Bambusbahn im Westgarten: gespannte Stangen schnellen in den Weg, Nami schneidet sie im Gehen. */
export function bambooLane(k:Kit):Lane {
  const base=place('lane'),rng=random(77)
  const lower=new Sculpt(),upper=new Sculpt()
  const green=0x7fa548,pale=0xb9c878
  function stalk(s:Sculpt,from:number,to:number,r:number) {
    const rings:[number,number][]=[[from,r]]
    for(let y=from+.42;y<to-.08;y+=.46) rings.push([y-.018,r],[y,r*1.2],[y+.018,r])
    rings.push([to,r*.88])
    s.lathe(0,0,green,rings,9)
    for(let y=from+.42;y<to-.08;y+=.46) s.lathe(0,0,pale,[[y+.02,r*1.06],[y+.05,r*1.03]],9)
  }
  stalk(lower,0,cut,.046);stalk(upper,0,length-cut,.04)
  lower.lathe(0,0,0xe9e2b0,[[cut-.004,.036],[cut,.001]],9)
  function leaves(s:Sculpt,from:number,to:number,n:number,spread:number) {
    for(let i=0;i<n;i++) {
      const y=mix(from,to,rng()),a=rng()*tau,l=spread*(.5+.5*rng()),x=Math.cos(a)*l,z=Math.sin(a)*l
      s.tube(0x6c8f3c,[[0,y,0,.008],[x*.6,y+.2,z*.6,.005],[x,y+.16,z,.002]],4)
      for(let j=0;j<4;j++) {
        const u=.45+.18*j,b=a+(j%2?.8:-.8),w=.026,h=.2+.08*rng()
        const px=x*u,py=y+.2*Math.min(1,u*1.5)-.02,pz=z*u,dx=Math.cos(b)*h,dz=Math.sin(b)*h
        const c=[0x8fc04e,0x6da23f,0xb3cf62][(i+j)%3]
        s.tri([px,py,pz],[px+dx*.5-dz*w*2,py-.05,pz+dz*.5+dx*w*2],[px+dx,py-.13,pz+dz],c)
        s.tri([px,py,pz],[px+dx,py-.13,pz+dz],[px+dx*.5+dz*w*2,py-.05,pz+dz*.5-dx*w*2],c)
      }
    }
  }
  leaves(upper,.5,length-cut,9,.6)
  const leaf=foliage()
  function batch(shape:Sculpt,n:number) {
    const mesh=new T.InstancedMesh(shape.geometry(),leaf,n)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    mesh.position.copy(base)
    k.root.add(mesh)
    return mesh
  }
  const stumps=batch(lower,count),tips=batch(upper,count)
  // Hain dahinter, damit die Bahn im Grünen liegt.
  const tall=new Sculpt()
  stalk(tall,0,5.2,.05);leaves(tall,2,5.1,17,.85)
  const grove=batch(tall,30),pose=new T.Object3D()
  for(let i=0;i<30;i++) {
    const s=i<19?-1:1
    pose.position.set(s*(2.15+rng()*.65),-.06,s<0?-5.4+i*.6+rng()*.3:-5.2+(i-19)*1.05)
    if(s>0 && Math.abs(pose.position.z+6.4)<2) pose.position.z+=3
    pose.rotation.set((rng()-.5)*.14,rng()*tau,(rng()-.5)*.16)
    pose.scale.setScalar(.8+rng()*.5)
    pose.updateMatrix()
    grove.setMatrixAt(i,pose.matrix)
  }
  // Bodenhülsen und Spannseile, Trittmatten in der Mitte.
  const fittings=new Sculpt(),mats=new Sculpt()
  const poles:Pole[]=Array.from({length:count},(_,i)=>{
    const side=i%2?1:-1,z=-4.4+i*.67
    fittings.lathe(side*reach,z,0x4b3a3a,[[0,.12],[.1,.12],[.13,.09],[.2,.085],[.2,.05]],12)
    fittings.box(side*(reach+.16),.05,z,.34,.1,.1,0x7a5236)
    return {side,z,angle:0,speed:0,state:'up',clock:0,grow:1,at:new T.Vector3(),v:new T.Vector3(),spin:new T.Vector3(),turn:new T.Euler()}
  })
  for(let i=0;i<10;i++) mats.box(0,.018,-4.6+i*1.02,1.5,.036,.98,i%2?0xcdb877:0xc1aa6a)
  for(const s of [-1,1]) for(let i=0;i<10;i++) mats.box(s*.72,.022,-4.6+i*1.02,.07,.04,.98,0x345a4a)
  const metal=fittings.into(k.root,timber),straw=mats.into(k.root,thatch)
  metal.position.copy(base);straw.position.copy(base)
  k.world.createCollider(R.ColliderDesc.cuboid(.05,.6,4.9).setTranslation(base.x-reach-.1,base.y+.6,base.z))

  // Übungsschwert für Hand und Bahn, unabhängig von der Waffe, die Nami gerade trägt.
  const blade=new Sculpt(),sword=new T.Group()
  blade.tube(0x5b2a2a,[[0,.1,0,.019],[0,-.12,0,.02]],8)
  blade.oval(0,-.135,0,.05,.012,.04,0xd8a64e)
  blade.grid(6,10,(_,v)=>v<.08?0x9aa7b5:0xe8f2f8,(u,v)=>{const a=u*tau;return [Math.cos(a)*.007,-.15-v*.8,Math.sin(a)*.024*(1-v**6)-.05*v*v]})
  blade.into(sword,timber)
  sword.visible=false
  let hand:T.Object3D|undefined

  function drop(i:number,seconds:number) {const p=poles[i];if(p.state!=='up') return;p.state='fall';p.clock=-seconds;p.speed=seconds;k.sound.rim()}
  const tip=new T.Vector3()
  function slice(i:number,power:number) {
    const p=poles[i]
    p.state='cut';p.clock=0
    p.at.set(p.side*(reach-Math.sin(p.angle)*cut),Math.cos(p.angle)*cut,p.z)
    p.v.set(-p.side*(1.2+Math.random()),2.3+power,(Math.random()-.2)*1.6)
    p.spin.set((Math.random()-.5)*5,(Math.random()-.5)*3,p.side*(3+2*Math.random()))
    p.turn.set(0,0,p.side*p.angle)
    p.speed=-5
    tip.copy(base).add(p.at)
    k.sound.cut(.8+.4*power);k.sound.wood(.4)
    k.sparks.burst('shard',tip.x,tip.y,tip.z,8+6*power,{color:0xe9e2b0,blend:green,shine:1,speed:2.4,size:.07,life:.7})
    k.sparks.burst('leaf',tip.x-p.side*.3,tip.y+.8,tip.z,7+5*power,{color:0x8fc04e,blend:0xd8e58a,speed:1.5,size:.1,life:1.8,gravity:1.4})
  }
  function crash(i:number) {
    const p=poles[i]
    p.state='down';p.clock=0;p.speed=6
  }
  const p0=new T.Vector3()
  const point:Lane['point']=(u,dx=0,dy=0,out=new T.Vector3())=>out.set(base.x+dx,base.y+dy,base.z-5.2+u*10)
  const stand=point(0)
  function hurt() {
    k.nami.play('fall',.03,.34,.26,.12)
    k.sound.thud(.5);k.cam.jolt(.05)
  }
  return {
    id:'lane',name:'Bambusbahn',stat:'power',detail:'Im Gehen schneiden',reach:{spot:stand,radius:1.8},length:10,poles,point,drop,slice,crash,
    regrow() {for(const p of poles) if(p.state!=='up') {p.state='up';p.grow=0;p.angle=0;p.speed=0}},
    sword(on) {
      hand??=k.scene.getObjectByName('Sleeve1')
      if(!hand) return
      const holder=hand.children.find(o=>!o.name && o.type==='Object3D')??hand
      if(sword.parent!==holder) holder.add(sword)
      sword.position.set(0,-.53,-.01)
      sword.rotation.set(1.45,0,0)
      sword.visible=on
    },
    *train(level) {
      this.sword(k.story.state.weapon===0)
      const n=Math.min(count,8+Math.floor(level*.65)),pace=1.18-level*.058,rng=random(level*13+5)
      const beats:Beat[]=[]
      for(let i=0,at=1.7;i<n;i++) {
        const dodge=level>=3 && i>1 && rng()<.1+level*.016
        beats.push({at,key:dodge?'dodge':poles[i].side>0?'light':'heavy',tag:i})
        at+=pace*(rng()<.2+level*.03?.62:1)
      }
      k.nami.put(stand);k.nami.face(Math.PI,true);k.nami.rest('swing',0)
      k.cam.cut(point(.06,-2.4,1.2),point(.1,.1,1.25),42,1)
      k.panel.hints(['light','von links'],['heavy','von rechts'],['dodge','Eisen: zurück'])
      const released=beats.map(()=>false),lead=Math.min(.95,pace*.95)
      let back=0,missed=0
      const z=(i:number)=>poles[beats[i].tag].z
      try {
        const tally=yield* chart(k,beats,{window:.17-level*.006,perfect:.065-level*.002,lead,size:.46,alias:{parry:'heavy',jump:'dodge'},
          where:(b,_,out)=>out.set(base.x+poles[b.tag].side*.28,base.y+1.36,base.z+poles[b.tag].z),
          frame:(time,dt,next)=>{
            beats.forEach((b,i)=>{if(!released[i] && b.at-time<lead) {released[i]=true;drop(b.tag,b.at-time)}})
            // Nami steht zum Schlag genau vor der Stange und geht dazwischen weiter.
            const i=Math.min(next,beats.length-1),from=i?z(i-1):-5.2+1,to=z(i),t0=i?beats[i-1].at+.12:.6,t1=beats[i].at-.16
            const u=smooth(time,t0,Math.max(t0+.1,t1))
            back=Math.max(0,back-dt*2.2)
            const along=mix(from,to,u)-.62
            k.nami.position.set(base.x,base.y,base.z+along-.7*smooth(back,0,.6))
            k.cam.now.eye.lerp(p0.set(base.x-2.5,base.y+1.35,base.z+along+2.5),1-Math.exp(-dt*3))
            k.cam.now.look.lerp(p0.set(base.x+.15,base.y+1.2,base.z+along+.35),1-Math.exp(-dt*4))
            if(!k.nami.acting) k.nami.rest('swing',.04+.36*clamp(1-(beats[i].at-time)/lead,0,1))
          },
          judge:(b,_,g,pressed)=>{
            k.effort(.4)
            if(b.key==='dodge') {
              crash(b.tag)
              if(g) {back=1;k.nami.play('squat',.1,.4,.2,.1);k.sound.whoosh(.8)} else {hurt();missed++}
            } else if(g) {
              k.nami.play('swing',.46,.78,.22)
              slice(b.tag,g);k.pace=g===2?.16:.55;k.cam.jolt(.018*g)
            } else {crash(b.tag);hurt();missed++;if(pressed) k.nami.play('swing',.46,.8,.2)}
          }})
        k.pace=1
        k.nami.rest('swing',.99)
        yield* wait(.9)
        return tally.ratio>=.72
      } finally {this.sword(false)}
    },
    update(dt) {
      let dirty=false
      const step=dt*k.pace
      poles.forEach((p,i)=>{
        const moving=p.state!=='up' || p.grow<1 || Math.abs(p.angle)>.001
        if(!moving) return
        dirty=true
        if(p.grow<1) p.grow=Math.min(1,p.grow+dt*.8)
        if(p.state==='fall') {
          p.clock+=step
          const u=1+p.clock/Math.max(.1,p.speed)
          p.angle=meet*Math.min(1.35,u**2.3)
        } else if(p.state==='down') {
          p.speed+=9*step;p.angle+=p.speed*step
          if(p.angle>1.5) {
            p.angle=1.5
            if(!p.clock) {
              p.clock=1
              k.sound.crack();k.cam.jolt(.04)
              k.sparks.burst('dust',base.x,base.y+.08,base.z+p.z,12,{color:0xdcc79a,speed:1.8,size:.45,life:.9,up:.3,radius:.9})
            }
          }
        } else if(p.state==='cut') {
          p.clock+=step
          // Der Stumpf federt zurück, die Spitze fliegt.
          p.speed+=(-(p.angle-.1)*90-p.speed*5)*step;p.angle+=p.speed*step
          p.v.y-=9.8*step
          p.at.addScaledVector(p.v,step)
          p.turn.x+=p.spin.x*step;p.turn.y+=p.spin.y*step;p.turn.z+=p.spin.z*step
          if(p.at.y<.08) {
            p.at.y=.08;p.v.set(p.v.x*.4,0,p.v.z*.4);p.spin.multiplyScalar(.2)
            p.turn.x=T.MathUtils.damp(p.turn.x,0,10,dt);p.turn.z=T.MathUtils.damp(p.turn.z,Math.sign(p.turn.z||1)*1.5,10,dt)
          }
        }
        pose.position.set(p.side*reach,.06,p.z);pose.rotation.set(0,0,p.side*p.angle);pose.scale.set(1,p.grow,1)
        pose.updateMatrix();stumps.setMatrixAt(i,pose.matrix)
        if(p.state==='cut') {pose.position.copy(p.at);pose.rotation.copy(p.turn);pose.scale.setScalar(1)}
        else {pose.position.x-=p.side*Math.sin(p.angle)*cut*p.grow;pose.position.y+=Math.cos(p.angle)*cut*p.grow}
        pose.updateMatrix();tips.setMatrixAt(i,pose.matrix)
      })
      if(dirty || !stumps.userData.ready) {
        if(!stumps.userData.ready) {
          stumps.userData.ready=true
          poles.forEach((p,i)=>{
            pose.position.set(p.side*reach,.06,p.z);pose.rotation.set(0,0,0);pose.scale.setScalar(1);pose.updateMatrix();stumps.setMatrixAt(i,pose.matrix)
            pose.position.y+=cut;pose.updateMatrix();tips.setMatrixAt(i,pose.matrix)
          })
        }
        stumps.instanceMatrix.needsUpdate=tips.instanceMatrix.needsUpdate=true
      }
    },
    reset() {this.regrow();this.sword(false)}
  }
}

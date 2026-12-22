import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type { Blow, Target } from '../contracts'
import { clamp, random, tau } from '../geometry'
import type { Figure } from '../story/cast'
import { type Kit, type Script, wait } from './kit'
import { place } from './layout'
import { lacquer, thatch, timber } from './materials'
import { Sculpt } from './sculpt'
import type { Stat, Station } from './station'

export type Riser=readonly [x:number,z:number,h:number]
export interface Court {
  leap:Station
  spar:Station
  /** Pfosten fahren aus dem Sand. Positionen relativ zum Hofkreis. */
  raise(list:readonly Riser[],radius?:number):void
  top(i:number,out?:T.Vector3):T.Vector3
  /** Strohbündel auf den Pfosten; `cutAll` schneidet sie rundum. */
  bundles(on:boolean):void
  cut(i:number):void
  cutAll():void
  lower(at?:number):void
  /** Schwertarm der Lehrerin: raise 0..1 = ausgeholt, cut 0..1 = durchgezogen. */
  arm(f:Figure,raise:number,cut:number,guard?:number):void
  bokken(f:Figure,on:boolean):void
}
const course:Riser[]=[[-4.7,2.3,.55],[-5.4,-.1,.85],[-4.6,-2.2,1.2],[-2.4,-2.75,1.5],[0,-2.2,1.8],[2.4,-2.7,2.1],[4.7,-2,2.4],[5.3,.5,2.65]]

export function court(k:Kit):Court {
  const base=place('ring'),most=9,height=3
  const shape=new Sculpt()
  shape.lathe(0,0,0x7d5638,[[-height,.46],[-.16,.46],[-.14,.5],[-.03,.5],[0,.47],[0,.001]],20)
  shape.lathe(0,0,0xb8323c,[[-.34,.468],[-.24,.468]],20)
  for(let i=0;i<3;i++) shape.lathe(0,0,0xcaa053,[[-.62-i*.06,.472],[-.6-i*.06,.485],[-.58-i*.06,.472]],20)
  const posts=new T.InstancedMesh(shape.geometry(),timber,most)
  posts.castShadow=posts.receiveShadow=true
  posts.frustumCulled=false
  posts.position.copy(base)
  k.root.add(posts)
  const sheaf=new Sculpt()
  for(let i=0;i<9;i++) {const a=i*tau/9;sheaf.tube(i%2?0xd9b56a:0xe8cc88,[[.1*Math.cos(a),0,.1*Math.sin(a),.05],[.11*Math.cos(a),.55,.11*Math.sin(a),.052],[.16*Math.cos(a),1.02,.16*Math.sin(a),.02]],6)}
  sheaf.rope(0,0,.24,.34,.165,.02,0xb8323c,3);sheaf.rope(0,0,.66,.74,.165,.02,0xb8323c,2.5)
  const straw=new T.InstancedMesh(sheaf.geometry(),thatch,most),tops=new T.InstancedMesh(sheaf.geometry(),thatch,most)
  for(const m of [straw,tops]) {m.castShadow=true;m.frustumCulled=false;m.visible=false;m.position.copy(base);k.root.add(m)}
  const list=Array.from({length:most},()=>{
    const body=k.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(base.x,base.y-height*2,base.z))
    const collider=k.world.createCollider(R.ColliderDesc.cylinder(height/2,.47),body)
    collider.setEnabled(false)
    return {x:0,z:0,h:0,goal:0,r:1,body,collider,sway:0,cut:-1,tilt:0}
  })
  const pose=new T.Object3D()
  let swaying=0,bundled=false
  function raise(next:readonly Riser[],radius=1) {
    next.forEach(([x,z,h],i)=>{const p=list[i];p.x=x;p.z=z;p.goal=h;p.r=radius;p.sway=0;p.cut=-1;p.collider.setRadius(.47*radius);p.collider.setEnabled(true)})
    for(let i=next.length;i<most;i++) list[i].goal=0
    k.sound.thud(.4)
  }
  function lower(at=-1) {
    if(at>=0) {list[at].goal=0;return}
    for(const p of list) p.goal=0
    swaying=0
  }
  const top:Court['top']=(i,out=new T.Vector3())=>out.set(base.x+list[i].x,base.y+list[i].h,base.z+list[i].z)

  // Holzschwert der Lehrerin, mit einer feinen Spur beim Schlag.
  const wood=new Sculpt(),bokken=new T.Group()
  wood.tube(0x4a2c24,[[0,.11,0,.018],[0,-.13,0,.019]],8)
  wood.tube(0x9a6a42,[[0,-.14,0,.019],[0,-.5,-.012,.018],[0,-.86,-.05,.014],[0,-.93,-.062,.002]],8)
  wood.into(bokken,lacquer)
  bokken.rotation.set(.98,0,0)
  function holdSword(f:Figure,on:boolean) {
    if(on) f.hands[1].add(bokken)
    else bokken.removeFromParent()
  }
  function arm(f:Figure,raised:number,cut:number,guard=0) {
    const up=raised*(1-cut)
    f.hands.forEach((hand,i)=>{
      const elbow=hand.parent!,shoulder=elbow.parent!,s=i?1:-1
      const lift=.92+1.75*up-.52*cut+.3*guard,bend=1.02+.2*up-.82*cut+.25*guard
      shoulder.rotation.set(lift,s*-.34+(i?-.1:.12)-.4*guard*s,s*(.12+.12*up),'YXZ')
      elbow.rotation.x=bend
    })
  }

  function slice(i:number) {
    const p=list[i]
    p.cut=0
    k.sparks.burst('shard',base.x+p.x,base.y+p.h+.5,base.z+p.z,9,{color:0xe8cc88,shine:1,speed:3,up:1.4,size:.08,life:.9})
  }

  let progress=0
  const ringAt=new T.Vector3()
  const leap:Station={
    id:'leap',name:'Sprungpfosten',stat:'vigor',detail:'Ohne Bodenkontakt bis zum Gong',free:true,reach:{spot:place('ring',-5.2,0,3.1),radius:1.6},
    *train(level):Script<boolean> {
      const n=Math.min(course.length,5+Math.floor(level/2.5)),scale=.72+level*.045
      raise(course.slice(0,n).map(([x,z,h],i)=>[x,z,.45+(h-.45)*scale+(i%2?level*.018:0)] as const),1.16-level*.05)
      k.panel.beads(n)
      const limit=34-level*1.5
      let clock=0,started=false
      progress=0
      yield* wait(1.1)
      swaying=Math.max(0,level-3)*.05
      k.say('Von Pfosten zu Pfosten. Der Sand ist Wasser, Nami.')
      for(;;) {
        const dt=yield
        const p=k.hero.position
        if(started) clock+=dt
        if(Math.hypot(p.x-base.x,p.z-base.z)>11) return false
        const ground=p.y<base.y+.2
        if(started && (ground || clock>limit)) {
          if(progress) k.sound.miss()
          k.say(clock>limit?'Zu langsam. Noch mal vom ersten.':['Nass. Noch mal.','Schau auf die Landung, nicht auf den Absprung.','Wieder von vorn. Das ist der Trick daran.'][Math.floor(Math.random()*3)])
          started=false;progress=0;clock=0
          for(let i=0;i<n;i++) k.panel.bead(i,'')
          for(const [i,[,,h]] of course.entries()) if(i<n && list[i].goal<.1) list[i].goal=.45+(h-.45)*scale
        }
        const q=list[progress]
        top(progress,ringAt)
        ringAt.y+=.05
        const pulse=.5+.5*Math.sin(clock*5+k.time*4)
        k.marks.ring(ringAt,.95,.5+.12*pulse,0xff9be4,.95,.04,.1)
        if(progress+1<n) {top(progress+1,ringAt);ringAt.y+=.05;k.marks.ring(ringAt,.6,.5,0xffdfa0,.4,.03)}
        if(Math.hypot(p.x-base.x-q.x,p.z-base.z-q.z)<.47*q.r+.22 && Math.abs(p.y-base.y-q.h)<.16) {
          k.panel.bead(progress,'best');k.sound.chime(progress);k.effort(.5)
          k.sparks.ring(base.x+q.x,base.z+q.z,1.1,0xff9be4,1.4,base.y+q.h+.06)
          started=true
          // Ab Stufe 6 gibt der verlassene Pfosten nach.
          if(level>=6 && progress) list[progress-1].goal=.02
          if(++progress===n) {k.sound.gong();yield* wait(1.1);return true}
        }
        const left=1-clock/limit
        if(started) {top(Math.min(progress,n-1),ringAt);ringAt.y+=.05;k.marks.ring(ringAt,1.25,.8*left+.05,left<.25?0xff5a48:0xfff1cf,.35,.02)}
      }
    },
    update(dt,t) {
      let moved=false
      list.forEach((p,i)=>{
        const before=p.h
        p.h+=clamp(p.goal-p.h,-dt*2.4,dt*1.9)
        const going=p.h!==before
        if(going && Math.random()<dt*16) k.sparks.burst('dust',base.x+p.x,base.y+.06,base.z+p.z,2,{color:0xe4cfa4,speed:1,size:.4,life:.8,radius:.5,rim:true})
        if(!going && !p.h && !posts.visible) return
        moved=true
        const a=swaying*Math.sin(t*1.5+i*1.7),x=p.x+a,z=p.z+swaying*.5*Math.cos(t*1.2+i)
        p.sway=a
        p.body.setNextKinematicTranslation({x:base.x+x,y:base.y+p.h-height/2,z:base.z+z})
        if(p.h<=0) {p.collider.setEnabled(false)}
        pose.position.set(x,p.h,z);pose.rotation.set(0,i,0);pose.scale.set(p.r,1,p.r);pose.updateMatrix()
        posts.setMatrixAt(i,pose.matrix)
        if(bundled) {
          if(p.cut>=0) p.cut+=dt
          pose.scale.set(1,p.cut>=0?.46:1,1);pose.rotation.set(0,i,0);pose.updateMatrix();straw.setMatrixAt(i,pose.matrix)
          const c=Math.max(0,p.cut),out=c*2.4,d=Math.hypot(p.x,p.z)||1
          pose.position.set(x+p.x/d*out,Math.max(.14,p.h+.5+2.4*c-5*c*c),z+p.z/d*out)
          pose.rotation.set(c*4,i+c*3,c*5);pose.scale.set(1,p.cut>=0?.52:.0001,1);pose.updateMatrix();tops.setMatrixAt(i,pose.matrix)
        }
      })
      posts.visible=list.some(p=>p.h>0)
      straw.visible=tops.visible=bundled && posts.visible
      if(moved) posts.instanceMatrix.needsUpdate=straw.instanceMatrix.needsUpdate=tops.instanceMatrix.needsUpdate=true
    },
    reset() {lower();bundled=false;progress=0}
  }

  const lowest=():Stat=>{
    const s=k.story.state
    return (['power','vigor','focus'] as const).reduce((a,b)=>s[b]<s[a]?b:a)
  }
  const spar:Station={
    id:'spar',name:'Übungskampf',get stat(){return lowest()},detail:'Fünf saubere Treffer gegen Sora',free:true,reach:{spot:place('ring',0,0,1.9),radius:1.5},
    *train(level):Script<boolean> {
      const {battle,hero}=k,goal=5,rng=random(level*7+Date.now()%97)
      const sora=k.bring('sora',place('ring',0,0,-2.4),hero.position)
      const p=sora.root.position,body=new T.Vector3()
      let wins=0,losses=0,mode:'watch'|'wind'|'cut'|'rest'|'reel'|'ward'='watch',clock=1.5,raise_=0,cut=0,poise=60,chain=0,side=1,ward=0,push=0
      const from=new T.Vector3(),shove=new T.Vector3()
      holdSword(sora,true)
      sora.pose='guard';sora.mood='stern'
      k.panel.beads(goal*2)
      const speed=2.1+level*.14,windup=.66-level*.028,hurt=7+level
      const target:Target={
        name:'Sora',position:p,radius:.5,height:1.8,
        get alive(){return true},get broken(){return mode==='reel'},
        hit(blow:Blow) {
          shove.subVectors(p,blow.from).setY(0).normalize()
          // Sora liest einfache Schläge. Nach ihrem eigenen Angriff oder mit Wucht ist sie offen.
          const open=mode==='rest' || mode==='reel' || mode==='cut'
          if(!open && blow.poise<24 && rng()<.3+level*.05) {
            ward=.34;push=.6
            k.sound.parry(.6);k.sound.wood(1)
            k.sparks.burst('shard',p.x-shove.x*.5,p.y+1.2,p.z-shove.z*.5,10,{color:0xffe3a6,speed:3,size:.07,life:.3})
            return
          }
          poise-=blow.poise
          push=1+blow.push*.12
          k.sound.drum(.8)
          k.sparks.burst('dust',p.x,p.y+1.1,p.z,6,{color:0xe9d8b8,speed:1.4,size:.3,life:.5})
          if(hitRest>0) return
          hitRest=.34
          k.panel.bead(wins,'best');wins++;k.sound.chime(wins)
          if(poise<=0) {poise=60;mode='reel';clock=1.5;sora.pose='afraid'}
          else if(mode==='watch') {mode='rest';clock=.4}
        }
      }
      let hitRest=0
      battle.targets.add(target)
      k.late=()=>arm(sora,raise_,cut,ward>0?1:0)
      const warn=(battle as unknown as {warn?:(p:T.Vector3,s:number)=>void}).warn
      try {
        k.say('Regeln wie draußen. Nur dass ich danach Tee koche.')
        for(;;) {
          const dt=yield
          const me=hero.position,dx=me.x-p.x,dz=me.z-p.z,d=Math.hypot(dx,dz)||1
          if(Math.hypot(me.x-base.x,me.z-base.z)>9) {k.say('Der Hof ist hier drüben.');return false}
          clock-=dt;ward=Math.max(0,ward-dt);hitRest=Math.max(0,hitRest-dt)
          sora.yaw=Math.atan2(dx,-dz)
          push*=Math.exp(-dt*6)
          let fx=-shove.x*-push*3,fz=-shove.z*-push*3
          if(mode==='watch') {
            sora.pose='guard'
            raise_=T.MathUtils.damp(raise_,.12,8,dt);cut=T.MathUtils.damp(cut,0,8,dt)
            const want=clock<.35?1.7:2.7,go=clamp(d-want,-1,1)*speed
            fx+=dx/d*go-dz/d*side*speed*.42;fz+=dz/d*go+dx/d*side*speed*.42
            if(rng()<dt*.5) side=-side
            if(clock<=0 && d<2.5) {mode='wind';clock=windup*(chain?.72:1);warn?.call(battle,body.set(p.x,p.y+1.5,p.z),clock);k.sound.whoosh(.5)}
          } else if(mode==='wind') {
            raise_=Math.min(1,raise_+dt/(windup*.5));cut=0
            fx+=dx/d*.6;fz+=dz/d*.6
            if(clock<=0) {mode='cut';clock=.16;from.copy(p);k.sound.whoosh(.9)}
          } else if(mode==='cut') {
            cut=Math.min(1,cut+dt/.1)
            if(d>1.1) {fx+=dx/d*7;fz+=dz/d*7}
            if(clock<=0) {
              if(d<2.15) {
                if(battle.state.life<=hurt+6) battle.heal(60)
                const result=battle.wound({damage:hurt,from:p,push:3})
                if(result==='parry') {poise-=34;mode='reel';clock=1.25;sora.pose='afraid';k.say(['Genau da.','Gut. Noch mal so.','Ja!'][Math.floor(rng()*3)])}
                else if(result==='hit') {k.panel.bead(goal+losses,'bad');losses++}
              }
              if(mode==='cut') {
                const again=chain<Math.floor(level/3) && rng()<.6
                chain=again?chain+1:0
                mode=again?'watch':'rest';clock=again?.05:.75-level*.035
              }
            }
          } else {
            raise_=T.MathUtils.damp(raise_,mode==='reel'?.4:0,9,dt);cut=T.MathUtils.damp(cut,mode==='reel'?0:.55,9,dt)
            if(clock<=0) {mode='watch';clock=.7+rng()*(1.3-level*.08)}
          }
          p.x+=fx*dt;p.z+=fz*dt
          const ox=p.x-base.x,oz=p.z-base.z,far=Math.hypot(ox,oz)
          if(far>4.2) {p.x=base.x+ox/far*4.2;p.z=base.z+oz/far*4.2}
          if(d<.85) {p.x-=dx/d*(.85-d);p.z-=dz/d*(.85-d)}
          if(wins>=goal) {k.sound.gong();return true}
          if(losses>=goal) return false
        }
      } finally {
        battle.targets.delete(target)
        k.late=null
        holdSword(sora,false)
        sora.rest()
        battle.heal(999)
      }
    },
    update() {},reset() {}
  }
  return {leap,spar,raise,top,lower,arm,bokken:holdSword,
    bundles(on) {bundled=on;for(const p of list) p.cut=-1},
    cut:slice,
    cutAll() {
      list.forEach((p,i)=>{if(p.h>.1 && p.cut<0) slice(i)})
      k.sound.cut(1.3)
    }}
}

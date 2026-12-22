import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { clamp, mix, random, smooth, tau } from '../geometry'
import { arc, chart, holding, type Kit, type Script, wait } from './kit'
import { place } from './layout'
import { calm, curtain, foliage, light, part, poolWater, stone, thatch, timber } from './materials'
import { Sculpt, sheet } from './sculpt'
import type { Station } from './station'

const depth=.36,half={x:2.05,z:4.5}
const granite=0x7f8487,moss=0x6f8a3c
/** Balancepfähle vom Nordrand bis kurz vor den Wasserfall: x, z, Höhe. */
const piles:[number,number,number][]=[[0,-3.7,.92],[.85,-2.5,1.04],[-.5,-1.4,1.16],[.65,-.15,1.28],[-.6,1.1,1.4],[.35,2.35,1.52]]

export interface Garden {
  balance:Station
  breath:Station
  readonly seat:T.Vector3
  pile(i:number,out?:T.Vector3):T.Vector3
  ripple(x:number,z:number,size:number):void
  splash(p:T.Vector3,power?:number):void
  /** Laternen 0..1, einzeln. */
  lanterns:{position:T.Vector3,lit:number}[]
  /** Wirbel um den dritten Pfahl: `lift` 0..1 hebt die Laternen, `turn` dreht sie (rad/s). */
  gale:{lift:number,turn:number}
  /** Atem im Wasserfall. `cold` lässt die Ruhe schneller schwinden, `breaks` sind Aussetzer, die man abfangen muss. */
  breathe(o:{span:number,tolerance:number,unrest:number,breaks?:number,limit?:number,silent?:boolean}):Script<boolean>
  /** Gleichgewicht auf einem Pfahl. Ergebnis false = ins Wasser. */
  hold(i:number,o:{span:number,unrest:number,silent?:boolean}):Script<boolean>
  hop(from:T.Vector3,to:T.Vector3,seconds?:number):Script
  fall(i:number):Script
}

export function garden(k:Kit):Garden {
  const at=place('pool'),cliff=place('falls'),rng=random(612)
  const rocks=new Sculpt(),rim=new Sculpt(),plants=new Sculpt(),wood=new Sculpt(),paper=new Sculpt(),floor=new Sculpt()
  // Beckenrand aus einzelnen Steinen, nach Süden offen zum Wasserfall.
  const edge=(a:number,r=1):[number,number]=>{
    const c=Math.cos(a),s=Math.sin(a)
    return [Math.sign(c)*Math.abs(c)**.72*half.x*r,Math.sign(s)*Math.abs(s)**.72*half.z*r]
  }
  for(let i=0;i<38;i++) {
    const a=i*tau/38+rng()*.07,[x,z]=edge(a,1.06),w=.27+rng()*.17
    if(z>3.9 && Math.abs(x)<1.5) continue
    rim.boulder(x,.12+rng()*.07,z,w*1.15,.25+rng()*.15,w,i*1.9,[granite,0x8d8a86,0x6f767c][i%3],moss,2)
    if(i%2) k.world.createCollider(R.ColliderDesc.ball(w*1.05).setTranslation(at.x+x,at.y+.1,at.z+z))
  }
  // Felswand mit Absatz: große Blöcke hinten, kleinere davor.
  const wall:[number,number,number,number,number,number][]=[
    [-1.75,1.1,1.5,1.25,1.5,1.15],[0,1.35,1.95,1.45,1.75,1.1],[1.8,1.05,1.5,1.2,1.5,1.2],
    [-1.35,2.7,1.95,1.1,1.1,1],[1.3,2.75,1.95,1.15,1.15,1],[0,3.0,2.15,1.1,.82,.95],
    [-2.1,.5,.55,.75,.75,.7],[2.1,.45,.5,.72,.7,.72],[-1.15,.55,.6,.6,.72,.55],[1.1,.5,.62,.62,.7,.55],
    [-.95,3.65,1.5,.55,.5,.55],[.98,3.7,1.48,.6,.55,.55],[-2,3.4,2.3,.7,.65,.7],[2.05,3.3,2.25,.7,.7,.7]
  ]
  wall.forEach(([x,y,z,w,h,d],i)=>{
    rocks.boulder(x,y,z,w,h,d,i*2.7+11,[0x6d767d,0x7b7f82,0x5f6b74][i%3],moss,4)
    k.world.createCollider(R.ColliderDesc.ball(Math.min(w,d)).setTranslation(cliff.x+x,cliff.y+y,cliff.z+z))
  })
  // Sitzstein mitten unter dem Fall, oben flach geschliffen.
  rim.boulder(0,.2,3.95,.62,.36,.52,77,0x6b7278,0x6b7278,3)
  const seat=place('pool',0,.5,3.95)
  floor.grid(30,5,(_,v)=>new T.Color(0x0c2f38).lerp(new T.Color(0x3d7f78),v),(u,v)=>{const [x,z]=edge(u*tau,v);return [x,.02+.1*v**3,z]})
  // Schwertlilien und Farn am Rand.
  for(let i=0;i<22;i++) {
    const a=rng()*tau,[x,z]=edge(a,1.16+rng()*.08)
    if(z>3.4) continue
    for(let j=0;j<6;j++) {
      const b=rng()*tau,l=.3+.4*rng(),w=.014+rng()*.01,dx=Math.cos(b)*l*.42,dz=Math.sin(b)*l*.42,c=[0x4f8f3c,0x7db54c,0x3d7a4a][j%3]
      plants.quad([x-w,.05,z],[x+w,.05,z],[x+dx*.45+w,l*.72,z+dz*.45],[x+dx*.45-w,l*.72,z+dz*.45],c)
      plants.tri([x+dx*.45-w,l*.72,z+dz*.45],[x+dx*.45+w,l*.72,z+dz*.45],[x+dx,l*.96,z+dz],c)
    }
    if(i%3===0) {
      const h=.56+rng()*.2
      plants.tube(0x5d9a45,[[x,0,z,.009],[x+.02,h,z,.007]],4)
      for(let j=0;j<5;j++) {const b=j*tau/5;plants.oval(x+.02+.045*Math.cos(b),h+(j%2?.03:-.01),z+.045*Math.sin(b),.042,.026,.03,j%2?0x8a6be0:0xb79bff,b,7)}
      plants.oval(x+.02,h+.015,z,.018,.018,.018,0xffd45c,0,6)
    }
  }
  const tops=piles.map(([x,z,h],i)=>{
    const r=.185-.008*i
    wood.lathe(x,z,0x6a4a34,[[0,r*1.1],[h-.05,r],[h-.02,r*1.06],[h,r*.98],[h,.001]],14)
    wood.rope(x,z,h-.26,h-.17,r*1.02,.018,0xd8b36a,3)
    k.world.createCollider(R.ColliderDesc.cylinder(h/2,r).setTranslation(at.x+x,at.y+h/2,at.z+z))
    return place('pool',x,h,z)
  })
  // Schwimmende Papierlaternen.
  const buoys=Array.from({length:6},(_,i)=>{
    const group=new T.Group(),frame=new Sculpt()
    frame.box(0,.01,0,.25,.03,.25,0x5a3a2a)
    for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]) frame.tube(0x3a2a2c,[[x*.1,.02,z*.1,.008],[x*.085,.27,z*.085,.007]],4)
    frame.box(0,.275,0,.2,.018,.2,0x3a2a2c)
    const glow=new Sculpt()
    glow.box(0,.145,0,.19,.235,.19,0xffb45a,.86)
    const core=glow.into(group,light.clone(),false)
    frame.into(group,timber)
    const [x,z]=edge(i*tau/6+.5,.72)
    group.position.copy(place('pool',x,depth,z*.82))
    k.root.add(group)
    return {position:group.position,home:group.position.clone(),lit:.25,core:core.material as T.MeshBasicNodeMaterial,group}
  })
  const still=new T.Group(),high=new T.Group()
  still.position.copy(at);high.position.copy(cliff)
  k.root.add(still,high)
  rim.into(still,stone);floor.into(still,stone);plants.into(still,foliage());wood.into(still,timber)
  rocks.into(high,stone)
  if(paper.indices.length) paper.into(still,thatch)
  const water=poolWater(at,place('falls',0,0,-.75))
  const surface=new T.Mesh(sheet(40,6,(u,v)=>{const [x,z]=edge(u*tau,v*1.03);return [x,depth,z]}),water.surface)
  still.add(surface)
  // Wasservorhang: oben schmal über die Lippe, unten breiter.
  const lip=3.5,veil=curtain()
  const fallSheet=(scale:number,push:number)=>sheet(26,26,(u,v)=>{
    const x=(u-.5)*(1.25+.75*v)*scale,bulge=Math.cos((u-.5)*Math.PI)*.16
    return [x,mix(lip,depth-.05,v),1.15-1.8*Math.sqrt(v)-bulge*v-push]
  })
  for(const [s,p] of [[1,0],[.72,.1]]) {
    const mesh=new T.Mesh(fallSheet(s,p),veil)
    mesh.renderOrder=2
    high.add(mesh)
  }
  const tmp=new T.Vector3(),eye=new T.Vector3(),look=new T.Vector3()
  function splash(p:T.Vector3,power=1) {
    water.ripple(p.x,p.z,1.2*power)
    k.sparks.burst('shard',p.x,at.y+depth,p.z,Math.round(26*power),{color:0xcff4ff,blend:0xffffff,shine:1.25,speed:2.2*power,up:3.6*power,radius:.25,size:.085,life:.9,gravity:9.8,drag:.3})
    k.sparks.burst('dust',p.x,at.y+depth+.1,p.z,Math.round(8*power),{color:0xdff6ff,speed:1.1,up:.7,size:.55,life:.8,radius:.2})
    k.sound.splash(power)
  }

  const force=holding(k,{rise:.62,fall:.56,inertia:5.5})
  function* breathe(o:Parameters<Garden['breathe']>[0]):Script<boolean> {
    let peace=0,phase=0,clock=0,inward=true,broken=0,shock=0
    const breaks=o.breaks??0
    force.set(.12)
    k.nami.put(seat);k.nami.face(0,true);k.nami.rest('meditate',0)
    for(;;) {
      const dt=yield
      clock+=dt
      if(clock>(o.limit??110)) return false
      // Einatmen, halten, lang ausatmen. Unruhe verschiebt die Längen.
      const wobble=1+o.unrest*.32*Math.sin(clock*.37+1.3)
      phase+=dt/(7.4*wobble*(1-.18*o.unrest))
      const u=phase%1,wave=u<.4?smooth(u,0,.4):u<.52?1:1-smooth(u,.52,.98)
      const breath=u<.46
      if(breath!==inward) {inward=breath;if(!o.silent) k.sound.breath(inward)}
      let goal=.14+.66*wave
      // Aussetzer: Der Atem stockt, der Kreis fällt. Wer sofort loslässt und neu ansetzt, hat den zweiten Atem.
      if(broken<breaks && peace>(broken+1)/(breaks+1)) {broken++;shock=2.6;k.cam.jolt(.09);k.sound.thud(.7);splash(seat,1.3)}
      if(shock>0) {
        shock-=dt
        goal=shock>1.5?.08:mix(.08,.72,smooth(1.5-shock,0,1.5))
        if(shock<=0) phase=Math.floor(phase)+.46
      }
      const v=force.step(dt,goal),gap=Math.abs(v-goal),good=gap<o.tolerance
      const gain=shock>0?1.5:1
      peace=clamp(peace+(good?gain*dt/o.span:-dt*(shock>0?.75:.42)/o.span),0,1)
      calm.value=T.MathUtils.damp(calm.value,peace,3,dt)
      part.value=T.MathUtils.damp(part.value,good?.25+.75*peace:.06,3,dt)
      k.effort(good?.1:.3)
      k.nami.rest('meditate',wave)
      tmp.copy(seat);tmp.y+=.78
      k.marks.ring(tmp,1.05,goal,0xfff1cf,.6,o.tolerance*.9)
      k.marks.ring(tmp,1.05,Math.max(.05,v),shock>0?0xff8a6a:good?0x8ff5d0:0x6fd0ff,1,.03,good?.1:.02)
      if(Math.random()<dt*(14-10*peace)) k.sparks.burst('shard',seat.x+(Math.random()-.5)*.5,seat.y+1.2,seat.z-.05,2,{color:0xdff7ff,shine:1.2,speed:1.1,up:.8,size:.06,life:.5,gravity:8})
      if(Math.random()<dt*1.4) water.ripple(seat.x+(Math.random()-.5)*2.4,seat.z-.8-Math.random(),.5)
      if(!o.silent) for(let i=0;i<8;i++) k.panel.bead(i,peace*8>i+.98?'best':peace*8>i+.4?'on':'')
      if(peace>=1) {k.wish.key='';return true}
    }
  }

  const gale={lift:0,turn:0},hub=place('pool',piles[2][0],depth,piles[2][1])
  let swirl=0,height=0
  let lean=0
  function* hold(i:number,o:{span:number,unrest:number,silent?:boolean}):Script<boolean> {
    let speed=0,time=0,gust=0,next=1.1+Math.random(),force=0
    lean=(Math.random()-.5)*.16
    const foot=tops[i]
    k.nami.put(foot);k.nami.face(0)
    while(time<o.span) {
      const dt=yield
      time+=dt
      const axis=k.panel.axis(k.stick)
      while(k.panel.take()) {/* Neigung kommt aus der gehaltenen Taste. */}
      next-=dt
      if(next<0) {
        force=(Math.random()>.5?1:-1)*(.5+o.unrest*1.25)*(.7+.5*Math.random())
        gust=1;next=2.2-o.unrest*.8+Math.random()*1.2
        k.sound.whoosh(.5+o.unrest*.5)
        // Blätter kündigen die Böe an, bevor sie drückt.
        k.sparks.burst('leaf',foot.x-Math.sign(force)*2.4,foot.y+1,foot.z,12,{color:0xffb7cf,blend:0xbfe3a0,speed:.7,dir:eye.set(Math.sign(force)*4.2,.2,0),size:.11,life:1.5,gravity:.5,drag:.5,radius:.8})
      }
      gust=Math.max(0,gust-dt*.85)
      const push=gust>0 && gust<.75?force*Math.sin(Math.PI*gust/.75):0
      const pull=lean*(2.3+o.unrest*1.5)
      speed+=(pull+push+axis*(4.1+o.unrest*1.2)-speed*1.15)*dt
      lean+=speed*dt
      k.wish.key='left';k.wish.axis=clamp(-(lean*3.2+speed*1.5),-1,1);k.wish.in=9
      k.effort(.15+.35*Math.abs(lean))
      k.nami.rest('balance',clamp(.5+lean*.55,0,1))
      k.nami.position.set(foot.x+lean*.07,foot.y,foot.z)
      // Lot am Fuß: Punkt in der Mitte heißt ruhig.
      tmp.set(foot.x,foot.y+.02,foot.z)
      const danger=Math.abs(lean)
      k.marks.ring(tmp,.6,.8,0xfff1cf,.4,.025)
      tmp.x+=lean*.42
      k.marks.ring(tmp,.6,.14,danger<.4?0x8ff5d0:danger<.75?0xffc354:0xff5a48,1,.06,.8)
      if(!o.silent) k.panel.bead(i,time/o.span>.5?'on':'')
      if(danger>1) return false
    }
    if(!o.silent) {k.panel.bead(i,'best');k.sound.chime(i)}
    return true
  }
  function* hop(from:T.Vector3,to:T.Vector3,seconds=.62):Script {
    const a=from.clone(),b=to.clone()
    k.sound.whoosh(.6)
    k.nami.toward(b)
    yield* wait(seconds,u=>{
      k.nami.rest('squat',.06+.2*Math.abs(u-.5))
      k.nami.put(arc(a,b,.85,u,tmp))
    })
    k.nami.put(b)
    k.sound.wood(.5)
    k.nami.rest('balance',.5)
  }
  function* fall(i:number):Script {
    const start=k.nami.position.clone(),side=Math.sign(lean)||1,end=place('pool',piles[i][0]+side*1,.05,piles[i][1])
    k.wish.key=''
    k.nami.play('fall',0,1,.8,.9)
    let wet=false
    yield* wait(.75,u=>{
      k.nami.put(arc(start,end,.3,Math.min(1,u*u*1.2),tmp))
      if(u>.72 && !wet) {wet=true;splash(end,1.5);k.cam.jolt(.06)}
    })
    yield* wait(1)
  }

  function path(i:number,out:T.Vector3,dx:number,dy:number,dz:number) {return out.set(tops[i].x+dx,at.y+dy,tops[i].z+dz)}
  const balance:Station={
    id:'balance',name:'Balancepfähle',stat:'focus',detail:'Im Lot bleiben',reach:{spot:place('pool',0,0,-5.6),radius:1.8},
    *train(level) {
      const n=Math.min(piles.length,3+Math.floor(level/2.5))
      k.panel.hints(['left','Links'],['right','Rechts'],['jump','Nächster Pfahl']);k.panel.beads(n)
      k.nami.put(balance.reach.spot);k.nami.face(Math.PI,true)
      k.cam.cut(path(0,eye,-3.6,1.9,-2.6),path(0,look,.2,1.35,.4),40,1)
      yield* wait(.6)
      yield* hop(balance.reach.spot,tops[0])
      let spills=0
      for(let i=0;i<n;) {
        k.cam.move(path(i,eye,-3.1,1.95,-2.5+.12*i),path(i,look,.15,1.6,.35),39,1.1)
        if(yield* hold(i,{span:4.6+level*.22,unrest:.12+level*.085})) {
          if(i+1<n) {
            const leap=yield* chart(k,[{at:.95,key:'jump',tag:i}],{window:.5,perfect:.12,lead:.9,size:.5,silent:true,where:(_,__,out)=>out.copy(tops[i+1]),judge() {}})
            if(!leap.hits) {yield* fall(i);if(++spills>2) return false;continue}
            yield* hop(tops[i],tops[i+1])
          }
          i++
        } else {
          yield* fall(i)
          k.panel.bead(i,'bad')
          if(++spills>2) return false
        }
      }
      return true
    },
    update() {},reset() {lean=0}
  }
  const breath:Station={
    id:'breath',name:'Wasserfall',stat:'focus',detail:'Atmen, bis das Wasser weicht',reach:{spot:place('pool',-2.55,0,3.3),radius:1.7},
    *train(level) {
      k.panel.hints(['light','Halten = einatmen']);k.panel.beads(8)
      k.cam.cut(place('pool',-1.1,1.35,-.2,eye),place('pool',0,1.25,4,look),38,1.1)
      k.cam.move(place('pool',.9,1.15,.6,eye),place('pool',0,1.2,4,look),34,26)
      return yield* breathe({span:13+level*1.5,tolerance:.17-level*.0085,unrest:level*.1,limit:75+level*4})
    },
    update(dt,t) {
      if(Math.random()<.3) k.sparks.burst('dust',cliff.x+(Math.random()-.5)*1.7,at.y+depth+.12,cliff.z-.75,1,{color:0xe9fbff,speed:.5,up:.6,size:.9,life:1.5})
      // Im Wirbel kreisen die Laternen um den dritten Pfahl; lässt er nach, finden sie von selbst zurück.
      if(gale.lift || height>.001) {
        height=T.MathUtils.damp(height,gale.lift,gale.lift>height?5:2.4,dt)
        if(gale.lift) swirl=(swirl+gale.turn*dt)%tau
        else swirl=T.MathUtils.damp(swirl,swirl>Math.PI?tau:0,3,dt)
      } else swirl=height=0
      for(const [i,b] of buoys.entries()) {
        b.group.position.y=b.home.y+.018*Math.sin(t*1.3+i)
        b.group.position.x=b.home.x+.09*Math.sin(t*.31+i*2)
        b.group.position.z=b.home.z+.11*Math.cos(t*.27+i)
        b.group.rotation.y=.3*Math.sin(t*.23+i)-swirl
        if(height) {
          const p=b.group.position,x=p.x-hub.x,z=p.z-hub.z,c=Math.cos(swirl),s=Math.sin(swirl),near=mix(1,1.7/Math.max(1.7,Math.hypot(x,z)),Math.min(1,height*1.6))
          p.set(hub.x+(x*c-z*s)*near,p.y+height*(1.5+.42*i),hub.z+(x*s+z*c)*near)
        }
        b.core.color.setScalar(.35+b.lit*(1.25+.12*Math.sin(t*9+i*3)))
      }
    },
    reset() {part.value=calm.value=gale.lift=gale.turn=0;force.set(0);for(const b of buoys) b.lit=.25}
  }
  return {balance,breath,seat,pile:(i,out=new T.Vector3())=>out.copy(tops[i]),ripple:water.ripple,splash,lanterns:buoys,gale,breathe,hold,hop,fall}
}

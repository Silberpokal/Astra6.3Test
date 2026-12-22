import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type { Cinema } from '../cinema'
import type { Combat } from '../combat'
import { stage, type Target } from '../contracts'
import { water, wild } from '../fauna/herds'
import { random, tau } from '../geometry'
import { hamlets } from '../hamlets'
import type { Hero } from '../player'
import { blocked } from '../streaming'
import { floor } from '../terrain'
import type { Land } from './body'
import { Clawd, type Around } from './mind'
import { pixels } from './pixels'
import { shop } from './shop'
import { shopSite } from './site'
import { troupe } from './skin'
import { rotors, swarm } from './swarm'
import { encounters } from './touch'

// Clawds in der Welt: wer wo wohnt, wer gerade da ist, und die Verbindung zu Nami, Kampf und Laden.

const coarse=matchMedia('(pointer:coarse)').matches
const most=coarse?9:15,sight=66,forget=88,cell=84
type Home={id:string,x:number,z:number,count:number,range:number,seed:number,live:number,/** Kein Platz gefunden: erst später wieder versuchen. */idle?:number}

export function clawd(scene:T.Scene,world:R.World,camera:T.PerspectiveCamera,hero:Hero,battle:Combat,cinema:()=>Cinema,notify:(text:string)=>void) {
  const bits=pixels(scene,camera),crew=troupe(scene,coarse?26:44),props=rotors(scene,coarse?10:20)
  // ---------- Boden und Hindernisse aus der Physik
  const ray=new R.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0}),fixed=R.QueryFilterFlags.ONLY_FIXED|R.QueryFilterFlags.EXCLUDE_SENSORS
  const land:Land={
    ground(x,z,y) {
      const base=floor(x,z),from=y>500?base+1.1:y+.55
      Object.assign(ray.origin,{x,y:from,z});Object.assign(ray.dir,{x:0,y:-1,z:0})
      const hit=world.castRay(ray,3,true,fixed)
      if(!hit) return base
      // Steckt der Ursprung in einem Körper, zählt das Gelände.
      return hit.timeOfImpact<.01?Math.max(base,Math.min(y,base+.3)):Math.max(base,from-hit.timeOfImpact)
    },
    free(x,y,z,dx,dz,reach) {
      Object.assign(ray.origin,{x,y,z});Object.assign(ray.dir,{x:dx,y:.18,z:dz})
      if(world.castRay(ray,reach,true,fixed)) return false
      const u=x+dx*reach,v=z+dz*reach
      return water(u,v)<floor(u,v)+.05
    }
  }
  const open=(x:number,z:number)=>{
    const y=floor(x,z)
    return y>.15 && water(x,z)<y-.03 && !blocked(x,z,.4) && Math.abs(floor(x+.8,z)-floor(x-.8,z))<1.3 && Math.abs(floor(x,z+.8)-floor(x,z-.8))<1.3
  }
  /** Freier Himmel und fester Boden: kein Auftauchen in Häusern. */
  function clear(x:number,z:number) {
    if(!open(x,z)) return false
    Object.assign(ray.origin,{x,y:floor(x,z)+9,z});Object.assign(ray.dir,{x:0,y:-1,z:0})
    const hit=world.castRay(ray,8.4,true,fixed)
    return !hit
  }

  // ---------- Wer wo wohnt
  const homes:Home[]=[
    {id:'pass-laden',x:shopSite.x-4,z:shopSite.z-7,count:2,range:6,seed:.21,live:0},
    {id:'pass-markt',x:3,z:50.5,count:3,range:9,seed:.63,live:0},
    {id:'pass-tor',x:1,z:33,count:2,range:7,seed:.87,live:0},
    {id:'pass-bruecke',x:-3,z:24,count:1,range:8,seed:.42,live:0},
    {id:'pass-wiese',x:52,z:22,count:2,range:11,seed:.74,live:0},
    {id:'pass-hain',x:-24,z:-12,count:2,range:10,seed:.16,live:0},
    ...hamlets.map((h,i):Home=>({id:`dorf-${i}`,x:h.x+5,z:h.z-7,count:4,range:13,seed:(i*.377+.13)%1,live:0}))
  ]
  const cells=new Map<string,Home|null>()
  function nature(i:number,j:number) {
    const key=`${i}:${j}`
    let h=cells.get(key)
    if(h===undefined) {
      if(cells.size>400) for(const [k,v] of cells) if(!v?.live) cells.delete(k)
      const rng=random(Math.imul(i,73856093)^Math.imul(j,19349663)^5171)
      rng();rng()
      h=null
      if(rng()<.62) for(let k=0;k<6 && !h;k++) {
        const x=(i+rng())*cell,z=(j+rng())*cell
        if(wild(x,z) && open(x,z)) h={id:`wild-${key}`,x,z,count:1+Math.floor(rng()**1.6*3),range:10,seed:rng(),live:0}
      }
      cells.set(key,h)
    }
    return h
  }
  const live:Clawd[]=[],spare:Clawd[]=[],owner=new Map<Clawd,Home>()
  let next=0,moved=0,struck=0
  const last=hero.position.clone()
  function enter(h:Home) {
    h.idle=20
    for(let i=0;i<h.count;i++) {
      let x=h.x,z=h.z,ok=false
      for(let k=0;k<16 && !ok;k++) {
        const a=(i*2.4+k*1.7+h.seed*9),r=Math.min(h.range,1.1*Math.sqrt(i+.3)*(1+k*.35))
        x=h.x+Math.sin(a)*r;z=h.z+Math.cos(a)*r;ok=clear(x,z)
      }
      if(!ok) continue
      const c=spare.pop()??new Clawd(land,bits)
      c.onHit=hit
      c.wake(`${h.id}-${i}`,x,z,land.ground(x,z,1e3),h.range,(h.seed+i*.381)%1)
      c.hx=h.x;c.hz=h.z
      owner.set(c,h);h.live++;live.push(c)
    }
  }
  function leave(i:number) {
    const c=live[i],h=owner.get(c)
    battle.targets.delete(c.target);ours.delete(c.target)
    if(h) h.live--
    owner.delete(c);live.splice(i,1);spare.push(c)
  }
  function populate(quiet:boolean) {
    const p=hero.position
    for(const c of live) {
      const d=Math.hypot(c.body.x-p.x,c.body.z-p.z)
      if(quiet || d>forget) c.leaving=true
    }
    if(quiet) return
    const near=[...homes],i=Math.floor(p.x/cell),j=Math.floor(p.z/cell)
    for(let v=j-1;v<=j+1;v++) for(let u=i-1;u<=i+1;u++) {const h=nature(u,v);if(h) near.push(h)}
    let best:Home|null=null,least=sight
    for(const h of near) {
      const d=Math.hypot(h.x-p.x,h.z-p.z)
      if(h.idle && !h.live) h.idle=Math.max(0,h.idle-1)
      if(h.live || h.idle || d>=least || live.length+h.count>most) continue
      least=d;best=h
    }
    if(best) enter(best)
  }

  // ---------- Treffer
  const ours=new Set<Target>()
  function hit(c:Clawd) {
    struck=.4
    for(const o of live) if(o!==c && Math.hypot(o.body.x-c.body.x,o.body.z-c.body.z)<11) o.witness(hero.position)
  }
  /** Nur wer nah ist, kann getroffen werden, und nie, solange echte Gegner da sind. */
  function aims() {
    let foe:Target|null=null,least=15
    for(const o of battle.targets) {
      if(ours.has(o) || !o.alive) continue
      const d=Math.hypot(o.position.x-hero.position.x,o.position.z-hero.position.z)
      if(d<least) {least=d;foe=o}
    }
    const able=!foe && stage.mode==='free'
    for(const c of live) {
      const want=able && c.distance<8 && !c.leaving && c.plan!=='led'
      if(want===ours.has(c.target)) continue
      if(want) {ours.add(c.target);battle.targets.add(c.target)} else {ours.delete(c.target);battle.targets.delete(c.target)}
    }
    // Ein Knuff ist kein Kampf: keine Kampfmusik, keine Serie.
    if(able && struck>0) {const a=battle.state;a.tense=0;a.streak=0;a.rank=0;a.streakTime=0;a.flash=0}
    return foe?{x:foe.position.x,z:foe.position.z}:null
  }

  // ---------- Schwärme
  const flocks=(coarse?[6]:[9,7]).map((n,k)=>swarm(n,land,bits,.31+k*.4,(x,z)=>{
    for(let i=0;i<14;i++) {
      const a=Math.random()*tau,r=16+Math.random()*34,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r
      if(clear(u,v) && flocks.every(f=>!f.placed || Math.hypot(f.heart.x-u,f.heart.z-v)>22)) return {x:u,z:v}
    }
    return null
  }))
  let hat:T.Object3D|null|undefined
  const crown=new T.Vector3()

  const store=shop(scene,world,bits,cinema),meet=encounters(hero,camera,battle,notify,store.talks)
  const trail:{x:number,z:number}[]=[]
  const w:Around={hero:hero.position,speed:0,still:0,flying:false,live,danger:null,trail,open}
  return {live,flocks,meet,
    /** E am nächsten Clawd oder bei Meister Terra. */
    get offer(){return meet.offer},
    /** Gibt zurück, ob die Taste verbraucht ist. */
    key:(code:string)=>meet.key(code),
    update(dt:number,t:number) {
      if(dt<=0) return
      const p=hero.position
      w.speed=Math.hypot(hero.velocity.x,hero.velocity.z);w.flying=hero.flying
      w.still=w.speed<.4?w.still+dt:0
      moved=Math.hypot(p.x-last.x,p.z-last.z)
      // Nach einem Windpfad ist die alte Spur nichts mehr wert.
      if(moved>12) trail.length=0
      if(!trail.length || Math.hypot(p.x-trail[trail.length-1].x,p.z-trail[trail.length-1].z)>.35) {trail.push({x:p.x,z:p.z});if(trail.length>34) trail.shift()}
      last.copy(p);struck-=dt
      const quiet=stage.mode==='title' || stage.mode==='boss' || stage.mode==='training'
      if((next-=dt)<0) {next=.45;populate(quiet)}
      w.danger=aims()
      // Abstand halten, untereinander und zu Nami.
      for(let i=0;i<live.length;i++) {
        const a=live[i].body
        if(a.busy) continue
        for(let k=i+1;k<live.length;k++) {
          const b=live[k].body,dx=a.x-b.x,dz=a.z-b.z,room=.42*(a.scale+b.scale),l=dx*dx+dz*dz
          if(b.busy || l>room*room || l<1e-6) continue
          const r=Math.sqrt(l),f=(room-r)/r*Math.min(1,dt*6)*.5
          a.x+=dx*f;a.z+=dz*f;b.x-=dx*f;b.z-=dz*f
        }
        const dx=a.x-p.x,dz=a.z-p.z,l=Math.hypot(dx,dz)
        if(l<.52 && l>.01 && !w.flying && Math.abs(a.y-p.y)<1.2) {const f=(.52-l)/l*Math.min(1,dt*8);a.x+=dx*f;a.z+=dz*f}
      }
      crew.begin();props.begin()
      meet.update(dt,t,w)
      for(let i=live.length-1;i>=0;i--) {
        const c=live[i]
        c.update(dt,t,w)
        if(c.leaving && (c.body.presence<=0 || c.distance>forget*1.5)) {leave(i);continue}
        crew.add(c.body)
      }
      if(hat===undefined) hat=scene.getObjectByName('Hat')??null
      const up=hat && w.still>1?hat.getWorldPosition(crown):null
      if(up) up.y+=.115
      for(const [i,f] of flocks.entries()) f.update(dt,t,{hero:p,speed:w.speed,still:w.still,flying:w.flying,quiet,open,crown:i===0 && !meet.busy?up:null},crew,props)
      store.update(dt,t,p,crew,props)
      crew.flush();props.flush()
      bits.update(dt)
    }}
}
export type Clawds=ReturnType<typeof clawd>

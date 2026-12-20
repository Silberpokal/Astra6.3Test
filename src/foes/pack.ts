import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { stage, type Target } from '../contracts'
import type { Combat } from '../combat'
import { tau } from '../geometry'
import { Foe, type Field, type Kind } from './foe'
import { kinds } from './index'
import { motes } from './motes'
import type { Ground } from './rig'
import type { Growing, Model } from './sculpt'
import { shots } from './shots'
import { signs } from './signs'
import { voices } from './voice'

const byId=new Map(kinds.map(k=>[k.id,k]))
const models=new Map<string,Model>(),growing=new Map<string,Growing>()
/** An der Form einer Art weiterbauen, höchstens bis zur Uhrzeit `until` in ms. */
function grow(kind:Kind,until=Infinity):Model|undefined {
  const done=models.get(kind.id)
  if(done) return done
  let work=growing.get(kind.id)
  if(!work) growing.set(kind.id,work=kind.model())
  do {
    const step=work.next()
    if(!step.done) continue
    models.set(kind.id,step.value);growing.delete(kind.id)
    return step.value
  } while(performance.now()<until)
}
/** Form einer Art; was noch fehlt, entsteht sofort. */
export const modelOf=(kind:Kind)=>grow(kind)!

type Land={water?:Ground,blocked?:(x:number,z:number,r:number)=>boolean,
  /** Stärke der Gegend: 1 im ersten Akt, später mehr Leben und Schaden. */
  tier?:Ground}
/** Alle lebenden Gegner samt Vorrat, Geschossen und der Regel, wer angreifen darf. */
export function pack(scene:T.Scene,world:R.World,battle:Combat,floor:Ground,player:T.Vector3,{water=()=>-Infinity,blocked=()=>false,tier=()=>1}:Land={}) {
  const surface:Ground=(x,z)=>Math.max(floor(x,z),water(x,z))
  const bits=motes(scene,surface),marks=signs(scene,surface),cries=voices()
  const ray=new R.Ray({x:0,y:0,z:0},{x:0,y:0,z:1})
  function solid(p:T.Vector3,v:T.Vector3,seconds:number) {
    Object.assign(ray.origin,{x:p.x,y:p.y,z:p.z});Object.assign(ray.dir,{x:v.x,y:v.y,z:v.z})
    return !!world.castRay(ray,seconds,true,R.QueryFilterFlags.EXCLUDE_KINEMATIC)
  }
  /** Steht der Gegner im Blick der Kamera? Sie folgt Nami etwa 4,5 m dahinter. */
  function seen(f:Foe) {
    const yaw=battle.intent?.yaw
    if(yaw===undefined) return true
    const s=Math.sin(yaw),c=-Math.cos(yaw),x=f.position.x-player.x+s*4.5,z=f.position.z-player.z+c*4.5
    return x*s+z*c>Math.hypot(x,z)*.72
  }
  const free=new Map<string,Foe[]>(),holders=new Set<Foe>(),last=player.clone()
  const wound:Field['wound']=(damage,from,push,unblockable)=>battle.wound({damage,from,push,unblockable})
  let gap=0,reach=26,look=0,wanted:string[]=[]
  const field:Field={
    scene,world,battle,floor,water,surface,player,signs:marks,motes:bits,voices:cries,
    shots:shots(scene,surface,bits,(damage,from,push,unblockable)=>wound(damage,from,push,unblockable),solid),
    velocity:new T.Vector3(),height:0,foes:[],still:false,time:0,
    // Höchstens zwei greifen gleichzeitig an, und nie im selben Augenblick.
    claim(f) {
      if(holders.has(f)) return true
      if(holders.size>=2 || gap>0) return false
      // Wer hinter der Kamera steht, lässt den Sichtbaren meist den Vortritt.
      if(Math.random()<.85 && !seen(f) && field.foes.some(o=>o.engaged && o!==f && seen(o))) return false
      holders.add(f);gap=.5+Math.random()*.35
      return true
    },
    release(f) {holders.delete(f)},
    wound
  }
  function add(id:string,x:number,z:number,yaw:number,staged:boolean,asleep=false) {
    const kind=byId.get(id)
    if(!kind) throw new Error(`Unbekannte Kreatur: ${id}`)
    const f=free.get(id)?.pop()??new Foe(kind,modelOf(kind),field)
    // Nicht in Stämmen, Felsen oder tiefem Wasser auftauchen: spiralförmig nach einer freien Stelle suchen.
    let u=x,v=z
    const bad=()=>blocked(u,v,kind.radius+.3) || (!kind.hover && (floor(u,v)<-.1 || water(u,v)-floor(u,v)>(kind.wade??.45)))
    for(let i=1;i<40 && bad();i++){const a=i*2.4,r=1.3*Math.sqrt(i);u=x+Math.sin(a)*r;v=z+Math.cos(a)*r}
    f.wake(u,v,yaw,staged,asleep,tier(u,v))
    field.foes.push(f)
    return f
  }
  function spawn(id:string,x:number,z:number,count=1):Target[] {
    const yaw=Math.random()*tau
    return Array.from({length:count},(_,i)=>{
      const a=yaw+i*tau*.382,r=count===1?0:1.3+Math.sqrt(i+.4)*1.75
      const u=x+Math.sin(a)*r,v=z+Math.cos(a)*r
      return add(id,u,v,Math.atan2(player.x-u,player.z-v),true)
    })
  }
  function clear() {for(const f of field.foes) f.leave()}
  function update(dt:number,t:number) {
    field.time=t
    if(dt>0){
      field.velocity.subVectors(player,last).divideScalar(dt)
      if(field.velocity.lengthSq()>3600) field.velocity.setScalar(0)
      last.copy(player)
    }
    field.height=player.y-floor(player.x,player.z)
    field.still=stage.mode!=='free'
    gap-=dt
    if((look-=dt)<=0){look=1;reach=measure()}
    if(wanted.length && grow(byId.get(wanted[0])!,performance.now()+3)) wanted.shift()
    for(let i=field.foes.length-1;i>=0;i--){
      const f=field.foes[i]
      f.update(dt,t)
      if(f.mode!=='off') {
        const {rig}=f,d=stage.shot?Math.min(f.dist,stage.shot.eye.distanceTo(f.position)):f.dist
        rig.fine=d<(rig.fine?reach*1.12:reach)
        continue
      }
      holders.delete(f)
      field.foes.splice(i,1)
      const store=free.get(f.kind.id)
      if(store) store.push(f);else free.set(f.kind.id,[f])
    }
    field.shots.update(dt,player,field.still)
    marks.update(dt)
    bits.update(dt,t)
  }
  /** Arten, die bald gebraucht werden, die dringendste zuerst: ihre Formen wachsen nebenher. */
  function prepare(ids:string[]) {wanted=ids.filter(id=>!models.has(id))}
  /** Ab dieser Entfernung genügt die einfache Form. Die Grafikstufe ist an der Schattenauflösung abzulesen. */
  function measure() {
    const sun=scene.children.find((o):o is T.DirectionalLight=>o instanceof T.DirectionalLight && o.castShadow),size=sun?.shadow.mapSize.x??2048
    return size<=512?0:size<=1024?10:26
  }
  /** Alle Zeichenzustände einmal winzig zeigen, damit der erste Kampf nicht stockt; die Rückgabe räumt auf. */
  function warm() {
    const body=new Foe(kinds[0],modelOf(kinds[0]),field),{root,mesh}=body.rig,sprite=body.gaugeSprite
    root.scale.setScalar(.0005);sprite.scale.setScalar(.0005)
    mesh.frustumCulled=false
    root.position.copy(player);sprite.position.copy(player)
    const shown=[root,sprite,marks.meshes[0],field.shots.mesh]
    for(const m of shown) m.visible=true
    bits.emit('light',player.x,player.y-30,player.z,0,0,0,0,0,.001,.4)
    return ()=>{
      body.retire()
      marks.meshes[0].visible=field.shots.mesh.visible=false
    }
  }
  return {field,add,spawn,clear,update,warm,prepare,marks,bits}
}
export type Pack=ReturnType<typeof pack>

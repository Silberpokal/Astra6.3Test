import * as T from 'three/webgpu'
import { cameraPosition, dot, mix, normalWorld, positionWorld, vec3 } from 'three/tsl'
import type { Defence } from '../contracts'
import type { Ground } from './rig'
import type { Motes } from './motes'

type Owner={readonly alive:boolean,readonly might:number,readonly position:T.Vector3,readonly height:number,reflected(damage:number,from:T.Vector3):void}
export type ShotSpec={from:T.Vector3,velocity:T.Vector3,gravity?:number,radius:number,life:number,damage:number,color:number,
  /** Einschlag wirkt im Umkreis statt nur bei Berührung. */
  blast?:number,homing?:number,unblockable?:boolean,landed?:()=>void}
type Shot=ShotSpec & {p:T.Vector3,v:T.Vector3,owner:Owner,left:number,back:boolean,spent:boolean,puff:number}

/** Geschosse. Eine Parade schickt sie zum Schützen zurück. */
export function shots(scene:T.Scene,floor:Ground,motes:Motes,wound:(damage:number,from:T.Vector3,push:number,unblockable:boolean)=>Defence,
  /** Trifft der Flug auf Holz, Stein oder Mauer? */
  solid:(p:T.Vector3,v:T.Vector3,seconds:number)=>boolean) {
  const capacity=28
  const material=new T.MeshBasicNodeMaterial()
  const view=cameraPosition.sub(positionWorld).normalize(),core=dot(view,normalWorld).saturate()
  material.colorNode=mix(vec3(.55),vec3(2.4),core.pow(2)).add(core.pow(5).mul(1.4))
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),material,capacity)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.count=0
  scene.add(mesh)
  const list:Shot[]=[],o=new T.Object3D(),tint=new T.Color(),chest=new T.Vector3(),ahead=new T.Vector3()
  function fire(owner:Owner,spec:ShotSpec) {
    if(list.length>=capacity) list.shift()
    list.push({...spec,damage:spec.damage*owner.might,owner,p:spec.from.clone(),v:spec.velocity.clone(),left:spec.life,back:false,spent:false,puff:0})
  }
  function end(s:Shot) {
    s.left=0
    motes.burst('light',s.p,9,3.4,s.color,2.6,.07,.5)
    s.landed?.()
  }
  function update(dt:number,player:T.Vector3,still:boolean) {
    for(let i=list.length-1;i>=0;i--){
      const s=list[i]
      if(still) {s.left=0;s.landed?.();list.splice(i,1);continue}
      s.left-=dt
      s.v.y-=(s.gravity??0)*dt
      if(s.back){
        if(!s.owner.alive) end(s)
        else {
          chest.copy(s.owner.position);chest.y+=s.owner.height*.55
          s.v.lerp(ahead.copy(chest).sub(s.p).setLength(24),1-Math.exp(-dt*9))
          if(s.p.distanceTo(chest)<s.radius+.8){s.owner.reflected(s.damage*2.4,s.p);end(s)}
        }
      } else {
        chest.copy(player);chest.y+=.95
        if(s.homing) {
          const speed=s.v.length()
          s.v.lerp(ahead.copy(chest).sub(s.p).setLength(speed),1-Math.exp(-dt*s.homing)).setLength(speed)
        }
        if(!s.spent && s.left>0 && !s.blast && s.p.distanceTo(chest)<s.radius+.42){
          const result=wound(s.damage,s.p,3,!!s.unblockable)
          if(result==='parry'){s.back=true;s.left=2.5;s.gravity=0}
          else if(result==='dodge') s.spent=true
          else end(s)
        }
      }
      s.p.addScaledVector(s.v,dt)
      if(!s.back && s.left>0 && s.p.y<floor(s.p.x,s.p.z)+.08){
        if(s.blast && Math.hypot(player.x-s.p.x,player.z-s.p.z)<s.blast+.2 && Math.abs(player.y-s.p.y)<1.3) wound(s.damage,s.p,5,!!s.unblockable)
        if(s.blast) motes.burst('shard',s.p,12,5.5,s.color,2.2,.1,.7)
        end(s)
      }
      else if(!s.back && !s.blast && s.left>0 && solid(s.p,s.v,dt*1.5)) end(s)
      s.puff-=dt
      if(s.puff<=0 && s.left>0){
        s.puff=.028
        motes.emit('light',s.p.x,s.p.y,s.p.z,-s.v.x*.06,-s.v.y*.06,-s.v.z*.06,s.back?0xbfffe8:s.color,1.8,s.radius*.5,.34)
      }
      if(s.left<=0) list.splice(i,1)
    }
    for(const [i,s] of list.entries()){
      o.position.copy(s.p);o.lookAt(ahead.copy(s.p).add(s.v))
      const long=1+Math.min(2.4,s.v.length()*.075)
      o.scale.set(s.radius/Math.sqrt(long),s.radius/Math.sqrt(long),s.radius*long)
      o.updateMatrix()
      mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,tint.set(s.back?0xbfffe8:s.color))
    }
    mesh.count=list.length;mesh.visible=list.length>0
    if(list.length){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true}
  }
  return {fire,update,mesh,list}
}
export type Shots=ReturnType<typeof shots>

import * as T from 'three/webgpu'
import { smooth, tau } from '../geometry'
import type { Ground } from './rig'

// Blätter, Funken und Splitter aller Gegner: ein Vorrat, ein Zeichenvorgang.
const capacity=520
export type MoteKind='leaf'|'light'|'shard'|'dust'
type Mote={kind:MoteKind,p:T.Vector3,v:T.Vector3,c:T.Color,size:number,life:number,span:number,turn:number}

function leaf() {
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,-1, .46,.16,-.1, 0,0,1, -.46,.16,-.1],3))
  g.setIndex([0,1,2,0,2,3])
  return g
}

export function motes(scene:T.Scene,floor:Ground) {
  const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  const mesh=new T.InstancedMesh(leaf(),material,capacity)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.count=0
  scene.add(mesh)
  const pool:Mote[]=Array.from({length:capacity},()=>({kind:'leaf',p:new T.Vector3(),v:new T.Vector3(),c:new T.Color(),size:.1,life:0,span:1,turn:0}))
  const o=new T.Object3D(),ahead=new T.Vector3()
  let next=0
  /** `gain` > 1 lässt die Farbe leuchten. */
  function emit(kind:MoteKind,x:number,y:number,z:number,vx:number,vy:number,vz:number,color:T.ColorRepresentation,gain:number,size:number,span:number) {
    const m=pool[next]
    next=(next+1)%capacity
    m.kind=kind;m.p.set(x,y,z);m.v.set(vx,vy,vz);m.c.set(color).multiplyScalar(gain);m.size=size;m.life=m.span=span;m.turn=Math.random()*tau
  }
  /** Rundum gestreute Garbe. `lean` gibt die Vorzugsrichtung in m/s. */
  function burst(kind:MoteKind,at:{x:number,y:number,z:number},count:number,speed:number,color:T.ColorRepresentation,gain:number,size:number,span:number,lean?:T.Vector3) {
    for(let i=0;i<count;i++){
      const a=Math.random()*tau,h=Math.random()*1.5-.45,w=Math.sqrt(Math.max(.1,1-h*h*.7)),s=speed*(.4+Math.random()*.8)
      emit(kind,at.x,at.y,at.z,Math.cos(a)*w*s+(lean?.x??0),h*s+(lean?.y??0)+speed*.2,Math.sin(a)*w*s+(lean?.z??0),color,gain,size*(.6+Math.random()*.8),span*(.6+Math.random()*.6))
    }
  }
  function update(dt:number,t:number) {
    let count=0
    for(const m of pool){
      if(m.life<=0) continue
      m.life-=dt
      const {p,v,kind}=m,k=Math.max(0,m.life/m.span)
      if(kind==='leaf'){
        v.multiplyScalar(Math.exp(-dt*1.7))
        v.x+=dt*(1.1+Math.cos(t*3+m.turn)*2.2);v.y+=dt*(-1.1+Math.sin(t*4+m.turn)*2);v.z+=dt*(.4+Math.sin(t*3.3+m.turn)*2.2)
      } else if(kind==='light'){
        v.multiplyScalar(Math.exp(-dt*2.6))
        v.y+=dt*2.1
        v.x+=dt*Math.sin(t*5+m.turn*3)*1.5;v.z+=dt*Math.cos(t*4+m.turn*5)*1.5
      } else if(kind==='shard') v.y-=dt*15
      else {v.multiplyScalar(Math.exp(-dt*3));v.y+=dt*.5}
      p.addScaledVector(v,dt)
      if(kind==='shard' || kind==='leaf'){
        const y=floor(p.x,p.z)+.03
        if(p.y<y){p.y=y;if(kind==='shard'){v.y=Math.abs(v.y)*.35;v.x*=.6;v.z*=.6}else v.set(0,0,0)}
      }
      o.position.copy(p)
      const fade=smooth(k,0,.35)*smooth(1-k,0,.06)
      if(kind==='shard' || kind==='light'){
        const speed=v.length()
        if(speed>.6) o.lookAt(ahead.copy(p).add(v));else o.rotation.set(m.turn,t*2,0)
        const long=1+Math.min(3.2,speed*.28)
        o.scale.set(m.size*fade*.6,m.size*fade*.6,m.size*fade*long)
      } else {
        o.rotation.set(m.turn+t*2.6,m.turn*2+t*1.9,Math.sin(t*2+m.turn))
        o.scale.setScalar(m.size*fade*(kind==='dust'?1.6-k*.6:1))
      }
      o.updateMatrix()
      mesh.setMatrixAt(count,o.matrix)
      mesh.setColorAt(count++,m.c)
    }
    mesh.count=count
    mesh.visible=count>0
    if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true}
  }
  return {emit,burst,update,mesh}
}
export type Motes=ReturnType<typeof motes>

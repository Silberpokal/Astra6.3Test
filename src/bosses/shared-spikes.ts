import * as T from 'three/webgpu'
import { clamp } from '../geometry'
import { ease } from './shared-duel'
import { Sculpt, skin, type Hide } from './shared-sculpt'

type Spike={x:number,z:number,yaw:number,lean:number,size:number,wide:number,age:number,hold:number}

/** Was aus dem Boden bricht: Wurzeln, Halme, Korallen. Ein Vorrat gleicher Formen, ein Zeichenvorgang. */
export function spikes(scene:T.Scene,shape:(s:Sculpt)=>void,ground:number,count=64,hide:Hide=skin()) {
  const s=new Sculpt()
  shape(s)
  const mesh=new T.InstancedMesh(s.geometry(),hide.material,count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=mesh.visible=false
  mesh.count=0
  scene.add(mesh)
  const list:Spike[]=[],pose=new T.Object3D()
  pose.rotation.order='YXZ'
  return {hide,
    /** Wächst in .16 s, steht `hold` Sekunden und zieht sich zurück. `delay` versetzt den Beginn. */
    rise(x:number,z:number,size:number,o:{yaw?:number,lean?:number,hold?:number,delay?:number,wide?:number}={}) {
      if(list.length>=count) list.shift()
      list.push({x,z,yaw:o.yaw??Math.random()*7,lean:o.lean??(Math.random()-.5)*.5,size,wide:o.wide??1,age:-(o.delay??0),hold:o.hold??.7})
    },
    clear() {for(const k of list) if(k.age<k.hold) k.age=Math.max(k.age,k.hold)},
    update(dt:number) {
      for(let i=list.length-1;i>=0;i--) if((list[i].age+=dt)>list[i].hold+.5) list.splice(i,1)
      list.forEach((k,i)=>{
        const up=k.age<0?0:ease.back(clamp(k.age/.16,0,1)),down=ease.in(clamp((k.age-k.hold)/.5,0,1))
        const h=Math.max(.001,up*(1-down))
        pose.position.set(k.x,ground-.15-(1-h)*.4*k.size,k.z)
        pose.rotation.set(k.lean,k.yaw,0)
        pose.scale.set(k.size*k.wide*(.5+.5*h),k.size*h,k.size*k.wide*(.5+.5*h))
        pose.updateMatrix()
        mesh.setMatrixAt(i,pose.matrix)
      })
      mesh.count=list.length
      mesh.visible=list.length>0
      mesh.instanceMatrix.needsUpdate=true
    },
    dispose() {scene.remove(mesh);mesh.geometry.dispose();mesh.dispose();hide.material.dispose()}
  }
}

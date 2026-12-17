import * as T from 'three/webgpu'
import type { Campaign } from './campaign'

const route=[
  [-70,125,-46],[-196,133,-106],[-320,150,-268],[-513,132,-305],
  [-695,126,-186],[-855,147,6],[-980,136,247]
]

export function flight(scene:T.Scene,story:Campaign,notify:(text:string)=>void) {
  const hoop=new T.TorusGeometry(10,.32,8,64)
  const rings=route.map(([x,y,z],i)=>{
    const ring=new T.Mesh(hoop,new T.MeshBasicNodeMaterial())
    ring.position.set(x,y,z)
    if(i) ring.lookAt(...route[i-1] as [number,number,number])
    else ring.lookAt(0,100,40)
    ring.visible=false
    scene.add(ring)
    return ring
  })
  let index=-1,elapsed=0
  function select(next:number) {
    index=next
    rings.forEach((ring,i)=>{
      ring.visible=index>=0 && i>=index
      ring.material.color.set(i===index?0xffb231:0x66bcc6).multiplyScalar(i===index?4:1)
    })
  }
  function update(p:T.Vector3,flying:boolean,dt:number) {
    if(index<0) return
    elapsed+=dt
    if(elapsed>=55) {
      select(-1)
      notify('Zeit abgelaufen · bei Sora erneut starten')
    } else if(flying && p.distanceTo(rings[index].position)<10) {
      if(index+1<rings.length) select(index+1)
      else {
        story.race(elapsed)
        notify(`Windstaffel · ${elapsed.toFixed(1)} s · +25 Münzen · +2 Erz`)
        select(-1)
      }
    }
  }
  return {
    update,start(){elapsed=0;select(0)},cancel(){select(-1)},
    get target(){
      if(index<0) return null
      const [x,y,z]=route[index]
      return {x,y,z,name:`Ring ${index+1} / ${rings.length} · ${Math.ceil(55-elapsed)} s`}
    }
  }
}

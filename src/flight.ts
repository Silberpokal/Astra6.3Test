import * as T from 'three/webgpu'
import { clamp, pigment, random, Shapes, smooth, tau } from './geometry'
import type { Goal } from './story/shared'

// Flugkranz: Ringe aus Blüten, durch die Nami auf Momo fliegt. Der nächste leuchtet, der durchflogene zerstiebt.

export type Waypoint=readonly [x:number,y:number,z:number]
const petalsPerRing=34

export function flight(scene:T.Scene) {
  const shape=new Shapes(),rng=random(77)
  for(const s of [-1,1]) {
    shape.quad([0,0,.52],[s*.3,.1,.05],[s*.28,.05,-.26],[0,0,-.28],0xffffff)
    shape.quad([0,0,-.28],[s*.28,.05,-.26],[s*.16,.08,-.44],[0,0,-.34],0xffe3ee)
  }
  const material=pigment.clone()
  const swarm=new T.InstancedMesh(shape.geometry(),material,petalsPerRing*12)
  swarm.frustumCulled=false
  swarm.instanceMatrix.setUsage(T.DynamicDrawUsage)
  swarm.setColorAt(0,new T.Color(1,1,1))
  swarm.visible=false
  swarm.name='Flugkranz'
  scene.add(swarm)
  const glow=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:new T.Color(2.6,1.5,.5)})
  const halo=new T.Mesh(new T.TorusGeometry(9.2,.11,8,96),glow)
  halo.visible=false
  scene.add(halo)
  const grains=Array.from({length:petalsPerRing},()=>({off:rng()*.8,spin:rng()*tau,size:.5+rng()*.75,push:rng()}))
  let route:Waypoint[]=[],at=-1,burst:number[]=[]
  let passed:((i:number)=>void)|undefined,finished:(()=>void)|undefined
  const frames:T.Quaternion[]=[],obj=new T.Object3D(),dir=new T.Vector3(),color=new T.Color()
  const warm=new T.Color(2.9,1.75,.75),cool=new T.Color(.95,.62,.78)

  function start(points:readonly Waypoint[],done:()=>void,each?:(i:number)=>void) {
    route=points.slice(0,12)
    burst=route.map(()=>-1)
    frames.length=0
    for(let i=0;i<route.length;i++) {
      const a=route[Math.max(0,i-1)],b=route[Math.min(route.length-1,i+1)]
      dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      frames.push(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir))
    }
    at=0
    finished=done;passed=each
    swarm.visible=halo.visible=true
  }
  function stop() {at=-1;swarm.visible=halo.visible=false;route=[]}
  function update(p:T.Vector3,dt:number,t:number) {
    if(!route.length) return
    if(at>=0) {
      const [x,y,z]=route[at]
      if(Math.hypot(p.x-x,(p.y-y)*.8,p.z-z)<12) {
        burst[at]=0
        const i=at++
        passed?.(i)
        if(at>=route.length) {at=-1;const done=finished;finished=undefined;done?.()}
      }
    }
    let n=0
    for(const [i,[x,y,z]] of route.entries()) {
      if(burst[i]>=0) burst[i]=Math.min(1.6,burst[i]+dt)
      const gone=Math.max(0,burst[i])/1.6
      const next=i===at
      for(const [j,g] of grains.entries()) {
        const a=j*tau/petalsPerRing+t*(next?.5:.22),r=9.2+g.off*Math.sin(t*1.4+g.spin)+gone*(5+g.push*16)
        obj.position.set(Math.cos(a)*r,Math.sin(a)*r,Math.sin(t*2+g.spin)*.5+gone*(g.push-.3)*18).applyQuaternion(frames[i])
        obj.position.x+=x;obj.position.y+=y-gone*gone*4;obj.position.z+=z
        obj.rotation.set(t*1.6+g.spin,a,t+g.spin)
        obj.scale.setScalar(g.size*(next?1.25:.85)*(1-smooth(gone,.35,1)))
        obj.updateMatrix()
        swarm.setMatrixAt(n,obj.matrix)
        swarm.setColorAt(n++,color.copy(cool).lerp(warm,next?1:clamp(gone*3,0,1)))
      }
    }
    swarm.count=n
    swarm.instanceMatrix.needsUpdate=true
    if(swarm.instanceColor) swarm.instanceColor.needsUpdate=true
    halo.visible=at>=0
    if(at>=0) {
      halo.position.set(...route[at] as [number,number,number])
      halo.quaternion.copy(frames[at])
      halo.scale.setScalar(1+.025*Math.sin(t*4))
    } else if(burst.every(b=>b>=1.6 || b<0)) stop()
  }
  return {start,stop,update,get index(){return at},get target():Goal|null{
    if(at<0) return null
    const [x,y,z]=route[at]
    return {x,y,z,name:'Blütenkranz',color:0xffc36a}
  }}
}

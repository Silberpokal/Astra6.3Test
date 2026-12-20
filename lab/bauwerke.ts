import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { clock, sunlight, traveler } from '../src/weather'
import type { Built } from '../src/landmarks/kit'

// Testbühne für einzelne Bauwerke: ?webgl erzwingt WebGL 2, window.lab steuert Motiv und Kamera.
const params=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),antialias:true})
await Promise.all([renderer.init(),R.init()])
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=.62
renderer.setSize(innerWidth,innerHeight,false)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,innerWidth/innerHeight,.1,1200)
scene.background=new T.Color(0x9fc9de)
scene.fog=new T.Fog(0xc5d3d6,120,700)
camera.layers.enable(1)
const key=new T.DirectionalLight(0xffdda2,5.24)
key.castShadow=true
key.shadow.mapSize.setScalar(2048)
Object.assign(key.shadow.camera,{left:-51,right:51,top:51,bottom:-51,near:.2,far:248})
key.shadow.normalBias=.046
key.shadow.bias=-.00016
key.shadow.radius=1.6
const bounce=new T.DirectionalLight(0xffdfbe,.83)
bounce.position.set(.5,.33,.8)
scene.add(key,key.target,new T.HemisphereLight(0xb5dcff,0xf7ac91,1.58),bounce)
const tints=[0x5d8a43,0x5a4347,0xe9d3ae,0xe9f2fb,0x8d6a9c,0xc9a544,0x4c6f53,0xd99a7c,0x8d8fb4,0x55396b,0x6f9a4a]
const slope=Number(params.get('hang')??0)
const land=(x:number,z:number)=>slope*(x*.6+z*.8)+slope*3*Math.sin(x*.12)*Math.cos(z*.1)
const soil=new T.MeshLambertNodeMaterial({color:tints[0]})
const plane=new T.PlaneGeometry(400,400,200,200).rotateX(-Math.PI/2)
const at=plane.getAttribute('position')
for(let i=0;i<at.count;i++) at.setY(i,land(at.getX(i),at.getZ(i)))
plane.computeVertexNormals()
const earth=new T.Mesh(plane,soil)
earth.receiveShadow=true
scene.add(earth)
const world=new R.World({x:0,y:-9.81,z:0}),origin=new T.Vector3()
let current:Built|undefined
const stats={ms:0,triangles:0,calls:0}
type Made={built:Built,biome:number,x:number,z:number}
async function make(name:string,seed:number):Promise<Made> {
  const [kind,sub]=name.split(':')
  if(kind==='windhaus') {
    const {windhaus}=await import('../src/landmarks/windhaus')
    return {built:windhaus(scene,world,(x,z)=>land(x-36,z-76)),biome:10,x:36,z:76}
  }
  if(kind==='dorf') {
    const {raiseHamlet}=await import('../src/hamletBuildings'),{hamlets}=await import('../src/hamlets')
    const site=hamlets.find(h=>h.style===sub)!
    return {built:raiseHamlet(scene,world,site,(x:number,z:number)=>land(x-site.x,z-site.z)),biome:site.biome,x:site.x,z:site.z}
  }
  const {forms,raiseLandmark}=await import('../src/landmarks')
  const list=forms[sub].biomes,biome=Number(params.get('biom')??list[seed%list.length])
  return {built:raiseLandmark(scene,world,{x:0,z:0,kind:sub,biome,seed,yaw:0},land),biome,x:0,z:0}
}
const lab={T,scene,camera,world,stats,backend:()=>'isWebGPUBackend' in renderer.backend?'WebGPU':'WebGL 2',
  async show(name:string,seed=1) {
    current?.dispose()
    current=undefined
    const started=performance.now(),made=await make(name,seed)
    stats.ms=Math.round(performance.now()-started)
    current=made.built
    soil.color.setHex(tints[made.biome])
    origin.set(made.x,0,made.z)
    earth.position.copy(origin)
    traveler.value.copy(origin)
    key.target.position.copy(origin)
    key.position.copy(origin).addScaledVector(sunlight,122)
    return stats.ms
  },
  look(eye:number[],target:number[],fov=52) {
    camera.position.set(origin.x+eye[0],eye[1],origin.z+eye[2])
    camera.fov=fov
    camera.updateProjectionMatrix()
    camera.lookAt(origin.x+target[0],target[1],origin.z+target[2])
  },
  frames:(n:number)=>new Promise<void>(done=>{
    let k=0
    const step=()=>{if(k++>=n) done();else requestAnimationFrame(step)}
    step()
  })
}
Object.assign(window,{lab})
renderer.setAnimationLoop(now=>{
  clock.value=now/1000
  current?.update(clock.value,camera.position.distanceTo(origin))
  renderer.render(scene,camera)
  stats.triangles=renderer.info.render.triangles
  stats.calls=renderer.info.render.drawCalls
})
document.body.dataset.ready='1'

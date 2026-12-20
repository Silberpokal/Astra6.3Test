import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { terrain } from '../src/terrain'
import { clock, gust, traveler } from '../src/weather'
import { sky } from '../src/sky'
import { effects } from '../src/effects'
import { quality } from '../src/quality'
import { stage } from '../src/contracts'

// Prüfstand: Gelände, Himmel, Wasser und Bildaufbau mit freier Kamera.
// ?voll lädt zusätzlich Bauten und Pflanzen, ?webgl den zweiten Grafikpfad.
const params=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),powerPreference:'high-performance'})
await Promise.all([renderer.init(),R.init()])
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.1,1150)
const world=new R.World({x:0,y:-9.81,z:0})
const stream=terrain(scene,world)
let density=(_:number)=>{}
if(params.has('voll')) {
  const parts:[string,()=>Promise<unknown>][]=[
    ['architecture',async()=>(await import('../src/architecture')).architecture(scene,world)],
    ['garden',async()=>{density=(await import('../src/garden')).garden(scene,world).density}]
  ]
  for(const [name,load] of parts) try {await load()} catch(e) {console.warn('Teil fehlt',name,String(e))}
}
const light=sky(scene,camera)
const post=effects(renderer,scene,camera,light.key)
const graphics=quality(renderer,camera,light,post,d=>density(d))
gust.value=1.4
clock.value=20

let last=performance.now(),spent=0,frames=0
const pose={x:0,y:12,z:46,yaw:0,pitch:0,fov:52}
let hold=false
function tick(dt:number) {
  clock.value+=dt
  camera.position.set(pose.x,pose.y,pose.z)
  camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ')
  if(camera.fov!==pose.fov) {camera.fov=pose.fov;camera.updateProjectionMatrix()}
  camera.updateMatrixWorld()
  traveler.value.set(pose.x-Math.sin(pose.yaw)*6,pose.y-1.6,pose.z-Math.cos(pose.yaw)*6)
  stream.update(traveler.value,dt)
  light.update(dt)
  post.projectSun()
  post.pipeline.render()
}
function frame(now:number) {
  const real=(now-last)/1000
  last=now
  spent+=real;frames++
  graphics.sample(real)
  if(!hold) tick(Math.min(.1,real))
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
const wait=()=>new Promise<void>(done=>requestAnimationFrame(()=>done()))
const select=document.querySelector('select')!
Object.assign(window,{lab:{
  T,scene,camera,renderer,light,post,graphics,stage,clock,pose,
  async view(next:Partial<typeof pose>,count=24) {
    Object.assign(pose,next)
    for(let i=0;i<count;i++) await wait()
    return graphics.state.profile
  },
  pick(name:string) {select.value=name;select.dispatchEvent(new Event('change'))},
  async rate(seconds=2) {
    spent=frames=0
    while(spent<seconds) await wait()
    return Math.round(frames/spent*10)/10
  },
  freeze(on:boolean) {hold=on}
}})

import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { floor, terrain } from '../src/terrain'
import { clock, gust, traveler } from '../src/weather'
import { sky } from '../src/sky'
import { effects } from '../src/effects'
import { quality } from '../src/quality'

// Prüfstand für Gelände und Bewuchs mit freier Kamera. ?webgl wählt den zweiten Grafikpfad.
const params=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),powerPreference:'high-performance'})
await Promise.all([renderer.init(),R.init()])
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.1,1150)
const world=new R.World({x:0,y:-9.81,z:0})
const began=performance.now(),stream=terrain(scene,world)
const build=Math.round(performance.now()-began)
const light=sky(scene,camera),post=effects(renderer,scene,camera,light.key)
quality(renderer,camera,light,post,()=>{})
const select=document.querySelector('select')!
select.value=params.get('stufe')??'Ultra'
select.dispatchEvent(new Event('change'))
gust.value=1.4
clock.value=20
const me=new T.Vector3(0,12,40)
let worst=0,sum=0
function render() {
  clock.value+=1/60
  traveler.value.copy(me)
  const t=performance.now()
  stream.update(me,1/60)
  const spent=performance.now()-t
  worst=Math.max(worst,spent);sum+=spent
  ;(light.update as (dt:number)=>void)(1/60)
  post.projectSun()
  post.pipeline.render()
}
const frame=()=>new Promise<void>(done=>requestAnimationFrame(()=>done()))
/** Nami steht bei (x,z); die Kamera schwebt `back` Meter hinter und `up` Meter über ihr und blickt Richtung `yaw`. */
async function view(x:number,z:number,yaw=0,up=3,back=7,pitch=-.12,frames=90) {
  me.set(x,floor(x,z),z)
  const cx=x+Math.sin(yaw)*back,cz=z+Math.cos(yaw)*back
  camera.position.set(cx,Math.max(floor(cx,cz)+1.2,me.y+up),cz)
  camera.rotation.set(pitch,yaw,0,'YXZ')
  camera.updateMatrixWorld()
  worst=sum=0
  render()
  const first=Math.round(worst)
  worst=sum=0
  for(let i=0;i<frames;i++){await frame();render()}
  const {triangles,drawCalls}=renderer.info.render
  return {hoehe:+me.y.toFixed(1),ersterAufbauMs:first,danachMaxMs:+worst.toFixed(1),danachSummeMs:Math.round(sum),triangles,drawCalls}
}
Object.assign(window,{lab:{T,R,scene,camera,renderer,world,me,view,render,frame,floor,build,stream,gpu:post.gpu}})

import * as T from 'three/webgpu'
import { figure, looks, type Mood, type Name, type Posing } from '../src/story/cast'
import { clock, sunlight } from '../src/weather'

// ?wer=yuna,ren  &pose=talk  &mood=smile  &nah  &geist  &webgl
const q=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGPURenderer({canvas,forceWebGL:q.has('webgl'),antialias:true})
await renderer.init()
renderer.setPixelRatio(1)
renderer.setSize(innerWidth,innerHeight,false)
renderer.shadowMap.enabled=true
renderer.toneMapping=T.ACESFilmicToneMapping
const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,innerWidth/innerHeight,.1,100)
scene.background=new T.Color(q.has('geist')?0x16243a:0x9fc4d4)
const key=new T.DirectionalLight(0xffdda2,4.6)
key.position.copy(sunlight).multiply(new T.Vector3(1,1,-1)).multiplyScalar(20).add(new T.Vector3(-6,9,0))
key.castShadow=true
key.shadow.camera.left=key.shadow.camera.bottom=-9;key.shadow.camera.right=key.shadow.camera.top=9
scene.add(key,new T.HemisphereLight(0xb5dcff,0xf7ac91,1.6))
const ground=new T.Mesh(new T.PlaneGeometry(60,60).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x7d9a66}))
ground.receiveShadow=true
scene.add(ground)
const names=(q.get('wer')?.split(',') ?? Object.keys(looks)) as Name[]
const cols=q.has('nah')?names.length:Math.ceil(names.length/2)
const people=names.map((name,i)=>{
  const f=figure(name,q.has('geist'))
  f.level=0
  const x=(i%cols-(cols-1)/2)*(q.has('nah')?.95:1.25),z=Math.floor(i/cols)*-2.1
  f.place(x,z,Math.PI+Number(q.get('dreh')??0))
  const pose=q.get('pose') as Posing|null
  if(pose) f.pose=pose
  f.mood=(q.get('mood') as Mood|null)??'calm'
  f.speaking=q.has('rede')
  scene.add(f.root)
  return f
})
if(q.has('nah')) {camera.position.set(0,1.55,.4+1.75*cols);camera.lookAt(0,1.32,0)}
else {camera.position.set(0,2.6,11.5);camera.lookAt(0,1.2,-1)}
let last=performance.now()
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.05,(now-last)/1000);last=now
  clock.value+=dt
  for(const f of people) f.update(dt,clock.value)
  renderer.render(scene,camera)
  document.querySelector('#loading')?.remove()
})

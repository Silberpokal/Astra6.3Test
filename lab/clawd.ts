import * as T from 'three/webgpu'
import { Body, type Act, type Emotion } from '../src/clawd/body'
import { pixels } from '../src/clawd/pixels'
import { troupe } from '../src/clawd/skin'
import { clock, sunlight } from '../src/weather'

// Clawd allein: vorne die Gefühle, hinten Bewegungen.  ?webgl  &nah
const q=new URLSearchParams(location.search)
const renderer=new T.WebGPURenderer({canvas:document.querySelector('canvas')!,forceWebGL:q.has('webgl'),antialias:true})
await renderer.init()
renderer.setPixelRatio(1)
renderer.setSize(innerWidth,innerHeight,false)
renderer.shadowMap.enabled=true
renderer.toneMapping=T.ACESFilmicToneMapping
const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,innerWidth/innerHeight,.1,100)
scene.background=new T.Color(0x9fc4d4)
const key=new T.DirectionalLight(0xffdda2,4.6)
key.position.copy(sunlight).multiply(new T.Vector3(1,1,-1)).multiplyScalar(20).add(new T.Vector3(-6,9,0))
key.castShadow=true
key.shadow.mapSize.setScalar(2048)
key.shadow.camera.left=key.shadow.camera.bottom=-5;key.shadow.camera.right=key.shadow.camera.top=5
scene.add(key,new T.HemisphereLight(0xb5dcff,0xf7ac91,1.6))
const ground=new T.Mesh(new T.PlaneGeometry(60,60).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x7d9a66}))
ground.receiveShadow=true
scene.add(ground)
const land={ground:()=>0,free:()=>true},bits=pixels(scene,camera),crew=troupe(scene,40)
const make=(x:number,z:number,yaw=0)=>{const b=new Body(land,bits);b.seed=Math.random();b.put(x,0,z,yaw);b.presence=1;return b}
const feelings:Emotion[]=['ruhig','freude','neugier','staunen','liebe','stolz','muede','angst','trauer','wut','schmollen']
const front=q.has('nah')?[make(0,0,.35)]:feelings.map((e,i)=>{const b=make((i-5)*1.12,.4);b.feel(e,1e9);return b})
const acts:Act[]=['sitzen','schlafen','winken','tanzen','stolpern','jubeln']
const back=q.has('nah')?[]:acts.map((a,i)=>{const b=make((i-5)*1.12,-1.5,.2);b.do(a);return b})
const walk=make(2,-1.5),run=make(3.2,-1.5),hit=make(4.4,-1.5,.6),flat=make(5.5,-1.5)
const all=q.has('nah')?front:[...front,...back,walk,run,hit,flat]
camera.position.set(0,q.has('nah')?.75:2.6,q.has('nah')?2.3:12.5);camera.lookAt(0,q.has('nah')?.33:.35,q.has('nah')?0:-.6)
if(q.has('x')) {const x=Number(q.get('x'));camera.position.set(x,1.7,6.2);camera.lookAt(x,.3,-.3)}
let t=0
function tick(dt:number) {
  t+=dt;clock.value=t
  walk.speed=.8;walk.aim=t*.9;run.speed=2.6;run.aim=t*2.6
  if(Math.floor(t/5)!==Math.floor((t-dt)/5)) {hit.strike(-1,.2,.75);flat.strike(0,1,1,true)}
  if(!back[4]?.act && Math.floor(t/4)!==Math.floor((t-dt)/4)) back[4]?.do('stolpern')
  for(const b of all) {b.look=camera.position;b.update(dt,t)}
}
Object.assign(window,{clawd:{all,tick,halt:false,step(s:number){for(let i=0;i<s*60;i++) tick(1/60)}}})
let last=performance.now()
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.05,(now-last)/1000);last=now
  if(!(window as unknown as {clawd:{halt:boolean}}).clawd.halt) tick(dt)
  bits.update(dt)
  crew.begin();for(const b of all) crew.add(b);crew.flush()
  renderer.render(scene,camera)
})

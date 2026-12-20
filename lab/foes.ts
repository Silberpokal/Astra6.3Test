import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type { Attack, Target } from '../src/contracts'
import type { Combat } from '../src/combat'
import { kinds } from '../src/foes/index'
import { modelOf, pack } from '../src/foes/pack'
import { clock, sunlight, traveler } from '../src/weather'

// Prüfstand der Kreaturen: flacher Boden, dieselbe Sonne, eine Figur als Nami.
const params=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!,info=document.querySelector<HTMLElement>('#info')!
const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),antialias:true})
await Promise.all([renderer.init(),R.init()])
renderer.setSize(innerWidth,innerHeight,false)
renderer.shadowMap.enabled=true
renderer.toneMapping=T.ACESFilmicToneMapping
const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,innerWidth/innerHeight,.1,300)
scene.background=new T.Color(0x9fc0cf)
const hill=params.has('hang')
const floor=(x:number,z:number)=>hill?Math.sin(x*.16)*1.4+Math.cos(z*.13)*1.2:0
const ground=new T.PlaneGeometry(90,90,90,90).rotateX(-Math.PI/2),at=ground.getAttribute('position')
for(let i=0;i<at.count;i++) at.setY(i,floor(at.getX(i),at.getZ(i)))
ground.computeVertexNormals()
const plane=new T.Mesh(ground,new T.MeshLambertNodeMaterial({color:0x7d8f62}))
plane.receiveShadow=true
const key=new T.DirectionalLight(0xffdda2,5.24)
key.position.copy(sunlight).multiplyScalar(60)
key.castShadow=true
key.shadow.mapSize.setScalar(2048)
Object.assign(key.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:140})
key.shadow.normalBias=.04
const bounce=new T.DirectionalLight(0xffdfbe,.83)
bounce.position.set(.5,.33,.8)
scene.add(plane,key,new T.HemisphereLight(0xb5dcff,0xf7ac91,1.58),bounce)
const hero=new T.Mesh(new T.CapsuleGeometry(.3,1.05,6,14).translate(0,.83,0),new T.MeshLambertNodeMaterial({color:0xf2ead8}))
hero.castShadow=true
scene.add(hero)
const world=new R.World({x:0,y:-9.81,z:0})

const player=traveler.value
const stats={life:100,hits:0,dodges:0,parries:0,warnings:0,attackers:0,log:[] as string[]}
let answer:'hit'|'dodge'|'parry'='hit'
const targets=new Set<Target>()
const battle={targets,state:{move:''},wound(a:Attack) {
  if(answer==='hit'){stats.hits++;stats.life-=a.damage}else if(answer==='dodge') stats.dodges++;else stats.parries++
  stats.log.push(`${answer} ${a.damage}`)
  return a.unblockable && answer==='parry'?'hit':answer
}} as unknown as Combat
const troop=pack(scene,world,battle,floor,player)

const eye=new T.Vector3(3.4,2,4.6),look=new T.Vector3(0,.8,0)
let t=0
function tick(dt:number) {
  t+=dt;clock.value=t
  troop.update(dt,t)
  stats.attackers=Math.max(stats.attackers,troop.field.foes.filter(f=>f.attacking).length)
  hero.position.copy(player)
}
function draw() {
  camera.position.copy(eye);camera.lookAt(look)
  return renderer.render(scene,camera)
}
const lab={
  kinds:kinds.map(k=>k.id),stats,stage:(await import('../src/contracts')).stage,troop,player,key,
  answer(a:typeof answer) {answer=a},
  view(e:[number,number,number],l:[number,number,number],fov=38) {eye.set(...e);look.set(...l);camera.fov=fov;camera.updateProjectionMatrix()},
  /** Zeit in festen Schritten vorspulen, dann ein Bild. */
  async run(seconds:number) {for(let s=0;s<seconds-1e-6;s+=1/60) tick(1/60);draw();await new Promise(requestAnimationFrame);draw()},
  clear() {for(const f of [...troop.field.foes]){f.leave()};for(let i=0;i<50;i++) tick(1/60)},
  put(id:string,x:number,z:number,yaw=0,staged=true) {return troop.add(id,x,z,yaw,staged)},
  /** Einen Angriff erzwingen und bis kurz vor `k` im Zustand `mode` laufen lassen. */
  force(id:string) {const f=troop.field.foes[0];f.begin(f.kind.strikes.find(s=>s.id===id)!)},
  until(mode:string,k:number) {for(let i=0;i<600;i++){const f=troop.field.foes[0];if(!f || (f.mode===mode && f.k>=k)) break;tick(1/60)}},
  build() {return kinds.map(k=>{const a=performance.now(),m=modelOf(k);return [k.id,Math.round(performance.now()-a),m.geometry.index!.count/3,m.bones.length]})},
  live:false
}
Object.assign(window,{lab})
let last=performance.now()
function frame(now:number) {
  if(lab.live){
    tick(Math.min(.05,(now-last)/1000))
    info.textContent=`${renderer.backend.constructor.name}  Leben ${stats.life}\n`+troop.field.foes.map(f=>`${f.kind.id} ${f.mode} ${f.act?.id??''} ${f.hp|0}/${f.poise|0}`).join('\n')
    draw()
  }
  last=now
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
if(params.has('live')){
  lab.live=true
  for(const id of (params.get('live')||kinds.map(k=>k.id).join(',')).split(',')) troop.spawn(id,0,-9,1)
  const keys=new Set<string>()
  addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyJ') for(const f of targets) if(f.position.distanceTo(player)<4) f.hit({damage:14,poise:12,from:player,push:3,weapon:0,finisher:false})})
  addEventListener('keyup',e=>keys.delete(e.code))
  setInterval(()=>{const s=.08;player.x+=(Number(keys.has('KeyD'))-Number(keys.has('KeyA')))*s;player.z+=(Number(keys.has('KeyS'))-Number(keys.has('KeyW')))*s;eye.set(player.x,player.y+5,player.z+10);look.copy(player)},16)
}

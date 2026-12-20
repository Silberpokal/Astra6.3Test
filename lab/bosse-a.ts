// Labor für die Bosse: nur Rahmen, Boss, Boden und Licht. Läuft in festen Schritten, damit Bilder wiederholbar sind.
import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { bosses, roster } from '../src/bosses'
import { stage, type Blow, type Target } from '../src/contracts'
import { clock, traveler } from '../src/weather'
import { matte, Shapes } from '../src/geometry'
import { wildHeight as floor } from '../src/biomes'
import { sites } from '../src/sites'
import { studio } from './bosse-a-licht'
import type { Boss, BossFactory } from '../src/bosses/kit'

const params=new URLSearchParams(location.search)
const index=Number(params.get('boss')??0)
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),powerPreference:'high-performance'})
await Promise.all([renderer.init(),R.init()])
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.1,1150)
const world=new R.World({x:0,y:-9.81,z:0})
const site=sites[index],y=floor(site.x,site.z)
const ground=new T.Mesh(new T.PlaneGeometry(400,400,1,1).rotateX(-Math.PI/2),new T.MeshLambertNodeMaterial({color:new T.Color(site.color).lerp(new T.Color(0x3d4438),.8)}))
ground.position.set(site.x,y-.01,site.z)
ground.receiveShadow=true
scene.add(ground)
const light=studio(renderer,scene,camera,index)
renderer.setPixelRatio(1)
renderer.setSize(innerWidth,innerHeight,false)

// Nami als Maßstab: 1,7 m hoch.
const doll=new Shapes()
doll.rod([0,0,0],[0,1.25,0],.3,.22,0x2f3c7c)
doll.lump(0,1.45,0,.2,.24,.2,0xffd9b5)
doll.rod([0,1.55,0],[0,1.75,0],.5,.05,0xd9b060)
const nami=doll.mesh(scene,matte)
const position=nami.position
position.set(site.x,y,site.z+16)

const log:string[]=[]
const targets=new Set<Target>()
const state={life:100,index:-1,hurt:0}
let guard:'hit'|'dodge'|'parry'='hit'
const battle={targets,state,foe:new T.Vector3(),begin(){log.push('alter Kampf')},
  wound(a:{damage:number}){log.push(`${guard} ${a.damage}`);if(guard==='hit') state.life-=a.damage*Number(params.has('mortal'));return guard},
  heal(){},warn(){}}
const hero={position,flying:false,input:{clear(){}},warp(x:number,z:number){position.set(x,floor(x,z),z)}}

/** Einfacher Probe-Boss für den Rahmen und die Gefahrenflächen. */
const dummy:BossFactory=c=>{
  const shape=new Shapes()
  shape.box(0,4,0,4,8,3,0x556677)
  const mesh=shape.mesh(c.scene,matte)
  mesh.position.set(c.arena.x,c.arena.y,c.arena.z)
  const shot={eye:new T.Vector3(),look:new T.Vector3(),fov:50,blend:0}
  let clockwork=0,alive=true
  Object.assign(c.view,{hp:600,max:600})
  const boss:Boss={name:'Probe',position:mesh.position,radius:2.4,height:8,get alive(){return alive},
    hit(b:Blow){c.view.hp-=b.damage;if(c.view.hp<300) c.view.phase=2;if(c.view.hp<=0) alive=false},
    intro(t){
      stage.shot=shot
      shot.eye.set(c.arena.x+12,c.arena.y+2+t,c.arena.z+14);shot.look.set(c.arena.x,c.arena.y+5,c.arena.z)
      if(t>.5 && t<.6) c.card()
      return t>4
    },
    fight(dt){
      clockwork+=dt
      if(clockwork<3) return
      clockwork=0
      const {x,z}=c.arena,p=c.player
      c.hazards.circle(x-9,z+4,4,{delay:2,damage:10})
      c.hazards.circle(x-9,z+13,3,{delay:2,damage:10,unblockable:true})
      c.hazards.line(x,z,0,18,3,{delay:2,damage:10,color:0x7fffb0})
      c.hazards.cone(x+3,z+2,1.1,12,.5,{delay:2,damage:10,color:0xffd257,hold:2,every:.6})
      c.hazards.wave(x,z,2,22,1.6,{delay:1,damage:9,color:0x70eaff})
      for(let i=-1;i<2;i++) c.hazards.shot(new T.Vector3(x+i*3,c.arena.y+7,z+2),new T.Vector3(p.x-x,-4,p.z-z).setLength(9),.5,5,{delay:.6,damage:7,color:0xff7f9a},.5)
      c.say('Der Wald vergisst nichts.')
    },
    turn:(_p,t)=>t>1,
    outro:t=>t>2,
    dispose(){c.scene.remove(mesh)}}
  return boss
}
if(params.has('dummy')) roster[index]=async()=>dummy

const frame=bosses(scene,world,battle as never,hero as never)
const eye=new T.Vector3(site.x+3,y+5,site.z+27),look=new T.Vector3(site.x,y+5,site.z)
let own=params.has('own')
function draw() {
  const s=stage.shot
  if(s && !own) {camera.position.copy(s.eye);camera.lookAt(s.look);camera.fov=s.fov}
  else {camera.position.copy(eye);camera.lookAt(look);camera.fov=58}
  camera.updateProjectionMatrix()
  traveler.value.copy(position)
  light.render(position)
}
let after:((dt:number)=>void)|null=null
function run(seconds:number) {
  for(let s=0;s<seconds;s+=1/60) {
    const dt=1/60*stage.slow
    clock.value+=dt
    frame.update(dt,clock.value)
    after?.(dt)
    stage.shake*=.9
  }
}
draw()
document.querySelector('#loading')!.remove()
Object.assign(window,{lab:{frame,stage,battle,position,site,y,log,eye,look,run,draw,T,scene,camera,
  guard(g:typeof guard){guard=g},own(v:boolean){own=v},each(f:typeof after){after=f},
  hit(damage=20,poise=20,finisher=false){for(const t of targets) t.hit({damage,poise,from:position,push:2,weapon:0,finisher})}}})
if(params.has('live')) renderer.setAnimationLoop(()=>{run(1/60);draw()})

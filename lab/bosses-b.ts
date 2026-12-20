import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { clock, traveler } from '../src/weather'
import { sites } from '../src/sites'
import { wildHeight } from '../src/biomes'
import { stage } from '../src/contracts'
import type { Builder } from '../src/bosses/arena-forms'

// Testseite für Arenen und Bosse: ?arena=0…9 &boss=2 &land (echtes Gelände) &webgl
// window.lab.look([x,y,z],[x,y,z],fov) stellt die Kamera relativ zur Arenamitte.
const params=new URLSearchParams(location.search),id=Number(params.get('arena')??params.get('boss')??0)
const loading=document.querySelector('#loading')!,info=document.querySelector('pre')!
async function start() {
  const canvas=document.querySelector('canvas')!
  const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl')})
  await Promise.all([renderer.init(),R.init()])
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.setSize(innerWidth,innerHeight,false)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.1,1150)
  const world=new R.World({x:0,y:-9.81,z:0})
  const site=sites[id],y=wildHeight(site.x,site.z),center=new T.Vector3(site.x,y,site.z)
  let light:{update(dt?:number):void,key:T.DirectionalLight}|null=null,render=()=>renderer.render(scene,camera)
  let land:{update(p:T.Vector3,dt:number):void}|null=null
  traveler.value.copy(center)
  try {
    const {sky}=await import('../src/sky')
    light=sky(scene,camera) as unknown as typeof light
    const {effects}=await import('../src/effects')
    const post=effects(renderer,scene,camera,light!.key)
    post.compose(true,post.gpu)
    render=()=>{post.projectSun();post.pipeline.render()}
  } catch(e) {
    console.warn('Himmel fehlt, einfaches Licht',e)
    const sun=new T.DirectionalLight(0xffdda2,5)
    sun.position.copy(center).add(new T.Vector3(-36,28,-120))
    sun.target.position.copy(center)
    scene.add(sun,sun.target,new T.HemisphereLight(0xb5dcff,0xf7ac91,1.6))
    scene.background=new T.Color(0x5577aa)
  }
  if(params.has('land')) {
    const {terrain}=await import('../src/terrain')
    land=terrain(scene,world)
  } else {
    const plain=new T.Mesh(new T.CircleGeometry(400,64).rotateX(-Math.PI/2),new T.MeshLambertNodeMaterial({color:[0x3d6a35,0x4a2c2c,0xd8c49a,0xa9c4e0,0x5a3f7a,0xb89a3a,0x2f4a40,0xc07a70,0x4a4a78,0x45245e][id]}))
    plain.position.copy(center)
    plain.receiveShadow=true
    scene.add(plain)
  }
  const view={eye:new T.Vector3(0,3,24),look:new T.Vector3(0,9,-30),fov:60,turn:0}
  const lab={scene,camera,world,center,stage,clock,view,raise:null as unknown,boss:null as unknown,fps:0,speed:1,frames:0,mark:0,
    /** Sind seit look() genug Bilder gezeichnet? */
    drawn(){return lab.frames-lab.mark>5 && lab.frames>12},
    look(eye:number[],look:number[],fov=60){view.eye.fromArray(eye);view.look.fromArray(look);view.fov=fov;stage.shot=null;lab.mark=lab.frames},
    step:(_:number)=>{}}
  Object.assign(window,{lab})
  let update=(_t:number,_dt:number)=>{}
  if(!params.has('bare')) {
    const {raise}=await import('../src/sanctuaries')
    const files=import.meta.glob('../src/bosses/arena-*.ts')
    const names=['wald:rootDome','glut:crucible','salz:cathedral','frost:iceOrgan','stern:observatory','gold:threshing','moor:drowned','koralle:coralGate','donner:stormAnvil','schatten:blackMoon']
    const [file,name]=names[id].split(':')
    const module=await files[`../src/bosses/arena-${file}.ts`]() as Record<string,Builder>
    const began=performance.now(),place=raise(scene,world,id,module[name])
    let longest=0,steps=0
    while(place.job) {
      const a=performance.now()
      if(place.job.next().done) place.job=null
      longest=Math.max(longest,performance.now()-a);steps++
    }
    let triangles=0,draws=0
    scene.traverse(o=>{if(o.parent?.name.startsWith('Arena') && o instanceof T.Mesh){draws++;triangles+=(o.geometry.index?.count??0)/3*(o.geometry.instanceCount??1)}})
    console.info(`Arena ${id}: ${Math.round(performance.now()-began)} ms in ${steps} Schritten, längster ${Math.round(longest)} ms, ${Math.round(triangles)} Dreiecke, ${draws} Netze`)
    Object.assign(lab,{stats:{ms:Math.round(performance.now()-began),longest:Math.round(longest),triangles:Math.round(triangles),draws}})
    update=(t,dt)=>place.update(t,dt)
  }
  let last=performance.now(),frames=0,since=last
  function frame(now:number) {
    const real=Math.min(.1,(now-last)/1000),dt=real*stage.slow*lab.speed
    last=now
    clock.value+=dt
    land?.update(center,dt)
    update(clock.value,dt)
    lab.step(dt)
    if(stage.shot) {camera.position.copy(stage.shot.eye);camera.lookAt(stage.shot.look);camera.fov=stage.shot.fov}
    else {
      camera.position.copy(view.eye).applyAxisAngle(T.Object3D.DEFAULT_UP,view.turn).add(center)
      camera.lookAt(view.look.clone().add(center));camera.fov=view.fov
    }
    camera.updateProjectionMatrix()
    light?.update(dt)
    render()
    frames++;lab.frames++
    if(now-since>1000) {lab.fps=Math.round(frames*1000/(now-since));info.textContent=`${lab.fps} fps`;frames=0;since=now}
    requestAnimationFrame(frame)
  }
  frame(last)
  loading.remove()
}
start().catch(e=>{loading.textContent=`Start fehlgeschlagen: ${e.message}`;console.error(e)})

import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { architecture } from './architecture'
import { terrain } from './terrain'
import { garden } from './garden'
import { clock } from './weather'
import { sky } from './sky'
import { player } from './player'
import { life } from './life'
import { chimes } from './chimes'
import { effects } from './effects'
import { gentle, shaders } from './gentle'
import { quality } from './quality'
import { campaign } from './campaign'
import { combat } from './combat'
import { game } from './game'
import { emit, stage } from './contracts'
import { fauna } from './fauna'
import { foes } from './foes'
import { landmarks } from './landmarks'
import { bosses } from './bosses'
import { dojo } from './dojo'
import { storyline } from './story'
import { clawd } from './clawd'
import { extras } from './extras'
import { ledger } from './extras/ledger'
import { plugs } from './extras/plugs'
import { loading } from './loading'

async function start() {
  const params=new URLSearchParams(location.search)
  const canvas=document.querySelector<HTMLCanvasElement>('main canvas')!
  await loading.step(.08)
  const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),powerPreference:'high-performance'})
  await Promise.all([renderer.init(),R.init()])
  gentle(renderer)
  await loading.step(0.12)
  // Verliert der Browser die Grafikkarte, hilft nur Neuladen. Das Spiel sagt es, statt stehen zu bleiben.
  renderer.onDeviceLost=info=>{
    console.error('Grafik verloren',info)
    const note=document.createElement('button')
    note.id='lost'
    note.textContent='Die Grafikkarte hat ausgesetzt. Hier klicken, um weiterzuspielen.'
    note.style.cssText='position:fixed;inset:0;margin:auto;width:min(90vw,460px);height:110px;z-index:99;font:18px system-ui;border:0;border-radius:14px;background:#12202c;color:#fff'
    note.onclick=()=>location.reload()
    document.body.append(note)
  }
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.1,1150)
  const world=new R.World({x:0,y:-9.81,z:0})
  const stream=terrain(scene,world)
  await loading.step(0.17)
  architecture(scene,world)
  await loading.step(0.2)
  const places=landmarks(scene,world)
  await loading.step(0.23)
  const vegetation=garden(scene,world)
  await loading.step(0.29)
  const light=sky(scene,camera)
  const animals=life(scene,camera,vegetation.canopies)
  await loading.step(0.32)
  const output=document.querySelector('output')!
  let until=0
  function notify(text:string){
    output.textContent=text
    until=clock.value+3.3
  }
  /** Ein Fehler in einem Teil darf nie das ganze Bild anhalten. Jeder wird einmal gemeldet. */
  const failed=new Set<string>()
  function guard(name:string,run:()=>void) {
    try {run()}
    catch(error) {
      if(!failed.has(name)) console.error(`Fehler in ${name}`,error)
      failed.add(name)
    }
  }
  const practice=params.has('alles'),story=campaign(notify,practice)
  const bells=chimes(scene,story,notify)
  const battle=combat(story.state,bells.tone)
  const hero=await player(scene,world,camera,canvas,battle,story.state)
  await loading.step(0.37)
  const beasts=fauna(scene)
  const enemies=foes(scene,world,battle)
  await loading.step(0.4)
  const guardians=bosses(scene,world,battle,hero)
  const training=dojo(scene,world,battle,hero,story)
  await loading.step(0.43)
  const plot=storyline(scene,camera,hero,story,battle,enemies,world)
  await loading.step(0.45)
  const clawds=clawd(scene,world,camera,hero,battle,()=>plot.cinema,notify)
  await loading.step(0.47)
  const adventure=game(scene,camera,hero,story,battle,notify,clawds)
  const post=effects(renderer,scene,camera,light.key)
  const graphics=quality(renderer,camera,light,post,vegetation.density)
  await loading.step(0.54)
  const beside=extras({scene,world,camera,renderer,hero,battle,story,plot,clawds,enemies,guardians,light,notify},guard)
  await loading.step(0.51)
  if(practice) {
    // Übungsmodus zum Ausprobieren: G ruft vor Nami die nächste Kreatur, der Reihe nach alle Arten.
    let next=0
    addEventListener('keydown',e=>{
      if(e.code!=='KeyG' || e.repeat || stage.mode!=='free' || clawds.meet.busy) return
      const kind=enemies.kinds[next++%enemies.kinds.length],{yaw}=hero.input.view,p=hero.position
      enemies.spawn(kind.id,p.x+Math.sin(yaw)*7,p.z-Math.cos(yaw)*7,kind.id==='fetzen'?4:1)
      notify(kind.name)
    })
    notify('Übungsmodus · G ruft einen Gegner · T wechselt die Waffe')
  }
  if(params.has('debug')) {
    await graphics.debug()
    Object.assign(window,{kazehana:{stage,emit,shaders,scene,stream,enemies,guardians,training,plot,clawds,plugs,ledger,hero,story,battle,activity:animals.activity,graphics:graphics.state,gpu:post.gpu}})
  }
  let last=performance.now(),calm=0,wide=true,peak=1,turned=0
  const opened=last,loose:T.Object3D[]=[]
  /**
   * Der Ladebildschirm geht erst, wenn wirklich alles steht: Zuerst wird die ganze Umgebung gezeichnet, auch was hinter
   * der Kamera liegt, dann der Blick einmal rundum, und zuletzt müssen die Bilder ruhig laufen.
   */
  function reveal(gap:number,now:number) {
    peak=Math.max(peak,shaders.begun,60)
    const built=Math.max(0,shaders.begun-shaders.pending)/peak,late=now-opened>90000
    if(wide) {
      // Was neu geladen wurde, kommt dazu.
      scene.traverse(o=>{if(o.frustumCulled && (o as T.Mesh).isMesh) {o.frustumCulled=false;loose.push(o)}})
      loading.progress(.54+.34*Math.min(1,built))
      calm=shaders.ready?calm+1:0
      if(calm<8 && !late) return
      for(const o of loose) o.frustumCulled=true
      loose.length=0;wide=false;calm=0
      return
    }
    if(turned<8 && !late) {
      if(shaders.ready) {turned++;loading.progress(.88+turned*.0125)}
      return
    }
    calm=(gap<.12 || now-opened>25000) && shaders.ready?calm+1:0
    if(calm<12 && !late) return
    if(loading.value<1) void loading.finish()
  }
  const about=new T.Quaternion(),north=new T.Vector3(0,1,0)
  function frame(now:number) {
    requestAnimationFrame(frame)
    if(adventure.ui.paused || stage.paused) {last=now;return}
    const gap=(now-last)/1000,real=Math.min(.1,Math.max(0,gap)),dt=real*stage.slow
    last=now
    clock.value+=dt
    const t=clock.value
    guard('Handlung',()=>plot.update(real,t))
    guard('Windhaus',()=>training.update(dt,t))
    guard('Hüter',()=>guardians.update(dt,t))
    guard('Kreaturen',()=>enemies.update(dt,t))
    guard('Tiere',()=>beasts.update(dt,t))
    guard('Orte',()=>places.update(hero.position,t))
    guard('Gelände',()=>stream.update(hero.position,dt))
    guard('Pflanzen',()=>vegetation.update(hero.position))
    guard('Nami',()=>hero.animate(dt,t))
    guard('Clawds',()=>clawds.update(dt,t))
    guard('Leben',()=>animals.update(dt,t))
    if(until && t>until){output.textContent='';until=0}
    guard('Klang',()=>bells.update(t))
    guard('Anzeige',()=>adventure.update(dt,t))
    beside(dt,t,real)
    guard('Licht',()=>light.update())
    const covered=loading.open && loading.value<1
    shaders.frame(gap,covered)
    // Hinter dem Vorspiel schaut sich die Kamera um. Danach setzt Nami sie jedes Bild neu.
    if(covered && !wide && turned<8) camera.quaternion.premultiply(about.setFromAxisAngle(north,turned*Math.PI/4))
    guard('Bild',()=>{post.projectSun();post.render()})
    // Solange Shader entstehen, sagt die Bildzeit nichts über die Grafikkarte.
    if(shaders.pending===0) graphics.sample(gap)
    if(covered) reveal(gap,now)
  }
  frame(last)
}
start().catch((error:Error)=>{
  loading.fail(`Start fehlgeschlagen: ${error.message}`)
  console.error(error)
})

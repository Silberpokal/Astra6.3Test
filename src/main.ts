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

const loading=document.querySelector<HTMLElement>('#loading')!
async function start() {
  const params=new URLSearchParams(location.search)
  const canvas=document.querySelector('canvas')!
  const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),powerPreference:'high-performance'})
  await Promise.all([renderer.init(),R.init()])
  gentle(renderer)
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
  architecture(scene,world)
  const places=landmarks(scene,world)
  const vegetation=garden(scene,world)
  const light=sky(scene,camera)
  const animals=life(scene,camera,vegetation.canopies)
  const output=document.querySelector('output')!
  let until=0
  function notify(text:string){
    output.textContent=text
    until=clock.value+3.3
  }
  const practice=params.has('alles'),story=campaign(notify,practice)
  const bells=chimes(scene,story,notify)
  const battle=combat(story.state,bells.tone)
  const hero=await player(scene,world,camera,canvas,battle,story.state)
  const beasts=fauna(scene)
  const enemies=foes(scene,world,battle)
  const guardians=bosses(scene,world,battle,hero)
  const training=dojo(scene,world,battle,hero,story)
  const plot=storyline(scene,camera,hero,story,battle,enemies,world)
  const clawds=clawd(scene,world,camera,hero,battle,()=>plot.cinema,notify)
  const adventure=game(scene,camera,hero,story,battle,notify,clawds)
  const post=effects(renderer,scene,camera,light.key)
  const graphics=quality(renderer,camera,light,post,vegetation.density)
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
    Object.assign(window,{kazehana:{stage,emit,shaders,scene,stream,enemies,guardians,training,plot,clawds,hero,story,battle,activity:animals.activity,graphics:graphics.state,gpu:post.gpu}})
  }
  let last=performance.now(),calm=0
  const opened=last
  /** Der Ladebildschirm geht erst, wenn die Bilder ruhig laufen, und alle Shader stehen, spätestens nach 45 Sekunden. */
  function reveal(gap:number,now:number) {
    calm=(gap<.12 || now-opened>12000) && shaders.ready?calm+1:0
    if(!shaders.ready) loading.style.setProperty('--work',String(Math.min(1,shaders.begun/90)))
    if(calm>=12 || now-opened>45000) loading.remove()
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
    guard('Licht',()=>light.update())
    shaders.frame(gap,loading.isConnected)
    guard('Bild',()=>{post.projectSun();post.render()})
    // Solange Shader entstehen, sagt die Bildzeit nichts über die Grafikkarte.
    if(shaders.pending===0) graphics.sample(gap)
    if(loading.isConnected) reveal(gap,now)
  }
  frame(last)
}
start().catch(error=>{
  loading.textContent=`Start fehlgeschlagen: ${error.message}`
  console.error(error)
})

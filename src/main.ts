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
import { quality } from './quality'
import { campaign } from './campaign'
import { combat } from './combat'
import { game } from './game'
import { stage } from './contracts'
import { fauna } from './fauna'
import { foes } from './foes'
import { landmarks } from './landmarks'
import { bosses } from './bosses'
import { dojo } from './dojo'
import { storyline } from './story'

const loading=document.querySelector<HTMLElement>('#loading')!
async function start() {
  const params=new URLSearchParams(location.search)
  const canvas=document.querySelector('canvas')!
  const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),powerPreference:'high-performance'})
  await Promise.all([renderer.init(),R.init()])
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
  const plot=storyline(scene,camera,hero,story,battle,enemies)
  const adventure=game(scene,camera,hero,story,battle,notify)
  const post=effects(renderer,scene,camera,light.key)
  const graphics=quality(renderer,camera,light,post,vegetation.density)
  if(practice) {
    // Übungsmodus zum Ausprobieren: G ruft vor Nami die nächste Kreatur, der Reihe nach alle Arten.
    let next=0
    addEventListener('keydown',e=>{
      if(e.code!=='KeyG' || e.repeat || stage.mode!=='free') return
      const kind=enemies.kinds[next++%enemies.kinds.length],{yaw}=hero.input.view,p=hero.position
      enemies.spawn(kind.id,p.x+Math.sin(yaw)*7,p.z-Math.cos(yaw)*7,kind.id==='fetzen'?4:1)
      notify(kind.name)
    })
    notify('Übungsmodus · G ruft einen Gegner · T wechselt die Waffe')
  }
  if(params.has('debug')) {
    await graphics.debug()
    Object.assign(window,{kazehana:{stage,scene,stream,enemies,guardians,training,plot,hero,story,battle,activity:animals.activity,graphics:graphics.state,gpu:post.gpu}})
  }
  let last=performance.now(),calm=0
  const opened=last
  /** Der Ladebildschirm geht erst, wenn die Bilder ruhig laufen, spätestens nach neun Sekunden. */
  function reveal(gap:number,now:number) {
    calm=gap<.12?calm+1:0
    if(calm>=12 || now-opened>9000) loading.remove()
  }
  function frame(now:number) {
    if(adventure.ui.paused || stage.paused) {last=now;requestAnimationFrame(frame);return}
    const gap=(now-last)/1000,real=Math.min(.1,Math.max(0,gap)),dt=real*stage.slow
    graphics.sample(gap)
    last=now
    clock.value+=dt
    plot.update(real,clock.value)
    training.update(dt,clock.value)
    guardians.update(dt,clock.value)
    enemies.update(dt,clock.value)
    beasts.update(dt,clock.value)
    places.update(hero.position,clock.value)
    stream.update(hero.position,dt)
    vegetation.update(hero.position)
    hero.animate(dt,clock.value)
    animals.update(dt,clock.value)
    if(until && clock.value>until){output.textContent='';until=0}
    bells.update(clock.value)
    adventure.update(dt,clock.value)
    light.update()
    post.projectSun()
    post.pipeline.render()
    if(loading.isConnected) reveal(gap,now)
    requestAnimationFrame(frame)
  }
  frame(last)
}
start().catch(error=>{
  loading.textContent=`Start fehlgeschlagen: ${error.message}`
  console.error(error)
})

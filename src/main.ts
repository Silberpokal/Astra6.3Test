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
  const vegetation=garden(scene,world)
  const light=sky(scene,camera)
  const animals=life(scene,camera,vegetation.canopies)
  const output=document.querySelector('output')!
  let until=0
  function notify(text:string){
    output.textContent=text
    until=clock.value+3.3
  }
  const story=campaign(notify)
  const bells=chimes(scene,story,notify)
  const battle=combat(story.state,bells.tone)
  const hero=await player(scene,world,camera,canvas,battle,story.state)
  const adventure=game(scene,camera,hero,story,battle,notify)
  const post=effects(renderer,scene,camera,light.key)
  const graphics=quality(renderer,camera,light,post,vegetation.density)
  if(params.has('debug')) {
    await graphics.debug()
    Object.assign(window,{kazehana:{hero,story,battle,activity:animals.activity,graphics:graphics.state,gpu:post.gpu}})
  }
  let last=performance.now()
  function frame(now:number) {
    if(adventure.ui.paused) {last=now;requestAnimationFrame(frame);return}
    graphics.sample((now-last)/1000)
    const dt=Math.min(.1,Math.max(0,(now-last)/1000))
    last=now
    clock.value+=dt
    stream.update(hero.position,dt)
    hero.animate(dt,clock.value)
    animals.update(dt,clock.value)
    if(until && clock.value>until){output.textContent='';until=0}
    bells.update(clock.value)
    adventure.update(dt,clock.value)
    light.update()
    post.projectSun()
    post.pipeline.render()
    if(loading.isConnected) loading.remove()
    requestAnimationFrame(frame)
  }
  frame(last)
}
start().catch(error=>{
  loading.textContent=`Start fehlgeschlagen: ${error.message}`
  console.error(error)
})

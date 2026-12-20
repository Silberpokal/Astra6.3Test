/// <reference types="vite/client" />
import type * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import type { Combat } from '../combat'
import { type BossView, emit, on, regions, stage } from '../contracts'
import type { Hero } from '../player'
import { sites } from '../sites'
import { wildHeight } from '../biomes'
import { type Boss, type BossFactory, fieldRadius } from './kit'
import { hazards } from './shared-hazards'
import { sparks } from './shared-sparks'
import { lettering } from './shared-stage'

const names=['oru','yara','silu','vael','iri','tarou','mizuchi','kaida','raiden','kagerou']
// Vite nimmt nur Dateien auf, die es gibt. Ein neuer Boss ist da, sobald seine Datei liegt.
const files=import.meta.glob<{create:BossFactory}>('./{oru,yara,silu,vael,iri,tarou,mizuchi,kaida,raiden,kagerou}.ts')
/** Boss i lädt erst, wenn sein Kampf naht. Jede Datei liefert `export const create:BossFactory`. */
export const roster:Partial<Record<number,()=>Promise<BossFactory>>>={}
names.forEach((name,i)=>{
  const load=files[`./${name}.ts`]
  if(load) roster[i]=async()=>(await load()).create
})

type Act='idle'|'loading'|'intro'|'fight'|'turn'|'outro'|'leave'
const away=fieldRadius+10

export function bosses(scene:T.Scene,world:R.World,battle:Combat,hero:Hero) {
  const grains=sparks(scene),danger=hazards(scene,battle,hero.position,grains),text=lettering()
  let act:Act='idle',boss:Boss|null=null,view:BossView|null=null
  let time=0,shown=1,outside=0,warned=false,skip=false,calm=0,request=0

  function enter(next:Act) {act=next;time=0;skip=false}
  /** Szenen gehören der Kamera: Nami steht, nichts ist gefährlich. */
  function film(on:boolean) {
    text.film(on)
    if(!on || !boss) {stage.shot=null;return}
    danger.clear()
    battle.targets.delete(boss)
    hero.input.clear()
  }
  function free() {
    boss?.dispose()
    boss=null
    danger.clear()
    danger.bind(0,null)
    text.close()
    grains.show(false)
    enter('idle')
  }
  function end(result:'victory'|'defeat'|'retreat') {
    const index=view!.index
    battle.targets.delete(boss!)
    danger.clear()
    film(false)
    stage.mode='free'
    stage.boss=view=null
    stage.slow=1
    stage.mood.strength=stage.mood.dark=0
    if(result==='victory') free()
    else enter('leave')
    emit('boss:end',{index,result})
  }
  async function begin(index:number) {
    const load=roster[index]
    if(act==='leave') free()
    if(act!=='idle') return
    const {x,z}=sites[index],y=wildHeight(x,z)
    if(!load) {battle.begin(index,y);return}
    enter('loading')
    const ticket=++request
    try {
      const create=await load()
      if(ticket!==request) return
      const [name,title='']=regions[index].boss.split(', ')
      view={index,name,title,hp:1,max:1,poise:1,phase:1,phases:3,cast:'',charge:0}
      const d=Math.hypot(hero.position.x-x,hero.position.z-z)
      if(d<9 || d>away-3 || hero.flying) hero.warp(x,z+19)
      danger.bind(y,null)
      grains.ground(y)
      grains.show(true)
      text.open(regions[index].boss,regions[index].color)
      boss=create({scene,world,battle,arena:{x,y,z,radius:fieldRadius},player:hero.position,view,hazards:danger,sparks:grains,
        say:(line,speaker=name)=>text.say(line,speaker),card:text.card,
        slow(factor,seconds){stage.slow=factor;calm=seconds}})
      danger.bind(y,boss)
    } catch(error) {
      console.error(`Boss ${names[index]}`,error)
      view=null
      free()
      battle.begin(index,y)
      return
    }
    shown=view.phase
    outside=0
    warned=false
    stage.boss=view
    stage.mode='boss'
    enter('intro')
    film(true)
    emit('boss:start',{index})
  }
  on('ask:boss',({index})=>{void begin(index)})
  on('player:down',()=>{if(boss && (act==='fight' || act==='turn')) end('defeat')})

  const skippable=()=>(act==='intro' || act==='outro') && time>.7
  addEventListener('keydown',e=>{
    if(!skippable() || !['Space','Enter','Escape'].includes(e.code)) return
    e.preventDefault()
    e.stopImmediatePropagation()
    skip=true
  },true)
  addEventListener('pointerdown',()=>{if(skippable()) skip=true},true)

  function scenery(run:(t:number,dt:number)=>boolean,dt:number) {
    hero.input.clear()
    const before=time
    time+=dt
    if(before<1.2 && time>=1.2 && act!=='turn') text.offer()
    if(navigator.getGamepads?.().some(p=>p?.buttons[0]?.pressed) && skippable()) skip=true
    if(!skip) return run(time,dt)
    skip=false
    run(999,0)
    return true
  }
  function fight(dt:number,t:number) {
    boss!.fight(dt,t)
    if(!boss || !view) return
    if(battle.state.life<=0) {end('defeat');return}
    if(!boss.alive) {
      view.hp=view.charge=0
      view.cast=''
      enter('outro')
      film(true)
      return
    }
    if(view.phase>shown) {
      shown=view.phase
      emit('boss:phase',{index:view.index,phase:shown})
      if(!boss) return
      danger.clear()
      if(boss.turn) {view.cast='';view.charge=0;enter('turn');film(true);return}
    }
    const {x,z}=sites[view.index],d=Math.hypot(hero.position.x-x,hero.position.z-z)
    outside=d>away?outside+dt:0
    if(!outside) warned=false
    else if(!warned) {warned=true;text.say('Noch ein Schritt, und der Kampf ist vorbei.','Rückzug')}
    if(outside>3) end('retreat')
  }
  function resume() {
    film(false)
    stage.slow=1
    battle.targets.add(boss!)
    enter('fight')
  }
  function update(dt:number,t:number) {
    const real=dt/Math.max(.02,stage.slow)
    if(calm>0 && (calm-=real)<=0) stage.slow=1
    text.update(real)
    if(act==='idle' || act==='loading') return
    if(act==='intro') {if(scenery(boss!.intro.bind(boss),dt)) resume()}
    else if(act==='turn') {if(scenery((s,d)=>boss!.turn!(shown,s,d),dt)) resume()}
    else if(act==='outro') {if(scenery(boss!.outro.bind(boss),dt)) {end('victory');return}}
    else if(act==='fight') fight(dt,t)
    else if(act==='leave') {
      time+=dt
      // Nami ist besiegt oder fort: Der Boss bleibt stehen, bis die Szene übernimmt.
      if(time>1.4) {free();return}
    }
    danger.update(dt)
  }
  return {update,
    /** Für ?debug und Testseiten. */
    get boss(){return boss},get act(){return act},begin}
}

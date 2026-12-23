import * as T from 'three/webgpu'
import { abilities, arms, ranks } from './arms'
import { biome } from './biomes'
import { count, has, maxLife, type Campaign } from './campaign'
import type { Clawds } from './clawd'
import type { Combat } from './combat'
import { emit, stage } from './contracts'
import { plugs } from './extras/plugs'
import { companions } from './fauna/touch'
import { clamp } from './geometry'
import { journal } from './journal'
import type { Hero } from './player'
import { resonance } from './resonance'
import { soundscape } from './soundscape'
import { spirits } from './spirits'
import { icon, skillIcons, weaponIcons } from './story/icons'
import { tale, touch } from './story/shared'
import { region } from './terrain'

// Anzeige und Eingaben. Schreibt nur, was sich geändert hat.

const el=(id:string)=>document.getElementById(id)!
const texts=new Map<string,string>()
function label(id:string,value:string) {
  if(texts.get(id)===value) return
  texts.set(id,value)
  el(id).textContent=value
}
const marks=new Map<string,string>()
function style(id:string,name:string,value:string) {
  const key=`${id}/${name}`
  if(marks.get(key)===value) return
  marks.set(key,value)
  el(id).style.setProperty(name,value)
}
const states=new Map<string,boolean>()
function flag(id:string,name:string,value:boolean) {
  const key=`${id}/${name}`
  if(states.get(key)===value) return
  states.set(key,value)
  if(name==='hidden') el(id).hidden=value
  else el(id).classList.toggle(name,value)
}
const bar=(id:string,k:number)=>style(id,'--k',clamp(k,0,1).toFixed(3))

export function game(scene:T.Scene,camera:T.PerspectiveCamera,hero:Hero,story:Campaign,battle:Combat,notify:(text:string)=>void,clawds:Clawds) {
  const ui=journal(story,hero,battle)
  const s=story.state,a=battle.state,p=hero.position
  const animate=spirits(scene,battle,s)
  const magic=resonance(scene,battle,s)
  const project=new T.Vector3()
  const beasts=companions(scene,hero,battle,notify)
  const listen=soundscape(camera,hero,battle)

  // ---------- Eingaben
  function weapon(step:number) {
    if(count(s.owned)<2) return
    battle.swap(step)
    story.save()
  }
  const strikes:Record<string,()=>unknown>={
    KeyJ:()=>battle.use('light'),KeyK:()=>battle.use('heavy'),KeyC:()=>battle.use('roll'),
    KeyX:()=>battle.use('parry'),KeyQ:()=>battle.use('call'),KeyT:()=>weapon(1),WeaponBack:()=>weapon(-1),
    Digit1:()=>battle.use('skill',0),Digit2:()=>battle.use('skill',1),Digit3:()=>battle.use('skill',2),Digit4:()=>battle.use('skill',3)
  }
  const offered=()=>plugs.busy?plugs.offer:tale.prompt ?? clawds.offer ?? plugs.offer ?? beasts.offer
  hero.input.commands.action=code=>{
    if(ui.paused || stage.mode==='title') return
    if(tale.filming) {
      if(['Space','KeyE','Enter'].includes(code)) tale.press()
      return
    }
    if((code==='KeyM' || code==='Escape') && stage.mode!=='cinematic') {ui.open(code==='KeyM'?'karte':undefined);return}
    // Läuft eine Beschäftigung (Rennen, Angeln, Foto), hat sie die Tasten zuerst.
    if(plugs.busy && plugs.key(code)) return
    if(clawds.key(code)) return
    if(stage.mode!=='free' && stage.mode!=='boss') return
    if(code==='KeyE') {offered()?.use();return}
    if(plugs.key(code)) return
    if(hero.flying) {if(code==='KeyJ' || code==='KeyK') hero.trick()}
    else if(!a.result) strikes[code]?.()
  }

  // ---------- Fähigkeiten: dieselben Knöpfe für Maus und Finger
  const places=[...document.querySelectorAll<HTMLElement>('#skills [data-action]')].map((button,i)=>({
    button,i,art:button.querySelector<HTMLElement>('.art')!,id:-2,ready:true,turn:''}))
  function skills() {
    for(const place of places) {
      const id=place.i<4?battle.slots[place.i]:battle.knows(0)?0:-1
      if(id!==place.id) {
        place.id=id
        place.button.hidden=id<0
        if(id>=0) {
          const ability=abilities[id]
          place.art.innerHTML=icon(skillIcons[id])
          place.button.style.setProperty('--tone',`#${ability.color.toString(16).padStart(6,'0')}`)
          place.button.setAttribute('aria-label',ability.name)
          place.button.title=ability.name
        }
      }
      if(id<0) continue
      const rest=battle.cooldowns[id],ready=rest<=0 && a.energy>=abilities[id].cost
      const turn=rest>0?`${Math.round(100*rest/Math.max(.1,abilities[id].cooldown))}%`:'0%'
      if(turn!==place.turn) {place.turn=turn;place.button.style.setProperty('--rest',turn)}
      if(ready!==place.ready) {
        place.ready=ready
        place.button.classList.toggle('spent',!ready)
        if(ready) {place.button.classList.remove('flash');void place.button.offsetWidth;place.button.classList.add('flash')}
      }
    }
  }

  // ---------- Ort
  let place='',settled=0,seen='',zone=-1,asked=0
  function where(dt:number) {
    if((asked-=dt)>0) return
    asked=.4
    const home=Math.max(Math.abs(p.x),Math.abs(p.z))<165
    const name=home?'Blütenpass':region(p.x,p.z),id=home?-1:biome(p.x,p.z)
    if(id!==zone) {zone=id;emit('region:enter',{id})}
    if(name!==place) {place=name;settled=0;return}
    settled+=.4
    // Im Kampf wartet der Ortsname, sonst liegt er über den Kampfrufen.
    if(settled<1.1 || seen===name || tale.quiet || stage.mode!=='free' || battle.state.tense>0) return
    seen=name
    label('place-name',name)
    label('place-wind',tale.wind<.4?'Kein Lufthauch':'Es weht')
    const node=el('place')
    node.classList.remove('on')
    void node.offsetWidth
    node.classList.add('on')
  }

  // ---------- Ziel
  let shown='',fresh=0
  function aim(dt:number) {
    const goal=tale.goals.length?tale.goals.reduce((m,g)=>Math.hypot(g.x-p.x,g.z-p.z)<Math.hypot(m.x-p.x,m.z-p.z)?g:m):null
    const text=tale.line
    if(text!==shown) {shown=text;fresh=9;label('line',text);label('act',tale.act)}
    fresh=Math.max(0,fresh-dt)
    flag('objective','hidden',!text)
    flag('objective','dim',fresh<=0)
    flag('compass','hidden',!goal)
    if(!goal) return
    const bearing=Math.atan2(goal.x-p.x,p.z-goal.z)-hero.input.view.yaw,d=Math.hypot(goal.x-p.x,goal.z-p.z)
    style('needle','transform',`rotate(${bearing.toFixed(2)}rad)`)
    const far=d>950?`${(d/1000).toFixed(1).replace('.',',')} km`:`${Math.round(d/5)*5} m`
    label('distance',d<9?goal.name:`${goal.name}  ·  ${far}`)
  }

  // ---------- Tastenhinweis
  let hinted:typeof tale.hint=null,hintTime=0
  function hints(dt:number) {
    if(tale.hint!==hinted) {
      hinted=tale.hint
      hintTime=hinted?7.5:0
      if(hinted) {
        const text=touch.matches?hinted.tap:hinted.text
        el('hint').replaceChildren(...text.split(/(\[[^\]]+\])/).filter(Boolean).map(part=>{
          if(!part.startsWith('[')) return document.createTextNode(part)
          const key=document.createElement('kbd')
          key.textContent=part.slice(1,-1)
          return key
        }))
      }
    }
    if(hintTime>0 && !tale.filming && (hintTime-=dt)<=0) tale.hint=hinted=null
    flag('hint','on',hintTime>0 && !tale.quiet && !tale.filming)
  }

  const vitals={weapon:-1,trail:1,bossTrail:1,phases:0}
  function update(dt:number,t:number) {
    const real=dt/Math.max(.05,stage.slow)
    animate(p,t)
    magic(p,t,dt)
    beasts.update(dt)
    listen(real)
    // Auftritt, Verwandlung und Ende eines Hüters gehören der Kamera.
    const hud=!tale.quiet && !tale.filming && !(stage.mode==='boss' && stage.shot) && stage.mode!=='title' && stage.mode!=='cinematic' && stage.mode!=='dialogue'
    flag('hud','hidden',!hud)
    flag('touch','hidden',!hud || stage.mode==='training')
    where(real)
    hints(real)
    // Verletzt und schwach
    const life=a.life/maxLife(s)
    style('wound','opacity',clamp(a.hurt*1.7+(life<.28 && life>0?.16+.12*Math.sin(t*5):0),0,.85).toFixed(2))
    if(!hud) return
    const boss=stage.boss,fighting=stage.mode==='boss' || a.tense>0
    flag('objective','off',stage.mode!=='free' || a.streak>2)
    vitals.trail=vitals.trail<life?life:Math.max(life,vitals.trail-real*.32)
    bar('life',life);bar('life-trail',vitals.trail)
    bar('energy',a.energy/a.maxEnergy)
    style('vitals','--long',`${Math.min(1.75,maxLife(s)/100).toFixed(2)}`)
    flag('vitals','calm',!fighting && life>=.999 && a.energy>=a.maxEnergy-1)
    if(vitals.weapon!==s.weapon) {
      vitals.weapon=s.weapon
      const w=arms[s.weapon]
      el('weapon-icon').innerHTML=icon(weaponIcons[s.weapon])
      el('weapon').style.setProperty('--tone',`#${w.light.toString(16).padStart(6,'0')}`)
      label('weapon-name',w.name)
    }
    flag('weapon','single',count(s.owned)<2)
    skills()
    flag('ride-row','hidden',!hero.wings || stage.mode==='boss')
    // Serie und kurze Rufe
    flag('streak','on',a.streak>2)
    if(a.streak>2) {
      label('streak-count',String(a.streak))
      label('streak-rank',ranks[a.rank].name)
      bar('streak-time',a.streakTime/2.6)
    }
    flag('notice','on',a.noticeTime>0)
    if(a.noticeTime>0) label('notice',a.notice)
    // Schaden am Ziel
    flag('damage','on',a.flash>0)
    if(a.flash>0 && battle.target) {
      label('damage',String(a.damage))
      project.copy(battle.target.position)
      project.y+=battle.target.height*.82
      project.project(camera)
      if(project.z<1) style('damage','transform',`translate(${((project.x+1)*50).toFixed(1)}vw,${((1-project.y)*50).toFixed(1)}vh) translate(-50%,-50%)`)
    }
    // Hüter
    flag('foe','hidden',!boss || stage.mode!=='boss')
    if(boss) {
      const k=boss.hp/boss.max
      vitals.bossTrail=vitals.bossTrail<k || boss.hp===boss.max?k:Math.max(k,vitals.bossTrail-real*.16)
      label('foe-name',boss.name);label('foe-title',boss.title)
      bar('foe-life',k);bar('foe-trail',vitals.bossTrail)
      bar('foe-poise',boss.poise)
      flag('foe','broken',boss.poise<=0)
      label('foe-cast',boss.poise<=0?'Haltung gebrochen':boss.cast)
      bar('foe-charge',boss.cast?boss.charge:0)
      if(vitals.phases!==boss.phases*10+boss.phase) {
        vitals.phases=boss.phases*10+boss.phase
        el('foe-phase').replaceChildren(...Array.from({length:boss.phases},(_,i)=>{
          const dot=document.createElement('i')
          dot.className=i<boss.phase-1?'gone':''
          return dot
        }))
      }
    }
    aim(real)
    const prompt=stage.mode==='free'?offered():null
    flag('interact','hidden',!prompt)
    if(prompt) label('interact-text',prompt.text)
  }
  // Wer im Menü war, kehrt ohne alten Text zurück.
  void notify
  return {update,ui}
}

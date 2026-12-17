import * as T from 'three/webgpu'
import { arms, chapter, count, finale, guardians, has, keys, lessons, maxLife, type Campaign, type Move } from './campaign'
import { bellSites } from './chimes'
import type { Combat } from './combat'
import { flight } from './flight'
import { firstHamlet, journal, villageNames } from './journal'
import { hamlets } from './hamlets'
import type { player } from './player'
import { sites } from './sites'
import { spirits } from './spirits'
import { resonance } from './resonance'
import { floor } from './terrain'
import { villagers } from './village'

const el=(id:string)=>document.getElementById(id)!
function label(id:string,value:string) {
  const node=el(id)
  if(node.textContent!==value) node.textContent=value
}
function bar(id:string,fraction:number) {el(id).style.transform=`scaleX(${fraction})`}

export function game(scene:T.Scene,camera:T.PerspectiveCamera,hero:Awaited<ReturnType<typeof player>>,
  story:Campaign,battle:Combat,notify:(text:string)=>void) {
  const race=flight(scene,story,notify)
  const ui=journal(story,hero,battle,race,notify)
  const s=story.state,a=battle.state,p=hero.position
  const animate=spirits(scene,battle,s)
  const magic=resonance(scene,battle,s)
  const project=new T.Vector3()
  const people=villagers.map(({x,z},i)=>({x,z,y:floor(x,z)+2.35,name:villageNames[i]}))
  const shrines=sites.map(({x,z,name})=>({x,z,name,y:floor(x,z)+3.5}))
  const bells=bellSites.map(({x,z,h,name})=>({x,z,name,y:floor(x,z)+h}))
  const villages=hamlets.map(({x,z,name})=>({x,z,name,y:floor(x,z)+2.5}))
  const places=[...people,...shrines,...villages]
  const distance=(q:{x:number,z:number})=>Math.hypot(p.x-q.x,p.z-q.z)
  const visits=[ui.post,ui.forge,ui.school]
  function nearest() {
    let near=-1
    if(!hero.flying) places.forEach((q,i)=>{
      if(distance(q)<(i<people.length?4.6:i<firstHamlet?21:9) && Math.abs(q.y-p.y)<6 &&
        (near<0 || distance(q)<distance(places[near]))) near=i
    })
    return near
  }
  function target(){
    if(race.target) return race.target
    if(ui.pin>=0) return places[ui.pin]
    if(ui.practice) return people[2]
    if(s.letter && s.bells!==7) return bells.find((_,i)=>!has(s.bells,i))!
    if(s.delivered && !s.won && s.owned===1 && s.ore>=arms[1].ore && s.coins>=arms[1].price) return people[1]
    if(s.delivered && !s.won && !s.training) return people[2]
    if(s.delivered && s.won!==31) return shrines.find((_,i)=>!has(s.won,i))!
    return people[0]
  }
  let shown:readonly Move[]|undefined
  const shortControls=matchMedia('(pointer:coarse), (max-width:780px)')
  const touchNames={light:'Schlag',heavy:'Schwer',roll:'Rolle',call:'Momo'}
  shortControls.onchange=()=>{shown=undefined}
  function rhythm() {
    const {moves,hits}=battle.drill
    const row=el('rhythm')
    if(shown!==moves) {
      shown=moves
      row.replaceChildren(...moves.map(move=>{
        const key=document.createElement('kbd')
        key.textContent=shortControls.matches?touchNames[move]:keys[move]
        return key
      }))
    }
    for(let i=0;i<row.children.length;i++){
      row.children[i].className=i<hits?'done':i===hits && (!a.move || a.progress>.57)?'next':''
    }
    row.style.setProperty('--time',String(hits?Math.min(1,a.link/.46):0))
  }
  function navigate() {
    const q=target(),dy=Math.round(q.y-p.y)
    const d=distance(q)
    const bearing=Math.atan2(q.x-p.x,p.z-q.z)-hero.input.view.yaw
    el('needle').style.transform=`rotate(${bearing}rad)`
    label('chapter',race.target?'Windstaffel':ui.practice?(battle.drill.moves===finale?'Sternschluss':lessons[s.training].name):s.ending?'Freier Flug':
      ['Der letzte Windbrief',`Glocken · ${count(s.bells)}/3`,`Stimmen · ${count(s.won)}/5`,'Die letzte Stimme','Heimkehr'][chapter(s)])
    el('needle').hidden=el('destination').hidden=ui.practice
    el('rhythm').hidden=!ui.practice
    if(ui.practice) rhythm()
    else label('destination',`${q.name}  ·  ${Math.round(d)} m${Math.abs(dy)>5?`  ${dy>0?'↑':'↓'}${Math.abs(dy)} m`:''}`)
    project.set(q.x,q.y,q.z).project(camera)
    const mark=el('target')
    mark.hidden=ui.practice || project.z>1 || project.z<0 || Math.abs(project.x)>.95 || Math.abs(project.y)>.9 || (d<2 && !hero.flying)
    if(!mark.hidden) mark.style.transform=`translate(${(project.x+1)*50}vw,${(1-project.y)*50}vh) translate(-50%,-50%)`
    const interact=el('interact')
    const near=nearest()
    interact.hidden=!ui.practice && near<0
    if(ui.practice) label('interact','E   ·   Übung beenden')
    else if(near>=0) label('interact',`E   ·   ${near>=firstHamlet?`Dorfpost · ${places[near].name}`:
      near<people.length?villageNames[near]:guardians[near-people.length].name}`)
  }
  hero.input.commands.action=code=>{
    if(ui.paused || a.result) return
    if(code==='KeyM'){ui.book();return}
    if(code==='KeyR'){battle.reset();ui.travel(-1);return}
    if(hero.flying) return
    if(code==='KeyE' && a.index<0) {
      if(ui.practice){battle.practice();notify('Übung beendet');return}
      const near=nearest()
      if(near<0) return
      if(near<people.length) visits[near]()
      else if(near<firstHamlet) ui.challenge(near-people.length)
      else ui.hamlet(near-firstHamlet)
    }
    if(code==='KeyJ') battle.use('light')
    if(code==='KeyK') battle.use('heavy')
    if(code==='Space') battle.use('roll')
    if(code==='KeyQ') {
      if(s.training) battle.use('call')
      else notify('Drachenruf bei Sora erlernen')
    }
    if(code==='KeyH' && s.tea && a.life<maxLife(s)) {
      s.tea--
      a.life=Math.min(maxLife(s),a.life+45)
      story.save()
      notify('Pflaumentee · Leben aufgefüllt')
    }
  }
  function update(dt:number,t:number) {
    race.update(p,hero.flying,dt)
    ui.train()
    shrines.forEach((site,i)=>{
      if(!has(s.visited,i) && distance(site)<40 && Math.abs(site.y-p.y)<28){
        s.visited|=1<<i
        story.save()
        notify(`${site.name}  ·  Schnellreise freigeschaltet`)
      }
    })
    if(a.result) ui.outcome()
    animate(p,t)
    magic(p,t,dt)
    const active=a.index>=0
    document.body.classList.toggle('battle',active)
    el('objective').hidden=el('fly').hidden=active
    el('enemy').hidden=!active
    bar('life',a.life/maxLife(s))
    bar('energy',a.energy/100)
    label('hp',`${a.life} / ${maxLife(s)}`)
    label('kit',`${arms[s.weapon].name}${s.tea?`  ·  Tee ×${s.tea}`:''}${a.boost?'  ·  Nachbild':a.cooldown?`  ·  Ruf ${Math.ceil(a.cooldown)} s`:''}`)
    const ready=has(s.mastery,s.weapon) && a.combo===3 && a.link && a.energy>=23
    label('combo',a.finisher?arms[s.weapon].finish:ready?'K  ·  Sternschluss':a.link && a.combo>1?`${a.combo} / 3  ·  Folge`:'')
    el('call').hidden=!s.training
    el('tea').hidden=!s.tea
    el('wound').style.opacity=String(a.hurt*2)
    el('damage').hidden=!a.flash
    if(a.flash) label('damage',`−${a.damage}`)
    camera.updateMatrixWorld()
    if(!active) {navigate();return}
    el('target').hidden=el('interact').hidden=true
    const enemy=guardians[a.index]
    label('boss',enemy.name)
    label('phase',`${sites[a.index].name}  /  Phase ${a.phase}`)
    bar('boss-life',a.hp/enemy.hp)
    el('spell').style.setProperty('--charge',`${a.charge*100}%`)
    label('spell',a.result==='victory'?'Stimme befreit':a.outside?`Zurück in den Ring · ${Math.ceil(2-a.outside)} s`:
      a.cast || (a.burst?'Ausweichen!':p.distanceTo(battle.foe)>arms[s.weapon].reach?'Näher heran':''))
  }
  return {update,ui}
}

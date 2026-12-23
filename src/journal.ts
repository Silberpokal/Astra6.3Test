import * as T from 'three/webgpu'
import { abilities, arms } from './arms'
import { tint, wildHeight } from './biomes'
import { count, has, type Campaign } from './campaign'
import { sound } from './chimes'
import type { Combat } from './combat'
import { dojoSite, regions, stage } from './contracts'
import { plugs } from './extras/plugs'
import type { Hero } from './player'
import { icon, skillIcons, weaponIcons } from './story/icons'
import { tale, touch } from './story/shared'

// Pausenmenü: Karte, Waffen, Fähigkeiten, Einstellungen. Sonst steht hier nichts.

const size=256,scale=24,shiftX=128,shiftZ=152
/** Anteil der Kartenbreite bzw. -höhe für einen Punkt der Welt. */
const spot=(x:number,z:number)=>({left:Math.max(3,Math.min(97,(x/scale+shiftX)/size*100)),top:Math.max(3,Math.min(97,(z/scale+shiftZ)/size*100))})

/** Zeichnet die Karte zeilenweise, damit das Menü sofort offen ist. */
function chart() {
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=size
  const ctx=sheet.getContext('2d')!,image=ctx.createImageData(size,size),c=new T.Color()
  let row=0,busy=false,above=new Float32Array(size)
  function work() {
    const until=performance.now()+9
    while(row<size && performance.now()<until) {
      const now=new Float32Array(size)
      for(let i=0;i<size;i++) {
        const x=(i-shiftX)*scale,z=(row-shiftZ)*scale,k=(row*size+i)*4
        const y=now[i]=wildHeight(x,z)
        tint(c,x,z)
        const light=Math.max(.5,Math.min(1.5,1+((i?y-now[i-1]:0)+(row?y-above[i]:0))*.028))
        // Pergament: die Farben der Biome gedämpft über warmem Grund.
        const grain=.94+.06*((i*7+row*13)%5)/4
        image.data[k]=255*Math.min(1,(.3+.62*Math.sqrt(c.r))*light*grain)
        image.data[k+1]=255*Math.min(1,(.27+.6*Math.sqrt(c.g))*light*grain)
        image.data[k+2]=255*Math.min(1,(.22+.56*Math.sqrt(c.b))*light*grain)
        image.data[k+3]=255
      }
      above=now
      row++
    }
    ctx.putImageData(image,0,0)
    if(row<size) requestAnimationFrame(work)
    else busy=false
  }
  return {sheet,draw(){if(row<size && !busy) {busy=true;work()}}}
}

export function journal(story:Campaign,hero:Hero,battle:Combat) {
  const panel=document.querySelector<HTMLDialogElement>('#pause')!
  const body=panel.querySelector<HTMLElement>('#leaf')!,tabs=[...panel.querySelectorAll<HTMLButtonElement>('[data-tab]')]
  const settings=panel.querySelector<HTMLElement>('#options')!
  const s=story.state,map=chart()
  let tab='karte',sure=false
  const node=<K extends keyof HTMLElementTagNameMap>(tag:K,name='',text='')=>{
    const n=document.createElement(tag)
    n.className=name
    n.textContent=text
    return n
  }
  function close() {if(panel.open) panel.close()}
  panel.addEventListener('close',()=>{
    stage.paused=false
    sure=false
    hero.input.clear()
  })
  panel.addEventListener('keydown',e=>{
    if(e.code==='KeyM') {e.preventDefault();close()}
    e.stopPropagation()
  })
  // Klick neben die Seite schließt.
  panel.addEventListener('pointerdown',e=>{if(e.target===panel) close()})
  panel.querySelector<HTMLButtonElement>('#resume')!.onclick=close
  function open(next=tab) {
    if(panel.open) {close();return}
    if(document.pointerLockElement) document.exitPointerLock()
    hero.input.clear()
    stage.paused=true
    extend()
    panel.showModal()
    turn(next)
  }

  function karte() {
    const wrap=node('div','map')
    wrap.append(map.sheet)
    map.draw()
    const riding=tale.paths.length>0 && stage.mode==='free'
    function mark(x:number,z:number,name:string,kind:string,color?:number,path?:number) {
      const go=path!==undefined && riding && tale.paths.includes(path)
      const dot=node(go?'button':'span',`mark ${kind}${go?' path':''}`)
      const {left,top}=spot(x,z)
      dot.style.left=`${left}%`;dot.style.top=`${top}%`
      if(left>76) dot.classList.add('west')
      if(color!==undefined) dot.style.setProperty('--tone',`#${color.toString(16).padStart(6,'0')}`)
      if(name) dot.append(node('b','',name))
      if(go) {
        dot.setAttribute('aria-label',`Windpfad nach ${name}`)
        dot.onclick=()=>{close();tale.ride(path!)}
      }
      wrap.append(dot)
    }
    regions.forEach((r,i)=>{
      const free=has(s.won,i) || tale.paths.includes(i),goal=tale.goals.some(g=>Math.hypot(g.x-r.x,g.z-r.z)<60)
      if(free) mark(r.x,r.z,r.name,'free',r.color,i)
      else if(!goal) mark(r.x,r.z,'','dim',r.color)
    })
    mark(dojoSite.x-30,40,'Blütenpass','home',0xffdfa0,-1)
    for(const pins of plugs.pins) for(const q of pins()) mark(q.x,q.z,q.name,'pin',q.color)
    for(const g of tale.goals) mark(g.x,g.z,g.name,'goal',g.color)
    const {left,top}=spot(hero.position.x,hero.position.z)
    const me=node('i','me')
    me.style.left=`${left}%`;me.style.top=`${top}%`
    me.style.transform=`translate(-50%,-50%) rotate(${hero.facing??0}rad)`
    wrap.append(me)
    const text=node('div','beside')
    text.append(node('small','',tale.act),node('p','lead',tale.line||'Der Weg ist frei.'))
    text.append(node('p','faint',riding?'Wo der Wind wieder weht, trägt er dich hin. Wähle einen hellen Ort.':
      `${count(s.won)} von ${regions.length} Hütern befreit.`))
    body.append(wrap,text)
  }
  function waffen() {
    const grid=node('div','cards')
    arms.forEach((w,i)=>{
      const own=has(s.owned,i)
      const card=node('button',`card${own?'':' locked'}${s.weapon===i?' chosen':''}`)
      card.disabled=!own
      card.style.setProperty('--tone',`#${w.light.toString(16).padStart(6,'0')}`)
      card.innerHTML=icon(weaponIcons[i])
      card.append(node('strong','',own?w.name:'…'),node('span','',own?w.style:'Noch nicht in deiner Hand'))
      if(own) card.append(node('em','',w.finish))
      card.onclick=()=>{
        s.weapon=i
        battle.breakChain()
        story.save()
        sound.bell(w.tone*2,.6,1)
        turn('waffen')
      }
      grid.append(card)
    })
    body.append(grid)
  }
  function faehigkeiten() {
    const grid=node('div','arts')
    const known=abilities.filter(a=>battle.knows(a.id))
    if(!known.length) grid.append(node('p','faint','Noch nichts. Momo schaut dich an, als wüsste er mehr.'))
    for(const a of known) {
      const row=node('section','art')
      row.style.setProperty('--tone',`#${a.color.toString(16).padStart(6,'0')}`)
      row.innerHTML=icon(skillIcons[a.id])
      const words=node('div')
      words.append(node('strong','',a.name),node('span','',a.info))
      row.append(words)
      if(a.active) {
        const slots=node('div','places')
        slots.title='Platz wählen'
        for(let i=0;i<4;i++) {
          const b=node('button',battle.slots[i]===a.id?'on':'',String(i+1))
          b.setAttribute('aria-label',`${a.name} auf Platz ${i+1}`)
          b.onclick=()=>{battle.equip(i,a.id);story.save();turn('faehigkeiten')}
          slots.append(b)
        }
        row.append(slots)
      } else row.append(node('i','',a.id===0?'Q':'immer'))
      grid.append(row)
    }
    const grow=node('p','faint',`Windhaus  ·  Kraft ${s.power}  ·  Ausdauer ${s.vigor}  ·  Sammlung ${s.focus}`)
    body.append(grid,grow)
  }
  /** Seiten aus `extras/` bekommen beim ersten Öffnen ihren Reiter. */
  function extend() {
    for(const {id,name} of plugs.pages) {
      if(tabs.some(b=>b.dataset.tab===id)) continue
      const b=node('button','',name)
      b.setAttribute('role','tab')
      b.dataset.tab=id
      b.onclick=()=>turn(id)
      const last=tabs.findIndex(o=>o.dataset.tab==='optionen')
      tabs[last].before(b)
      tabs.splice(last,0,b)
    }
  }
  function turn(next:string) {
    tab=next
    for(const b of tabs) b.setAttribute('aria-selected',String(b.dataset.tab===tab))
    body.replaceChildren()
    body.className=tab
    settings.hidden=tab!=='optionen'
    if(tab==='karte') karte()
    if(tab==='waffen') waffen()
    if(tab==='faehigkeiten') faehigkeiten()
    plugs.pages.find(o=>o.id===tab)?.draw(body,()=>turn(tab))
  }
  for(const b of tabs) b.onclick=()=>turn(b.dataset.tab!)
  const loud=settings.querySelector<HTMLInputElement>('#volume')!
  loud.value=String(Math.round(sound.volume*100))
  loud.oninput=()=>sound.setVolume(Number(loud.value)/100)
  loud.onchange=()=>sound.bell(587,.7,1.2)
  settings.querySelector<HTMLElement>('#keys')!.hidden=touch.matches
  settings.querySelector<HTMLButtonElement>('#home')!.onclick=()=>{close();tale.title()}
  const fresh=settings.querySelector<HTMLButtonElement>('#fresh')!
  fresh.onclick=()=>{
    if(!sure) {sure=true;fresh.textContent='Wirklich alles von vorn?';return}
    story.restart()
    location.reload()
  }
  return {open,close,get paused(){return panel.open}}
}

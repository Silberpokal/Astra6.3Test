import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { type PoseName, type Shot, stage } from './contracts'
import { clamp, smooth } from './geometry'
import type { Hero } from './player'
import { type Figure, figure, type Mood, type Name, type Posing } from './story/cast'
import { tale, touch } from './story/shared'
import { sound } from './chimes'
import { floor } from './terrain'

// Regie. Eine Szene ist eine Generatorfunktion: `yield` heißt „ein Bild weiter“ und liefert die vergangene Zeit.
// Beim Überspringen kehren alle Wartebefehle sofort zurück, die Folgen der Szene treten trotzdem ein.

export type Flow<R=void>=Generator<void,R,number>
export type Scene=(c:Cinema)=>Flow
export type Who=Name|'nami'|'momo'|(string&{})
type Place={x:number,z:number}
type Say={
  /** Läuft nach Lesezeit von selbst weiter. */
  auto?:boolean
  mood?:Mood,pose?:Posing,to?:Who
  /** Kamera stehen lassen, auch wenn der Sprecher wechselt. */
  still?:boolean
}

export const speakers:Record<string,{name:string,tone:string,pitch:number}>={
  nami:{name:'Nami',tone:'#ff9b86',pitch:250},momo:{name:'Momo',tone:'#86f2cf',pitch:520},
  yuna:{name:'Yuna',tone:'#ffcb6b',pitch:205},ren:{name:'Ren',tone:'#ff9a6a',pitch:150},
  sora:{name:'Sora',tone:'#a7d8ff',pitch:180},akane:{name:'Akane',tone:'#ffa0a0',pitch:195},
  kagerou:{name:'Kagerou',tone:'#d98bff',pitch:120},hana:{name:'Hana',tone:'#ffdc7a',pitch:190},
  koji:{name:'Koji',tone:'#9df0c4',pitch:140},gon:{name:'Gon',tone:'#ff9a44',pitch:105},
  mio:{name:'Mio',tone:'#ff9fb4',pitch:330},shizu:{name:'Shizu',tone:'#ff9cc8',pitch:225},
  tetsu:{name:'Tetsu',tone:'#b6a8ff',pitch:130},tomo:{name:'Tomo',tone:'#b8ecff',pitch:125},
  iku:{name:'Iku',tone:'#e59bff',pitch:230},seki:{name:'Seki',tone:'#ffa6e0',pitch:210},
  klein:{name:'Nami, neun Jahre',tone:'#ff9b86',pitch:360},bauer:{name:'Ein Bauer',tone:'#ffe19a',pitch:150},
  krieger:{name:'Ein Soldat',tone:'#b4c6d4',pitch:120},lauferin:{name:'Windläuferin',tone:'#9fe8ff',pitch:195},
  stimme:{name:'Stimme',tone:'#cfd8e6',pitch:150},
  oru:{name:'Oru',tone:'#7fffb0',pitch:82},yara:{name:'Yara',tone:'#ff8a5a',pitch:240},silu:{name:'Silu',tone:'#70eaff',pitch:170},
  vael:{name:'Vael',tone:'#b1bcff',pitch:110},iri:{name:'Iri',tone:'#ff9edb',pitch:300},tarou:{name:'Tarou',tone:'#ffc543',pitch:78},
  mizuchi:{name:'Mizuchi',tone:'#8fe0b8',pitch:145},kaida:{name:'Kaida',tone:'#ff7f9a',pitch:128},raiden:{name:'Raiden',tone:'#9a8bff',pitch:88}
}

const el=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const still=matchMedia('(prefers-reduced-motion:reduce)')

// Zurufe ohne Kinobalken, während Nami läuft oder kämpft.
type Bark={who:string,text:string,seconds:number}
const barks:Bark[]=[]
let barkTime=0
/** Kurzer Satz im laufenden Spiel. Reiht sich ein und blendet von selbst aus. */
export function bark(who:Who,text:string,seconds=1.7+text.length*.05) {barks.push({who,text,seconds})}
export function hush() {barks.length=0;barkTime=0;el('bark')?.classList.remove('on')}

function caption(root:HTMLElement,who:string,text:string) {
  const voice=speakers[who],name=root.querySelector('b')!,line=root.querySelector('p')!
  name.textContent=voice?.name??who
  root.style.setProperty('--tone',voice?.tone??'#ffdfa0')
  root.classList.toggle('mute',who==='momo')
  line.textContent=text
}

export type Cinema=ReturnType<typeof cinema>
export function cinema(scene:T.Scene,_camera:T.PerspectiveCamera,hero:Hero,world:R.World) {
  const root=el('cinema'),talk=el('caption'),choices=el('choices'),card=el('card'),shade=el('shade'),skipButton=el<HTMLButtonElement>('skip')
  const barkBox=el('bark'),line=talk.querySelector('p')!
  const company=new Map<string,Figure>(),residents=new Set<string>()
  const tweens=new Set<(dt:number)=>boolean>()
  let flow:Flow|null=null,finished:(()=>void)|undefined,skipping=false,skippable=true
  let advance=false,chosen=-1,now=0,opened=0
  let side=1,last='',turns=0,listener:Who='nami',auto=true
  const a=new T.Vector3(),b=new T.Vector3(),mid=new T.Vector3(),dir=new T.Vector3()

  // ---------- Figuren
  function actor(name:Name,at?:Place & {yaw?:number},memory=false) {
    const key=memory?`${name}*`:name
    let f=company.get(key)
    if(!f) {
      f=figure(name,memory)
      company.set(key,f)
      scene.add(f.root)
    }
    f.root.visible=true
    if(at) f.place(at.x,at.z,at.yaw??f.yaw)
    return f
  }
  /** Wohnt dauerhaft in der Welt und bleibt nach Szenen stehen. */
  function settle(name:Name,x:number,z:number,yaw:number) {
    const f=actor(name,{x,z,yaw})
    residents.add(name)
    f.rest();f.gaze=null
    return f
  }
  function leave(name:string) {
    company.get(name)?.dispose()
    company.delete(name)
    residents.delete(name)
  }
  const nami={
    get position(){return hero.position},
    walk(x:number,z:number,speed=2.4,face?:number){
      if(skipping) {place(x,z,face);return}
      hero.direct({x,z,speed},face)
    },
    face(target:number|Place,instant=false){
      const yaw=typeof target==='number'?target:Math.atan2(target.x-hero.position.x,hero.position.z-target.z)
      hero.face(yaw,instant || skipping)
      return yaw
    },
    pose(name:PoseName|null,beat=0){
      stage.pose=name?{name,beat,weight:1}:null
    },
    get walking(){return hero.directed}
  }
  /** Stellt Nami an einen Ort, ohne Leben oder Blick des Spielers zu verändern. */
  function place(x:number,z:number,face=0) {
    hero.direct(null)
    hero.warp(x,z)
    hero.face(face,true)
    hero.input.view.yaw=face
  }

  // ---------- Ort des Gesichts und Sprechen
  const heads:Record<string,T.Vector3>={}
  /** Anker für Stimmen ohne Figur, z. B. ein befreiter Hüter. */
  function anchor(name:string,at:T.Vector3|null) {
    if(at) heads[name]=at
    else delete heads[name]
  }
  function eyes(who:Who,out:T.Vector3) {
    if(who==='nami') return out.copy(hero.position).setY(hero.position.y+1.52)
    if(who==='momo') return out.copy(hero.position).add(dir.set(-Math.cos(hero.facing)*1.25,1.7,-Math.sin(hero.facing)*1.25))
    const f=company.get(who)??company.get(`${who}*`)
    if(f) return f.eyeLine(out)
    return heads[who]?out.copy(heads[who]):out.copy(hero.position).setY(hero.position.y+1.5)
  }
  const present=(who:Who)=>who==='nami' || who==='momo' || company.has(who) || company.has(`${who}*`) || who in heads
  function listen(to:Who) {
    eyes(to,mid)
    for(const [name,f] of company) {
      if(name===to || !f.root.visible || f.position.distanceTo(hero.position)>14) continue
      f.gaze=(f.gaze??new T.Vector3()).copy(mid)
    }
  }

  // ---------- Kamera
  function shoot(eye:T.Vector3,look:T.Vector3,fov:number,blend=0):Shot {
    const low=floor(eye.x,eye.z)+.28
    return stage.shot={eye:new T.Vector3(eye.x,Math.max(eye.y,low),eye.z),look:look.clone(),fov,blend}
  }
  /** Freie Einstellung. Koordinaten in der Welt; `rise` zählt ab Boden. */
  function cut(eye:[number,number,number],look:[number,number,number],fov=42,blend=0) {
    return shoot(a.set(eye[0],floor(eye[0],eye[2])+eye[1],eye[2]),b.set(look[0],floor(look[0],look[2])+look[1],look[2]),fov,blend)
  }
  function tween(seconds:number,step:(k:number,dt:number)=>void,ease=true) {
    if(skipping) {step(1,0);return}
    let t=0
    const run=(dt:number)=>{
      t+=dt
      const k=clamp(t/seconds,0,1)
      step(ease?smooth(k,0,1):k,dt)
      return k>=1
    }
    tweens.add(run)
  }
  /** Fährt die laufende Einstellung weiter. Blockiert nicht. */
  function drift(eye:T.Vector3|null,look:T.Vector3|null,seconds:number,fov?:number,ease=true) {
    const shot=stage.shot
    if(!shot) return
    const e=shot.eye.clone(),l=shot.look.clone(),f=shot.fov
    tween(seconds,k=>{
      if(stage.shot!==shot) return
      if(eye) shot.eye.lerpVectors(e,eye,k)
      if(look) shot.look.lerpVectors(l,look,k)
      if(fov) shot.fov=T.MathUtils.lerp(f,fov,k)
      shot.eye.y=Math.max(shot.eye.y,floor(shot.eye.x,shot.eye.z)+.28)
    },ease)
  }
  /** Fahrt zu Weltpunkten (Höhe ab Boden). */
  function glide(eye:[number,number,number],look:[number,number,number],seconds:number,fov?:number) {
    drift(new T.Vector3(eye[0],floor(eye[0],eye[2])+eye[1],eye[2]),new T.Vector3(look[0],floor(look[0],look[2])+look[1],look[2]),seconds,fov)
  }
  const beam=new R.Ray({x:0,y:0,z:0},{x:0,y:0,z:0}),probe=new T.Raycaster(),reach=new T.Vector3()
  /** Freie Sicht: Weder Gelände noch Häuser, Arenaschmuck oder Figuren stehen zwischen Auge und Ziel. */
  function open(eye:T.Vector3,look:T.Vector3) {
    for(const f of company.values()) if(f.root.visible && Math.hypot(f.position.x-eye.x,f.position.z-eye.z)<.8) return false
    for(let i=0;i<=8;i++) {
      const k=i/8*.9,x=T.MathUtils.lerp(eye.x,look.x,k),z=T.MathUtils.lerp(eye.z,look.z,k)
      if(floor(x,z)+.1>T.MathUtils.lerp(eye.y,look.y,k)) return false
    }
    reach.subVectors(eye,look)
    const far=reach.length()
    if(far<.7) return true
    reach.divideScalar(far)
    // Erst hinter dem Gesicht beginnen, sonst trifft der Strahl die eigene Gestalt.
    beam.origin={x:look.x+reach.x*.5,y:look.y+reach.y*.5,z:look.z+reach.z*.5}
    beam.dir=reach
    if(world.castRay(beam,far-.3,true)) return false
    probe.set(look,reach)
    probe.near=.5;probe.far=far+.25
    for(const group of scene.children) {
      if(!group.name.startsWith('Arena') || Math.hypot(group.position.x-look.x,group.position.z-look.z)>70) continue
      for(const mesh of group.children) if(mesh instanceof T.Mesh && !(mesh.material as T.Material).transparent && probe.intersectObject(mesh,false).length) return false
    }
    return true
  }
  /** Nah auf ein Gesicht, leicht von der Seite. */
  function close(who:Who,distance=1.5,angle=.42,rise=.05,fov=34,blend=0) {
    eyes(who,b)
    const yaw=who==='nami' || who==='momo'?hero.facing:(company.get(who)??company.get(`${who}*`))?.yaw??
      Math.atan2(hero.position.x-b.x,b.z-hero.position.z)
    const d=who==='momo'?distance*1.15:distance
    // Ist die gewünschte Seite verstellt: andere Seite, weiter herum, näher heran.
    for(const [s,wide,part] of [[side,1,1],[-side,1,1],[side,2.1,1],[-side,2.1,1],[side,.3,.8],[side,1,.62],[-side,1,.62]]) {
      const turn=yaw+s*angle*wide
      a.set(b.x+Math.sin(turn)*d*part,b.y+rise,b.z-Math.cos(turn)*d*part)
      if(open(a,b)) break
    }
    b.y-=.05
    return shoot(a,b,fov,blend)
  }
  /** Über die Schulter von `from` auf `to`. */
  function over(from:Who,to:Who,fov=38,blend=0) {
    eyes(from,a);eyes(to,b)
    dir.subVectors(b,a).setY(0)
    const d=dir.length()
    dir.normalize()
    // Namis Hut ist breit: weiter zurück, weiter zur Seite und etwas höher.
    const hat=from==='nami',back=hat?1.5:d<3.4?1.15:.9
    mid.copy(a).addScaledVector(dir,-back)
    const right=side*(hat?1.02:.62)
    mid.x+=-dir.z*right;mid.z+=dir.x*right
    if(!open(mid,b)) {mid.x+=dir.z*right*2;mid.z-=dir.x*right*2}
    mid.y+=(hat?.3:.17)+Math.max(0,b.y-a.y)*.1
    b.y-=.04
    if(!open(mid,b)) return close(to,1.7,.4,.1,38,blend)
    return shoot(mid,b,fov,blend)
  }
  /** Beide im Bild, quer zur Blickachse. */
  function duo(p:Who,q:Who,distance=3.5,rise=.12,fov=40,blend=0) {
    eyes(p,a);eyes(q,b)
    mid.addVectors(a,b).multiplyScalar(.5)
    dir.subVectors(b,a).setY(0)
    const width=dir.length()
    dir.normalize()
    const d=Math.max(distance,width*1.05)
    for(const [s,part] of [[side,1],[-side,1],[side,.72],[-side,.72]]) {
      a.set(mid.x-dir.z*s*d*part,mid.y+rise,mid.z+dir.x*s*d*part).addScaledVector(dir,-.3)
      if(open(a,mid)) break
    }
    mid.y-=.22
    return shoot(a,mid,fov,blend)
  }
  /** Totale: Nami klein vor `look`. */
  function wide(look:[number,number,number],distance=9,rise=3,fov=48,blend=0) {
    const dx=look[0]-hero.position.x,dz=look[2]-hero.position.z,d=Math.hypot(dx,dz)||1
    return cut([hero.position.x-dx/d*distance-dz/d*2,rise,hero.position.z-dz/d*distance+dx/d*2],look,fov,blend)
  }
  function frame(who:Who) {
    if(!auto || !present(who) || who==='stimme') return
    const partner=who==='nami' || who==='momo'?listener:'nami'
    const pair=present(partner) && partner!==who
    turns++
    if(turns===1 && pair) {
      const shot=duo(partner,who)
      dir.subVectors(shot.look,shot.eye).setLength(.5)
      drift(a.copy(shot.eye).add(dir).clone(),null,6,undefined,false)
      return
    }
    const shot=pair && turns%3!==0?over(partner,who):close(who,1.55+.2*(turns%2),.46-.16*(turns%2))
    dir.subVectors(shot.look,shot.eye).setLength(.22)
    drift(shot.eye.clone().add(dir),null,5,undefined,false)
  }

  // ---------- Zeit, Text, Wahl
  function* wait(seconds:number):Flow {
    let t=0
    while(t<seconds && !skipping) t+=yield
  }
  function* until(test:()=>boolean,limit=12):Flow {
    let t=0
    while(!test() && t<limit && !skipping) t+=yield
  }
  function quiet() {
    for(const f of company.values()) f.speaking=false
    hero.speaking=false
  }
  /** Ein Satz. Wartet auf E, Klick oder Tippen, mit `auto` auf die Lesezeit. */
  function* say(who:Who,text:string,o:Say={}):Flow {
    const f=company.get(who)??company.get(`${who}*`)
    if(f) {
      if(o.mood) f.mood=o.mood
      if(o.pose) f.pose=o.pose
    }
    if(skipping) return
    if(who!=='nami' && who!=='momo' && present(who)) listener=who
    if(o.to) listener=o.to
    if(who!==last && !o.still) frame(who)
    last=who
    listen(who)
    if(f) f.gaze=eyes(o.to??(who==='nami'?listener:'nami'),new T.Vector3())
    caption(talk,who,text)
    talk.classList.add('on')
    talk.classList.remove('full')
    const letters=line.textContent!.length,voice=speakers[who]?.pitch??160
    if(f) f.speaking=true
    if(who==='nami') hero.speaking=true
    advance=false
    let shown=0,t=0,tick=0
    while(!skipping) {
      const dt=yield
      t+=dt
      const before=shown
      shown=still.matches?letters:Math.min(letters,shown+dt*52)
      if(advance && shown<letters) {shown=letters;advance=false}
      line.style.setProperty('--shown',`${100*shown/letters}%`)
      tick-=dt
      if(shown<letters && tick<=0 && who!=='momo') {sound.blip(voice,speakers[who]?1:.6);tick=.085+.04*Math.random()}
      if(before<letters && shown>=letters) {
        talk.classList.add('full')
        if(f) f.speaking=false
        hero.speaking=false
      }
      if(shown>=letters && (advance || (o.auto && t>1.1+letters*.046))) break
    }
    advance=false
    if(f) f.speaking=false
    hero.speaking=false
  }
  /** Antwortwahl. Gibt die Nummer zurück; übersprungen gilt die erste. */
  function* ask(options:string[]):Flow<number> {
    if(skipping) return 0
    chosen=-1
    if(document.pointerLockElement) document.exitPointerLock()
    choices.replaceChildren(...options.map((text,i)=>{
      const button=document.createElement('button')
      button.innerHTML='<kbd></kbd><span></span>'
      button.querySelector('kbd')!.textContent=String(i+1)
      button.querySelector('span')!.textContent=text
      button.onclick=event=>{event.stopPropagation();chosen=i}
      return button
    }))
    choices.hidden=false
    if(auto) close('nami',1.7,.36,.02,36)
    choices.querySelector('button')!.focus({preventScroll:true})
    while(chosen<0 && !skipping) yield
    choices.hidden=true
    last=''
    return Math.max(0,chosen)
  }
  function clear() {talk.classList.remove('on');quiet()}
  function* fade(to:number,seconds=.6,color='#04060c'):Flow {
    shade.style.background=color
    const from=Number(shade.style.opacity||0)
    let t=0
    while(t<seconds && !skipping) {
      t+=yield
      shade.style.opacity=String(T.MathUtils.lerp(from,to,Math.min(1,t/seconds)))
    }
    shade.style.opacity=String(to)
  }
  /** Große Schrift: Akt, Ort oder Waffe. */
  function* title(small:string,large:string,seconds=3.4,tone='#ffdfa0'):Flow {
    if(skipping) return
    show(small,large,seconds,tone)
    yield* wait(seconds)
  }
  let cardTime=0
  function show(small:string,large:string,seconds=3.4,tone='#ffdfa0') {
    card.querySelector('small')!.textContent=small
    card.querySelector('strong')!.textContent=large
    card.style.setProperty('--tone',tone)
    card.classList.remove('on')
    void card.offsetWidth
    card.classList.add('on')
    cardTime=seconds
  }
  function mood(color:number,strength:number,dark=0,seconds=1.2) {
    const from={...stage.mood},c=new T.Color(from.color),goal=new T.Color(color),mix=new T.Color()
    if(from.strength<.02) c.copy(goal)
    tween(seconds,k=>{
      stage.mood.color=mix.copy(c).lerp(goal,k).getHex()
      stage.mood.strength=T.MathUtils.lerp(from.strength,strength,k)
      stage.mood.dark=T.MathUtils.lerp(from.dark,dark,k)
    })
  }
  function shake(amount:number) {if(!skipping && !still.matches) stage.shake=Math.max(stage.shake,amount)}

  // ---------- Ablauf
  function play(next:Scene,done?:()=>void,options:{skip?:boolean}={}) {
    if(flow) end(true)
    hush()
    hero.input.clear()
    if(hero.flying) hero.fly(false)
    stage.mode='cinematic'
    tale.filming=true
    skipping=false
    skippable=options.skip??true
    finished=done
    side=1;last='';turns=0;listener='nami';auto=true
    opened=now
    root.classList.add('on')
    skipButton.hidden=true
    document.body.classList.add('film')
    for(const f of company.values()) f.gaze=null
    flow=next(self)
  }
  function end(cut=false) {
    flow=null
    skipping=false
    for(const run of [...tweens]) run(99)
    tweens.clear()
    clear()
    choices.hidden=true
    skipButton.hidden=true
    root.classList.remove('on')
    shade.style.opacity='0'
    document.body.classList.remove('film')
    stage.shot=stage.pose=null
    stage.slow=1
    stage.mood.strength=stage.mood.dark=0
    hero.direct(null)
    hero.momo.mood='calm'
    stage.mode='free'
    tale.filming=false
    for(const name of Object.keys(heads)) delete heads[name]
    for(const name of [...company.keys()]) if(!residents.has(name)) leave(name)
    for(const f of company.values()) {f.settle();f.rest();f.gaze=null}
    const done=finished
    finished=undefined
    if(!cut) done?.()
  }
  function update(dt:number,t:number) {
    now=t
    if(flow && !skipping && skipButton.hidden && skippable && now-opened>1.2) skipButton.hidden=false
    for(const run of [...tweens]) if(run(dt)) tweens.delete(run)
    if(flow) {
      let result=flow.next(dt)
      // Überspringen: den Rest in einem Bild durchlaufen, damit alle Folgen eintreten.
      for(let i=0;skipping && flow && !result.done && i<4000;i++) result=flow.next(.2)
      if(result.done) end()
    }
    for(const f of company.values()) {
      const near=tale.filming || f.position.distanceToSquared(hero.position)<110**2
      f.root.visible=near && f.root.userData.hidden!==true
      f.update(dt,t)
    }
    if(cardTime>0 && (cardTime-=dt)<=0) card.classList.remove('on')
    if(barkTime>0) {
      if((barkTime-=dt)<=0) barkBox.classList.remove('on')
    } else if(barks.length && !flow && stage.mode!=='title') {
      const next=barks.shift()!
      caption(barkBox,next.who,next.text)
      barkBox.classList.add('on')
      barkTime=next.seconds
      sound.blip(speakers[next.who]?.pitch??160,1)
    }
    if(flow && barkTime>0) {barkTime=0;barkBox.classList.remove('on')}
  }
  function skip() {if(flow && skippable) skipping=true}

  // ---------- Eingaben. Während einer Szene gehört die ganze Fläche der Regie.
  function press() {if(flow) advance=true}
  addEventListener('keydown',e=>{
    if(!flow || stage.paused || e.repeat) return
    if(!choices.hidden) {
      const buttons=[...choices.querySelectorAll('button')],i=buttons.indexOf(document.activeElement as HTMLButtonElement)
      const digit=Number(e.key)-1
      if(buttons[digit]) chosen=digit
      else if(['ArrowDown','KeyS','ArrowRight'].includes(e.code)) buttons[(i+1)%buttons.length].focus()
      else if(['ArrowUp','KeyW','ArrowLeft'].includes(e.code)) buttons[(i+buttons.length-1)%buttons.length].focus()
      else if(['Enter','Space','KeyE'].includes(e.code)) chosen=Math.max(0,i)
      else return
    } else if(['Enter','Space','KeyE','KeyJ'].includes(e.code)) press()
    else if(e.code==='Escape' || e.code==='Tab') skip()
    else return
    e.preventDefault()
    e.stopImmediatePropagation()
  },true)
  root.addEventListener('pointerdown',e=>{
    if(!flow || (e.target as HTMLElement).closest('button')) return
    press()
  })
  skipButton.onclick=event=>{event.stopPropagation();skip()}
  skipButton.textContent=touch.matches?'Überspringen':'Überspringen  ·  Tab'

  const self={play,skip,press,update,actor,settle,leave,company,nami,place,anchor,eyes,
    shoot,cut,glide,drift,tween,close,over,duo,wide,wait,until,say,ask,clear,fade,title,show,mood,shake,
    /** Blende sofort setzen, z. B. für einen schwarzen Anfang. */
    black(value:number,color='#04060c'){shade.style.background=color;shade.style.opacity=String(value)},
    /** Automatische Einstellungen beim Sprecherwechsel an oder aus. */
    direct(on:boolean){auto=on;last='';turns=0},
    /** Seite der Blickachse für alle Einstellungen dieses Gesprächs. */
    axis(value:1|-1){side=value},
    get playing(){return !!flow},get skipping(){return skipping}}
  return self
}

import { playable, stage } from './contracts'
import { clamp } from './geometry'

/** Was die Steuerung selbst auslöst; alles andere geht über `commands.action` an game.ts. */
export type Host={jump():void,ride():void,readonly flying:boolean}
/** Gamepad nach Standardbelegung. Mit gehaltenem LT werden aus den vier Knöpfen die Fähigkeiten. */
const pads=['Space','KeyC','KeyJ','KeyK','KeyX','KeyE','','ShiftLeft','KeyM','Escape','ShiftLeft','Recenter',
  'KeyF','KeyH','WeaponBack','KeyT']
const layer:Record<number,string>={0:'Digit1',1:'Digit2',2:'Digit3',3:'Digit4',5:'KeyQ'}
// Diese öffnen etwas oder brauchen eine echte Geste. Sie lösen erst beim Loslassen aus.
const late=new Set(['KeyM','KeyE','KeyV','KeyF','Escape'])
const buttons='[data-action],[data-key],#fly,#full'

export function controls(canvas:HTMLCanvasElement,host:Host) {
  const keys=new Set<string>(),mouse=new Set<string>(),pad=new Set<string>()
  const fingers=new Map<number,string>()
  /** Blick ohne Grenzen. `pitch` bleibt zwischen Himmel (-90°) und Boden (90°); wer darüber hinaus dreht, steht kopf: `roll`.
   *  `swing` hält den Standort der Kamera fest, während der Blick über den Scheitel kippt. Beides klingt in player.ts ab. */
  const view={yaw:0,pitch:.16,roll:0,swing:0}
  const tune={look:1,invert:false}
  const stick={x:0,y:0,id:-1,fromX:0,fromY:0}
  const wheel={sum:0,last:0}
  let looking=-1,lookX=0,lookY=0,looked=99,thumb=false,fallback=false,sprint=false
  const commands={action:(_code:string):void=>{}}

  function down(code:string) {
    if(keys.has(code) || mouse.has(code) || pad.has(code)) return true
    for(const held of fingers.values()) if(held===code) return true
    return false
  }
  function clear() {
    keys.clear();mouse.clear();pad.clear();fingers.clear()
    looking=-1;sprint=false
    release()
  }
  let timer=0
  function message(text:string) {
    const output=document.querySelector('output')
    if(!output) return
    output.textContent=text
    clearTimeout(timer)
    timer=window.setTimeout(()=>{if(output.textContent===text) output.textContent=''},4000)
  }
  function fullscreen() {
    const root=document.documentElement
    if(!root.requestFullscreen) {message('Vollbild bietet dieser Browser nicht an.');return}
    const request=document.fullscreenElement?document.exitFullscreen():root.requestFullscreen().then(()=>{
      // Auf dem Handy quer halten; am PC gibt es die Sperre nicht.
      const orientation=screen.orientation as ScreenOrientation & {lock?:(to:string)=>Promise<void>}
      return matchMedia('(pointer:coarse)').matches?orientation?.lock?.('landscape').catch(()=>{}):undefined
    })
    request.catch(e=>{console.warn('Vollbild',e);message('Vollbild ist in diesem Fenster nicht verfügbar.')})
  }
  function look(x:number,y:number) {
    if(!x && !y) return
    // In Szenen und Menüs bleibt der Blick, wie er war. Sonst steht die Kamera danach irgendwo.
    if(stage.paused || stage.shot) return
    x*=tune.look;y*=tune.look*(tune.invert?-1:1)
    // Nach dem Bildschirm drehen, nicht nach der Welt: Auch kopfüber geht rechts nach rechts.
    const c=Math.cos(view.roll),s=Math.sin(view.roll)
    view.yaw+=x*c+y*s
    view.pitch+=y*c-x*s
    const top=Math.PI/2
    if(Math.abs(view.pitch)>top) {
      const sky=view.pitch<0
      view.pitch=(sky?-Math.PI:Math.PI)-view.pitch
      view.yaw+=Math.PI
      view.roll+=view.roll>0?-Math.PI:Math.PI
      if(sky) view.swing+=view.swing>0?-Math.PI:Math.PI
    }
    looked=0
  }
  function press(code:string) {
    if(!code || code==='KeyR') return
    if(code==='KeyV') return fullscreen()
    if(code==='KeyF') return host.ride()
    if(code==='Space' && playable()) return host.jump()
    if(code==='KeyC' && host.flying) return
    if(code==='Recenter') {looked=99;return}
    commands.action(code)
  }

  const typing=(e:Event)=>e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement
  addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]') || typing(e) || e.ctrlKey || e.altKey || e.metaKey) return
    // Ein fremder, fokussierter Knopf (Titel, Menü) behält Leertaste und Eingabe.
    if(e.target instanceof HTMLButtonElement && !e.target.matches(buttons) && (e.code==='Space' || e.code==='Enter')) return
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code)) e.preventDefault()
    if(e.repeat || keys.has(e.code)) return
    keys.add(e.code)
    press(e.code)
  })
  addEventListener('keyup',e=>{
    keys.delete(e.code)
    if(e.code==='Space' && e.target instanceof HTMLButtonElement && e.target.matches(buttons)) e.preventDefault()
  })
  addEventListener('blur',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) clear()})
  canvas.oncontextmenu=e=>e.preventDefault()

  // ---------- Maus ----------
  const clicks=['KeyJ','KeyX','KeyK']
  let drag=false,originX=0,originY=0
  // Browser melden bei gefangener Maus ab und zu einen einzelnen riesigen Sprung. Der riss die Kamera weg.
  let usual=0
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement!==canvas) return
    const far=Math.hypot(e.movementX,e.movementY),stray=far>140 && far>usual*5+60
    usual+=(far-usual)*(stray?.5:.3)
    if(!stray) look(e.movementX*.0026,e.movementY*.0023)
  })
  document.addEventListener('mouseup',e=>mouse.delete(clicks[e.button]))
  document.addEventListener('pointerlockchange',()=>{mouse.clear();usual=0})
  document.addEventListener('wheel',e=>{
    if(!playable() || host.flying || document.querySelector('dialog[open]') || (e.target!==canvas && document.pointerLockElement!==canvas)) return
    if(Math.sign(e.deltaY)!==Math.sign(wheel.sum)) wheel.sum=0
    wheel.sum+=e.deltaY*(e.deltaMode?30:1)
    if(Math.abs(wheel.sum)<40 || e.timeStamp-wheel.last<170) return
    press(wheel.sum>0?'KeyT':'WeaponBack')
    wheel.sum=0;wheel.last=e.timeStamp
  },{passive:true})
  function strike(button:number) {
    // Außerhalb des Spiels blättert ein Klick weiter.
    if(!playable()) return press('Space')
    const code=clicks[button]
    if(!code) return
    mouse.add(code)
    press(code)
  }

  // ---------- Finger ----------
  const plate=document.querySelector<HTMLElement>('#pad')
  const knob=document.createElement('i')
  if(plate) {
    plate.style.backgroundImage='none'
    Object.assign(knob.style,{position:'absolute',left:'50%',top:'50%',width:'44%',height:'44%',margin:'-22% 0 0 -22%',
      borderRadius:'50%',background:'radial-gradient(circle at 40% 32%,#fffc,#ffdfa066 70%)',boxShadow:'0 2px 9px #0006',pointerEvents:'none'})
    plate.replaceChildren(knob)
  }
  function steer(x:number,y:number) {
    if(!plate) return
    const radius=Math.max(40,plate.offsetWidth*.5)
    let dx=(x-stick.fromX)/radius,dy=(y-stick.fromY)/radius
    const far=Math.hypot(dx,dy)
    // Zieht der Daumen weiter, wandert der Mittelpunkt mit. Umkehren reagiert dadurch sofort.
    if(far>1.25) {
      stick.fromX+=dx*radius*(1-1.25/far);stick.fromY+=dy*radius*(1-1.25/far)
      dx*=1.25/far;dy*=1.25/far
    }
    const reach=Math.hypot(dx,dy),size=clamp((reach-.14)/.78,0,1)
    stick.x=reach?dx/reach*size:0
    stick.y=reach?-dy/reach*size:0
    const shown=Math.min(1,1/Math.max(reach,.001))
    knob.style.transform=`translate(${dx*shown*radius*.62}px,${dy*shown*radius*.62}px)`
  }
  function grab(e:PointerEvent) {
    if(!plate) return
    const box=plate.getBoundingClientRect()
    stick.id=e.pointerId
    stick.fromX=box.left+box.width/2
    stick.fromY=box.top+box.height/2
    const radius=box.width/2
    if(Math.hypot(e.clientX-stick.fromX,e.clientY-stick.fromY)>radius*.9) {
      const x=clamp(e.clientX,radius*.8,innerWidth*.5),y=clamp(e.clientY,radius,innerHeight-radius*.8)
      plate.style.transform=`translate(${x-stick.fromX}px,${y-stick.fromY}px)`
      stick.fromX=x;stick.fromY=y
    }
    plate.classList.add('held')
    thumb=true
    steer(e.clientX,e.clientY)
  }
  function release() {
    stick.x=stick.y=0
    stick.id=-1
    knob.style.transform=''
    if(plate) {plate.style.transform='';plate.classList.remove('held')}
  }
  const codeOf=(button:HTMLElement)=>button.dataset.key ?? button.dataset.action ?? (button.id==='fly'?'KeyF':'KeyV')
  const buttonAt=(target:EventTarget|null)=>target instanceof Element?target.closest<HTMLElement>(buttons):null
  const waiting=new Map<number,HTMLElement>()
  let served=0
  document.addEventListener('pointerdown',e=>{
    thumb=e.pointerType!=='mouse' && (thumb || e.pointerType==='touch')
    if(e.pointerType==='mouse') thumb=false
    const button=buttonAt(e.target)
    if(button) {
      if(e.pointerType==='mouse' && e.button) return
      const code=codeOf(button)
      served=e.timeStamp
      if(late.has(code) && !button.dataset.key) {waiting.set(e.pointerId,button);return}
      button.classList.add('held')
      waiting.set(e.pointerId,button)
      fingers.set(e.pointerId,code)
      press(code)
      return
    }
    if(e.target===plate) {
      e.preventDefault()
      grab(e)
      return
    }
    if(e.target!==canvas) return
    if(e.pointerType==='mouse') {
      if(document.pointerLockElement || fallback) {strike(e.button);if(document.pointerLockElement) return}
      drag=false
      originX=e.clientX;originY=e.clientY
      canvas.setPointerCapture(e.pointerId)
      return
    }
    if(!playable()) {press('Space');return}
    const box=plate?.getBoundingClientRect()
    if(stick.id<0 && plate?.offsetWidth && box && e.clientX<innerWidth*.47 && e.clientY>innerHeight*.34) grab(e)
    else if(looking<0) {looking=e.pointerId;lookX=e.clientX;lookY=e.clientY}
  })
  document.addEventListener('pointermove',e=>{
    if(e.pointerId===stick.id) steer(e.clientX,e.clientY)
    else if(e.pointerId===looking) {
      const scale=4.2/Math.max(360,Math.min(innerWidth,innerHeight)*1.15)
      look((e.clientX-lookX)*scale,(e.clientY-lookY)*scale*.8)
      lookX=e.clientX;lookY=e.clientY
    } else if(e.pointerType==='mouse' && !document.pointerLockElement && canvas.hasPointerCapture(e.pointerId)) {
      const dx=e.clientX-originX,dy=e.clientY-originY
      if(drag || Math.hypot(dx,dy)>3) {
        drag=true
        look(dx*.003,dy*.0026)
        originX=e.clientX;originY=e.clientY
      }
    }
  })
  function lift(e:PointerEvent) {
    fingers.delete(e.pointerId)
    if(e.pointerId===stick.id) release()
    if(e.pointerId===looking) looking=-1
    const button=waiting.get(e.pointerId)
    if(button) {
      waiting.delete(e.pointerId)
      button.classList.remove('held')
      served=e.timeStamp
      const code=codeOf(button)
      if(e.type==='pointerup' && late.has(code) && !button.dataset.key &&
        button.contains(document.elementFromPoint(e.clientX,e.clientY))) press(code)
      button.blur()
      return
    }
    if(e.type==='pointerup' && e.pointerType==='mouse' && e.button===0 && e.target===canvas && !drag && !document.pointerLockElement && playable()) {
      const lock=canvas.requestPointerLock() as Promise<void>|undefined
      lock?.then(()=>{fallback=false}).catch(()=>{
        // Ohne Mausfang (eingebettetes Fenster): Ziehen dreht die Kamera, Klicken schlägt.
        if(!fallback) message('Maus ziehen: umsehen. Klicken: angreifen.')
        fallback=true
      })
    }
  }
  document.addEventListener('pointerup',lift)
  document.addEventListener('pointercancel',lift)
  // Tastatur, Vorlesehilfen und Tests klicken ohne Zeiger.
  document.addEventListener('click',e=>{
    const button=buttonAt(e.target)
    if(button && e.timeStamp-served>700) press(codeOf(button))
  })
  // iOS vergrößert sonst bei zwei schnellen Fingern das Bild.
  document.addEventListener('gesturestart',e=>e.preventDefault())

  // ---------- Gamepad ----------
  const held=new Map<number,string>()
  function gamepad(dt:number) {
    const device=navigator.getGamepads?.().find(q=>q?.mapping==='standard')
    if(!device) {if(held.size) {held.clear();pad.clear()}return {x:0,y:0}}
    const shift=device.buttons[6]?.pressed
    for(let i=0;i<pads.length;i++) {
      const on=device.buttons[i]?.pressed || (i===7 && device.buttons[7]?.value>.4)
      if(on && !held.has(i)) {
        const code=(shift && !host.flying && layer[i]) || pads[i]
        held.set(i,code)
        if(code==='ShiftLeft' && i===10) sprint=!sprint
        else if(code) {pad.add(code);if(code!=='ShiftLeft') press(code)}
        thumb=false
      } else if(!on && held.has(i)) {pad.delete(held.get(i)!);held.delete(i)}
    }
    if(shift && host.flying) pad.add('KeyC')
    else if(!held.has(1)) pad.delete('KeyC')
    const axis=(i:number)=>{const v=device.axes[i]??0;return Math.sign(v)*Math.max(0,Math.abs(v)-.14)/.86}
    const x=axis(2),y=axis(3)
    // Kleine Ausschläge zielen fein, große drehen schnell.
    look(x*Math.abs(x)*dt*3.3,y*Math.abs(y)*dt*2.4)
    return {x:axis(0),y:-axis(1)}
  }

  const out={forward:0,right:0,rise:0,fast:false,hop:false,heavy:false,guard:false,
    /** Sekunden seit dem letzten eigenen Kamerablick. */
    looked:0,
    /** Touch oder Gamepad: Kamera darf mitlenken. */
    loose:false}
  function read(dt:number) {
    looked+=dt
    const g=gamepad(dt)
    look((Number(down('ArrowRight'))-Number(down('ArrowLeft')))*dt*1.9,(Number(down('ArrowDown'))-Number(down('ArrowUp')))*dt*1.4)
    const free=playable()
    out.looked=looked
    out.loose=thumb || Math.hypot(g.x,g.y)>.1
    out.forward=free?clamp(Number(down('KeyW'))-Number(down('KeyS'))+stick.y+g.y,-1,1):0
    out.right=free?clamp(Number(down('KeyD'))-Number(down('KeyA'))+stick.x+g.x,-1,1):0
    out.rise=free?Number(down('Space'))-Number(down('KeyC')):0
    if(!out.forward && !out.right) sprint=false
    out.fast=free && (down('ShiftLeft') || down('ShiftRight') || sprint || Math.hypot(stick.x,stick.y)>.94)
    out.hop=free && down('Space')
    out.heavy=free && down('KeyK')
    out.guard=free && down('KeyX')
    return out
  }
  return {view,commands,clear,read,tune,/** Zuletzt gelesene Eingabe. */state:out}
}

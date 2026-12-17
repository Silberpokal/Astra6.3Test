import { clamp } from './geometry'

export function controls(canvas:HTMLCanvasElement,fly:()=>void) {
  const pressed=new Set<string>()
  const held=(code:string)=>Number(pressed.has(code))
  const view={yaw:0,pitch:.084}
  const stick={x:0,y:0}
  const heldButtons=new Set<number>()
  function clear(){pressed.clear();stick.x=stick.y=0}
  const commands={action:(code:string):void=>{throw new Error(`Steuerung noch nicht bereit: ${code}`)}}
  const panel=document.querySelector('dialog')!
  const error=(e:Error,info:string)=>{
    console.warn(info,e)
    const message=document.querySelector('output')!
    message.textContent=info
    setTimeout(()=>message.textContent='',4000)
  }
  function fullscreen() {
    const request=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
    request.catch(e=>error(e,'Vollbild ist in diesem Fenster nicht verfügbar.'))
  }
  function look(x:number,y:number) {
    view.yaw+=x*.003
    view.pitch=clamp(view.pitch+y*.0026,-.64,1.24)
  }
  addEventListener('keydown',e=>{
    if(panel.open) return
    if(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.ctrlKey || e.altKey || e.metaKey) return
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault()
    pressed.add(e.code)
    if(e.repeat) return
    if(e.code==='KeyF') fly()
    if(e.code==='KeyV') fullscreen()
    if(e.code!=='Space' || !document.body.classList.contains('air')) commands.action(e.code)
  })
  addEventListener('keyup',e=>pressed.delete(e.code))
  addEventListener('blur',clear)
  canvas.oncontextmenu=e=>e.preventDefault()
  let drag=false,originX=0,originY=0
  canvas.onpointerdown=e=>{
    if(document.pointerLockElement) {commands.action(e.button===2?'KeyK':'KeyJ');return}
    drag=false
    originX=e.clientX;originY=e.clientY
    canvas.setPointerCapture(e.pointerId)
  }
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement===canvas) look(e.movementX,e.movementY)
  })
  canvas.onpointermove=e=>{
    if(!document.pointerLockElement && canvas.hasPointerCapture(e.pointerId)){
      const dx=e.clientX-originX,dy=e.clientY-originY
      if(Math.hypot(dx,dy)>2 || drag) {
        drag=true;look(dx,dy)
        originX=e.clientX;originY=e.clientY
      }
    }
  }
  canvas.onpointerup=e=>{
    if(!drag && e.pointerType==='mouse' && !document.pointerLockElement) {
      canvas.requestPointerLock().catch(e=>error(e,'Mausfang nicht verfügbar. Zum Umsehen die Maus ziehen.'))
    }
  }
  document.querySelector<HTMLButtonElement>('#fly')!.onclick=fly
  document.querySelector<HTMLButtonElement>('#full')!.onclick=fullscreen
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-action]'))
    button.onclick=()=>commands.action(button.dataset.action!)
  const pad=document.querySelector<HTMLElement>('#pad')!
  pad.onpointerdown=e=>pad.setPointerCapture(e.pointerId)
  pad.onpointermove=e=>{
    if(!pad.hasPointerCapture(e.pointerId)) return
    const rect=pad.getBoundingClientRect()
    stick.x=clamp((e.clientX-rect.left)/rect.width*2-1,-1,1)
    stick.y=clamp(1-(e.clientY-rect.top)/rect.height*2,-1,1)
  }
  pad.onlostpointercapture=()=>stick.x=stick.y=0
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-key]')){
    const key=button.dataset.key!
    button.onpointerdown=e=>{button.setPointerCapture(e.pointerId); pressed.add(key)}
    button.onlostpointercapture=()=>pressed.delete(key)
  }
  return {view,commands,clear,read(dt:number){
    const pad=navigator.getGamepads?.().find(p=>p?.mapping==='standard')
    const axis=(i:number)=>{
      const v=pad?.axes[i]??0
      return Math.sign(v)*Math.max(0,Math.abs(v)-.15)/.85
    }
    const button=(i:number)=>Number(pad?.buttons[i]?.pressed??false)
    for(const [i,code] of ['KeyF','Space','KeyJ','KeyK','KeyQ','','','', 'KeyM','KeyE','KeyH'].entries()){
      if(!code) continue
      if(button(i) && !heldButtons.has(i)){
        if(!i) fly()
        else commands.action(code)
      }
      if(button(i)) heldButtons.add(i)
      else heldButtons.delete(i)
    }
    look((held('ArrowRight')-held('ArrowLeft')+axis(2))*dt*620,(held('ArrowDown')-held('ArrowUp')+axis(3))*dt*590)
    return {
      forward:held('KeyW')-held('KeyS')+stick.y-axis(1),right:held('KeyD')-held('KeyA')+stick.x+axis(0),
      rise:clamp(held('Space')-held('KeyC')+button(7)-button(6),-1,1),
      fast:held('ShiftLeft') || held('ShiftRight') || button(5) || Math.hypot(stick.x,stick.y)>.86
    }
  }}
}

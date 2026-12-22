// Eingabe und kleine Anzeige des Trainings. Eigenes Element, eigener Stil; alles Wichtige steht in der Welt.
export type Action='light'|'heavy'|'parry'|'dodge'|'jump'|'left'|'right'
export const tones:Record<Action,number>={light:0xffc354,heavy:0xff7043,parry:0x6fd0ff,dodge:0x62f5bf,jump:0xff9be4,left:0xe9ddff,right:0xe9ddff}
const codes:Record<string,Action>={KeyJ:'light',KeyK:'heavy',KeyX:'parry',KeyC:'dodge',Space:'jump',Enter:'light',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'}
const buttons:Action[]=['jump','dodge','light','heavy','parry']
const caps:Record<'keys'|'pad',Record<Action,string>>={
  keys:{light:'J',heavy:'K',parry:'X',dodge:'C',jump:'Leertaste',left:'A',right:'D'},
  pad:{light:'X',heavy:'Y',parry:'LB',dodge:'B',jump:'A',left:'◀',right:'▶'}
}
export type Hint=[action:Action,word:string]

const css=`
#dojo{position:fixed;inset:0;pointer-events:none;user-select:none;color:#fff8e6;font:15px system-ui,sans-serif;
  text-shadow:0 1px 3px #071525,0 2px 10px #071525;--edge:clamp(14px,3vw,44px);touch-action:none}
#dojo-light{position:fixed;inset:0;pointer-events:none;mix-blend-mode:multiply;background:#fff;opacity:0;transition:none}
#dojo .veil{position:absolute;inset:0;background:#0b0f1c;opacity:0}
#dojo .bars::before,#dojo .bars::after{content:"";position:absolute;left:0;right:0;height:0;background:#070a12;transition:height .5s}
#dojo .bars::before{top:0}#dojo .bars::after{bottom:0}
#dojo.film .bars::before,#dojo.film .bars::after{height:7.5vh}
#dojo .speech{position:absolute;left:50%;bottom:calc(max(env(safe-area-inset-bottom),var(--edge)) + 86px);transform:translateX(-50%);
  width:min(680px,86vw);text-align:center;font:clamp(17px,1.5vw,25px)/1.35 Georgia,serif;opacity:0;transition:opacity .25s}
#dojo .speech.on{opacity:1}
#dojo .speech b{display:block;font:650 11px system-ui;letter-spacing:.3em;text-transform:uppercase;color:#ffdfa0;margin-bottom:3px}
#dojo .row{position:absolute;left:50%;bottom:max(env(safe-area-inset-bottom),var(--edge));transform:translateX(-50%);display:flex;gap:18px;align-items:center;white-space:nowrap}
#dojo .row span{display:flex;gap:8px;align-items:center;font-weight:550}
#dojo kbd{display:inline-grid;place-content:center;min-width:30px;height:30px;padding:0 8px;border-radius:8px;font:700 14px system-ui;
  border:2px solid var(--tone,#fff9);background:#0d1a2ccc;color:#fff;text-shadow:none;transition:background .08s,color .08s}
#dojo .down kbd,#dojo kbd.down{background:var(--tone,#fff);color:#14202e}
#dojo .beads{position:absolute;left:50%;top:max(env(safe-area-inset-top),var(--edge));transform:translateX(-50%);display:flex;gap:9px;flex-wrap:wrap;justify-content:center;max-width:70vw}
#dojo .beads i{width:11px;height:11px;border:1.5px solid #ffdfa0aa;border-radius:50%;box-sizing:border-box;transition:background .12s,transform .12s}
#dojo .beads i.on{background:#ffdfa0;border-color:#ffdfa0}
#dojo .beads i.best{background:#8ff5d0;border-color:#8ff5d0;box-shadow:0 0 9px #8ff5d0;transform:scale(1.2)}
#dojo .beads i.bad{background:#c8424a;border-color:#c8424a;transform:scale(.8)}
#dojo .ask{position:absolute;left:50%;bottom:calc(max(env(safe-area-inset-bottom),var(--edge)) + 60px);transform:translateX(-50%);pointer-events:auto;cursor:pointer;
  border:1px solid #ffdfa0;border-radius:40px;background:#0c202ced;color:#ffdfa0;font:inherit;padding:.72em 1.4em;display:flex;gap:.7em;align-items:center;white-space:nowrap}
#dojo .ask small{color:#d9cfb6;font-size:12px}
#dojo .touch{position:absolute;right:max(env(safe-area-inset-right),var(--edge));bottom:max(env(safe-area-inset-bottom),var(--edge));display:none;gap:12px;pointer-events:none;align-items:flex-end}
#dojo .touch.left{right:auto;left:max(env(safe-area-inset-left),var(--edge))}
#dojo .touch button,#dojo .leave{pointer-events:auto;touch-action:none;width:72px;height:72px;border-radius:50%;border:2.5px solid var(--tone);background:#0d1a2cc4;color:#fff;font:650 13px system-ui;text-shadow:none;padding:0}
#dojo .touch button.down{background:var(--tone);color:#14202e}
#dojo .leave{position:absolute;display:none;top:max(env(safe-area-inset-top),var(--edge));right:max(env(safe-area-inset-right),var(--edge));width:46px;height:46px;border:1px solid #ffeecc88;font-size:20px}
#dojo.finger .touch{display:flex}#dojo.finger .row{display:none}#dojo.finger.busy .leave{display:block}
#dojo.finger .speech{bottom:calc(max(env(safe-area-inset-bottom),var(--edge)) + 92px);width:min(560px,74vw)}
#dojo [hidden]{display:none!important}
body.training main>*:not(canvas){visibility:hidden}
@media(max-height:470px){#dojo .speech{font-size:16px}#dojo.finger .speech{bottom:22px;width:46vw}}
`

export function panel() {
  const style=document.createElement('style')
  style.textContent=css
  document.head.append(style)
  const root=document.createElement('div')
  root.id='dojo'
  // Eigenes Element vor dem Rest: Innerhalb von #dojo würde das Licht nur mit sich selbst multipliziert.
  const tint=document.createElement('div')
  tint.id='dojo-light'
  document.body.append(tint,root)
  function node(name:string,tag='div') {
    const e=document.createElement(tag)
    e.className=name
    root.append(e)
    return e
  }
  const veil=node('veil')
  node('bars')
  const beads=node('beads'),speech=node('speech'),row=node('row')
  const who=document.createElement('b'),line=document.createElement('span')
  speech.append(who,line)
  const ask=node('ask','button') as HTMLButtonElement
  const pads=[node('touch left'),node('touch')]
  const leave=node('leave','button') as HTMLButtonElement
  leave.textContent='×'
  leave.setAttribute('aria-label','Training beenden')
  ask.hidden=true

  const queue:Action[]=[],down=new Set<Action>(),padDown=new Set<number>()
  let active=false,device:'keys'|'pad'|'finger'=matchMedia('(pointer:coarse)').matches?'finger':'keys'
  let hints:Hint[]=[],quit=()=>{},drag:{id:number,x:number,tilt:number}|null=null,mouse=0,speaking=0
  let asked=()=>{}
  const hex=(n:number)=>`#${n.toString(16).padStart(6,'0')}`
  function use(next:typeof device) {
    if(device===next) return
    device=next
    layout()
  }
  function press(a:Action) {
    if(!down.has(a)) queue.push(a)
    down.add(a)
    show(a)
  }
  function release(a:Action) {down.delete(a);show(a)}
  function show(a:Action) {
    for(const e of root.querySelectorAll(`[data-a=${a}]`)) e.classList.toggle('down',down.has(a))
  }
  function layout() {
    root.classList.toggle('finger',device==='finger')
    row.replaceChildren();pads[0].replaceChildren();pads[1].replaceChildren()
    const names=caps[device==='pad'?'pad':'keys']
    for(const [a,word] of hints) {
      const chip=document.createElement('span'),key=document.createElement('kbd')
      key.textContent=names[a]
      chip.dataset.a=a
      chip.style.setProperty('--tone',hex(tones[a]))
      chip.append(key,word)
      row.append(chip)
      const button=document.createElement('button')
      button.textContent=a==='left'?'◀':a==='right'?'▶':word
      button.dataset.a=a
      button.style.setProperty('--tone',hex(tones[a]))
      button.onpointerdown=e=>{e.preventDefault();e.stopPropagation();button.setPointerCapture(e.pointerId);press(a)}
      button.onlostpointercapture=()=>release(a)
      pads[a==='left'?0:hints.some(h=>h[0]==='left') || a!==hints[0][0] || hints.length<2?1:0].append(button)
    }
  }
  // Während des Trainings gehören Tasten und Zeiger nur dem Training; danach sofort wieder dem Spiel.
  const catching=(e:Event)=>{e.stopImmediatePropagation();if(e.cancelable) e.preventDefault()}
  addEventListener('keydown',e=>{
    if(!active || e.code==='KeyV' || e.ctrlKey || e.metaKey || e.altKey) return
    catching(e)
    if(e.repeat) return
    use('keys')
    if(e.code==='Escape' || e.code==='KeyE') {quit();return}
    const a=codes[e.code]
    if(a) press(a)
  },true)
  addEventListener('keyup',e=>{
    const a=codes[e.code]
    if(a) release(a)
  },true)
  const own=(e:Event)=>e.target instanceof Element && !!e.target.closest('#dojo button')
  addEventListener('pointerdown',e=>{
    if(!active) return
    if(e.pointerType==='touch') use('finger')
    else use('keys')
    if(own(e)) return
    catching(e)
    if(e.pointerType==='mouse') press((['light','parry','heavy'] as const)[e.button]??'light')
    else {
      drag={id:e.pointerId,x:e.clientX,tilt:0}
      if(hints.length===1) press(hints[0][0])
    }
  },true)
  addEventListener('pointermove',e=>{
    if(!active) return
    if(drag?.id===e.pointerId) drag.tilt=Math.max(-1,Math.min(1,(e.clientX-drag.x)/Math.min(130,innerWidth*.18)))
    else if(e.pointerType==='mouse' && document.pointerLockElement) mouse=Math.max(-1,Math.min(1,mouse+e.movementX*.011))
    if(!own(e)) catching(e)
  },true)
  function lift(e:PointerEvent) {
    if(!active) return
    if(e.pointerType==='mouse') for(const a of ['light','parry','heavy'] as const) release(a)
    if(drag?.id===e.pointerId) {
      drag=null
      if(hints.length===1) release(hints[0][0])
    }
    if(!own(e)) catching(e)
  }
  addEventListener('pointerup',lift,true)
  addEventListener('pointercancel',lift,true)
  addEventListener('wheel',e=>{if(active) e.stopImmediatePropagation()},true)
  addEventListener('contextmenu',e=>{if(active) e.preventDefault()},true)
  addEventListener('blur',()=>{for(const a of [...down]) release(a)})
  // Esc löst den Mausfang, ohne dass die Seite die Taste sieht.
  document.addEventListener('pointerlockchange',()=>{if(active && !document.pointerLockElement && document.hasFocus()) quit()})
  leave.onclick=()=>quit()
  ask.onclick=()=>asked()

  function gamepad() {
    const pad=navigator.getGamepads?.().find(p=>p?.mapping==='standard')
    if(!pad) return 0
    buttons.forEach((a,i)=>{
      const on=pad.buttons[i].pressed
      if(on===padDown.has(i)) return
      if(on) {padDown.add(i);use('pad');if(active) press(a)}
      else {padDown.delete(i);release(a)}
    })
    for(const [i,a] of [[14,'left'],[15,'right']] as const) {
      const on=pad.buttons[i]?.pressed ?? false
      if(on===padDown.has(i)) continue
      if(on) {padDown.add(i);use('pad');if(active) press(a)} else {padDown.delete(i);release(a)}
    }
    if(active && (pad.buttons[9]?.pressed || pad.buttons[5]?.pressed) && !padDown.has(99)) {padDown.add(99);quit()}
    if(!pad.buttons[9]?.pressed && !pad.buttons[5]?.pressed) padDown.delete(99)
    const x=pad.axes[0]??0
    return Math.sign(x)*Math.max(0,Math.abs(x)-.15)/.85
  }
  return {
    root,
    get active(){return active},
    /** Tasten übernehmen; `stop` wird bei Esc, E und dem Kreuz gerufen. */
    grab(stop:()=>void) {quit=stop;active=true;queue.length=0;down.clear();padDown.add(99);root.classList.add('busy');document.body.classList.add('training')},
    free() {
      active=false;queue.length=0;down.clear();drag=null;mouse=0
      root.classList.remove('busy','film');document.body.classList.remove('training')
      this.hints();this.beads(0);this.day(0xffffff,0);this.fade(0);this.hush()
    },
    /** Nächste Taste, die seit dem letzten Bild gedrückt wurde. */
    take():Action|undefined {return queue.shift()},
    clear() {queue.length=0;mouse=0},
    held:(a:Action)=>down.has(a),
    get anyHeld(){return down.size>0},
    poll:gamepad,
    /** Seitliche Neigung −1..1 aus Tasten, Stick, Maus oder Fingerzug. */
    axis(stick:number) {
      return Math.max(-1,Math.min(1,Number(down.has('right'))-Number(down.has('left'))+stick+(drag?.tilt??0)+mouse))
    },
    hints(...next:Hint[]) {
      hints=next
      layout()
    },
    beads(total:number) {beads.replaceChildren(...Array.from({length:total},()=>document.createElement('i')))},
    bead(i:number,kind:'on'|'best'|'bad'|'') {const e=beads.children[i];if(e) e.className=kind},
    say(text:string,speaker='Sora',seconds=2.2+text.length*.032) {
      who.textContent=speaker;line.textContent=text
      speech.classList.add('on')
      speaking=seconds
    },
    hush() {speech.classList.remove('on');speaking=0},
    /** Tageslicht als Farbschleier über dem Bild: Morgen, Mittag, Abend, Nacht. */
    day(color:number,strength:number) {tint.style.background=`radial-gradient(ellipse at 50% 38%,color-mix(in srgb,${hex(color)} 62%,#fff),${hex(color)} 78%)`;tint.style.opacity=String(strength)},
    fade(k:number) {veil.style.opacity=String(k)},
    film(on:boolean) {root.classList.toggle('film',on)},
    prompt(text:string,detail:string,act:()=>void) {
      const key=device==='pad'?'RB':'E',content=device==='finger'?text:`${key}   ·   ${text}`
      if(ask.hidden || ask.dataset.text!==content+detail) {
        const note=document.createElement('small')
        note.textContent=detail
        ask.replaceChildren(content,...(detail?[note]:[]))
        ask.dataset.text=content+detail
      }
      ask.hidden=false
      asked=act
    },
    quiet() {ask.hidden=true},
    tick(dt:number) {if(speaking>0 && (speaking-=dt)<=0) speech.classList.remove('on')}
  }
}
export type Panel=ReturnType<typeof panel>

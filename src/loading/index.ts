import type { Setup } from './play'
import tips from './tips'

// Ladebildschirm auf der Seite des Spiels: startet das Vorspiel in einem eigenen Faden, meldet echten Fortschritt
// und räumt erst ab, wenn das Spiel wirklich steht.

const box=document.querySelector<HTMLElement>('#loading')!,canvas=box.querySelector('canvas')!
const params=new URLSearchParams(location.search),memory='kazehana.vorspiel'
// Prüfläufe (?debug) brauchen die Rechenzeit selbst. Mit &vorspiel läuft es auch dort.
const rate=params.has('debug') && !params.has('vorspiel')?1:60
const size=():[number,number]=>{
  const k=Math.min(devicePixelRatio||1,1.6,1920/Math.max(innerWidth,1))
  return [Math.max(2,Math.round(innerWidth*k)),Math.max(2,Math.round(innerHeight*k))]
}
let last=''
try {last=localStorage.getItem(memory)??''} catch {/* gesperrt */}
const setup:Setup={seed:Math.floor(Math.random()*2**31),last,tips,still:matchMedia('(prefers-reduced-motion:reduce)').matches}

let send:(note:{size:[number,number]}|{progress:number}|{poke:[number,number]})=>void=()=>{}
let done=0,shut=false,resolve=()=>{}
const over=new Promise<void>(r=>{resolve=r})
function leave() {
  if(shut) return
  shut=true
  removeEventListener('resize',fit)
  box.remove()
  resolve()
}
const fit=()=>send({size:size()})
const heard=(word:string)=>{
  if(word==='over') leave()
  else try {localStorage.setItem(memory,word)} catch {/* gesperrt */}
}
try {
  const paper=canvas.transferControlToOffscreen(),[width,height]=size()
  const worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
  worker.onmessage=e=>{heard(e.data as string);if(shut) worker.terminate()}
  worker.onerror=e=>{console.warn('Vorspiel',e.message);box.classList.add('plain')}
  worker.postMessage({canvas:paper,setup,width,height,rate},[paper])
  send=note=>worker.postMessage(note)
} catch(error) {
  // Ohne eigenen Faden bleibt der schlichte Balken aus der Seite.
  console.warn('Vorspiel',error)
  box.classList.add('plain')
}
addEventListener('resize',fit)
box.addEventListener('pointerdown',e=>send({poke:[e.clientX/innerWidth,e.clientY/innerHeight]}))

export const loading={
  /** Solange true, deckt der Ladebildschirm das Spiel zu. */
  get open(){return !shut},
  get value(){return done},
  /** Anteil 0..1. Geht nie zurück. */
  progress(k:number) {
    if(k<=done) return
    done=Math.min(1,k)
    box.setAttribute('aria-valuenow',String(Math.round(done*100)))
    box.style.setProperty('--work',String(done))
    send({progress:done})
  },
  /** Schritt melden und dem Browser ein Bild gönnen, damit der Balken wirklich weiterläuft. */
  async step(k:number) {
    this.progress(k)
    await new Promise<void>(next=>{const {port1,port2}=new MessageChannel();port1.onmessage=()=>{port1.close();next()};port2.postMessage(0)})
  },
  /** Alles steht: Vorspiel zu Ende spielen und den Blick freigeben. */
  finish() {
    this.progress(1)
    if(box.classList.contains('plain')) leave()
    // Falls der Faden hängt, öffnet sich das Spiel trotzdem.
    else setTimeout(leave,rate<30?0:8000)
    return over
  },
  fail(text:string) {
    const note=document.createElement('p')
    note.textContent=text
    box.append(note)
  }
}

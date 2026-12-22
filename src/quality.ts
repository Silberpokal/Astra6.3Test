import type * as T from 'three/webgpu'
import { type effects, exposure, type Look, saturation } from './effects'
import { haze, type sky } from './sky'
import { stage } from './contracts'

type Profile={name:string,pixels:number,density:number,shadow:number,reach:number,interval:number,mirror:number,water:number,particles:number,look:Look}
const base:Look={clouds:.3,steps:13,taps:2,occlusion:0,shafts:false,rays:false,focus:false,lens:false,rush:false,careful:false}
const profiles:Profile[]=[
  // Ältere Handys
  {name:'Sparsam',pixels:520000,density:.2,shadow:512,reach:34,interval:3,mirror:.2,water:0,particles:.22,look:base},
  // Handys und einfache Laptops
  {name:'Niedrig',pixels:820000,density:.34,shadow:1024,reach:44,interval:2,mirror:.22,water:0,particles:.35,
    look:{...base,clouds:.32,steps:17,shafts:true}},
  {name:'Mittel',pixels:1300000,density:.56,shadow:1024,reach:52,interval:1,mirror:.26,water:1,particles:.6,
    look:{...base,clouds:.38,steps:22,taps:3,occlusion:6,shafts:true,lens:true,careful:true}},
  {name:'Hoch',pixels:2000000,density:.82,shadow:2048,reach:64,interval:1,mirror:.34,water:2,particles:.85,
    look:{clouds:.45,steps:28,taps:3,occlusion:8,shafts:true,rays:false,focus:true,lens:true,rush:true,careful:true}},
  {name:'Ultra',pixels:3000000,density:1,shadow:3072,reach:76,interval:1,mirror:.46,water:2,particles:1,
    look:{clouds:.5,steps:38,taps:4,occlusion:12,shafts:true,rays:true,focus:true,lens:true,rush:true,careful:true}}
]
/** Feinstufen der Auflösung. Sie fangen kurze Lasten ab, bevor eine ganze Stufe fällt. */
const scales=[1,.86,.74]

function startLevel(gpu:boolean) {
  const touch=matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0 && Math.min(screen.width,screen.height)<900
  const memory=(navigator as {deviceMemory?:number}).deviceMemory??4,cores=navigator.hardwareConcurrency??4
  if(touch) {
    const small=Math.min(screen.width,screen.height)<560
    const strong=gpu && cores>=8 && memory>=6
    return small?(strong?1:0):(strong?2:1)
  }
  return gpu?(cores>=8?3:2):2
}

export function quality(renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,light:ReturnType<typeof sky>,
  post:ReturnType<typeof effects>,vegetation:(density:number)=>void) {
  const select=document.querySelector('select')!
  const choices=['Automatisch',...profiles.map(p=>p.name)]
  for(const name of choices) select.add(new Option(name))
  const initial=startLevel(post.gpu)
  let level=initial,scale=0,warmup=2
  const state={fps:0,choice:choices[0],profile:profiles[initial].name,scale:1}
  function resize() {
    const p=profiles[level],ratio=Math.sqrt(p.pixels/(innerWidth*innerHeight))
    state.scale=scales[scale]
    renderer.setPixelRatio(Math.min(devicePixelRatio,ratio)*scales[scale])
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    settle()
  }
  function apply(next:number,fine=0) {
    const p=profiles[next],same=next===level && ready
    // Die Schattenkarte behält ihre Größe vom Start. Wer sie im Spiel ändert, gibt eine Textur frei, die noch gebunden
    // ist: „Destroyed texture ShadowDepthTexture“ auf WebGPU, „deleted object“ auf WebGL 2, dazu fehlende Bilder.
    if(!ready) light.key.shadow.mapSize.setScalar(p.shadow)
    level=next
    scale=fine
    ready=true
    state.profile=p.name
    if(!same) {
      light.reach({size:p.reach,interval:p.interval})
      light.particles(p.particles)
      light.water.detail(p.water)
      light.water.mirror.resolutionScale=p.mirror
      vegetation(p.density)
      post.compose({...p.look,rays:p.look.rays && post.gpu})
      select.title=`Grafik: ${p.name} · ${post.gpu?'WebGPU':'WebGL 2'}`
    }
    resize()
  }
  let ready=false

  /* Automatik. Ziel sind ruhige 30 Bilder je Sekunde, nicht möglichst viele. Gemessen wird die Bildzeit,
     die 85 % der Bilder einhalten. Fällt eine Stufe kurz nach dem Aufstieg wieder, bleibt sie länger gesperrt. */
  const times=new Float32Array(240)
  let count=0,spent=0,poor=0,good=0,age=0,barred=Infinity,until=0,wait=45
  function settle() {count=spent=poor=good=0;warmup=1.6}
  function lower(hard:boolean) {
    if(age<25 && rose) {barred=level*3+(2-scale);until=now+wait;wait=Math.min(600,wait*2.5)}
    rose=false
    age=0
    if(scale<2 && !hard) {scale++;resize()}
    else if(level>0) apply(level-1,0)
    else if(scale<2) {scale=2;resize()}
  }
  function raise() {
    // Mitten im Kampf oder in einer Szene wird nichts umgebaut.
    if(stage.mode!=='free') return
    const next=scale>0?[level,scale-1]:[level+1,0]
    if(next[0]>=profiles.length) return
    if(next[0]*3+(2-next[1])>=barred && now<until) return
    rose=true
    age=0
    if(next[0]===level) {scale=next[1];resize()}
    else apply(next[0],1)
  }
  let rose=false,now=0
  function choose(name:string) {
    state.choice=select.value=name
    apply(select.selectedIndex===0?initial:select.selectedIndex-1)
    select.blur()
  }
  select.onchange=()=>choose(select.value)
  addEventListener('resize',resize)
  apply(initial)

  async function debug() {
    const {default:GUI}=await import('lil-gui')
    const panel=new GUI({title:`Kazehana · ${post.gpu?'WebGPU':'WebGL 2'}`})
    panel.add(state,'fps').name('FPS').listen().disable()
    panel.add(state,'choice',choices).name('Qualität').listen().onChange(choose)
    panel.add(state,'profile').name('Aktiv').listen().disable()
    panel.add(state,'scale').name('Feinstufe').listen().disable()
    panel.add(light.key,'intensity',0,8,.01).name('Sonne')
    panel.add(light.fill,'intensity',0,4,.01).name('Himmelslicht').listen()
    panel.add(saturation,'value',.1,2,.01).name('Sättigung')
    panel.add(exposure,'value',.5,1.8,.01).name('Belichtung')
    panel.add(haze,'value',0,3,.01).name('Dunst')
    panel.add(post.glow.strength,'value',0,.9,.01).name('Bloom')
  }
  function sample(seconds:number) {
    // Ladepausen und Fensterwechsel zählen nicht.
    if(document.hidden || seconds>1){settle();return}
    now+=seconds
    age+=seconds
    if(warmup>0){warmup-=seconds;return}
    times[count++]=seconds
    spent+=seconds
    if(spent<1.5 && count<times.length) return
    const sorted=times.slice(0,count).sort()
    const typical=sorted[Math.floor(count*.85)]
    state.fps=Math.round(count/spent*10)/10
    count=spent=0
    if(select.selectedIndex!==0) return
    if(typical>1/27) {good=0;if(++poor>=(typical>1/17?1:2)) lower(typical>1/17)}
    else {
      poor=0
      // Aufsteigen nur mit deutlicher Reserve und nach längerer Ruhe.
      good=typical<1/47?good+1:Math.max(0,good-1)
      if(good>=5) {good=0;raise()}
    }
  }
  return {debug,sample,state}
}

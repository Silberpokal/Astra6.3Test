import type * as T from 'three/webgpu'
import { type effects, exposure, saturation } from './effects'
import { haze, type sky } from './sky'

const profiles=[
  {name:'Niedrig',pixels:720000,shadow:512,density:.28},
  {name:'Mittel',pixels:1280000,shadow:1024,density:.52},
  {name:'Hoch',pixels:1920000,shadow:2048,density:.81},
  {name:'Ultra',pixels:2304000,shadow:2048,density:1}
]

export function quality(renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,light:ReturnType<typeof sky>,
  post:ReturnType<typeof effects>,vegetation:(density:number)=>void) {
  const select=document.querySelector('select')!
  const choices=['Automatisch',...profiles.map(p=>p.name)]
  for(const name of choices) select.add(new Option(name))
  const initial=post.gpu?3:1
  let level=initial,frames=0,elapsed=0,slow=0,warmup=1
  const state={fps:0,choice:choices[0],profile:profiles[initial].name}
  function resize() {
    const scale=Math.sqrt(profiles[level].pixels/(innerWidth*innerHeight))
    renderer.setPixelRatio(Math.min(devicePixelRatio,scale))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    warmup=1
  }
  function apply(next:number) {
    level=next
    const p=profiles[level]
    state.profile=p.name
    light.key.shadow.mapSize.setScalar(p.shadow)
    light.water.mirror.resolutionScale=[.2,.26,.32,.4][level]
    vegetation(p.density)
    post.compose(level>=2,level===3)
    post.glow.setResolutionScale(level>=2?.5:.32)
    post.clouds.setResolutionScale([.23,.31,.38,.5][level])
    select.title=`Grafik: ${p.name} · ${post.gpu?'WebGPU':'WebGL 2'}`
    frames=elapsed=slow=0
    resize()
  }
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
    panel.add(light.key,'intensity',0,8,.01).name('Sonne')
    panel.add(light.fill,'intensity',0,4,.01).name('Himmelslicht')
    panel.addColor(light.key,'color').name('Lichtfarbe')
    panel.add(saturation,'value',.1,2,.01).name('Sättigung')
    panel.add(exposure,'value',.5,1.8,.01).name('Belichtung')
    panel.add(haze,'value',0,3,.01).name('Dunst')
    panel.add(post.glow.strength,'value',0,.9,.01).name('Bloom')
  }
  function sample(seconds:number) {
    if(document.hidden || seconds>1){frames=elapsed=0;warmup=1;return}
    if(warmup>0){warmup-=seconds;return}
    frames++
    elapsed+=seconds
    if(elapsed<1) return
    state.fps=Math.round(frames/elapsed*10)/10
    frames=elapsed=0
    if(select.selectedIndex===0 && level>0){
      slow=state.fps<55?slow+1:0
      if(slow>=2) apply(level-1)
    }
  }
  return {debug,sample,state}
}

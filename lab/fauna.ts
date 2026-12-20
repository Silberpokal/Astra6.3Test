import * as T from 'three/webgpu'
import { clock, gust, traveler } from '../src/weather'
import { begin, bones, claim, commit, Stock } from '../src/fauna/hide'
import { Beast, type Kind } from '../src/fauna/kinds'
import { Skeleton } from '../src/fauna/rig'
import { roster } from '../src/fauna/roster'

// Schauseite: jede Art in Bewegung, auf ebenem Grund am Ursprung. ?webgl nimmt den zweiten Grafikpfad.
const params=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGPURenderer({canvas,antialias:true,forceWebGL:params.has('webgl')})
await renderer.init()
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.NoToneMapping
const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.05,400)
camera.layers.enable(1)
scene.background=new T.Color(0x9cc3cf)
const key=new T.DirectionalLight(0xffdda2,4.4)
key.castShadow=true
key.shadow.mapSize.setScalar(2048)
key.shadow.normalBias=.02
scene.add(key,key.target,new T.HemisphereLight(0xb5dcff,0xf7ac91,1.5))
const floor=new T.Mesh(new T.CircleGeometry(60,64).rotateX(-Math.PI/2),new T.MeshLambertNodeMaterial({color:0x8f9d62}))
floor.receiveShadow=true
scene.add(floor)
const post=new T.Mesh(new T.CylinderGeometry(.03,.03,1.7,8),new T.MeshLambertNodeMaterial({color:0xd04a3a}))
post.castShadow=true
scene.add(post)

const acts=['stehen','gehen','traben','rennen','grasen','liegen','sitzen','schlafen','wachen','fliegen','gleiten','geste'] as const
type Act=typeof acts[number]
const stocks=new Map<string,{stock:Stock,rig:Skeleton,kind:Kind,ms:number}>()
function load(kind:Kind) {
  let item=stocks.get(kind.name)
  if(!item){
    const start=performance.now(),rig=new Skeleton(kind.joints)
    for(const l of kind.legs) rig.ik(l.joint)
    item={stock:new Stock(scene,q=>kind.sculpt(q),48),rig,kind,ms:0}
    item.ms=Math.round(performance.now()-start)
    stocks.set(kind.name,item)
  }
  return item
}
type Cast={beast:Beast,act:Act,far:boolean}
let cast:Cast[]=[],hold=false
function put(name:string,x:number,z:number,yaw:number,act:Act,far=false) {
  const kind=roster.find(k=>k.name===name)!
  load(kind)
  const beast=new Beast(kind)
  beast.seed=(cast.length*.37+.21)%1
  beast.scale=(kind.size[0]+kind.size[1])/2
  beast.settle(x,z,yaw)
  beast.presence=1
  const h=kind.ways.height?.[0]??0
  beast.y=kind.ways.move==='air'?Math.min(h,1.2):0
  cast.push({beast,act,far})
  return beast
}
function tick(dt:number) {
  clock.value+=dt
  const t=clock.value
  begin()
  for(const {beast:a,act,far} of cast){
    const {kind}=a,{stock,rig}=load(kind),w=kind.ways
    const ease=(v:number,to:number,r=4)=>v+(to-v)*(1-Math.exp(-dt*r))
    const tempo=act==='gehen'?w.walk:act==='traben'?(w.walk+w.run)*.42:act==='rennen'?w.run:act==='fliegen'||act==='gleiten'?w.run:0
    a.speed=ease(a.speed,tempo)
    a.graze=ease(a.graze,Number(act==='grasen'));a.lie=ease(a.lie,Number(act==='liegen'||act==='schlafen'))
    a.sit=ease(a.sit,Number(act==='sitzen'));a.sleep=ease(a.sleep,Number(act==='schlafen'));a.alert=ease(a.alert,Number(act==='wachen'))
    a.show=ease(a.show,Number(act==='geste'));a.fear=ease(a.fear,Number(act==='rennen'))
    const air=act==='fliegen'||act==='gleiten'
    a.air=kind.ways.move==='air'?1:ease(a.air,Number(air&&kind.ways.move==='bird'))
    a.effort=ease(a.effort,act==='gleiten'?.04:act==='stehen'&&kind.ways.move==='air'?.5:1)
    a.flap+=dt*(w.beat??1)*Math.PI*2*(act==='gleiten'?.4:1)
    if(kind.ways.move==='bird') a.y=a.air*1.4
    if(kind.ways.move==='hop') a.hop=a.speed>.1?(t*(w.beat??1)+a.seed)%1:0
    // Laufband: Füße wandern unter dem Körper, der am Ort bleibt.
    a.vx=a.vz=0
    if(a.feet){
      const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),dx=sn*a.speed*dt,dz=cs*a.speed*dt,f=a.feet
      for(let i=0;i<f.x.length;i++){f.x[i]-=dx;f.z[i]-=dz;f.fx[i]-=dx;f.fz[i]-=dz}
      // Ebener Prüfboden statt Gelände.
      f.walk(dt,a.x,a.z,a.yaw,a.scale,sn*a.speed,cs*a.speed,0,a.lie,a.sit)
    }
    a.trail(dt,t)
    kind.pose(rig,a,t)
    const first=claim(rig.n)
    if(first<0) continue
    rig.bake(bones,first)
    stock.place(far,first,a.tone,a.glow,a.presence)
  }
  for(const {stock} of stocks.values()) stock.flush()
  commit()
}
function size() {
  renderer.setPixelRatio(1)
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
addEventListener('resize',size)
size()
function frame(spot:T.Vector3,eye:T.Vector3,fov=30) {
  camera.fov=fov
  camera.position.copy(eye)
  camera.lookAt(spot)
  camera.updateProjectionMatrix()
  const r=Math.max(2.5,eye.distanceTo(spot)*.6)
  Object.assign(key.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.1,far:80})
  key.shadow.camera.updateProjectionMatrix()
  key.target.position.copy(spot)
  key.position.copy(spot).add(new T.Vector3(-6,11,9))
  traveler.value.set(0,-50,0)
}
gust.value=1
let last=performance.now()
const draw=()=>renderer.render(scene,camera)
function loop(now:number) {
  if(!hold){tick(Math.min(.05,(now-last)/1000));draw()}
  last=now
  requestAnimationFrame(loop)
}
const kindSelect=document.querySelector<HTMLSelectElement>('#kind')!,actSelect=document.querySelector<HTMLSelectElement>('#act')!
for(const k of roster) kindSelect.add(new Option(`${k.biome} ${k.name}`,k.name))
for(const a of acts) actSelect.add(new Option(a))
/** Vier Ansichten nebeneinander: Seite, schräg vorn, vorn, schräg hinten. */
function show(name:string,act:Act='gehen',far=false) {
  cast=[]
  const kind=roster.find(k=>k.name===name)!
  load(kind)
  const s=(kind.size[0]+kind.size[1])/2
  const box=stocks.get(name)!.stock.bounds
  const span=Math.max(box.max.z-box.min.z,(box.max.x-box.min.x)*.9)*s,h=box.max.y*s
  const gap=span*1.12
  for(const [i,yaw] of [Math.PI/2,.72,0,Math.PI+.7].entries()) put(name,(i-1.5)*gap,0,yaw,act,far)
  post.position.set(-2.35*gap,.85,-.6)
  const spot=new T.Vector3(0,h*.5,0),wide=gap*4.5
  const d=Math.max(wide/camera.aspect,h*1.5)/(2*Math.tan(15*Math.PI/180))
  frame(spot,new T.Vector3(0,h*.5+d*.16,d))
}
/** Nahaufnahme: ein Tier schräg von vorn und von der Seite. */
function close(name:string,act:Act='stehen') {
  cast=[]
  const kind=roster.find(k=>k.name===name)!
  load(kind)
  const s=(kind.size[0]+kind.size[1])/2,box=stocks.get(name)!.stock.bounds
  const w=Math.max(box.max.z-box.min.z,box.max.x-box.min.x,box.max.y)*s
  put(name,-w*.5,0,.75,act);put(name,w*.5,0,-1.35,act)
  post.position.set(99,0,0)
  const d=w*1.25/(2*Math.tan(13*Math.PI/180))*Math.max(.62,1.7/camera.aspect)
  frame(new T.Vector3(0,box.max.y*s*.56,0),new T.Vector3(0,box.max.y*s*.56+d*.12,d),26)
}
function parade(act:Act='stehen',names=roster.map(k=>k.name),columns=7) {
  cast=[]
  for(const [i,name] of names.entries()) put(name,(i%columns-(columns-1)/2)*2.6,-Math.floor(i/columns)*3,.7,act)
  post.position.set(-(columns+1)*1.3,.85,0)
  const rows=Math.ceil(names.length/columns)
  frame(new T.Vector3(0,.6,-(rows-1)*1.2),new T.Vector3(0,7.5,17),42)
}
const change=()=>show(kindSelect.value,actSelect.value as Act)
kindSelect.onchange=actSelect.onchange=change
actSelect.value='gehen'
show(params.get('art')??roster[0].name,(params.get('tun')??'gehen') as Act)
requestAnimationFrame(loop)
Object.assign(window,{lab:{
  roster:roster.map(k=>({name:k.name,biome:k.biome,move:k.ways.move})),
  show,close,parade,camera,T,frame,
  info:(name:string)=>({triangles:stocks.get(name)?.stock.triangles,ms:stocks.get(name)?.ms}),
  /** Feste Schritte rechnen und ein Bild zeichnen. */
  async run(seconds:number) {
    hold=true
    for(let i=0;i<seconds*60;i++) tick(1/60)
    draw()
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  },
  free(){hold=false},
  gpu:'isWebGPUBackend' in renderer.backend
}})

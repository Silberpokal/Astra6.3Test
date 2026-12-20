// Kampflabor: Nami, Waffen, Effekte und Testziele auf echtem Gelände. Läuft in festen Schritten, damit Bilder wiederholbar sind.
// Tasten wie im Spiel: WASD, J K C X Q 1–4 T, Leertaste Sprung. P: Ziele greifen an. O: Ziele neu.
import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { combat } from '../src/combat'
import { arms, abilities } from '../src/arms'
import { equipment } from '../src/armory'
import { gesture } from '../src/choreography'
import { resonance, windTrails } from '../src/resonance'
import { stage, type Blow, type Target } from '../src/contracts'
import { clamp, matte, Shapes, smooth, tau } from '../src/geometry'
import { floor } from '../src/terrain'
import { clock, sunlight, traveler } from '../src/weather'
import type { Save } from '../src/campaign'

const params=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),antialias:true,powerPreference:'high-performance'})
await renderer.init()
renderer.shadowMap.enabled=true
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.setPixelRatio(1)
renderer.setSize(innerWidth,innerHeight,false)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.1,400)
scene.background=new T.Color(0x9fc4d8)
scene.fog=new T.Fog(0x9fc4d8,40,140)
const hemi=new T.HemisphereLight(0xdcecff,0x6a5a48,1.7),key=new T.DirectionalLight(0xffe3b8,2.6)
key.castShadow=true
key.shadow.mapSize.set(1024,1024)
Object.assign(key.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:60})
scene.add(hemi,key,key.target)

const home={x:Number(params.get('x')??0),z:Number(params.get('z')??40)}
const grass=new T.PlaneGeometry(90,90,90,90).rotateX(-Math.PI/2),gp=grass.getAttribute('position')
for(let i=0;i<gp.count;i++) gp.setY(i,floor(home.x+gp.getX(i),home.z+gp.getZ(i)))
grass.computeVertexNormals()
const land=new T.Mesh(grass,new T.MeshLambertNodeMaterial({color:0x5f7f52}))
land.position.set(home.x,0,home.z)
land.receiveShadow=true
scene.add(land)

const save={letter:true,bells:7,delivered:true,coins:0,ore:0,owned:1023,weapon:Number(params.get('weapon')??0),training:3,mastery:0,stamps:0,tea:0,
  heart:0,visited:0,won:0,ending:0,best:0,skills:4095,power:0,vigor:0,focus:0,scene:0} as Save
let audio:AudioContext|undefined
function tone(hz:number,high=false) {
  if(!audio || audio.state!=='running') return
  const osc=audio.createOscillator(),gain=audio.createGain(),start=audio.currentTime,length=high?.55:.16
  osc.frequency.value=hz
  gain.gain.setValueAtTime(.001,start)
  gain.gain.exponentialRampToValueAtTime(.108,start+.012)
  gain.gain.exponentialRampToValueAtTime(.001,start+length)
  osc.connect(gain).connect(audio.destination)
  osc.start(start);osc.stop(start+length+.1)
}
const battle=combat(save,tone)
let real=0
battle.timing.now=()=>real

const {scene:rig}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('../companions.glb')
const joints=new Map<string,T.Object3D>(),cloth=new T.MeshPhongNodeMaterial({side:T.DoubleSide,vertexColors:true,shininess:30})
rig.traverse(o=>{
  joints.set(o.name,o)
  if(o instanceof T.Mesh) {o.geometry.computeVertexNormals();o.material=cloth;o.castShadow=true}
})
scene.add(rig)
const joint=(name:string)=>joints.get(name)!
const limbs=[-1,1].map(s=>({s,leg:joint(`Leg${s}`),knee:joint(`Knee${s}`),sleeve:joint(`Sleeve${s}`),silk:joint(`Silk${s}`),wing:joint(`Wing${s}`),
  seal:equipment(joint(`Sleeve${s}`),joint('Coat'),s)}))
const trails=windTrails(scene,battle,save,rig,joint('Muzzle'),limbs)
const magic=resonance(scene,battle,save)

// ------------------------------------------------------------------ Testziele
const log:string[]=[]
class Puppet implements Target {
  readonly name='Strohpuppe'
  readonly position=new T.Vector3()
  readonly radius:number
  readonly height:number
  hp=400;poise=100;stun=0;vy=0;wait=Math.random()*2
  wind=0
  readonly v=new T.Vector3()
  readonly mesh:T.Mesh
  constructor(readonly home:{x:number,z:number},big=false) {
    this.radius=big?1.6:.5
    this.height=big?5:1.9
    const shape=new Shapes(),r=this.radius
    shape.rod([0,0,0],[0,this.height*.72,0],r*.7,r*.85,0xb08a55,10)
    shape.lump(0,this.height*.85,0,r*.75,this.height*.15,r*.75,0xd2aa6a)
    shape.rod([-r*1.7,this.height*.55,0],[r*1.7,this.height*.6,0],r*.22,r*.22,0x8a6238,6)
    shape.lump(0,this.height*.5,r*.6,r*.4,r*.4,r*.2,0xc22a35)
    this.mesh=shape.mesh(scene,matte)
    this.position.set(home.x,floor(home.x,home.z),home.z)
  }
  get alive() {return this.hp>0}
  get broken() {return this.stun>0}
  hit(b:Blow) {
    this.hp-=b.damage
    this.poise-=b.poise
    log.push(`${b.finisher?'!':''}${b.damage}/${b.poise}`)
    const x=this.position.x-b.from.x,z=this.position.z-b.from.z,d=Math.max(.01,Math.hypot(x,z)),k=this.radius>1?.15:1
    this.v.set(x/d*b.push*k,0,z/d*b.push*k)
    if(b.lift && this.radius<1) this.vy=b.lift
    if(this.poise<=0) {this.stun=4;this.poise=100}
  }
  update(dt:number) {
    this.stun=Math.max(0,this.stun-dt)
    this.vy-=24*dt
    this.position.addScaledVector(this.v,dt)
    this.v.multiplyScalar(Math.exp(-dt*5))
    this.position.y+=this.vy*dt
    const g=floor(this.position.x,this.position.z)
    if(this.position.y<g) {this.position.y=g;this.vy=0}
    this.mesh.position.copy(this.position)
    this.mesh.rotation.set(this.stun?.3*Math.sin(clock.value*7):0,Math.atan2(p.x-this.position.x,p.z-this.position.z),this.stun?.25:0)
    this.mesh.visible=this.alive
    if(!attacking || !this.alive || this.stun || stage.slow<.3) {this.wind=0;return}
    this.wait-=dt
    const near=this.position.distanceTo(p)<4.5+this.radius
    if(this.wait<0 && near && !this.wind) {this.wind=.7;battle.warn(this.position.clone().setY(this.position.y+this.height),.7,false)}
    if(this.wind) {
      this.wind-=dt
      this.mesh.rotation.x=-.5*Math.max(0,this.wind)
      if(this.wind<=0) {
        this.wind=0;this.wait=1.4+Math.random()
        log.push(battle.wound({damage:14,from:this.position,push:6}))
      }
    }
  }
}
let attacking=params.has('attack')
const puppets:Puppet[]=[]
function spawn(list:[number,number,boolean?][]) {
  for(const item of puppets) {battle.targets.delete(item);scene.remove(item.mesh)}
  puppets.length=0
  for(const [x,z,big] of list) {const item=new Puppet({x:home.x+x,z:home.z+z},big);puppets.push(item);battle.targets.add(item)}
}

// ------------------------------------------------------------------ Nami, vereinfacht wie player.ts
const p=rig.position,v=new T.Vector3(),move=new T.Vector3()
p.set(home.x,floor(home.x,home.z),home.z)
const keys=new Set<string>()
let direction=0,yaw=0,guard=0,gait=0,stride=0,ground=true,pace=0
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
function step(dt:number) {
  const {intent,motion}=battle
  intent.grounded=ground
  intent.heavy=keys.has('KeyK')
  intent.guard=keys.has('KeyX')
  intent.yaw=yaw
  intent.dir.set(Number(keys.has('KeyD'))-Number(keys.has('KeyA')),0,Number(keys.has('KeyS'))-Number(keys.has('KeyW'))).clampLength(0,1)
    .applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw)
  battle.tick(dt,p)
  move.copy(intent.dir).multiplyScalar(7*motion.steer*motion.haste)
  v.x=T.MathUtils.damp(v.x,move.x,12,dt);v.z=T.MathUtils.damp(v.z,move.z,12,dt)
  if(motion.lift) {v.y=motion.lift;motion.lift=0;ground=false}
  v.y-=28*dt*motion.hang
  if(motion.hang<.2) v.y*=.86
  if(motion.fall) v.y=-motion.fall
  p.x+=(v.x+motion.lunge.x)*dt;p.z+=(v.z+motion.lunge.z)*dt;p.y+=v.y*dt
  for(const item of puppets) {
    if(!item.alive || battle.state.skill===10) continue
    const x=p.x-item.position.x,z=p.z-item.position.z,d=Math.hypot(x,z),gap=item.radius+.35-d
    if(gap>0 && p.y<item.position.y+item.height) {p.x+=x/Math.max(d,.01)*gap;p.z+=z/Math.max(d,.01)*gap}
  }
  const g=floor(p.x,p.z)
  if(p.y<=g || (ground && p.y-g<.3 && v.y<=0)) {p.y=g;v.y=0;ground=true} else ground=false
  const speed=Math.hypot(v.x,v.z)
  const want=motion.facing??(speed>.3?Math.atan2(v.x,-v.z):direction)
  direction+=wrap(want-direction)*(1-Math.exp(-dt*18))
  pace=T.MathUtils.damp(pace,speed,8,dt)
  stride+=speed*dt*2.2
  gait=T.MathUtils.damp(gait,Math.min(1,speed/4),10,dt)
  guard=T.MathUtils.damp(guard,Number(battle.state.tense>0 || !!battle.state.move),8,dt)
}
function pose(t:number) {
  const fight=battle.state,a=gesture(fight,save.weapon)
  const {arc,call,tuck,twist,side,follow,heavy,third,wind,drive}=a,style=save.weapon
  const brace=guard*(1-tuck),walk=gait*(1-tuck)*(1-.6*arc),swing=Math.sin(stride),spring=Math.cos(stride)
  const recoil=smooth(fight.hurt,0,.31)*(1-tuck),turn=tau*smooth(a.roll,0,1),plant=heavy?drive:third?wind:.34*arc
  const bow=a.strike?(.22*wind*(third?-1:1)-drive*(heavy?.51:third?.04:.25)-follow*.16):.15*call,dip=.052*brace+.11*plant+.085*recoil
  rig.rotation.set(0,-direction,0)
  const nami=joint('Nami'),coat=joint('Coat'),momo=joint('Momo')
  nami.rotation.set(-turn,a.turn,0,'YXZ')
  nami.position.set(-.09*twist,walk*swing*swing*.1-dip+.83*(1-Math.cos(turn))+.28*tuck+a.leap,.83*Math.sin(turn)+(a.strike?.09*wind-.21*drive:0))
  coat.rotation.set(-.116*walk+bow+.33*recoil-.57*tuck,.18*walk*swing+twist-.17*brace*(1-arc),.15*side*plant,'YXZ')
  coat.position.y=.78
  joint('Head').rotation.set(-.52*bow-.29*tuck,-.61*coat.rotation.y,0)
  momo.position.set(-1.06,1.5+.1*Math.sin(t*3),.4)
  momo.scale.setScalar(.28+.25*call)
  for(const {s,leg,knee,sleeve,silk,seal} of limbs) {
    const st=s*swing*walk,lift=Math.max(0,s*spring)*walk,kneeUp=s===side?.43*a.leap:.15*arc
    leg.rotation.set(.74*st+.41*lift+2.07*dip+1.2*tuck+kneeUp-s*side*.24*arc,-s*.17*brace,s*(.055+.21*brace))
    knee.rotation.x=-.08-.93*lift-4.11*dip-1.75*tuck-kneeUp
    const reach=heavy || s===a.hand || (style===3 && third) || a.both
    const punch=reach?(third?2.17:heavy && style===0?1.86:1.68):.46
    const prepare=reach?(heavy?(style===0?.76:2.48):third?-.25:style===0?.21:.72):1.19
    const arm=(-.68*st+(.66+s*.21)*brace)*(1-arc-call)+(a.strike?wind*prepare+drive*punch+follow*(third?.44:-.32):0)+(s<0?2.65:1.22)*call+.74*tuck-.58*recoil+1.2*a.parry
    const sweep=heavy && style===3?s*(wind*1.04-drive*.54):reach?twist*(style===0?-.3:.32):-twist*.6
    sleeve.rotation.set(arm,sweep,s*(.19+.3*recoil+.51*call+arc*(reach?.14:.72)+.52*follow+.21*brace),'YXZ')
    silk.rotation.set(.63-.57*gait,s*.23-.86*twist,.32*s)
    seal(style,a,0,t,brace)
  }
  trails(a,t,0,0,0)
}

// ------------------------------------------------------------------ Ablauf
const eye={yaw:.5,pitch:.3,reach:7.5},aim=new T.Vector3()
const info=document.querySelector('#info')!
function look() {
  aim.set(p.x,p.y+1.35,p.z)
  camera.position.set(p.x-Math.sin(eye.yaw)*Math.cos(eye.pitch)*eye.reach,p.y+1.3+Math.sin(eye.pitch)*eye.reach,p.z+Math.cos(eye.yaw)*Math.cos(eye.pitch)*eye.reach)
  if(!params.has('still')) camera.position.x+=stage.shake*Math.sin(real*90)*.5
  camera.lookAt(aim)
  key.target.position.copy(p)
  key.position.copy(p).addScaledVector(new T.Vector3(-sunlight.x*2,.8,.6).normalize(),30)
}
let worst=0
function frame(dt:number) {
  real+=dt
  const game=dt*stage.slow
  clock.value+=game
  for(const item of puppets) item.update(game)
  step(game)
  pose(clock.value)
  magic(p,clock.value,game)
  stage.shake*=Math.exp(-5*dt)
  traveler.value.copy(p)
}
function draw() {
  look()
  const s=battle.state
  info.textContent=params.has('still')?'':`${arms[save.weapon].name}  ${s.move} ${s.strike?.name??''} ${s.progress.toFixed(2)}  Folge ${s.combo}  Serie ${s.streak} ${s.notice}
Leben ${s.life}  Kraft ${Math.round(s.energy)}  ${battle.slots.map((id,i)=>`${i+1}:${id<0?'–':abilities[id].name}${id>=0 && battle.cooldowns[id]>0?' '+Math.ceil(battle.cooldowns[id]):''}`).join('  ')}
${log.slice(-9).join('  ')}`
  renderer.render(scene,camera)
}
const run=(seconds:number)=>{for(let t=0;t<seconds-1e-6;t+=1/60) frame(1/60)}
spawn([[0,-2.6],[1.6,-4],[-2,-4.6],[0,-11,true]])

const digits=['Digit1','Digit2','Digit3','Digit4']
addEventListener('keydown',e=>{
  audio??=new AudioContext()
  if(e.repeat) return
  keys.add(e.code)
  if(e.code==='KeyJ') battle.use('light')
  if(e.code==='KeyK') battle.use('heavy')
  if(e.code==='KeyC') battle.use('roll')
  if(e.code==='KeyX') battle.use('parry')
  if(e.code==='KeyQ') battle.use('call')
  if(e.code==='KeyT') battle.swap()
  if(digits.includes(e.code)) battle.use('skill',digits.indexOf(e.code))
  if(e.code==='Space' && ground && battle.cancel()) {v.y=10.5;ground=false}
  if(e.code==='KeyP') attacking=!attacking
  if(e.code==='KeyO') spawn([[0,-2.6],[1.6,-4],[-2,-4.6],[0,-11,true]])
})
addEventListener('keyup',e=>keys.delete(e.code))
canvas.onpointermove=e=>{if(e.buttons) {eye.yaw+=e.movementX*.005;yaw=eye.yaw;eye.pitch=clamp(eye.pitch+e.movementY*.004,-.1,1.3)}}

function jump(speed=10.5) {v.y=speed;ground=false}
function home0() {p.set(home.x,floor(home.x,home.z),home.z);v.setScalar(0);direction=0;ground=true;battle.reset();real+=1;run(.02)}
Object.assign(window,{lab:{battle,stage,save,arms,abilities,puppets,spawn,run,draw,eye,log,keys,p,jump,home:home0,frame,renderer,scene,T,
  set attacking(on:boolean){attacking=on},get worst(){return worst}}})
run(.1)
draw()
document.querySelector('#loading')!.remove()
if(!params.has('still')) {
  let last=performance.now()
  renderer.setAnimationLoop(()=>{
    const now=performance.now(),dt=Math.min(.05,(now-last)/1000)
    last=now
    frame(dt)
    const begin=performance.now()
    draw()
    worst=Math.max(worst*.99,performance.now()-begin)
  })
}

import * as T from 'three/webgpu'
import { atan, attribute, float, mix, positionWorld, sin, smoothstep, uniform, uv, vec3 } from 'three/tsl'
import { clock, sample } from '../weather'
import { clamp } from '../geometry'
import type { Ground } from './rig'

/** Angriffsfläche am Boden. Ursprung ist der Gegner oder `ahead` Meter vor ihm, +z die Blickrichtung. */
export type Area={form:'circle'|'cone'|'line',
  /** Radius oder Länge in Metern. */
  reach:number,inner?:number,
  /** Halber Öffnungswinkel des Kegels. */
  spread?:number,
  /** Halbe Breite der Bahn. */
  width?:number,ahead?:number}

export function inside(a:Area,x:number,z:number,yaw:number,px:number,pz:number,pad=.22) {
  const c=Math.cos(yaw),s=Math.sin(yaw),dx=px-x-s*(a.ahead??0),dz=pz-z-c*(a.ahead??0)
  const u=dx*c-dz*s,v=dx*s+dz*c
  if(a.form==='line') return Math.abs(u)<a.width!+pad && v>-pad && v<a.reach+pad
  const d=Math.hypot(u,v)
  if(d>a.reach+pad || d<(a.inner??0)-pad) return false
  return a.form==='circle' || d<.5 || Math.abs(Math.atan2(u,v))<a.spread!+pad/d
}

type Sign={shape:T.Vector4,charge:number,power:number,alpha:number,heavy:number}
const of=(frame:{object:T.Object3D|null})=>frame.object!.userData.sign as Sign|undefined
type Frame={object:T.Object3D|null}

function ink() {
  const shape=uniform(new T.Vector4()).onObjectUpdate(f=>of(f as Frame)?.shape)
  const charge=uniform(0).onObjectUpdate(f=>of(f as Frame)?.charge??0),power=uniform(0).onObjectUpdate(f=>of(f as Frame)?.power??0)
  const alpha=uniform(0).onObjectUpdate(f=>of(f as Frame)?.alpha??0),heavy=uniform(0).onObjectUpdate(f=>of(f as Frame)?.heavy??0)
  const q=attribute<'vec2'>('plan','vec2')
  const r=q.length(),angle=atan(q.x,q.y).abs(),rect=shape.w.greaterThan(.001)
  const brush=sample(positionWorld.xz.mul(.31)).r.sub(.5).mul(.16).add(sample(positionWorld.xz.mul(1.3)).g.sub(.5).mul(.07))
  const round=shape.x.sub(r).min(r.sub(shape.y)).min(shape.z.greaterThan(3.1).select(float(9),shape.z.sub(angle).mul(r)))
  const lane=shape.w.sub(q.x.abs()).min(q.y).min(shape.x.sub(q.y))
  const edge=rect.select(lane,round).add(brush.mul(.38))
  const along=rect.select(q.y,r),front=charge.mul(shape.x)
  const body=smoothstep(0,.05,edge),line=smoothstep(.05,.17,edge).oneMinus()
  const filled=smoothstep(-.05,.05,front.sub(along)),crest=along.sub(front).abs().mul(-5.5).exp()
  const hatch=smoothstep(.1,.5,sin(q.x.add(q.y).mul(7).sub(clock.mul(5)))).mul(heavy)
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,fog:false})
  m.polygonOffset=true;m.polygonOffsetFactor=-4;m.polygonOffsetUnits=-8
  const base=mix(vec3(2.5,1.22,.28),vec3(3.2,.16,.11),heavy)
  m.colorNode=mix(base,vec3(4.2,3.6,2.5),power.mul(.6).max(crest.mul(.4)))
  m.opacityNode=body.mul(line.mul(.74).add(filled.mul(.17)).add(crest.mul(.36)).add(hatch.mul(.15)).add(.07).add(power.mul(.22)))
    .mul(alpha).mul(brush.mul(1.6).add(1)).saturate()
  return m
}

const grid=16
export type Marker={place(x:number,z:number,yaw:number,area:Area):void,set(charge:number):void,
  /** Einschlag: kurz weiß aufleuchten und verschwinden, halb durchsichtig, damit es auf hellem Boden nicht blendet. */
  burst():void,drop():void}

export function signs(scene:T.Scene,floor:Ground) {
  const material=ink(),index:number[]=[]
  for(let j=0;j<grid;j++) for(let i=0;i<grid;i++){
    const k=j*(grid+1)+i
    index.push(k,k+grid+1,k+1,k+1,k+grid+1,k+grid+2)
  }
  type Slot={mesh:T.Mesh,sign:Sign,used:boolean,ending:boolean}
  const slots:Slot[]=Array.from({length:14},()=>{
    const n=(grid+1)**2,g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage))
    g.setAttribute('plan',new T.BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage))
    g.setIndex(index)
    const mesh=new T.Mesh(g,material),sign={shape:new T.Vector4(),charge:0,power:0,alpha:0,heavy:0}
    mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=3
    mesh.userData.sign=sign
    scene.add(mesh)
    return {mesh,sign,used:false,ending:false}
  })
  function open(heavy:boolean):Marker|null {
    const slot=slots.find(s=>!s.used)
    if(!slot) return null
    const {mesh,sign}=slot
    slot.used=true;slot.ending=false
    Object.assign(sign,{charge:0,power:0,alpha:0,heavy:Number(heavy)})
    let held=true
    return {
      place(x,z,yaw,a) {
        if(!held) return
        const c=Math.cos(yaw),s=Math.sin(yaw),rect=a.form==='line',ox=x+s*(a.ahead??0),oz=z+c*(a.ahead??0)
        const half=(rect?a.width!:a.form==='cone' && a.spread!<1.5?Math.sin(a.spread!)*a.reach:a.reach)+.15
        const near=rect || (a.form==='cone' && a.spread!<1.5)?-.15:-a.reach-.15,far=a.reach+.15
        const p=mesh.geometry.getAttribute('position'),q=mesh.geometry.getAttribute('plan'),y=floor(ox,oz)
        for(let j=0;j<=grid;j++) for(let i=0;i<=grid;i++){
          const u=(i/grid*2-1)*half,v=near+(far-near)*j/grid,k=j*(grid+1)+i
          const px=u*c+v*s,pz=v*c-u*s
          p.setXYZ(k,px,floor(ox+px,oz+pz)-y+.07,pz);q.setXY(k,u,v)
        }
        p.needsUpdate=q.needsUpdate=true
        mesh.position.set(ox,y,oz)
        sign.shape.set(a.reach,a.inner??-1,a.form==='cone'?a.spread!:4,rect?a.width!:0)
        mesh.visible=true
      },
      set(charge) {if(held) sign.charge=clamp(charge,0,1)},
      burst() {if(held){held=false;sign.charge=1;sign.power=1;sign.alpha*=.5;slot.ending=true}},
      drop() {if(held){held=false;slot.ending=true}}
    }
  }
  function update(dt:number) {
    for(const slot of slots) if(slot.used){
      const {sign,mesh}=slot
      sign.power=Math.max(0,sign.power-dt*5)
      sign.alpha=slot.ending?sign.alpha-dt*(sign.power>.2?0:4.5):Math.min(1,sign.alpha+dt*9)
      if(slot.ending && sign.alpha<=0){slot.used=false;mesh.visible=false}
    }
  }
  return {open,update,meshes:slots.map(s=>s.mesh)}
}
export type Signs=ReturnType<typeof signs>

type Gauge={hp:number,lag:number,poise:number,show:number}
const gaugeOf=(f:Frame)=>f.object!.userData.gauge as Gauge|undefined
/** Schmale Anzeige über dem Kopf: Leben, darunter Haltung. Nur im Kampf sichtbar. */
function gaugeMaterial() {
  const read=(key:keyof Gauge)=>uniform(0).onObjectUpdate(f=>gaugeOf(f as Frame)?.[key]??0)
  const hp=read('hp'),lag=read('lag'),poise=read('poise'),show=read('show')
  const p=uv(),x=p.x,upper=p.y.greaterThan(.42)
  const tip=x.min(x.oneMinus()).mul(11).min(1)
  const mid=upper.select(p.y.sub(.71).abs().div(.29),p.y.sub(.17).abs().div(.12))
  const shape=smoothstep(.86,1,mid.add(tip.oneMinus())).oneMinus()
  const life=x.lessThan(hp).select(mix(vec3(1.5,.2,.17),vec3(1.9,.62,.4),p.y.sub(.5).mul(2).saturate()),
    x.lessThan(lag).select(vec3(1.7,1.4,.95),vec3(.035,.03,.06)))
  const stance=x.sub(.5).abs().mul(2).lessThan(poise).select(vec3(1.7,1.12,.3),vec3(.05,.04,.07))
  const m=new T.SpriteNodeMaterial({transparent:true,depthWrite:false,depthTest:false,fog:false})
  m.colorNode=upper.select(life,stance)
  m.opacityNode=shape.mul(show).mul(.94)
  return m
}
const bar=gaugeMaterial()
export function gauge(scene:T.Scene) {
  const sprite=new T.Sprite(bar),state:Gauge={hp:1,lag:1,poise:1,show:0}
  sprite.userData.gauge=state
  sprite.visible=false
  sprite.renderOrder=20
  scene.add(sprite)
  return {sprite,state}
}

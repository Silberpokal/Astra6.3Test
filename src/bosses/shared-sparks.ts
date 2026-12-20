import * as T from 'three/webgpu'
import { attribute, cameraPosition, cameraWorldMatrix, cos, cross, float, positionGeometry, sin, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { tau } from '../geometry'
import { clock, sample } from '../weather'

/** glow: weiches Leuchten · shard: Splitter längs der Flugbahn · dust: Staub und Rauch · leaf: taumelndes Blatt */
export type Grain='glow'|'shard'|'dust'|'leaf'
export type Spray={
  color:T.ColorRepresentation
  /** Zweite Farbe; jedes Teilchen liegt zufällig dazwischen. */
  blend?:T.ColorRepresentation
  /** Helligkeit. Über 1 beginnt das Nachleuchten. */
  shine?:number
  /** Tempo nach allen Seiten in m/s. */
  speed?:number
  /** Zusätzliche Anfangsgeschwindigkeit. */
  dir?:T.Vector3
  up?:number
  /** Startfläche: Scheibe mit diesem Radius. */
  radius?:number
  /** Nur am Rand der Scheibe und nach außen. */
  rim?:boolean
  size?:number,life?:number,gravity?:number,drag?:number
}
export interface Sparks {
  burst(kind:Grain,x:number,y:number,z:number,count:number,spray:Spray):void
  /** Druckwelle am Boden oder in der Höhe y. */
  ring(x:number,z:number,radius:number,color:T.ColorRepresentation,life?:number,y?:number):void
  /** Bodenhöhe für Staub und Splitter, setzt der Rahmen. */
  ground(y:number):void
  show(on:boolean):void
  dispose():void
}

const kinds:Record<Grain,number>={glow:0,shard:1,dust:2,leaf:3}

function pool(geometry:T.BufferGeometry,count:number,names:string[]) {
  const g=new T.InstancedBufferGeometry()
  g.index=geometry.index
  for(const name of ['position','uv']) g.setAttribute(name,geometry.getAttribute(name))
  const arrays=names.map(name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
    g.setAttribute(name,a)
    return a
  })
  g.instanceCount=count
  return {geometry:g,arrays}
}
/** Farbe schon mit der Deckung verrechnet: Licht (Deckung 0) und Staub teilen sich ein Material. */
function veil() {
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false,side:T.DoubleSide})
  m.blending=T.CustomBlending
  m.blendSrc=T.OneFactor
  m.blendDst=T.OneMinusSrcAlphaFactor
  return m
}

export function sparks(scene:T.Scene,capacity=1800,rings=14):Sparks {
  const floor=uniform(0)
  const grains=pool(new T.PlaneGeometry(1,1),capacity,['grainFrom','grainWay','grainPaint','grainKind'])
  const [origin,travel,paint,trait]=grains.arrays
  for(let i=0;i<capacity;i++) {origin.setW(i,-99);travel.setW(i,1)}

  const material=veil()
  {
    const o=attribute<'vec4'>('grainFrom','vec4'),v=attribute<'vec4'>('grainWay','vec4')
    const c=attribute<'vec4'>('grainPaint','vec4'),d=attribute<'vec4'>('grainKind','vec4')
    const age=clock.sub(o.w).div(v.w),s=age.mul(v.w)
    const alive=step(0,age).mul(step(age,1))
    const drag=d.y.max(.001),slow=drag.mul(s).negate().exp()
    const free=o.xyz.add(v.xyz.mul(slow.oneMinus().div(drag))).sub(vec3(0,d.x.mul(s).mul(s).mul(.5),0))
    const center=vec3(free.x,free.y.max(floor.add(.05)),free.z)
    const kind=d.z,seed=d.w
    const corner=positionGeometry.xy
    const right=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz
    const velocity=v.xyz.mul(slow).sub(vec3(0,d.x.mul(s),0)).add(vec3(0,.001,0))
    const speed=velocity.length(),axis=velocity.div(speed)
    const side=cross(axis,cameraPosition.sub(center)).normalize()
    const spin=seed.mul(tau).add(s.mul(seed.mul(5).add(2.4)))
    const flat=vec3(cos(spin),sin(spin.mul(1.31)).mul(.7),sin(spin)).normalize()
    const across=cross(flat,vec3(sin(spin.mul(.7)),1,.2)).normalize()
    const swell=kind.sub(2).abs().lessThan(.5).select(age.mul(1.9).add(.45),1)
    const board=right.mul(corner.x).add(up.mul(corner.y)).mul(swell)
    const splinter=side.mul(corner.x.mul(.22)).add(axis.mul(corner.y.mul(speed.mul(.075).add(.7).min(3.4))))
    const petal=flat.mul(corner.y).add(across.mul(corner.x))
    const shape=kind.sub(1).abs().lessThan(.5).select(splinter,kind.greaterThan(2.5).select(petal,board))
    material.positionNode=center.add(shape.mul(c.w.mul(alive)))
    const p=uv().mul(2).sub(1),r=p.length()
    const fade=smoothstep(0,.07,age).mul(smoothstep(.5,1,age).oneMinus())
    const soft=r.oneMinus().saturate()
    const haze=sample(uv().mul(.31).add(vec2(seed.mul(7),seed.mul(3)))).r
    const smoke=soft.mul(haze.mul(1.7)).saturate().mul(fade).mul(.62)
    const blade=p.x.abs().lessThan(p.y.mul(p.y).oneMinus().mul(.58)).select(1,0).mul(fade.mul(2).saturate())
    const line=p.x.abs().oneMinus().mul(p.y.abs().oneMinus().sqrt()).mul(fade)
    const glow=soft.pow(2.4).mul(fade)
    const light=kind.lessThan(.5).select(glow,line.mul(1.2))
    const solid=kind.lessThan(2.5).select(smoke,blade)
    const matter=kind.greaterThan(1.5)
    const grade=kind.lessThan(2.5).select(p.y.mul(.22).add(.8),p.x.mul(.34).add(.82))
    material.colorNode=matter.select(c.xyz.mul(grade).mul(solid),c.xyz.mul(light))
    material.opacityNode=matter.select(solid,kind.lessThan(.5).select(float(0),line.mul(.5)))
  }
  const cloud=new T.Mesh(grains.geometry,material)

  const waves=pool(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),rings,['bandPlace','bandTone'])
  const [place,tone]=waves.arrays
  for(let i=0;i<rings;i++) {tone.setW(i,-99);place.setW(i,0)}
  const front=veil()
  {
    const o=attribute<'vec4'>('bandPlace','vec4'),c=attribute<'vec4'>('bandTone','vec4')
    const life=o.w.mul(.032).add(.34),age=clock.sub(c.w).div(life)
    const alive=step(0,age).mul(step(age,1))
    const reach=age.oneMinus().pow(2.6).oneMinus()
    front.positionNode=o.xyz.add(positionGeometry.mul(vec3(o.w,1,o.w).mul(alive)))
    const p=uv().mul(2).sub(1),r=p.length(),gap=r.sub(reach)
    const rim=gap.abs().mul(26).oneMinus().saturate().pow(1.5)
    const wake=smoothstep(-.42,0,gap).mul(step(gap,0)).mul(.3)
    const grain=sample(p.mul(o.w.mul(.09)).add(vec2(c.w))).g.mul(.8).add(.4)
    const power=rim.add(wake).mul(grain).mul(age.oneMinus().pow(1.4)).mul(alive).mul(step(r,1))
    front.colorNode=c.xyz.mul(power)
    front.opacityNode=power.mul(.22)
  }
  const bands=new T.Mesh(waves.geometry,front)
  for(const mesh of [cloud,bands]) {
    mesh.frustumCulled=mesh.visible=false
    mesh.renderOrder=3
    scene.add(mesh)
  }

  const a=new T.Color(),b=new T.Color()
  let next=0,turn=0
  function burst(kind:Grain,x:number,y:number,z:number,count:number,o:Spray) {
    a.set(o.color);b.set(o.blend??o.color)
    const {shine=kind==='glow' || kind==='shard'?1.9:1,speed=4,up=0,radius=0,size=.3,life=.8,gravity=kind==='glow'?0:9,drag=1.2}=o
    const {random,cos,sin,sqrt}=Math
    for(let i=0;i<count;i++) {
      const k=next;next=(next+1)%capacity
      const angle=random()*tau,h=random()*2-1,flat=o.rim?1:sqrt(1-h*h)
      const pace=speed*(.35+.65*random()),r=radius*(o.rim?1:sqrt(random()))
      const t=random(),dx=cos(angle),dz=sin(angle)
      origin.setXYZW(k,x+dx*r,y,z+dz*r,clock.value)
      travel.setXYZW(k,dx*flat*pace+(o.dir?.x??0),(o.rim?0:h*pace)+up*(.5+.5*random())+(o.dir?.y??0),
        dz*flat*pace+(o.dir?.z??0),life*(.55+.45*random()))
      paint.setXYZW(k,(a.r+(b.r-a.r)*t)*shine,(a.g+(b.g-a.g)*t)*shine,(a.b+(b.b-a.b)*t)*shine,size*(.55+.6*random()))
      trait.setXYZW(k,gravity,drag,kinds[kind],random())
    }
    for(const array of grains.arrays) array.needsUpdate=true
  }
  function ring(x:number,z:number,radius:number,color:T.ColorRepresentation,shine=2.2,y=floor.value+.16) {
    const k=turn;turn=(turn+1)%rings
    a.set(color)
    place.setXYZW(k,x,y,z,radius)
    tone.setXYZW(k,a.r*shine,a.g*shine,a.b*shine,clock.value)
    place.needsUpdate=tone.needsUpdate=true
  }
  return {burst,ring,ground(y){floor.value=y},show(on){cloud.visible=bands.visible=on},dispose(){
    scene.remove(cloud,bands)
    grains.geometry.dispose();waves.geometry.dispose()
    material.dispose();front.dispose()
  }}
}

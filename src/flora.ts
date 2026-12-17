import * as T from 'three/webgpu'
import { cameraPosition, dot, instanceColor, positionGeometry, positionLocal, positionWorld, sin, smoothstep, uniform, vec3, vertexColor } from 'three/tsl'
import { noise, paint, random, Shapes, tau, type Point } from './geometry'
import { clock, cloudLight, gust, sun, traveler, windAt } from './weather'

const wake=uniform(new T.Vector3())

// Der zweite Druckpunkt folgt der Bewegung verzögert. An den Wurzeln ist die Auslenkung null.
export function herbs(strength:number,range:number) {
  const material=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const p=positionLocal,tip=positionGeometry.y.max(0)
  const delta=p.sub(traveler),behind=p.sub(wake)
  const press=smoothstep(.05,1,delta.length().div(gust)).oneMinus()
  const trace=smoothstep(.05,1,behind.length().div(gust)).oneMinus()
  const push=delta.xz.mul(press).add(behind.xz.mul(trace).mul(.57)).div(gust)
  const flutter=sin(p.x.mul(3.2).sub(p.z.mul(2.1)).sub(clock.mul(7.4)))
  const breeze=windAt(p).add(flutter.mul(.105)).mul(strength)
  const flex=tip.mul(tip.mul(.42).add(.56))
  const bend=vec3(breeze.add(push.x.mul(1.28)),press.add(trace.mul(.56)).mul(-.38).sub(breeze.abs().mul(.13)),
    breeze.mul(.46).add(push.y.mul(1.28)).add(flutter.mul(.021))).mul(flex)
  const fade=smoothstep(range*.66,range,delta.length()).mul(tip.mul(1.85).add(.28))
  material.positionNode=p.add(bend).sub(vec3(0,fade,0))
  const light=dot(positionWorld.sub(cameraPosition).normalize(),sun).saturate().pow(4)
  material.emissiveNode=vertexColor().rgb.mul(instanceColor).mul(vec3(1,.83,.59)).mul(light.mul(.32).add(.085))
  material.colorNode=vec3(cloudLight)
  return material
}

export function tuft(count:number) {
  const g=new Shapes(),rng=random(713)
  for(let i=0;i<count;i++){
    const a=i*2.4,u=Math.sin(a),v=Math.cos(a),r=.065+rng()*.28,x=u*r,z=v*r
    const w=.021+rng()*.024,h=.55-r*.53+rng()*.18
    const root=paint(0x214943,0x69813f,rng()),tip=paint(0x94cd71,0xfff7bf,rng())
    const k=g.point([x-v*w,-.105,z+u*w],root)
    g.point([x+v*w,-.105,z-u*w],root)
    const mid=paint(root,tip,.38)
    g.point([x+u*.053-v*w*.69,h*.61,z+v*.053+u*w*.69],mid)
    g.point([x+u*.053+v*w*.69,h*.61,z+v*.053-u*w*.69],mid)
    g.point([x+u*.24,h,z+v*.24],tip)
    g.indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
  return g.geometry()
}

// Zwei verschieden helle Hälften lassen auch schmale Blätter eine Mittelrippe zeigen.
function leaf(g:Shapes,base:Point,angle:number,length:number,rise:number,width:number,c:number) {
  const [x,y,z]=base,u=Math.cos(angle),v=Math.sin(angle)
  const p=(r:number,t:number,h:number):Point=>[x+u*length*r-v*width*t,y+rise*r+h,z+v*length*r+u*width*t]
  const k=g.point(base,paint(c,0x193e36,.61))
  g.point(p(.46,-1,.042),c)
  g.point(p(.48,0,.094),paint(c,0xe1f581,.39))
  g.point(p(.46,1,.055),paint(c,0x154943,.25))
  g.point(p(1,0,0),paint(c,0xfff8be,.24))
  g.indices.push(k,k+1,k+2,k+2,k+1,k+4,k,k+2,k+3,k+3,k+2,k+4)
}

function fern() {
  const g=new Shapes()
  for(let i=0;i<6;i++){
    const a=i*2.4,u=Math.cos(a),v=Math.sin(a),r=.29+i*.086
    const p=(t:number,w=0):Point=>[u*r*t-v*w,(.8-r*.6)*t+.27*Math.sin(t*2.9)-.06,v*r*t+u*w]
    for(let j=0;j<6;j++){
      const t=j/6
      g.quad(p(t,-.014),p(t,.014),p(t+1/6,.009),p(t+1/6,-.009),0x8cba46)
      if(!j) continue
      const c=paint(0x157357,0xc0e861,t*.87)
      for(const side of [-1,1]){
        const w=side*(.075+.125*Math.sin(t*3.5))
        const k=g.point(p(t),0x1a6951)
        g.point(p(t+.01,w*.75),c)
        g.point(p(t+.105,w),paint(c,0xedff9b,.32))
        g.point(p(t+.116,w*.45),c)
        g.indices.push(k,k+1,k+2,k,k+2,k+3)
      }
    }
  }
  return g.geometry()
}

function rosette() {
  const g=new Shapes()
  for(let i=0;i<15;i++){
    const r=i/15
    leaf(g,[0,-.035,0],i*2.4,.47-r*.39,.12+r*.43,.115-r*.057,i<10?0x359888:0x9fd76b)
  }
  return g.geometry()
}

function blossom(color:number,petals:number,cup:number,heart:number,pointed=false) {
  const g=new Shapes()
  for(let i=0;i<2;i++){
    const x=i?.16:-.11,z=i?-.13:.1,h=i?.46:.63,r=i?.098:.128
    const top:Point=[x,h,z]
    g.rod([x*.31,-.085,z*.31],top,.015,.008,0x579339,3)
    for(let j=0;j<3;j++) leaf(g,[x*.51,h*.26,z*.51],i*3+j*2.4,.21,.087+j*.044,.055,0x7cb348)
    for(let j=0;j<petals;j++){
      const a=tau*j/petals+i*.52,u=Math.cos(a),v=Math.sin(a),w=(pointed?2.29:2.86)/petals
      const lift=petals===6 && j%2===0?-.21:cup
      const p=(d:number,b:number,lift:number):Point=>[x+r*(u*d+v*b*w),h+r*(lift+v*d*.31),z+r*(v*d-u*b*w)]
      const tip=paint(color,0xfffddf,.19+.21*Math.cos(a)**2)
      const k=g.point(top,paint(color,heart,.58))
      g.point(p(.62,-.86,lift*.52),color)
      g.point(p(1,-.56,lift),tip)
      g.point(p(pointed?1.38:.91,0,lift*.88),tip)
      g.point(p(1,.56,lift+.08),tip)
      g.point(p(.62,.86,lift*.53),color)
      g.indices.push(k,k+1,k+2,k,k+2,k+3,k,k+3,k+4,k,k+4,k+5)
      if(lift<0) g.tri(p(.21,-.25,.055),p(.21,.25,.055),p(.75,0,-.075),0xffda45)
    }
    g.lump(x,h+.022,z,r*.36,r*.29,r*.36,heart)
  }
  return g.geometry()
}

function spike(plume:boolean) {
  const g=new Shapes()
  for(let i=0;i<3;i++){
    const a=i*2.4,x=.19*Math.cos(a),z=.19*Math.sin(a),h=.97-i*.14
    const p=(t:number,w=0):Point=>[x*t*t+w,h*t,z*t-w*.38]
    for(let j=0;j<3;j++){
      g.quad(p(j/3,-.013),p(j/3,.013),p((j+1)/3,.011),p((j+1)/3,-.011),plume?0xba8b36:0x488959)
      leaf(g,p(j*.14),a+j*2.4,.28,.29,.042,plume?0xceb947:0x46825d)
    }
    for(let j=0;j<14;j++){
      const t=j/14,s=.59+t*.37,b=j*2.4,u=Math.cos(b),v=Math.sin(b)
      const [l,y,d]=p(s),r=(plume?.044:.092)*(1-t*.6)
      const c=plume?paint(0xeb9d35,0xfff8ce,t):paint(0x5738b9,0xffbff1,t)
      const tip:Point=[l+u*r,y+(plume?.105:.056),d+v*r]
      g.quad(p(s),[l-v*r*.55,y+.039,d+u*r*.55],tip,[l+v*r*.55,y+.039,d-u*r*.55],c)
    }
  }
  return g.geometry()
}

function reeds() {
  const g=new Shapes()
  for(let i=0;i<3;i++){
    const a=i*2.4,x=.25*Math.sin(a),z=.25*Math.cos(a),h=1.04-i*.17
    g.rod([x*.35,-.13,z*.35],[x,h,z],.021,.012,0x7d923b,3)
    g.rod([x,h,z],[x*1.07,h+.22,z*1.07],.041,.033,0x9b5229,5)
    g.rod([x*1.07,h+.22,z*1.07],[x*1.11,h+.33,z*1.11],.019,0,0xffda7c,4)
    for(let j=0;j<4;j++) leaf(g,[x*.35,-.067,z*.35],a+j*1.73,.26+j*.048,.89-j*.16,.069,0x419367)
  }
  return g.geometry()
}

function models(){
  return {
    grass:tuft(15),fern:fern(),aloe:rosette(),oat:spike(true),lupine:spike(false),reed:reeds(),
    poppy:blossom(0xff3d29,5,.63,0x622442),daisy:blossom(0xfffbe2,9,.17,0xffb213),
    iris:blossom(0x6695ff,6,.87,0xffed8b),star:blossom(0xff7fb8,5,.37,0xffe394,true)
  }
}

type Species=keyof ReturnType<typeof models>
type Habitat={grass:number,rate:number,flowers:Species[]}
const habitats:Habitat[]=[
  {grass:0x98f9ca,rate:.93,flowers:['fern','fern','lupine','daisy']},
  {grass:0xed865d,rate:.35,flowers:['aloe','aloe','poppy','oat']},
  {grass:0xffefd5,rate:.39,flowers:['aloe','iris','oat','daisy']},
  {grass:0xaeecff,rate:.49,flowers:['aloe','iris','daisy']},
  {grass:0xe0a3ff,rate:.71,flowers:['star','lupine','lupine','iris']},
  {grass:0xffd570,rate:.88,flowers:['oat','oat','poppy','daisy']},
  {grass:0xe1ff99,rate:.95,flowers:['poppy','daisy','star','lupine','fern']},
  {grass:0xaafebe,rate:.91,flowers:['fern','iris','reed','reed']}
]
export const grassTints=habitats.map(h=>new T.Color(h.grass))

type Plant={kind:Species,x:number,y:number,z:number,angle:number,size:number,tint:number,shade:number,rank:number}
const fields=new WeakMap<T.Scene,{update:(p:T.Vector3)=>void,fraction:number}>()

export function updateFlora(scene:T.Scene,p:T.Vector3,dt:number){
  if(wake.value.distanceToSquared(p)>100) wake.value.copy(p)
  else wake.value.lerp(p,1-Math.exp(-6.3*dt))
  const field=fields.get(scene)
  field?.update(p)
  return field?.fraction??1
}

// Fünf mal fünf feste Weltzellen: nur die neu betretene Außenreihe muss nachwachsen.
export function meadow(scene:T.Scene,ground:(x:number,z:number)=>number,habitat:(x:number,z:number,y:number)=>number,
  patches:T.InstancedMesh[]) {
  const geometries=models(),material=herbs(.29,22)
  const beds:[number,number,number,number,Species[]][]=[
    [-4.05,41.8,1.08,1.85,['fern','lupine','daisy','star','daisy','poppy']],
    [-4.93,37.6,.71,1.53,['fern','poppy','daisy','poppy']],
    [-2.65,33.27,1.81,1.48,['star','lupine','star','daisy']],
    [.36,29.33,1.32,2.33,['daisy','lupine','fern']],
    [5.64,32.65,1.03,1.25,['fern','poppy','daisy']],
    [9.74,30.36,1.56,2.35,['star','star','lupine','fern']]
  ]
  const size=12
  function seed(i:number,j:number) {
    const rng=random(Math.imul(i,746411)^Math.imul(j,9344411)^361)
    const plants:Plant[]=[]
    function plant(x:number,z:number,bed?:Species){
      const y=ground(x,z),id=habitat(x,z,y)
      if(id<0) return
      const soil=habitats[id],patch=noise(x*.28,z*.28)
      if(!bed && rng()>soil.rate*(.42+patch)) return
      if(Math.abs(ground(x+.33,z)-y)>.27 || Math.abs(ground(x,z+.33)-y)>.27) return
      const species=soil.flowers,group=noise(x*.17+63,z*.17-11)
      const flower=rng()<.08+.71*Math.max(0,patch-.27)
      const kind=bed??(flower?species[Math.floor(group*species.length)]:'grass')
      plants.push({kind,x,y,z,angle:rng()*tau,size:(.59+rng()*.56)*(.72+patch*.57),shade:.78+rng()*.43,
        tint:kind==='grass'?soil.grass:0xffffff,rank:rng()*(bed?.44:flower?.78:1)})
    }
    for(let k=0;k<256;k++) plant((i+rng())*size,(j+rng())*size)
    for(const [u,v,w,d,palette] of beds){
      if(Math.floor(u/size)!==i || Math.floor(v/size)!==j) continue
      for(let k=0;k<Math.min(52,27*w*d);k++){
        const a=k*2.4,r=Math.sqrt(rng())
        plant(u+Math.sin(a)*w*r,v+Math.cos(a)*d*r,palette[k%palette.length])
      }
    }
    return plants
  }

  const cells=new Map<string,Plant[]>()
  const batches=new Map<Species,T.InstancedMesh>()
  const matrix=new T.Matrix4(),scale=new T.Vector3(),tint=new T.Color()
  const lastCheck=new T.Vector3(Infinity,Infinity,Infinity)
  let lastX=Infinity,lastZ=Infinity,lastFraction=0
  function update(p:T.Vector3) {
    if(p.distanceToSquared(lastCheck)>144){
      for(const patch of patches) patch.visible=patch.boundingSphere!.distanceToPoint(p)<124
      lastCheck.copy(p)
    }
    if(p.y>48 && p.y-ground(p.x,p.z)>48){
      if(lastX!==Infinity) for(const batch of batches.values()) batch.visible=false
      lastX=Infinity
      return
    }
    const x=Math.floor(p.x/size),z=Math.floor(p.z/size)
    if(x===lastX && z===lastZ && lastFraction===field.fraction) return
    lastX=x;lastZ=z;lastFraction=field.fraction
    const active=new Set<string>(),groups=new Map<Species,Plant[]>()
    for(let i=x-2;i<=x+2;i++) for(let j=z-2;j<=z+2;j++){
      const key=`${i}:${j}`
      active.add(key)
      if(!cells.has(key)) cells.set(key,seed(i,j))
      for(const plant of cells.get(key)!){
        if(plant.rank>field.fraction) continue
        const dx=Math.max(0,Math.abs(plant.x-(x+.5)*size)-size*.5)
        const dz=Math.max(0,Math.abs(plant.z-(z+.5)*size)-size*.5)
        if(dx*dx+dz*dz>24*24) continue
        if(!groups.has(plant.kind)) groups.set(plant.kind,[])
        groups.get(plant.kind)!.push(plant)
      }
    }
    for(const key of cells.keys()) if(!active.has(key)) cells.delete(key)
    for(const batch of batches.values()) batch.visible=false
    for(const [kind,plants] of groups){
      let batch=batches.get(kind)
      if(!batch || batch.instanceMatrix.count<plants.length){
        if(batch){scene.remove(batch);batch.dispose()}
        batch=new T.InstancedMesh(geometries[kind],material,T.MathUtils.ceilPowerOfTwo(plants.length+64))
        batch.receiveShadow=true
        batch.frustumCulled=false
        batch.layers.set(1)
        batches.set(kind,batch)
        scene.add(batch)
      }
      batch.visible=true
      batch.count=plants.length
      for(const [k,plant] of plants.entries()){
        const {angle,size,x,y,z}=plant
        batch.setMatrixAt(k,matrix.makeRotationY(angle).scale(scale.setScalar(size)).setPosition(x,y,z))
        batch.setColorAt(k,tint.set(plant.tint).multiplyScalar(plant.shade))
      }
      batch.instanceMatrix.needsUpdate=true
      batch.instanceColor!.needsUpdate=true
    }
  }
  const field={update,fraction:1}
  fields.set(scene,field)
  return (fraction:number)=>{
    field.fraction=fraction
    for(const patch of patches) patch.count=Math.round(patch.instanceMatrix.count*fraction)
  }
}

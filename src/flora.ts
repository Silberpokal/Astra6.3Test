import * as T from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, dot, float, instanceColor, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, sin, smoothstep, uniform, vec3, vec4, vertexColor } from 'three/tsl'
import { clamp, noise, paint, random, Shapes, tau } from './geometry'
import { bloomOf, tints, turf, type Plant as Bloom } from './trees/kraut'
import { clock, cloudLight, gust, sun, traveler, windAt } from './weather'

export { turf }
const wake=uniform(new T.Vector3())

// Der zweite Druckpunkt folgt der Bewegung verzögert. An den Wurzeln ist die Auslenkung null.
// living: Geometrie aus kraut.ts mit Leuchten und Nachgiebigkeit je Eckpunkt.
export function herbs(strength:number,range:number,living=false) {
  const material=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const nature=living?attribute<'vec2'>('nature','vec2'):undefined
  const p=positionLocal,tip=positionGeometry.y.max(0)
  const delta=p.sub(traveler),behind=p.sub(wake)
  const press=smoothstep(.05,1,delta.length().div(gust)).oneMinus()
  const trace=smoothstep(.05,1,behind.length().div(gust)).oneMinus()
  const push=delta.xz.mul(press).add(behind.xz.mul(trace).mul(.57)).div(gust)
  const flutter=sin(p.x.mul(3.2).sub(p.z.mul(2.1)).sub(clock.mul(7.4)))
  const breeze=windAt(p).add(flutter.mul(.105)).mul(strength)
  const flex=tip.mul(tip.mul(.42).add(.56)).mul(nature?nature.y:float(1))
  const bend=vec3(breeze.add(push.x.mul(1.28)),press.add(trace.mul(.56)).mul(-.38).sub(breeze.abs().mul(.13)),
    breeze.mul(.46).add(push.y.mul(1.28)).add(flutter.mul(.021))).mul(flex)
  const fade=smoothstep(range*.66,range,delta.length()).mul(tip.mul(1.85).add(.28))
  material.positionNode=p.add(bend).sub(vec3(0,fade,0))
  // Beide Blattseiten nehmen das Licht wie der Boden darunter auf, sonst wären die Rückseiten schwarz.
  const n=normalWorldGeometry,upward=n.mul(n.y.greaterThan(-.2).select(1,-1)).add(vec3(0,.5,0)).normalize()
  material.normalNode=cameraViewMatrix.mul(vec4(upward,0)).xyz
  const light=dot(positionWorld.sub(cameraPosition).normalize(),sun).saturate().pow(4),own=vertexColor().rgb.mul(instanceColor)
  const through=own.mul(vec3(1,.83,.59)).mul(light.mul(.32).add(.085))
  const pulse=sin(clock.mul(1.3).add(positionWorld.x.mul(.7)).add(positionWorld.z.mul(.5))).mul(.2).add(.9)
  material.emissiveNode=nature?through.add(own.mul(nature.x).mul(pulse)):through
  material.colorNode=vec3(cloudLight)
  return material
}

/** Grasbüschel ohne Eigenfarbe, für Wiesen mit gemischten Wuchsorten: `grassTints` bringt den Ton. */
export function tuft(count:number) {
  const g=new Shapes(),rng=random(713)
  for(let i=0;i<count;i++){
    const a=i*2.4,u=Math.sin(a),v=Math.cos(a),r=.065+rng()*.28,x=u*r,z=v*r
    const w=.021+rng()*.024,h=.55-r*.53+rng()*.18
    const root=paint(0x50606a,0x8c8c78,rng()),tip=paint(0xe4ecd8,0xffffff,rng()).multiplyScalar(1.15+rng()*.5)
    const k=g.point([x-v*w,-.105,z+u*w],root)
    g.point([x+v*w,-.105,z-u*w],root)
    const mid=paint(root,tip,.42)
    g.point([x+u*.053-v*w*.69,h*.61,z+v*.053+u*w*.69],mid)
    g.point([x+u*.053+v*w*.69,h*.61,z+v*.053-u*w*.69],mid)
    g.point([x+u*.24,h,z+v*.24],tip)
    g.indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
  return g.geometry()
}

/** rate: Dichte. bloom: wie oft statt Gras eine Blume steht. */
type Habitat={rate:number,bloom:number,flowers:Bloom[]}
const habitats:Habitat[]=[
  {rate:.93,bloom:1,flowers:['glocken','farn','sauerklee','farn','steinpilz']},
  {rate:.4,bloom:1.6,flowers:['feuerlilie','glutdistel','aschenaloe','kohlepilz']},
  {rate:.4,bloom:1.6,flowers:['steinauge','strandflieder','strandhafer','salzblume']},
  {rate:.5,bloom:1.4,flowers:['edelweiss','schneegloeckchen','schneepolster','eisblume']},
  {rate:.71,bloom:1.1,flowers:['kometenschweif','mondkugel','sternlilie','nebelspirale']},
  {rate:.88,bloom:1.1,flowers:['kornblume','hafer','mohn','schafgarbe','sonnenhut']},
  {rate:.9,bloom:1,flowers:['sonnentau','rohrkolben','wollgras','irrlicht','dotterblume']},
  {rate:.5,bloom:1.6,flowers:['seeigel','anemone','seefaecher','roehrenwurm']},
  {rate:.6,bloom:1.3,flowers:['sturmhut','heide','blitzdistel','steinbrech']},
  {rate:.62,bloom:1.2,flowers:['nachtkelch','spinnenlilie','blutfarn','dornranke']},
  // 10 und 11: Blütenpass und Seeufer.
  {rate:.95,bloom:1,flowers:['mohn','margerite','sternbluete','lupine','wiesenfarn']},
  {rate:.91,bloom:1,flowers:['wiesenfarn','iris','rohrkolben','dotterblume']}
]
/** Instanzfarben der Gräser: 0..9 Biome, 10 Blütenpass, 11 Seeufer. Gehören zu tuft() und turf(). */
export const grassTints=tints

type Plant={kind:Bloom|number,x:number,y:number,z:number,angle:number,size:number,shade:number,rank:number}
const fields=new WeakMap<T.Scene,{update:(p:T.Vector3)=>void,fraction:number}>()

export function updateFlora(scene:T.Scene,p:T.Vector3,dt:number){
  if(wake.value.distanceToSquared(p)>100) wake.value.copy(p)
  else wake.value.lerp(p,1-Math.exp(-6.3*dt))
  const field=fields.get(scene)
  field?.update(p)
  return field?.fraction??1
}

// Fünf mal fünf feste Weltzellen: nur die neu betretene Außenreihe muss nachwachsen.
/** moved läuft alle 12 m, für Bestände mit naher und ferner Fassung. */
export function meadow(scene:T.Scene,ground:(x:number,z:number)=>number,habitat:(x:number,z:number,y:number)=>number,
  patches:T.InstancedMesh[],moved?:(p:T.Vector3)=>void) {
  const material=herbs(.29,22,true)
  const beds:[number,number,number,number,Bloom[]][]=[
    [-4.05,41.8,1.08,1.85,['wiesenfarn','lupine','margerite','sternbluete','margerite','mohn']],
    [-4.93,37.6,.71,1.53,['wiesenfarn','mohn','margerite','mohn']],
    [-2.65,33.27,1.81,1.48,['sternbluete','lupine','sternbluete','margerite']],
    [.36,29.33,1.32,2.33,['margerite','lupine','wiesenfarn']],
    [5.64,32.65,1.03,1.25,['wiesenfarn','mohn','margerite']],
    [9.74,30.36,1.56,2.35,['sternbluete','sternbluete','lupine','wiesenfarn']]
  ]
  const size=12
  function seed(i:number,j:number) {
    const rng=random(Math.imul(i,746411)^Math.imul(j,9344411)^361)
    const plants:Plant[]=[]
    function plant(x:number,z:number,bed?:Bloom){
      const y=ground(x,z),id=habitat(x,z,y)
      if(id<0) return
      const soil=habitats[id],patch=noise(x*.28,z*.28)
      if(!bed && rng()>soil.rate*(.42+patch)) return
      if(Math.abs(ground(x+.33,z)-y)>.27 || Math.abs(ground(x,z+.33)-y)>.27) return
      const species=soil.flowers,group=clamp((noise(x*.17+63,z*.17-11)-.2)/.6,0,.999)
      const flower=rng()<(.08+.71*Math.max(0,patch-.27))*soil.bloom
      const kind=bed??(flower?species[Math.floor(group*species.length)]:id)
      plants.push({kind,x,y,z,angle:rng()*tau,size:(.59+rng()*.56)*(.72+patch*.57),shade:.78+rng()*.43,
        rank:rng()*(bed?.44:flower?.78:1)})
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
  const batches=new Map<Plant['kind'],T.InstancedMesh>()
  const matrix=new T.Matrix4(),scale=new T.Vector3(),tint=new T.Color()
  const lastCheck=new T.Vector3(Infinity,Infinity,Infinity)
  let lastX=Infinity,lastZ=Infinity,lastFraction=0
  function update(p:T.Vector3) {
    if(p.distanceToSquared(lastCheck)>144){
      for(const patch of patches) patch.visible=patch.boundingSphere!.distanceToPoint(p)<124
      moved?.(p)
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
    const active=new Set<string>(),groups=new Map<Plant['kind'],Plant[]>()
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
        batch=new T.InstancedMesh(typeof kind==='number'?turf(kind):bloomOf(kind),material,T.MathUtils.ceilPowerOfTwo(plants.length+64))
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
        if(typeof kind==='number') tint.copy(grassTints[kind]).multiplyScalar(plant.shade)
        else tint.setScalar(plant.shade*.5+.5)
        batch.setColorAt(k,tint)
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

import * as T from 'three/webgpu'
import { mix, normalWorldGeometry, positionLocal, positionWorld, sin, smoothstep, vec3, vertexColor } from 'three/tsl'
import R from '@dimforge/rapier3d-compat'
import { biome, sanctuary } from './biomes'
import { grassTints, herbs, meadow, tuft } from './flora'
import { noise, paint, random, Shapes, tau } from './geometry'
import { inHamlet } from './hamlets'
import { avenue, cascades, cottages, edge, goldfield, ground, river, trail } from './terrain'
import { homely, reach, type Growth } from './trees'
import { autumn } from './trees/heimat'
import { clock, cloudLight, sample, windAt } from './weather'

/** Standort eines Baums: Größe, Höhe und Drehung. */
type Spot={x:number,y:number,z:number,s:number,h:number,turn:number}
/** Überspringt Zufallszahlen der früheren Modelle, damit jeder Baum an seiner Stelle bleibt. */
const skip=(rng:()=>number,n:number)=>{for(let i=0;i<n;i++) rng()}

/** Alle Bäume einer Art: um Nami die feine Fassung mit Schatten, dahinter die einfache. */
function stand(scene:T.Scene,kind:Growth,spots:readonly Spot[]) {
  const obj=new T.Object3D(),total=Math.max(1,spots.length)
  const trees=spots.map(({x,y,z,s,h,turn})=>{
    const shade=noise(x*1.7,z*1.7),hue=noise(z*2.3+40,x*2.3),tone=.8+shade*.38
    obj.position.set(x,y,z)
    obj.rotation.set((shade-.5)*.06,turn,(hue-.5)*.06)
    obj.scale.set(s,h,s)
    obj.updateMatrix()
    return {x,z,matrix:obj.matrix.clone(),tint:new T.Color((.92+hue*.16)*tone,.98*tone,(1.06-hue*.16)*tone)}
  })
  const meshes=[kind.geometry,kind.far??kind.geometry].map((geometry,i)=>{
    const mesh=new T.InstancedMesh(geometry,kind.material,total)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(total*3),3).setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow=true
    mesh.castShadow=i===0
    mesh.name=`${kind.name} ${i?'fern':'nah'}`
    scene.add(mesh)
    return mesh
  })
  return (x:number,z:number,near:number)=>{
    const count=[0,0]
    for(const tree of trees){
      const d=Math.hypot(tree.x-x,tree.z-z)
      if(d>reach.value) continue
      const k=d<near?0:1
      meshes[k].setMatrixAt(count[k],tree.matrix)
      meshes[k].setColorAt(count[k]++,tree.tint)
    }
    meshes.forEach((mesh,k)=>{
      mesh.count=count[k]
      mesh.visible=count[k]>0
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.needsUpdate=true
      if(count[k]) mesh.computeBoundingSphere()
    })
  }
}

export type Canopy={center:T.Vector3,radius:number,tint:number}

/** Standorte der Ahorne, je Herbstton eine Liste. */
function maples(world:R.World) {
  const rng=random(617),canopies:Canopy[]=[],spots:Spot[][]=autumn.map(()=>[])
  skip(rng,192)
  function maple(x:number,z:number,s:number,tone:number) {
    const turn=rng()*tau
    skip(rng,21)
    if(trail(x,z)<4) return
    const y=ground(x,z)
    spots[tone].push({x,y,z,s,h:s,turn})
    canopies.push({center:new T.Vector3(x,y+4.55*s,z),radius:s*4.06,tint:autumn[tone]})
    world.createCollider(R.ColliderDesc.cylinder(s*1.21,s*.31).setTranslation(x,y+s,z))
  }
  for(const [i,[x,z,s]] of [[-16,35,1.3],[11,31,.85],[23,28,1.21],[-26,24,.96],[16,-33,.83],[-41,-14,1.46],
    [92,22,1.14],[105,17,.97],[88,6,.92],[99,1,1.11],[80,-7,1.32],[93,-16,1.21],[76,-26,1.28],
    [83,-31,1.06],[73,-41,.92],[82,-47,1.17],[73,-56,1.25],[84,-63,1.14]].entries()){
    maple(x,z,s,i%5)
  }
  for(let i=0;i<400;i++){
    const z=rng()*257-143,x=rng()*148+8,y=ground(x,z)
    const road=Math.abs(x-avenue(z))
    const grove=z<-10 && z>-71 && road<29
    if(road<4.7 || y<1.2 || y>34 || Math.abs(ground(x+.7,z)-y)>.7 ||
      (x<50 && z>-53 && z<50) || cottages.some(([a,b])=>Math.hypot(x-a,z-b)<8) ||
      canopies.some(c=>Math.hypot(x-c.center.x,z-c.center.z)<(grove?5.7:10)) ||
      (!grove && noise(x*.045,z*.045)<.48)) continue
    maple(x,z,.67+rng()*.76,Math.floor(rng()*autumn.length))
  }
  return {canopies,spots}
}

function goldenGrass(scene:T.Scene) {
  const rng=random(490),grain=new Shapes()
  const mat=herbs(.31,112)
  const p=positionWorld
  const wind=sin(p.x.mul(.48).add(p.z.mul(.24)).sub(clock.mul(2)))
  const swath=sample(p.xz.mul(.027)).r.mul(.52).add(wind.mul(.1)).add(.64)
  mat.colorNode=vec3(swath.mul(cloudLight))
  mat.emissiveNode=vertexColor().rgb.mul(vec3(.21,.185,.046)).mul(swath)
  for(let i=0;i<14;i++){
    const x=rng()*1.46-.73,z=rng()*1.46-.73,h=.42+rng()*.39
    const a=rng()*tau,u=Math.cos(a)*.033,v=Math.sin(a)*.033
    const k=grain.point([x-u,-.12,z-v],0x926121)
    grain.point([x+u,-.12,z+v],0x905318)
    grain.point([x+.05-u,h*.61,z-v],0xe69d0e)
    grain.point([x+.05+u,h*.61,z+v],0xeab21a)
    grain.point([x+.19,h,z+.064],0xffdf69)
    grain.indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
    if(i%2===0) {
      grain.quad([x+.124,h*.8,z+.04],[x+.172,h*.86,z+.064],[x+.235,h+.09,z+.09],[x+.157,h*.88,z+.042],0xffdd81)
      grain.tri([x+.179,h-.046,z+.068],[x+.256,h+.16,z+.09],[x+.207,h-.023,z+.075],0xffecbc)
    }
  }
  const model=grain.geometry()
  const patches:T.InstancedMesh[]=[]
  for(let a=0;a<4;a++) for(let b=0;b<7;b++){
    const places:T.Matrix4[]=[]
    for(let i=0;i<1490;i++){
      const x=38+a*29+rng()*29,z=-139+b*35+rng()*35
      const y=ground(x,z)
      if(y<.22 || y>27 || goldfield(x,z)<rng()*.84 || trail(x,z)<1.18+rng()*.87 ||
        Math.hypot(x-42,z+23)<6 ||
        Math.abs(ground(x+.6,z)-y)>.39 || Math.abs(ground(x,z+.6)-y)>.39 ||
        cottages.some(([u,v])=>Math.hypot(x-u,z-v)<4.8)) continue
      places.push(new T.Matrix4().makeRotationY(rng()*tau).scale(new T.Vector3(1,.67+rng()*.54,1)).setPosition(x,y,z))
    }
    if(!places.length) continue
    const patch=new T.InstancedMesh(model,mat,places.length)
    places.forEach((m,i)=>patch.setMatrixAt(i,m))
    patch.receiveShadow=true
    patch.layers.set(1)
    patch.computeBoundingSphere()
    patches.push(patch)
    scene.add(patch)
  }
  return patches
}

function habitat(x:number,z:number,y:number) {
  if(Math.max(Math.abs(x),Math.abs(z))>edge){
    if(sanctuary(x,z,28)>=0 || inHamlet(x,z)) return -1
    return biome(x,z)
  }
  if(y<.14 || y>56 || trail(x,z)<1.05 || (z<-33 && z>-56 && x>-35 && x<1) ||
    Math.hypot(x-42,z+23)<6 || Math.hypot(x+55,z-17)<6) return -1
  if(z>31 && z<52 && x>-16 && x<22){
    if(Math.hypot(x+3,z-38)<1.55 || Math.hypot(x-7,z-35)<1.85 || Math.hypot(x-6,z-42)<2.12) return -1
    if((Math.abs(x+5.7)<1.9 && Math.abs(z-35)<1.22) || (Math.abs(x-9)<1.9 && Math.abs(z-39.6)<1.25) ||
      (Math.abs(x+12)<1.9 && Math.abs(z-50)<1.22) || (Math.abs(x-19)<1.9 && Math.abs(z-45)<1.22)) return -1
  }
  if(cottages.some(([u,v])=>Math.abs(x-u)<3.9 && Math.abs(z-v)<3.7)) return -1
  if(y<1.65) return 11
  if(goldfield(x,z)>.38) return 5
  return y>27 || (z<-51 && Math.abs(x-river(z))<26)?0:10
}

function grassland(scene:T.Scene) {
  const rng=random(341),geometry=tuft(10),material=herbs(.28,89)
  const patches:T.InstancedMesh[]=[],scale=new T.Vector3(),tint=new T.Color()
  const bounds=[-edge,-96,-64,-32,0,32,64,96,edge]
  for(let a=0;a<bounds.length-1;a++) for(let b=0;b<bounds.length-1;b++){
    const places:T.Matrix4[]=[],colors:number[]=[]
    const u=bounds[a],v=bounds[b],w=bounds[a+1]-u,d=bounds[b+1]-v
    const pass=(u===-32 || u===0) && (v===0 || v===32)
    const count=pass?2660:w===32 && d===32?1010:w*d*.117
    for(let i=0;i<count;i++){
      const x=u+rng()*w,z=v+rng()*d,y=ground(x,z)
      const id=habitat(x,z,y)
      if(id<0 || id===5 || Math.abs(ground(x+.5,z)-y)>.43 || Math.abs(ground(x,z+.5)-y)>.43) continue
      const s=(.47+rng()*.72)*(.56+noise(x*.54,z*.54))
      places.push(new T.Matrix4().makeRotationY(rng()*tau).scale(scale.set(s,s*.84,s)).setPosition(x,y,z))
      colors.push(id)
    }
    if(!places.length) continue
    const patch=new T.InstancedMesh(geometry,material,places.length)
    places.forEach((m,i)=>{
      patch.setMatrixAt(i,m)
      patch.setColorAt(i,tint.copy(grassTints[colors[i]]).multiplyScalar(.74+rng()*.44))
    })
    patch.layers.set(1)
    patch.receiveShadow=true
    patch.computeBoundingSphere()
    patches.push(patch)
    scene.add(patch)
  }
  return patches
}

function gorgeBanks(scene:T.Scene,world:R.World,stones:Shapes) {
  const rng=random(922)
  const vines=new Shapes()
  for(const side of [-1,1]) for(let i=0;i<154;i++){
    const z=-62-rng()*89
    if(cascades.some(f=>f.side===side && Math.abs(f.z-z)<f.width*.5+1)) continue
    const r=.43+rng()**2*2.26
    const base=i%3===0
    const x=river(z)+side*(base?9.1+rng()*1.6:11+rng()*3.5)
    const y=base?-.31:ground(x,z)-.71
    const h=base?r*.72:r*1.76
    stones.lump(x,y,z,r,h,r*.87,paint(0x193545,0x34555b,rng()),rng()*tau)
    if(r>.93) world.createCollider(R.ColliderDesc.cylinder(h*.78,r*.76).setTranslation(x,y,z))
    for(let j=0;j<5;j++){
      const u=x-side*r*(.25+rng()*.63),v=z+r*(rng()-.5)
      const top=y+h*(.61+rng()*.23)
      const c=paint(0x0e4b35,0x9bbc3a,rng())
      vines.lump(u,top,v,r*.36,r*.15,r*.34,c)
      for(let n=0;n<5;n++){
        const a=n*2.4,d=r*.28
        vines.lump(u+Math.sin(a)*d,top+Math.cos(a)*.12,v+Math.cos(a)*d,d*.6,d*.67,d*.71,c,a)
      }
      if(base) continue
      const len=1+rng()*5
      vines.rod([u,top,v],[u-side*.38,top-len,v],.04,.012,c,4)
      for(let k=0;k<10;k++){
        const s=k%2?1:-1,l=k*.1,a=u-side*l*.38,b=top-l*len
        vines.quad([a,b,v],[a-.13*side,b-.05,v+.21*s],[a-side*.17,b-.36,v+.27*s],[a,b-.18,v+.05*s],c)
      }
    }
  }
  const leaves=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  leaves.positionNode=positionLocal.add(vec3(windAt(positionLocal).mul(.074),0,0))
  vines.mesh(scene,leaves)
}

export function garden(scene:T.Scene,world:R.World) {
  const rng=random(735),stones=new Shapes()
  const blooming:Spot[][]=[[],[]],cedars:Spot[][]=[[],[]]
  function cherry(x:number,z:number,s:number) {
    const y=ground(x,z),turn=rng()*tau
    skip(rng,136)
    blooming[noise(x*3.1,z*3.1)<.5?0:1].push({x,y,z,s,h:s,turn})
    world.createCollider(R.ColliderDesc.cylinder(s*1.58,.43*s).setTranslation(x,y+1.47*s,z))
  }
  for(const [x,z,s] of [[-7.85,37,1.13],[9.2,36,1.27],[-9.6,29,1.07],[16,25,.92],
    [-12,23,.8],[21,20,1.14],[0,-24,.68],[-20,-30,.78],[-27,-28,.84]]) cherry(x,z,s)
  skip(rng,256)
  const {canopies,spots}=maples(world)
  const straw=goldenGrass(scene)
  gorgeBanks(scene,world,stones)
  for(let i=0;i<7900;i++) {
    const x=(rng()-.5)*(2*edge-5),z=(rng()-.5)*(2*edge-5),y=ground(x,z)
    if(goldfield(x,z)>.34 || (x>36 && Math.abs(z)<44) || (z<-46 && Math.abs(x)<27)) continue
    if(y<.52 || y>48+noise(x,z)*11 || Math.abs(ground(x+.7,z)-y)>1 || trail(x,z)<3.7 || (z<-25 && z>-57 && x>-34 && x<3) ||
      (z>14 && z<61 && Math.abs(x-2)<26) || Math.hypot(x-42,z+23)<6 || Math.hypot(x+55,z-17)<6) continue
    const s=.42+rng()**2*1.15
    if(rng()<.021 && y<26) cherry(x,z,s*.88)
    else if(noise(x*.074,z*.074)>.28) {
      cedars[noise(x*.031+70,z*.031)<.5?0:1].push({x,y,z,s,h:s*(.87+rng()*.72),turn:rng()*tau})
      world.createCollider(R.ColliderDesc.cylinder(s*1.66,s*.19).setTranslation(x,y+s,z))
    }
  }
  for(let i=0;i<1100;i++){
    const x=(rng()-.5)*144,z=(rng()-.5)*135,y=ground(x,z)
    if(y<-.4 || trail(x,z)<2.9 || (z>30 && z<61 && Math.abs(x-2)<26)) continue
    const s=.16+rng()**3*(Math.abs(x)<13?.84:2.13)
    stones.lump(x,y-.1*s,z,s,s*.73,s*.79,paint(0x344659,0x968474,rng()),rng()*tau)
    if(s>.83) world.createCollider(R.ColliderDesc.ball(s*.68).setTranslation(x,y-s*.1,z))
  }
  const mineral=new T.MeshLambertNodeMaterial({side:T.DoubleSide})
  const rock=sample(positionWorld.xz.add(positionWorld.y.mul(.63)).mul(.31))
  const moss=smoothstep(.63,1.2,normalWorldGeometry.y.add(rock.r.mul(.58)))
  mineral.colorNode=mix(vertexColor().rgb,vec3(.19,.34,.087),moss).mul(rock.g.mul(.91).add(.44))
  stones.mesh(scene,mineral)
  const groups=[...blooming,...cedars,...spots],stands=homely().map((kind,i)=>stand(scene,kind,groups[i]))
  const density=meadow(scene,ground,habitat,[...straw,...grassland(scene)])
  let lastX=Infinity,lastZ=Infinity,range=0
  /** Verteilt die Bäume neu auf nah und fern, sobald Nami ein Stück weiter ist oder sich die Qualität ändert. */
  function update({x,z}:T.Vector3) {
    if(Math.hypot(x-lastX,z-lastZ)<7 && reach.value===range) return
    lastX=x;lastZ=z;range=reach.value
    // Von den schmalen Zedern stehen Hunderte am Hang, deshalb reicht ihre feine Fassung am wenigsten weit.
    stands.forEach((arrange,i)=>arrange(x,z,range*(i===2 || i===3?.09:.15)))
  }
  return {canopies,density,update}
}

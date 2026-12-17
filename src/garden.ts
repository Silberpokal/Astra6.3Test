import * as T from 'three/webgpu'
import { cameraPosition, dot, instanceColor, mix, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, sin, smoothstep, vec2, vec3, vertexColor } from 'three/tsl'
import R from '@dimforge/rapier3d-compat'
import { biome, sanctuary } from './biomes'
import { grassTints, herbs, meadow, tuft } from './flora'
import { noise, paint, random, Shapes, tau, type Point } from './geometry'
import { inHamlet } from './hamlets'
import { avenue, cascades, cottages, edge, goldfield, ground, river, trail } from './terrain'
import { clock, cloudLight, gust, sample, sun, traveler, windAt } from './weather'

function instances(scene:T.Scene,model:Shapes,locations:T.Matrix4[],material:T.Material,shadow=true) {
  const mesh=new T.InstancedMesh(model.geometry(),material,locations.length)
  locations.forEach((m,i)=>mesh.setMatrixAt(i,m))
  mesh.receiveShadow=true
  mesh.castShadow=shadow
  scene.add(mesh)
  return mesh
}

// Im schmalen Sichtkorridor zum Sattel sollen nur einzelne Blätter, keine ganzen Kronen stehen.
const sight=traveler.add(vec3(0,1,0)).sub(cameraPosition)
const along=dot(positionWorld.sub(cameraPosition),sight).div(dot(sight,sight).max(.01)).saturate()
const clearance=positionWorld.sub(cameraPosition.add(sight.mul(along))).length()
const crownMask=clearance.greaterThan(gust.mul(.32).add(.63).add(along.oneMinus().mul(.55)))
const mapleWind=windAt(positionLocal).mul(.11).add(sin(clock.mul(12).add(positionLocal.x.mul(2.3)).sub(positionLocal.z)).mul(.026))
const toCanopy=positionLocal.sub(traveler)
const blast=smoothstep(0,1,toCanopy.length().div(gust.mul(1.37))).oneMinus()
const maplePosition=positionLocal.add(vec3(mapleWind,mapleWind.mul(.36),mapleWind.mul(.47)).mul(positionGeometry.y.add(.83)))
  .add(toCanopy.mul(blast).mul(.42))

function foliage(strength:number) {
  const material=new T.MeshLambertNodeMaterial({vertexColors:true,side:T.DoubleSide})
  const p=positionLocal
  const wind=windAt(p)
  const tip=positionGeometry.y.max(0)
  const delta=p.sub(traveler)
  const influence=smoothstep(0,1,delta.length().div(gust)).oneMinus()
  const flex=tip.add(.63)
  const sway=wind.mul(strength).mul(flex).mul(influence.mul(2).add(1))
  material.positionNode=p.add(vec3(sway,sway.mul(.25),sway.mul(.48)))
  material.maskNode=crownMask
  const backlit=dot(positionWorld.sub(cameraPosition).normalize(),sun).saturate().pow(4)
  material.emissiveNode=vertexColor().rgb.mul(vec3(1,.72,.29)).mul(backlit.mul(.31).add(.056))
  material.colorNode=vec3(cloudLight)
  return material
}

function crownSpray(scene:T.Scene,crowns:T.Matrix4[],autumn?:T.Color[]) {
  const rng=random(55)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const brush=canvas.getContext('2d')!
  for(let i=0;i<(autumn?108:73);i++){
    const a=i*2.4,r=101*Math.sqrt(rng())
    brush.save()
    brush.translate(128+Math.cos(a)*r,128+Math.sin(a)*r)
    brush.rotate(rng()*tau)
    const size=5+rng()*12
    if(autumn) {
      brush.fillStyle=['#fff9cb','#faa240','#ffe698','#fff2bb'][i%4]
      brush.beginPath()
      for(let j=0;j<14;j++) {
        const ang=tau*j/14,r=size*(j%2===0?1:.34)
        brush.lineTo(r*Math.sin(ang),r*Math.cos(ang))
      }
      brush.fill()
      brush.restore()
      continue
    }
    brush.fillStyle=['#ffc9df','#faf0df','#ffb1c3','#ffedf3','#fff7f6'][i%5]
    for(let j=0;j<5;j++){
      brush.rotate(tau/5)
      brush.beginPath()
      brush.moveTo(0,0)
      brush.bezierCurveTo(-.71*size,-.23*size,-.57*size,-size,-.18*size,-size)
      brush.lineTo(0,-size*.84)
      brush.lineTo(.16*size,-size)
      brush.bezierCurveTo(.59*size,-size,.63*size,-.21*size,0,0)
      brush.fill()
    }
    brush.fillStyle='#ed6c86'
    brush.beginPath();brush.arc(0,0,size*.29,0,tau);brush.fill()
    brush.fillStyle='#ffe283'
    brush.fillRect(-1.8,-1.8,3.6,3.6)
    brush.restore()
  }
  const flowers=new T.CanvasTexture(canvas)
  flowers.colorSpace=T.SRGBColorSpace
  const material=foliage(autumn ? .149 : .106)
  material.colorNode=null
  material.map=flowers
  material.alphaTest=.36
  if(autumn) {
    material.positionNode=maplePosition.add(vec3(0,windAt(positionLocal).mul(.069),0))
    material.emissiveNode=instanceColor.mul(vec3(1,.65,.23)).mul(.23)
  }
  const branch=new Shapes(),uv:number[]=[]
  const sprays=autumn?30:58
  for(let i=0;i<sprays;i++){
    const a=i*2.4,y=(i+.5)*2/sprays-1,r=Math.sqrt(1-y*y)
    const u=Math.cos(a),v=Math.sin(a),s=(autumn ? .32 : .17)+rng()*.16
    const point=(h:number,w:number):Point=>[
      u*(r*.81-h*y*s)+v*w*s,y*.52+r*h*s+rng()*.16,v*(r*.81-h*y*s)-u*w*s
    ]
    const c=autumn?paint(0xe0996a,0xfffcea,y*.54+.55):paint(0xed679b,0xffeffe,y*.45+rng()*.48+.39)
    branch.quad(point(-1,-1),point(-1,1),point(1,1),point(1,-1),c)
    uv.push(0,0,1,0,1,1,0,1)
  }
  const spray=instances(scene,branch,crowns,material,false)
  autumn?.forEach((c,i)=>spray.setColorAt(i,c))
  spray.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  spray.layers.set(1)
}

export type Canopy={center:T.Vector3,radius:number,tint:number}

function maples(scene:T.Scene,world:R.World,wood:Shapes) {
  const rng=random(617)
  const leafage=new Shapes(),groups:T.Matrix4[]=[],tints:T.Color[]=[],canopies:Canopy[]=[]
  const palette=[0xe3260a,0xab1404,0xff7a08,0xe34106,0xffab08,0x9db439]
  for(let i=0;i<9;i++){
    const a=i*2.4,r=i/12
    leafage.lump(r*Math.cos(a),.1-.24*r,r*Math.sin(a),.48-r*.24,.34-r*.17,.48-r*.21,
      paint(0xfff4ce,0x98422b,r),a)
  }
  for(let i=0;i<48;i++){
    const a=i*2.4,r=Math.sqrt(rng()),x=Math.cos(a)*r,z=Math.sin(a)*r
    const y=.29-r*.54+rng()*.42,w=.052+rng()*.085
    const c=paint(0xce5830,0xfff4de,.38+y+rng()*.43)
    leafage.tri([x-w,y,z],[x,y+w,z-w],[x+w,y-.06,z+w],c)
    leafage.tri([x,y,z-w],[x+w,y+.07,z],[x-.06,y,z+w],c)
  }
  function maple(x:number,z:number,s:number,tint:number) {
    const y=ground(x,z),twist=rng()*tau
    const at=(a:number,d:number,h:number):Point=>[x+Math.cos(a)*d*s,y+h*s,z+Math.sin(a)*d*s]
    const fork=at(twist,.38,2.14)
    wood.rod(at(twist,0,-.48),fork,s*.32,s*.21,0x45231f)
    for(let i=0;i<7;i++){
      const a=twist+i*2.4,r=.39+i*.36,h=5.9-i*.41+rng()*.56
      const elbow=at(a,r*.75,h-.78)
      wood.rod(fork,elbow,.16*s,.088*s,0x512424,6)
      for(const sign of [-1,1]){
        const tip=at(a+sign*.36,r+.46,h)
        wood.rod(elbow,tip,s*.1,s*.025,0x642922,5)
        groups.push(new T.Matrix4().makeRotationY(a).scale(new T.Vector3(1.76*s,1.42*s,1.56*s)).setPosition(...tip))
        tints.push(paint(tint,0xffad19,rng()**2*.24))
      }
    }
    canopies.push({center:new T.Vector3(x,y+4.55*s,z),radius:s*4.06,tint})
    world.createCollider(R.ColliderDesc.cylinder(s*1.21,s*.31).setTranslation(x,y+s,z))
  }
  for(const [i,[x,z,s]] of [[-16,35,1.3],[11,31,.85],[23,28,1.21],[-26,24,.96],[16,-33,.83],[-41,-14,1.46],
    [92,22,1.14],[105,17,.97],[88,6,.92],[99,1,1.11],[80,-7,1.32],[93,-16,1.21],[76,-26,1.28],
    [83,-31,1.06],[73,-41,.92],[82,-47,1.17],[73,-56,1.25],[84,-63,1.14]].entries()){
    maple(x,z,s,palette[i%5])
  }
  for(let i=0;i<400;i++){
    const z=rng()*257-143,x=rng()*148+8,y=ground(x,z)
    const road=Math.abs(x-avenue(z))
    const grove=z<-10 && z>-71 && road<29
    if(road<4.7 || y<1.2 || y>34 || Math.abs(ground(x+.7,z)-y)>.7 ||
      (x<50 && z>-53 && z<50) || cottages.some(([a,b])=>Math.hypot(x-a,z-b)<8) ||
      canopies.some(c=>Math.hypot(x-c.center.x,z-c.center.z)<(grove?5.7:10)) ||
      (!grove && noise(x*.045,z*.045)<.48)) continue
    maple(x,z,.67+rng()*.76,palette[Math.floor(rng()*palette.length)])
  }
  const leaves=new T.MeshLambertNodeMaterial({vertexColors:true,side:T.DoubleSide})
  leaves.positionNode=maplePosition
  leaves.maskNode=clearance.greaterThan(3.7)
  leaves.colorNode=vec3(sample(positionWorld.xz.add(positionWorld.y.mul(.66)).mul(.45)).g.mul(.87).add(.61))
  const light=dot(positionWorld.sub(cameraPosition).normalize(),sun).saturate().pow(3)
  leaves.emissiveNode=instanceColor.mul(vec3(1,.52,.12)).mul(light.mul(.21).add(.024)).mul(vertexColor().r)
  const trees=instances(scene,leafage,groups,leaves)
  tints.forEach((c,i)=>trees.setColorAt(i,c))
  crownSpray(scene,groups,tints)
  return canopies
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
  if(y<1.65) return 7
  if(goldfield(x,z)>.38) return 5
  return y>27 || (z<-51 && Math.abs(x-river(z))<26)?0:6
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
  const rng=random(735)
  function place(x:number,y:number,z:number,s:number,h=s) {
    return new T.Matrix4().makeRotationY(rng()*tau).scale(new T.Vector3(s,h,s)).setPosition(x,y,z)
  }
  const stems=new Shapes(), bloom=new Shapes(), cedar=new Shapes(), stones=new Shapes()
  const crowns:T.Matrix4[]=[],trees:T.Matrix4[]=[]
  for(let i=0;i<8;i++) {
    const a=i*2.4, r=i/13
    bloom.lump(Math.cos(a)*r,.09-r*.26,Math.sin(a)*r,.56-r*.29,.45-r*.22,.51-r*.2,
      paint(0xffacc3,0xb63167,r*1.46),a)
  }
  function cherry(x:number,z:number,s:number) {
    const y=ground(x,z), twist=rng()*tau
    const p=(a:number,d:number,h:number):Point=>[x+Math.cos(a)*s*d,y+h*s,z+Math.sin(a)*s*d]
    const bark=0x47283a, light=0x693645
    const elbow=p(twist,.49,1.76),fork=p(twist+.8,.26,3.06)
    stems.rod(p(0,0,-.74),elbow,s*.47,s*.32,bark)
    stems.rod(elbow,fork,s*.33,s*.26,bark)
    for(let j=0;j<8;j++) {
      const a=twist+j*2.4
      stems.rod(p(a,.11,.65),p(a,.94,-.23),.2*s,.06*s,bark,5)
      const h=3.4+j*.32+rng()*.44,d=2.1-j*.16+rng()*.65
      const b=p(a,d*.74,h-.87),tip=p(a+.34,d,h)
      stems.rod(j<2?elbow:fork,b,.166*s,.117*s,bark,6)
      stems.rod(b,tip,.12*s,.056*s,light,6)
      for(let k=-1;k<=1;k++){
        const t=p(a+.31+k*.42,d+.44+rng()*.63,h+.61+rng()*.54)
        stems.rod(k>0?b:tip,t,s*.073,s*.018,bark,5)
        crowns.push(place(...t,s*(.91+rng()*.91),s*(.87+rng()*.51)))
      }
    }
    world.createCollider(R.ColliderDesc.cylinder(s*1.58,.43*s).setTranslation(x,y+1.47*s,z))
  }
  for(const [x,z,s] of [[-7.85,37,1.13],[9.2,36,1.27],[-9.6,29,1.07],[16,25,.92],
    [-12,23,.8],[21,20,1.14],[0,-24,.68],[-20,-30,.78],[-27,-28,.84]]) cherry(x,z,s)
  cedar.rod([0,-.48,0],[0,4,0],.18,.04,0x412338,6)
  for(let i=0;i<8;i++){
    const r=1.17-i*.123,y=.84+i*.59
    const c=paint(0x0a3436,0x519d70,i/8)
    for(let j=0;j<8;j++){
      const a=tau*j/8+i*1.2,b=a+tau/8
      const x=Math.cos(a),z=Math.sin(a),w=r*(.67+rng()*.54)
      const left:Point=[w*(x+z*.31),y+rng()*.27,w*(z-x*.31)]
      const mid:Point=[w*x,y-.12+rng()*.4,w*z]
      const right:Point=[w*(x-z*.32),y+.21,w*(z+x*.32)]
      const top:Point=[0,y+1.43,0]
      cedar.tri(left,top,mid,c)
      cedar.tri(mid,top,right,paint(c,0x97b962,rng()*.21))
      cedar.tri(right,top,[.58*r*Math.cos(b),y+.34,.58*r*Math.sin(b)],c)
    }
  }
  const canopies=maples(scene,world,stems)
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
      trees.push(place(x,y,z,s,s*(.87+rng()*.72)))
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
  const wood=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const p=positionWorld
  const fiber=sample(vec2(p.x.add(p.z),p.y.mul(.18)).mul(.71))
  wood.colorNode=vec3(fiber.g.mul(1.39).add(.41))
  stems.mesh(scene,wood)
  const mineral=new T.MeshLambertNodeMaterial({side:T.DoubleSide})
  const rock=sample(p.xz.add(p.y.mul(.63)).mul(.31))
  const moss=smoothstep(.63,1.2,normalWorldGeometry.y.add(rock.r.mul(.58)))
  mineral.colorNode=mix(vertexColor().rgb,vec3(.19,.34,.087),moss).mul(rock.g.mul(.91).add(.44))
  stones.mesh(scene,mineral)
  const sakura=foliage(.056)
  sakura.colorNode=vec3(sample(p.xz.add(p.y).mul(.21)).g.mul(.81).add(.54))
  instances(scene,bloom,crowns,sakura)
  crownSpray(scene,crowns)
  instances(scene,cedar,trees,foliage(.013))
  const density=meadow(scene,ground,habitat,[...straw,...grassland(scene)])
  return {canopies,density}
}

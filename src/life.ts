import * as T from 'three/webgpu'
import { clamp, matte, paint, pigment, random, Shapes, smooth, tau, type Point } from './geometry'
import { floor } from './terrain'
import { gust, traveler } from './weather'
import type { Canopy } from './garden'
import { village } from './village'
import { hamlets, inHamlet } from './hamlets'
import { biome, kin, sanctuary } from './biomes'

function wildlife(scene:T.Scene){
  const hare=new Shapes(),fox=new Shapes()
  for(const animal of [hare,fox]){
    const red=animal===fox,c=red?0xd65928:0xfff3d6
    animal.lump(0,.24,0,.19,.21,red?.41:.27,c)
    animal.lump(0,.38,.24,.19,.18,.19,c)
    animal.lump(0,.32,.36,.126,.085,.12,0xfff7dd)
    animal.lump(0,.35,.456,.04,.035,.031,0x281932)
    for(const s of [-1,1]){
      animal.lump(s*.095,.42,.364,.026,.031,.026,0x241521)
      animal.rod([s*.08,.47,.24],[s*.137,red?.66:.81,.16],.071,red?0:.037,c,5)
      animal.lump(s*.117,.11,-.13,.086,.146,.152,c)
      animal.lump(s*.097,.09,.16,.068,.123,.081,0xfff3de)
    }
    if(red){
      animal.rod([0,.21,-.24],[0,.32,-.67],.064,.149,c)
      animal.rod([0,.32,-.67],[0,.46,-.86],.149,.013,0xfff3de)
    }else animal.lump(0,.28,-.23,.104,.104,.104,0xffffff)
  }
  const obj=new T.Object3D()
  const packs=[hare,fox].map(model=>{
    const mesh=new T.InstancedMesh(model.geometry(),matte,12)
    mesh.frustumCulled=false
    mesh.castShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  })
  return (t:number)=>{
    const p=traveler.value
    for(const mesh of packs) mesh.count=0
    const cx=Math.round(p.x/64),cz=Math.round(p.z/64)
    const town=hamlets.find(site=>(site.x-p.x)**2+(site.z-p.z)**2<105**2)
    for(let i=0;i<12;i++){
      const local=i<3
      const x=local?town?town.x+[-4,4,-.6][i]:[-5,7,11][i]:(cx+(i%3)-1)*64+18
      const z=local?town?town.z+[5.2,2.1,7.8][i]:[32,46,33][i]:(cz+Math.floor(i/3)-2)*64-9
      if(Math.hypot(x-p.x,z-p.z)>92 || sanctuary(x,z,43)>=0 ||
        (!local && (Math.max(Math.abs(x),Math.abs(z))<192 || inHamlet(x,z)))) continue
      const red=i===1 || (x+z)%3===0,mesh=packs[red?1:0]
      const a=(t*.68+x*.73+z),r=local?1.23:4
      const u=x+Math.sin(a)*r,v=z+Math.cos(a)*r*.58
      const hop=Math.max(0,Math.sin(t*8+x))*(red?.083:.29)
      obj.position.set(u,floor(u,v)+hop,v)
      obj.rotation.set(-hop*.65,Math.atan2(Math.cos(a),-.58*Math.sin(a)),0)
      obj.scale.setScalar(red?1.26:.9)
      obj.updateMatrix()
      mesh.setMatrixAt(mesh.count++,obj.matrix)
    }
    for(const mesh of packs){
      mesh.visible=mesh.count>0
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=true
    }
  }
}

function flock(scene:T.Scene) {
  const rng=random(410),body=new Shapes(),wingRoot=new Shapes(),feathers=new Shapes()
  body.lump(0,0,0,.083,.085,.26,0xfff1d6)
  body.lump(0,.057,-.188,.068,.072,.086,0x203043)
  body.rod([0,.048,-.23],[0,.043,-.351],.029,.003,0xf59538,5)
  for(const s of [-1,1]) body.tri([0,0,.13],[s*.14,.026,.42],[s*.05,0,.12],0x17253d)
  wingRoot.quad([0,0,-.12],[.34,.091,-.16],[.34,.091,.127],[0,0,.13],0xfff2df)
  for(let i=0;i<6;i++){
    const z=-.16+i*.043,w=.43-i*.045
    feathers.quad([0,0,z],[w,-.063,z+.134],[w-.066,-.055,z+.156],[0,0,z+.071],i<2?0x273149:0x444258)
  }
  const birds=Array.from({length:44},(_,i)=>{
    const p=new T.Vector3((rng()-.5)*36,10+rng()*11,12+rng()*13)
    if(i<6) p.set(1+rng()*3,0,31+rng()*4)
    if(i>=22) p.set(19+rng()*12,6+rng()*5,-20+rng()*16)
    p.y=Math.max(floor(p.x,p.z)+(i<6?.105:2),p.y)
    return {p,v:new T.Vector3(3+rng(),0,-2),phase:rng()*tau,alarm:0,lean:0,resting:i<6}
  })
  const bodies=new T.InstancedMesh(body.geometry(),matte,birds.length)
  const wings=new T.InstancedMesh(wingRoot.geometry(),matte,birds.length*2)
  const tips=new T.InstancedMesh(feathers.geometry(),matte,birds.length*2)
  for(const mesh of [bodies,wings,tips]) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.castShadow=true
    mesh.frustumCulled=false
    scene.add(mesh)
  }
  const base=new T.Object3D(),wing=new T.Object3D(),tip=new T.Object3D()
  tip.position.set(.34,.091,0)
  const delta=new T.Vector3(),center=new T.Vector3(),align=new T.Vector3(),force=new T.Vector3()
  return (dt:number,t:number)=>{
    bodies.visible=wings.visible=tips.visible=traveler.value.lengthSq()<180**2
    if(!bodies.visible) return 0
    let startled=0
    for(const [i,bird] of birds.entries()) {
      const {p,v}=bird
      let count=0
      center.setScalar(0);align.setScalar(0);force.setScalar(0)
      for(const other of birds) {
        const d=delta.subVectors(p,other.p).lengthSq()
        if(d===0 || d>72) continue
        if(d<4) force.addScaledVector(delta,5/(.1+d))
        center.add(other.p);align.add(other.v);count++
      }
      if(count){
        force.addScaledVector(center.divideScalar(count).sub(p),.42)
        force.addScaledVector(align.divideScalar(count).sub(v),.83)
      }
      const a=t*.195+(i>=22?Math.PI:0)+i*.024
      const target=delta.set(29*Math.sin(a),16+Math.sin(a*2+i)*3,24*Math.cos(a))
      force.addScaledVector(target.sub(p),.25)
      const away=delta.subVectors(p,traveler.value)
      const distance=away.length()
      if(distance<(bird.resting?3.6:6)+gust.value) {
        bird.resting=false
        bird.alarm=1
        force.addScaledVector(away,22/Math.max(.2,distance))
        force.y+=23
      }
      bird.alarm=Math.max(0,bird.alarm-dt*.74)
      if(bird.alarm) startled++
      const ahead=floor(p.x+v.x*.39,p.z+v.z*.39)
      force.y+=Math.max(0,ahead+2.3-p.y)*7
      if(!bird.resting) {
        const curve=(v.x*force.z-v.z*force.x)/Math.max(1,v.lengthSq())
        bird.lean=T.MathUtils.damp(bird.lean,clamp(curve,-.72,.72),5,dt)
        v.addScaledVector(force,dt).clampLength(2,6.5+bird.alarm*5)
        p.addScaledVector(v,dt)
      }
      p.y=Math.max(p.y,floor(p.x,p.z)+.105)
      base.position.copy(p)
      const glide=smooth(Math.cos(t*1.07+i*.72),-.35,.52)*(1-bird.alarm)
      base.rotation.set(bird.resting?.076*Math.sin(t*4+i):Math.atan2(v.y,Math.hypot(v.x,v.z)),
        Math.atan2(-v.x,-v.z),bird.lean,'YXZ')
      base.updateMatrix()
      bodies.setMatrixAt(i,base.matrix)
      bird.phase+=dt*(14+bird.alarm*12+Math.sin(i)*1.8)
      for(const s of [-1,1]){
        const effort=.68+.31*bird.alarm-.63*glide
        wing.rotation.z=bird.resting?-s*.81:s*(Math.sin(bird.phase)*effort-.14)
        wing.scale.setScalar(bird.resting?.22:1)
        wing.scale.x*=s
        wing.updateMatrix()
        const k=i*2+Number(s>0)
        wings.setMatrixAt(k,wing.matrix.premultiply(base.matrix))
        tip.rotation.z=bird.resting?-.42:-.38*Math.cos(bird.phase)*effort
        tip.updateMatrix()
        tips.setMatrixAt(k,tip.matrix.premultiply(wing.matrix))
      }
    }
    bodies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=tips.instanceMatrix.needsUpdate=true
    return startled
  }
}

function butterflies(scene:T.Scene) {
  const rng=random(331),wings=new Shapes()
  for(const [x,z,w,h] of [[.081,-.034,.071,.061],[.048,.039,.042,.046]]) {
    for(let j=0;j<12;j++){
      const tip=(a:number,r:number):Point=>[x+w*r*Math.cos(a),.014*r,z+h*r*Math.sin(a)]
      const a=j*tau/12,b=(j+1)*tau/12
      wings.quad(tip(a,.76),tip(b,.76),tip(b,1),tip(a,1),0x271c30)
      wings.tri([x,0,z],tip(a,.78),tip(b,.78),paint(0xff6418,0xffdb39,j/11))
      if(j%2===0) wings.lump(...tip(a,.89),.006,.004,.006,0xffedb4)
    }
  }
  wings.tri([0,0,.03],[.054,0,-.051],[.057,0,.047],0xff931e)
  wings.lump(0,0,0,.009,.01,.057,0x271c30)
  const bugs=Array.from({length:110},(_,i)=>{
    const x=i<19?(rng()-.5)*13:(rng()-.5)*84,z=i<19?31+rng()*11:(rng()-.5)*96
    return {x,z,offset:new T.Vector3(),phase:tau*rng()}
  })
  const swarm=new T.InstancedMesh(wings.geometry(),pigment,bugs.length*2)
  swarm.frustumCulled=false
  swarm.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(swarm)
  const obj=new T.Object3D(),delta=new T.Vector3(),wing=new T.Object3D()
  return (dt:number,t:number)=>{
    swarm.visible=traveler.value.lengthSq()<135**2
    if(!swarm.visible) return 0
    let scattering=0
    for(const [i,b] of bugs.entries()){
      const a=t*1.53+b.phase,x=b.x+1.2*Math.cos(a),z=b.z+Math.sin(a)
      const flutter=t*23+Math.sin(t*2.45+b.phase)*2.2+i
      const p=obj.position.set(x,floor(x,z)+.97+Math.sin(a*2)*.27+.039*Math.sin(flutter),z).add(b.offset)
      const d=delta.subVectors(p,traveler.value).length()
      if(d<2.3+gust.value){
        b.offset.addScaledVector(delta.normalize(),dt*4)
        b.offset.y+=dt*3.4
        scattering++
      }
      b.offset.multiplyScalar(Math.exp(-dt*.84))
      obj.rotation.set(.1,a+Math.PI*.5,.34*Math.sin(3*a),'YXZ')
      obj.updateMatrix()
      for(const s of [-1,1]){
        wing.scale.x=s
        wing.rotation.z=s*(.46+.87*Math.sin(flutter))
        wing.updateMatrix()
        swarm.setMatrixAt(i*2+Number(s>0),wing.matrix.premultiply(obj.matrix))
      }
    }
    swarm.instanceMatrix.needsUpdate=true
    return scattering
  }
}

function petals(scene:T.Scene) {
  const shape=new Shapes(),rng=random(626)
  for(const s of [-1,1]){
    shape.quad([0,0,.53],[s*.32,.1,.04],[s*.31,.04,-.26],[0,0,-.28],0xffb9d2)
    shape.quad([0,0,-.28],[s*.31,.04,-.26],[s*.18,.07,-.45],[0,0,-.36],0xffeddc)
  }
  const flakes=Array.from({length:2200},(_,i)=>({
    x:(rng()-.5)*62,y:(i%3===0?0:rng()*15),z:40+(rng()-.5)*62,phase:tau*rng(),size:.054+rng()*.091,
    lift:0,spin:0
  }))
  const material=pigment.clone()
  const drift=new T.InstancedMesh(shape.geometry(),material,flakes.length)
  drift.frustumCulled=false
  drift.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(drift)
  const obj=new T.Object3D()
  return (dt:number,t:number)=>{
    const pos=traveler.value
    const distance=Math.max(Math.abs(pos.x),Math.abs(pos.z))
    const home=distance<165
    drift.count=Math.round(2200-1910*smooth(distance,112,165))
    material.color.setHex(home?0xffffff:[0xaaef46,0xff6d19,0xffebc1,0xa8e5ff,0xc6a1ff,0xfabd22][kin(biome(pos.x,pos.z))])
    for(let i=0;i<drift.count;i++){
      const f=flakes[i],a=t*1.72+f.phase
      f.x-=62*Math.round((f.x-pos.x)/62)
      f.z-=62*Math.round((f.z-pos.z)/62)
      const dx=f.x-pos.x,dz=f.z-pos.z
      const surface=floor(f.x,f.z)
      const base=i%5===1?Math.max(surface,pos.y-6):surface
      const force=1-smooth(Math.hypot(dx,dz,base+f.y-pos.y),0,gust.value+1.3)
      f.lift+=(force*(5+gust.value*1.1)-3*f.lift)*dt
      f.y=Math.max(0,f.y+dt*(f.lift-.62+.32*Math.cos(a)))
      if(f.y===0 && i%3!==0) f.y=15
      const free=smooth(f.y,0,.14)
      f.spin+=(1+force*7)*dt*free
      f.x+=dt*((1.18+.52*Math.sin(a))*free+force*(dx-dz)*1.26)
      f.z+=dt*((.29+.63*Math.cos(a))*free+force*(dz+dx)*1.26)
      obj.position.set(f.x,Math.max(0,base)+f.y+.036,f.z)
      obj.rotation.set(Math.sin(a+f.spin)*free,f.phase+f.spin*2.52,Math.sin(f.spin)*free)
      obj.scale.setScalar(f.size*(home?1:.61)*(1-smooth(f.y,13,15)))
      obj.updateMatrix()
      drift.setMatrixAt(i,obj.matrix)
    }
    drift.instanceMatrix.needsUpdate=true
  }
}

function leafWake(scene:T.Scene,camera:T.Camera,canopies:Canopy[]) {
  const rng=random(251),leaf=new Shapes()
  for(let i=-2;i<=2;i++){
    const a=i*.63
    const tip=(r:number,t:number):Point=>[r*Math.sin(t),r*.19,r*Math.cos(t)]
    leaf.quad([0,0,-.23],tip(.31,a-.43),tip(.73-Math.abs(i)*.11,a),tip(.31,a+.43),0xffffff)
  }
  const capacity=700
  const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  const swarm=new T.InstancedMesh(leaf.geometry(),material,capacity)
  swarm.frustumCulled=false
  swarm.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  swarm.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.036),new T.MeshBasicMaterial({color:new T.Color(4,2.56,.64)}),capacity)
  sparks.frustumCulled=false
  scene.add(swarm,sparks)
  const debris=Array.from({length:capacity},()=>({
    p:new T.Vector3(),v:new T.Vector3(),tint:new T.Color(),life:0,turn:0,size:0
  }))
  const sources=canopies.map(c=>({...c,accrued:0}))
  const previous=new T.Vector3(),velocity=new T.Vector3(),obj=new T.Object3D()
  let index=0
  return (dt:number,t:number)=>{
    const pos=traveler.value
    velocity.subVectors(pos,previous).divideScalar(Math.max(.001,dt)).clampLength(0,25)
    previous.copy(pos)
    for(const source of sources){
      const d=source.center.distanceTo(pos)
      if(d>source.radius+12) continue
      const impact=1-smooth(d,source.radius*.53,source.radius+gust.value+.8)
      source.accrued+=dt*(1.3+impact*(22+velocity.length()*12))
      while(source.accrued>=1) {
        source.accrued--
        const f=debris[index],a=rng()*tau,r=source.radius*(.31+.64*rng())
        index=(index+1)%capacity
        f.p.copy(source.center).add(obj.position.set(Math.sin(a)*r,(rng()-.59)*r,Math.cos(a)*r))
        if(impact>.35 && rng()<.54) {
          f.p.copy(pos).add(obj.position.set(Math.sin(a)*r,.44+rng()*2,Math.cos(a)*r))
            .addScaledVector(velocity,.12)
        }
        f.v.subVectors(f.p,pos).normalize().multiplyScalar(impact*(2.1+rng()*3.1))
          .addScaledVector(velocity,-impact*.24)
        f.v.y+=impact*(.82+2.13*rng())
        f.tint.setHex([0xea3109,0xff8e0c,0xc81e08,source.tint][index%4])
        f.turn=rng()*tau;f.life=1;f.size=.108+rng()*.151
      }
    }
    let count=0,glints=0
    for(const f of debris){
      if(f.life<=0) continue
      f.life-=dt*.37
      f.p.addScaledVector(f.v,dt)
      f.v.multiplyScalar(Math.exp(-dt*1.15))
      f.v.x+=dt*(1.2+Math.cos(t*4+f.turn))
      f.v.y+=dt*(-1.37+Math.sin(t*6+f.turn))
      f.v.z+=dt*Math.sin(t*4+f.turn)
      if(f.p.y<floor(f.p.x,f.p.z)){f.life=0;continue}
      obj.position.copy(f.p)
      obj.rotation.set(f.turn+4*t,t*3+f.turn,Math.sin(t*3+f.turn)*1.79)
      const scale=smooth(f.life,0,.28)*smooth(1-f.life,0,.033)*smooth(f.p.distanceTo(camera.position),.62,2.58)
      obj.scale.setScalar(scale*f.size)
      obj.updateMatrix()
      swarm.setMatrixAt(count,obj.matrix)
      swarm.setColorAt(count++,f.tint)
      if(f.turn<1.5){
        obj.position.y+=.34
        obj.scale.setScalar(scale*(1+.7*Math.sin(9*t+f.turn)))
        obj.updateMatrix()
        sparks.setMatrixAt(glints++,obj.matrix)
      }
    }
    swarm.count=count;sparks.count=glints
    swarm.instanceMatrix.needsUpdate=sparks.instanceMatrix.needsUpdate=true
    if(swarm.instanceColor) swarm.instanceColor.needsUpdate=true
    return count
  }
}

export function life(scene:T.Scene,camera:T.Camera,canopies:Canopy[]) {
  const people=village(scene),animals=wildlife(scene)
  const birds=flock(scene),bugs=butterflies(scene),drift=petals(scene)
  const leaves=leafWake(scene,camera,canopies)
  const activity={birds:0,butterflies:0,leaves:0}
  return {activity,update(dt:number,t:number) {
    people(t)
    animals(t)
    activity.birds=birds(dt,t)
    activity.butterflies=bugs(dt,t)
    activity.leaves=leaves(dt,t)
    drift(dt,t)
  }}
}

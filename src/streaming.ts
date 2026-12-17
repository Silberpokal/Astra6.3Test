import * as T from 'three/webgpu'
import { cameraPosition, dot, positionGeometry, positionLocal, positionWorld, smoothstep, vec3 } from 'three/tsl'
import R from '@dimforge/rapier3d-compat'
import { biome, sanctuary, tint, wildHeight } from './biomes'
import { grassTints, herbs, tuft, updateFlora } from './flora'
import { noise, paint, random, Shapes, tau, type Point } from './geometry'
import { inHamlet } from './hamlets'
import { cloudLight, gust, traveler, windAt } from './weather'

const span=128
type Job={x:number,z:number,key:string,step:number,d:number}

function surface({x,z,step}:Job) {
  const land=new Shapes(),c=new T.Color()
  function point(u:number,v:number){
    return land.point([x+u,wildHeight(x+u,z+v),z+v],tint(c,x+u,z+v))
  }
  const n=span/step+1
  for(let v=0;v<=span;v+=step) for(let u=0;u<=span;u+=step) point(u,v)
  for(let v=0;v<span;v+=step) for(let u=0;u<span;u+=step){
    const k=(v*n+u)/step
    if(step===4 || (u && v && u+step<span && v+step<span)){
      land.indices.push(k,k+n,k+1,k+1,k+n,k+n+1)
      continue
    }
    // Auch grobe Kacheln teilen jeden Randpunkt mit dem feinsten Nachbarn.
    const mid=point(u+step/2,v+step/2)
    const ring=[k]
    if(!u) for(let i=4;i<step;i+=4) ring.push(point(u,v+i))
    ring.push(k+n)
    if(v+step===span) for(let i=4;i<step;i+=4) ring.push(point(u+i,v+step))
    ring.push(k+n+1)
    if(u+step===span) for(let i=4;i<step;i+=4) ring.push(point(u+step,v+step-i))
    ring.push(k+1)
    if(!v) for(let i=4;i<step;i+=4) ring.push(point(u+step-i,v))
    for(let i=0;i<ring.length;i++) land.indices.push(mid,ring[i],ring[(i+1)%ring.length])
  }
  return land
}

function models(){
  const pine=new Shapes(),spire=new Shapes(),oak=new Shapes(),acacia=new Shapes()
  for(const tree of [pine,oak,acacia]) tree.rod([0,-1,0],[0,5,0],.37,.15,0x553536,6)
  for(let i=0;i<7;i++){
    const a=i*2.4,u=Math.cos(a),v=Math.sin(a),r=2.14-i*.29
    const y=4.42+i*.46,tip:Point=[u*r,y,v*r]
    oak.rod([0,2.18+i*.35,0],tip,.19,.049,0x533535,4)
    oak.lump(...tip,1.87,1.49,1.78,paint(0x277657,0xdfff78,i/6),a)
    const shade:Point=[u*r*1.23,4.52+i*.28,v*r*1.23]
    acacia.rod([0,2.31+i*.39,0],shade,.18,.061,0x835441,5)
    acacia.lump(...shade,2.09,.88,1.91,paint(0xba611e,0xffed63,i/6),a)
    for(let j=0;j<6;j++){
      const b=a+j*tau/6,w=Math.sin(b),d=Math.cos(b)
      const x=tip[0]+w*1.42,z=tip[2]+d*1.42
      oak.tri([x-.32*d,y,z+.32*w],[x+.32*d,y,z-.32*w],[x+w*.26,y-1.2-j*.17,z+d*.26],0x56b95d)
      const l=shade[0]+w*1.32,m=shade[2]+d*1.32,h=shade[1]
      acacia.tri([l-.33,h,m],[l+.33,h,m],[l+.46*w,h+.53,m+.61*d],j%2?0xffb032:0xfff495)
    }
    const base=1.51+i*.89,c=paint(0x1f5056,0xd6f9e8,i/6)
    for(let j=0;j<8;j++){
      const b=a+j*tau/8,radius=2.07-i*.227
      const point=(t:number,h:number,w:number):Point=>[w*radius*Math.cos(b+t),h+base,w*radius*Math.sin(b+t)]
      const top:Point=[0,base+1.88,0],low=point(0,-.15,.91+.14*Math.cos(a+j))
      pine.tri(point(-.51,.42,.74),top,low,c)
      pine.tri(point(.51,.42,.74),low,top,paint(c,0xdeffff,.11))
      pine.tri(point(-.34,.47,.74),point(.34,.47,.74),point(0,.16,1.13),paint(c,0xffffff,.42))
    }
  }
  spire.rod([0,-2,0],[.5,4,0],1.7,1.1,0xafbbcf,5)
  spire.rod([.5,4,0],[.8,6,0],1.1,0,0xffffff,5)
  const crystal=spire.geometry()
  return [oak.geometry(),crystal,crystal,pine.geometry(),crystal,acacia.geometry()]
}

export function streaming(scene:T.Scene,world:R.World,material:T.Material,edge:number,ground:(x:number,z:number)=>number){
  const shapes=models()
  const stones=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const trees=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const distance=positionLocal.xz.sub(traveler.xz).length()
  const fade=smoothstep(117,165,distance)
  const base=positionLocal.sub(vec3(0,fade.mul(positionGeometry.y.max(0)).mul(1.9),0))
  stones.positionNode=base
  const delta=positionLocal.sub(traveler),brush=smoothstep(0,1,delta.length().div(gust)).oneMinus()
  const sway=windAt(positionLocal).mul(.23)
  trees.positionNode=base.add(vec3(sway,sway.mul(.24),sway.mul(.48)).add(delta.mul(brush).mul(.44))
    .mul(smoothstep(1.1,6,positionGeometry.y)))
  trees.colorNode=vec3(cloudLight)
  const line=traveler.add(vec3(0,1,0)).sub(cameraPosition)
  const along=dot(positionWorld.sub(cameraPosition),line).div(dot(line,line).max(.01)).saturate()
  trees.maskNode=positionWorld.sub(cameraPosition.add(line.mul(along))).length().greaterThan(gust.mul(.32).add(.74))
  const tuftGeometry=tuft(8),blades=herbs(.28,81)
  let density=1
  function build(job:Job){
    const {x,z,step}=job,land=surface(job)
    const mesh=land.mesh(scene,material,false)
    const colliders:R.Collider[]=[]
    let grove:T.InstancedMesh|undefined,grass:T.InstancedMesh|undefined,clumps=0
    if(step===4){
      mesh.receiveShadow=true
      colliders.push(world.createCollider(R.ColliderDesc.trimesh(new Float32Array(land.vertices),
        new Uint32Array(land.indices),R.TriMeshFlags.FIX_INTERNAL_EDGES)))
      const b=biome(x+64,z+64),tree=b===0 || b===3 || b===5
      const rng=random(Math.imul(x,73856093)^Math.imul(z,19349663))
      const count=[195,40,21,84,56,76][b]
      grove=new T.InstancedMesh(shapes[b],tree?trees:stones,count)
      grove.castShadow=grove.receiveShadow=true
      const obj=new T.Object3D(),tint=new T.Color([0xc6ffd8,0x8f4449,0xffead5,0xc3ecff,0xcc75ef,0xffeba5][b])
      let placed=0
      for(let i=0;i<count;i++){
        const u=x+rng()*span,v=z+rng()*span,s=.35+rng()**2*1.37
        if(sanctuary(u,v,57)>=0 || inHamlet(u,v) || noise(u/31,v/31)<.34) continue
        const h=ground(u,v)
        if(Math.abs(ground(u+1,v+1)-h)>1.3) continue
        obj.position.set(u,h,v)
        obj.rotation.y=rng()*tau
        obj.scale.setScalar(s)
        obj.updateMatrix()
        grove.setMatrixAt(placed,obj.matrix)
        grove.setColorAt(placed++,tint.clone().multiplyScalar(.65+rng()*.62))
        const half=(tree?2.3:2.7)*s
        colliders.push(world.createCollider(R.ColliderDesc.cylinder(half,(tree?.31:1.28)*s).setTranslation(u,h+half-.25*s,v)))
      }
      grove.count=placed
      scene.add(grove)
      grass=new T.InstancedMesh(tuftGeometry,blades,[3200,860,880,1630,2600,3600][b])
      const n=span/step+1
      for(let i=0;i<grass.count;i++){
        const a=rng()*span/step,c=rng()*span/step,u=x+a*step,v=z+c*step
        if(sanctuary(u,v,28)>=0 || inHamlet(u,v) || noise(u/14,v/14)<.37) continue
        // Direkt auf den zwei Dreiecken des Rapier-Rasters, ohne erneute Höhenfeld-Abtastung.
        const l=Math.floor(a),m=Math.floor(c),k=(l+m*n)*3+1
        const dx=a-l,dz=c-m,east=land.vertices[k+3],south=land.vertices[k+3*n]
        const other=land.vertices[dx+dz<1?k:k+3*(n+1)]
        if(Math.max(Math.abs(east-other),Math.abs(south-other))>step*.78) continue
        const h=dx+dz<1?other*(1-dx-dz)+east*dx+south*dz:east*(1-dz)+south*(1-dx)+other*(dx+dz-1)
        obj.position.set(u,h,v)
        const s=.67+rng()*.86
        obj.scale.set(s*1.22,s,s*1.22)
        obj.rotation.y=rng()*tau
        obj.updateMatrix()
        grass.setMatrixAt(clumps,obj.matrix)
        grass.setColorAt(clumps++,grassTints[biome(u,v)])
      }
      grass.count=clumps
      grass.computeBoundingSphere()
      grass.receiveShadow=true
      grass.layers.set(1)
      scene.add(grass)
    }
    function visibility(px:number,pz:number){
      if(!grass || !grove) return
      const d=Math.hypot(x+span/2-px,z+span/2-pz)-span/Math.SQRT2-24
      grass.visible=d<82
      grass.count=Math.round(clumps*density)
      grove.visible=d<171
    }
    visibility(lastX,lastZ)
    return {step,visibility,dispose(){
      scene.remove(mesh)
      mesh.geometry.dispose()
      if(grass){scene.remove(grass);grass.dispose()}
      if(grove){scene.remove(grove);grove.dispose()}
      for(const c of colliders) world.removeCollider(c,false)
    }}
  }
  const chunks=new Map<string,ReturnType<typeof build>>()
  let lastX=Infinity,lastZ=Infinity
  const pending:Job[]=[]
  function update(p:T.Vector3,dt:number){
    const {x,z}=p,fraction=updateFlora(scene,p,dt)
    const moved=Math.hypot(x-lastX,z-lastZ)
    if(fraction!==density || moved>=24){
      density=fraction
      for(const chunk of chunks.values()) chunk.visibility(x,z)
    }
    if(moved>=24){
      lastX=x;lastZ=z
      pending.length=0
      const needed=new Set<string>()
      for(let j=-6;j<=6;j++) for(let i=-6;i<=6;i++){
        const u=(Math.round(x/span)+i)*span,v=(Math.round(z/span)+j)*span
        if(Math.max(Math.abs(u),Math.abs(v))<edge) continue
        const d=Math.hypot(u-x,v-z)
        if(d>816) continue
        const key=`${u}:${v}`,current=chunks.get(key)?.step
        const step=d<(current===4?305:264)?4:d<(current===8?505:464)?8:16
        needed.add(key)
        if(current!==step) pending.push({x:u-span/2,z:v-span/2,key,step,d})
      }
      for(const [key,chunk] of chunks) if(!needed.has(key)){
        chunk.dispose()
        chunks.delete(key)
      }
      pending.sort((a,b)=>b.d-a.d)
    }
    // Bei Schnellreise sofort vollständig aufbauen, sonst über Frames verteilen.
    const until=performance.now()+2
    while(pending.length){
      if(moved<128 && pending[pending.length-1].d>160 && performance.now()>until) break
      const job=pending.pop()!
      chunks.get(job.key)?.dispose()
      chunks.set(job.key,build(job))
    }
  }
  return {update}
}

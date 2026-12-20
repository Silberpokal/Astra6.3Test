import * as T from 'three/webgpu'
import { cameraPosition, dot, positionGeometry, positionLocal, positionWorld, smoothstep, vec3 } from 'three/tsl'
import R from '@dimforge/rapier3d-compat'
import { crater, fine, mixture, natural, raster, route, sanctuary, span, waterAt } from './biomes'
import { grassTints, herbs, tuft, updateFlora } from './flora'
import { mix, noise, paint, random, Shapes, smooth, tau, type Point } from './geometry'
import { hamlets } from './hamlets'
import { ground as blank, groundGeometry, groundMaterials, paintGround } from './soil'
import { forest, reach, type Growth } from './trees'
import { cloudLight, gust, traveler, windAt } from './weather'

type Height=(x:number,z:number)=>number
/** Aufgabe in Häppchen: Jedes `yield` gibt dem Bild die Möglichkeit, weiterzulaufen. */
type Task=Generator<void,()=>void>

/* ---------- Boden ---------- */

const cells=span/fine,side=cells+1
// Alle feinen Kacheln teilen dieselbe Dreiecksliste.
const lattice=(n:number)=>{
  const out=new Uint16Array((n-1)**2*6)
  for(let v=0,q=0;v<n-1;v++) for(let u=0;u<n-1;u++,q+=6){const k=v*n+u;out.set([k,k+n,k+1,k+1,k+n,k+n+1],q)}
  return out
}
const full=lattice(side),half=lattice(cells/2+1)

function* surface(x:number,z:number,step:number):Generator<void,T.BufferGeometry> {
  const stride=step/fine,n=span/step+1,coarse=step>4
  // Grobe Kacheln bekommen Randpunkte im Viermeterraster, damit nirgends ein Spalt aufgeht.
  const rim=coarse?4*(span/4-span/step)+(n-1)*4-4:0
  const land=blank(n*n+rim),i0=x/fine,j0=z/fine,slope=new T.Vector3()
  const write=(k:number,i:number,j:number,y:number,dx:number,dz:number)=>{
    land.position[k*3]=i*fine;land.position[k*3+1]=y;land.position[k*3+2]=j*fine
    slope.set(-dx,1,-dz).normalize().toArray(land.normal,k*3)
    paintGround(land,k,i*fine,j*fine,y,slope.y)
  }
  const exact=(k:number,i:number,j:number)=>
    write(k,i,j,raster(i,j),(raster(i+1,j)-raster(i-1,j))/(2*fine),(raster(i,j+1)-raster(i,j-1))/(2*fine))
  for(let v=0;v<n;v++){
    for(let u=0;u<n;u++){
      const i=i0+u*stride,j=j0+v*stride,k=v*n+u
      if(!coarse || !u || !v || u===n-1 || v===n-1) exact(k,i,j)
      else write(k,i,j,raster(i,j),(raster(i+stride,j)-raster(i-stride,j))/(2*step),(raster(i,j+stride)-raster(i,j-stride))/(2*step))
    }
    if(v%4===3) yield
  }
  if(!coarse) return groundGeometry(land,step===2?full:half)
  const index:number[]=[],s=stride
  let next=n*n
  const extra=(i:number,j:number)=>{exact(next,i,j);return next++}
  const middle=(i:number,j:number)=>{
    write(next,i,j,raster(i,j),(raster(i+s/2,j)-raster(i-s/2,j))/step,(raster(i,j+s/2)-raster(i,j-s/2))/step)
    return next++
  }
  for(let v=0;v<n-1;v++) for(let u=0;u<n-1;u++){
    const k=v*n+u
    if(u && v && u<n-2 && v<n-2){index.push(k,k+n,k+1,k+1,k+n,k+n+1);continue}
    const i=i0+u*s,j=j0+v*s,mid=middle(i+s/2,j+s/2),ring=[k]
    if(!u) for(let t=2;t<s;t+=2) ring.push(extra(i,j+t))
    ring.push(k+n)
    if(v===n-2) for(let t=2;t<s;t+=2) ring.push(extra(i+t,j+s))
    ring.push(k+n+1)
    if(u===n-2) for(let t=2;t<s;t+=2) ring.push(extra(i+s,j+s-t))
    ring.push(k+1)
    if(!v) for(let t=2;t<s;t+=2) ring.push(extra(i+s-t,j))
    for(let t=0;t<ring.length;t++) index.push(mid,ring[t],ring[(t+1)%ring.length])
  }
  return groundGeometry(land,new Uint16Array(index))
}

/* ---------- Ersatzformen, solange trees.ts für ein Biom noch keine Arten hat ---------- */

function spare():(b:number)=>readonly Growth[] {
  const pine=new Shapes(),spire=new Shapes(),oak=new Shapes(),acacia=new Shapes()
  for(const tree of [pine,oak,acacia]) tree.rod([0,-1,0],[0,5,0],.37,.15,0x553536,6)
  for(let i=0;i<7;i++){
    const a=i*2.4,u=Math.cos(a),v=Math.sin(a),r=2.14-i*.29
    const y=4.42+i*.46,tip:Point=[u*r,y,v*r],shade:Point=[u*r*1.23,4.52+i*.28,v*r*1.23]
    oak.rod([0,2.18+i*.35,0],tip,.19,.049,0x533535,4)
    oak.lump(...tip,1.87,1.49,1.78,paint(0x277657,0xdfff78,i/6),a)
    acacia.rod([0,2.31+i*.39,0],shade,.18,.061,0x835441,5)
    acacia.lump(...shade,2.09,.88,1.91,paint(0xba611e,0xffed63,i/6),a)
    const base=1.51+i*.89,c=paint(0x1f5056,0xd6f9e8,i/6)
    for(let j=0;j<8;j++){
      const b=a+j*tau/8,radius=2.07-i*.227
      const point=(t:number,h:number,w:number):Point=>[w*radius*Math.cos(b+t),h+base,w*radius*Math.sin(b+t)]
      const top:Point=[0,base+1.88,0],low=point(0,-.15,.91+.14*Math.cos(a+j))
      pine.tri(point(-.51,.42,.74),top,low,c)
      pine.tri(point(.51,.42,.74),low,top,paint(c,0xdeffff,.11))
    }
  }
  spire.rod([0,-2,0],[.5,4,0],1.7,1.1,0xafbbcf,5)
  spire.rod([.5,4,0],[.8,6,0],1.1,0,0xffffff,5)
  const stones=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const trees=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const fade=smoothstep(reach.mul(.86),reach,positionLocal.xz.sub(traveler.xz).length())
  const base=positionLocal.sub(vec3(0,fade.mul(positionGeometry.y.max(0)).mul(1.9),0))
  stones.positionNode=base
  const delta=positionLocal.sub(traveler),brush=smoothstep(0,1,delta.length().div(gust)).oneMinus()
  const sway=windAt(positionLocal).mul(.23)
  trees.positionNode=base.add(vec3(sway,sway.mul(.24),sway.mul(.48)).add(delta.mul(brush).mul(.44)).mul(smoothstep(1.1,6,positionGeometry.y)))
  trees.colorNode=vec3(cloudLight)
  const line=traveler.add(vec3(0,1,0)).sub(cameraPosition)
  const along=dot(positionWorld.sub(cameraPosition),line).div(dot(line,line).max(.01)).saturate()
  trees.maskNode=positionWorld.sub(cameraPosition.add(line.mul(along))).length().greaterThan(gust.mul(.32).add(.74))
  const wood=(g:Shapes)=>[{geometry:g.geometry(),material:trees,radius:.31,height:6,share:1,scale:[.5,1.6] as const,slope:1.1}]
  const rock=[{geometry:spire.geometry(),material:stones,radius:1.28,height:5.4,share:1,scale:[.35,1.5] as const,slope:1.3}]
  const kinds=[wood(oak),rock,rock,wood(pine),rock,wood(acacia),wood(oak),rock,rock,wood(oak)]
  return b=>kinds[b]
}

/* ---------- Bewuchs ---------- */

// Je Biom: Versuche pro Kachel, ab welcher Dichte des Hainrauschens etwas wächst, Jungwuchs je Pflanze.
const stands:[number,number,number][]=[[330,.36,.3],[215,.5,1],[155,.5,1],[270,.45,1],[190,.46,.6],[150,.5,.6],[230,.42,.3],[190,.44,.6],[215,.5,1],[250,.4,.4]]
const lawns=[5200,480,90,200,3600,5400,4300,900,4200,2500]
const pick=(share:ArrayLike<number>,n:number,at:number)=>{
  let sum=0
  for(let k=0;k<n;k++) sum+=share[k]
  at*=sum
  for(let k=0;k<n;k++) if((at-=share[k])<0) return k
  return n-1
}
const settled=(x:number,z:number,room:number)=>hamlets.some(h=>(h.x-x)**2+(h.z-z)**2<(h.radius+room)**2)

type Trunk={x:number,y:number,z:number,r:number,h:number}
/** Feste Stämme, Felsen und Kristalle der geladenen Nahkacheln. */
const solids=new Map<string,Trunk[]>()
const name=(x:number,z:number)=>`${Math.round(x/span)}:${Math.round(z/span)}`
/** Steht hier, mit r Metern Abstand, ein Baum, Fels oder Kristall? Nur für geladene Nahkacheln. */
export function blocked(x:number,z:number,r:number):boolean {
  const reach=r+4
  const seen=new Set([name(x-reach,z-reach),name(x+reach,z-reach),name(x-reach,z+reach),name(x+reach,z+reach)])
  for(const key of seen) for(const t of solids.get(key)??[]) if((t.x-x)**2+(t.z-z)**2<(t.r+r)**2) return true
  return false
}

type Stand={kinds:Map<Growth,number[]>,trunks:Trunk[]}
/** Plant Haine, Lichtungen und Einzelstücke einer Kachel. Gleiche Kachel, gleiche Pflanzen. */
function* plant(x:number,z:number,ground:Height,species:(b:number)=>readonly Growth[]):Generator<void,Stand> {
  const rng=random(Math.imul(x,73856093)^Math.imul(z,19349663)^0x5bd1)
  rng()
  const kinds=new Map<Growth,number[]>(),trunks:Trunk[]=[],taken=new Map<number,Trunk[]>()
  const rarity=Float32Array.from({length:24},()=>.25+rng()*1.5),weight=new Float32Array(24)
  const spot=(u:number,v:number)=>Math.floor(u/5)*8192+Math.floor(v/5)
  const centre=[...mixture(x+span/2,z+span/2)]
  const tries=Math.round(centre.reduce((sum,w,b)=>sum+w*stands[b][0],0))
  const banned=(u:number,v:number)=>Math.max(Math.abs(u),Math.abs(v))<193 || sanctuary(u,v,57)>=0 || settled(u,v,3)
  /** Setzt eine Pflanze, wenn Hang, Wasser, Lava, Weg und Nachbarn es zulassen. Liefert ihren Platzbedarf oder 0. */
  function put(kind:Growth,u:number,v:number,s:number,turn:number,shade:number,hue:number) {
    const h=ground(u,v),rise=Math.max(Math.abs(ground(u+1,v+1)-h),Math.abs(ground(u-1,v+1)-h),Math.abs(ground(u+1,v-1)-h))
    if(rise>kind.slope || waterAt(u,v)>h+.12) return 0
    if(mixture(u,v)[1]>.3){natural(u,v);if(crater.lava>.05 || crater.flow>.3) return 0}
    const r=Math.max(.5,kind.radius*s)
    if(route(u,v).d<3.4+r) return 0
    for(let p=-1;p<=1;p++) for(let q=-1;q<=1;q++)
      for(const t of taken.get(spot(u+p*5,v+q*5))??[]) if((t.x-u)**2+(t.z-v)**2<(t.r+r+.7)**2) return 0
    const trunk={x:u,y:h,z:v,r:kind.radius*s,h:kind.height*s},key=spot(u,v)
    if(!taken.has(key)) taken.set(key,[])
    taken.get(key)!.push({...trunk,r})
    if(kind.radius>0) trunks.push(trunk)
    if(!kinds.has(kind)) kinds.set(kind,[])
    kinds.get(kind)!.push(u,h-Math.min(.6,rise*.4),v,s,turn,shade,hue)
    return r
  }
  const parents:{u:number,v:number,r:number,b:number,kind:Growth}[]=[]
  for(let i=0;i<tries;i++){
    if(i%24===23) yield
    const u=x+rng()*span,v=z+rng()*span,chance=rng(),choice=rng(),size=rng(),turn=rng(),shade=rng(),hue=rng()
    const b=pick(mixture(u,v),10,chance)
    const cover=noise(u/67+b*3.7,v/61)*.66+noise(u/21,v/23-b)*.34
    // Am Hainrand stehen einzelne Vorposten, in Lichtungen fast nichts.
    if(cover<stands[b][1] && rng()>.07) continue
    if(banned(u,v)) continue
    const list=species(b)
    if(!list.length) continue
    // Jede Art hat ihr eigenes Feld: So entstehen Gruppen einer Art, die an den Rändern ineinander greifen.
    for(let k=0;k<list.length;k++) weight[k]=list[k].share*rarity[k%24]*(.05+smooth(noise(u/49+k*17.3+b*5,v/53-k*9.1),.42,.7))
    const kind=list[pick(weight,list.length,choice)]
    // Wenige Riesen überragen ihre Gruppe.
    const r=put(kind,u,v,mix(kind.scale[0],kind.scale[1],size**1.7)*(size>.94?1.3:1),turn,shade,hue)
    if(r) parents.push({u,v,r,b,kind})
  }
  // Jungwuchs und Geröll um die Großen. Er steht am Ende jeder Liste und fällt in der Ferne zuerst weg.
  let count=0
  for(const p of parents) for(let n=Math.round(rng()*2*stands[p.b][2]);n>0;n--){
    if(count++%24===23) yield
    const a=rng()*tau,d=p.r+.9+rng()*rng()*6.5,u=p.u+Math.sin(a)*d,v=p.v+Math.cos(a)*d
    const same=rng()<.5,choice=rng(),size=rng(),turn=rng(),shade=rng(),hue=rng()
    if(u<x || v<z || u>=x+span || v>=z+span || banned(u,v)) continue
    const list=species(p.b)
    for(let k=0;k<list.length;k++) weight[k]=list[k].share*rarity[k%24]
    const kind=same?p.kind:list[pick(weight,list.length,choice)]
    put(kind,u,v,mix(kind.scale[0]*.75,kind.scale[1],size**3.2),turn,shade,hue)
  }
  return {kinds,trunks}
}

export function streaming(scene:T.Scene,world:R.World,materials:ReturnType<typeof groundMaterials>,edge:number,ground:Height){
  let fallback:ReturnType<typeof spare>|undefined
  const species=(b:number)=>{
    const list=forest(b)
    return list.length?list:(fallback??=spare())(b)
  }
  const blades=tuft(8),grassy=herbs(.28,81)
  const obj=new T.Object3D(),shadeOf=new T.Color()
  let density=1,lastX=Infinity,lastZ=Infinity

  function* land(x:number,z:number,step:number):Task {
    const geometry=yield* surface(x,z,step)
    const mesh=new T.Mesh(geometry,step<=4?materials.near:materials.far)
    mesh.receiveShadow=step===2
    scene.add(mesh)
    return ()=>{scene.remove(mesh);geometry.dispose()}
  }

  type Batch={mesh:T.InstancedMesh,kind:Growth,total:number}
  const groves=new Map<string,{meshes:Batch[],trunks:Trunk[],x:number,z:number}>()
  function* grove(x:number,z:number,key:string):Task {
    const {kinds,trunks}=yield* plant(x,z,ground,species)
    const meshes:Batch[]=[]
    for(const [kind,data] of kinds){
      const total=data.length/7,mesh=new T.InstancedMesh(kind.far??kind.geometry,kind.material,total)
      for(let i=0;i<total;i++){
        const [u,h,v,s,turn,shade,hue]=data.slice(i*7,i*7+7),tilt=kind.radius>.8?.12:.05
        obj.position.set(u,h,v)
        obj.rotation.set((shade-.5)*tilt,turn*tau,(hue-.5)*tilt)
        obj.scale.set(s*(.93+hue*.14),s*(.88+shade*.26),s*(1.07-hue*.14))
        obj.updateMatrix()
        mesh.setMatrixAt(i,obj.matrix)
        mesh.setColorAt(i,shadeOf.setRGB(.9+hue*.2,.98,1.08-hue*.2).multiplyScalar(.78+shade*.42))
      }
      mesh.computeBoundingSphere()
      mesh.receiveShadow=true
      meshes.push({mesh,kind,total})
      yield
    }
    const stand={meshes,trunks,x:x+span/2,z:z+span/2}
    groves.set(key,stand)
    dress(stand)
    for(const {mesh} of meshes) scene.add(mesh)
    return ()=>{
      groves.delete(key)
      for(const {mesh} of meshes){scene.remove(mesh);mesh.dispose()}
    }
  }
  /** Ferne Haine tragen die einfache Fassung und werfen keine Schatten. */
  function dress({meshes,x,z}:{meshes:Batch[],x:number,z:number}) {
    const d=Math.hypot(x-lastX,z-lastZ)
    for(const {mesh,kind,total} of meshes){
      const close=d<(mesh.castShadow?172:150)
      mesh.castShadow=close
      mesh.geometry=close?kind.geometry:kind.far??kind.geometry
      mesh.visible=d<reach.value+span*.72
      // Nahe Stämme haben Kollision und bleiben alle stehen, Büsche werden auf kleinen Stufen dünner.
      mesh.count=close && kind.radius>0?total:Math.ceil(total*(close?.4+.6*density:.3+.7*density))
    }
  }

  const meadows=new Set<{mesh:T.InstancedMesh,total:number,x:number,z:number}>()
  function cut(lawn:{mesh:T.InstancedMesh,total:number,x:number,z:number}) {
    lawn.mesh.count=Math.round(lawn.total*density)
    lawn.mesh.visible=Math.hypot(lawn.x-lastX,lawn.z-lastZ)<span*.71+82
  }
  /** Nahbereich: Gras, Bodenkollision und feste Stämme. */
  function* near(x:number,z:number,key:string):Task {
    const heights=new Float32Array(side*side),i0=x/fine,j0=z/fine
    for(let i=0;i<side;i++){
      for(let j=0;j<side;j++) heights[i*side+j]=raster(i0+i,j0+j)
      if(i%8===7) yield
    }
    const share=mixture(x+span/2,z+span/2),rng=random(Math.imul(x,83492791)^Math.imul(z,29765729))
    rng()
    let tries=0
    for(let b=0;b<10;b++) tries+=share[b]*lawns[b]
    const mesh=new T.InstancedMesh(blades,grassy,Math.max(1,Math.round(tries)))
    let total=0
    for(let k=0;k<tries;k++){
      if(k%160===159) yield
      const a=rng()*cells,c=rng()*cells,u=x+a*fine,v=z+c*fine,size=rng(),turn=rng(),chance=rng()
      const patch=noise(u/14,v/14)*.6+noise(u/47+9,v/43)*.4
      if(patch<.39 || sanctuary(u,v,28)>=0 || settled(u,v,-9) || route(u,v).d<2.6) continue
      const i=Math.floor(a),j=Math.floor(c),dx=a-i,dz=c-j,q=i*side+j
      const p=heights[q],e=heights[q+side],s=heights[q+1],o=heights[q+side+1]
      if(Math.max(Math.abs(e-p),Math.abs(s-p),Math.abs(o-e),Math.abs(o-s))>fine*.8) continue
      const h=dx+dz<1?p*(1-dx-dz)+e*dx+s*dz:e*(1-dz)+s*(1-dx)+o*(dx+dz-1)
      if(waterAt(u,v)>h-.05) continue
      const b=pick(mixture(u,v),10,chance),grow=(.62+size*.82)*(.7+patch*.62)
      if(b===1){natural(u,v);if(crater.lava>.02 || crater.flow>.1) continue}
      obj.position.set(u,h,v)
      obj.rotation.set(0,turn*tau,0)
      obj.scale.set(grow*1.22,grow,grow*1.22)
      obj.updateMatrix()
      mesh.setMatrixAt(total,obj.matrix)
      mesh.setColorAt(total++,shadeOf.copy(grassTints[b]).multiplyScalar(.8+chance*.34))
    }
    const colliders=[world.createCollider(R.ColliderDesc.heightfield(cells,cells,heights,{x:span,y:1,z:span},R.HeightFieldFlags.FIX_INTERNAL_EDGES)
      .setTranslation(x+span/2,0,z+span/2))]
    const trunks=groves.get(key)?.trunks??[]
    for(const t of trunks) colliders.push(world.createCollider(R.ColliderDesc.cylinder(t.h/2,t.r).setTranslation(t.x,t.y+t.h/2-.3,t.z)))
    solids.set(key,trunks)
    mesh.count=total
    if(total) mesh.computeBoundingSphere()
    mesh.receiveShadow=true
    mesh.layers.set(1)
    const lawn={mesh,total,x:x+span/2,z:z+span/2}
    meadows.add(lawn)
    cut(lawn)
    if(total) scene.add(mesh)
    return ()=>{
      solids.delete(key)
      meadows.delete(lawn)
      scene.remove(mesh)
      mesh.dispose()
      for(const c of colliders) world.removeCollider(c,false)
    }
  }

  type Piece={level:number,dispose:()=>void}
  type Job={id:string,level:number,d:number,run:()=>Task}
  const pieces=new Map<string,Piece>()
  let pending:Job[]=[],current:{job:Job,task:Task}|undefined
  function finish(job:Job,dispose:()=>void) {
    pieces.get(job.id)?.dispose()
    pieces.set(job.id,{level:job.level,dispose})
  }
  function plan(x:number,z:number) {
    const needed=new Map<string,number>(),jobs:Job[]=[]
    const want=(id:string,level:number,d:number,run:()=>Task)=>{
      needed.set(id,level)
      if(pieces.get(id)?.level!==level) jobs.push({id,level,d,run})
    }
    for(let j=-6;j<=6;j++) for(let i=-6;i<=6;i++){
      const a=Math.round(x/span)+i,c=Math.round(z/span)+j,u=a*span,v=c*span
      if(Math.max(Math.abs(u),Math.abs(v))<edge) continue
      const d=Math.hypot(u-x,v-z)
      if(d>816) continue
      const key=`${a}:${c}`,left=u-span/2,top=v-span/2
      const now=pieces.get('L'+key)?.level
      const step=d<(now===2?222:186)?2:d<(now && now<=4?345:305)?4:d<(now && now<=8?545:505)?8:16
      want('L'+key,step,d,()=>land(left,top,step))
      if(d<reach.value+span*.8) want('T'+key,1,d+9,()=>grove(left,top,key))
      // Kollision erst, wenn die Stämme der Kachel feststehen.
      if(d<(pieces.has('N'+key)?212:178)) want('N'+key,1,d+18,()=>near(left,top,key))
    }
    for(const [id,piece] of pieces) if(!needed.has(id)){piece.dispose();pieces.delete(id)}
    if(current && needed.get(current.job.id)!==current.job.level) current=undefined
    pending=jobs.filter(job=>job.id!==current?.job.id).sort((a,b)=>b.d-a.d)
  }
  function work(until:number,reachable:number) {
    while(current || pending.length){
      if(!current){
        if(pending[pending.length-1].d>reachable) return
        const job=pending.pop()!
        current={job,task:job.run()}
      }
      const {job,task}=current,result=task.next()
      if(result.done){finish(job,result.value);current=undefined}
      if(performance.now()>until) return
    }
  }
  function update(p:T.Vector3,dt:number){
    const {x,z}=p,fraction=updateFlora(scene,p,dt)
    const moved=Math.hypot(x-lastX,z-lastZ)
    if(fraction!==density || moved>=24){
      if(fraction!==density || !Number.isFinite(lastX)) reach.value=250+180*fraction
      density=fraction
      if(moved>=24){lastX=x;lastZ=z;plan(x,z)}
      for(const stand of groves.values()) dress(stand)
      for(const lawn of meadows) cut(lawn)
    }
    // Schnellreise: alles im Umkreis von Nami sofort, den Rest über die nächsten Bilder.
    if(moved>=128) work(Infinity,232)
    else work(performance.now()+(pending.length>60?7:2.6),Infinity)
  }
  return {update,
    /** Offene Kacheln; 0 = die Umgebung ist fertig geladen. */
    get pending() {return pending.length+(current?1:0)}}
}
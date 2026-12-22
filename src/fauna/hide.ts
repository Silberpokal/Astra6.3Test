import * as T from 'three/webgpu'
import { attribute, cameraPosition, clamp as limit, dot, float, Fn, frontFacing, int, interleavedGradientNoise, ivec2, mix as blend, normalGeometry,
  normalLocal, normalViewGeometry, normalWorld, positionGeometry, positionViewDirection, positionWorld, screenCoordinate, sin, texture, textureLoad, vec2, vec3, vec4 } from 'three/tsl'
import { clamp, random, smooth, tau } from '../geometry'
import { clock, cloudLight, sun } from '../weather'

// Alle Tiere teilen ein Material und eine Textur mit Gelenkmatrizen. Eine Art kostet damit
// einen Zeichenvorgang, Gelenke biegen weich, und neue Arten übersetzen keinen neuen Shader.

const perRow=64,rows=44
/** So viele Gelenke passen höchstens in ein Bild. */
export const capacity=perRow*rows
const matrices=new Float32Array(capacity*12)
const skeleton=new T.DataTexture(matrices,perRow*3,rows,T.RGBAFormat,T.FloatType)
let used=0
/** Platz für n Gelenke reservieren; liefert den Anfang oder -1, wenn kein Platz mehr ist. */
export function claim(n:number) {
  if(used+n>capacity) return -1
  used+=n
  return used-n
}
export const bones=matrices

/** Vier Muster in einer kachelbaren Textur: Fellstriche, Rosetten, Schuppen, Federn. */
function atlas() {
  const n=256,rng=random(9127),pixels=new Uint8Array(n*n*4)
  const fur=new Float32Array(n*n)
  for(let i=0;i<5200;i++){
    const length=14+rng()*34,w=(rng()-.5)*.62,lean=(rng()-.5)*.34
    let x=rng()*n,y=rng()*n
    for(let j=0;j<length;j++){
      const k=(Math.floor(y)%n)*n+(Math.floor(x+n)%n)
      fur[k]+=w*Math.sin(j/length*Math.PI)
      x+=lean;y+=1
    }
  }
  const cell=(size:number,seed:number)=>{
    const r=random(seed)
    return Array.from({length:size*size},()=>[r(),r(),r(),r()])
  }
  const spots=cell(6,77),plates=cell(9,12)
  const near=(x:number,y:number,size:number,list:number[][],jitter:number)=>{
    let a=9,b=9,hit=list[0],angle=0
    const i=Math.floor(x),j=Math.floor(y)
    for(let v=j-1;v<=j+1;v++) for(let u=i-1;u<=i+1;u++){
      const c=list[((v+size)%size)*size+(u+size)%size]
      const dx=u+.5+(c[0]-.5)*jitter-x,dy=v+.5+(c[1]-.5)*jitter-y,d=Math.hypot(dx,dy)
      if(d<a){b=a;a=d;hit=c;angle=Math.atan2(dy,dx)} else if(d<b) b=d
    }
    return {a,b,hit,angle}
  }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const k=y*n+x
    const r=near(x/n*6,y/n*6,6,spots,.62),size=.24+r.hit[2]*.12
    const gap=.5+.5*Math.sin(r.angle*3+r.hit[3]*tau)
    const ring=(1-smooth(Math.abs(r.a-size),.035,.085))*smooth(gap,.05,.34)
    const heart=(1-smooth(r.a,size-.1,size))*.34
    const p=near(x/n*9,y/n*9,9,plates,.5)
    const v=y/n*8,row=Math.floor(v),u=x/n*6+(row%2)*.5,du=u-Math.floor(u)-.5,dv=v-row
    const edge=dv-(1-Math.sqrt(Math.max(0,.25-du*du))*1.5)
    pixels[k*4]=clamp(128+fur[k]*96,0,255)
    pixels[k*4+1]=255*clamp(ring+heart,0,1)
    pixels[k*4+2]=255*(1-smooth(p.b-p.a,.03,.2))
    pixels[k*4+3]=255*clamp(smooth(edge,-.14,.12)*.9+(1-smooth(Math.abs(du),.01,.06))*.3,0,1)
  }
  const map=new T.DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

function hide() {
  const joint=attribute<'float'>('joint','float'),seat=attribute<'vec4'>('seat','vec4')
  const mat=new T.MeshLambertNodeMaterial({side:T.DoubleSide})
  mat.positionNode=Fn(()=>{
    const first=int(seat.x.add(joint.floor()).add(.5)).toVar()
    const load=(k:T.Node<'int'>)=>{
      const x=k.mod(int(perRow)).mul(int(3)),y=k.div(int(perRow))
      return [0,1,2].map(i=>textureLoad(skeleton,ivec2(x.add(int(i)),y)))
    }
    const a=load(first),b=load(first.add(int(1))),w=joint.fract()
    const rows=a.map((row,i)=>blend(row,b[i],w).toVar())
    const apply=(v:T.Node<'vec4'>)=>vec3(dot(rows[0],v),dot(rows[1],v),dot(rows[2],v))
    normalLocal.assign(apply(vec4(normalGeometry,0)).normalize())
    return apply(vec4(positionGeometry,1))
  })()
  // Fellbüschel tragen die Normale ihrer Unterlage. Nur klar abgewandte Flächen werden gewendet.
  const averted=dot(normalViewGeometry,positionViewDirection).lessThan(-.12).and(frontFacing.not())
  mat.normalNode=normalViewGeometry.mul(averted.select(float(-1),float(1))).normalize()
  const tint=attribute<'vec4'>('tint','vec4'),ink=attribute<'vec4'>('ink','vec4'),weave=attribute<'vec4'>('weave','vec4')
  const print0=atlas(),print=texture(print0,weave.xy)
  const kind=weave.z
  const mask=blend(blend(blend(print.r,print.g,limit(kind,0,1)),print.b,limit(kind.sub(1),0,1)),print.a,limit(kind.sub(2),0,1))
  const view=cameraPosition.sub(positionWorld).normalize()
  const rim=dot(view,normalWorld).abs().oneMinus().pow(3)
  // Feine Striche und breite Strähnen: Fell hat zwei Größenordnungen.
  const tuft=texture(print0,vec2(weave.x,weave.y.mul(.23))).r.sub(.5)
  // Ab 2 trägt der dritte Sitzwert das Blut im Fell: vom Hals (Gelenke 2 bis 4) über die Brust, nach unten verlaufend.
  const soaked=seat.z.sub(2).max(0),limbless=joint.lessThan(5)
  const run=limit(joint.sub(.7),0,1).mul(limit(float(4.05).sub(joint).mul(4),0,1)).mul(limit(normalGeometry.y.negate().add(.5),0,1))
  const stain=limit(run.mul(soaked).mul(1.9).add(tuft.mul(1.5)).add(print.r.sub(.5)).sub(.45).mul(3.4),0,1).mul(limit(soaked.mul(6),0,1)).mul(limbless.select(float(1),float(0)))
  const dry=blend(tint.rgb,ink.rgb,mask.mul(ink.a))
    .mul(print.r.sub(.5).mul(weave.w).mul(1.25).add(tuft.mul(weave.w).mul(.75)).add(1)).mul(seat.y)
  const pelt=blend(dry,vec3(.16,.004,.006),stain)
  mat.colorNode=pelt.mul(rim.mul(.3).add(1)).mul(cloudLight)
  const gold=vec3(1,.62,.27).mul(rim).mul(dot(normalWorld,sun).add(.31).saturate())
  const pulse=sin(clock.mul(1.7).add(positionGeometry.z.mul(3)).add(seat.x)).mul(.2).add(1)
  mat.emissiveNode=gold.mul(.42).add(pelt.mul(.05)).add(pelt.mul(tint.a).mul(seat.z.min(1).mul(soaked.oneMinus().max(0))).mul(pulse))
  // Auftauchen und Verschwinden als feines Raster statt als Sprung.
  mat.maskNode=seat.w.greaterThan(interleavedGradientNoise(screenCoordinate.xy).mul(float(.98)))
  return mat
}
let shared:T.MeshLambertNodeMaterial|undefined

/** Zeichenvorrat einer Art: nahe und ferne Fassung, Plätze werden jedes Bild neu vergeben. */
export class Stock {
  private readonly meshes:T.Mesh[]=[]
  private readonly seats:T.InstancedBufferAttribute[]=[]
  private readonly filled=[0,0]
  readonly bounds=new T.Box3()
  constructor(private readonly scene:T.Scene,sculpt:(q:number)=>{geometry():T.InstancedBufferGeometry},readonly limit:number,shadows=true) {
    shared??=hide()
    for(const [i,q] of [1,.5].entries()){
      const geometry=sculpt(q).geometry()
      const seat=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage)
      geometry.setAttribute('seat',seat)
      geometry.instanceCount=0
      if(!i) this.bounds.setFromBufferAttribute(geometry.getAttribute('position') as T.BufferAttribute)
      const mesh=new T.Mesh(geometry,shared)
      mesh.frustumCulled=false
      mesh.castShadow=shadows && !i
      mesh.receiveShadow=!i
      // Die ferne Fassung fehlt im Wasserspiegel.
      if(i) mesh.layers.set(1)
      mesh.visible=false
      scene.add(mesh)
      this.meshes.push(mesh)
      this.seats.push(seat)
    }
  }
  /** `first`: erstes Gelenk, `tone`: Helligkeit, `glow`: Leuchten, `presence`: 0 unsichtbar … 1 da. */
  place(far:boolean,first:number,tone:number,glow:number,presence:number) {
    const i=Number(far),k=this.filled[i]
    if(k>=this.limit) return
    this.seats[i].setXYZW(k,first,tone,glow,presence)
    this.filled[i]++
  }
  flush() {
    for(const [i,mesh] of this.meshes.entries()){
      const n=this.filled[i]
      mesh.visible=n>0
      ;(mesh.geometry as T.InstancedBufferGeometry).instanceCount=n
      if(n) this.seats[i].needsUpdate=true
      this.filled[i]=0
    }
  }
  get triangles(){return this.meshes.map(m=>(m.geometry.index?.count ?? 0)/3)}
  dispose() {
    for(const mesh of this.meshes){this.scene.remove(mesh);mesh.geometry.dispose()}
  }
}
export function begin(){used=0}
export function commit(){if(used) skeleton.needsUpdate=true}

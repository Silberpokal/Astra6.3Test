// Schauseite aller Gewächse. ?b=0..9 wählt das Biom, ?webgl die Ersatzausgabe, ?flora die Bodenpflanzen.
// window.show({b, only, view:'near'|'eye'|'far'|'lod', side:1|-1}) stellt die Kamera um.
import * as T from 'three/webgpu'
import { color, dot, fog, luminance, mix, normalWorldGeometry, pass, positionWorld, renderOutput, smoothstep, uv, vec3, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { clock, sample, sun, sunlight, traveler } from '../src/weather'
import { forest, type Growth } from '../src/trees'
import { random, tau } from '../src/geometry'

const params=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGPURenderer({canvas,forceWebGL:params.has('webgl'),powerPreference:'high-performance'})
await renderer.init()
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.1,1200)

// Licht, Dunst und Farbkurve wie im Spiel (sky.ts, effects.ts), ohne dessen Module zu laden.
const key=new T.DirectionalLight(0xffdda2,5.24)
key.castShadow=true
key.shadow.mapSize.setScalar(2048)
Object.assign(key.shadow.camera,{left:-51,right:51,top:51,bottom:-51,near:.2,far:248})
key.shadow.normalBias=.046;key.shadow.bias=-.00016;key.shadow.radius=1.6
const bounce=new T.DirectionalLight(0xffdfbe,.83)
bounce.position.set(.5,.33,.8)
scene.add(key,key.target,new T.HemisphereLight(0xb5dcff,0xf7ac91,1.58),bounce)
const ray=positionWorld.sub(vec3(0)).normalize()
const dome=new T.MeshBasicNodeMaterial({side:T.BackSide,fog:false,depthWrite:false})
const h=ray.y.max(0)
dome.colorNode=mix(mix(color(0xf5d5bc),color(0x61bddb),smoothstep(.02,.36,h)),color(0x355688),smoothstep(.19,.84,h))
  .add(vec3(1,.56,.235).mul(dot(ray,sun).saturate().pow(8).mul(.5)))
const sky=new T.Mesh(new T.SphereGeometry(1000,32,16),dome)
scene.add(sky)
scene.fogNode=fog(color(0x9cc0cf),positionWorld.sub(camera.position).length().mul(0))
const soils=[0x5c8a3e,0x5a3038,0xe8d2ac,0xd8ecfa,0x7a52a0,0xc2a040,0x4a6a50,0xc9786a,0x6a6898,0x5a3474]
const earth=new T.MeshLambertNodeMaterial({vertexColors:false})
const soil=new T.Color(),land=new T.PlaneGeometry(900,900)
land.rotateX(-Math.PI/2)
const floor=new T.Mesh(land,earth)
floor.receiveShadow=true
scene.add(floor)

const image=pass(scene,camera).getTextureNode(),glow=bloom(image,.205,.66,1.06)
const pipeline=new T.RenderPipeline(renderer)
pipeline.outputColorTransform=false
const graded=image.rgb.add(glow.rgb).mul(1.08),luma=luminance(graded)
const tone=mix(vec3(.94,1,1.08),vec3(1.035,.994,.947),smoothstep(.03,.68,luma))
const vivid=mix(vec3(luma),graded,mix(1,1.16,smoothstep(.02,.18,luma))).mul(tone)
const contrast=vivid.max(0).pow(1.105).add(vec3(.005,.008,.016)).mul(uv().sub(.5).length().pow(2).mul(.44).oneMinus())
const over=contrast.sub(.49).max(0)
pipeline.outputNode=renderOutput(vec4(contrast.min(.49).add(over.div(over.mul(1.98).add(1))),1))

type Show={b?:number,only?:number,view?:'near'|'eye'|'far'|'lod'|'wood',side?:number,zoom?:number}
let stands:{g:Growth,x:number,z:number,w:number}[]=[]
const props=new T.Group()
scene.add(props)
const size=(g:T.BufferGeometry)=>{g.computeBoundingBox();return g.boundingBox!.getSize(new T.Vector3())}
const count=(g?:T.BufferGeometry)=>g?g.index!.count/3:0

function put(g:Growth,far:boolean,places:[number,number,number,number][]) {
  const mesh=new T.InstancedMesh(far && g.far?g.far:g.geometry,g.material,places.length),m=new T.Matrix4()
  places.forEach(([x,z,s,a],i)=>mesh.setMatrixAt(i,m.makeRotationY(a).scale(new T.Vector3(s,s,s)).setPosition(x,0,z)))
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  props.add(mesh)
}

let state:Required<Show>={b:Number(params.get('b')??0),only:-1,view:'eye',side:1,zoom:1}
function show(next:Show={}) {
  state={...state,...next}
  const {b,only,view,side,zoom}=state
  props.traverse(o=>{if(o instanceof T.InstancedMesh) o.dispose()})
  props.clear()
  soil.setHex(soils[b])
  const turf=sample(positionWorld.xz.mul(.065)).r.mul(.5).add(sample(positionWorld.xz.mul(.6)).g.mul(.4)).add(.35)
  earth.colorNode=vec3(soil.r,soil.g,soil.b).mul(turf)
  earth.needsUpdate=true
  const list=forest(b)
  let x=0
  stands=list.map(g=>{
    const w=Math.max(2.4,Math.max(size(g.geometry).x,size(g.geometry).z)*1.02)
    x+=w/2
    const stand={g,x,z:0,w}
    x+=w/2+.8
    return stand
  })
  for(const s of stands) s.x-=x/2
  traveler.value.set(0,-90,0)
  const eye=new T.Vector3(),look=new T.Vector3()
  camera.fov=45
  let light=new T.Vector3()
  if(view==='wood'){
    // Gemischter Bestand wie im Spiel, aus Augenhöhe.
    const rng=random(b*31+7),spots:[number,number,number,number][][]=list.map(()=>[]),total=list.reduce((n,g)=>n+g.share,0)
    const taken:number[][]=[]
    for(let i=0;i<900;i++){
      const u=(rng()-.5)*230,w=-rng()*230+12
      let pick=rng()*total,k=0
      while((pick-=list[k].share)>0 && k<list.length-1) k++
      const s=list[k].scale[0]+rng()**1.6*(list[k].scale[1]-list[k].scale[0]),r=list[k].radius*s+1.9
      if(taken.some(([a,c,d])=>Math.hypot(a-u,c-w)<d+r) || Math.hypot(u,(w-6)*.6)<5) continue
      taken.push([u,w,r])
      spots[k].push([u,w*side,s,rng()*tau])
    }
    list.forEach((g,k)=>{
      const near=spots[k].filter(p=>Math.hypot(p[0],p[1])<75),far=spots[k].filter(p=>Math.hypot(p[0],p[1])>=75)
      if(near.length) put(g,false,near)
      if(far.length) put(g,true,far)
    })
    eye.set(0,2.1,12*side);look.set(0,4.4,-12*side);camera.fov=52
    light.set(0,0,0)
  } else if(view==='lod') {
    stands.forEach(s=>{put(s.g,false,[[s.x,0,1,.4]]);put(s.g,true,[[s.x,-26*side,1,.4]])})
    eye.set(0,9,x*.62*side);look.set(0,5,-8*side)
  } else {
    const chosen=only>=0?[stands[only]]:stands
    chosen.forEach(s=>put(s.g,view==='far',[[only>=0?0:s.x,0,1,.4]]))
    if(only>=0) {
      const box=size(list[only].geometry),tall=box.y,wide=Math.max(box.x,box.z)
      const d=Math.max(tall*1.22,wide*1.02)*(view==='near'?.5:view==='far'?4:1)/zoom+1.2
      eye.set(d*.24,view==='near'?1.7:1.9,d*side);look.set(0,view==='near'?tall*.42:tall*.47,0)
    } else {
      eye.set(0,view==='far'?6:3.2,(view==='far'?x*1.6:x*.66+4)*side);look.set(0,view==='far'?6:5.2,0)
      camera.fov=view==='far'?30:45
    }
  }
  camera.position.copy(eye);camera.lookAt(look)
  sky.position.set(0,0,0)
  key.target.position.copy(light);key.position.copy(light).addScaledVector(sunlight,122)
  const names=document.querySelector('#names')!
  names.textContent=''
  resize()
  if(only<0 && view!=='wood') for(const s of stands){
    const p=new T.Vector3(s.x,0,0).project(camera),label=document.createElement('span')
    label.textContent=`${s.g.name}\n${count(s.g.geometry)} / ${count(s.g.far)}`
    label.style.left=`${(p.x*.5+.5)*100}%`
    names.append(label)
  }
  return list.map(g=>`${g.name}: ${count(g.geometry)}/${count(g.far)} ${size(g.geometry).toArray().map(c=>c.toFixed(1)).join('x')}`)
}
function resize() {
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
addEventListener('resize',resize)
Object.assign(window,{backend:'isWebGPUBackend' in renderer.backend?'WebGPU':'WebGL 2',show,state:()=>state})
const started=performance.now()
const report=show()
console.info('Aufbau',Math.round(performance.now()-started),'ms',report)
let last=performance.now()
function frame(now:number) {
  clock.value+=Math.min(.1,(now-last)/1000)
  last=now
  pipeline.render()
  document.querySelector('#loading')?.remove()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
void normalWorldGeometry

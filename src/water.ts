import * as T from 'three/webgpu'
import { cameraPosition, color, dot, mix, positionWorld, reflect, reflector, screenUV, sin, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl'
import { clamp, random, Shapes, smooth, tau } from './geometry'
import { cascades, edge, ground, river } from './terrain'
import { clock, cloudLight, gust, sample, sun, sunlight, traveler } from './weather'

function falls(scene:T.Scene) {
  const curtain=new Shapes(),coords:number[]=[],rng=random(319)
  const drops=new Shapes()
  drops.lump(0,0,0,.048,.104,.048,0xf1ffff)
  const spray=new T.InstancedMesh(drops.geometry(),new T.MeshBasicNodeMaterial({vertexColors:true}),512)
  const seeds=Array.from({length:spray.count},()=>[rng(),rng(),rng()*tau])
  spray.frustumCulled=false
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const fog=new T.SpriteNodeMaterial({transparent:true,depthWrite:false})
  const radial=uv().sub(.5).length().mul(2).oneMinus().saturate()
  const mist=sample(uv().mul(.42).add(vec2(clock.mul(.013),clock.mul(.074))))
  fog.opacityNode=radial.pow(1.23).mul(mist.r.add(.27))
  fog.colorNode=vec3(.77,1.1,1.22)
  for(const {z,side,width} of cascades) {
    const start=curtain.vertices.length/3
    for(let i=0;i<=22;i++){
      const u=i/22,v=z+(u-.5)*width
      const crest=ground(river(v)+side*16,v)
      for(let j=0;j<=26;j++){
        const t=j/26
        const x=river(v)+side*(17.6-10.8*Math.sqrt(t)-.37*Math.sin(u*31+t*4))
        const k=curtain.point([x,crest*(1-t)+.24-t*.87,v+(u-.5)*t*t*2.32],0xffffff)
        coords.push(u,t)
        if(k>start+26 && j) curtain.indices.push(k-28,k-27,k,k-28,k,k-1)
      }
    }
    for(let i=-2;i<=2;i++){
      const cloud=new T.Sprite(fog)
      cloud.position.set(river(z)+side*(6+rng()),1.12+rng(),z+i*width*.25)
      cloud.scale.set(7.2,5.1,1)
      scene.add(cloud)
    }
  }
  const water=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false})
  const flow=vec2(uv().x,uv().y.sqrt())
  const streak=sample(flow.mul(vec2(1.58,.34)).sub(vec2(0,clock.mul(.17))))
  const foam=sample(flow.mul(vec2(.34,.086)).sub(vec2(0,clock.mul(.069))))
  const wet=streak.r.mul(.64).add(foam.g.mul(.36))
  const border=smoothstep(0,.12,uv().x.oneMinus().min(uv().x))
  const broken=sample(flow.mul(vec2(.83,.96)).sub(vec2(0,clock.mul(.48)))).r
  water.colorNode=mix(color(0x2f737f),vec3(1.54,1.82,1.91),smoothstep(.24,.68,wet))
  water.opacityNode=border.mul(smoothstep(.27,.65,wet)).mul(smoothstep(0,.036,uv().y))
    .mul(smoothstep(.12,.52,broken).mul(.61).add(.39))
  curtain.mesh(scene,water,false).geometry.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  const obj=new T.Object3D()
  scene.add(spray)
  return ()=>{
    for(const [i,[u,phase,angle]] of seeds.entries()){
      const {side,z,width}=cascades[i%cascades.length]
      const t=(clock.value*(.82+u)+phase)%1
      obj.position.set(river(z)+side*(6.8-t*4)+Math.sin(angle)*t,.12+10*t*(1-t)*u,z+Math.cos(angle)*width*.5)
      obj.scale.setScalar((1-t)*1.4)
      obj.updateMatrix()
      spray.setMatrixAt(i,obj.matrix)
    }
    spray.instanceMatrix.needsUpdate=true
  }
}

// Wassertiefe mit Vorzeichen, Licht vom Tal, Gischt und Ufernähe in
// einem Texel. Das Gelände muss dafür keinen Schattenpass mitzeichnen.
function basinMap() {
  const size=edge*2+1,basin=new Uint8Array(size*size*4)
  for(let z=-edge;z<=edge;z++) for(let x=-edge;x<=edge;x++){
    const k=((z+edge)*size+x+edge)*4
    const h=ground(x,z)
    basin[k]=clamp(127.5-h*42.5,0,255)
    if(h>1) continue
    let slope=0
    for(let d=3;d<=60;d+=3) slope=Math.max(slope,ground(x+d*sunlight.x,z+d*sunlight.z)/d)
    basin[k+1]=255*(1-smooth(slope-sunlight.y,.045,.52))
    for(const fall of cascades){
      const dx=x-river(fall.z)-fall.side*6.4,dz=(z-fall.z)*4/fall.width
      basin[k+2]=Math.max(basin[k+2],255*(1-smooth(dx*dx+dz*dz,1,19)))
    }
    const bank=Math.max(ground(x-3,z),ground(x+3,z),ground(x,z-3),ground(x,z+3))
    basin[k+3]=255*smooth(bank,-3,1)
  }
  const map=new T.DataTexture(basin,size,size)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return texture(map,positionWorld.xz.div(size).add(.5))
}

export function lake(scene:T.Scene,camera:T.Camera) {
  const spray=falls(scene)
  const basin=basinMap()
  const p=positionWorld.xz
  const depth=basin.r.mul(2).sub(1).saturate()
  const flow=vec2(clock.mul(.006),clock.mul(-.009))
  const swell=sample(p.mul(vec2(.035,.066)).add(flow))
  const caps=sample(p.mul(vec2(.114,.228)).sub(flow.mul(1.82)).add(swell.r.mul(.025)))
  const streak=sample(p.mul(vec2(.037,.26)).add(flow.mul(2.6)).add(swell.rg.mul(.073)))
  const ripple=swell.ba.sub(.5).mul(.24).add(caps.ba.sub(.5).mul(basin.b.mul(.29).add(.14)))
  const wake=Array.from({length:5},()=>uniform(new T.Vector4(0,0,-4,0)))
  let next=0
  const rings=wake.map(circle=>{
    const delta=p.sub(circle.xy),radius=delta.length()
    const age=clock.sub(circle.z)
    const front=radius.add(swell.r.mul(.12)).sub(age.mul(2.7))
    const falloff=front.abs().mul(-2.74).exp().mul(age.mul(.56).oneMinus().saturate())
    return delta.div(radius.add(.03)).mul(sin(front.mul(13))).mul(falloff).mul(circle.w).mul(smoothstep(0,.11,age))
  }).reduce((a,b)=>a.add(b))
  const gradient=ripple.add(rings.mul(.23))
  const n=vec3(gradient.x,1,gradient.y).normalize()
  const eye=cameraPosition.sub(positionWorld),view=eye.normalize()
  const distance=smoothstep(19,103,eye.length())
  const fresnel=dot(n,view).saturate().oneMinus().pow(3.1)
  const light=dot(reflect(view.negate(),n),sun).saturate()
  const ridge=streak.r.mul(.76).add(swell.g.mul(.24)).sub(.52).abs()
  const threads=smoothstep(.012,.062,ridge).oneMinus().mul(smoothstep(.47,.72,caps.g))
  const glint=light.pow(920).mul(3.65).add(light.pow(68).mul(threads.mul(2.14).add(.27)))
    .mul(basin.g.mul(.76).add(.24)).mul(cloudLight)
  const foam=sin(depth.mul(42).add(clock.mul(2.2)).add(swell.r.mul(8)))
  const wash=smoothstep(.58,.97,foam).mul(smoothstep(.036,.29,depth).oneMinus())
  const lip=smoothstep(.015,.091,depth.add(caps.r.mul(.047))).oneMinus()
  const surf=wash.add(lip).add(basin.b.mul(caps.g.add(threads))).saturate()
  const shallows=depth.oneMinus().max(basin.a.mul(.52))
  const caustics=smoothstep(.65,.79,swell.g.add(caps.g).mul(.5)).mul(shallows)
  const bed=mix(color(0x07587c),color(0x05adac),smoothstep(.02,.7,shallows))
  const deep=mix(bed,color(0x9ef3c9),smoothstep(.55,1,shallows))
    .mul(mix(vec3(.53,.7,.87),vec3(1.04,1.08,1),basin.g))
  const mirror=reflector({resolutionScale:.39,bounces:false})
  mirror.reflector.getVirtualCamera(camera).layers.set(0)
  camera.layers.enable(1)
  const distortion=gradient.mul(vec2(.086,.184)).mul(distance.mul(.55).oneMinus())
  mirror.uvNode=screenUV.flipX().add(distortion).clamp(.002,.998)
  const body=deep.add(vec3(.39,.81,.59).mul(caustics)).mul(swell.r.mul(.41).add(.81))
  const reflection=mix(body,mirror.rgb.mul(vec3(.79,.95,1)),fresnel.mul(.73).add(.17))
  const froth=surf.mul(.94).add(rings.length().mul(.64)).add(threads.mul(.18))
  const spark=vec3(1,.755,.43).mul(glint).add(vec3(.72,1,1.03).mul(froth))
  const water=new T.MeshLambertNodeMaterial()
  water.colorNode=body.mul(.47)
  water.emissiveNode=reflection.mul(.73).add(spark)
  const mesh=new T.Mesh(new T.PlaneGeometry(2*edge,2*edge),water)
  mesh.add(mirror.target)
  mesh.rotation.x=-Math.PI/2
  mesh.receiveShadow=true
  scene.add(mesh)
  return {
    mirror:mirror.reflector,
    update() {
      const {x,y,z}=traveler.value
      mesh.visible=Math.hypot(x,z)<805
      if(!mesh.visible) return
      spray()
      const reach=gust.value*1.12
      const last=wake[(next+wake.length-1)%wake.length].value
      const moved=Math.hypot(x-last.x,z-last.y)
      if(y<reach && clock.value-last.z>(moved>.2?.24:.96)){
        wake[next].value.set(x,z,clock.value,clamp(1-y/reach,0,1)*clamp(moved,.29,.88))
        next=(next+1)%wake.length
      }

    }
  }
}

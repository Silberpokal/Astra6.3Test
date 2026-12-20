import * as T from 'three/webgpu'
import { cameraPosition, dot, float, hash, mix, positionWorld, reflect, reflector, screenUV, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4, viewportSharedTexture } from 'three/tsl'
import { air, heaven, toSun } from './atmosphere'
import { clamp, random, Shapes, smooth, tau } from './geometry'
import type { reliefs } from './relief'
import { cascades, edge, ground, river } from './terrain'
import { clock, coverage, daylight, deck, gust, reliefAt, sample, sun, traveler } from './weather'

type Float=T.Node<'float'>
type Vec3=T.Node<'vec3'>

function falls(scene:T.Scene) {
  const curtain=new Shapes(),coords:number[]=[],rng=random(319)
  const drops=new Shapes()
  drops.lump(0,0,0,.048,.104,.048,0xf1ffff)
  const bead=new T.MeshBasicNodeMaterial()
  bead.colorNode=mix(vec3(air.dome),vec3(air.lit),.75)
  const spray=new T.InstancedMesh(drops.geometry(),bead,512)
  const seeds=Array.from({length:spray.count},()=>[rng(),rng(),rng()*tau])
  spray.frustumCulled=false
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const fog=new T.SpriteNodeMaterial({transparent:true,depthWrite:false})
  const radial=uv().sub(.5).length().mul(2).oneMinus().saturate()
  const mist=sample(uv().mul(.42).add(vec2(clock.mul(.013),clock.mul(.074))))
  fog.opacityNode=radial.pow(1.23).mul(mist.r.add(.27)).mul(.8)
  fog.colorNode=mix(vec3(air.dome),vec3(air.lit),.72)
  const parts:T.Object3D[]=[spray]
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
      parts.push(cloud)
    }
  }
  const water=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false})
  const flow=vec2(uv().x,uv().y.sqrt())
  const streak=sample(flow.mul(vec2(1.58,.34)).sub(vec2(0,clock.mul(.17))))
  const foam=sample(flow.mul(vec2(.34,.086)).sub(vec2(0,clock.mul(.069))))
  const strand=sample(flow.mul(vec2(5.1,.21)).sub(vec2(0,clock.mul(.23)))).g
  const wet=streak.r.mul(.52).add(foam.g.mul(.3)).add(strand.mul(.2))
  const border=smoothstep(0,.12,uv().x.oneMinus().min(uv().x))
  const broken=sample(flow.mul(vec2(.83,.96)).sub(vec2(0,clock.mul(.48)))).r
  const bright=mix(vec3(air.lit),vec3(air.glow),toSun(positionWorld.sub(cameraPosition).normalize()).pow(3).mul(.4)).mul(1.1)
  water.colorNode=mix(vec3(air.dome).mul(.42),bright,smoothstep(.26,.7,wet).mul(uv().y.mul(.35).add(.65)))
  water.opacityNode=border.mul(smoothstep(.27,.62,wet)).mul(smoothstep(0,.036,uv().y))
    .mul(smoothstep(.12,.52,broken).mul(.61).add(.39))
  const sheet=curtain.mesh(scene,water,false)
  sheet.geometry.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  scene.add(...parts)
  const obj=new T.Object3D()
  return (visible:boolean)=>{
    sheet.visible=visible
    for(const part of parts) part.visible=visible
    if(!visible) return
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

// Tiefe mit Vorzeichen, Gischt und Ufernähe in einem Texel je Meter.
function basinMap() {
  const size=edge*2+1,basin=new Uint8Array(size*size*4)
  for(let z=-edge;z<=edge;z++) for(let x=-edge;x<=edge;x++){
    const k=((z+edge)*size+x+edge)*4
    const h=ground(x,z)
    basin[k]=clamp(127.5-h*42.5,0,255)
    if(h>1) continue
    for(const fall of cascades){
      const dx=x-river(fall.z)-fall.side*6.4,dz=(z-fall.z)*4/fall.width
      basin[k+1]=Math.max(basin[k+1],255*(1-smooth(dx*dx+dz*dz,1,19)))
    }
  }
  const map=new T.DataTexture(basin,size,size)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return texture(map,positionWorld.xz.div(size).add(.5))
}

const p=positionWorld.xz
const wake=Array.from({length:6},()=>uniform(new T.Vector4(0,0,-40,0)))

/** Kleine Kreise von Regentropfen: je Feld ein Ring, der an zufälliger Stelle neu beginnt. */
function raindrops(scale:number,shift:number) {
  const q=p.mul(scale).add(shift),cell=q.floor(),seed=dot(cell.add(40000),vec2(1,397)).add(shift*7919)
  const offset=hash(seed),time=clock.mul(1.3).add(offset.mul(9)),turn=time.floor()
  const spot=vec2(hash(seed.add(turn.mul(31))),hash(seed.add(turn.mul(57)).add(977))).mul(.5).add(.25)
  const delta=q.sub(cell).sub(spot),radius=delta.length(),age=time.fract()
  const front=radius.sub(age.mul(.34))
  return delta.div(radius.add(.02)).mul(sin(front.mul(64))).mul(front.abs().mul(-21).exp()).mul(age.oneMinus().pow(1.4))
}

type Body={depth:Float,spray:Float,tint:Vec3,clear:Vec3,calm:Float,mirror?:T.Node<'vec4'>&{uvNode:unknown,rgb:Vec3,a:Float},refract:boolean}
/**
 * Eine Wasserfläche. `depth` in Metern. Licht verliert auf dem Weg durchs Wasser seine Farbe (`clear` je Meter),
 * das Wasser selbst streut `tint` zurück. So entstehen flache Ufer und tiefes Blau aus derselben Rechnung.
 */
function surface({depth,spray,tint,clear,calm,mirror,refract}:Body) {
  const eye=cameraPosition.sub(positionWorld),view=eye.normalize(),length=eye.length()
  const far=smoothstep(20,170,length)
  const t=clock
  const swell=sample(p.mul(vec2(.017,.025)).add(vec2(t.mul(.0052),t.mul(-.0075))))
  const waves=sample(p.mul(vec2(.052,.083)).add(vec2(t.mul(-.011),t.mul(.0098))).add(swell.r.mul(.04)))
  const caps=sample(p.mul(vec2(.171,.236)).add(vec2(t.mul(.021),t.mul(.017))).add(waves.r.mul(.033)))
  const shore=smoothstep(0,.9,depth)
  const rings=wake.map(circle=>{
    const delta=p.sub(circle.xy),radius=delta.length()
    const age=clock.sub(circle.z)
    const front=radius.add(waves.r.mul(.12)).sub(age.mul(2.5))
    const falloff=front.abs().mul(-2.4).exp().mul(age.mul(.5).oneMinus().saturate())
    return delta.div(radius.add(.03)).mul(sin(front.mul(12))).mul(falloff).mul(circle.w).mul(smoothstep(0,.11,age))
  }).reduce((a,b)=>a.add(b))
  const splash=raindrops(1.35,0).add(raindrops(2.3,.43)).mul(air.rain).mul(smoothstep(34,7,length)).mul(.5)
  const ripple=swell.ba.sub(.5).mul(.16).add(waves.ba.sub(.5).mul(.2)).add(caps.ba.sub(.5).mul(spray.mul(.3).add(.15)))
    .mul(shore.mul(.55).add(.45)).mul(calm)
  const gradient=ripple.mul(far.mul(.45).oneMinus()).add(rings.mul(.22)).add(splash)
  const n=vec3(gradient.x,1,gradient.y).normalize()
  const fresnel=dot(n,view).saturate().oneMinus().pow(4.2).mul(.94).add(.045)

  // Spiegelung: Himmel und Wolkendecke gerechnet, Landschaft aus der Spiegelkamera.
  const back=reflect(view.negate(),n),up=vec3(back.x,back.y.abs().max(.02),back.z).normalize()
  const lift=deck.floor.add(18).sub(positionWorld.y).div(up.y.max(.07))
  const cloud=coverage(p.add(up.xz.mul(lift))).mul(smoothstep(.06,.24,up.y)).mul(.82)
  const above=mix(heaven(up),mix(vec3(air.shade),vec3(air.lit),toSun(up).mul(.5).add(.42)),cloud)
  let image:Vec3=above
  if(mirror) {
    mirror.uvNode=screenUV.flipX().add(gradient.mul(vec2(.09,.2)).mul(far.mul(.6).oneMinus())).clamp(.002,.998)
    image=mix(above,mirror.rgb,mirror.a.saturate())
  }

  // Durchsicht: Grund mit Lichtnetzen, nach Tiefe gefärbt.
  const path=depth.max(0).mul(float(1).div(view.y.max(.24)).mul(.42).add(.8))
  const pass=clear.mul(path).negate().exp()
  const bed=p.sub(view.xz.mul(depth).mul(.5))
  const net=sample(bed.mul(.21).add(vec2(t.mul(.012),t.mul(-.016)))).r
  const mesh=sample(bed.mul(.33).sub(vec2(t.mul(.017),t.mul(.009)))).r
  const caustics=net.sub(.5).abs().mul(-21).exp().add(mesh.sub(.5).abs().mul(-21).exp()).mul(depth.mul(-.75).exp()).mul(smoothstep(.05,.4,depth))
  const sunny=daylight
  const body=tint.mul(sunny.mul(.62).add(.38)).mul(swell.r.mul(.5).add(.75))
  // Durchleuchtete Wellenflanken im Gegenlicht.
  const thin=toSun(view.negate()).pow(3).mul(waves.r.sub(.42).max(0)).mul(shore).mul(sunny)
  const scatter=body.add(tint.add(vec3(air.beam).mul(.1)).mul(thin).mul(1.7))
  const floorLight=vec3(air.beam).mul(caustics).mul(sunny).mul(.55)

  const light=toSun(back)
  const glint=light.pow(mix(float(900),float(190),far)).mul(mix(float(5.5),float(2.1),far))
    .add(light.pow(46).mul(smoothstep(.56,.75,caps.g.mul(.6).add(waves.g.mul(.4)))).mul(.75)).mul(sunny)

  // Schaum: Spitze am Ufer, die nach außen zerfällt, darüber zwei auslaufende Wellenkämme.
  const lace=sample(p.mul(.31).add(vec2(t.mul(.008),t.mul(-.006))).add(waves.ba.mul(.05))).g.mul(.55)
    .add(sample(p.mul(.83).sub(vec2(t.mul(.011),t.mul(.004)))).r.mul(.45))
  const fringe=smoothstep(.0,.15,lace.sub(smoothstep(-.02,.42,depth).mul(.7).add(.12)))
  const breath=sin(depth.mul(7.5).add(t.mul(1.15)).add(swell.r.mul(9)).add(waves.r.mul(3)))
  const crests=smoothstep(.78,1,breath).mul(smoothstep(.95,.1,depth)).mul(smoothstep(.36,.6,lace))
  const churn=spray.mul(smoothstep(.3,.62,lace.add(spray.mul(.22))))
  const foam=fringe.add(crests.mul(.8)).add(churn).add(rings.length().mul(.5)).saturate().mul(mix(float(1),float(.55),far)).mul(calm.mul(.5).add(.5))
  const white=mix(vec3(air.shade),vec3(air.lit),sunny.mul(.75).add(.15))

  const material=new T.MeshLambertNodeMaterial({transparent:true})
  const solid=pass.oneMinus(),opaque=solid.dot(vec3(.34,.33,.33))
  const keep=fresnel.oneMinus().mul(foam.oneMinus())
  if(refract) {
    const bend=gradient.mul(vec2(.5,.32)).mul(smoothstep(0,.8,depth)).mul(float(1).div(length.mul(.16).add(1))).mul(.34)
    const behind=viewportSharedTexture(screenUV.add(bend).clamp(.002,.998)).rgb as Vec3
    material.colorNode=scatter.mul(solid).mul(keep).mul(.5)
    material.emissiveNode=behind.mul(floorLight.add(1)).mul(pass).add(scatter.mul(solid).mul(.52)).mul(keep)
      .add(image.mul(fresnel).mul(foam.oneMinus())).add(white.mul(foam).mul(.94)).add(vec3(air.beam).mul(glint))
    material.opacityNode=smoothstep(-.03,.03,depth)
  } else {
    const cover=opaque.mul(.94).max(fresnel).max(foam).max(.12)
    material.colorNode=scatter.mul(keep).mul(.5)
    material.emissiveNode=scatter.mul(.52).mul(keep).add(floorLight.mul(.3)).add(image.mul(fresnel).mul(foam.oneMinus()))
      .add(white.mul(foam).mul(.94)).add(vec3(air.beam).mul(glint))
    material.opacityNode=cover.mul(smoothstep(-.03,.03,depth))
  }
  return material
}

export function lake(scene:T.Scene,camera:T.Camera) {
  const spray=falls(scene)
  const basin=basinMap()
  camera.layers.enable(1)
  const mirror=reflector({resolutionScale:.39,bounces:false})
  mirror.reflector.getVirtualCamera(camera).layers.set(0)
  type Mirror=Body['mirror']
  const pass={depth:basin.r.sub(.5).mul(6),spray:basin.g,tint:vec3(.012,.215,.27),clear:vec3(.92,.21,.16),calm:float(1)}
  const home={plain:surface({...pass,refract:false}),
    mirror:surface({...pass,mirror:mirror as unknown as Mirror,refract:false}),
    full:surface({...pass,mirror:mirror as unknown as Mirror,refract:true})}
  const mesh=new T.Mesh(new T.PlaneGeometry(2*edge,2*edge),home.mirror)
  mesh.add(mirror.target)
  mesh.rotation.x=-Math.PI/2
  mesh.receiveShadow=true
  mesh.renderOrder=-1
  scene.add(mesh)

  // Seen der freien Welt: eine Fläche auf festem Wasserstand, die mitreist. Ufer und Tiefe kommen aus der Geländekarte.
  const level=uniform(0),tint=uniform(new T.Vector3(.01,.2,.22)),clear=uniform(new T.Vector3(.9,.25,.2)),calm=uniform(1)
  const map=reliefAt(p)
  const reach=smoothstep(440,490,p.sub(traveler.xz).length()).oneMinus()
  const wild={depth:level.sub(map.r).mul(smoothstep(-34,-12,map.b)),spray:float(0),tint:vec3(tint),clear:vec3(clear),calm}
  const pools={plain:surface({...wild,refract:false}),full:surface({...wild,refract:true})}
  for(const material of [pools.plain,pools.full]) {
    material.opacityNode=(material.opacityNode as Float).mul(reach)
    material.maskNode=map.b.greaterThan(-34).and(map.b.lessThan(level.add(.5))).and(reach.greaterThan(.01))
  }
  const pool=new T.Mesh(new T.PlaneGeometry(960,960),pools.plain)
  pool.rotation.x=-Math.PI/2
  pool.receiveShadow=true
  pool.visible=false
  pool.renderOrder=-1
  scene.add(pool)

  // Je Biom: Streufarbe, Farbverlust je Meter, Wellengang. Das Salzmeer ist flach, hell und fast spiegelglatt.
  const moor=[.035,.062,.034,1.5,1.25,1.7,.4],coral=[.01,.3,.3,.9,.17,.15,1],salt=[.11,.33,.36,.62,.2,.17,.45],plain=[.012,.2,.25,.92,.24,.18,1]
  const mixed=new Float32Array(7)
  let next=0
  return {
    mirror:mirror.reflector,
    /** 0: ohne Spiegelkamera, 1: mit Spiegelkamera, 2: dazu Lichtbrechung. */
    detail(step:number) {
      mesh.material=step>1?home.full:step?home.mirror:home.plain
      pool.material=step>1?pools.full:pools.plain
    },
    update(land:ReturnType<typeof reliefs>,weights:Float32Array) {
      const {x,y,z}=traveler.value
      mesh.visible=Math.hypot(x,z)<805
      spray(Math.hypot(x-25,z+112)<420)
      pool.visible=land.wet>.0004
      if(pool.visible) {
        pool.position.set(Math.round(x/4)*4,land.level,Math.round(z/4)*4)
        level.value=land.level
        const a=weights[6],b=weights[7],s=weights[2],c=Math.max(0,1-a-b-s)
        for(let i=0;i<7;i++) mixed[i]=moor[i]*a+coral[i]*b+salt[i]*s+plain[i]*c
        tint.value.fromArray(mixed,0)
        clear.value.fromArray(mixed,3)
        calm.value=mixed[6]
      }
      const height=mesh.visible && Math.max(Math.abs(x),Math.abs(z))<edge?0:pool.visible?land.level:-1e3
      const reach=gust.value*1.12,over=y-height
      const last=wake[(next+wake.length-1)%wake.length].value
      const moved=Math.hypot(x-last.x,z-last.y)
      if(over<reach && over>-3 && clock.value-last.z>(moved>.2?.24:.96)){
        wake[next].value.set(x,z,clock.value,clamp(1-over/reach,0,1)*clamp(moved,.29,.88))
        next=(next+1)%wake.length
      }
    }
  }
}

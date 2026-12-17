import * as T from 'three/webgpu'
import { atan, cameraPosition, color, dot, fog, mix, positionWorld, sin, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl'
import { canyon, drift, sample, sun, sunlight, traveler } from './weather'
import { lake } from './water'
import { gorge } from './terrain'
import { noise, smooth, tau } from './geometry'
import { sites } from './sites'
import { sanctuary } from './biomes'

export const haze=uniform(1)
const ray=positionWorld.sub(cameraPosition)
const dir=ray.normalize()
const facing=dot(dir,sun).saturate()
const gold=vec3(1,.56,.235)
const twilight=uniform(0),aura=uniform(new T.Color()),strength=uniform(0)
const aerial=smoothstep(76,220,cameraPosition.y)
const horizonLight=mix(mix(color(0xf5d5bc),color(0x94c1de),aerial),aura,strength.mul(.68))
const horizonAir=horizonLight.add(gold.mul(facing.pow(8)).mul(.32).mul(twilight.oneMinus()))

// Die fernste Gebirgskette ist Teil des Himmels. Gratlicht, Schnee und
// Dunst einmal malen, statt im Flug weitere Geländekacheln zu zeichnen.
function alpineSky() {
  const width=2048,height=160,span=.4
  const pixels=new Uint8Array(width*height*4),last=new Float32Array(height)
  const peaks=[[-.68,.307],[-.51,.246],[.074,.226],[.178,.319],[.255,.257],[.46,.295],[.83,.348]]
  const solarAngle=Math.atan2(sunlight.x,-sunlight.z)
  for(let i=-1;i<width;i++) {
    const a=((i+.5)/width-.5)*tau,x=Math.sin(a),z=-Math.cos(a)
    const ridge=(s:number,b=0)=>1-Math.abs(noise(x*s+b,z*s+b*.57)*2-1)
    let summit=.105+ridge(5)*.115
    for(const [center,top] of peaks) summit=Math.max(summit,top-Math.abs(a-center)*(a<center?.84:1.27))
    const side=-(sunlight.x*Math.cos(a)+sunlight.z*x)
    const pass=1-smooth(Math.abs(a-solarAngle),.034,.18)
    const crest=summit+(ridge(32)-.5)*.034+(ridge(94)-.5)*.016-pass*.08
    for(let j=0;j<height;j++) {
      const h=(j+.5)*span/height
      const bend=h*8+ridge(9,h*13)*2.3+ridge(23,h*24)*.41
      const flute=ridge(26,bend)*.57+ridge(76,-bend*1.73)*.29+ridge(154,bend*2.7)*.14
      const slope=(flute-last[j])*side
      last[j]=flute
      if(i<0) continue
      const k=(j*width+i)*4
      pixels[k]=255*smooth(slope+flute*.047,-.054,.103)
      pixels[k+1]=255*smooth(h+(flute-.5)*.158,.181,.221)
      pixels[k+2]=255*smooth(h,.045,.283)
      pixels[k+3]=255*smooth(crest+(flute-.5)*.04-h,-.001,.001)
    }
  }
  const map=new T.DataTexture(pixels,width,height)
  map.wrapS=T.RepeatWrapping
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  const angle=atan(dir.x,dir.z.negate()).div(tau).add(.5)
  const rise=dir.y.div(dir.xz.length().max(.01)).add(cameraPosition.y.div(1800))
  const range=texture(map,vec2(angle,rise.div(span)))
  const rock=mix(color(0x507ca4),color(0xe7a884),range.r)
  const ice=mix(color(0xadcde6),vec3(1.48,1.12,.83),range.r)
  const pigment=mix(rock,ice,range.g)
  const depth=range.b.mul(.49).add(.31).mul(twilight.mul(.68).oneMinus())
  return {tint:mix(horizonAir,pigment,depth),cover:range.a.mul(smoothstep(0,.068,dir.y))}
}

function heavens() {
  const height=dir.y.max(0)
  const horizon=mix(horizonLight,mix(color(0x61bddb),color(0x43326e),twilight),smoothstep(.025,.356,height))
  const zenith=mix(horizon,mix(color(0x355688),color(0x080d33),twilight),smoothstep(.19,.84,height))
  const halo=facing.pow(8).mul(.32).add(facing.pow(55).mul(.81)).add(facing.pow(380).mul(2.3))
  const curtain=sin(dir.x.mul(5).add(drift.x.mul(80))).mul(.13).add(.4)
  const ribbons=height.sub(curtain).abs().mul(-11).exp().mul(sample(dir.xz.mul(vec2(1.4,.19)).add(drift)).g)
  const stars=smoothstep(.83,.98,sample(dir.xz.mul(5)).r).mul(2.3)
  const atmosphere=zenith.add(gold.mul(halo).mul(twilight.oneMinus())).add(vec3(.15,1,.81).mul(ribbons).add(stars).mul(twilight))
  const skyUV=dir.xz.div(height.add(.092)).mul(.167).add(drift).add(vec2(.21,.46))
  const warp=sample(skyUV.mul(.72).add(drift)).rg.sub(.5).mul(.095)
  const uv=skyUV.add(warp)
  const mass=sample(uv)
  const fray=sample(uv.mul(3.8).sub(drift))
  const density=mass.r.mul(.67).add(fray.g.mul(.21)).add(fray.r.mul(.12))
  const edge=sample(uv.add(sun.xz.mul(.024))).r
  const backlight=smoothstep(-.07,.18,mass.r.sub(edge))
  const lining=smoothstep(.46,.55,density).mul(smoothstep(.55,.65,density).oneMinus())
  const cover=smoothstep(.405,.565,density).mul(smoothstep(.04,.19,height))
    .mul(smoothstep(.971,.999,facing).mul(.76).oneMinus())
  const cloud=mix(color(0x8099be),vec3(1.34,1.27,1.2),backlight)
    .add(vec3(1,.81,.59).mul(lining).mul(facing.pow(7).add(.26)))
    .add(gold.mul(facing.pow(8).mul(.43)))
  const cirrus=sample(skyUV.mul(vec2(.7,3.3)).add(drift)).g
  const sky=mix(atmosphere,color(0xffecde),smoothstep(.58,.94,cirrus).mul(.21))
  const disc=smoothstep(.99967,.99976,facing)
  const peaks=alpineSky()
  const backdrop=mix(sky,cloud,cover.mul(twilight.mul(.79).oneMinus()))
  const skyMat=new T.MeshBasicNodeMaterial({side:T.BackSide,fog:false,depthWrite:false})
  skyMat.colorNode=mix(horizonAir,mix(backdrop,peaks.tint,peaks.cover)
    .add(mix(vec3(9,6.3,3.15),vec3(1.7,2,4),twilight).mul(disc)),smoothstep(0,.075,height))
  const dome=new T.Mesh(new T.SphereGeometry(1050,40,24),skyMat)
  dome.frustumCulled=false
  dome.renderOrder=10
  return dome
}

function valleyClouds(scene:T.Scene) {
  const uv=positionWorld.xz.mul(.0038).add(drift).add(positionWorld.y.mul(.024))
  const vapor=sample(uv).r.mul(.66).add(sample(uv.mul(3.2).sub(drift)).g.mul(.34))
  const radius=positionWorld.xz.length()
  const rim=smoothstep(144,243,radius).mul(smoothstep(315,445,radius).oneMinus())
  const veil=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,fog:false})
  veil.colorNode=mix(color(0xa6bed2),color(0xffedd6),facing.pow(4).add(vapor.mul(.27)).saturate())
  const distance=smoothstep(5,41,ray.length()).mul(smoothstep(310,463,ray.length()).oneMinus())
  veil.opacityNode=distance.mul(rim).mul(smoothstep(.25,.71,vapor)).mul(smoothstep(.002,.28,dir.y.abs()))
  const plane=new T.PlaneGeometry(950,950)
  for(const h of [-14,9,26]) {
    const bank=new T.Mesh(plane,veil)
    bank.rotation.x=-Math.PI/2
    bank.position.y=h
    scene.add(bank)
  }
}

export function sky(scene:T.Scene,camera:T.PerspectiveCamera) {
  const dome=heavens()
  scene.add(dome)
  valleyClouds(scene)
  const altitude=positionWorld.y.max(-15)
  const mist=altitude.mul(-.052).exp().mul(.0031).add(.00152)
  const belt=altitude.sub(22).abs().mul(-.074).exp().mul(.0016)
  const warm=facing.pow(12).mul(aerial.mul(.52).oneMinus())
  const air=mix(color(0x79afc9),vec3(.91,.654,.494),warm.mul(.79))
  const fogColor=mix(mix(air,aura,strength.mul(.6)),color(0x4699b2),canyon)
  const falloff=smoothstep(38,182,ray.length()).mul(.47).add(.52)
  const thickness=ray.length().sub(8).max(0).mul(mist.add(belt).mul(falloff).add(canyon.mul(.018)))
  const fade=smoothstep(455,655,ray.length())
  scene.fogNode=fog(mix(fogColor,horizonAir,fade),thickness.mul(haze).negate().exp().oneMinus().max(fade))
  const water=lake(scene,camera)
  const daylight=new T.Color(0xffdda2),moonlight=new T.Color(0xa7abff),skylight=new T.Color(0xb5dcff)
  const key=new T.DirectionalLight(daylight,5.24)
  key.castShadow=true
  key.shadow.mapSize.setScalar(2048)
  Object.assign(key.shadow.camera,{left:-51,right:51,top:51,bottom:-51,near:.2,far:248})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.046
  key.shadow.bias=-.00016
  key.shadow.radius=1.6
  const fill=new T.HemisphereLight(skylight,0xf7ac91,1.58)
  const bounce=new T.DirectionalLight(0xffdfbe,.83)
  bounce.position.set(.5,.33,.8)
  scene.add(key,key.target,fill,bounce)
  const right=new T.Vector3().crossVectors(T.Object3D.DEFAULT_UP,sunlight).normalize()
  const up=new T.Vector3().crossVectors(sunlight,right)
  const palette=[0x73c695,0xe35832,0xffedc1,0x729ef1,0x532b83]
  let active=false
  return {key,fill,water,update(){
    dome.position.copy(camera.position)
    const {x,y,z}=traveler.value
    const id=sanctuary(x,z,340)
    if(id>=0 || active){
      active=id>=0
      strength.value=active?1-smooth(Math.hypot(x-sites[id].x,z-sites[id].z),72,340):0
      twilight.value=strength.value*(id===4?1:id===3?.49:id===1?.31:0)
      if(active) aura.value.setHex(palette[id])
      key.color.copy(daylight).lerp(moonlight,twilight.value)
      fill.color.copy(skylight).lerp(aura.value,strength.value*.5)
    }
    canyon.value=gorge(x,z)*(1-smooth(y,9,36))
    // Im Lichtkoordinatensystem auf Schattenpixel rasten, damit die Kanten beim Flug ruhig bleiben.
    const texel=(key.shadow.camera.right-key.shadow.camera.left)/key.shadow.mapSize.x
    const target=key.target.position.copy(traveler.value)
    for(const axis of [right,up]) {
      const d=axis.dot(target)
      target.addScaledVector(axis,Math.round(d/texel)*texel-d)
    }
    key.position.copy(key.target.position).addScaledVector(sunlight,122)
    water.update()
  }}
}

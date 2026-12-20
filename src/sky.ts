import * as T from 'three/webgpu'
import { atan, cameraPosition, dot, float, Fn, fog, hash, If, Loop, mix, PCFShadowFilter, positionWorld, sin, smoothstep, step, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { air, farAir, haze, heaven, thickness, toSun } from './atmosphere'
import { climate } from './climate'
import { regions, stage } from './contracts'
import { downfall, lightning } from './downfall'
import { clamp, mix as lerp, noise, smooth, tau } from './geometry'
import { reliefs } from './relief'
import { gorge, ground } from './terrain'
import { lake } from './water'
import { breeze, canyon, clock, daylight, deck, drift, sample, shelter, sun, sunlight, traveler } from './weather'
export { haze }

const ray=positionWorld.sub(cameraPosition)
const dir=ray.normalize()

// Die fernste Gebirgskette ist Teil des Himmels. Gratlicht, Schnee und
// Dunst einmal malen, statt im Flug weitere Geländekacheln zu zeichnen.
function alpineSky() {
  const width=2048,height=160,span=.4
  const pixels=new Uint8Array(width*height*4),last=new Float32Array(height)
  const peaks=[[-.68,.307],[-.51,.246],[.074,.226],[.178,.319],[.255,.257],[.46,.295],[.83,.348],[1.6,.27],[2.2,.33],[2.74,.25],[-1.4,.29],[-2.1,.33],[-2.7,.24]]
  const from=new T.Vector3(-.30,.229,-1).normalize(),solarAngle=Math.atan2(from.x,-from.z)
  for(let i=-1;i<width;i++) {
    const a=((i+.5)/width-.5)*tau,x=Math.sin(a),z=-Math.cos(a)
    const ridge=(s:number,b=0)=>1-Math.abs(noise(x*s+b,z*s+b*.57)*2-1)
    let summit=.075+ridge(5)*.105
    for(const [center,top] of peaks) summit=Math.max(summit,top-Math.abs(a-center)*(a<center?.84:1.27))
    const side=-(from.x*Math.cos(a)+from.z*x)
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
      pixels[k+1]=255*smooth(h+(flute-.5)*.158,.151,.201)
      pixels[k+2]=255*smooth(h,.02,.26)
      pixels[k+3]=255*smooth(crest+(flute-.5)*.04-h,-.0012,.0012)
    }
  }
  const map=new T.DataTexture(pixels,width,height)
  map.wrapS=T.RepeatWrapping
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  const angle=atan(dir.x,dir.z.negate()).div(tau).add(.5)
  const rise=dir.y.div(dir.xz.length().max(.01)).add(cameraPosition.y.div(2600))
  // `peaks` ist die Höhe der Kette, nicht ihre Deckung: Halb durchsichtige Berge stünden als senkrechte Rippen vor den Wolken.
  const tall=air.peaks.max(.02)
  const range=texture(map,vec2(angle,rise.div(span).div(tall)))
  const far=farAir(dir)
  const rock=mix(mix(vec3(air.zenith),vec3(air.mist),.55).mul(.8),mix(vec3(air.beam),vec3(air.dome),.3).mul(.72),range.r)
  const ice=mix(mix(vec3(air.mist),vec3(air.lit),.28).mul(.94),vec3(air.beam).mul(1.12),range.r)
  // Niedrige Ketten liegen weiter weg und damit tiefer im Dunst.
  const depth=range.b.mul(.55).add(.24).mul(tall.mul(.5).add(.5))
  // Schnee im Mondlicht leuchtet nicht wie am Tag.
  const lit=mix(rock,ice,range.g).mul(air.night.mul(-.5).add(1))
  return {tint:mix(far,lit,depth),
    cover:range.a.mul(smoothstep(.004,tall.mul(.046).add(.004),dir.y)).mul(smoothstep(.03,.12,air.peaks))}
}

const starfield=Fn(()=>{
  const glow=vec3(0).toVar()
  If(air.night.greaterThan(.01),()=>{
    for(const [scale,rare,power] of [[46,.89,1.9],[97,.93,1]]) {
      const p=dir.mul(scale),cell=p.floor(),seed=dot(cell.add(200),vec3(1,163,401))
      const a=hash(seed),b=hash(seed.add(77777)),c=hash(seed.add(155555))
      const d=p.sub(cell).sub(.5).sub(vec3(a,b,c).sub(.5).mul(.56)).length()
      const blink=sin(clock.mul(b.mul(2.4).add(.8)).add(c.mul(40))).mul(.22).add(.78)
      const tint=mix(vec3(.72,.82,1.2),vec3(1.2,.9,.78),c)
      glow.addAssign(tint.mul(step(rare,hash(seed.add(31337)))).mul(smoothstep(.14,.015,d)).mul(a.mul(power).add(.35)).mul(blink))
    }
    // Milchstraße: ein schräges Band mit dunklen Staubadern.
    const across=dot(dir,vec3(.62,.46,-.64).normalize())
    const dust=sample(dir.xz.mul(.62).add(dir.y.mul(vec2(.31,-.47)))).rg
    const band=across.add(dust.x.sub(.5).mul(.16)).div(.21).pow2().negate().exp()
    const lanes=smoothstep(.38,.68,dust.y.mul(.6).add(dust.x.mul(.4)))
    glow.addAssign(mix(vec3(.16,.14,.42),vec3(.62,.34,.6),band.mul(lanes)).mul(band).mul(lanes.mul(.75).add(.25)).mul(.85))
    glow.mulAssign(smoothstep(.02,.3,dir.y).mul(air.night))
  })
  return glow
})

// Vorhänge aus Nordlicht: dieselbe Linie auf acht Höhen, oben violett und dünn.
const aurora=Fn(()=>{
  const glow=vec3(0).toVar()
  If(air.aurora.greaterThan(.01).and(dir.y.greaterThan(.03)),()=>{
    const base=dir.xz.div(dir.y.add(.16)).toVar()
    Loop(9,({i})=>{
      const n=float(i),q=base.mul(n.mul(.032).add(.62))
      const bend=sample(q.mul(.061).add(drift.mul(1.3))).level(float(3)).r
      const line=sample(q.mul(vec2(.052,.083)).add(bend.mul(.11)).add(drift.mul(vec2(-.9,1.7)))).level(float(3.2)).r
      const sheet=line.sub(.5).abs().mul(-30).exp()
      // Zum Horizont hin laufen die Strähnen eng zusammen; feiner als so würden sie dort zu harten Streifen.
      const strands=sample(q.mul(.13).add(bend)).level(float(3)).r.mul(.6).add(.5)
      const tint=mix(vec3(.08,1,.56),vec3(.62,.22,1.1),n.div(8))
      glow.addAssign(tint.mul(sheet).mul(strands).mul(n.mul(-.2).exp()))
    })
    glow.mulAssign(air.aurora.mul(.26).mul(smoothstep(.1,.42,dir.y)).mul(smoothstep(.96,.7,dir.y).mul(.6).add(.4)))
  })
  return glow
})

function heavens() {
  const height=dir.y.max(0),facing=toSun(dir)
  const sky=heaven(dir)
  // Federwolken weit über der Schicht, quer zum Wind gekämmt.
  const spread=dir.xz.div(height.add(.16))
  const comb=sample(spread.mul(vec2(.052,.15)).add(drift.mul(.6)))
  const feather=sample(spread.mul(vec2(.19,.55)).add(comb.ba.mul(.16)).add(drift.mul(.9)))
  const cirrus=smoothstep(.5,.92,comb.r.mul(.62).add(feather.g.mul(.5))).mul(smoothstep(.05,.3,height)).mul(.34)
  const veiled=mix(sky,mix(vec3(air.lit),vec3(air.glow),facing.pow(6).mul(.5)),cirrus.mul(air.night.mul(.8).oneMinus()))
  // Sonne, Mond oder Finsternis teilen sich eine Scheibe.
  const angle=facing.min(.9999999).acos()
  const radius=mix(float(.0252),float(.034),air.night.max(air.eclipse.mul(.8)))
  const disc=smoothstep(radius,radius.mul(.93),angle)
  const spin=dir.sub(sun).mul(34)
  const crater=sample(spin.xy.mul(.17).add(.3)).r
  const bright=mix(vec3(air.beam).mul(8),vec3(1.5,1.62,2.1).mul(crater.mul(.9).add(.5)),air.night.mul(air.eclipse.oneMinus()))
  const rays=sample(vec2(atan(spin.x,spin.y).mul(.32),.4)).r
  const crown=angle.sub(radius).max(0).mul(rays.mul(-34).sub(16)).exp().mul(air.eclipse)
  const heart=mix(mix(veiled,bright,disc),vec3(.012,.004,.03),disc.mul(air.eclipse))
    .add(vec3(air.glow).mul(crown).mul(disc.oneMinus()).mul(1.9))
  const peaks=alpineSky()
  const lights=starfield().mul(disc.oneMinus()).mul(cirrus.mul(1.4).oneMinus()).add(aurora())
  const material=new T.MeshBasicNodeMaterial({side:T.BackSide,fog:false,depthWrite:false})
  // Deckung 0 kennzeichnet Himmel im Spiegelbild; das Wasser setzt dort seine eigenen Wolken ein.
  material.outputNode=vec4(mix(farAir(dir),mix(heart.add(lights),peaks.tint,peaks.cover),smoothstep(-.004,.02,dir.y))
    .add(vec3(air.shade).mul(air.flash).mul(.35)),0)
  const dome=new T.Mesh(new T.SphereGeometry(1050,40,24),material)
  dome.frustumCulled=false
  dome.renderOrder=10
  return dome
}

type Range={size:number,interval:number}

export function sky(scene:T.Scene,camera:T.PerspectiveCamera) {
  const dome=heavens()
  scene.add(dome)
  // Dunst: unten dicht, in Schwaden, zur Sonne hin golden; die Ferne läuft in die Himmelsfarbe.
  const length=ray.length(),facing=toSun(dir)
  const swathe=sample(positionWorld.xz.sub(deck.path.mul(.35)).mul(.0063).add(positionWorld.y.mul(.011))).r
  const layer=thickness(cameraPosition.y,positionWorld.y,length.sub(7).max(0),swathe.sub(.5).mul(1.5).add(1))
    .add(length.mul(canyon).mul(.011)).add(length.mul(air.rain).mul(.0017))
  const amount=layer.negate().exp().oneMinus()
  const near=mix(mix(vec3(air.mist),vec3(.06,.32,.45),canyon.mul(.8)),vec3(air.glow),facing.pow(5).mul(.5).add(facing.mul(.08)))
  const fade=smoothstep(520,735,length)
  const tone=mix(near,farAir(dir),smoothstep(90,520,length)).add(vec3(air.shade).mul(air.flash).mul(.6))
  scene.fogNode=fog(mix(tone,farAir(dir),fade),amount.mul(.97).max(fade))

  const water=lake(scene,camera)
  const key=new T.DirectionalLight(0xffdda2,5)
  key.castShadow=true
  key.shadow.mapSize.setScalar(2048)
  key.shadow.radius=1.7
  key.shadow.camera.near=.5
  const beam=uniform(new T.Color())
  // Berge und Wolken nehmen nur dem direkten Licht etwas, das Himmelslicht bleibt.
  Object.assign(key,{colorNode:vec3(beam as unknown as T.Node<'vec3'>).mul(daylight)})
  Object.assign(key.shadow,{filterNode:(inputs:{shadowCoord:T.Node<'vec3'>})=>{
    const spot=inputs.shadowCoord.xy.sub(.5).abs(),soft=PCFShadowFilter as unknown as (inputs:object)=>T.Node<'float'>
    return mix(soft(inputs),1,smoothstep(.41,.495,spot.x.max(spot.y)))
  }})
  const fill=new T.HemisphereLight(0xb5dcff,0xf7ac91,1.6)
  const bounce=new T.DirectionalLight(0xffdfbe,.8)
  bounce.position.set(.5,.33,.8)
  scene.add(key,key.target,fill,bounce)

  const mood=climate(),land=reliefs(),fallout=downfall(scene),storm=lightning(scene,ground)
  const right=new T.Vector3(),up=new T.Vector3(),heading=new T.Vector3(),paint=new T.Color(),threat=new T.Color()
  const shadow={size:64,interval:1}
  let last=performance.now(),spread=0,frame=0,strength=0,dark=0,tension=0,first=true
  function cast(wide:number) {
    if(wide===spread) return
    spread=wide
    Object.assign(key.shadow.camera,{left:-wide,right:wide,top:wide,bottom:-wide,far:wide*2+430})
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.normalBias=.012+wide*.0007
    key.shadow.bias=-.00009-wide*1.1e-6
  }
  return {key,fill,water,mood,storm,
    /** Schattenreichweite in Metern und wie viele Bilder eine Schattenkarte gilt. */
    reach({size,interval}:Range) {shadow.size=size;shadow.interval=interval;spread=0},
    particles:fallout.amount,
    update() {
      const now=performance.now(),dt=Math.min(.1,(now-last)/1000)
      last=now
      dome.position.copy(camera.position)
      const {x,y,z}=traveler.value
      if(first) mood.update(x,z,clock.value,0)
      else mood.update(x,z,clock.value,dt)
      const {values:v,colours:c}=mood

      // Bosse und Szenen färben über `stage.mood`; ein laufender Kampf verstärkt sie von Phase zu Phase.
      const boss=stage.boss,follow=first?1:1-Math.exp(-dt*1.5)
      tension=lerp(tension,boss?.22+.3*(boss.phase+1)/Math.max(1,boss.phases):0,follow)
      strength=lerp(strength,clamp(stage.mood.strength,0,1),follow)
      dark=lerp(dark,clamp(Math.max(stage.mood.dark,tension*.55),0,1),follow)
      if(stage.mood.strength>.01) paint.lerp(threat.setHex(stage.mood.color),strength<.02?1:follow)
      const pull=(colour:T.Color,weight:number)=>{
        if(strength>.003) colour.lerp(paint,strength*weight)
        if(boss && tension>.003 && regions[boss.index]) colour.lerp(threat.setHex(regions[boss.index].color),tension*weight*.5)
        return colour
      }
      const dim=1-.6*dark,soft=1-.4*dark
      air.zenith.value.copy(pull(c.zenith,.5)).multiplyScalar(dim*dim)
      air.dome.value.copy(pull(c.dome,.58)).multiplyScalar(dim)
      air.horizon.value.copy(pull(c.horizon,.55)).multiplyScalar(dim)
      air.glow.value.copy(pull(c.glow,.4)).multiplyScalar(soft)
      air.mist.value.copy(pull(c.mist,.55)).multiplyScalar(dim)
      air.lit.value.copy(pull(c.lit,.4)).multiplyScalar(soft)
      air.shade.value.copy(pull(c.shade,.45)).multiplyScalar(dim)
      air.beam.value.copy(pull(c.sun,.25)).multiplyScalar(soft)
      air.dusk.value.copy(c.dusk)
      air.dawn.value.copy(c.dawn)
      air.density.value=v.haze*(1+.35*dark)
      air.depth.value=v.depth
      air.night.value=clamp(v.night+dark*.3,0,1)
      air.aurora.value=v.aurora
      air.peaks.value=v.peaks
      air.eclipse.value=v.eclipse
      air.vivid.value=v.vivid
      air.crisp.value=v.crisp+.05*dark
      deck.cover.value=clamp(v.cover+.2*dark+.06*tension,0,.94)
      deck.heap.value=v.heap
      deck.floor.value=v.floor
      deck.roof.value=v.roof
      const pace=dt*(.12+.88*breeze.value)*(1+.7*v.storm+.8*tension)
      deck.path.value.x+=5.1*pace
      deck.path.value.y+=2*pace

      // Nur das Licht wandert, und auch das nur beim Reisen. Die Schattenkarte bleibt sonst ruhig.
      const rise=v.height*Math.PI/180,turn=v.turn*Math.PI/180
      heading.set(Math.sin(turn)*Math.cos(rise),Math.sin(rise),-Math.cos(turn)*Math.cos(rise))
      if(first || heading.distanceToSquared(sunlight)>1e-6) sunlight.copy(heading)
      right.crossVectors(T.Object3D.DEFAULT_UP,sunlight).normalize()
      up.crossVectors(sunlight,right)

      key.color.copy(air.beam.value)
      const power=v.power*(1-.45*dark)
      if(Math.abs(key.intensity-key.userData.power)<1e-6 || first) key.intensity=power
      key.userData.power=power
      beam.value.copy(key.color).multiplyScalar(key.intensity+air.flash.value*1.6)
      fill.color.copy(pull(c.sky,.45))
      fill.groundColor.copy(c.soil)
      fill.intensity=v.fill*(1-.28*dark)+air.flash.value*1.5
      bounce.color.copy(c.soil).lerp(fill.color,.35)
      bounce.intensity=.78*(1-.3*dark)
      canyon.value=gorge(x,z)*(1-smooth(y,9,36))

      land.update(x,z,first?Infinity:now/1000)
      air.ground.value=lerp(air.ground.value,land.ground,first?1:1-Math.exp(-dt*.7))
      shelter.value=.5
      fallout.update(mood,camera,dt)
      storm.update(v.storm*(.35+.65*mood.lull)+tension*(v.storm>.2?.4:0),camera,dt)

      // Im Lichtkoordinatensystem auf Schattenpixel rasten, damit die Kanten beim Flug ruhig bleiben.
      const lift=Math.max(0,y-land.ground),steps=lift>78?3.4:lift>24?1.9:1
      const held=spread/shadow.size
      if(!spread || Math.abs(held-steps)>.01 && (steps>held || lift<(held>2?66:17))) cast(shadow.size*steps)
      if(frame++%shadow.interval===0 || first) {
        const texel=spread*2/key.shadow.mapSize.x,target=key.target.position.copy(traveler.value)
        for(const axis of [right,up]) {
          const d=axis.dot(target)
          target.addScaledVector(axis,Math.round(d/texel)*texel-d)
        }
        key.position.copy(target).addScaledVector(sunlight,spread+200)
        key.shadow.needsUpdate=true
      }
      key.shadow.autoUpdate=shadow.interval===1
      water.update(land,mood.weights)
      first=false
    }
  }
}

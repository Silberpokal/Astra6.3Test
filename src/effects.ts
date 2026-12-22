import * as T from 'three/webgpu'
import { atan, convertToTexture, cos, dot, float, Fn, If, interleavedGradientNoise, Loop, luminance, mix, pass, perspectiveDepthToViewZ, renderOutput, rtt, screenCoordinate, sin, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js'
import { godrays } from 'three/addons/tsl/display/GodraysNode.js'
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { air } from './atmosphere'
import { clouds } from './clouds'
import { stage } from './contracts'
import { shaders } from './gentle'
import { canyon, sunlight, traveler } from './weather'

export const saturation=uniform(1.07),exposure=uniform(1.04)

type Float=T.Node<'float'>
type Vec2=T.Node<'vec2'>
type Vec3=T.Node<'vec3'>

// Kurve mit geradem Mittelteil: Schatten bekommen Tiefe, Mitteltöne bleiben wie gemalt,
// Lichter laufen weich gegen Weiß, ohne vorher auszubrennen.
function curve(x:Vec3) {
  const toe=float(.2),knee=.5,rest=1-knee
  const low=x.div(toe).max(0).pow(vec3(1.12)).mul(toe)
  const high=x.sub(knee).div(-rest).exp().mul(-rest).add(1)
  return mix(mix(low,x,smoothstep(0,.2,x)),high,step(knee,x))
}

function grade(light:Vec3) {
  const x=light.mul(exposure).max(0)
  const tinted=x.mul(mix(vec3(air.dusk),vec3(air.dawn),smoothstep(.02,.6,luminance(x))))
  const firm=tinted.div(.2).pow(vec3(air.crisp)).mul(.2)
  const grey=luminance(firm),peak=firm.x.max(firm.y).max(firm.z),lack=peak.sub(firm.x.min(firm.y).min(firm.z)).div(peak.max(.001))
  // Blasse Farben gewinnen am meisten, satte bleiben, wo sie sind.
  const boost=saturation.mul(air.vivid).sub(1).mul(lack.mul(-.55).add(1.15)).add(1)
  const vivid=mix(vec3(grey),firm,mix(float(1),boost,smoothstep(.01,.12,grey))).max(0)
  // Anteilig über die hellste Farbe abbilden, sonst kippen Orange und Türkis in den Lichtern nach Gelb und Weiß.
  const top=vivid.x.max(vivid.y).max(vivid.z).max(.0001)
  const hue=vivid.mul(curve(vec3(top)).x.div(top))
  return mix(curve(vivid),hue,smoothstep(2.6,.7,top).mul(.5))
}

export type Look={clouds:number,steps:number,taps:number,occlusion:number,shafts:boolean,rays:boolean,focus:boolean,lens:boolean,rush:boolean,careful:boolean}

export function effects(renderer:T.WebGPURenderer,scene:T.Scene,camera:T.PerspectiveCamera,sun:T.DirectionalLight) {
  const gpu='isWebGPUBackend' in renderer.backend
  const beauty=pass(scene,camera,{samples:0})
  const image=beauty.getTextureNode(),depth=beauty.getTextureNode('depth')
  const distance=beauty.getViewZNode().negate() as Float
  const sheet=clouds(depth,camera)

  const near=uniform(camera.near),far=uniform(camera.far),cone=uniform(new T.Vector2(1,1)),toLight=uniform(new T.Vector3())
  const solar=uniform(new T.Vector4()),rush=uniform(0),shock=uniform(0),focus=uniform(6),scenic=uniform(0)
  const away=(at:Vec2)=>perspectiveDepthToViewZ(depth.sample(at).r,near,far).negate() as Float
  const place=(at:Vec2,z:Float)=>vec3(at.x.mul(2).sub(1).mul(cone.x).mul(z),at.y.mul(-2).add(1).mul(cone.y).mul(z),z.negate())
  const project=(p:Vec3)=>vec2(p.x.div(cone.x).div(p.z.negate()).mul(.5).add(.5),p.y.div(cone.y).div(p.z.negate()).mul(-.5).add(.5))
  const pixel=uniform(new T.Vector2(1,1)),samples=uniform(8,'int')

  // Umgebungsverdeckung und Kontaktschatten in einem kleinen Durchgang; die Normale folgt aus der Tiefe.
  const pits=Fn(()=>{
    const at=uv(),z=away(at).toVar(),result=vec2(1,1).toVar()
    If(z.lessThan(150),()=>{
      const p=place(at,z).toVar()
      const dx=vec2(pixel.x,0),dy=vec2(0,pixel.y)
      const l=away(at.sub(dx)),r=away(at.add(dx)),t=away(at.sub(dy)),b=away(at.add(dy))
      const gx=l.sub(z).abs().lessThan(r.sub(z).abs()).select(p.sub(place(at.sub(dx),l)),place(at.add(dx),r).sub(p))
      const gy=t.sub(z).abs().lessThan(b.sub(z).abs()).select(p.sub(place(at.sub(dy),t)),place(at.add(dy),b).sub(p))
      const n=gy.cross(gx).normalize().toVar()
      const noise=interleavedGradientNoise(screenCoordinate).toVar()
      const size=float(.62).add(z.mul(.012)),span=size.div(z.mul(cone.y).mul(2)).clamp(.004,.11)
      const shade=float(0).toVar()
      Loop({start:0,end:samples,type:'int',condition:'<'},({i})=>{
        const k=float(i).add(noise).div(float(samples)),turn=float(i).mul(2.4).add(noise.mul(6.283))
        const spot=at.add(vec2(cos(turn).mul(cone.y.div(cone.x)),sin(turn)).mul(span).mul(k.mul(.92).add(.08)))
        const v=place(spot,away(spot)).sub(p),d=v.length()
        shade.addAssign(dot(v,n).div(d.max(.001)).sub(.09).max(0).mul(smoothstep(size.mul(1.7),size.mul(.4),d)))
      })
      const open=shade.div(float(samples)).mul(1.95).oneMinus().saturate()
      const touch=float(1).toVar(),reach=float(.34).add(z.mul(.026)).min(1.9)
      If(dot(n,toLight).greaterThan(.03).and(z.lessThan(60)),()=>{
        const from=p.add(n.mul(z.mul(.0022).add(.008)))
        Loop(8,({i})=>{
          const k=float(i).add(noise).add(.3).div(8.3),q=from.add(toLight.mul(reach.mul(k.mul(k.mul(.5).add(.5)))))
          const gap=q.z.negate().sub(away(project(q)))
          touch.mulAssign(gap.greaterThan(z.mul(.0016).add(.008)).and(gap.lessThan(reach.mul(.42).add(.06))).select(k.mul(.34).add(.62),float(1)))
        })
      })
      const fade=smoothstep(60,150,z)
      result.assign(vec2(mix(open,1,fade),mix(touch.max(.22),1,smoothstep(26,60,z))))
    })
    // Blau heißt „gerechnet“: Fehlt der Durchgang noch, bleibt das Bild hell statt dunkel.
    return vec4(result,1,1)
  })
  const rough=rtt(pits(),null,null,{resolutionScale:.5,depthBuffer:false,type:T.UnsignedByteType})
  const smoothPits=Fn(()=>{
    const at=uv(),z=away(at).toVar(),sum=vec3(0).toVar(),total=float(0).toVar()
    for(let y=-1;y<=1;y++) for(let x=-1;x<=1;x++) {
      const spot=at.add(pixel.mul(vec2(x,y)))
      const w=away(spot).sub(z).abs().div(z).mul(-34).exp().add(.001)
      sum.addAssign(rough.sample(spot).rgb.mul(w))
      total.addAssign(w)
    }
    return vec4(sum.div(total),1)
  })
  const occlusion=rtt(smoothPits(),null,null,{resolutionScale:.5,depthBuffer:false,type:T.UnsignedByteType})

  // Lichtstrahlen im Bildraum: Der Himmel um die Sonne läuft vom Licht weg aus, Wolken und Grate schneiden Lücken.
  const fan=Fn(()=>{
    const at=uv(),sum=float(0).toVar()
    If(solar.w.greaterThan(.01),()=>{
      const noise=interleavedGradientNoise(screenCoordinate).toVar(),way=solar.xy.sub(at).toVar()
      Loop(14,({i})=>{
        const k=float(i).add(noise).div(14),aim=at.add(way.mul(k.mul(.94))),spot=aim.clamp(.001,.999)
        // Außerhalb des Bildes ist nichts bekannt. Festgehaltene Randpunkte zögen das Wolkenmuster als Streifen nach unten.
        const inside=smoothstep(.5,.44,aim.sub(.5).abs().x.max(aim.sub(.5).abs().y))
        const open=step(far.mul(.9),away(spot)).mul(sheet.layer(false,spot).a.mul(.94).oneMinus()).mul(inside)
        const halo=spot.sub(solar.xy).mul(vec2(solar.z,1)).length().mul(-3.4).exp()
        sum.addAssign(open.mul(halo).mul(k.mul(.7).add(.3)))
      })
    })
    // Steht die Sonne weit außerhalb des Bildes, verschwinden die Strahlen ganz.
    const off=solar.xy.sub(.5).abs(),present=smoothstep(.85,.5,off.x.max(off.y))
    return vec4(sum.div(14).mul(solar.w).mul(present),0,0,1)
  })
  const beams=rtt(fan(),null,null,{resolutionScale:.25,depthBuffer:false})
  const haloLight=[[-1,-1],[1,-1],[-1,1],[1,1],[0,0]].map(([x,y])=>beams.sample(uv().add(pixel.mul(vec2(x,y)).mul(2))).r)
    .reduce((a,b)=>a.add(b) as never).mul(.2) as Float

  const volume=gpu?godrays(depth,camera,sun):null
  if(volume) {
    volume.density.value=.7
    volume.maxDensity.value=.3
    volume.resolutionScale=.32
    volume.raymarchSteps.value=20
  }
  const shafts=volume?bilateralBlur(volume.getTextureNode()):null

  const aspect=vec2(solar.z,1),axis=solar.xy.sub(.5)
  const offset=uv().sub(solar.xy).mul(aspect),radius=offset.length(),phi=atan(offset.y,offset.x)
  const star=cos(phi.mul(5).add(.34)).abs().pow(76).mul(.42).add(cos(phi.mul(3).add(.13)).abs().pow(178).mul(.52))
  const veil=star.mul(radius.mul(-11).exp()).mul(.62).add(radius.mul(-5).exp().mul(.07))
  const ghost=uv().sub(.5).add(axis.mul(.56)).mul(aspect).length()
  const prism=smoothstep(.063,.081,ghost).oneMinus().mul(.014).add(ghost.sub(.083).abs().mul(-245).exp().mul(.03))
  // Nur die unbedeckte Sonnenscheibe erzeugt Beugungsstrahlen im Objektiv.
  const seen=[[-1,0],[1,0],[0,-1],[0,1],[0,0]].map(([x,y])=>{
    const spot=solar.xy.add(vec2(x,y).div(aspect).mul(.014)).clamp(0,1)
    return smoothstep(2,5,image.sample(spot).r).mul(sheet.layer(false,spot).a.oneMinus().pow(2))
  }).reduce((a,b)=>a.add(b)).mul(.2).mul(solar.w).mul(smoothstep(.46,.51,axis.abs().x.max(axis.abs().y)).oneMinus())
  const lens=vec3(air.glow).mul(veil).add(vec3(.23,.86,1).mul(prism)).mul(seen)

  const thin=sheet.layer(false)
  const glow=bloom(vec4(image.rgb.min(vec3(14)).mul(thin.a.oneMinus()).add(thin.rgb),1),.23,.7,1.02).setResolutionScale(.5)
  glow.smoothWidth.value=.35

  /** Ein fertiger Bildaufbau. Beim Stufenwechsel läuft der alte weiter, bis alle Shader des neuen da sind. */
  type Setup={pipeline:T.RenderPipeline,still:T.RTTNode|null,apply:()=>void}
  let current:Setup|null=null,next:Setup|null=null
  function compose(look:Look) {
    let still:T.RTTNode|null=null
    let rgb:Vec3=image.rgb
    if(look.rush) {
      // Zum Rand hin auslaufende Schlieren im Schnellflug und ein kurzer Farbsaum bei Treffern.
      const out=uv().sub(.5),edge=dot(out,out).mul(2.4)
      const pull=out.mul(edge).mul(rush.mul(.085).add(shock.mul(.05)))
      const taps=[1,2,3].map(k=>image.sample(uv().sub(pull.mul(k/3))).rgb)
      const streak=rgb.add(taps[0]).add(taps[1]).add(taps[2]).mul(.25)
      const fringe=vec3(taps[2].r,taps[0].g,rgb.b)
      rgb=mix(streak,fringe,shock.mul(.75).saturate())
    }
    if(look.occlusion) {
      const raw=occlusion.sample(uv()),pit=raw.rg.add(raw.b.oneMinus())
      rgb=rgb.mul(mix(vec3(.2,.17,.3),vec3(1),pit.r)).mul(mix(vec3(.42,.45,.6),vec3(1),pit.g))
    }
    const warmth=mix(vec3(air.beam),vec3(.13,.58,.76),canyon)
    if(look.rays && shafts) rgb=rgb.add((shafts as unknown as T.Node<'vec4'>).r.mul(warmth).mul(smoothstep(28,130,distance).mul(.7).oneMinus()).mul(.5))
    const layer=sheet.layer(look.careful)
    rgb=rgb.mul(layer.a.oneMinus()).add(layer.rgb)
    if(look.shafts) rgb=rgb.add(mix(vec3(air.glow),warmth,.5).mul(haloLight).mul(1.5).mul(air.night.mul(.55).oneMinus()))
    if(look.focus) {
      // Schärfentiefe gibt es nur in Szenen; sonst ruhen ihre Durchgänge.
      still=convertToTexture(vec4(rgb,1)) as unknown as T.RTTNode
      still.autoUpdate=scenic.value>0
      const film=dof(still,beauty.getViewZNode(),focus,focus.mul(.85).add(2.4),uniform(2.1))
      // Der erste Lauf zählt immer mit, damit seine Shader schon vor der ersten Szene fertig sind.
      const update=film.updateBefore.bind(film)
      let runs=0
      film.updateBefore=frame=>scenic.value>.01 || runs++<3?update(frame):undefined
      rgb=mix(rgb,(film as unknown as T.Node<'vec4'>).rgb,scenic)
    }
    rgb=rgb.add(glow.rgb)
    if(look.lens) rgb=rgb.add(lens)
    const edge=uv().sub(.5)
    const vignette=dot(edge,edge).mul(shock.mul(.5).add(scenic.mul(.22)).add(.36)).oneMinus()
    const output=renderOutput(vec4(grade(rgb.mul(vignette)),1))
    // Ein halber Farbwert Rauschen löst Streifen in Himmel und Dunst auf.
    const grain=interleavedGradientNoise(screenCoordinate).sub(.5).div(255)
    const pipeline=new T.RenderPipeline(renderer,vec4((fxaa(output) as unknown as T.Node<'vec4'>).rgb.add(grain),1))
    pipeline.outputColorTransform=false
    const made:Setup={pipeline,still,apply() {
      sheet.scale=look.clouds
      sheet.steps.value=look.steps
      sheet.taps.value=look.taps
      samples.value=look.occlusion || 1
      glow.setResolutionScale(look.careful?.5:.34)
    }}
    next?.pipeline.dispose()
    next=null
    if(current) next=made
    else {current=made;made.apply()}
  }
  function render() {
    if(next && shaders.pending===0) {
      // Probelauf: fordert alle Shader an. Kommt keiner mehr dazu, ist der neue Aufbau vollständig.
      const before=shaders.begun
      next.pipeline.render()
      if(shaders.begun===before && shaders.pending===0) {
        const old=current!
        current=next
        next=null
        current.apply()
        old.pipeline.dispose()
        return
      }
    }
    current!.pipeline.render()
  }

  const point=new T.Vector3(),before=new T.Vector3(),size=new T.Vector2()
  let last=performance.now()
  /** Je Bild vor dem Rendern: Sonnenstand im Bild, Fahrtwind, Treffer und Schärfe. */
  function projectSun(){
    const now=performance.now(),dt=Math.min(.1,Math.max(.001,(now-last)/1000))
    last=now
    camera.updateMatrixWorld()
    renderer.getDrawingBufferSize(size)
    pixel.value.set(2/Math.max(1,size.x),2/Math.max(1,size.y))
    const tall=Math.tan(camera.fov*Math.PI/360)
    cone.value.set(tall*camera.aspect,tall)
    near.value=camera.near
    far.value=camera.far
    point.copy(sunlight).transformDirection(camera.matrixWorldInverse)
    toLight.value.copy(point)
    const visibility=T.MathUtils.smoothstep(-point.z,.22,.35),scale=.5/(tall*Math.max(.1,-point.z))
    solar.value.set(.5+point.x*scale/camera.aspect,.5-point.y*scale,camera.aspect,visibility)
    const speed=before.distanceTo(traveler.value)/dt
    before.copy(traveler.value)
    const ease=1-Math.exp(-dt*3.2)
    if(speed<200) rush.value+=(T.MathUtils.smoothstep(speed,21,54)-rush.value)*ease
    shock.value=Math.max(shock.value*Math.exp(-dt*9),Math.min(1,stage.shake*2.4))
    const scene=stage.mode==='cinematic' && stage.shot
    scenic.value+=((scene?1:0)-scenic.value)*(1-Math.exp(-dt*2.6))
    if(scenic.value<.004 && !scene) scenic.value=0
    if(scene) {
      const range=T.MathUtils.clamp(camera.position.distanceTo(scene.look),1.2,60)
      focus.value+=(range-focus.value)*(1-Math.exp(-dt*5))
    }
    for(const setup of [current,next]) if(setup?.still) setup.still.autoUpdate=scenic.value>0
  }
  return {render,compose,glow,gpu,projectSun,clouds:sheet}
}

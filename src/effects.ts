import * as T from 'three/webgpu'
import { atan, cos, dot, float, interleavedGradientNoise, luminance, mix, mrt, normalView, output, pass, renderOutput, rtt, screenCoordinate, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { ssao } from 'three/addons/tsl/display/SSAONode.js'
import { godrays } from 'three/addons/tsl/display/GodraysNode.js'
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { canyon, drift, sample, sun as sunDirection, sunlight } from './weather'

export const saturation=uniform(1.16),exposure=uniform(1.08)

// Entlang des Blickstrahls nur das Stück im Wolkenband bis zum ersten Treffer integrieren.
function cloudBank(camera:T.PerspectiveCamera,depth:T.Node<'float'>) {
  const eye=uniform(camera.position),world=uniform(camera.matrixWorld),projection=uniform(camera.projectionMatrixInverse)
  const ndc=uv().mul(2).sub(1).mul(vec2(1,-1))
  const view=projection.mul(vec4(ndc,1,1)).xyz
  const direction=world.mul(vec4(view.div(view.z.negate()),0)).xyz
  const ray=direction.normalize()
  const slope=ray.y.abs().max(.0001).mul(ray.y.greaterThanEqual(0).select(1,-1))
  const a=float(54).sub(eye.y).div(slope),b=float(77).sub(eye.y).div(slope)
  const entry=a.min(b).max(0)
  const exit=a.max(b).min(depth.mul(direction.length())).min(450)
  const span=exit.sub(entry).max(0).min(188)
  const jitter=interleavedGradientNoise(screenCoordinate).sub(.5).mul(.86)
  const light=dot(ray,sunDirection).saturate().pow(4)
  const shade=mix(vec3(.34,.53,.76),vec3(.76,.57,.58),light)
  const bright=mix(vec3(1.16,1.25,1.33),vec3(1.89,1.35,.79),light)
  let transmission:T.Node<'float'>=float(1),lit:T.Node<'float'>=float(0)
  for(let i=0;i<12;i++){
    const p=eye.add(ray.mul(entry.add(span.mul(jitter.add(i+.5).div(12)))))
    const coord=p.xz.mul(.0031).add(drift)
    const shape=sample(coord).level(float(0))
    const detail=sample(coord.mul(3.37).sub(drift).add(p.y.mul(.0026))).level(float(0))
    const height=p.y.sub(64).mul(.091)
    const cover=shape.r.mul(.71).add(detail.g.mul(.29)).sub(height.pow2().mul(.38))
    const density=smoothstep(.446,.68,cover).mul(span.min(110)).mul(.0094)
    const relief=dot(shape.ba.sub(.5),sunDirection.xz)
    const glow=height.mul(.68).add(.43).add(detail.r.mul(.36)).sub(relief.mul(.36)).sub(density.mul(.17)).saturate()
    const through=density.negate().exp()
    lit=lit.add(transmission.mul(through.oneMinus()).mul(glow))
    transmission=transmission.mul(through)
  }
  const altitude=smoothstep(17,59,eye.y)
  const visibility=altitude.mul(.81).add(.14).mul(smoothstep(0,17,depth).mul(.67).add(.33))
  const opacity=transmission.oneMinus()
  const tint=shade.mul(opacity).add(bright.sub(shade).mul(lit))
  const layer=vec4(tint.mul(visibility),opacity.mul(visibility))
  return rtt(span.greaterThan(0).select(layer,vec4(0)),null,null,{resolutionScale:.42,depthBuffer:false})
}

export function effects(renderer:T.WebGPURenderer,scene:T.Scene,camera:T.PerspectiveCamera,sun:T.DirectionalLight) {
  const pipeline=new T.RenderPipeline(renderer)
  pipeline.outputColorTransform=false
  const gpu='isWebGPUBackend' in renderer.backend
  const beauty=pass(scene,camera,{samples:0})
  if(gpu) beauty.setMRT(mrt({output,normal:normalView}))
  const image=beauty.getTextureNode()
  const glow=bloom(image,.205,.66,1.06).setResolutionScale(.5)
  const depth=beauty.getTextureNode('depth')
  const distance=beauty.getViewZNode().negate()
  const clouds=cloudBank(camera,distance)
  const pixel=uniform(new T.Vector2())
  const softClouds=clouds.mul(.2).add([[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y])=>
    clouds.sample(uv().add(pixel.mul(vec2(x,y)))).mul(.2)
  ).reduce((a,b)=>a.add(b))).mul(smoothstep(6,22,distance))
  const ao=gpu?ssao(depth,beauty.getTextureNode('normal'),camera):null
  if(ao) {
    ao.radius.value=.67
    ao.intensity.value=1.28
    ao.resolutionScale=.48
    ao.samples.value=10
  }
  const light=godrays(depth,camera,sun)
  light.density.value=.43
  light.maxDensity.value=.24
  light.resolutionScale=.32
  light.raymarchSteps.value=21
  const shafts=bilateralBlur(light.getTextureNode())
  const far=smoothstep(28,104,distance)
  const solar=uniform(new T.Vector4())
  const point=new T.Vector3()
  function projectSun(){
    camera.updateMatrixWorld()
    renderer.getDrawingBufferSize(pixel.value)
    pixel.value.set(.76/pixel.value.x,.76/pixel.value.y).divideScalar(clouds.getResolutionScale())
    point.copy(sunlight).transformDirection(camera.matrixWorldInverse)
    const visibility=T.MathUtils.smoothstep(-point.z,.22,.35)
    const scale=.5/(Math.tan(camera.fov*Math.PI/360)*Math.max(.1,-point.z))
    solar.value.set(.5+point.x*scale/camera.aspect,.5-point.y*scale,camera.aspect,visibility)
  }
  const aspect=vec2(solar.z,1)
  const axis=solar.xy.sub(.5)
  const offset=uv().sub(solar.xy).mul(aspect)
  const radius=offset.length()
  const phi=atan(offset.y,offset.x)
  const star=cos(phi.mul(5).add(.34)).abs().pow(76).mul(.42)
    .add(cos(phi.mul(3).add(.13)).abs().pow(178).mul(.52))
  const veil=star.mul(radius.mul(-11).exp()).add(radius.mul(-5).exp().mul(.13))
  const ghost=uv().sub(.5).add(axis.mul(.56)).mul(aspect).length()
  const prism=smoothstep(.063,.081,ghost).oneMinus().mul(.027)
    .add(ghost.sub(.083).abs().mul(-245).exp().mul(.061))
  // Nur die unbedeckte Sonnenscheibe erzeugt Beugungsstrahlen im Objektiv.
  const visibility=[[-1,0],[1,0],[0,-1],[0,1],[0,0]].map(([x,y])=>{
    const spot=solar.xy.add(vec2(x,y).div(aspect).mul(.014))
    return smoothstep(2,5,image.sample(spot.clamp(0,1)).r)
  }).reduce((a,b)=>a.add(b)).mul(.2).mul(solar.w)
    .mul(smoothstep(.46,.51,axis.abs().x.max(axis.abs().y)).oneMinus())
  const lens=vec3(1,.64,.29).mul(veil).add(vec3(.23,.86,1).mul(prism)).mul(visibility)
  function finish(occlusion:boolean,rays:boolean) {
    let rgb=image.rgb
    if(ao && occlusion) rgb=rgb.mul(mix(ao.r,1,far))
    if(gpu && rays) rgb=rgb.add(shafts.r.mul(mix(vec3(.79,.42,.11),vec3(.13,.58,.76),canyon)).mul(far.mul(.73).oneMinus()))
    if(occlusion) rgb=rgb.add(lens)
    const cool=mix(vec3(1),vec3(.57,.96,1.15),canyon)
    const graded=rgb.add(glow.rgb).mul(cool).mul(softClouds.a.oneMinus()).add(softClouds.rgb).mul(exposure)
    const luma=luminance(graded)
    const tone=mix(vec3(.94,1,1.08),vec3(1.035,.994,.947),smoothstep(.03,.68,luma))
    const vivid=mix(vec3(luma),graded,mix(1,saturation,smoothstep(.02,.18,luma))).mul(tone)
    const vignette=uv().sub(.5).length().pow(2).mul(.44).oneMinus()
    const contrast=vivid.max(0).pow(1.105).add(vec3(.005,.008,.016)).mul(vignette)
    const highlights=contrast.sub(.49).max(0)
    const film=contrast.min(.49).add(highlights.div(highlights.mul(1.98).add(1)))
    const srgb=renderOutput(vec4(film,1))
    return occlusion?fxaa(srgb):srgb
  }
  const base=finish(false,false),high=finish(true,false),ultra=gpu?finish(true,true):high
  function compose(occlusion:boolean,rays:boolean) {
    pipeline.outputNode=rays?ultra:occlusion?high:base
    pipeline.needsUpdate=true
  }
  return {pipeline,compose,glow,gpu,projectSun,clouds}
}

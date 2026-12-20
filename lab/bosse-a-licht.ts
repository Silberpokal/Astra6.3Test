// Eigenes Licht fürs Labor, an sky.ts und effects.ts angelehnt, aber ohne fremde Module.
import * as T from 'three/webgpu'
import { cameraPosition, color, dot, fog, luminance, mix, mrt, normalView, output, pass, positionWorld, renderOutput, screenUV, smoothstep, vec3, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { ssao } from 'three/addons/tsl/display/SSAONode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { Shapes, matte, paint, random, tau } from '../src/geometry'
import { wildHeight } from '../src/biomes'
import { sites } from '../src/sites'
import { sample, sun, sunlight } from '../src/weather'

const air=[0x8fb7a0,0x9c5a48,0xcfd9de,0x9fb4dc,0x5b4a86,0xe9c98a,0x6f9488,0xd79a94,0x7f84b4,0x5a3f74]
export function studio(renderer:T.WebGPURenderer,scene:T.Scene,camera:T.PerspectiveCamera,index:number) {
  const site=sites[index],y=wildHeight(site.x,site.z),haze=new T.Color(air[index])
  const dir=positionWorld.sub(cameraPosition).normalize(),facing=dot(dir,sun).saturate()
  const glow=vec3(1,.6,.28).mul(facing.pow(9).mul(.7).add(facing.pow(200).mul(6)))
  const horizon=color(haze),dome=new T.MeshBasicNodeMaterial({side:T.BackSide,fog:false,depthWrite:false})
  const cloud=smoothstep(.5,.72,sample(dir.xz.div(dir.y.max(0).add(.15)).mul(.09)).r)
  dome.colorNode=mix(horizon,mix(color(haze.clone().multiplyScalar(.42)),vec3(1.05),cloud.mul(.55)),smoothstep(.02,.5,dir.y)).add(glow)
  const heaven=new T.Mesh(new T.SphereGeometry(900,32,20),dome)
  heaven.frustumCulled=false
  scene.add(heaven)
  scene.fogNode=fog(horizon.add(glow.mul(.4)),positionWorld.sub(cameraPosition).length().sub(14).max(0).mul(-.0062).exp().oneMinus())
  const key=new T.DirectionalLight(0xffdda2,5)
  key.castShadow=true
  key.shadow.mapSize.setScalar(2048)
  Object.assign(key.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:.2,far:248})
  key.shadow.normalBias=.046;key.shadow.bias=-.00016
  key.target.position.set(site.x,y,site.z)
  key.position.copy(key.target.position).addScaledVector(sunlight,122)
  const bounce=new T.DirectionalLight(0xffdfbe,.83)
  bounce.position.set(.5,.33,.8)
  scene.add(key,key.target,new T.HemisphereLight(0xb5dcff,0xf7ac91,1.58),bounce)
  // Ein paar Pfeiler als Maßstab und Tiefe.
  const ring=new Shapes(),rng=random(index+3)
  for(let i=0;i<16;i++) {
    const a=i*tau/16,r=34+rng()*8,h=9+rng()*14
    ring.rod([site.x+r*Math.sin(a),y-1,site.z+r*Math.cos(a)],[site.x+(r+2)*Math.sin(a),y+h,site.z+(r+2)*Math.cos(a)],2.4,1,paint(haze,0x27252a,.72),7)
  }
  ring.mesh(scene,matte)

  const pipeline=new T.RenderPipeline(renderer)
  pipeline.outputColorTransform=false
  const gpu='isWebGPUBackend' in renderer.backend,beauty=pass(scene,camera,{samples:0})
  if(gpu) beauty.setMRT(mrt({output,normal:vec4(normalView,output.a)}).setBlendMode('normal',new T.BlendMode(T.NormalBlending)))
  const image=beauty.getTextureNode(),shine=bloom(image,.205,.66,1.06)
  let rgb:T.Node<'vec3'>=image.rgb
  if(gpu) {
    const ao=ssao(beauty.getTextureNode('depth'),beauty.getTextureNode('normal'),camera)
    ao.radius.value=.67;ao.intensity.value=1.28
    rgb=rgb.mul(ao.r)
  }
  const graded=rgb.add(shine.rgb).mul(1.05),luma=luminance(graded)
  const contrast=mix(vec3(luma),graded,1.14).max(0).pow(1.105).mul(screenUV.sub(.5).length().pow(2).mul(.44).oneMinus())
  const high=contrast.sub(.49).max(0),film=contrast.min(.49).add(high.div(high.mul(1.98).add(1)))
  pipeline.outputNode=fxaa(renderOutput(vec4(film,1)))
  return {key,render(_p:T.Vector3){heaven.position.copy(camera.position);pipeline.render()}}
}

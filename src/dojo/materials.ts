import * as T from 'three/webgpu'
import { cameraPosition, color, dot, float, mix, normalLocal, normalWorld, positionGeometry, positionLocal, positionWorld, reflect, sin, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl'
import { clock, sample, sun } from '../weather'

// Ein Material pro Stoffart. `wear` steigt mit den Übungen: Lack platzt ab, rohes Holz kommt durch.
export const wear=uniform(0)
const p=positionGeometry

/** Holz mit Fasern entlang der Hochachse, Kratzern und abgewetzten Stellen. */
function wood(scale:number,gloss:number) {
  const m=new T.MeshPhongNodeMaterial({vertexColors:true,side:T.DoubleSide,shininess:26})
  const fiber=sample(vec2(p.x.add(p.z.mul(.73)),p.y.mul(.085)).mul(scale))
  const ring=sin(p.x.mul(71).add(p.z.mul(53)).add(fiber.r.mul(17))).mul(.055)
  const scar=sample(vec2(p.y.mul(.91),p.x.sub(p.z).mul(.41)).mul(scale*.8))
  const raw=smoothstep(wear.mul(-.34).add(.83),wear.mul(-.34).add(.9),scar.g.mul(.62).add(fiber.g.mul(.38)))
  const grain=fiber.g.mul(.5).add(fiber.r.mul(.24)).add(ring).add(.44)
  m.colorNode=mix(vec3(grain),vec3(1.45,1.22,.94).mul(fiber.r.mul(.5).add(.75)),raw.mul(wear.mul(.75).add(.1)))
  m.specularNode=vec3(gloss).mul(raw.oneMinus()).mul(fiber.g)
  return m
}
function cloth(gloss:number) {
  const m=new T.MeshPhongNodeMaterial({vertexColors:true,side:T.DoubleSide,shininess:18})
  const weave=sample(vec2(p.x.add(p.z),p.y).mul(3.1))
  const view=cameraPosition.sub(positionWorld).normalize()
  const rim=dot(view,normalWorld).abs().oneMinus().pow(3)
  m.colorNode=vec3(weave.g.mul(.26).add(.87))
  m.specularNode=vec3(gloss)
  m.emissiveNode=vec3(1,.62,.25).mul(rim).mul(dot(normalWorld,sun).add(.3).saturate()).mul(.55)
  return m
}
function rock() {
  const m=new T.MeshPhongNodeMaterial({vertexColors:true,side:T.DoubleSide,shininess:40})
  const q=positionWorld
  const strata=sample(vec2(q.x.add(q.z).mul(.19),q.y.mul(.46))),grit=sample(q.xz.add(q.y).mul(.71))
  const crack=smoothstep(.0,.045,strata.r.sub(.5).abs()).mul(.4).add(.6)
  m.colorNode=vec3(strata.g.mul(.52).add(grit.g.mul(.34)).add(.46)).mul(crack)
  m.specularNode=vec3(grit.r.mul(wet))
  return m
}
export const wet=uniform(.12)
function straw() {
  const m=new T.MeshLambertNodeMaterial({vertexColors:true,side:T.DoubleSide})
  const stalks=sample(vec2(p.x.add(p.z).mul(3.7),p.y.mul(.31)))
  m.colorNode=vec3(stalks.g.mul(.72).add(.55))
  return m
}
function glow() {
  const m=new T.MeshBasicNodeMaterial({vertexColors:true,side:T.DoubleSide})
  m.colorNode=vec3(1.5)
  return m
}

export type Pool={surface:T.MeshBasicNodeMaterial,ripple(x:number,z:number,size:number):void}
/** Kleine Wasserfläche: gerechnete Spiegelung des Himmels, Ringe durch Treffer, Gischt am Wasserfall. */
export function poolWater(center:T.Vector3,fall:T.Vector3):Pool {
  const q=positionWorld.xz
  const rings=Array.from({length:6},()=>uniform(new T.Vector4(0,0,-9,0)))
  const a=sample(q.mul(.16).add(vec2(clock.mul(.013),clock.mul(-.021))))
  const b=sample(q.mul(.43).sub(vec2(clock.mul(.031),clock.mul(.017))))
  const waves=rings.map(ring=>{
    const delta=q.sub(ring.xy),r=delta.length(),age=clock.sub(ring.z)
    const front=r.sub(age.mul(1.5))
    return delta.div(r.add(.04)).mul(sin(front.mul(17))).mul(front.abs().mul(-3.4).exp())
      .mul(age.mul(.45).oneMinus().saturate()).mul(ring.w)
  }).reduce((x,y)=>x.add(y))
  const near=q.sub(vec2(fall.x,fall.z)).length()
  const churn=smoothstep(.4,2.3,near).oneMinus()
  const slope=a.ba.sub(.5).mul(.34).add(b.ba.sub(.5).mul(churn.mul(.7).add(.22))).add(waves.mul(.5))
  const n=vec3(slope.x,1,slope.y).normalize()
  const view=cameraPosition.sub(positionWorld).normalize()
  const fresnel=dot(n,view).saturate().oneMinus().pow(2.6)
  const mirror=reflect(view.negate(),n)
  const sky=mix(color(0xffd9b0),color(0x5fb4dd),smoothstep(.02,.6,mirror.y)).mul(1.08)
  const glint=dot(mirror,sun).saturate().pow(240).mul(3.2)
  const shore=smoothstep(1.6,3.1,q.sub(vec2(center.x,center.z)).length())
  const deep=mix(color(0x0b4a5c),color(0x2d9d95),shore.mul(.8).add(a.g.mul(.3)))
  const caustic=smoothstep(.62,.8,a.g.mul(.5).add(b.g.mul(.5))).mul(.28)
  const foam=smoothstep(.5,.78,b.g.add(churn.mul(.52))).mul(churn)
  const surface=new T.MeshBasicNodeMaterial()
  surface.colorNode=mix(deep.add(caustic),sky,fresnel.mul(.82).add(.08)).add(vec3(1,.82,.55).mul(glint))
    .add(vec3(.9,1,1).mul(foam.mul(.75).add(waves.length().mul(.5))))
  let next=0
  return {surface,ripple(x,z,size) {
    rings[next].value.set(x,z,clock.value,size)
    next=(next+1)%rings.length
  }}
}

/** Wasservorhang. `part` öffnet ihn um Nami herum, `calm` macht ihn klar. */
export const part=uniform(0),calm=uniform(0)
export function curtain() {
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false})
  const flow=vec2(uv().x,uv().y.sqrt())
  const streak=sample(flow.mul(vec2(.84,.19)).sub(vec2(0,clock.mul(.23))))
  const fine=sample(flow.mul(vec2(2.9,.21)).sub(vec2(0,clock.mul(.41))))
  const body=streak.r.mul(.52).add(fine.g.mul(.48))
  const gap=uv().x.sub(.5).abs().mul(2)
  const open=smoothstep(part.mul(.5),part.mul(.5).add(.16),gap.add(uv().y.oneMinus().mul(.55).mul(part)))
  const border=smoothstep(0,.1,gap.oneMinus()).mul(smoothstep(0,.03,uv().y))
  m.colorNode=mix(color(0x3e8f9c),vec3(1.32,1.55,1.6),smoothstep(.3,.68,body))
  m.opacityNode=border.mul(smoothstep(.3,.64,body).mul(.8).add(.16)).mul(open).mul(calm.mul(-.35).add(1))
  return m
}

/** Lichtband für Windstöße, Schnitte und Momos Ruf: heller Kern, ausgefranste Ränder. */
export function windBand(tint:number) {
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const power=uniform(0),head=uniform(1)
  const across=uv().x.sub(.5).abs().mul(2)
  const noise=sample(vec2(uv().x.mul(.4),uv().y.mul(.9).sub(clock.mul(.8))))
  m.colorNode=mix(color(tint),vec3(1.4),smoothstep(.5,0,across)).mul(1.5)
  m.opacityNode=smoothstep(1,.2,across).mul(noise.g.mul(.9).add(.25))
    .mul(smoothstep(head.sub(.55),head,uv().y)).mul(smoothstep(head,head.add(.02),uv().y).oneMinus()).mul(power)
  return {material:m,power,head}
}

/** Durchscheinendes Nachbild von Nami. */
export function ghost(tint:number) {
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
  const fade=uniform(0)
  const rim=dot(cameraPosition.sub(positionWorld).normalize(),normalWorld).abs().oneMinus()
  m.colorNode=color(tint).mul(rim.mul(1.3).add(.22))
  m.opacityNode=fade.mul(rim.mul(.7).add(.16))
  return {material:m,fade}
}

/** Blätter am Bambus: winden sich leicht, bleiben eine Geometrie. */
export function foliage() {
  const m=new T.MeshLambertNodeMaterial({vertexColors:true,side:T.DoubleSide})
  const sway=sin(clock.mul(2.2).add(positionWorld.x.mul(1.7)).add(positionWorld.z))
  m.positionNode=positionLocal.add(normalLocal.mul(0)).add(vec3(sway.mul(.035),sway.mul(.012),0).mul(smoothstep(1.2,3,positionLocal.y)))
  m.emissiveNode=vec3(.04,.07,.01)
  return m
}

export const timber=wood(1.2,.2),lacquer=wood(.7,.5),fabric=cloth(.06),stone=rock(),thatch=straw(),light=glow()
export const one=float(1)

import * as T from 'three/webgpu'
import { attribute, cameraPosition, dot, fract, mix, normalWorld, positionGeometry, positionWorld, screenCoordinate, sin, smoothstep, uniform, vec2, vec3 } from 'three/tsl'
import { clock, sample, sun } from '../weather'

/** Was sich je Gegner unterscheidet. Alle teilen ein Material und einen Zeichenzustand. */
export type Hue={
  /** Trefferblitz 0..1 */
  flash:number
  /** 0 = da, 1 = aufgelöst */
  fade:number
  /** Aufladung vor dem Angriff 0..1 */
  heat:number
  /** Haltung gebrochen 0..1 */
  crack:number
  rim:T.Color
  seed:number
}
export const hue=(rim:number):Hue=>({flash:0,fade:0,heat:0,crack:0,rim:new T.Color(rim),seed:Math.random()*9})

type Held={object:T.Object3D|null}
const of=({object}:Held)=>object!.userData.hue as Hue|undefined
const number=(key:'flash'|'fade'|'heat'|'crack'|'seed')=>
  uniform(0).onObjectUpdate(frame=>of(frame as Held)?.[key]??0)

function creature() {
  const flash=number('flash'),fade=number('fade'),heat=number('heat'),crack=number('crack'),seed=number('seed')
  const rim=uniform(new T.Color()).onObjectUpdate(frame=>of(frame as Held)?.rim)
  const tone=attribute<'vec3'>('tone','vec3'),trait=attribute<'vec4'>('nature','vec4')
  const glow=trait.x,gloss=trait.y,fray=trait.z,ao=trait.w
  const p=positionGeometry
  // Zwei Maßstäbe im Ruhezustand des Körpers: grobe Flecken und feines Korn.
  const broad=sample(vec2(p.x.add(p.z.mul(.7)),p.y.add(p.z.mul(.3))).mul(.55).add(seed))
  const fine=sample(vec2(p.z.sub(p.x.mul(.6)),p.y.sub(p.x.mul(.2))).mul(2.3))
  const m=new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:26})
  const view=cameraPosition.sub(positionWorld).normalize()
  const edge=dot(view,normalWorld).abs().oneMinus().saturate()
  m.colorNode=tone.mul(broad.r.mul(.5).add(.74)).mul(fine.g.mul(.5).add(.72)).mul(ao.mul(.78).add(.22))
    .mul(glow.mul(.6).oneMinus())
  m.specularNode=vec3(gloss.mul(fine.r.mul(.9).add(.25)))
  const pulse=sin(clock.mul(3.1).add(seed.mul(7)).add(p.y.mul(2))).mul(.16).add(.94)
  const light=tone.mul(glow).mul(pulse.mul(1.35).add(heat.mul(2.2)))
  const back=dot(normalWorld,sun).add(.4).saturate()
  const halo=rim.mul(edge.pow(3.2)).mul(back.mul(.42).add(.16).add(heat.mul(1.5))).mul(ao)
  const seam=smoothstep(.49,.53,fine.g).mul(smoothstep(.53,.58,fine.g).oneMinus()).mul(crack)
  const noise=sample(vec2(p.x.add(p.z),p.y.sub(p.z.mul(.5))).mul(1.1).add(seed)).r.mul(.7).add(fine.r.mul(.3))
  const smoke=sample(vec2(p.x.add(p.z.mul(.8)).mul(.9),p.y.mul(.62).sub(clock.mul(.16))).add(seed)).r
  // Auflösen frisst sich von unten nach oben durch den Körper, der Rand glimmt.
  const gone=noise.add(p.y.mul(.14)).sub(fade.mul(1.5).sub(.16))
  const ember=smoothstep(0,.11,gone).oneMinus().mul(smoothstep(0,.06,fade))
  m.emissiveNode=light.add(halo).add(vec3(1.5,1.25,.95).mul(flash.mul(edge.mul(.7).add(.45))))
    .add(vec3(2.8,1.7,.45).mul(seam)).add(mix(rim,vec3(1),.35).mul(ember).mul(3.4))
    .add(tone.mul(.075))
  // Wer zwischen Kamera und Nami steht, wird gerastert durchsichtig.
  const grain=fract(fract(dot(screenCoordinate,vec2(.06711056,.00583715))).mul(52.9829189))
  const clear=smoothstep(1.2,2.9,positionWorld.distance(cameraPosition)).add(.04)
  m.maskNode=gone.greaterThan(0).and(clear.greaterThan(grain)).and(smoke.add(.16).greaterThan(fray.mul(.86)))
  return m
}
export const hide=creature()

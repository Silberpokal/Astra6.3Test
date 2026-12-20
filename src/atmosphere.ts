import * as T from 'three/webgpu'
import { dot, float, mix, smoothstep, uniform, vec3 } from 'three/tsl'
import { sun } from './weather'

const tone=()=>uniform(new T.Color()) as unknown as T.UniformNode<'vec3',T.Color>

/** Farben und Werte der Luft an Namis Ort. `sky.ts` schreibt sie je Bild, alle Shader hier lesen sie. */
export const air={
  zenith:tone(),dome:tone(),horizon:tone(),glow:tone(),mist:tone(),lit:tone(),shade:tone(),beam:tone(),dusk:tone(),dawn:tone(),
  density:uniform(1),depth:uniform(30),ground:uniform(10),
  night:uniform(0),aurora:uniform(0),peaks:uniform(1),eclipse:uniform(0),vivid:uniform(1),crisp:uniform(1),
  rain:uniform(0),flash:uniform(0),strike:uniform(new T.Vector3())
}
/** Regler der Diagnose: Dichte des Dunstes, 1 = wie abgestimmt. */
export const haze=uniform(1)

export const toSun=(dir:T.Node<'vec3'>)=>dot(dir,sun).saturate()

/** Farbe sehr weiter Luft in Blickrichtung. Gelände, Wolken und Wasser laufen alle darauf zu. */
export function farAir(dir:T.Node<'vec3'>) {
  const facing=toSun(dir)
  const below=smoothstep(.02,-.42,dir.y)
  const base=mix(air.horizon,mix(air.mist,air.horizon,.3),below)
  return mix(base,vec3(air.glow).mul(1.06),facing.pow(7).mul(.62).add(facing.pow(2).mul(.1)).mul(below.mul(.6).oneMinus()))
    .add(vec3(air.shade).mul(air.flash).mul(.5))
}

/** Himmel ohne Wolken und Gestirne, auch als Spiegelbild im Wasser. */
export function heaven(dir:T.Node<'vec3'>) {
  const height=dir.y.max(0),facing=toSun(dir)
  const low=mix(farAir(dir),vec3(air.dome),smoothstep(.015,.3,height))
  const high=mix(low,vec3(air.zenith),smoothstep(.15,.82,height))
  return mix(high,vec3(air.glow),facing.pow(14).mul(.5).add(facing.pow(90).mul(.45)).saturate())
}

/** Optische Dicke des Höhendunstes zwischen Auge und Punkt, geschlossen integriert. */
export function thickness(from:T.Node<'float'>,to:T.Node<'float'>,distance:T.Node<'float'>,patch:T.Node<'float'>=float(1)) {
  const a=from.sub(air.ground).max(-12).div(air.depth),b=to.sub(air.ground).max(-12).div(air.depth)
  const step=b.sub(a),flat=step.abs().lessThan(.004)
  const low=a.negate().exp(),high=b.negate().exp()
  const mean=flat.select(low,low.sub(high).div(flat.select(float(1),step)))
  return distance.mul(mean.mul(.0062).mul(patch).add(.00086)).mul(air.density).mul(haze)
}

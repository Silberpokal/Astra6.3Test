import { bool, cameraPosition, dot, interleavedGradientNoise, mix, positionWorld, screenCoordinate, smoothstep, vec3 } from 'three/tsl'
import type * as T from 'three/webgpu'
import { traveler } from './weather'

// Freie Sicht auf Nami: Was auf der Linie Kamera–Nami liegt, löst sich in feinem Raster auf. Nahe der Kamera weit,
// zu Nami hin enger und kurz vor ihr gar nicht mehr, damit ein Stamm neben oder hinter ihr ganz bleibt.
const line=traveler.add(vec3(0,1,0)).sub(cameraPosition)
const along=dot(positionWorld.sub(cameraPosition),line).div(dot(line,line).max(.01)).saturate()
const clearance=positionWorld.sub(cameraPosition.add(line.mul(along))).length()
const grain=interleavedGradientNoise(screenCoordinate.xy).mul(.97).add(.015)

/** Maske mit weichem Rand. near und close: Halbmesser des freien Kanals an der Kamera und vor Nami, in Metern. */
export function dissolve(near:number|T.Node<'float'>,close:number|T.Node<'float'>) {
  const limit=mix(near,close,along).mul(smoothstep(.88,1,along).oneMinus()).add(.001)
  return smoothstep(limit.mul(.5),limit.mul(1.45),clearance).greaterThan(grain)
}
/** Für `material.maskNode`. */
export const veil=dissolve(1.5,.55)
/** Für `material.maskShadowNode`: Schatten bleiben ganz, auch wenn die Kamera hindurchsieht. */
export const whole=bool(true)

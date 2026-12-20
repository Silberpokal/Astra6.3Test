import * as T from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, color, diffuseColor, dot, mix, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, sin, smoothstep, step, texture, uniform, uv, vec2, vec3, vec4, vertexColor } from 'three/tsl'
import { dissolve, whole } from '../veil'
import { clock, cloudLight, gust, sample, sun, traveler, windAt } from '../weather'
import { cutoff } from './leaves'
import type { Look } from './kit'

/** Ab 86 % dieser Entfernung zu Nami sinken Gewächse in den Boden, ab 100 % sind sie fort. */
export const reach=uniform(430)

const nature=attribute<'vec4'>('nature','vec4')
const distance=positionLocal.xz.sub(traveler.xz).length()
const sink=vec3(0,smoothstep(reach.mul(.86),reach,distance).mul(positionGeometry.y.max(0)).mul(1.9),0)

// Zwischen Kamera und Nami bleibt ein Kanal frei: für Laub weiter als für Holz und Stein.
const clear=dissolve(nature.y.mul(.5).add(1.5),nature.y.mul(.45).add(.6))

const ray=positionWorld.sub(cameraPosition).normalize()
const view=(n:T.Node<'vec3'>)=>cameraViewMatrix.mul(vec4(n.normalize(),0)).xyz

// Rinde und Gestein: drei Körnungen, dunkle Fugen, aufgeraute Normale, Bewuchs auf Oberseiten, Glut in den Adern.
function matterOf(look:Look) {
  const coord=uv(),extra=nature.w,face=normalWorldGeometry
  const grain=sample(coord),grit=sample(coord.mul(3.73).add(vec2(.31,.67))),speck=sample(coord.mul(13.1))
  const height=grain.r.mul(.4).add(grit.r.mul(.35)).add(speck.r.mul(.25))
  const seam=smoothstep(.74,.93,grain.g.mul(.45).add(grit.g.mul(.55)))
  const relief=height.mul(1.75).add(.3).mul(seam.mul(-.42).add(1))
  const n=face.add(vec3(grit.b.sub(.5),grit.a.sub(.5),speck.b.sub(.5)).mul(.95)).normalize()
  const moss=smoothstep(.52,.62,face.y.mul(.36).add(grain.r.mul(.32)).add(grit.r.mul(.2)).add(speck.r.mul(.12)).add(extra.mul(.6)).sub(.22))
    .mul(step(.001,extra))
  const cover=color(look.cover).mul(grit.r.mul(.7).add(speck.r.mul(.75)).add(.26))
  const vein=smoothstep(.7,.93,grain.g.mul(.72).add(grit.g.mul(.3)))
  const heat=color(look.ember??0xff6a20).mul(vein).mul(nature.z.negate().max(0))
  return {n,relief,cover,moss,heat}
}

/** Ein gemeinsamer Stoff je Biom für Rinde, Laub und Gestein. nature: Wind, Laub, Leuchten, Moos/Zufall. */
export function plants(map:T.Texture,look:Look) {
  const material=new T.MeshLambertNodeMaterial({side:T.DoubleSide,alphaTest:cutoff})
  const leaf=step(.5,nature.y),glow=nature.z,extra=nature.w
  const p=positionLocal,sway=windAt(p).mul(nature.x)
  const tremble=sin(clock.mul(6.7).add(extra.mul(37)).add(p.x.mul(1.9)).add(p.z.mul(2.3))).mul(leaf).mul(.032)
  const delta=p.sub(traveler),brush=smoothstep(0,1,delta.length().div(gust)).oneMinus()
  material.positionNode=p.add(vec3(sway,sway.abs().mul(-.16),sway.mul(.47))).add(vec3(tremble,tremble.mul(.6),tremble.mul(-.7)))
    .add(delta.mul(brush).mul(nature.x.mul(3).min(.42))).sub(sink)
  material.maskNode=clear
  material.maskShadowNode=whole

  const coord=uv(),{n,relief,cover,moss,heat}=matterOf(look)
  const matter=mix(vertexColor().rgb.mul(relief),cover,moss)
  const card=texture(map,coord)
  // Langsame Farbunterschiede von Baum zu Baum, damit ein Wald nicht einfarbig wirkt.
  const region=sample(positionWorld.xz.mul(.011)).r.sub(.5)
  const hue=vec3(region.mul(.62).add(1),region.mul(.3).add(1),region.mul(-.34).add(1))
  const foliage=card.rgb.mul(vertexColor().rgb).mul(hue)
  material.colorNode=vec4(mix(matter,foliage,leaf).mul(cloudLight),mix(1,card.a,leaf))
  material.normalNode=view(mix(n,normalWorldGeometry.add(sun.mul(.42)),leaf))

  const back=dot(ray,sun).saturate().pow(4)
  // Holz im Kronenschatten bekommt einen Hauch Streulicht, sonst wird es fast schwarz.
  const through=diffuseColor.rgb.mul(vec3(1.06,.86,.46)).mul(back.mul(.52).add(.07)).mul(leaf).add(diffuseColor.rgb.mul(leaf.oneMinus()).mul(.1))
  const pulse=sin(clock.mul(.9).add(positionWorld.x.mul(.21)).add(positionWorld.y.mul(.7))).mul(.22).add(.86)
  const shine=mix(vertexColor().rgb,foliage,leaf).mul(glow.max(0)).mul(pulse)
  material.emissiveNode=through.add(heat.mul(pulse).mul(leaf.oneMinus())).add(shine)
  return material
}

/** Kristall, Eis und Glas: tiefer Kern, helle Einschlüsse, leuchtende Ränder. nature.y 0 bleibt Gestein. */
export function crystals(look:Look) {
  const material=new T.MeshLambertNodeMaterial({side:T.DoubleSide})
  const clean=step(.5,nature.y),glow=nature.z,n=normalWorldGeometry,{n:rough,relief,cover,moss,heat}=matterOf(look)
  material.positionNode=positionLocal.sub(sink)
  material.maskNode=clear
  material.maskShadowNode=whole
  const facing=dot(ray,n).abs(),rim=facing.oneMinus().pow(2.6)
  // Einschlüsse liegen scheinbar hinter der Fläche und wandern mit dem Blick.
  const deep=uv().add(ray.xy.mul(.11)),cloud=sample(deep),flaw=sample(deep.mul(2.9).add(ray.zx.mul(.07)))
  const inner=smoothstep(.45,.92,cloud.g.mul(.6).add(flaw.g.mul(.45)))
  const base=vertexColor().rgb
  const stone=mix(base.mul(relief),cover,moss)
  const glass=base.mul(cloud.r.mul(.5).add(.34)).add(base.mul(inner).mul(.4))
  material.colorNode=mix(stone,mix(glass,color(look.cover),moss),clean).mul(cloudLight)
  const bounce=ray.sub(n.mul(dot(ray,n).mul(2)))
  const spark=dot(bounce,sun).saturate().pow(26).mul(1.5)
  const within=dot(ray,sun).saturate().pow(3).mul(.5).add(.12)
  const lit=base.mul(glow.mul(inner.mul(.9).add(.28)).add(within.mul(inner.add(.4))))
    .add(mix(base,vec3(1),.45).mul(rim).mul(.5)).add(vec3(1,.9,.72).mul(spark))
  material.normalNode=view(mix(rough,n,clean))
  material.emissiveNode=mix(heat,lit.mul(moss.oneMinus()),clean)
  return material
}

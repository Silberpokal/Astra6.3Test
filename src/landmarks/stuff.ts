import * as T from 'three/webgpu'
import { attribute, cameraPosition, cos, dot, float, mix, normalView, normalWorldGeometry, positionLocal, positionView, positionWorld, sin, smoothstep, uniform, vec2, vec3 } from 'three/tsl'
import { tau } from '../geometry'
import { clock, cloudLight, sample, windAt } from '../weather'

// Ein Farbton kennt seinen Werkstoff. Der Shader liest Maserung, Fugen und Ziegel daraus ab.
export const surface={plaster:0,wood:1,masonry:2,metal:3,straw:4,shell:5,tile:6,rock:7,planks:8} as const
export type Dye={r:number,g:number,b:number,s:number}
const rgb=new T.Color()
function dye(hex:number,s:number):Dye {
  rgb.set(hex)
  return {r:rgb.r,g:rgb.g,b:rgb.b,s}
}
export const plaster=(c:number)=>dye(c,surface.plaster)
export const wood=(c:number)=>dye(c,surface.wood)
export const planks=(c:number)=>dye(c,surface.planks)
export const masonry=(c:number)=>dye(c,surface.masonry)
export const metal=(c:number)=>dye(c,surface.metal)
export const straw=(c:number)=>dye(c,surface.straw)
export const shell=(c:number)=>dye(c,surface.shell)
export const tile=(c:number)=>dye(c,surface.tile)
export const rock=(c:number)=>dye(c,surface.rock)
/** Leuchtende Stoffe: eigene Zählung, eigenes Material. */
export const lamp=(c:number)=>dye(c,0)
export const paper=(c:number)=>dye(c,1)
export const flame=(c:number)=>dye(c,2)
export const rune=(c:number)=>dye(c,3)
export const blend=(a:Dye,b:Dye,t:number):Dye=>({r:a.r+(b.r-a.r)*t,g:a.g+(b.g-a.g)*t,b:a.b+(b.b-a.b)*t,s:a.s})
export const shade=(a:Dye,k:number):Dye=>({r:a.r*k,g:a.g*k,b:a.b*k,s:a.s})
export const as=(a:Dye,s:number):Dye=>({...a,s})

const coat=attribute('dye','vec4'),tint=coat.rgb.mul(coat.rgb)
const edge=attribute('edge','vec4'),m=edge.xy
const p=positionWorld
const fine=sample(attribute('tex','vec2'))
const broad=sample(p.xz.add(p.y.mul(vec2(.37,.71))).mul(.11))
const distance=p.sub(cameraPosition).length()
const near=smoothstep(12,70,distance).oneMinus()
const hash=(v:T.Node<'vec2'>)=>sin(dot(v,vec2(12.9898,78.233))).mul(43758.5453).fract()
const gap=(v:T.Node<'float'>)=>v.fract().min(v.fract().oneMinus())

function solidMaterial(color:number,amount:number,inside=false) {
  const kind=coat.a.mul(255/28)
  const is=(n:number)=>kind.sub(n).abs().lessThan(.5)
  // Mauerwerk: versetzte Quader mit eigenem Ton und vertiefter Fuge.
  const row=m.y.div(.37),course=row.floor()
  const column=m.x.div(.69).add(hash(vec2(course,3)).mul(.8)).add(course.mul(.5))
  const joint=smoothstep(.004,.03,gap(column).mul(.69).min(gap(row).mul(.37)))
  const block=hash(vec2(column.floor(),course))
  // Dielen laufen immer entlang der längsten Kante.
  const board=m.x.div(.205),seam=smoothstep(.001,.011,gap(board).mul(.205))
  const plank=hash(vec2(board.floor(),7))
  // Mönch und Nonne: Wellen quer, überlappende Reihen längs zum Gefälle.
  const wave=cos(m.x.mul(tau/.29)).mul(.5).add(.5),lap=m.y.div(.38).fract()
  const ceramic=hash(vec2(m.x.div(.29).add(.5).floor(),m.y.div(.38).floor()))
  const bundle=m.y.div(.62).add(fine.r.mul(.24)).fract()
  const flat=mix(float(.86),float(1),near.oneMinus())
  const tone=is(1).select(fine.g.mul(.78).add(broad.r.mul(.3)).add(.4),
    is(2).select(joint.mul(.55).add(.45).mul(block.mul(.5).add(.74)).mul(fine.g.mul(.5).add(.68)),
    is(6).select(wave.mul(.62).add(.5).mul(smoothstep(1,.74,lap).mul(.5).add(.5)).mul(ceramic.mul(.36).add(.8)).mul(broad.g.mul(.3).add(.84)),
    is(8).select(seam.mul(.66).add(.34).mul(plank.mul(.46).add(.74)).mul(fine.g.mul(.74).add(.56)),
    is(4).select(fine.g.mul(1.04).add(.36).mul(smoothstep(1,.55,bundle).mul(.44).add(.6)),
    is(7).select(fine.g.mul(.5).add(broad.g.mul(.52)).add(.38),
    is(5).select(fine.r.mul(.4).add(.78),
    is(3).select(fine.r.mul(.5).add(.66),
      fine.r.mul(.26).add(broad.g.mul(.22)).add(.7)))))))))
  const height=is(2).select(joint.mul(.022).add(fine.r.mul(.014)),
    is(6).select(wave.mul(.042).sub(lap.mul(.03)),
    is(8).select(seam.mul(.008).add(fine.r.mul(.006)),
    is(4).select(fine.g.mul(.06).sub(bundle.mul(.05)),
    is(7).select(fine.r.mul(.13),
    is(1).select(fine.r.mul(.012),fine.r.mul(.01)))))))
  const rim=edge.z.sub(m.x.abs()).min(edge.w.sub(m.y.abs()))
  const worn=smoothstep(0,.028,rim.add(fine.r.sub(.5).mul(.02))).oneMinus().mul(near).mul(flat)
  const {r,g,b}=rgb.set(color)
  const cover=uniform(new T.Vector3(r,g,b)),cling=uniform(amount)
  const up=normalWorldGeometry.y.add(broad.r.mul(.62)).add(fine.r.mul(.24)).sub(.42)
  const settled=smoothstep(.5,.82,up).mul(cling)
  const base=tint.mul(tone).mul(worn.mul(.55).add(1))
  const material=new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:34})
  material.colorNode=mix(base,cover.mul(broad.g.mul(.5).add(.72)),settled).mul(cloudLight)
  const gloss=is(3).select(tint.mul(1.5).add(.12),is(6).select(vec3(wave.mul(.24)),is(5).select(vec3(.2,.17,.2),
    is(1).select(tint.mul(.16).add(.012),vec3(.016)))))
  material.specularNode=gloss.mul(settled.oneMinus())
  // Innen fehlt das Streulicht der Wände und Laternen, deshalb ein warmer Grundton.
  const ember=inside?base.mul(vec3(.3,.21,.13)):vec3(0)
  material.emissiveNode=is(3).select(tint.mul(.14),ember)
  // Höhe in Metern als echte Oberflächenneigung, ohne Tangenten im Modell.
  const h=height.mul(near).mul(settled.mul(.7).oneMinus())
  const sx=positionView.dFdx(),sy=positionView.dFdy()
  const r1=sy.cross(normalView),r2=normalView.cross(sx),det=dot(sx,r1)
  const bend=r1.mul(h.dFdx()).add(r2.mul(h.dFdy())).mul(det.sign())
  material.normalNode=normalView.mul(det.abs().max(1e-9)).sub(bend).normalize()
  return material
}

function glowMaterial() {
  const kind=coat.a.mul(255/28)
  const is=(n:number)=>kind.sub(n).abs().lessThan(.5)
  const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  const bars=smoothstep(.008,.02,gap(m.x.div(.27)).mul(.27)).mul(smoothstep(.008,.02,gap(m.y.div(.36)).mul(.36)))
  const frame=smoothstep(.03,.05,edge.z.sub(m.x.abs()).min(edge.w.sub(m.y.abs())))
  const lattice=mix(float(.86),bars,near).mul(frame).mul(.84).add(.16)
  const paperGlow=tint.mul(lattice).mul(fine.r.mul(.24).add(.98)).mul(sin(clock.mul(1.4).add(p.x)).mul(.04).add(1))
  const round=normalView.z.abs()
  const ribs=cos(p.y.mul(74)).mul(.09).add(sin(clock.mul(2.3).add(p.x.mul(1.7)).add(p.z)).mul(.08)).add(round.mul(1.15)).add(.42)
  const tongue=sin(clock.mul(9).add(p.x.mul(3)).sub(p.y.mul(4))).mul(.35).add(2.7)
  const breath=sin(clock.mul(1.3).add(p.x.mul(.6)).add(p.y.mul(.9))).mul(.4).add(1.75)
  material.colorNode=is(1).select(paperGlow,is(2).select(tint.mul(tongue),is(3).select(tint.mul(breath),tint.mul(ribs))))
  const lift=is(2).select(m.y.max(0),float(0))
  const a=clock.mul(7.3).add(positionLocal.x.mul(5)).sub(positionLocal.y.mul(3))
  material.positionNode=positionLocal.add(vec3(sin(a),sin(a.mul(1.7)).mul(.6),cos(a.mul(1.3))).mul(lift.mul(.16)))
  return material
}

function clothMaterial() {
  const material=new T.MeshLambertNodeMaterial({side:T.DoubleSide})
  const free=coat.a,wave=windAt(p).mul(free)
  material.positionNode=positionLocal.add(vec3(wave.mul(.43),free.mul(.11),wave.mul(.37).add(free.mul(.3))))
  const weave=sin(m.x.mul(240)).mul(sin(m.y.mul(240))).mul(near).mul(.08)
  material.colorNode=tint.mul(fine.g.mul(.4).add(.74).add(weave)).mul(cloudLight)
  material.emissiveNode=tint.mul(.07)
  return material
}

export type Stuff={solid:T.Material,glow:T.Material,cloth:T.Material}
// Moos, Asche, Salz, Schnee … legt sich je Biom auf alles, was nach oben zeigt. Index wie in `regions`.
const covers:[number,number][]=[[0x5f8c3a,.62],[0x4b3c3f,.6],[0xfff1dc,.66],[0xf1f8ff,.98],[0xa57bb0,.36],[0xc9a94e,.34],
  [0x4d7443,.7],[0xe8b79b,.4],[0xa9b48f,.44],[0x6b3f86,.5],[0x8da05a,.2],[0,0]]
/** Zusätzliche Einträge: Startdorf mit etwas Moos, Innenräume ganz ohne Belag. */
export const home=10,indoors=11
const cache=new Map<number,Stuff>()
let shared:{glow:T.Material,cloth:T.Material}|undefined
export function stuff(biome:number):Stuff {
  shared??={glow:glowMaterial(),cloth:clothMaterial()}
  let found=cache.get(biome)
  if(!found) {
    found={solid:solidMaterial(...covers[biome],biome===indoors),...shared}
    cache.set(biome,found)
  }
  return found
}

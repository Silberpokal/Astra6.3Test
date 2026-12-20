import * as T from 'three/webgpu'
import { attribute, cameraPosition, cameraWorldMatrix, cross, Discard, dot, float, Fn, If, mix as blend, normalGeometry, normalView, normalWorld, positionGeometry, positionLocal, positionWorld, sin, smoothstep, uniform, vec2, vec3, vec4, vertexColor } from 'three/tsl'
import { random, type Point } from '../geometry'
import { clock, cloudLight, sample, sun } from '../weather'

// Materialien der Arenen und Bosse. Farbe steckt in den Punkten, Eigenleuchten im Attribut `heat`.
// Struktur kommt aus der einen Rauschtextur, aus drei Achsen abgetastet, damit nichts streckt.
type F=T.Node<'float'>
type V3=T.Node<'vec3'>
const heat=()=>attribute<'float'>('heat','float')
export const rise=(a:number,b:number,x:F)=>smoothstep(a,b,x)
/** Fallende Flanke: 1 unter `a`, 0 über `b`. */
export const fall=(a:number,b:number,x:F)=>smoothstep(a,b,x).oneMinus()
const eye=()=>cameraPosition.sub(positionWorld).normalize()
export const rim=(power:number)=>dot(eye(),normalWorld).abs().oneMinus().pow(power)

function grainOf(scale:number) {
  const p=positionGeometry.mul(scale),n=normalGeometry.abs().pow(4).add(.001)
  const w=n.div(n.x.add(n.y).add(n.z))
  return sample(p.yz).mul(w.x).add(sample(p.xz).mul(w.y)).add(sample(p.xy).mul(w.z))
}

export type Stone={
  /** Muster je Meter. */
  grain?:number
  /** Belag auf allem, was nach oben zeigt: Moos, Schnee, Salz, Asche. */
  top?:number,cover?:number
  shine?:number,gloss?:number
  /** Farbe im Gegenlicht. */
  edge?:number,glow?:number
  bump?:number
  /** Dunkler und glatter zum Boden hin. */
  damp?:number
  /** Wie fleckig der Stein ist, 1 = stark. */
  vary?:number
}
export function stone(o:Stone={}) {
  const {grain=.23,top=0,cover=0,shine=.06,gloss=24,edge=0xffc890,glow=1,bump=.5,damp=0,vary=1}=o
  const m=new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:gloss})
  const wide=grainOf(grain),fine=grainOf(grain*4.7)
  const relief=wide.g.mul(.5).add(fine.g.mul(.34)).add(wide.r.mul(.4)).add(.16)
  let tint:V3=vertexColor().rgb.mul(blend(float(1.02),relief.mul(relief).mul(.75).add(.36),vary))
  const wet=damp?rise(0,damp,positionGeometry.y.add(wide.r.mul(damp*.5))):float(1)
  tint=tint.mul(wet.mul(.58).add(.42))
  if(cover) {
    const lie=rise(.42,.74,normalWorld.y.add(wide.r.sub(.5).mul(.9)).add(fine.g.sub(.5).mul(.35)))
    tint=blend(tint,uniform(new T.Color(top)).mul(fine.g.mul(.55).add(.62)),lie.mul(cover))
  }
  m.colorNode=tint.mul(cloudLight)
  m.specularNode=vec3(shine).mul(fine.g).mul(wet.oneMinus().mul(3).add(1))
  m.normalNode=normalView.add(vec3(fine.b.sub(.5),fine.a.sub(.5),0).mul(bump)).normalize()
  const back=rim(3).mul(dot(normalWorld,sun).mul(.6).add(.45).saturate())
  m.emissiveNode=vertexColor().rgb.mul(heat()).mul(glow).mul(sin(clock.mul(1.6).add(positionGeometry.y.mul(.6))).mul(.16).add(.9))
    .add(uniform(new T.Color(edge)).mul(back).mul(.34))
  return m
}

/** Fließendes: Lava, Wasserfall, Wasserwand. x quer, y entlang in Metern über das Attribut `flow`. */
export function stream(o:{deep:number,bright:number,foam:number,speed:number,scale?:[number,number],opacity?:number,power?:number,crust?:number}) {
  const {scale=[.16,.05],opacity=1,power=1,crust=0}=o
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:opacity<1,depthWrite:opacity>=1})
  const f=attribute<'vec3'>('flow','vec3'),at=vec2(f.x.mul(scale[0]),f.y.mul(scale[1]).sub(clock.mul(o.speed*scale[1])))
  const warp=sample(at.mul(.6).add(clock.mul(.008))).rg.sub(.5).mul(.16)
  const a=sample(at.add(warp)),b=sample(at.mul(vec2(2.7,2.1)).sub(warp).sub(vec2(0,clock.mul(o.speed*scale[1]*.9))))
  const body=a.g.mul(.62).add(b.g.mul(.46))
  const lines=rise(.6,.92,body)
  let tint:V3=blend(uniform(new T.Color(o.deep)),uniform(new T.Color(o.bright)),rise(.22,.78,body))
  tint=blend(tint,uniform(new T.Color(o.foam)),lines.max(f.z.mul(b.r.add(.45))).saturate())
  if(crust) tint=blend(tint,vec3(.045,.028,.05),fall(.3,.47,a.r.mul(.6).add(b.g.mul(.4))).mul(crust))
  m.colorNode=tint.mul(power)
  if(opacity<1) m.opacityNode=body.mul(.5).add(opacity).add(lines.mul(.5)).add(f.z.mul(.5)).saturate()
  return m
}

/** Weicher Lichtkörper: Strahlen durch Fenster, Nebelbänke, Polarlicht. `heat` ist die Deckung. */
export function shaft(color:number,power=1,drift=.02,round=true) {
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})
  const p=positionGeometry
  const dust=sample(vec2(p.x.add(p.z).mul(.05),p.y.mul(.028)).add(clock.mul(drift))).r
  const near=rise(2,11,cameraPosition.sub(positionWorld).length())
  m.colorNode=uniform(new T.Color(color)).mul(heat()).mul(dust.mul(1.3).add(.25)).mul(power).mul(near)
    .mul(round?dot(eye(),normalWorld).abs().pow(1.6).mul(1.5):float(1))
  return m
}

/** Bodenbild einer Arena. `draw` bekommt den Ort in Metern um die Mitte und liefert Farbe und Eigenleuchten. */
export function floorSkin(radius:number,draw:(p:T.Node<'vec2'>,r:F,n:T.Node<'vec4'>,fine:T.Node<'vec4'>)=>{color:V3,light?:V3,cover?:F,shine?:F}) {
  const m=new T.MeshPhongNodeMaterial({transparent:true,depthWrite:false,shininess:60})
  m.polygonOffset=true
  m.polygonOffsetFactor=m.polygonOffsetUnits=-2
  const p=positionGeometry.xz,r=p.length(),n=sample(p.mul(.052)),fine=sample(p.mul(.27))
  const {color,light,cover=float(1),shine=float(.05)}=draw(p,r,n,fine)
  m.colorNode=color.mul(cloudLight)
  m.specularNode=vec3(shine)
  m.normalNode=normalView.add(vec3(fine.b.sub(.5),0,fine.a.sub(.5)).mul(.35)).normalize()
  if(light) m.emissiveNode=light
  m.opacityNode=fall(radius-5,radius,r.add(n.r.sub(.5).mul(9))).mul(cover)
  return m
}

/** Sechseckraster: Abstand zur Kante (0 an der Fuge, .5 in der Mitte) und Zellnummer. */
export function hexes(p:T.Node<'vec2'>) {
  const s=vec2(1,1.7320508)
  const a=p.mod(s).sub(s.mul(.5)),b=p.add(s.mul(.5)).mod(s).sub(s.mul(.5))
  const near=dot(a,a).lessThan(dot(b,b))
  const g=near.select(a,b),id=p.sub(g)
  const q=g.abs()
  return {edge:float(.5).sub(dot(q,s.mul(.5)).max(q.x)),id}
}
/** Zufallszahl 0..1 je Ort, für Zellen. */
export const chance=(id:T.Node<'vec2'>)=>sin(dot(id,vec2(12.9898,78.233))).mul(43758.5453).fract()

/** Treibende Teilchen: Funken, Blütenblätter, Schnee, Glühwürmchen. Ein Zeichenvorgang. */
export function motes(count:number,place:(i:number,rng:()=>number)=>Point,o:{color:number,blend?:number,size:number,power?:number,
  drift?:Point,sway?:number,height?:number,leaf?:boolean,seed?:number}) {
  const {power=1,drift=[0,.3,0],sway=1,height=24,leaf=false,seed=5}=o,rng=random(seed)
  const g=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1)
  g.index=plane.index
  g.setAttribute('position',plane.getAttribute('position'))
  const spot=new Float32Array(count*4)
  for(let i=0;i<count;i++) spot.set([...place(i,rng),rng()],i*4)
  g.setAttribute('spot',new T.InstancedBufferAttribute(spot,4))
  g.instanceCount=count
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,fog:leaf,
    blending:leaf?T.NormalBlending:T.AdditiveBlending})
  const s=attribute<'vec4'>('spot','vec4'),id=s.w,phase=id.mul(40),t=clock.mul(id.mul(.5).add(.75))
  const lift=s.y.add(clock.mul(drift[1])).mod(height)
  const wave=vec3(sin(t.mul(.9).add(phase)),sin(t.mul(1.3).add(phase.mul(1.7))).mul(.4),sin(t.mul(.7).add(phase.mul(2.3)))).mul(sway)
  const center=vec3(s.x.add(sin(clock.mul(.05).add(phase)).mul(drift[0]*4)),lift,s.z.add(sin(clock.mul(.043).add(phase)).mul(drift[2]*4))).add(wave)
  const q=positionGeometry.xy
  // Die Gruppe ist nur verschoben, deshalb gelten Kamera-Achsen auch lokal.
  const side=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz
  const spin=t.mul(2.6).add(phase)
  const flat=vec3(sin(spin),sin(spin.mul(.7)).mul(.8),sin(spin.add(1.57))).normalize()
  const other=cross(flat,vec3(sin(spin.mul(.31)),1,.3)).normalize()
  const ends=rise(0,.1,lift.div(height)).mul(fall(.86,1,lift.div(height)))
  const size=id.mul(.8).add(.6).mul(o.size)
  m.positionNode=center.add((leaf?flat.mul(q.x).add(other.mul(q.y.mul(.62))):side.mul(q.x).add(up.mul(q.y))).mul(size))
  const r=q.length().mul(2)
  const tint=blend(uniform(new T.Color(o.color)),uniform(new T.Color(o.blend??o.color)),id)
  const twinkle=sin(t.mul(2.7).add(phase)).mul(.4).add(.7)
  if(leaf) {
    m.colorNode=tint.mul(q.x.mul(.5).add(.85)).mul(power)
    m.opacityNode=fall(.8,.95,q.x.abs().mul(2).add(q.y.mul(q.y).mul(3.2))).mul(ends)
  } else m.colorNode=tint.mul(r.oneMinus().saturate().pow(2.2)).mul(twinkle).mul(ends).mul(power)
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  return mesh
}

/* ---------- Körper der Bosse ---------- */

export type Hide={
  grain?:number,shine?:number,gloss?:number,bump?:number
  edge?:number,edgePower?:number
  /** Nachgeben der Spitzen: verschiebt bereits bewegte Punkte. */
  sway?:(p:V3)=>V3
  /** Grundhelligkeit gegen reines Schwarz im Schatten. */
  lift?:number
  /** Adern: leuchtende Linien aus der Rauschtextur. */
  vein?:{color:number,scale:number,width?:number,speed?:number}
  side?:T.Side
}
/** Haut mit Reglern: `power` Glut, `flash` Treffer, `fade` 0..1 löst auf, `vein` Adern, `tone` färbt alles. */
export function hide(o:Hide={}) {
  const {grain=.5,shine=.2,gloss=40,bump=.4,edge=0x9fd8ff,edgePower=.6,lift=.05}=o
  const power=uniform(1),flash=uniform(0),fade=uniform(0),vein=uniform(0),tone=uniform(new T.Color(0xffffff)),burn=uniform(new T.Color(edge))
  const m=new T.MeshPhongNodeMaterial({side:o.side??T.DoubleSide,shininess:gloss})
  const wide=grainOf(grain),fine=grainOf(grain*4.3)
  const relief=wide.g.mul(.46).add(fine.g.mul(.4)).add(.36)
  const tint=vertexColor().rgb.mul(tone)
  const cut=wide.r.mul(.55).add(fine.r.mul(.45)).sub(fade.mul(1.16)).add(.08)
  m.colorNode=Fn(()=>{
    If(fade.greaterThan(.001).and(cut.lessThan(.12)),()=>{Discard()})
    return tint.mul(relief)
  })()
  m.specularNode=vec3(shine).mul(fine.g.mul(.9).add(.2))
  m.normalNode=normalView.add(vec3(fine.b.sub(.5),fine.a.sub(.5),0).mul(bump)).normalize()
  const light=uniform(new T.Color(edge))
  let glow:V3=vertexColor().rgb.mul(heat()).mul(power)
    .add(light.mul(rim(3.2)).mul(dot(normalWorld,sun).mul(.5).add(.55).saturate()).mul(edgePower))
    .add(tint.mul(lift)).add(vec3(1.5,1.2,.95).mul(flash).mul(rim(1.2).add(.22)))
  // Glühende Kante, wo sich der Körper auflöst.
  glow=glow.add(burn.mul(fall(.12,.2,cut)).mul(fade.greaterThan(.001).select(float(3.2),float(0))))
  if(o.vein) {
    const {color,scale,width=.06,speed=.02}=o.vein
    const n=grainOf(scale),crack=n.r.sub(.5).abs()
    const line=fall(0,width,crack).mul(sin(n.g.mul(22).sub(clock.mul(speed*130))).mul(.35).add(.75))
    glow=glow.add(uniform(new T.Color(color)).mul(line).mul(vein).mul(2.4))
  }
  m.emissiveNode=glow
  if(o.sway) {
    // positionLocal ist hier schon vom Skelett bewegt.
    m.positionNode=o.sway(positionLocal)
  }
  return {material:m,power,flash,fade,vein,tone,burn}
}
export type Skinned=ReturnType<typeof hide>

/** Durchscheinender Geist: Nachbilder, Hüter im Finale, Erscheinungen. */
export function ghost(color:number,strength=1) {
  const show=uniform(strength),tint=uniform(new T.Color(color)),tear=uniform(0)
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,fog:false})
  const n=sample(positionWorld.xy.mul(.12).add(vec2(clock.mul(.03),clock.mul(-.06)))).g
  const edge=rim(1.7)
  m.colorNode=tint.mul(edge.mul(1.5).add(.1).add(heat().mul(.6))).mul(n.mul(.8).add(.45)).mul(show)
    .mul(rise(0,.2,n.sub(tear)))
  return {material:m,show,tint,tear}
}

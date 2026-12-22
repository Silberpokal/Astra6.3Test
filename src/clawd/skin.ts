import * as T from 'three/webgpu'
import { abs, atan, attribute, cameraPosition, dot, float, interleavedGradientNoise, length, max, min, mix, normalGeometry, normalWorld, positionGeometry,
  positionWorld, screenCoordinate, smoothstep, step, vec2, vec3 } from 'three/tsl'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { tau } from '../geometry'
import { clock, cloudLight, sample, sun } from '../weather'
import type { Body } from './body'

// Clawds Gestalt. Alle Maße in „Pixeln“ des Vorbilds: Körper 6 × 4, Augen ½ × 1, Arme 1 × 1, vier Beine ½ × 1.
// Die Augen sind keine eigenen Teile, sondern gerechnete Formen in der Vorderseite: immer scharf, weich verformbar.

/** Ein Pixel in Metern. */
export const px=.11
export const dims={w:6*px,h:4*px,d:3.7*px,leg:px,/** Beine stecken ein Stück im Körper. */sunk:.4*px}

type F=T.Node<'float'>
type V=T.Node<'vec2'>
const seat=attribute<'vec4'>('seat','vec4')

const paint=(hex:number)=>{const c=new T.Color(hex);return vec3(c.r,c.g,c.b)}
function segment(p:V,a:[number,number],b:[number,number]):F {
  const start=vec2(...a),run=vec2(b[0]-a[0],b[1]-a[1]),q=p.sub(start)
  return length(q.sub(run.mul(dot(q,run).div(run.x.mul(run.x).add(run.y.mul(run.y))).clamp(0,1))))
}

/** Augen und Wangen: Deckung, Farbe, Glanz. */
function face() {
  const lids=attribute<'vec4'>('lids','vec4'),form=attribute<'vec4'>('form','vec4'),gaze=attribute<'vec4'>('gaze','vec4')
  const p=positionGeometry.xy.div(px),dx=p.x.sub(gaze.x),right=step(0,dx),out=abs(dx).sub(1.75)
  const open=mix(lids.x,lids.y,right).max(0),shut=open.oneMinus().clamp(0,1),y=p.y.sub(2.5).sub(gaze.y).sub(shut.mul(.16))
  const hx=gaze.z.mul(.27).mul(shut.mul(.75).add(1)),hy=gaze.z.mul(.52).mul(open.max(1))
  const r=.075,bx=abs(out).sub(hx).add(r),by=abs(y).sub(hy).add(r)
  const box=length(vec2(bx.max(0),by.max(0))).add(max(bx,by).min(0)).sub(r)
  // Lider: oben eine schräge Kante, unten hebt sich die Wange. Ganz zu bleibt ein Strich.
  const top=hy.mul(open.min(1).mul(2).sub(1)).add(lids.w.mul(out).mul(1.5)).sub(abs(lids.w).mul(.13)).max(hy.negate().add(.17))
  const low=hy.negate().add(lids.z.mul(hy).mul(1.3))
  const block=max(max(box,y.sub(top)),low.sub(y))
  const q=vec2(out,y)
  const happy=segment(vec2(abs(out),y),[0,.24],[.48,-.24]).sub(.15)
  const pinch=segment(vec2(out,abs(y)),[-.36,0],[.36,.34]).sub(.115)
  const hp=vec2(abs(out),y.add(.55)).div(1.12),upper=length(hp.sub(vec2(.25,.75))).sub(.3536)
  const lift=hp.sub(vec2(0,1)),fold=hp.sub(max(hp.x.add(hp.y),0).mul(.5))
  const lower=min(dot(lift,lift),dot(fold,fold)).max(1e-6).sqrt().mul(hp.x.sub(hp.y).sign())
  const heart=mix(lower,upper,step(1,hp.x.add(hp.y))).mul(1.12)
  const far=length(q),coil=far.mul(3.1).sub(atan(q.y,q.x).div(tau)).sub(clock.mul(1.3)).fract().sub(.5).abs().sub(.23).div(3.1)
  const spiral=max(coil,far.sub(.6))
  const d=mix(mix(mix(mix(block,happy,form.x),pinch,form.w),heart,form.y),spiral,form.z).toVar()
  const soft=d.fwidth().clamp(.004,.2),front=step(.7,normalGeometry.z)
  const ink=smoothstep(soft.negate(),soft,d).oneMinus().mul(front)
  // Glanzpunkt: ein kleines Pixel, das zum Licht hin sitzt. Verschwindet mit dem Blick hinter dem Lid.
  const wide=form.x.add(form.y).add(form.z).add(form.w).oneMinus().clamp(0,1)
  const gx=abs(dx.sub(mix(-1.75,1.75,right)).add(.09)).sub(.085),gy=abs(y.sub(hy.mul(.5))).sub(.12)
  const glint=smoothstep(-.02,.02,max(gx,gy)).oneMinus().mul(ink).mul(wide).mul(smoothstep(.55,.85,open))
  const shade=smoothstep(0,.16,d).oneMinus().mul(front)
  const cheek=smoothstep(-.09,.09,max(abs(out.sub(.42)).sub(.36),abs(p.y.sub(1.62).sub(gaze.y.mul(.6))).sub(.17))).oneMinus().mul(front)
  return {ink,glint,shade,cheek:cheek.mul(gaze.w),love:form.y}
}

function material(eyes:boolean) {
  const m=new T.MeshPhongNodeMaterial({shininess:26})
  const p=positionGeometry,clay=sample(vec2(p.x.add(p.z.mul(.6)),p.y.add(p.z.mul(.35))).mul(1.7).add(seat.w))
  const fine=sample(vec2(p.x.sub(p.z),p.y.sub(p.z)).mul(7.3).add(seat.w))
  const skin=paint(0xd77557),hot=paint(0xe2492f)
  const n=normalGeometry,flat=max(max(abs(n.x),abs(n.y)),abs(n.z))
  // Kanten wie an gebranntem, blank gegriffenem Ton: eine Spur heller. Unten sammelt sich Schatten.
  const worn=smoothstep(.99,.8,flat).mul(.1)
  const deep=eyes?smoothstep(-.05,.13,p.y).mul(.26).add(.74):float(.95)
  const tone=clay.g.mul(.13).add(fine.r.mul(.09)).add(.66).add(worn).mul(deep).mul(seat.x)
  const view=cameraPosition.sub(positionWorld).normalize(),rim=dot(view,normalWorld).abs().oneMinus().pow(3)
  let color:T.Node<'vec3'>=mix(skin,hot,seat.z.mul(.45)).mul(tone),gloss:T.Node<'vec3'>=vec3(.05,.035,.026)
  let own:T.Node<'vec3'>=color.mul(.085)
  if(eyes) {
    const f=face(),dark=mix(vec3(.011,.007,.006),vec3(.86,.035,.1),f.love)
    color=mix(color,paint(0xf2626c),f.cheek.mul(.72))
    color=mix(color.mul(f.shade.mul(.3).oneMinus()),dark,f.ink)
    gloss=mix(gloss,vec3(.018),f.ink)
    own=mix(own,dark.mul(f.love.mul(.5)),f.ink).add(vec3(.92,.86,.78).mul(f.glint))
  }
  m.colorNode=color.mul(cloudLight)
  m.specularNode=gloss
  m.emissiveNode=own.add(vec3(1,.56,.27).mul(rim).mul(dot(normalWorld,sun).add(.35).saturate()).mul(.36))
  m.maskNode=seat.y.greaterThan(interleavedGradientNoise(screenCoordinate.xy).mul(.98))
  return m
}

function block(w:number,h:number,d:number,r:number,x=0,y=0,z=0) {
  const g=new RoundedBoxGeometry(w,h,d,3,r)
  g.translate(x,y,z)
  g.deleteAttribute('uv')
  return g
}
let shared:{body:T.Material,limb:T.Material}|undefined
const skins=()=>shared??={body:material(true),limb:material(false)}

/** Zeichenvorrat für alle Clawds, große wie kleine: drei Zeichenvorgänge, Plätze werden jedes Bild neu vergeben. */
export function troupe(scene:T.Scene,limit:number) {
  const {body:coat,limb}=skins()
  const shapes=[
    {g:block(dims.w,dims.h,dims.d,.032,0,dims.h/2,0),n:1,m:coat},
    // Der Arm beginnt im Körper und ragt genau einen Pixel heraus.
    {g:block(1.5*px,1.02*px,1.25*px,.026,.25*px,0,0),n:2,m:limb},
    {g:block(.62*px,dims.leg+dims.sunk,.72*px,.017,0,(dims.leg+dims.sunk)/2,0),n:4,m:limb}
  ]
  const buffer=(n:number)=>new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage)
  const meshes=shapes.map(({g,n,m})=>{
    const mesh=new T.InstancedMesh(g,m,limit*n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=true
    mesh.count=0
    mesh.visible=false
    g.setAttribute('seat',buffer(limit*n))
    scene.add(mesh)
    return mesh
  })
  const seats=shapes.map(s=>s.g.getAttribute('seat') as T.InstancedBufferAttribute)
  const lids=buffer(limit),form=buffer(limit),gaze=buffer(limit)
  shapes[0].g.setAttribute('lids',lids)
  shapes[0].g.setAttribute('form',form)
  shapes[0].g.setAttribute('gaze',gaze)
  let count=0
  return {meshes,
    begin(){count=0},
    add(b:Body) {
      if(count>=limit || b.presence<=.01) return
      const i=count++,f=b.now
      meshes[0].setMatrixAt(i,b.matrix)
      for(let k=0;k<2;k++) meshes[1].setMatrixAt(i*2+k,b.arms[k])
      for(let k=0;k<4;k++) meshes[2].setMatrixAt(i*4+k,b.legs[k])
      shapes.forEach(({n},j)=>{for(let k=0;k<n;k++) seats[j].setXYZW(i*n+k,b.tone,b.presence,f.flush,b.seed)})
      lids.setXYZW(i,b.lid*f.open*(1-f.wink),b.lid*f.open,f.squeeze,f.slant)
      form.setXYZW(i,f.happy,f.heart,f.spiral,f.pinch)
      gaze.setXYZW(i,f.gx,f.gy,f.eye,f.blush)
    },
    flush() {
      meshes.forEach((mesh,j)=>{
        mesh.count=count*shapes[j].n
        mesh.visible=count>0
        if(count) {mesh.instanceMatrix.needsUpdate=true;seats[j].needsUpdate=true}
      })
      if(count) lids.needsUpdate=form.needsUpdate=gaze.needsUpdate=true
    }}
}
export type Troupe=ReturnType<typeof troupe>

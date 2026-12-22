import * as T from 'three/webgpu'
import type { Motion, Strike } from './arms'
import type { PoseName } from './contracts'
import { clamp, mix, smooth, tau } from './geometry'

// Namis Körper als flache Zahlenreihe. Laufen, Springen, Kampf und Szenen schreiben alle dieselben Kanäle,
// deshalb lässt sich jede Bewegung mit jeder anderen überblenden. Die Füße sind Zielpunkte: Wandert das
// Becken, rechnet `puppet` Hüfte und Knie aus und die Sohle bleibt stehen.
//
// Vorzeichen: vorwärts, aufwärts und nach außen sind positiv. Neigung > 0 = vornüber, Drehung > 0 = nach links.
const core=['spin','turn','lean','ox','oy','oz','px','py','pz','pp','pw','pr','tp','tw','tr','hp','hw','hr'] as const
const limb=['ax','ay','az','el','wr','fx','fy','fz','toe','out','knee','bx','by','bz'] as const
type Core=typeof core[number]
type Limb=typeof limb[number]
type Parts=Partial<Record<Limb,number>>
/** B gilt für beide Seiten, L und R ergänzen. */
export type Key=Partial<Record<Core,number>> & {B?:Parts,L?:Parts,R?:Parts}
export type Figure=Float32Array
const index=<K extends string>(names:readonly K[])=>Object.fromEntries(names.map((n,i)=>[n,i])) as Record<K,number>
export const C=index(core),P=index(limb)
const left=core.length,right=left+limb.length,size=right+limb.length
export const side=(s:number)=>s<0?left:right

const still:Parts={ax:.04,ay:0,az:.17,el:.24,wr:.25,fx:.115,fy:0,fz:0,toe:0,out:.16,knee:.12,bx:.2,by:-.62,bz:.76}
function write(out:Figure,key:Key) {
  for(const [name,value] of Object.entries(key)) {
    if(typeof value==='number') out[C[name as Core]]=value
    else for(const l of name==='B'?[left,right]:name==='L'?[left]:[right])
      for(const part of Object.keys(value) as Limb[]) out[l+P[part]]=value[part]!
  }
  return out
}
const order=(key:Key):Key=>({...key,B:undefined,L:undefined,R:undefined})
export function figure(...keys:Key[]):Figure {
  const out=new Float32Array(size)
  for(const key of [{B:still},...keys]) {
    write(out,clean(order(key)))
    if(key.B) write(out,{B:key.B})
    if(key.L) write(out,{L:key.L})
    if(key.R) write(out,{R:key.R})
  }
  return out
}
function clean(key:Key) {
  for(const name of ['B','L','R'] as const) delete key[name]
  return key
}
export const rest=figure()
export function blend(out:Figure,to:Figure,w:number,from=0,until=size) {
  if(w>0) for(let i=from;i<until;i++) out[i]+=(to[i]-out[i])*w
  return out
}
/** Nur Becken, Beine oder Arme überblenden. */
export function legs(out:Figure,to:Figure,w:number) {
  for(const l of [left,right]) blend(out,to,w,l+P.fx,l+P.bx)
}
export function arms(out:Figure,to:Figure,w:number) {
  for(const l of [left,right]) {
    blend(out,to,w,l,l+P.fx)
    blend(out,to,w,l+P.bx,l+limb.length)
  }
}
const odd=[C.turn,C.lean,C.ox,C.px,C.pw,C.pr,C.tw,C.tr,C.hw,C.hr]
export function mirror(f:Figure):Figure {
  const out=f.slice()
  for(const i of odd) out[i]*=-1
  out.set(f.subarray(left,right),right)
  out.set(f.subarray(right),left)
  return out
}

// Weiche Kurve durch Stützpunkte, ohne über sie hinauszuschießen.
function track(times:readonly number[],rows:readonly ArrayLike<number>[],loop=false) {
  const n=times.length,width=rows[0].length
  const slopes=rows.map(()=>new Float32Array(width))
  for(let k=0;k<n;k++) {
    if(!loop && (k===0 || k===n-1)) continue
    const a=k===0?n-2:k-1,b=k===n-1?1:k+1
    const h=k===0?times[n-1]-times[n-2]:times[k]-times[a],g=k===n-1?times[1]-times[0]:times[b]-times[k]
    for(let i=0;i<width;i++) {
      const d=(rows[k][i]-rows[a][i])/h,e=(rows[b][i]-rows[k][i])/g
      if(d*e>0) slopes[k][i]=3*(h+g)/((2*g+h)/d+(g+2*h)/e)
    }
  }
  return (t:number,out:{[i:number]:number})=>{
    let k=0
    while(k<n-2 && t>=times[k+1]) k++
    const h=times[k+1]-times[k],u=clamp((t-times[k])/h,0,1),v=u*u,w=v*u
    const a=rows[k],b=rows[k+1],c=slopes[k],d=slopes[k+1]
    for(let i=0;i<width;i++) out[i]=(2*w-3*v+1)*a[i]+(w-2*v+u)*h*c[i]+(3*v-2*w)*b[i]+(w-v)*h*d[i]
  }
}
type Frame=readonly [number,Key]
type Clip=(t:number,out:{[i:number]:number})=>void
const clip=(base:Key,frames:readonly Frame[],loop=false):Clip=>
  track(frames.map(f=>f[0]),frames.map(f=>figure(base,f[1])),loop)
/** Erste Hälfte rechts, zweite Hälfte dasselbe gespiegelt. */
function twice(base:Key,frames:readonly Frame[]):Clip {
  const rows=frames.map(f=>figure(base,f[1]))
  return track([...frames.map(f=>f[0]/2),...frames.slice(1).map(f=>.5+f[0]/2)],
    [...rows,...rows.slice(1).map(mirror)],true)
}

// Zweigelenk-Arm: die Hand an einen Punkt im Rumpf (Ursprung Hüfte, −z vorn) führen, Ellbogen nach unten außen.
const upper=.21,fore=.318,span=.223
const a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3(),e=new T.Vector3()
function solve(s:number,x:number,y:number,z:number,high:number) {
  d.set(x-span*s,y-.424,z)
  const l=clamp(d.length(),.14,upper+fore-.002)
  d.normalize()
  a.set(s*(.55+.5*high),-1+1.5*high,.35)
  a.addScaledVector(d,-a.dot(d)).normalize()
  const c=(upper*upper+l*l-fore*fore)/(2*upper*l),q=Math.sqrt(Math.max(0,1-c*c))
  b.copy(d).multiplyScalar(c).addScaledVector(a,q) // Richtung des Oberarms
  e.copy(d).multiplyScalar(l).addScaledVector(b,-upper).normalize() // Richtung des Unterarms
  const ax=Math.acos(clamp(-b.y,-1,1)),yaw=Math.atan2(-b.x,-b.z),el=Math.acos(clamp(b.dot(e),-1,1))
  // Unterarm in die Achsen des Oberarms drehen.
  const cy=Math.cos(yaw),sy=Math.sin(yaw),u=e.x*cy-e.z*sy,w=e.x*sy+e.z*cy
  const cx=Math.cos(ax),sx=Math.sin(ax),v=-e.y*sx+w*cx
  return {ax,ay:s*yaw,az:0,el,wr:el<.05?0:Math.atan2(-s*u,-v)}
}
function grip(x:number,y:number,z:number):Parts {return solve(x<.09?1:-1,x<.09?x:x-.2,y,z,0)}

const horse:Key={py:-.2,pz:-.03,B:{fx:.31,out:.42,knee:.5}}
const chamber:Parts={ax:-.5,ay:.1,az:.12,el:2.05,wr:.1}
const plank:Parts={ax:1.5,ay:.2,az:0,el:.06,wr:.2}
const cover:Parts={ax:.9,ay:.35,az:.12,el:1.95,wr:.35}
const balance=figure({px:.1,py:-.05,tp:.03,B:{ax:.06,az:1.5,el:.12,wr:.1},
  R:{fx:.02,out:.1},L:{fx:.1,fz:.24,fy:.42,toe:-.75,out:.1,knee:.35}})

const clips:Record<Exclude<PoseName,'balance'|'streicheln'|'schlachten'>,Clip>={
  kneel:clip({py:-.315,pz:.02,tp:.1,hp:.3,
    L:{fx:.15,fz:.33,ax:.75,ay:.15,az:.14,el:.5,wr:.4},R:{fx:.12,fz:-.29,fy:-.02,toe:-2.1,out:.05,knee:.08,ax:.2,az:.2,el:.5,wr:.4}},[
    [0,{}],[.5,{tp:.075,hp:.27,py:-.31}],[1,{}]],true),
  meditate:clip({py:-.625,pz:-.06,tp:.03,hp:.1,
    B:{fz:.2,fy:-.035,toe:-.35,out:1.3,ax:.34,ay:.42,az:.1,el:1.12,wr:.95},
    R:{fx:-.1,knee:1.36},L:{fx:-.06,fz:.3,knee:1.4}},[
    [0,{}],[.42,{tp:-.025,hp:.06,py:-.618,B:{az:.15}}],[1,{}]],true),
  punch:twice(horse,[
    [0,{tw:-.12,R:chamber,L:{...plank,ax:1.34,el:.34}}],
    [.28,{py:-.235,tw:-.42,pw:-.1,tp:-.03,hw:.4,R:{...chamber,ax:-.72,el:2.2},L:{...plank,ax:1.42}}],
    [.5,{py:-.245,pz:.07,tw:.62,pw:.2,tp:.13,hw:-.55,hp:-.06,R:{...plank,ay:.32,el:0},L:{...chamber,ax:-.66}}],
    [.66,{py:-.225,pz:.05,tw:.5,pw:.14,tp:.1,hw:-.45,R:{...plank,ay:.28,el:.06},L:chamber}],
    [1,{tw:.12,R:{...plank,ax:1.34,el:.34},L:chamber}]]),
  kick:twice({py:-.07,tp:.02,B:{...cover,fx:.17,out:.35,knee:.2}},[
    [0,{L:{fz:.12},R:{fz:-.12}}],
    [.26,{px:-.1,py:-.04,tp:-.06,pw:.15,L:{fz:.02,fx:.06},R:{fx:.1,fz:.14,fy:.46,toe:-.5,knee:.2,ax:.4}}],
    [.5,{px:-.1,py:.0,oy:.02,pp:-.3,tp:-.3,pw:.45,tw:-.5,hp:.4,hw:.1,L:{fx:.05,out:.7,ax:1.15},
      R:{fx:-.06,fz:.66,fy:.84,toe:1.1,knee:.05,ax:-.7,az:.5,el:.6}}],
    [.66,{px:-.1,py:-.03,pp:-.1,tp:-.12,pw:.3,tw:-.25,hp:.15,L:{fx:.05,out:.5},R:{fx:.08,fz:.2,fy:.5,toe:-.2,ax:.1,el:1.6}}],
    [1,{L:{fz:-.12},R:{fz:.12}}]]),
  squat:clip({B:{fx:.26,out:.42,knee:.42,ax:.82,ay:.2,az:.1,el:1.72,wr:.25}},[
    [0,{tp:-.06,hp:.04}],
    [.18,{py:-.12,pz:-.06,tp:.14,hp:-.06}],
    [.5,{py:-.43,pz:-.17,tp:.46,pp:.12,hp:-.42,B:{ax:.5,el:1.5}}],
    [.6,{py:-.4,pz:-.16,tp:.46,pp:.12,hp:-.42,B:{ax:.5,el:1.52}}],
    [.86,{py:-.07,pz:-.03,tp:.08,hp:-.02}],
    [1,{tp:-.06,hp:.04}]],true),
  // Hochziehen an einer Kante: hängen, über die Kante drücken, Knie auflegen, aufstehen.
  pull:clip({},[
    [0,{tp:.04,hp:-.5,B:{ax:2.95,az:.1,el:.12,wr:.1,fz:-.04,fy:.02,toe:-.7},R:{fz:.08,fy:.1}}],
    [.3,{tp:.16,hp:-.35,B:{ax:1.9,az:.3,el:1.95,wr:.2,fz:-.02,fy:.08,toe:-.7},R:{fz:.2,fy:.3,toe:-.2}}],
    [.56,{tp:.62,pp:.2,py:-.14,hp:-.3,B:{ax:-.05,az:.34,el:.35,fz:-.22,fy:.08,toe:-.8},R:{fx:.2,fz:.22,fy:.14,toe:0,knee:.5}}],
    [.8,{tp:.4,py:-.3,hp:-.15,B:{ax:.2,az:.24,el:.3},L:{fz:-.24,toe:-.9},R:{fz:.2}}],
    [1,{tp:.04,py:-.03}]]),
  swing:clip({py:-.06,B:{fx:.17,out:.25}},[
    [0,{tp:.06,L:{...grip(.13,.14,-.4),fz:-.2},R:{...grip(.02,.2,-.4),fz:.22,by:.72,bz:.7,bx:-.1}}],
    [.26,{py:-.03,tp:-.1,tw:-.1,hp:.08,L:{...grip(.1,.54,-.36),fz:-.14},R:{...grip(.03,.6,-.37),fz:.12,fy:.02,by:.5,bz:-.85,bx:.1}}],
    [.45,{py:-.02,tp:-.2,pp:-.06,tw:-.14,hp:.14,L:{...grip(.1,.64,-.34),fz:-.12},R:{...grip(.04,.71,-.33),fz:.1,fy:.1,toe:.1,by:-.1,bz:-1,bx:.12}}],
    [.54,{py:-.16,pz:.1,tp:.22,tw:.06,hp:-.14,L:{...grip(.1,.2,-.4),fz:-.3,toe:-.5},R:{...grip(.02,.26,-.46),fz:.42,by:.3,bz:.95,bx:0}}],
    [.6,{py:-.19,pz:.11,tp:.36,tw:.1,hp:-.22,L:{...grip(.1,-.06,-.33),fz:-.32,toe:-.5},R:{...grip(.03,-.02,-.4),fz:.42,by:-.5,bz:.86,bx:0}}],
    [.76,{py:-.17,pz:.09,tp:.3,tw:.08,hp:-.2,L:{...grip(.1,-.04,-.33),fz:-.3,toe:-.4},R:{...grip(.03,0,-.4),fz:.4,by:-.4,bz:.9,bx:0}}],
    [1,{tp:.06,L:{...grip(.13,.14,-.4),fz:-.2},R:{...grip(.02,.2,-.4),fz:.22,by:.72,bz:.7,bx:-.1}}]],true),
  block:twice(horse,[
    [0,{tw:-.08,R:chamber,L:{ax:1.3,ay:.1,az:.24,el:1.5,wr:-.1}}],
    [.28,{py:-.215,tw:.34,hw:-.2,R:{ax:.7,ay:.75,az:0,el:1.7,wr:.5},L:{ax:1.1,ay:.35,az:.2,el:1.5,wr:.2}}],
    [.5,{py:-.24,tw:-.28,hw:.2,tp:.04,R:{ax:1.32,ay:-.1,az:.34,el:1.52,wr:-.15},L:chamber}],
    [.68,{py:-.23,tw:-.24,hw:.18,tp:.03,R:{ax:1.3,ay:-.06,az:.32,el:1.5,wr:-.12},L:chamber}],
    [1,{tw:.08,R:{ax:1.3,ay:.1,az:.24,el:1.5,wr:-.1},L:chamber}]]),
  sit:clip({py:-.635,pz:-.12,tp:-.16,hp:.14,
    L:{fx:.13,fz:.34,knee:.3,ax:1.0,ay:.1,az:.1,el:.55,wr:.3},R:{fx:.2,fz:.5,knee:.55,out:.5,ax:-.5,az:.32,el:.14}},[
    [0,{}],[.5,{tp:-.13,hp:.1,hw:.08}],[1,{}]],true),
  point:clip({py:-.02,tw:.22,pw:.06,hw:-.2,tp:.05,L:{fz:-.1,ax:-.12,az:.24,el:.5},R:{fz:.14,...plank,ax:1.56,ay:.2,el:.03}},[
    [0,{}],[.5,{tp:.035,R:{ax:1.6}}],[1,{}]],true),
  mourn:clip({py:-.03,tp:.2,hp:.5,B:{ax:.5,ay:.5,az:.04,el:1.25,wr:.75,fx:.085,out:.06}},[
    [0,{}],[.3,{tp:.24,hp:.55,py:-.04}],[.42,{tp:.225,hp:.53}],[.54,{tp:.25,hp:.56,py:-.045}],[1,{}]],true),
  cheer:clip({},[
    [0,{py:-.16,tp:.22,hp:-.1,B:{ax:-.3,az:.35,el:.7,fx:.16,knee:.3}}],
    [.24,{py:.02,oy:.12,tp:-.06,hp:-.22,B:{ax:2.5,az:.72,el:.3,toe:-.8},L:{fy:.1,fz:-.1}}],
    [.4,{oy:.3,tp:-.14,hp:-.3,B:{ax:2.6,az:.86,el:.1,toe:-.7},L:{fy:.22,fz:-.2},R:{fy:.3,fz:.12}}],
    [.6,{py:-.03,oy:0,tp:-.02,hp:-.2,B:{ax:2.4,az:.74,el:.5}}],
    [.76,{py:-.11,tp:.08,hp:-.2,B:{ax:2.1,az:.4,el:1.5,knee:.25}}],
    [1,{py:-.16,tp:.22,hp:-.1,B:{ax:-.3,az:.35,el:.7,fx:.16,knee:.3}}]],true),
  // Stolpern, einknicken, auf den Rücken sinken. Die Hutkrempe trägt am Ende den Kopf.
  fall:clip({},[
    [0,{tp:-.1,hp:-.1,B:{ax:.4,az:.6,el:.5}}],
    [.22,{tp:.28,tw:.3,px:.05,py:-.14,hp:.3,L:{fz:-.28,toe:-.5,ax:-.3,az:.7},R:{fz:.2,ax:.9,az:.5,el:1}}],
    [.46,{spin:-.2,oz:-.1,tp:.3,tw:.12,py:-.42,pz:-.16,hp:.36,L:{fz:.1,ax:-.5,az:.6,el:.3},R:{fz:.3,ax:.2,az:.6,el:.8}}],
    [.66,{spin:-.75,oy:-.52,oz:-.34,tp:.36,hp:.6,B:{fz:.2,fy:.16,ax:-.1,az:.9,el:.5,knee:.3}}],
    [.8,{spin:-1.36,oy:-.63,oz:-.46,tp:.16,hp:.66,B:{ax:.4,az:1.2,el:.5,knee:.35},L:{fz:.16,fy:.2},R:{fz:.05,fy:.04}}],
    [.88,{spin:-1.3,oy:-.62,oz:-.46,tp:.2,hp:.72,B:{ax:.3,az:1.2,el:.4,knee:.35},L:{fz:.18,fy:.24},R:{fz:.05,fy:.04}}],
    [1,{spin:-1.36,oy:-.64,oz:-.46,tp:.12,hp:.62,hw:.3,B:{ax:.2,az:1.25,el:.5,knee:.4},L:{fz:.17,fy:.22},R:{fz:.04,fy:.03,out:.5}}]])
}
/** Treffmomente im Zyklus, damit Pfosten, Funken und Ton dazu passen. */
export const beats:Partial<Record<PoseName,readonly number[]>>={punch:[.25,.75],kick:[.25,.75],block:[.25,.75],swing:[.54],squat:[.5]}

export function pose(name:PoseName,beat:number,out:Figure,high=.6) {
  if(name==='streicheln') {stroke(out,beat-Math.floor(beat),high);return}
  if(name==='schlachten') {slaughter(out,clamp(beat,0,1),high);return}
  if(name!=='balance') {clips[name](beat>1 || beat<0?beat-Math.floor(beat):beat,out);return}
  // Nami kippt um den Standfuß, nicht um die Hüfte, und rudert mit den Armen dagegen.
  const k=1-2*clamp(beat,0,1),a=.27*k
  out.set(balance)
  out[C.lean]=a
  out[C.ox]=-Math.sin(a)*.78
  out[C.oy]=(Math.cos(a)-1)*.78
  out[C.tr]=-a*1.5
  out[C.hr]=-a*.3
  out[C.pr]=a*.35
  for(const s of [-1,1]) {
    out[side(s)+P.az]+=-s*k*.62
    out[side(s)+P.ax]+=Math.abs(k)*.2
  }
  out[left+P.fx]+=.22*Math.abs(k)
  out[left+P.fz]-=.1*Math.abs(k)
}

function reach(out:Figure,s:number,x:number,y:number,z:number,high=0) {
  const l=side(s),arm=solve(s,x,y,z,high)
  out[l+P.ax]=arm.ax;out[l+P.ay]=arm.ay;out[l+P.az]=0;out[l+P.el]=arm.el
  // Der Winkel darf sich beim Überblenden nicht auf die lange Seite drehen.
  out[l+P.wr]=arm.wr
}
function blade(out:Figure,s:number,x:number,y:number,z:number) {
  const l=side(s),n=1/Math.max(.001,Math.hypot(x,y,z))
  out[l+P.bx]=s*x*n;out[l+P.by]=y*n;out[l+P.bz]=-z*n
}

/** Länge eines Doppelschritts, Anteil der Standphase und Weg des stehenden Fußes. */
export function cadence(speed:number) {
  const length=.6+.5*Math.min(speed,5)+.33*Math.max(0,speed-5)
  const travel=mix(.34,.8,smooth(speed,.3,2))+.14*smooth(speed,5,9)
  return {length,travel,share:clamp(travel/length,.2,.64)}
}
/** Gehen, Laufen, Rennen. `cycle` läuft mit dem Weg, deshalb rutscht der Fuß nicht. */
export function gait(out:Figure,cycle:number,speed:number,forward:number,across:number) {
  const {length,travel,share}=cadence(speed)
  const run=smooth(speed,2,4.8),sprint=smooth(speed,5.6,8.8),ahead=Math.max(0,forward)
  out.set(rest)
  const slope=-Math.min(travel*.95,length*(1-share)*.42)
  for(const s of [-1,1]) {
    const l=side(s),f=cycle+(s<0?.5:0),phase=f-Math.floor(f)
    let along:number,lift=0,toe:number
    if(phase<share) {
      const u=phase/share
      along=travel*(.5-u)
      toe=.26*(1-smooth(u,0,.2))*ahead-mix(.62,.86,run)*smooth(u,.5,1)*ahead
    } else {
      const u=(phase-share)/(1-share),v=u*u,w=v*u
      along=travel*(3*v-2*w-.5)+slope*(2*w-3*v+u)
      lift=mix(.1,.31+.13*sprint,run*(.35+.65*ahead))*Math.sin(Math.PI*u**.78)
      toe=mix(-.86,.26,smooth(u,.3,.95))*ahead-.2*(1-ahead)*Math.sin(Math.PI*u)
    }
    const shift=.05*run*ahead
    out[l+P.fx]=mix(.11,.075,run)+s*across*along
    out[l+P.fz]=along*forward-shift
    out[l+P.fy]=lift
    out[l+P.toe]=toe
    out[l+P.out]=mix(.14,.05,run)
    // Arme gegen die Beine, beim Rennen mit engem Ellbogen.
    const beat=Math.cos(tau*(phase-.04))*(.25+.75*Math.abs(forward))
    out[l+P.ax]=mix(.05,.1+.04*sprint,run)-beat*mix(.42,.86+.2*sprint,run)
    out[l+P.el]=mix(.3,1.42+.16*sprint,run)-beat*mix(.12,.3,run)
    out[l+P.az]=mix(.15,.2,run)
    out[l+P.ay]=mix(0,.2,run)*(beat<0?-beat:.25)
    out[l+P.wr]=.25
  }
  const turn=Math.cos(tau*cycle),bounce=Math.cos(2*tau*(cycle-share/2))
  out[C.pw]=.15*turn*forward
  out[C.tw]=-mix(.24,.36,run)*turn*forward
  out[C.hw]=.14*turn*forward
  out[C.py]=mix(-.022,-.045-.02*sprint,run)+bounce*mix(.016,-.036,run)
  out[C.pr]=mix(.05,.035,run)*Math.sin(tau*(cycle-share/2)+Math.PI/2)-.06*across
  out[C.px]=mix(.024,.012,run)*Math.cos(tau*(cycle-share/2))
  out[C.tp]=mix(.05,.16+.13*sprint,run)*forward
  out[C.tr]=-.1*across*run
  out[C.hp]=-out[C.tp]*.62
  out[C.hr]=-out[C.tr]*.5
}

/** Stehen: Gewicht wandert, Brust atmet, ab und zu ein Blick. */
export function idle(out:Figure,t:number) {
  const sway=Math.sin(t*.53)+.4*Math.sin(t*.31),breath=Math.sin(t*1.9)
  out.set(rest)
  out[C.px]=.021*sway
  out[C.pr]=-.022*sway
  out[C.tr]=.026*sway
  out[C.py]=-.014-.005*Math.abs(sway)
  out[C.tp]=.012+.013*breath
  out[C.hp]=-.01*breath
  const glance=Math.sin(t*.37)+Math.sin(t*.23+1)
  out[C.hw]=.36*Math.sign(glance)*smooth(Math.abs(glance),.75,1.35)
  out[C.tw]=.1*out[C.hw]
  for(const s of [-1,1]) {
    const l=side(s)
    out[l+P.fz]=s*.035
    out[l+P.az]=.17+.018*breath
    out[l+P.ax]=.03+.02*Math.sin(t*.9+s)
  }
}

const spring=figure({py:.01,tp:.04,tw:.16,hp:-.18,
  L:{fx:.1,fz:.24,fy:.36,toe:-.2,ax:-.55,az:.5,el:.5},R:{fx:.1,fz:-.2,fy:-.03,toe:-1,ax:2.2,az:.35,el:.5,wr:.1}})
const springLeft=mirror(spring)
const apex=figure({tp:.13,hp:.04,B:{ax:.5,az:.9,el:.6,wr:0,toe:-.6,knee:.2},L:{fz:.16,fy:.34},R:{fz:-.08,fy:.25}})
const apexLeft=mirror(apex)
const drop=figure({tp:.1,hp:.2,B:{ax:.3,az:1.35,el:.42,wr:-.1,fx:.16,toe:-.35,knee:.2},L:{fz:.13,fy:.12},R:{fz:-.08,fy:.06}})
const plummet=figure({tp:.22,hp:.3,B:{ax:.1,az:2.05,el:.35,wr:-.2,fx:.24,toe:-.7,knee:.4},L:{fz:-.06,fy:.2},R:{fz:-.22,fy:.28}})
/** Sprungbogen aus der Steiggeschwindigkeit; `s` wählt das Schwungbein. */
export function airborne(out:Figure,rise:number,s:number,t:number) {
  const up=smooth(rise,1.5,6.5),down=smooth(-rise,1.5,8),deep=smooth(-rise,13,23)
  out.set(s<0?apex:apexLeft)
  blend(out,s<0?spring:springLeft,up)
  blend(out,drop,down)
  blend(out,plummet,deep)
  for(const q of [-1,1]) {
    const l=side(q)
    out[l+P.az]+=deep*.16*Math.sin(t*19+q)
    out[l+P.fz]+=deep*.05*Math.sin(t*15+q*2)
  }
}
const ball=figure({tp:.62,hp:.5,B:{ax:1.05,ay:.2,az:.2,el:1.5,wr:.4,fx:.1,fz:.17,fy:.4,toe:-.5,knee:.25}})
/** Rolle oder Überschlag. `low` zieht den Körper zum Boden. */
export function tumble(out:Figure,k:number,low:number) {
  const tuck=Math.sin(Math.PI*clamp(k,0,1))**.7
  blend(out,ball,tuck)
  out[C.spin]=tau*smooth(k,.02,.96)
  out[C.oy]-=low*.36*tuck
}
const heroic=figure({py:-.36,pz:.02,pw:.16,tp:.56,tw:.22,hp:-.34,hw:-.12,
  R:{fx:.16,fz:-.26,fy:-.01,toe:-1.1,out:.2,knee:.5,ax:.74,ay:.1,az:.12,el:.1,wr:.1},
  L:{fx:.22,fz:.24,out:.3,knee:.45,ax:-.95,az:.62,el:.22,wr:.1}})
/** Federn beim Aufkommen; `heavy` fängt den Sturz auf einem Knie und einer Hand ab. */
export function squash(out:Figure,amount:number,heavy:number) {
  const k=clamp(amount,-.25,1)
  out[C.py]-=.35*k
  out[C.pz]-=.06*k
  out[C.tp]+=.36*k
  out[C.hp]-=.22*k
  for(const s of [-1,1]) {
    const l=side(s)
    out[l+P.fx]+=.07*k
    out[l+P.knee]+=.35*k
    out[l+P.az]+=.45*k
    out[l+P.ax]-=.1*k
  }
  if(heavy>.01) blend(out,heroic,smooth(heavy,0,1))
}
const saddle=figure({oy:.45,tp:.12,hp:-.06,B:{fx:.5,fy:.17,fz:.1,out:.35,knee:.62,toe:.1,ax:.82,ay:.05,az:.16,el:.5,wr:.1}})
const glide=figure({oy:.4,oz:-.1,pp:.22,tp:.62,hp:-.74,B:{fx:.5,fy:.24,fz:-.2,out:.3,knee:.5,toe:-.5,ax:1.5,ay:.02,az:.12,el:.34,wr:.1}})
const hover=figure({oy:.47,tp:-.04,B:{fx:.5,fy:.15,fz:.14,out:.35,knee:.62,toe:.15,ax:.6,az:.26,el:.7,wr:.2}})
/** Sturzflug: flach an den Hals gedrückt. */
const swoopPose=figure({oy:.36,oz:.1,pp:.42,tp:.86,hp:-1.02,B:{fx:.47,fy:.3,fz:-.3,out:.24,knee:.42,toe:-.7,ax:1.75,ay:.05,az:.08,el:.5,wr:.1}})
/** Ruhiges Gleiten: Arme ausgebreitet, Gesicht in den Wind. */
const soarPose=figure({oy:.46,tp:-.1,hp:.12,B:{fx:.5,fy:.15,fz:.08,out:.35,knee:.6,toe:.1,ax:.1,ay:0,az:1.42,el:.14,wr:.1}})
export type Seat={bank:number,swoop:number,surge:number,free:number,beat:number,t:number}
/** Reiterin: wechselt mit Tempo und Lage, federt mit dem Flügelschlag und legt sich in die Kurve. */
export function ride(out:Figure,fast:number,climb:number,s?:Seat) {
  out.set(hover)
  blend(out,saddle,smooth(fast,.05,.35))
  blend(out,glide,smooth(fast,.4,1))
  if(s) {
    blend(out,soarPose,s.free)
    blend(out,swoopPose,Math.max(s.swoop,s.surge*.45))
    out[C.oy]-=.035*s.beat
    out[C.tp]+=.05*s.beat-.12*s.surge
    out[C.hp]-=.05*s.beat
    out[C.tr]+=.3*s.bank
    out[C.ox]-=.07*s.bank
    // Der Blick geht der Kurve voraus und bleibt waagerecht.
    out[C.hr]-=.42*s.bank
    out[C.hw]+=.5*s.bank
    out[C.tw]+=.16*s.bank
    for(const n of [-1,1]) out[side(n)+P.az]+=.12*Math.max(0,n*-s.bank)+s.free*.07*Math.sin(s.t*2.1+n)
  }
  out[C.tp]+=climb*.35
  out[C.hp]-=climb*.2
}

/** Wie eine Waffe gehalten wird: zweihändig, beidhändig getrennt, Bogen. */
const double=new Set([2,6,9]),dual=new Set([0,3,5,7])
/** Kampfstellung je Waffe. */
export function stance(out:Figure,style:number,t:number) {
  const breath=.012*Math.sin(t*2.7)
  out.set(rest)
  out[C.py]=-.085+breath
  out[C.tp]=.13
  out[C.hp]=-.1
  out[C.pw]=-.22
  out[C.tw]=-.16
  out[C.hw]=.34
  for(const s of [-1,1]) {
    const l=side(s)
    out[l+P.fx]=.17
    out[l+P.fz]=s<0?.2:-.21
    out[l+P.out]=s<0?.1:.6
    out[l+P.knee]=.22
  }
  const y=breath*1.4
  switch(style) {
    case 0:
      reach(out,-1,-.07,.46+y,-.36);reach(out,1,.1,.4+y,-.24)
      break
    case 2:case 6:
      reach(out,1,.2,.12+y,-.08);reach(out,-1,-.1,.28+y,-.36)
      for(const s of [-1,1]) blade(out,s,-.5,.28,-.8)
      break
    case 9:
      reach(out,1,.24,.06+y,.02);reach(out,-1,.06,.02+y,-.2)
      for(const s of [-1,1]) blade(out,s,.35,-.35,.87)
      break
    case 3:
      reach(out,-1,-.2,.2+y,-.34);reach(out,1,.28,.14+y,-.1)
      blade(out,-1,.2,.55,-.8);blade(out,1,.45,-.35,-.8)
      break
    case 5:
      reach(out,-1,-.12,.5+y,-.36);reach(out,1,.3,.16+y,.02)
      blade(out,-1,-.15,.86,-.5);blade(out,1,.75,.3,-.5)
      break
    case 7:
      reach(out,-1,-.14,.34+y,-.36);reach(out,1,.3,.3+y,-.08)
      blade(out,-1,0,-.9,-.4);blade(out,1,.3,-.9,-.2)
      break
    case 8:
      reach(out,-1,-.16,.2+y,-.42);reach(out,1,.06,.1+y,-.26)
      blade(out,-1,.25,.85,-.4);blade(out,1,0,0,-1)
      break
    default:
      reach(out,1,.13,.16+y,-.35);reach(out,-1,-.24,.12+y,-.02)
      blade(out,1,-.22,.62,-.75);blade(out,-1,0,.3,-1)
  }
}

// Ein Schlag ist ein Schwung q von −1 (ausgeholt) über 0 (Treffer) nach +1 (durchgezogen) und eine Streckung.
// Weitere Treffer desselben Schlags schwingen zurück, deshalb wechselt q dann die Richtung.
type Sweep={path:Clip,wind:number,last:number}
const sweeps=new WeakMap<Strike,Sweep>(),now=[0,0]
function sweep(S:Strike):Sweep {
  let found=sweeps.get(S)
  if(found) return found
  const hits=[S.contact,...S.more??[]],wind=S.contact*(S.motion==='thrust' || S.motion==='punch'?.56:.5)
  const times=[0,wind],rows=[[-.3,.4],[-1,.12]]
  let sign=1
  hits.forEach((hit,i)=>{
    times.push(hit);rows.push([0,1])
    const next=hits[i+1]
    times.push(next?(hit+next)/2:hit+(1-hit)*.3)
    rows.push([sign,next?.62:.86])
    sign=-sign
  })
  const last=hits[hits.length-1]
  times.push(1);rows.push([-sign*.5,.42])
  found={path:track(times,rows),wind,last}
  sweeps.set(S,found)
  return found
}
/** Treffer fühlen sich härter an, wenn der Körper ihn kurz vor dem Kontakt beschleunigt. */
function snap(q:number) {return q<0?-Math.pow(-q,.72):q}

const steps=[-1,1]
/** Schläge, deren Körperteil nicht aus `motion` hervorgeht. */
const tricks:Record<string,'knee'|'elbow'|'pommel'>={Knie:'knee',Ellbogen:'elbow',Griffstoß:'pommel'}
// Armkanäle ax, ay, az, el, wr: eingerollt an der Hüfte und mit dem Ellbogen voran.
const coiled=[-.45,.1,.3,2.1,.8],pointed=[1.52,.22,.06,2.3,1.4]
/** Ellbogen, Knie, Knauf und der Sturz mit der Spitze nach unten. `true` heißt: Arme stehen fertig. */
function special(out:Figure,S:Strike,k:number,style:number,ext:number,pull:number,hitting:number,wind:number,last:number,lead:number) {
  const trick=tricks[S.name]
  if(trick==='knee') {
    const l=side(lead),m=side(-lead),raise=smooth(k,wind*.5,S.contact)*(1-smooth(k,last+.16,last+.5))
    // Die Fäuste greifen erst nach vorn und reißen dann herunter, dem Knie entgegen.
    const grab=smooth(k,0,wind)*(1-smooth(k,wind,S.contact))
    for(const f of steps) reach(out,f,f*mix(.13,.09,grab),mix(.36,.5,grab),mix(-.2,-.46,grab))
    out[l+P.fx]=mix(.17,.08,raise);out[l+P.fy]=.52*raise;out[l+P.fz]=mix(-.2,.2,raise)
    out[l+P.toe]=mix(-.4,-.85,raise);out[l+P.knee]=.12
    out[m+P.fx]=.06;out[m+P.fy]=0;out[m+P.fz]=-.03;out[m+P.toe]=-.35*raise;out[m+P.out]=.45
    out[C.px]=-lead*.09*raise;out[C.pz]=.1*raise
    out[C.py]=-.12*(1-raise)+.03*raise
    out[C.pp]=-.3*raise;out[C.pw]=-lead*.25*raise
    out[C.tp]=mix(.16,.12,raise);out[C.tw]=lead*.12*raise;out[C.tr]=lead*.1*raise
    out[C.hp]=.04;out[C.hw]=0;out[C.hr]=0
    return true
  }
  if(trick==='elbow') {
    const l=side(lead),go=smooth(k,wind,S.contact)*(1-smooth(k,last+.24,1))
    for(let i=0;i<5;i++) out[l+i]=mix(coiled[i],pointed[i],go)
    reach(out,-lead,-lead*.1,mix(.36,.44,go),mix(-.34,-.2,go))
    out[C.py]=-.12-.08*hitting;out[C.pz]=-.07*pull+.16*go
    out[C.pw]=lead*(.42*go-.3*pull);out[C.tw]=lead*(.72*go-.5*pull)
    out[C.tp]=.1+.12*go;out[C.tr]=-lead*.1*go
    out[C.hw]=-(out[C.pw]+out[C.tw])*.9;out[C.hp]=-.08;out[C.hr]=0
    return true
  }
  if(trick==='pommel') {
    // Aus der Schweifhaltung: Der Knauf fährt vor, die lange Klinge bleibt hinter der rechten Hüfte.
    const go=smooth(k,wind,S.contact)*(1-smooth(k,last+.24,1))
    reach(out,1,mix(.27,.17,go),mix(.14,.33,go),mix(.08,-.17,go));reach(out,-1,mix(.1,.05,go),mix(.13,.38,go),mix(-.14,-.45,go))
    for(const f of steps) blade(out,f,.4,mix(-.1,-.2,go),.9)
    out[C.py]=-.12-.07*hitting;out[C.pz]=-.06*pull+.14*go
    out[C.pw]=.16*go-.22*pull;out[C.tw]=.3*go-.4*pull;out[C.tp]=.12+.14*go;out[C.tr]=0
    out[C.hw]=-(out[C.pw]+out[C.tw])*.9;out[C.hp]=-.1;out[C.hr]=0
    return true
  }
  if(S.motion==='thrust' && S.form==='burst') {
    // Sturz: Nami hebt die Waffe, kippt darüber und treibt die Spitze senkrecht hinunter.
    const free=smooth(k,last+.34,1),y=mix(.72,.1,ext),high=.8*(1-ext),down=mix(-1,.25,free),front=mix(-.12,-1,free)
    if(dual.has(style)) for(const f of steps) {reach(out,f,f*mix(.26,.17,ext),y,-.3,high);blade(out,f,f*.06,down,front)}
    else {
      const gap=double.has(style)?.14:.05
      reach(out,1,.06,y+gap*(double.has(style)?1:-1),-.28,high);reach(out,-1,-.06,y+gap*(double.has(style)?-1:1),-.3,high)
      for(const f of steps) blade(out,f,0,down,front)
    }
    out[C.tw]=out[C.tr]=out[C.hw]=out[C.hr]=0
    out[C.pw]=0;out[C.tp]=mix(-.08,.42,ext);out[C.hp]=mix(.1,.16,ext)
    out[C.py]=-.07-.16*hitting;out[C.pz]=0
    return true
  }
  return false
}
/** Schlag nach den Daten aus arms.ts. `k` = 0..1, `air` nimmt die Beine vom Boden. */
export function strike(out:Figure,S:Strike,k:number,style:number,air:number,load=0) {
  const {path,wind,last}=sweep(S)
  path(k,now)
  const q=snap(now[0]),ext=now[1],s=S.side,lead=S.hand || 1
  const ready=1-smooth(k,0,wind*.6),pull=q<0?-q:0,push=q>0?q:0
  const hitting=smooth(ext,.5,1),motion:Motion=S.motion
  const level=Math.cos(S.tilt),fall=Math.sin(S.tilt)
  stance(out,style,0)
  // Standfüße: Der Fuß der schlagenden Seite setzt nach vorn, so wird aus einer Folge ein Gang.
  const big=clamp(Math.abs(S.lunge)*.16+.22+.16*(motion==='slam'?1:0)+.1*(motion==='draw'?1:0),.2,.46)
  for(const f of steps) {
    const l=side(f),front=f===s?1:-1,go=smooth(k,wind*.4,S.contact)
    out[l+P.fx]=.17
    out[l+P.fz]=front>0?mix(.02,big,go):mix(-.06,-big,go)
    out[l+P.fy]=front>0?.1*Math.sin(Math.PI*go)*(S.lunge>0?1:0):0
    out[l+P.toe]=front>0?.2*Math.sin(Math.PI*go):-.55*go
    out[l+P.out]=front>0?.08:.5
    out[l+P.knee]=.22
  }
  const crouch=motion==='draw'?.14:motion==='slam'?.1:motion==='rise'?.16*pull:.05
  out[C.py]=-.06-crouch-.08*hitting-.05*load
  out[C.pz]=-.07*pull+.1*hitting
  out[C.pw]=s*(.3*q*(.35+.65*level))
  out[C.tw]=s*(.72*q*(.3+.7*level))
  out[C.tp]=.1+.3*fall*q*(fall>0?1:.6)+.1*hitting-.06*pull
  out[C.tr]=-s*.16*level*q
  out[C.hw]=-(out[C.pw]+out[C.tw])*.86
  out[C.hp]=-out[C.tp]*.6
  out[C.hr]=-out[C.tr]*.5
  out[C.oy]=S.leap*.55*Math.sin(Math.PI*smooth(k,wind*.7,last+.16*(1-last)))
  out[C.turn]=s*tau*S.spin*smooth(k,wind*.7,last+(1-last)*.4)

  const r=mix(.27,.5,ext),two=double.has(style) || (S.hand===0 && (style===1 || style===4))
  const both=dual.has(style) && (S.hand===0 || motion==='spin')
  // Richtung der Hand und der Klinge auf der Schlagebene. Die Klinge holt weiter aus und zieht nach.
  const angle=(scale:number,flip:number)=>{
    const yaw=s*flip*q*scale*level,up=-q*scale*fall*.92
    a.set(-Math.sin(yaw)*Math.cos(up),Math.sin(up),-Math.cos(yaw)*Math.cos(up))
    return a
  }
  const done=special(out,S,k,style,ext,pull,hitting,wind,last,lead)
  if(!done && (motion==='punch' || motion==='kick' && style!==8)) {
    const fist=S.hand===0?0:lead
    for(const f of steps) {
      if(fist && f!==fist) {reach(out,f,f*.12,.4,-.2);continue}
      const go=S.more?ext*(f===(Math.sign(now[0])||1)?1:.35):ext,hook=s*S.spread>1.1?.1*(1-go):0
      reach(out,f,f*mix(.2,.035,go)+f*hook,mix(.12,.42+.3*Math.max(0,-fall),go),mix(.1,-.52,go))
    }
    if(motion==='punch') out[C.tw]=(S.hand===0?0:lead)*(.62*ext-.5*pull-.1)
  }
  if(done) {/* fertig */}
  else if(motion==='kick') {
    const l=side(lead),kick=hitting
    const chambered=smooth(k,0,wind)*(1-smooth(k,last+.1,last+.4))
    out[l+P.fx]=mix(.17,.1,chambered)+(S.spin?.2*kick:0)
    out[l+P.fy]=.42*chambered+.34*kick
    out[l+P.fz]=.1*chambered+(S.spin?.34:.5)*kick
    out[l+P.toe]=.9*kick
    out[l+P.knee]=.2
    out[side(-lead)+P.fz]=-.04;out[side(-lead)+P.fx]=.05;out[side(-lead)+P.toe]=0
    out[C.px]=-lead*.09*chambered
    out[C.pp]=-.28*kick
    out[C.tp]=-.12-.26*kick
    out[C.tr]=lead*.3*kick*(S.spin?1:.2)
    out[C.py]=-.05+.04*kick
    out[C.hp]=.3*kick
  } else if(motion==='thrust') {
    const z=mix(.12,-.5,ext),y=mix(.14,.36+.12*(S.tilt || 0),ext)
    out[C.tw]=lead*(.6*ext-.55*pull)
    out[C.hw]=-out[C.tw]*.85
    if(two) {
      reach(out,1,.1*(1-ext)+.03,y,z*.72+.06);reach(out,-1,-.07,y+.05,Math.min(-.2,z-.14))
      for(const f of steps) blade(out,f,-.04,.06+fall*.4,-1)
    } else for(const f of steps) {
      if(!both && f!==lead) {reach(out,f,f*.26,.2,-.06);continue}
      reach(out,f,f*mix(.24,.05,ext),y,z)
      blade(out,f,f*-.06,.05+fall*.3,-1)
    }
  } else if(motion==='shot') {
    // Bogen immer links; rechts zieht bis an die Wange und schnellt beim Schuss zurück.
    const draw=pull,loose=smooth(k,S.contact,S.contact+.1)
    const high=S.tilt || 0
    out[C.pw]=-.5;out[C.tw]=-.62;out[C.hw]=1.02;out[C.tp]=-.04-.12*high;out[C.tr]=0
    reach(out,-1,-.46,.42+.2*high,-.2,.2)
    reach(out,1,mix(mix(-.2,.12,draw),.36,loose),.47+.1*high,mix(mix(-.16,.02,draw),.1,loose),.9)
    blade(out,-1,0,1,0);blade(out,1,-1,0,0)
  } else if(motion==='spin') {
    const open=smooth(k,wind*.4,S.contact)*(1-smooth(k,last+.1,1)*.6)
    out[C.tw]=s*mix(-.5,.16,open);out[C.pw]=0;out[C.tp]=.08;out[C.hw]=s*.3*open
    out[C.tr]=-s*S.tilt*.3
    for(const f of steps) {
      const l=side(f)
      out[l+P.fx]=.15;out[l+P.fz]=f*s*.1;out[l+P.toe]=-.4*open;out[l+P.out]=.2
      out[l+P.fy]=f===s?.16*open*Math.abs(Math.sin(out[C.turn]/2)):0
    }
    const wide=mix(.2,.44,open)
    if(two) {
      reach(out,1,s*wide*.7,.3,-.28);reach(out,-1,s*wide*.4,.26,-.3)
      for(const f of steps) blade(out,f,s*1,fall*.4,-.35)
    } else for(const f of steps) {
      if(!both && f!==lead) {reach(out,f,f*.3,.34,.12);continue}
      reach(out,f,f*(span+wide*.8),.36+f*s*fall*.18,-.14,.2)
      blade(out,f,f*1,f*s*fall*.5,f===s?-.25:.25)
    }
  } else if(two) {
    const wideGrip=style===9?.1:style===2 || style===6?.18:.06
    const high=Math.max(0,-q*fall)
    angle(1.12,1)
    const x=a.x*r,y=.28+a.y*r*.96,z=a.z*r-.06
    const w=angle(2.05,1),bx=w.x,by=w.y,bz=w.z
    reach(out,1,x+bx*wideGrip+.02,y+by*wideGrip,z+bz*wideGrip,high)
    reach(out,-1,x-bx*wideGrip-.02,y-by*wideGrip,z-bz*wideGrip,high)
    for(const f of steps) blade(out,f,bx,by,bz)
  } else if(motion!=='punch') {
    const whip=motion==='whip'?1.25:1
    for(const f of steps) {
      if(!both && f!==lead) {
        // Die freie Hand öffnet sich gegen den Schwung und hält das Gleichgewicht.
        reach(out,f,f*(.3+.1*push),.3+.08*pull,mix(-.16,.16,push))
        continue
      }
      const flip=both && motion!=='fan'?f*s:1,late=both && motion==='fan' && f!==s?.72:1
      angle(1.22*whip*late,flip)
      const high=Math.max(0,a.y)
      reach(out,f,f*.1*(1-ext*.4)+a.x*r,.33+a.y*r,a.z*r-.02+.1*pull,high)
      const w=angle(2.1*whip*late,flip)
      blade(out,f,w.x,w.y,w.z)
    }
  }
  if(ready>0 && k<wind) {
    stanceMix(out,style,ready)
  }
  if(air>0) {
    const l=side(s),m=side(-s)
    out[l+P.fy]=mix(out[l+P.fy],Math.max(out[l+P.fy],.34),air);out[l+P.fz]=mix(out[l+P.fz],Math.max(.12,out[l+P.fz]*.7),air)
    out[m+P.fy]=mix(out[m+P.fy],.2,air);out[m+P.fz]=mix(out[m+P.fz],-.22,air)
    out[l+P.toe]=mix(out[l+P.toe],-.5,air);out[m+P.toe]=mix(out[m+P.toe],-.9,air)
  }
}
const ready=figure()
function stanceMix(out:Figure,style:number,w:number) {
  stance(ready,style,0)
  arms(out,ready,w*.5)
}

/** Parade und Block: Waffe quer vor dem Körper, das Gewicht hinten. */
export function guard(out:Figure,style:number,k:number,hold:number) {
  stance(out,style,0)
  const up=Math.max(hold,smooth(k,0,.14)*(1-smooth(k,.62,1))),hit=Math.sin(Math.PI*smooth(k,.08,.4))
  out[C.py]=-.1-.05*up
  out[C.pz]=-.05*up+.07*hit
  out[C.pw]=mix(-.22,-.4,up)
  out[C.tw]=mix(-.16,.12,up)
  out[C.tp]=.08
  out[C.hw]=.3
  ready.set(out)
  if(double.has(style) || style===1 || style===4) {
    reach(ready,1,.14,.38,-.34,.4);reach(ready,-1,-.2,.46,-.36,.2)
    for(const s of steps) blade(ready,s,-.86,.42,-.2)
  } else {
    reach(ready,1,-.05,.52,-.33,.3);reach(ready,-1,.06,.4,-.4,.2)
    blade(ready,1,-.55,.8,-.15);blade(ready,-1,.55,.8,-.15)
  }
  arms(out,ready,up)
}

/** Fähigkeiten nach ihrer Nummer in `skillNames`; 0 ist der Drachenruf. */
export function cast(out:Figure,id:number,k:number,t:number) {
  const wind=smooth(k,0,.34)*(1-smooth(k,.38,.5)),go=smooth(k,.38,.5)*(1-smooth(k,.78,1)),hold=smooth(k,0,.2)*(1-smooth(k,.8,1))
  stance(out,-1,0)
  switch(id) {
    case 5: // Luftwirbel: Arme öffnen sich in die Drehung.
      out[C.turn]=tau*3*smooth(k,.1,.95);out[C.oy]=.5*Math.sin(Math.PI*smooth(k,.1,1))
      for(const s of steps) {
        reach(out,s,s*mix(.2,.5,hold),mix(.1,.62,smooth(k,.1,.7)),-.1,.5);blade(out,s,s,.4,0)
        out[side(s)+P.toe]=-.8*hold;out[side(s)+P.fz]=s*.06;out[side(s)+P.fx]=.08
      }
      break
    case 6: // Drachenlanze: ganz gestreckt, Kopf voran.
      out[C.pp]=.5*go;out[C.tp]=.1+.5*go-.2*wind;out[C.hp]=-.8*go;out[C.oy]=.34*go
      for(const s of steps) {
        reach(out,s,s*mix(.2,.04,go),mix(.2,.56,go),mix(.14,-.48,go),.3);blade(out,s,0,.1,-1)
        out[side(s)+P.fz]=mix(s*-.16,-.5,go);out[side(s)+P.fy]=.24*go;out[side(s)+P.toe]=-1.2*go
      }
      break
    case 7: // Blütensturm: aus der Hocke aufblühen.
      out[C.py]=-.26*wind+.02*go;out[C.tp]=.36*wind-.16*go;out[C.hp]=-.3*go;out[C.turn]=tau*smooth(k,.3,.8)
      for(const s of steps) {reach(out,s,s*mix(.04,.48,go),mix(.16,.6,go),mix(-.3,-.1,go),.5*go);blade(out,s,s,.6,0)}
      break
    case 8: // Erdenbrecher: Sprung, beide Hände in den Boden.
      out[C.oy]=.62*Math.sin(Math.PI*smooth(k,.06,.46));out[C.py]=-.1-.3*go;out[C.tp]=-.26*wind+.86*go;out[C.hp]=-.5*go;out[C.pz]=-.12*go
      for(const s of steps) {
        reach(out,s,s*.07,mix(.8,-.1,go),mix(-.1,-.42,go),1-go);blade(out,s,0,mix(.5,-1,go),mix(.8,-.3,go))
        out[side(s)+P.fx]=.26;out[side(s)+P.fz]=s*-.1
      }
      break
    case 9: // Zeitfaden: zwei Finger ziehen einen Faden auseinander.
      out[C.py]=-.05;out[C.tp]=0;out[C.hp]=.12*hold
      reach(out,1,mix(0,.42,go+wind*.1),.44,-.36,.3);reach(out,-1,mix(0,-.24,go),.4,-.34,.2)
      break
    case 10: // Sturmschritt: tief und quer.
      out[C.py]=-.24*hold;out[C.tp]=.5*hold;out[C.hp]=-.4*hold;out[C.tw]=-.6*wind+.7*go;out[C.turn]=tau*2*smooth(k,.2,.9)
      for(const s of steps) {reach(out,s,s*.34,.2,mix(.2,-.3,go));blade(out,s,s*.6,-.1,.8);out[side(s)+P.fz]=s*-.34;out[side(s)+P.fx]=.2}
      break
    case 11: // Herz des Windes: loslassen und schweben.
      out[C.oy]=.5*hold+.04*Math.sin(t*3)*hold;out[C.tp]=-.24*hold;out[C.hp]=-.36*hold;out[C.pw]=out[C.tw]=out[C.hw]=0;out[C.py]=-.02
      for(const s of steps) {
        reach(out,s,s*mix(.08,.5,Math.max(go,hold*smooth(k,.3,.5))),mix(.4,.58,hold),mix(-.26,.02,go),.5);blade(out,s,s*.5,-.6,.2)
        out[side(s)+P.fx]=.06;out[side(s)+P.fz]=s*.05;out[side(s)+P.toe]=-1*hold;out[side(s)+P.fy]=s>0?.14*hold:0
      }
      break
    default: // Drachenruf: Hand zu Momo hoch, dann nach vorn.
      out[C.tw]=.36*wind-.1*go;out[C.pw]=-.1;out[C.tp]=-.16*wind+.2*go;out[C.hw]=.36*wind;out[C.hp]=-.22*wind
      out[C.py]=.0*wind-.1*go
      reach(out,-1,mix(-.3,-.04,go),mix(.86,.46,go),mix(.02,-.5,go),wind)
      reach(out,1,.28,.2,.06*go)
      blade(out,1,.3,-.5,-.7)
  }
}

/** Zusammenzucken nach einem Treffer, als Zusatz auf jede Haltung. */
export function recoil(out:Figure,w:number,air:number) {
  out[C.pz]-=.12*w*(1-air)
  out[C.py]-=.06*w
  out[C.tp]-=.36*w
  out[C.tw]+=.24*w
  out[C.hp]+=.26*w
  for(const s of steps) {
    const l=side(s)
    out[l+P.ax]+=.5*w
    out[l+P.az]+=.45*w
    out[l+P.fz]+=s*.1*w
  }
}

// ---------- Körper ----------

const hip=.757,apart=.12,seat=.78,thigh=.364,shin=.293,ankle=.1
const elbow=-upper
const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
const q0=new T.Quaternion(),q1=new T.Quaternion(),pelvis=new T.Quaternion(),yawed=new T.Quaternion()
const euler=new T.Euler(0,0,0,'YXZ')
const turned=(out:T.Quaternion,x:number,y:number,z:number)=>out.setFromEuler(euler.set(x,y,z,'YXZ'))
/** Führt eine Hand zu einem Punkt im Raum der Figur (Füße bei 0, vorn positiv), egal wie der Rumpf gerade steht. */
const seated=new T.Vector3(),stoop=new T.Quaternion(),reachFor=new T.Vector3()
function touch(out:Figure,s:number,x:number,y:number,ahead:number) {
  seated.set(out[C.px],seat+out[C.py],-out[C.pz])
  turned(stoop,-out[C.pp],out[C.pw],out[C.pr]).multiply(turned(q0,-out[C.tp],out[C.tw],out[C.tr])).invert()
  reachFor.set(x,y,-ahead).sub(seated).applyQuaternion(stoop)
  reach(out,s,reachFor.x,reachFor.y,reachFor.z)
}
/** Auf ein Knie, der Rumpf neigt sich zur Griffhöhe. `down` 0 = stehend. */
function crouch(out:Figure,down:number,high:number) {
  clips.kneel(0,layer)
  out.set(rest)
  out[C.tp]=.1+.3*smooth(1.25-high,0,.8);out[C.py]=-.05;out[C.hp]=.14
  out[left+P.fz]=.12;out[right+P.fz]=-.12
  layer[C.tp]=.2+.55*smooth(.75-high,0,.6);layer[C.pz]=.08;layer[C.py]=-.34;layer[C.hp]=.12
  blend(out,layer,down)
}
const layer=figure()
/** Ein Zyklus ist ein Strich: links nach rechts, abheben, zurück. */
function stroke(out:Figure,beat:number,high:number) {
  const low=smooth(.85-high,0,.15),along=smooth(beat,.02,.68)*(1-smooth(beat,.72,.98)),lift=Math.sin(Math.PI*clamp((beat-.68)/.32,0,1))
  crouch(out,low,high)
  const x=mix(-.17,.18,along)
  out[C.tw]=.1-.2*along;out[C.hw]=.14-.3*along;out[C.tr]=.04*Math.sin(beat*tau)
  touch(out,1,x,high+.02+.09*lift+.02*Math.sin(Math.PI*along),.52)
  blade(out,1,-1,.1,0)
  if(low>.5) touch(out,-1,-.13,.45,.26)
  else touch(out,-1,-.2,high-.04,.48)
}
/** Ruhig und ernst: herantreten, halten, ein Schnitt, begleiten, aufstehen. */
function slaughter(out:Figure,k:number,high:number) {
  const near=smooth(k,0,.12),cut=smooth(k,.32,.4),sinking=smooth(k,.4,.72),free=smooth(k,.72,.86),rise=smooth(k,.86,1)
  const strain=smooth(k,.1,.16)*(1-smooth(k,.32,.44)),pull=Math.sin(k*140)*.012*strain+Math.sin(k*83)*.014*strain
  const level=mix(high,.2,sinking)
  crouch(out,Math.max(smooth(.85-high,0,.2)*near,sinking)*(1-rise),level)
  out[C.pz]+=.06*near*(1-rise)-.03*strain;out[C.px]+=pull
  out[C.tw]=mix(.12*near,-.34,cut)*(1-sinking);out[C.hw]=-out[C.tw]*.7
  out[C.hp]+=.3*free*(1-rise)
  blendArms.set(out)
  touch(out,-1,-.1+pull,level+.05-.02*strain,mix(.5,.42,smooth(k,.12,.3)))
  touch(out,1,mix(mix(.16,-.24,smooth(k,.14,.3)),.18,cut),level-.05+.03*cut,mix(.4,.5,smooth(k,.14,.3)))
  blade(out,1,-.75,.1,-.65)
  // Der rechte Arm sinkt nach dem Schnitt, der linke löst sich erst am Ende.
  blend(out,blendArms,1-near,right,right+P.fx);blend(out,blendArms,1-near,left,left+P.fx)
  blend(out,blendArms,sinking,right,right+P.fx);blend(out,blendArms,free,left,left+P.fx)
}
const blendArms=figure()

export type Ground={/** Höhe unter dem Fuß relativ zu Namis Standhöhe. */lift:number,/** Neigung in Blickrichtung. */pitch:number}

/** Überträgt eine Figur auf die Gelenke. `forearm` hängt am Rumpf; seine Koordinaten gleichen dem gestreckten Arm. */
export function puppet(joint:(name:string)=>T.Object3D) {
  const nami=joint('Nami'),hips=joint('Hips'),coat=joint('Coat'),head=joint('Head')
  const centre=new T.Vector3(0,seat+.02,0),seatAt=new T.Vector3(),hipAt=new T.Vector3(),foot=new T.Vector3(),line=new T.Vector3()
  const down=new T.Vector3(),tip=new T.Vector3(),inner=new T.Vector3()
  const parts=steps.map(s=>{
    const sleeve=joint(`Sleeve${s}`),forearm=joint(`Fore${s}`)
    return {s,l:side(s),sleeve,forearm,foot:joint(`Foot${s}`),leg:joint(`Leg${s}`),knee:joint(`Knee${s}`),
      }
  })
  function apply(f:Figure,grounds:readonly [Ground,Ground],planted:number) {
    turned(nami.quaternion,-f[C.spin],f[C.turn],f[C.lean])
    nami.position.copy(centre).applyQuaternion(nami.quaternion).negate().add(centre)
    nami.position.x+=f[C.ox];nami.position.y+=f[C.oy];nami.position.z-=f[C.oz]
    turned(pelvis,-f[C.pp],f[C.pw],f[C.pr])
    // Steht ein Fuß tiefer, sinkt das Becken mit, damit beide Beine reichen.
    const sink=planted*Math.max(-.36,Math.min(0,grounds[0].lift,grounds[1].lift))
    seatAt.set(f[C.px],seat+f[C.py]+sink,-f[C.pz])
    coat.position.copy(seatAt)
    hips.position.copy(seatAt)
    hips.quaternion.copy(pelvis)
    coat.quaternion.copy(pelvis).multiply(turned(q0,-f[C.tp],f[C.tw],f[C.tr]))
    turned(head.quaternion,-f[C.hp],f[C.hw],f[C.hr])
    for(let i=0;i<2;i++) {
      const {s,l,sleeve,forearm,leg,knee,foot:sole}=parts[i]
      turned(sleeve.quaternion,f[l+P.ax],s*f[l+P.ay],s*f[l+P.az])
      const bend=f[l+P.el],twist=s*f[l+P.wr]
      q1.setFromAxisAngle(tip.set(Math.cos(twist),0,-Math.sin(twist)),bend)
      forearm.position.set(0,elbow,0).applyQuaternion(q1).negate()
      forearm.position.y+=elbow
      forearm.position.applyQuaternion(sleeve.quaternion).add(sleeve.position)
      forearm.quaternion.multiplyQuaternions(sleeve.quaternion,q1)

      const ground=grounds[i],toe=f[l+P.toe]+ground.pitch*planted
      hipAt.set(s*apart,hip-seat,0).applyQuaternion(pelvis).add(seatAt)
      foot.set(s*f[l+P.fx],f[l+P.fy]+ankle+ground.lift*planted,-f[l+P.fz])
      // Spitze und Ferse nicht in den Boden drücken.
      const low=ankle*Math.cos(toe)+Math.max(-.19*Math.sin(toe),.07*Math.sin(toe))+ground.lift*planted
      if(foot.y<low) foot.y+=(low-foot.y)*planted
      line.subVectors(foot,hipAt)
      const length=clamp(line.length(),.16,thigh+shin-.0015)
      line.normalize()
      const open=Math.acos(clamp((thigh*thigh+length*length-shin*shin)/(2*thigh*length),-1,1))
      const fold=Math.PI-Math.acos(clamp((thigh*thigh+shin*shin-length*length)/(2*thigh*shin),-1,1))
      down.set(0,-1,0).applyQuaternion(pelvis)
      leg.position.copy(hipAt)
      leg.quaternion.setFromUnitVectors(down,line).multiply(pelvis)
        .multiply(yawed.setFromAxisAngle(axisY,-s*f[l+P.knee])).multiply(q1.setFromAxisAngle(axisX,open))
      knee.rotation.set(-fold,0,0)
      // Neigung des Schienbeins in der Laufebene; der Rest bleibt für den Knöchel.
      q0.copy(leg.quaternion).multiply(q1.setFromAxisAngle(axisX,-fold))
      tip.set(0,-1,0).applyQuaternion(q0)
      inner.set(0,0,-1).applyQuaternion(q0).setY(0)
      if(inner.lengthSq()<.04) inner.set(0,1,0).applyQuaternion(q0).setY(0).multiplyScalar(-Math.sign(tip.y||1))
      inner.normalize()
      const tilt=Math.atan2(tip.dot(inner),-tip.y)
      sole.rotation.x=clamp(toe-tilt,-1.25,.8)
    }
  }
  return {apply,parts,nami,coat,head}
}
/** Klinge im Rumpf ausrichten: Längsachse nach (bx,by,bz), Breitseite zur Schlagebene. */
const along=new T.Vector3(),flat=new T.Vector3(),edge=new T.Vector3(),basis=new T.Matrix4()
export function wield(out:T.Quaternion,f:Figure,s:number,forearm:T.Object3D) {
  const l=side(s)
  along.set(s*f[l+P.bx],f[l+P.by],-f[l+P.bz])
  if(along.lengthSq()<.0001) along.set(0,0,-1)
  along.normalize()
  flat.set(1,0,0).addScaledVector(along,-along.x)
  if(flat.lengthSq()<.05) flat.copy(axisZ).addScaledVector(along,-along.z)
  flat.normalize()
  edge.crossVectors(flat,along)
  q0.setFromRotationMatrix(basis.makeBasis(flat,along,edge))
  out.copy(forearm.quaternion).invert().multiply(q0)
}

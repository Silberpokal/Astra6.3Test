import * as T from 'three/webgpu'
import { clamp, mix, noise, random, smooth, tau } from './geometry'
import { regions } from './contracts'
import { sites } from './sites'
import { hamlets } from './hamlets'

const names=regions.map(r=>r.name as string)
/** Übergang: alte Tabellen mit sechs Einträgen. Entfällt, sobald alle zehn Biome eigene Werte haben. */
export const kin=(b:number)=>[0,1,2,3,4,5,0,2,3,4][b]
/** Höhe der ebenen Arenen. */
const levels=[17,34,7,64,46,24,5,20,72,36]
const rims=[14,46,11,44,20,12,7,30,24,34]
const flat=49

export function sanctuary(x:number,z:number,r:number) {
  for(let i=0;i<sites.length;i++){
    const dx=x-sites[i].x,dz=z-sites[i].z
    if(dx*dx+dz*dz<r*r) return i
  }
  return -1
}

/* ---------- Klima: verzerrte Zellen mit weichen Grenzen ---------- */

type Seed={x:number,z:number,b:number,pull:number}
const cell=620,band=135
// Im Gitter (i+3j) sind alle acht Nachbarn verschieden, und jedes Biom kommt alle zehn Zellen vor.
const order=[0,8,5,1,6,3,7,9,2,4]
const anchors:Seed[]=[
  ...regions.map(({x,z},b)=>({x,z,b,pull:190})),
  ...hamlets.map(h=>({x:h.x,z:h.z,b:h.biome as number,pull:150})),
  // Rings um den Blütenpass: Wald im Norden, Westen und Süden, Felder im Osten.
  {x:-250,z:-140,b:0,pull:60},{x:-230,z:210,b:0,pull:60},{x:20,z:330,b:0,pull:60},
  {x:60,z:-300,b:0,pull:60},{x:330,z:-70,b:5,pull:60},{x:300,z:200,b:5,pull:60}
]
const hash=(i:number,j:number)=>random(Math.imul(i,73856093)^Math.imul(j,19349663)^77)

function seed(i:number,j:number):Seed {
  const rng=hash(i,j)
  rng()
  const x=(i+.5+(rng()-.5)*.7)*cell,z=(j+.5+(rng()-.5)*.7)*cell
  let b=order[(((i+3*j)%10)+10)%10],near=1
  for(const a of anchors){
    const d=Math.hypot(a.x-x,a.z-z)/(a.pull===190?640:a.pull===150?380:330)
    if(d<near){near=d;b=a.b}
  }
  return {x,z,b,pull:0}
}

const areas=new Map<number,Seed[]>()
function area(i:number,j:number) {
  const key=i*1e6+j
  let list=areas.get(key)
  if(list) return list
  const x=(i+.5)*cell,z=(j+.5)*cell
  list=anchors.filter(a=>Math.hypot(a.x-x,a.z-z)<1500)
  for(let v=j-2;v<=j+2;v++) for(let u=i-2;u<=i+2;u++) list.push(seed(u,v))
  if(areas.size>400) areas.clear()
  areas.set(key,list)
  return list
}

const share=new Float64Array(10),gap=new Float64Array(10)
let lastX=NaN,lastZ=NaN,main=0
/** Anteile aller zehn Biome, Summe 1. Das Feld gilt nur bis zum nächsten Aufruf. */
export function mixture(x:number,z:number) {
  if(x===lastX && z===lastZ) return share
  lastX=x;lastZ=z
  const u=x+(noise(x/235,z/235)-.5)*170+(noise(x/58,z/61)-.5)*46
  const v=z+(noise(x/228+31,z/241-17)-.5)*170+(noise(x/63-9,z/57+23)-.5)*46
  gap.fill(1e9)
  let near=1e9
  for(const s of area(Math.floor(u/cell),Math.floor(v/cell))){
    const d=Math.hypot(u-s.x,v-s.z)-s.pull
    if(d<gap[s.b]) gap[s.b]=d
    if(d<near) near=d
  }
  let sum=0
  for(let b=0;b<10;b++){
    const t=1-(gap[b]-near)/band
    if(gap[b]===near) main=b
    sum+=share[b]=t<=0?0:t*t*(3-2*t)
  }
  for(let b=0;b<10;b++) share[b]/=sum
  return share
}

export function biome(x:number,z:number) {
  const id=sanctuary(x,z,295)
  if(id>=0) return id
  mixture(x,z)
  return main
}

export function region(x:number,z:number) {
  for(const place of hamlets) if(Math.hypot(x-place.x,z-place.z)<32) return place.name
  const id=sanctuary(x,z,85)
  return id<0?names[biome(x,z)]:sites[id].name
}

/* ---------- Höhen: je Biom eine eigene Landform ---------- */

// Gradientenrauschen mit gedrehten Oktaven: Wertrauschen zöge Kanten entlang der Achsen.
const slopes=Float32Array.from({length:64},(_,i)=>i&1?Math.cos((i>>1)*tau/32):Math.sin((i>>1)*tau/32))
function lean(i:number,j:number,x:number,z:number) {
  let n=Math.imul(i,374761393)+Math.imul(j,668265263)
  n=Math.imul(n^(n>>>13),1274126177)
  const k=((n^(n>>>16))&31)*2
  return slopes[k]*x+slopes[k+1]*z
}
function swell(x:number,z:number) {
  const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j
  const u=a*a*a*(a*(a*6-15)+10),v=b*b*b*(b*(b*6-15)+10)
  const n=lean(i,j,a,b)*(1-u)*(1-v)+lean(i+1,j,a-1,b)*u*(1-v)+lean(i,j+1,a,b-1)*(1-u)*v+lean(i+1,j+1,a-1,b-1)*u*v
  return clamp(.5+n*.92,0,1)
}
// Die verschobene Mitte löst Grate und Rinnen von den Gitterpunkten, an denen das Rauschen immer .5 ist.
const valley=(x:number,z:number)=>Math.min(1,Math.abs(swell(x*.83-z*.56,z*.83+x*.56)*2-1.17))
const ridge=(x:number,z:number)=>1-valley(x,z)
const fbm=(x:number,z:number)=>swell(x,z)*.57+swell(x*1.66-z*1.24+3.1,z*1.66+x*1.24-7.7)*.28
  +swell(x*1.1+z*4.15-9.4,z*1.1-x*4.15+5.3)*.15
let hill=0,broken=0,grit=0

/** Vulkankegel in einem versetzten Gitter. `lava` ist der Anteil des glühenden Kraterbodens. */
export const crater={lava:0,flow:0}
function volcano(x:number,z:number,h:number) {
  const size=470,i=Math.floor(x/size),j=Math.floor(z/size)
  crater.lava=crater.flow=0
  for(let v=j-1;v<=j+1;v++) for(let u=i-1;u<=i+1;u++){
    const rng=hash(u*3+1,v*5-2)
    rng()
    const a=(u+.5+(rng()-.5)*.42)*size,b=(v+.5+(rng()-.5)*.42)*size
    const top=62+rng()*58,lip=34+rng()*22,gate=rng()*tau
    const d=Math.hypot(x-a,z-b)+(broken-.5)*13
    if(d>238) continue
    const angle=Math.atan2(x-a,z-b)
    // Der Kraterrand ist an einer Seite eingebrochen. Dort führt der Weg hinein, dort floss die Lava hinaus.
    const turn=Math.abs(Math.atan2(Math.sin(angle-gate),Math.cos(angle-gate)))
    const notch=1-smooth(turn,.16,.62)
    const bowl=34+top*.34
    const flank=(1-smooth(d,lip,lip+165))**1.25
    const gully=valley(angle*2.6+u*7,d/210+v*3)*9*smooth(d,lip,lip+60)*flank
    const outer=h*(1-flank*.72)+flank*top-gully
    const wall=mix(outer,mix(outer,bowl+4,.86),notch*(1-smooth(d,lip+20,lip+95)))
    const inner=mix(bowl,wall,smooth(d,lip*.56,lip*.98))
    h=d<lip?inner:wall
    crater.lava=Math.max(crater.lava,1-smooth(d,lip*.42,lip*.62))
    crater.flow=Math.max(crater.flow,(1-smooth(turn+(broken-.5)*.16,.03,.12))*smooth(d,lip*.3,lip*.6)*(1-smooth(d,lip+80,238)))
  }
  return h
}

/** Fester Wasserstand je Biom. Der Grund liegt höchstens 0,9 m darunter, damit man überall waten kann. */
const tides:Record<number,number>={2:6.3,6:5.2,7:12.6}
const bed=(h:number,level:number)=>h>level?h:level-.85*smooth(level-h,0,3)
const shapes:((x:number,z:number)=>number)[]=[
  // Waldhügel, von gewundenen Schluchten zerschnitten.
  (x,z)=>{
    const roll=fbm(x/210+4,z/195)
    const top=9+roll**1.7*72+broken*5+grit*1.6
    const cut=1-smooth(valley(x/168+broken*.16,z/150+hill*.4),.045,.16)
    const deep=smooth(swell(x/105-6,z/112+3),.26,.55)*(9+13*hill)
    return top-cut*Math.min(deep,top-8)
  },
  // Scharfe Grate aus Schlacke, dazwischen Kegel mit offenen Kratern.
  (x,z)=>volcano(x,z,17+ridge(x/142+hill*.5,z/118)**2.4*(24+hill*30)+ridge(x/47,z/53)**2*9+grit*2),
  // Spiegelglatte Pfannen, Dünenfelder und zweistufige Tafelberge.
  (x,z)=>{
    const n=fbm(x/205-11,z/190+6),soft=mix(.014,.13,smooth(swell(x/235+7,z/235),.45,.72))
    const dune=smooth(swell(x/150-3,z/164+8),.47,.68)
    const crest=1-Math.abs(Math.sin(x*.052+z*.031+swell(x/74,z/69)*5.4))
    const lagoon=smooth(fbm(x/122+30,z/131-14),.5,.62)*(1-dune)*(1-smooth(n,.5,.56))
    return 6.75-lagoon*.95+dune*(crest**1.6*6.5+broken*1.5)+16*smooth(n,.565,.565+soft)+18*smooth(n,.625,.625+soft)
      +(n>.6?broken*3+12*smooth(n,.71,.76):0)
  },
  // Hohe Gipfel mit Firngraten über tiefen Trogtälern.
  (x,z)=>{
    const a=ridge(x/470+.3*hill,z/430-.2),b=ridge(x/186+3,z/171+hill*.3),c=ridge(x/66-8,z/61)
    const massif=smooth(a,.3,1)**1.5*(.45+.8*swell(x/530+2,z/530-5))
    return 44+massif*104+b**2.4*(5+34*massif)+c**2*(1.5+10*massif)+broken*4+grit*1.2
  },
  // Übereinander liegende Plateaus mit Abbrüchen, darin flache Einschlagmulden.
  (x,z)=>{
    const q=fbm(x/265+17,z/240-3)*6.6,k=Math.floor(q),f=q-k
    const soft=mix(.1,.62,smooth(swell(x/128+5,z/133),.46,.74))
    let h=13+15.5*(k-1+smooth(f,0,soft))+f*2.5+broken*1.8
    const size=150,i=Math.floor(x/size),j=Math.floor(z/size),rng=hash(i-40,j+90)
    rng()
    const r=15+rng()*24,d=Math.hypot(x-(i+.35+rng()*.3)*size,z-(j+.35+rng()*.3)*size)/r
    if(d<1.6) h+=r*.26*(Math.exp(-((d-1)**2)*16)*.55-(1-smooth(d,0,1)))
    return h
  },
  // Sonnige Hänge als Terrassen: breite Tritte, steile Böschungen.
  (x,z)=>{
    const base=13+fbm(x/232+9,z/218+2)**1.45*66+hill*5,step=2.7
    const q=base/step+swell(x/41,z/41)*.5,k=Math.floor(q)
    return step*(k+smooth(q-k,.66,1))+(q-k)*.22
  },
  // Senken voller Tümpel, schwankende Bulten, einzelne Felsrücken.
  (x,z)=>{
    const knoll=smooth(fbm(x/170-5,z/158+12),.56,.72)
    const hollow=swell(x/61+4,z/57)*.7+swell(x/23,z/25)*.3
    return bed(1.6+hollow*8.4+grit*.9+knoll*(15+broken*11),tides[6])
  },
  // Hochfläche, in die sich Canyons in drei Stufen eingegraben haben.
  (x,z)=>{
    const warp=swell(x/92,z/88)*.42
    const v=Math.min(valley(x/345+warp,z/310-warp*.6),valley(x/250+9,z/268+warp)+.1)
    const t=smooth(v,.075,.36)*3,k=Math.min(2,Math.floor(t))
    const stair=(k+smooth(t-k,.42,.93))/3
    const low=bed(9.6+broken*3.4+hill*3+smooth(v,.01,.07)*2.6,tides[7]),top=48+hill*13+broken*4+ridge(x/39,z/37)**3*6
    return mix(low,top,stair)+grit*1.4*stair
  },
  // Weite Tafel über Steilkanten, darauf Felsburgen.
  (x,z)=>{
    const soft=mix(.04,.4,smooth(swell(x/147-2,z/139+6),.5,.75))
    const v=valley(x/292+3+broken*.07,z/262),t=smooth(v,.07,.07+soft)
    const tier=smooth(fbm(x/188+21,z/176),.6,.6+soft*.2)
    const tor=smooth(swell(x/44+2,z/46),.8,.88)*13
    return mix(25+broken*5,70+hill*13+broken*3,t)+(tier*21+tor)*t+grit*1.4
  },
  // Zersplittertes Schattenland: verdrehte Klingen, schmale Gassen, Schlünde.
  (x,z)=>{
    const u=x+z*.46+(swell(x/64,z/71)-.5)*74,w=z-x*.31+(swell(x/59+8,z/67)-.5)*74
    const blade=smooth(ridge(u/148,w/265),.62,.98)**1.6,splint=ridge(u/52,w/118)**3
    const maw=1-smooth(valley(u/310+5,w/290),.03,.12)
    return 26+blade*(22+66*swell(x/170,z/177+9))+splint*(2+11*blade)+hill*18-maw*12+broken*4+grit*1.2
  }
]

/** Landschaft ohne Plätze und Wege. */
export function natural(x:number,z:number) {
  const w=mixture(x,z)
  hill=swell(x/182,z/182)
  broken=swell(x/33,z/35)
  grit=swell(x/12.3,z/11.7)
  crater.lava=crater.flow=0
  let h=0
  for(let b=0;b<10;b++) if(w[b]>0) h+=w[b]*shapes[b](x,z)
  // Gewässer enden vor der Biomgrenze, trockene Nachbarn liegen immer über ihrem Stand.
  let dry=7
  for(const b of wet) if(w[b]>.5) dry=tides[b]+mix(.35,-.9,smooth(w[b],.7,.94))
  return Math.max(h,dry)
}
const wet=[2,6,7]
/** Wasserstand in Metern, je Biom konstant, oder -Infinity. Der See im Blütenpass (Höhe 0) zählt nicht mit. */
export function waterAt(x:number,z:number) {
  if(Math.max(Math.abs(x),Math.abs(z))<200) return -Infinity
  const w=mixture(x,z)
  for(const b of wet) if(w[b]>.66) return tides[b]
  return -Infinity
}

function shaped(x:number,z:number) {
  let h=natural(x,z)
  const id=sanctuary(x,z,295)
  if(id>=0){
    const d=Math.hypot(x-sites[id].x,z-sites[id].z)
    if(d<=flat) return levels[id]
    const wall=smooth(d,flat,87)*(1-smooth(d,87,178))*(.25+.75*swell(x/46+id,z/43))
    h=mix(levels[id],h,smooth(d,flat+3,210))+rims[id]*wall
  }
  for(const s of squares){
    const d=Math.hypot(x-s.x,z-s.z)
    if(d<s.r+36) h=mix(s.y,h,smooth(d,s.r+1,s.r+36))
  }
  return h
}

// Dorfplätze liegen auf der mittleren Höhe ihrer Umgebung.
type Square={x:number,z:number,y:number,r:number}
const squares:Square[]=[]
for(const {x,z,radius,biome} of hamlets){
  let y=natural(x,z)
  for(let i=0;i<16;i++) y+=natural(x+Math.sin(i*tau/8)*(i<8?34:66),z+Math.cos(i*tau/8)*(i<8?34:66))
  squares.push({x,z,r:radius,y:Math.max((tides[biome]??4)+1.1,y/17)})
}

/* ---------- Wege: verbinden Pass, Dörfer und Arenen ---------- */

/** Ausgänge des Blütenpasses. terrain.ts führt sie bis zum Dorfplatz weiter. */
export const gates=[[-192,-12],[192,20],[-8,192],[-4,-192]] as const
type Node={x:number,z:number,y:number,r:number,gate?:boolean}
type Stretch={ax:number,az:number,ay:number,bx:number,bz:number,by:number}
const bucket=64
const roads=new Map<number,Stretch[]>()
const bin=(x:number,z:number)=>Math.floor(x/bucket)*1e5+Math.floor(z/bucket)

type Line=[number,number][]
/** Ecken schneiden, bis der Weg weich läuft. */
export function soften(line:Line,passes:number):Line {
  for(;passes>0;passes--){
    const next=[line[0]]
    for(let i=0;i<line.length-1;i++){
      const [p,q]=[line[i],line[i+1]]
      next.push([mix(p[0],q[0],.25),mix(p[1],q[1],.25)],[mix(p[0],q[0],.75),mix(p[1],q[1],.75)])
    }
    next.push(line[line.length-1])
    line=next
  }
  return line
}
type End={x:number,z:number,y:number,r:number}
/** Weg anlegen: Das Höhenprofil ist nie steiler als `grade` und schließt bündig an beide Enden an. */
export function lay(line:Line,height:(x:number,z:number)=>number,a:End,b:End,grade:number,least:(x:number,z:number)=>number) {
  const n=line.length,y=line.map(([x,z])=>height(x,z))
  line.forEach(([x,z],i)=>{
    for(const e of [a,b]) if(Math.hypot(x-e.x,z-e.z)<e.r) y[i]=e.y
  })
  // Mittel aus kleinster Hülle darüber und größter darunter.
  const up=[...y],down=[...y]
  for(const order of [1,-1]) for(let k=1;k<n;k++){
    const i=order>0?k:n-1-k,p=i-order
    const s=grade*Math.hypot(line[i][0]-line[p][0],line[i][1]-line[p][1])
    up[i]=Math.max(up[i],up[p]-s)
    down[i]=Math.min(down[i],down[p]+s)
  }
  let level=up.map((v,i)=>Math.max(v*.45+down[i]*.55,least(...line[i])))
  for(let pass=0;pass<2;pass++) level=level.map((v,i)=>i && i<n-1?(level[i-1]+2*v+level[i+1])/4:v)
  for(const e of [a,b]) level=level.map((v,i)=>{
    const run=Math.max(0,Math.hypot(line[i][0]-e.x,line[i][1]-e.z)-e.r)*grade*1.4
    return clamp(v,e.y-run,e.y+run)
  })
  for(let i=0;i<n-1;i++){
    const [ax,az]=line[i],[bx,bz]=line[i+1],wide=46
    const s={ax,az,ay:level[i],bx,bz,by:level[i+1]}
    for(let v=Math.floor((Math.min(az,bz)-wide)/bucket);v<=Math.floor((Math.max(az,bz)+wide)/bucket);v++)
      for(let u=Math.floor((Math.min(ax,bx)-wide)/bucket);u<=Math.floor((Math.max(ax,bx)+wide)/bucket);u++){
        const key=u*1e5+v
        if(!roads.has(key)) roads.set(key,[])
        roads.get(key)!.push(s)
      }
  }
}

function network() {
  const nodes:Node[]=[
    ...gates.map(([x,z])=>({x,z,y:natural(x,z),r:0,gate:true})),
    ...sites.map(({x,z},i)=>({x,z,y:levels[i],r:flat-3})),
    ...squares.map(s=>({...s,r:s.r-4}))
  ]
  // Nachbarschaftsgraph: Ein Weg entsteht nur, wenn kein dritter Ort dazwischen liegt.
  const links:[Node,Node][]=[]
  const far=(a:Node,b:Node)=>Math.hypot(a.x-b.x,a.z-b.z)
  for(let i=0;i<nodes.length;i++) for(let j=i+1;j<nodes.length;j++){
    const a=nodes[i],b=nodes[j],d=far(a,b)
    if(a.gate && b.gate) continue
    if(nodes.some(c=>c!==a && c!==b && Math.max(far(a,c),far(b,c))<d*(a.gate||b.gate?1:.94))) continue
    links.push([a,b])
  }
  for(const gate of nodes.slice(0,gates.length)) if(!links.some(l=>l[0]===gate)) {
    links.push([gate,nodes.slice(gates.length).reduce((a,b)=>far(gate,a)<far(gate,b)?a:b)])
  }
  const size=40,margin=360
  const left=Math.floor((Math.min(...nodes.map(n=>n.x))-margin)/size),top=Math.floor((Math.min(...nodes.map(n=>n.z))-margin)/size)
  const w=Math.ceil((Math.max(...nodes.map(n=>n.x))+margin)/size)-left,h=Math.ceil((Math.max(...nodes.map(n=>n.z))+margin)/size)-top
  const land=new Float32Array(w*h),used=new Uint8Array(w*h)
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) land[i+j*w]=shaped((i+left)*size,(j+top)*size)
  const cost=new Float32Array(w*h),from=new Int32Array(w*h)
  const spot=(n:Node)=>Math.round(n.x/size)-left+(Math.round(n.z/size)-top)*w
  function walk(a:Node,b:Node) {
    const start=spot(a),goal=spot(b)
    cost.fill(Infinity);cost[start]=0
    const heap:[number,number][]=[[0,start]]
    const push=(f:number,k:number)=>{
      let i=heap.push([f,k])-1
      while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0]) break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}
    }
    const pop=()=>{
      const first=heap[0],last=heap.pop()!
      if(heap.length){
        heap[0]=last
        for(let i=0;;){
          let c=2*i+1
          if(c>=heap.length) break
          if(c+1<heap.length && heap[c+1][0]<heap[c][0]) c++
          if(heap[i][0]<=heap[c][0]) break
          ;[heap[i],heap[c]]=[heap[c],heap[i]];i=c
        }
      }
      return first
    }
    const gx=goal%w,gz=Math.floor(goal/w)
    while(heap.length){
      const [f,k]=pop()
      if(k===goal) break
      const i=k%w,j=Math.floor(k/w)
      if(f>cost[k]+Math.hypot(i-gx,j-gz)*.6+1e-3) continue
      for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++){
        const u=i+dx,v=j+dz
        if((!dx && !dz) || u<0 || v<0 || u>=w || v>=h) continue
        const n=u+v*w,x=(u+left)*size,z=(v+top)*size
        // Der Pass selbst bleibt frei, er hat eigene Wege.
        if(n!==goal && Math.abs(x)<214 && Math.abs(z)<214) continue
        const run=Math.hypot(dx,dz),grade=Math.abs(land[n]-land[k])/(run*size)
        const c=cost[k]+run*(used[n]?.6:1)*(1+(grade*5.5)**2)+Number(land[n]<4)*.4
        if(c<cost[n]){cost[n]=c;from[n]=k;push(c+Math.hypot(u-gx,v-gz)*.6,n)}
      }
    }
    const line:Line=[]
    for(let k=goal;;k=from[k]){
      used[k]=1
      line.push([(k%w+left)*size,(Math.floor(k/w)+top)*size])
      if(k===start) break
    }
    line.reverse()
    line[0]=[a.x,a.z];line[line.length-1]=[b.x,b.z]
    return line
  }
  for(const [a,b] of links.sort((p,q)=>far(...p)-far(...q))){
    // Außerhalb des Passes schlängelt sich der Weg leicht.
    const line=soften(walk(a,b),1).map(([x,z],i,all):[number,number]=>i && i<all.length-1 && Math.max(Math.abs(x),Math.abs(z))>230?
      [x+(noise(x/37,z/37)-.5)*17,z+(noise(x/39+8,z/35)-.5)*17]:[x,z])
    lay(soften(line,2),shaped,{...a,r:a.r+6},{...b,r:b.r+6},.3,(x,z)=>(tides[biome(x,z)]??3)+.45)
  }
}

const way={d:Infinity,y:0}
/** Abstand zur Wegmitte und Höhe des Wegs. Über 46 m hinaus unendlich. */
export function route(x:number,z:number) {
  way.d=Infinity
  const list=roads.get(bin(x,z))
  if(!list) return way
  // Wo mehrere Wege zusammenlaufen, zählen die Höhen nach Nähe.
  let near=1e9,sum=0,level=0
  for(const s of list){
    const dx=s.bx-s.ax,dz=s.bz-s.az
    const t=clamp(((x-s.ax)*dx+(z-s.az)*dz)/(dx*dx+dz*dz||1),0,1)
    const d=Math.hypot(x-s.ax-dx*t,z-s.az-dz*t)
    if(d<near) near=d
    const w=1/(d*d+.6)**2
    sum+=w;level+=w*mix(s.ay,s.by,t)
  }
  if(near<46){way.d=near;way.y=level/sum}
  return way
}
network()

/** Einschnitt oder Damm des nächsten Wegs. Mit dem Höhenunterschied wird er breiter, die Böschung bleibt natürlich. */
export function carve(x:number,z:number,h:number) {
  const {d,y}=route(x,z)
  if(d===Infinity) return h
  const bank=3.2+(noise(x/9,z/9)-.5)*1.4,reach=Math.min(34,6+Math.abs(h-y)*1.15)
  return mix(y,h,smooth(d,bank,bank+reach))
}

/* ---------- Wahrzeichen: Klippen, Schlote und Tafelberge ---------- */

// Sie entstehen erst nach Dörfern und Wegen und weichen ihnen aus. Deren Verlauf bleibt dadurch unverändert.
/** Platz für Felsen, 0..1: keiner an Arenen, Dörfern, Wegen und im Pass. */
function room(x:number,z:number) {
  let m=smooth(Math.max(Math.abs(x),Math.abs(z)),240,320)
  for(const s of sites) m*=smooth(Math.hypot(x-s.x,z-s.z),170,235)
  for(const s of squares) m*=smooth(Math.hypot(x-s.x,z-s.z),s.r+48,s.r+95)
  if(m<=0) return 0
  const {d}=route(x,z)
  return d===Infinity?m:m*smooth(d,13,44)
}
/** Schichtstufen: lange, begehbare Rückseite, dann ein Abbruch über wenige Meter. */
function scarp(x:number,z:number) {
  const q=swell(x/330+11,z/300-4)*3.2+(swell(x/37,z/35)-.5)*.16+(swell(x/13,z/12)-.5)*.05,f=q-Math.floor(q)
  return f**1.2*(1-smooth(f,.93,1))*smooth(swell(x/410-7,z/390+3),.42,.56)
}
type Rock={x:number,z:number,r:number,rise:number,top:number,turn:number}
const rocks=new Map<number,Rock>(),spread=250
function rock(i:number,j:number) {
  const key=i*1e5+j
  let found=rocks.get(key)
  if(!found){
    const rng=hash(i*7-3,j*11+5)
    rng()
    const x=(i+.5+(rng()-.5)*.5)*spread,z=(j+.5+(rng()-.5)*.5)*spread,rise=30+rng()*24
    found={x,z,r:34+rng()*30,turn:rng()*tau,rise,top:Math.min(126,natural(x,z)+rise)}
    rocks.set(key,found)
  }
  return found
}
/** Erwartet, dass unmittelbar davor `natural(x,z)` lief: `crater` und `mixture` gelten für diesen Punkt. */
function landmarks(x:number,z:number,level:number) {
  const w=mixture(x,z),ash=smooth(w[1],.6,.9)*(1-smooth(crater.lava,0,.15))*(1-smooth(crater.flow,.05,.3)),storm=smooth(w[8],.6,.9)
  if(ash<=0 && storm<=0) return level
  const space=room(x,z),m=space*Math.max(ash,storm)
  if(m<=0) return level
  level+=scarp(x,z)*m*(ash>0?34:24)
  const i=Math.floor(x/spread),j=Math.floor(z/spread),rough=swell(x/17,z/19)-.5
  for(let v=j-1;v<=j+1;v++) for(let u=i-1;u<=i+1;u++){
    const c=rock(u,v),dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz)
    if(d>c.r*2) continue
    const a=Math.atan2(dx,dz),outline=.8+.4*swell(Math.sin(a)*1.7+c.turn,Math.cos(a)*1.7-c.turn)+rough*.16
    if(ash>0){
      // Vulkanschlot: Der Kegel ringsum ist abgetragen, der harte Kern steht noch.
      const q=1-d/(c.r*.42*outline)-(1-m)*1.3
      level+=c.rise*(.8*smooth(q,0,.22)+.2*smooth(q,.1,.8))
    } else {
      // Tafelberg mit zwei senkrechten Stufen. Eine Schutthalde führt hinauf.
      const halde=1-smooth(Math.abs(Math.atan2(Math.sin(a-c.turn),Math.cos(a-c.turn))),.25,.6)
      const q=1-d/(c.r*outline)+halde*.7-(1-m)*2
      if(q<=0) continue
      level=mix(level,Math.max(level,c.top),mix(.6*smooth(q,0,.09)+.4*smooth(q,.2,.29),smooth(q,0,1.5),halde))
    }
  }
  return level
}

export function wildHeight(x:number,z:number) {
  const h=shaped(x,z)
  if(sanctuary(x,z,flat)>=0) return Math.fround(h)
  let level=landmarks(x,z,carve(x,z,h))
  // Innerhalb der Dörfer gewinnt immer der ebene Platz.
  for(const s of squares){
    const r=Math.hypot(x-s.x,z-s.z)
    if(r<s.r+9) level=mix(s.y,level,smooth(r,s.r+1,s.r+9))
  }
  return Math.fround(level)
}

/* ---------- Raster: Darstellung, ground() und Kollision lesen dieselben Punkte ---------- */

/** Rasterweite und Kachelgröße in Metern. Kacheln liegen um Vielfache von `span`. */
export const fine=2,span=128
const slots=1<<18,tagX=new Int32Array(slots).fill(0x7fffffff),tagZ=new Int32Array(slots),cached=new Float32Array(slots)
const seam=span/fine/2
/** Höhe am Rasterpunkt (i·2 m, j·2 m). Kachelränder folgen dem Viermeterraster, damit grobe Nachbarn bündig anschließen. */
export function raster(i:number,j:number):number {
  const slot=(Math.imul(i,73856093)^Math.imul(j,19349663))&(slots-1)
  if(tagX[slot]===i && tagZ[slot]===j) return cached[slot]
  let h:number
  if(j&1 && (i-seam)%(seam*2)===0) h=(raster(i,j-1)+raster(i,j+1))/2
  else if(i&1 && (j-seam)%(seam*2)===0) h=(raster(i-1,j)+raster(i+1,j))/2
  else h=wildHeight(i*fine,j*fine)
  tagX[slot]=i;tagZ[slot]=j
  return cached[slot]=h
}

/* ---------- Farben ---------- */

const low=[0x194937,0x352334,0xc19870,0x517ca0,0x3c285c,0x64813a,0x1d3a34,0x7c3d4c,0x3a3a66,0x2a1638].map(c=>new T.Color(c))
const high=[0x9cca54,0xb94c29,0xfff5cb,0xe6faff,0xc182de,0xffc543,0x7fb08a,0xff9f8a,0x9f9ae0,0x9a4fc4].map(c=>new T.Color(c))
const local=new T.Color()
export function tint(out:T.Color,x:number,z:number) {
  const t=noise(x/51,z/51)*.71+noise(x/8,z/8)*.29,w=mixture(x,z)
  out.setRGB(0,0,0)
  for(let b=0;b<10;b++) if(w[b]>0) {
    local.copy(low[b]).lerp(high[b],t)
    out.r+=local.r*w[b];out.g+=local.g*w[b];out.b+=local.b*w[b]
  }
  return out
}

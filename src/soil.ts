import * as T from 'three/webgpu'
import { attribute, cameraPosition, color, dot, mix as blend, normalWorldGeometry, positionWorld, sin, smoothstep, texture, vec2, vec3, vertexColor } from 'three/tsl'
import { clamp, mix, noise, random, smooth, tau } from './geometry'
import { biome, crater, mixture, natural, route, waterAt } from './biomes'
import { clock, cloudLight, sample, sun } from './weather'

/* ---------- Acht kachelbare Bodenstrukturen in zwei Texturen ---------- */

const size=512
/** Telefone zeichnen denselben Boden mit halb so vielen Abtastungen. */
const lean=typeof matchMedia!=='undefined' && matchMedia('(pointer:coarse)').matches
type Sheet=Float32Array
const sheet=()=>new Float32Array(size*size)
/** Jede Struktur hat den Mittelwert .5, damit Mischungen und ferne Mip-Stufen gleich hell bleiben. */
function level(a:Sheet) {
  let sum=0,square=0
  for(const v of a) sum+=v
  const mean=sum/a.length
  for(const v of a) square+=(v-mean)**2
  const spread=.23/Math.sqrt(square/a.length)
  for(let i=0;i<a.length;i++) a[i]=clamp(.5+(a[i]-mean)*spread,0,1)
  return a
}

function cells(n:number,seed:number,paint:(near:number,next:number,id:number,dx:number,dz:number)=>number) {
  const rng=random(seed),points=Float32Array.from({length:n*n*2},()=>.12+rng()*.76),out=sheet()
  for(let j=0;j<size;j++) for(let i=0;i<size;i++){
    const x=i*n/size,z=j*n/size,a=Math.floor(x),b=Math.floor(z)
    let f1=9,f2=9,id=0,dx=0,dz=0
    for(let v=b-1;v<=b+1;v++) for(let u=a-1;u<=a+1;u++){
      const k=(u+n)%n+(v+n)%n*n,p=u+points[k*2]-x,q=v+points[k*2+1]-z,d=p*p+q*q
      if(d<f1){f2=f1;f1=d;id=k;dx=p;dz=q}else if(d<f2) f2=d
    }
    out[j*size+i]=paint(Math.sqrt(f1),Math.sqrt(f2),id,dx,dz)
  }
  return out
}

function cloud(start:number,octaves:number,seed:number,fold:boolean) {
  const rng=random(seed),out=sheet()
  for(let o=0,n=start,w=.5;o<octaves;o++,n*=2,w*=.55){
    const grid=Float32Array.from({length:n*n},()=>rng())
    for(let j=0;j<size;j++){
      const z=j*n/size,b=Math.floor(z),v=smooth(z-b,0,1),r=b*n,s=(b+1)%n*n
      for(let i=0;i<size;i++){
        const x=i*n/size,a=Math.floor(x),u=smooth(x-a,0,1),c=(a+1)%n
        const f=mix(mix(grid[r+a],grid[r+c],u),mix(grid[s+a],grid[s+c],u),v)
        out[j*size+i]+=w*(fold?1-Math.abs(f*2-1):f)
      }
    }
  }
  return out
}

/** Streut viele kleine Formen; spätere liegen oben. `shape` liefert Höhe in lokalen Maßen oder -1. */
function scatter(out:Sheet,count:number,reach:number,seed:number,shape:(u:number,v:number,r:()=>number)=>(u:number,v:number)=>number) {
  const rng=random(seed)
  for(let k=0;k<count;k++){
    const x=rng()*size,z=rng()*size,a=rng()*tau,cs=Math.cos(a),sn=Math.sin(a),s=.7+rng()*.6
    const draw=shape(x,z,rng),r=Math.ceil(reach*s)
    for(let j=-r;j<=r;j++) for(let i=-r;i<=r;i++){
      const h=draw((i*cs+j*sn)/s,(j*cs-i*sn)/s)
      if(h>=0) out[(Math.floor(z+j+size)%size)*size+Math.floor(x+i+size)%size]=h
    }
  }
  return out
}

/** Labyrinth wie auf Hirnkorallen: Rauschen, immer wieder geschärft und geglättet. */
function maze() {
  const n=size/2,rng=random(99)
  let a=Float32Array.from({length:n*n},()=>rng()-.5)
  function soft(src:Float32Array,r:number) {
    const tmp=new Float32Array(n*n),out=new Float32Array(n*n),w=2*r+1
    for(let j=0;j<n;j++){
      let s=0
      for(let i=-r;i<=r;i++) s+=src[j*n+(i+n)%n]
      for(let i=0;i<n;i++){tmp[j*n+i]=s/w;s+=src[j*n+(i+r+1)%n]-src[j*n+(i-r+n)%n]}
    }
    for(let i=0;i<n;i++){
      let s=0
      for(let j=-r;j<=r;j++) s+=tmp[(j+n)%n*n+i]
      for(let j=0;j<n;j++){out[j*n+i]=s/w;s+=tmp[(j+r+1)%n*n+i]-tmp[(j-r+n)%n*n+i]}
    }
    return out
  }
  for(let k=0;k<9;k++){
    const near=soft(soft(a,2),1),far=soft(soft(a,5),4)
    a=near.map((v,i)=>Math.tanh((v-far[i])*(k<2?24:9)))
  }
  const fine=soft(a,1),out=sheet()
  for(let j=0;j<size;j++) for(let i=0;i<size;i++){
    const x=i/2,z=j/2,p=Math.floor(x),q=Math.floor(z),u=x-p,v=z-q,c=(p+1)%n,d=(q+1)%n*n
    out[j*size+i]=mix(mix(fine[q*n+p],fine[q*n+c],u),mix(fine[d+p],fine[d+c],u),v)
  }
  return out
}

function pack(sheets:Sheet[]) {
  const pixels=new Uint8Array(size*size*4)
  sheets.forEach((s,c)=>{level(s);for(let i=0;i<s.length;i++) pixels[i*4+c]=s[i]*255})
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.anisotropy=lean?2:8
  map.needsUpdate=true
  return map
}

function structures() {
  const shade=Float32Array.from({length:400},random(5)),tilt=Float32Array.from({length:400},random(6)).map(v=>v*tau)
  const dust=cloud(8,5,31,false),veins=cloud(11,5,47,true),grain=cloud(64,3,53,false)
  const cracks=cells(6,11,(a,b,id)=>smooth(b-a,.015,.1)*(.78+.22*shade[id]))
  const gravel=cells(19,12,(a,_,id)=>Math.max(0,1-a/.62)**.6*(.45+.4*shade[id]))
  const stones=cells(8,13,(a,_,id)=>shade[id]>.55?Math.max(0,1-(a/.44)**2)**.5*(.8+.2*shade[id+9]):0)
  const shards=cells(8,17,(a,b,id,dx,dz)=>(.5+(dx*Math.cos(tilt[id])+dz*Math.sin(tilt[id]))*.8)*smooth(b-a,0,.05))
  // Sand und Schnee: ein Netz flacher Mulden mit Körnern, ohne Vorzugsrichtung.
  const sand=cells(13,29,(a,b)=>1-smooth(b-a,.02,.55))
  const pebbles=cells(15,37,(a,_,id)=>shade[id]>.8?Math.max(0,1-(a/.3)**2)**.5:0)
  for(let k=0;k<size*size;k++){
    sand[k]=Math.max(sand[k]*.42+dust[k]*.25+grain[k]*.45,pebbles[k])
    cracks[k]=cracks[k]*.84+dust[k]*.14+grain[k]*.14
    gravel[k]=Math.max(gravel[k]*.82,stones[k])+dust[k]*.1+grain[k]*.14
    shards[k]=shards[k]*.88+dust[k]*.1+grain[k]*.14
    veins[k]=veins[k]*.8+grain[k]*.25
  }
  const blades=scatter(dust.map(v=>v*.55),5200,20,21,(_x,_z,rng)=>{
    const c=(rng()-.5)*.03,h=.3+rng()*.7,w=1.1+rng()*.8,l=11+rng()*8
    return (u,v)=>{
      const t=Math.abs(u)/l,e=Math.abs(v-c*u*u)
      return t<1 && e<w*(1-t*.7)?h*(1-t*.35)*(1-e/w*.4):-1
    }
  })
  const litter=scatter(dust.map(v=>v*.4),1500,17,23,(_x,_z,rng)=>{
    const h=.32+rng()*.68,l=10+rng()*5,w=4+rng()*3,tilt=rng()*.5-.25
    return (u,v)=>{
      const t=u/l,e=v/(w*(1-t*t)**.8)
      return Math.abs(t)<1 && Math.abs(e)<1?clamp(h*(1-Math.abs(e)*.22+tilt*e)-(Math.abs(v)<.7?.17:0),0,1):-1
    }
  })
  return [pack([cracks,gravel,sand,blades]),pack([maze(),litter,veins,shards])]
}

/* ---------- Böden je Biom ---------- */

// Reihenfolge der Strukturen: Risse Kiesel Sand Halme · Labyrinth Laub Kruste Splitter
type Face={lo:number,hi:number,accent:number,amount:number,rock:number,strata:number,pattern:number[],snow?:number,glow?:number}
const faces:[Face,Face][]=[
  [{lo:0x2f6230,hi:0x93bd52,accent:0xe2dc80,amount:.24,rock:0x7a8470,strata:.35,pattern:[0,0,0,.62,0,.38,0,0]},
    {lo:0x513d26,hi:0x9c7a42,accent:0xd8823a,amount:.45,rock:0x747864,strata:.35,pattern:[0,.1,0,.1,0,.8,0,0]}],
  // Schwarze Kruste mit Glutrissen, daneben rostige Schlacke unter heller Asche.
  [{lo:0x443a40,hi:0x84706f,accent:0xff5216,amount:0,rock:0x6b525a,strata:.12,pattern:[.62,0,0,0,0,0,0,.38],glow:.22},
    {lo:0x9a5638,hi:0xdf9f78,accent:0xf3dccb,amount:.36,rock:0x7a5048,strata:.2,pattern:[0,.7,0,0,0,0,0,.3]}],
  [{lo:0xb9a590,hi:0xe9e0d2,accent:0xfaf6ef,amount:.34,rock:0xd08d62,strata:1,pattern:[.82,0,.18,0,0,0,0,0]},
    {lo:0xb07f49,hi:0xddb57a,accent:0xf2d5a0,amount:.3,rock:0xc97f55,strata:1,pattern:[0,.18,.82,0,0,0,0,0]}],
  // Unter der Schneedecke: gefrorener Schotter und blasses Gras, das an dünnen Stellen durchkommt.
  [{lo:0x6a6a6c,hi:0xa9a59a,accent:0xcfeaff,amount:.3,rock:0x7f93b0,strata:.3,pattern:[0,.2,.8,0,0,0,0,0],snow:.86},
    {lo:0x5f7078,hi:0xa3b3a6,accent:0xd2e4ee,amount:.3,rock:0x76899f,strata:.3,pattern:[0,.4,.2,.15,0,0,0,.25],snow:.68}],
  [{lo:0x6f589c,hi:0xc9a4e2,accent:0xffb4dc,amount:.38,rock:0x8a6eb0,strata:.62,pattern:[0,0,0,.7,0,0,0,.3]},
    {lo:0x47608e,hi:0x98b4dc,accent:0xd8f2ff,amount:.36,rock:0x6f68a8,strata:.62,pattern:[.15,0,0,0,0,0,0,.85],glow:.1}],
  [{lo:0xb98b33,hi:0xf2d070,accent:0xfff0b4,amount:.3,rock:0xb29260,strata:.55,pattern:[0,0,0,.66,0,.34,0,0]},
    {lo:0x5d8430,hi:0xabca55,accent:0xf0d668,amount:.28,rock:0xa88c5c,strata:.55,pattern:[0,.2,0,.8,0,0,0,0]}],
  [{lo:0x2b5243,hi:0x8ab56c,accent:0xe0da84,amount:.4,rock:0x5c7066,strata:.2,pattern:[0,0,0,.6,.2,.2,0,0]},
    {lo:0x45382a,hi:0x86724a,accent:0xb89a56,amount:.36,rock:0x53625a,strata:.2,pattern:[.3,0,0,.1,0,.6,0,0]}],
  [{lo:0xdd9c80,hi:0xffdcbc,accent:0xfff3e0,amount:.32,rock:0xdc6f60,strata:1,pattern:[0,.4,.6,0,0,0,0,0]},
    {lo:0xa54659,hi:0xf28d82,accent:0x66dccb,amount:.24,rock:0xc9586a,strata:1,pattern:[0,.3,0,0,.7,0,0,0]}],
  // Helle Bergwiese mit Heidekraut, daneben grauer Granitbruch mit Flechten.
  [{lo:0x55766c,hi:0xaecb9c,accent:0xd0a8ff,amount:.36,rock:0x7b80a6,strata:0,pattern:[0,.22,0,.78,0,0,0,0]},
    {lo:0x62668a,hi:0xadb3d0,accent:0xf0e2c0,amount:.28,rock:0x7278a0,strata:0,pattern:[.35,.25,0,0,0,0,0,.4]}],
  // Schieferblaue Wurzelerde mit Geisteradern, daneben Teppiche rosa Blütenblätter.
  [{lo:0x39426a,hi:0x7480b4,accent:0xd64dff,amount:0,rock:0x5f4a84,strata:.1,pattern:[0,0,0,0,.6,0,0,.4],glow:.17},
    {lo:0x7c3c86,hi:0xd07cc6,accent:0xffc0e8,amount:.4,rock:0x66497f,strata:.1,pattern:[0,0,0,.08,0,.92,0,0]}],
  // 10: Blütenpass
  [{lo:0x3f7a3e,hi:0xbfd260,accent:0xf2f0a2,amount:.24,rock:0x7d8183,strata:.3,pattern:[0,0,0,.84,0,.16,0,0]},
    {lo:0x5c8a42,hi:0xd3cf68,accent:0xffc2d4,amount:.36,rock:0x7a7c82,strata:.3,pattern:[0,0,0,.45,0,.55,0,0]}]
]
// Farben wurzelgezogen speichern: acht Bit reichen dann auch für dunkle Erde.
const root=(hex:number)=>{const c=new T.Color(hex);return [Math.sqrt(c.r),Math.sqrt(c.g),Math.sqrt(c.b)]}
const mixes=faces.map(pair=>pair.map(f=>{
  const lo=new T.Color(f.lo),hi=new T.Color(f.hi)
  return {lo:[lo.r,lo.g,lo.b],hi:[hi.r,hi.g,hi.b],
    rest:[...root(f.accent),f.amount,...root(f.rock),f.strata,...f.pattern,f.snow??0,f.glow??0]}
}))

// Eigene Vorsilbe, weil WGSL Namen wie `trait` reserviert. Samt Lage, Normale und Farbe sind es genau acht Puffer.
export type Ground={position:Float32Array,normal:Float32Array,color:Float32Array,
  soilAccent:Uint8Array,soilRock:Uint8Array,soilFirst:Uint8Array,soilSecond:Uint8Array,soilMarks:Uint8Array}
export function ground(n:number):Ground {
  const bytes=()=>new Uint8Array(n*4)
  return {position:new Float32Array(n*3),normal:new Float32Array(n*3),color:new Float32Array(n*3),
    soilAccent:bytes(),soilRock:bytes(),soilFirst:bytes(),soilSecond:bytes(),soilMarks:bytes()}
}
const sum=new Float32Array(21)
/** Welche der zwei Bodenarten eines Bioms an dieser Stelle liegt, 0..1. */
function variant(b:number,x:number,z:number,h:number,up:number) {
  const patch=noise(x/43+b*7.1,z/39-b*3.3)*.72+noise(x/11.5,z/12.7)*.28
  switch(b){
    case 1: return smooth(patch+(h-44)*.009,.42,.62)
    case 2: return Math.max(smooth(h,7.1,8.2),smooth(patch,.66,.78))
    case 3: return 1-smooth(up*.9+patch*.34+(h-60)*.0035,.86,1.1)
    case 4: return smooth(patch+(1-up)*1.4,.5,.66)
    // Jede Terrasse trägt ihre eigene Saat.
    case 5: return smooth(noise(x/57+Math.floor(h/2.7)*9.7,z/61),.46,.58)
    case 6: return 1-smooth(h+(patch-.5)*9,6.4,8.6)
    case 7: return smooth(h+patch*7,20,29)
    case 8: return smooth(patch+(1-up)*1.5,.48,.66)
    default: return smooth(patch,.44,.64)
  }
}
const byte=(v:number)=>v<=0?0:v>=1?255:Math.round(v*255)
/** Schreibt alle Bodenwerte eines Punkts. `up` ist die y-Komponente der Normalen, `home` der Anteil des Blütenpasses. */
export function paintGround(g:Ground,i:number,x:number,z:number,h:number,up:number,home=0,path=0,wet=0) {
  sum.fill(0)
  let r=0,gr=0,bl=0
  const t=smooth(noise(x/47,z/47)*.6+noise(x/8,z/8)*.4,.33,.67)
  if(home<1) path=Math.max(path,1-(route(x,z).d-.8)/5)
  function add(b:number,weight:number) {
    const m=variant(b,x,z,h,up)
    for(let side=0;side<2;side++){
      const w=weight*(side?m:1-m)
      if(w<=0) continue
      const {lo,hi,rest}=mixes[b][side]
      r+=w*mix(lo[0],hi[0],t);gr+=w*mix(lo[1],hi[1],t);bl+=w*mix(lo[2],hi[2],t)
      for(let k=0;k<18;k++) sum[k]+=w*rest[k]
    }
  }
  if(home>0) add(10,home)
  if(home<1){
    const share=[...mixture(x,z)]
    for(let b=0;b<10;b++) if(share[b]>0) add(b,share[b]*(1-home))
    if(share[1]>.02){
      natural(x,z)
      sum[17]=Math.max(sum[17],crater.lava*1.1,crater.flow*.62*share[1])
    }
    if(share[2]+share[6]+share[7]>.5) {
      const tide=waterAt(x,z)
      if(tide>0) wet=Math.max(wet,1-smooth(h,tide+.1,tide+.9))
    }
  }
  g.color[i*3]=r;g.color[i*3+1]=gr;g.color[i*3+2]=bl
  const a=i*4
  for(let k=0;k<4;k++){
    g.soilAccent[a+k]=byte(sum[k]);g.soilRock[a+k]=byte(sum[4+k])
    g.soilFirst[a+k]=byte(sum[8+k]);g.soilSecond[a+k]=byte(sum[12+k])
  }
  g.soilMarks[a]=byte(sum[16]);g.soilMarks[a+1]=byte(sum[17]);g.soilMarks[a+2]=byte(wet);g.soilMarks[a+3]=byte(path)
}

export function groundGeometry(g:Ground,index:Uint16Array|Uint32Array) {
  const geometry=new T.BufferGeometry()
  for(const key of ['position','normal','color'] as const) geometry.setAttribute(key,new T.BufferAttribute(g[key],3))
  for(const key of ['soilAccent','soilRock','soilFirst','soilSecond','soilMarks'] as const) geometry.setAttribute(key,new T.BufferAttribute(g[key],4,true))
  geometry.setIndex(new T.BufferAttribute(index,1))
  return geometry
}

/* ---------- Stoff ---------- */

/** `near`: Nahkacheln mit Relief. Ferne Kacheln sparen die feinen Schichten, die dort ohnehin verschwimmen. */
export function groundMaterials() {
  const [first,second]=structures()
  function build(close:boolean) {
    const material=new T.MeshLambertNodeMaterial()
    const p=positionWorld,n=normalWorldGeometry,up=n.y
    const accent=attribute<'vec4'>('soilAccent','vec4'),stone=attribute<'vec4'>('soilRock','vec4')
    const here=attribute<'vec4'>('soilFirst','vec4'),there=attribute<'vec4'>('soilSecond','vec4'),marks=attribute<'vec4'>('soilMarks','vec4')
    const light=sun.xz.normalize()
    const reach=cameraPosition.sub(p).length()

    // Zwei Maßstäbe, gegeneinander gedreht und sanft verzerrt: keine Kachel wiederholt sich sichtbar.
    const wide=sample(p.xz.mul(.0079)),medium=sample(p.xz.mul(.059).add(wide.rg.mul(.31)))
    const turned=vec2(p.x.mul(.79).sub(p.z.mul(.61)),p.z.mul(.79).add(p.x.mul(.61)))
    const coarseUV=turned.mul(close?.137:.06).add(wide.gr.mul(.5))
    const pattern=(uv:T.Node<'vec2'>)=>{
      const a=texture(first,uv),b=texture(second,uv)
      return {a,b,h:dot(a,here).add(dot(b,there))}
    }
    const coarse=pattern(coarseUV)
    const uv=p.xz.mul(.34).add(wide.rg.mul(.4))
    const nearby=close?pattern(uv):coarse
    const blur=smoothstep(10,60,reach)
    const crisp=(h:T.Node<'float'>)=>h.sub(.5).mul(1.35).add(.5)
    const height=(close?blend(crisp(nearby.h).mul(.66).add(coarse.h.mul(.34)),coarse.h,blur):coarse.h).clamp(0,1)
    // Ein zur Sonne versetzter zweiter Griff in dieselbe Struktur ergibt scharfe Licht- und Schattenkanten.
    let relief=height.sub(.5).mul(.3) as T.Node<'float'>
    if(!lean){
      const skew=vec2(light.x.mul(.79).sub(light.y.mul(.61)),light.y.mul(.79).add(light.x.mul(.61)))
      relief=coarse.h.sub(pattern(coarseUV.add(skew.mul(.01))).h).mul(1.5)
      if(close) relief=relief.mul(blur.mul(.6).add(.4)).add(nearby.h.sub(pattern(uv.add(light.mul(.008))).h).mul(2.7).mul(blur.oneMinus()))
    }
    const shade=relief.add(1).clamp(.4,1.75)

    const glaze=accent.rgb.mul(accent.rgb)
    const soil=vertexColor().rgb.mul(height.mul(1.5).add(.25)).mul(wide.r.mul(.5).add(.75)).mul(medium.g.mul(.5).add(.75))
    // Dritter Ton in Flecken mit klarer Kante; `amount` bestimmt ihre Fläche.
    const start=accent.a.mul(-.4).add(.68)
    const flecks=smoothstep(start,start.add(.09),medium.r.mul(.62).add(height.mul(.38))).mul(smoothstep(0,.1,accent.a)).mul(.8)
    const meadow=blend(soil,glaze.mul(height.mul(.9).add(.45)),flecks)

    // Wege: festgetretene Erde mit Kieseln, der Rand franst mit dem Untergrund aus.
    const cobble=nearby.a.g
    const track=smoothstep(.5,.66,marks.w.add(medium.r.sub(.5).mul(.34)).add(height.sub(.5).mul(.2)))
    const dirt=blend(vertexColor().rgb,color(0xc59a70),.66).mul(cobble.mul(.95).add(.5)).mul(medium.g.mul(.42).add(.78))
    const floor=blend(meadow,dirt,track.mul(.93))

    // Fels: Grobform aus drei Achsen, darüber Bänder (Sediment) oder Säulen (Basalt).
    const axes=n.abs().pow(5),weights=axes.div(axes.x.add(axes.y).add(axes.z))
    const space=p.mul(vec3(.051,.043,.047)).add(wide.r.mul(.2))
    const folds=sample(space.zy).mul(weights.x).add(sample(space.xz).mul(weights.y)).add(sample(space.xy).mul(weights.z))
    // Bruchflächen in zwei Größen: Jede Facette ist anders geneigt und fängt das Licht anders.
    const facet=(t:T.Node<'vec4'>)=>t.a.mul(.68).add(t.b.mul(.32))
    const q=p.mul(.062).add(folds.ggr.mul(.11))
    let grain=facet(texture(second,q.zy)).mul(weights.x).add(facet(texture(second,q.xy)).mul(weights.z)).add(facet(coarse.b).mul(weights.y))
    if(close && !lean){
      // Aus der Nähe: Klüfte und Bruchstücke.
      const r=p.mul(.24).add(folds.rrg.mul(.17)),split=(t:T.Node<'vec4'>)=>t.r.mul(.62).add(t.g.mul(.38))
      const small=split(texture(first,r.zy)).mul(weights.x).add(split(texture(first,r.xy)).mul(weights.z)).add(split(nearby.a).mul(weights.y))
      grain=blend(grain.mul(.42).add(small.mul(.58)),grain,blur)
    }
    const layer=p.y.add(folds.r.mul(4.4)).add(wide.g.mul(7))
    const strata=(y:T.Node<'float'>)=>sample(vec2(y.mul(.031),y.mul(.0043))).r.mul(.56).add(sample(vec2(y.mul(.127),.37)).r.mul(.44))
    const bands=strata(layer)
    // Harte Schichten stehen vor: oben Licht, darunter eine Schattenkante.
    const ledge=lean?bands.mul(0):bands.sub(strata(layer.add(.62))).mul(2.6).clamp(-.42,.5)
    const pillars=sample(vec2(p.x.mul(.83).add(p.z.mul(.56)).mul(.115),p.y.mul(.0065).add(folds.r.mul(.03)))).g
    const beds=blend(smoothstep(.3,.72,pillars).mul(.95).add(.46),smoothstep(.38,.62,bands).mul(.92).add(.5).add(ledge),stone.a)
    const rim=smoothstep(-.1,.5,dot(n,sun).add(folds.r.sub(.5).mul(.5)))
    const cliff=stone.rgb.mul(stone.rgb).mul(beds).mul(folds.g.mul(1.1).add(.36)).mul(grain.mul(1.7).add(.16))
      .mul(blend(vec3(.78,.88,1.12),vec3(1.16,1.04,.92),rim))
    const bare=smoothstep(.66,.82,up.add(medium.r.sub(.5).mul(.3)).add(folds.g.sub(.5).mul(.16))).oneMinus()
    const body=blend(floor.mul(shade),cliff,bare)

    // Schnee bleibt auf allem liegen, was flach genug ist, und bricht an Graten in Rippen auf.
    const snow=smoothstep(.4,.58,marks.x.mul(smoothstep(.5,.74,up.add(medium.g.sub(.5).mul(.24)))).add(medium.r.sub(.5).mul(.5)).add(height.sub(.5).mul(.2)))
      .mul(track.mul(.62).oneMinus())
    const firn=blend(color(0xb4cdea),color(0xfffaf4),rim.mul(.7).add(height.mul(.3))).mul(shade.mul(.5).add(.5)).mul(height.mul(.34).add(.82))
    const dry=blend(body,firn,snow)

    const soaked=marks.z
    material.colorNode=dry.mul(blend(vec3(1),vec3(.46,.55,.58),soaked)).mul(cloudLight)

    // Glut und Geisteradern sitzen in den Vertiefungen; ab voller Stärke glüht die ganze Fläche.
    const depth=height.oneMinus().mul(.72).add(medium.g.mul(.28))
    const heat=smoothstep(marks.y.oneMinus().mul(.86),marks.y.oneMinus().mul(.86).add(.2),depth).mul(smoothstep(.03,.12,marks.y)).mul(bare.mul(.75).oneMinus())
    const breathe=sin(clock.mul(.8).add(wide.r.mul(21)).add(medium.r.mul(6))).mul(.2).add(.86)
    const ember=blend(glaze,vec3(1.25,.86,.42).mul(glaze.add(.25)),heat.mul(heat).mul(marks.y))
    material.emissiveNode=ember.mul(heat).mul(breathe).mul(1.7)
    return material
  }
  return {near:build(true),far:build(false)}
}

/** Für andere Stellen, die die Grundfarbe eines Orts brauchen. */
export const soilOf=(x:number,z:number)=>biome(x,z)

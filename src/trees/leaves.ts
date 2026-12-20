import * as T from 'three/webgpu'
import { clamp, mix, random, tau } from '../geometry'

// Laubkarten: jedes Biom malt seine Blattbüschel einmal selbst in eine kleine Canvas-Tafel.
// Die Tafel trägt nur Helligkeit und feine Farbtöne, die Baumfarbe kommt aus den Eckpunkten.

export type Brush=CanvasRenderingContext2D
type Dice=()=>number
export type Painter=(b:Brush,rng:Dice)=>void
/** Ausschnitt der Tafel. v läuft vom Ansatz (0) zur Spitze (1). */
export type Tile={u:number,v:number,s:number}
export const px=256
export const cutoff=.42

type RGB=readonly [number,number,number]
const white:RGB=[255,255,255]
const keys:RGB[]=[[52,70,92],[168,186,178],[255,251,234]]
/** Leuchtstufe eines Blatts: kühler Schatten, ruhige Mitte, warmes Licht. */
export function ink(t:number,tint:RGB=white) {
  const u=clamp(t,0,1)*2,i=u<1?0:1
  const c=[0,1,2].map(k=>Math.round(mix(keys[i][k],keys[i+1][k],u-i)*tint[k]/255))
  return `rgb(${c.join()})`
}

/** Ein Blatt der Länge s, Ansatz im Ursprung, Spitze nach oben (-y). */
export type Leaf=(b:Brush,s:number,t:number,rng:Dice)=>void
type Outline=(b:Brush,s:number)=>void

// Zwei verschieden helle Hälften und eine Rippe geben auch kleinen Blättern Form.
export function blade(outline:Outline,tint:RGB=white,rib=.05):Leaf {
  return (b,s,t)=>{
    for(const side of [1,-1]){
      b.save()
      b.scale(side,1)
      b.fillStyle=ink(side>0?t:t-.15,tint)
      b.beginPath()
      b.moveTo(0,0)
      outline(b,s)
      b.lineTo(-.6,0)
      b.fill()
      b.restore()
    }
    if(!rib) return
    b.strokeStyle=ink(t+.17,tint)
    b.lineWidth=Math.max(.6,s*rib)
    b.beginPath();b.moveTo(0,s*.14);b.lineTo(0,-s*.82);b.stroke()
  }
}
export const oval:Outline=(b,s)=>b.bezierCurveTo(.4*s,-.16*s,.4*s,-.7*s,0,-s)
export const lance:Outline=(b,s)=>b.bezierCurveTo(.19*s,-.2*s,.15*s,-.72*s,0,-s)
export const heart:Outline=(b,s)=>b.bezierCurveTo(.56*s,.2*s,.66*s,-.5*s,0,-s)
export const oak:Outline=(b,s)=>{
  b.quadraticCurveTo(.2*s,-.02*s,.16*s,-.18*s)
  b.quadraticCurveTo(.44*s,-.18*s,.22*s,-.38*s)
  b.quadraticCurveTo(.52*s,-.42*s,.25*s,-.62*s)
  b.quadraticCurveTo(.42*s,-.72*s,.16*s,-.82*s)
  b.quadraticCurveTo(.16*s,-.98*s,0,-s)
}
const lines=(points:number[][]):Outline=>(b,s)=>points.forEach(([x,y])=>b.lineTo(x*s,-y*s))
export const maple=lines([[.12,.1],[.46,.02],[.36,.2],[.66,.42],[.44,.45],[.5,.62],[.24,.52],[.17,.72],[0,1]])
export const fan:Outline=(b,s)=>{
  b.lineTo(.05*s,-.3*s)
  b.quadraticCurveTo(.3*s,-.5*s,.62*s,-.62*s)
  b.quadraticCurveTo(.5*s,-.9*s,.22*s,-s)
  b.quadraticCurveTo(.12*s,-.98*s,.03*s,-.8*s)
}
export const flame:Outline=(b,s)=>{
  b.bezierCurveTo(.42*s,-.1*s,.1*s,-.45*s,.3*s,-.62*s)
  b.bezierCurveTo(.16*s,-.62*s,.1*s,-.8*s,0,-s)
}
export const coin:Leaf=(b,s,t)=>{
  const r=s*.46
  b.fillStyle=ink(t);b.beginPath();b.arc(0,-r,r,0,tau);b.fill()
  b.fillStyle=ink(t-.16);b.beginPath();b.arc(0,-r,r,tau*.25,tau*.75);b.fill()
}

/** Fünf Blütenblätter mit Kerbe, dunklem Herzen und hellem Stempel. */
export function blossom(tones:RGB[],heart:string,eye='#ffe9a0',pointed=false):Leaf {
  return (b,s,t,rng)=>{
    const tint=tones[Math.floor(rng()*tones.length)],r=s*.62
    b.save()
    b.translate(0,-r*.7)
    for(let j=0;j<5;j++){
      b.rotate(tau/5)
      b.fillStyle=ink(t-.05+.1*(j%2),tint)
      b.beginPath()
      b.moveTo(0,0)
      if(pointed) {
        b.quadraticCurveTo(-.5*r,-.42*r,0,-1.12*r)
        b.quadraticCurveTo(.5*r,-.42*r,0,0)
      } else {
        b.bezierCurveTo(-.74*r,-.25*r,-.58*r,-r,-.18*r,-r)
        b.lineTo(0,-.82*r)
        b.lineTo(.18*r,-r)
        b.bezierCurveTo(.58*r,-r,.74*r,-.25*r,0,0)
      }
      b.fill()
    }
    b.fillStyle=heart
    b.beginPath();b.arc(0,0,r*.25,0,tau);b.fill()
    b.fillStyle=eye
    b.beginPath();b.arc(0,0,r*.11,0,tau);b.fill()
    b.restore()
  }
}

/** Bündel langer Nadeln, wie an Kiefern. */
export const burst:Leaf=(b,s,t,rng)=>{
  for(let i=0;i<21;i++){
    const a=(i/20-.5)*3.5+(rng()-.5)*.2,l=s*(.74+rng()*.3)
    b.strokeStyle=ink(t-.12+rng()*.3)
    b.lineWidth=2.1
    b.beginPath()
    b.moveTo(0,0)
    b.quadraticCurveTo(Math.sin(a)*l*.55,-Math.cos(a)*l*.6,Math.sin(a)*l,-Math.cos(a)*l+l*.07)
    b.stroke()
  }
}

/** Rundes Büschel: hinten dunkel, vorn hell, am Rand zeigen die Blätter nach außen. */
export const mass=(leaf:Leaf,n:number,size:number,loose=.8,round=1):Painter=>(b,rng)=>{
  for(let i=0;i<n;i++){
    const q=i/n,s=size*(.72+rng()*.56),a=i*2.4+rng()*.8
    const r=(px*.485-s*.86)*Math.sqrt(rng())
    b.save()
    b.translate(px/2+Math.cos(a)*r,px/2+Math.sin(a)*r*round)
    b.rotate(a+Math.PI/2+(rng()-.5)*2*loose)
    b.translate(0,s*.2)
    leaf(b,s,.04+.6*q+.34*rng(),rng)
    b.restore()
  }
}

/** Beblätterter Zweig, der vom unteren Rand zur Spitze wächst. */
export const spray=(leaf:Leaf,size:number,{pairs=8,twigs=3,angle=.85,wood='#5c4a48',droop=0}={}):Painter=>(b,rng)=>{
  function shoot(x:number,y:number,a:number,length:number,level:number,tone:number){
    const step=length/pairs
    let [u,w,d]=[x,y,a]
    const points:number[][]=[]
    for(let i=0;i<=pairs;i++){
      points.push([u,w,d])
      d+=(rng()-.5)*.17+droop*Math.sign(a||.01)/pairs
      u+=Math.sin(d)*step;w-=Math.cos(d)*step
    }
    if(level) for(let i=0;i<twigs*2;i++){
      const k=1+Math.floor(i*(pairs-2)/(twigs*2)),p=points[k],side=i%2?1:-1
      shoot(p[0],p[1],p[2]+side*(.8+rng()*.25),length*(.56-.32*k/pairs),0,.06+.5*k/pairs+rng()*.14)
    }
    b.strokeStyle=wood
    b.lineWidth=level?3.4:1.9
    b.beginPath()
    points.forEach(([x,y],i)=>i?b.lineTo(x,y):b.moveTo(x,y))
    b.stroke()
    for(let i=1;i<=pairs;i++) for(const side of i===pairs?[0]:[-1,1]){
      const p=points[i],s=size*(level?1:.84)*(.76+rng()*.4)*(1-.25*i/pairs)
      b.save()
      b.translate(p[0],p[1])
      b.rotate(p[2]+side*(angle+(rng()-.5)*.4))
      leaf(b,s,tone+rng()*.34+(side>0?.08:0),rng)
      b.restore()
    }
  }
  shoot(px/2,px-3,0,px-size*.92-8,1,.56)
}

/** Nadelwedel: gefiederter Ast mit zwei Lagen kurzer Nadeln. */
export const bough=({twigs=10,needle=15,angle=.98,width=116,thick=2.1}={}):Painter=>(b,rng)=>{
  const stem=(x:number,y:number,a:number,length:number,tone:number)=>{
    const u=Math.sin(a),w=-Math.cos(a)
    for(const layer of [0,1]) for(let d=3;d<length;d+=2.5) for(const side of [-1,1]){
      const c=a+side*(.82-.42*d/length+(rng()-.5)*.36),l=needle*(layer?.82:1.05)*(1-.44*d/length)*(.75+rng()*.4)
      b.strokeStyle=ink(tone+(layer?.3:-.1)+rng()*.28+.12*d/length)
      b.lineWidth=layer?thick*.78:thick*1.2
      b.beginPath()
      b.moveTo(x+u*d,y+w*d)
      b.lineTo(x+u*d+Math.sin(c)*l,y+w*d-Math.cos(c)*l)
      b.stroke()
    }
    b.strokeStyle='#6a564c'
    b.lineWidth=1.5
    b.beginPath();b.moveTo(x,y);b.lineTo(x+u*length*.8,y+w*length*.8);b.stroke()
  }
  for(let i=0;i<twigs;i++){
    const t=i/twigs,env=Math.sin(Math.PI*Math.min(1,t*.8+.2))**.62
    for(const side of [-1,1]) stem(px/2,px-8-t*(px-46),side*(angle-.46*t+(rng()-.5)*.12),Math.max(16,width*env*(.88+rng()*.16)),.14+.3*t)
  }
  stem(px/2,px-2,0,px-18,.46)
}

/** Gefiederter Wedel für Palmen und Farne. `lobes` zerlegt jede Fieder nochmals. */
export const frond=({pairs=19,width=112,broad=.11,lobes=0,tip=.5}={}):Painter=>(b,rng)=>{
  for(let i=0;i<pairs;i++){
    const t=i/pairs,y=px-14-t*(px-34)
    const env=Math.sin(Math.PI*clamp(t*.82+.17,0,1))**.7,length=width*env*(.94+rng()*.1)
    for(const side of [-1,1]){
      b.save()
      b.translate(px/2,y)
      b.rotate(side*(1.22-tip*t+(rng()-.5)*.07))
      if(lobes) for(let k=0;k<lobes;k++){
        const q=k/lobes,s=Math.min(length*.3,(px-34)/pairs*.74)*(1-.6*q)
        for(const w of [-1,1]){
          b.save()
          b.translate(0,-length*q)
          b.rotate(w*1.02)
          blade(oval,white,0)(b,s,.3+.42*t+.25*rng()+(w>0?.1:0),rng)
          b.restore()
        }
      } else {
        const w=length*broad
        for(const half of [-1,1]){
          b.fillStyle=ink(.26+.46*t+rng()*.26+(half===side?.14:-.08))
          b.beginPath()
          b.moveTo(0,0)
          b.bezierCurveTo(half*w,-length*.2,half*w*.9,-length*.7,0,-length)
          b.fill()
        }
      }
      b.restore()
    }
  }
  b.strokeStyle='#b7a679'
  b.lineWidth=4
  b.beginPath();b.moveTo(px/2,px);b.lineTo(px/2,18);b.stroke()
}

/** Hängende Triebe: Ansatz unten in der Tafel, im Baum nach unten gehängt. */
export const strands=(leaf:Leaf,size:number,{count=5,pairs=15,spread=.74,angle=.42}={}):Painter=>(b,rng)=>{
  for(let i=0;i<count*2;i++){
    const back=i<count,k=(i%count+.5)/count-.5,length=(px-size-10)*(.62+rng()*.38)
    const x0=px/2+k*px*spread*.8+(back?9:0),phase=rng()*tau
    const at=(t:number)=>x0+Math.sin(t*4.4+phase)*6+k*px*.2*t
    b.strokeStyle=back?'#4a4a52':'#75665a'
    b.lineWidth=1.5
    b.beginPath()
    for(let j=0;j<=12;j++) b.lineTo(at(j/12),px-2-length*j/12)
    b.stroke()
    for(let j=0;j<=pairs;j++) for(const side of [-1,1]){
      const t=j/pairs
      b.save()
      b.translate(at(t),px-2-length*t)
      b.rotate(side*(angle+rng()*.3)*(j===pairs?.3:1))
      leaf(b,size*(.7+rng()*.5)*(1-.3*t),(back?.05:.46)+.2*t+rng()*.3,rng)
      b.restore()
    }
  }
}

/** Flechtenbart oder Wurzelvorhang aus welligen Fäden. */
export const beard=(count=110,thick=1.9):Painter=>(b,rng)=>{
  for(let i=0;i<count;i++){
    const q=i/count,k=rng()-.5,length=(px-8)*(.3+.7*(1-Math.abs(k)*1.1)*rng()**.5),phase=rng()*tau,wave=3+rng()*6
    b.strokeStyle=ink(.06+.62*q+rng()*.28)
    b.lineWidth=thick*(.7+rng()*.7)
    b.beginPath()
    for(let j=0;j<=9;j++){
      const t=j/9
      b.lineTo(px/2+k*px*.88+Math.sin(t*5+phase)*wave*t,px-1-length*t)
    }
    b.stroke()
  }
}

/** Verzweigter Fächer einer Gorgonie mit feinen Querstegen. */
export const lattice=():Painter=>(b,rng)=>{
  b.lineCap='round'
  function grow(x:number,y:number,a:number,w:number,n:number){
    const length=19+rng()*13,u=x+Math.sin(a)*length,v=y-Math.cos(a)*length
    if(n<0 || Math.hypot(u-px/2,(v-px*.52)*1.03)>px*.47 && n<8) return
    b.strokeStyle=ink(.34+rng()*.2+.42*(1-v/px))
    b.lineWidth=w
    b.beginPath()
    b.moveTo(x,y)
    b.quadraticCurveTo(x+Math.sin(a+.2)*length*.5,y-Math.cos(a+.2)*length*.5,u,v)
    b.stroke()
    for(let i=0;i<3;i++){
      const c=a+(rng()<.5?-1:1)*(1.1+rng()*.5),l=8+rng()*13,p=.2+i*.3
      b.lineWidth=2.3
      b.beginPath()
      b.moveTo(mix(x,u,p),mix(y,v,p))
      b.lineTo(mix(x,u,p)+Math.sin(c)*l,mix(y,v,p)-Math.cos(c)*l)
      b.stroke()
    }
    const spread=.3+rng()*.24
    grow(u,v,a-spread+(rng()-.5)*.1,Math.max(2.9,w*.76),n-1)
    grow(u,v,a+spread+(rng()-.5)*.1,Math.max(2.9,w*.76),n-1)
  }
  for(const a of [-1.05,-.52,0,.52,1.05]) grow(px/2,px-4,a,9-Math.abs(a)*2,8)
}

/** Ähren an langen Halmen. */
export const ears=(count=15):Painter=>(b,rng)=>{
  for(let i=0;i<count;i++){
    const q=i/count,k=((i*.618034)%1-.5),x=px/2+k*px*.44,top=26+rng()*64+Math.abs(k)*50,u=px/2+k*px*.82
    const t=.12+q*.62
    b.strokeStyle=ink(t)
    b.lineWidth=3
    b.beginPath();b.moveTo(x,px);b.quadraticCurveTo(x,px*.55,u,top+44);b.stroke()
    for(let j=0;j<9;j++) for(const side of [-1,1]){
      b.save()
      b.translate(u+k*j*1.2,top+44-j*5.4)
      b.rotate(k*.8+side*.42)
      blade(lance,white,.06)(b,17,t+.16+rng()*.28,rng)
      b.strokeStyle=ink(t+.3)
      b.lineWidth=1.1
      b.beginPath();b.moveTo(0,-8);b.lineTo(side*3,-31);b.stroke()
      b.restore()
    }
  }
}

/** Weiche Polypen oder Schneepolster: dichte Tupfer mit hellem Oberrand. */
export const dabs=(count=240,size=12,hollow=0):Painter=>(b,rng)=>{
  for(let i=0;i<count;i++){
    const q=i/count,a=i*2.4,r=(px*.485-size)*Math.sqrt(rng()),s=size*(.6+rng()*.6)
    const x=px/2+Math.cos(a)*r,y=px/2+Math.sin(a)*r,t=.08+q*.6+rng()*.2
    b.fillStyle=ink(t);b.beginPath();b.arc(x,y,s,0,tau);b.fill()
    b.fillStyle=ink(t+.26);b.beginPath();b.arc(x-s*.18,y-s*.24,s*.62,0,tau);b.fill()
    if(hollow){b.fillStyle=ink(t-.4);b.beginPath();b.arc(x,y,s*hollow,0,tau);b.fill()}
  }
}

function brush(size:number) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  return canvas.getContext('2d',{willReadFrequently:true})!
}

// Eigene Verkleinerungsstufen: Farbe nach Deckung gewichtet, Deckung je Kachel gehalten.
// Sonst würden Kronen in der Ferne durchsichtig und bekämen dunkle Säume.
function chain(base:Uint8ClampedArray,size:number,cells:number) {
  const average=(tile:number)=>{
    const u=tile%cells*px,v=Math.floor(tile/cells)*px,sum=[0,0,0,0]
    for(let y=v;y<v+px;y++) for(let x=u;x<u+px;x++){
      const k=(y*size+x)*4,a=base[k+3]
      sum[0]+=base[k]*a;sum[1]+=base[k+1]*a;sum[2]+=base[k+2]*a;sum[3]+=a
    }
    const n=Math.max(1,sum[3])
    return {u,v,rgb:[sum[0]/n,sum[1]/n,sum[2]/n]}
  }
  const cover:number[]=[]
  for(let tile=0;tile<cells*cells;tile++){
    const {u,v,rgb}=average(tile)
    let solid=0
    for(let y=v;y<v+px;y++) for(let x=u;x<u+px;x++){
      const k=(y*size+x)*4
      if(base[k+3]>cutoff*255) solid++
      if(base[k+3]<14) for(let c=0;c<3;c++) base[k+c]=rgb[c]
    }
    cover.push(solid/(px*px))
  }
  const levels=[{data:new Uint8Array(base),width:size,height:size}]
  let prior=Float32Array.from(base),wide=size
  for(let cell=px/2;cell>=4;cell/=2){
    const w=wide/2,next=new Float32Array(w*w*4)
    for(let y=0;y<w;y++) for(let x=0;x<w;x++){
      const k=(y*w+x)*4
      let a=0
      for(const [i,j] of [[0,0],[1,0],[0,1],[1,1]]){
        const n=((2*y+j)*wide+2*x+i)*4,f=prior[n+3]+.5
        for(let c=0;c<3;c++) next[k+c]+=prior[n+c]*f
        next[k+3]+=prior[n+3]*.25
        a+=f
      }
      for(let c=0;c<3;c++) next[k+c]/=a
    }
    const data=new Uint8Array(w*w*4)
    for(let tile=0;tile<cells*cells;tile++){
      const u=tile%cells*cell,v=Math.floor(tile/cells)*cell
      const alphas:number[]=[]
      for(let y=v;y<v+cell;y++) for(let x=u;x<u+cell;x++) alphas.push(next[(y*w+x)*4+3])
      const line=alphas.slice().sort((a,b)=>b-a)[Math.min(alphas.length-1,Math.floor(cover[tile]*alphas.length))]
      const gain=clamp(cutoff*255/Math.max(1,line),.5,6)
      for(let y=v;y<v+cell;y++) for(let x=u;x<u+cell;x++){
        const k=(y*w+x)*4
        for(let c=0;c<3;c++) data[k+c]=next[k+c]
        data[k+3]=Math.min(255,next[k+3]*gain)
      }
    }
    levels.push({data,width:w,height:w})
    prior=next;wide=w
  }
  return levels
}

export function atlas<K extends string>(painters:Record<K,Painter>) {
  const names=Object.keys(painters) as K[]
  const cells=Math.max(1,Math.ceil(Math.sqrt(names.length))),size=cells*px
  const b=brush(size),tiles={} as Record<K,Tile>
  names.forEach((name,i)=>{
    const u=i%cells,v=Math.floor(i/cells)
    b.save()
    b.beginPath();b.rect(u*px+2,v*px+2,px-4,px-4);b.clip()
    b.translate(u*px,v*px)
    b.lineJoin='round'
    painters[name](b,random(i*977+51))
    b.restore()
    tiles[name]={u:u/cells,v:v/cells,s:1/cells}
  })
  const levels=chain(b.getImageData(0,0,size,size).data,size,cells)
  const map=new T.DataTexture(levels[0].data,size,size)
  map.mipmaps=levels
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return {map,tiles}
}

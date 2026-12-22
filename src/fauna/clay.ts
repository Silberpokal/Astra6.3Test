import * as T from 'three/webgpu'
import { clamp, mix, noise, random, smooth, tau, type Point, type Tint } from '../geometry'

// Formwerkstatt der Tiere: gerundete Züge durch Querschnitte statt gestapelter Kugeln.
// Jeder Punkt kennt sein Gelenk. 3.5 heißt: halb an Gelenk 3, halb an Gelenk 4.

/** Ein Oberflächenpunkt beim Bemalen. Pinsel lesen Lage und Normale und setzen die Farbe. */
export type Dab={
  x:number,y:number,z:number,nx:number,ny:number,nz:number
  /** 0..1 entlang der Form. */
  s:number
  /** 0..1 rundum: 0 links (+x), .25 oben, .5 rechts, .75 unten. */
  a:number
  tint:T.Color,ink:T.Color
  /** Deckkraft des Musters in Tintenfarbe. */
  mark:number
  /** Selbstleuchten. */
  glow:number
  /** Stärke der Fell- oder Federstruktur. */
  grain:number
}
export type Brush=(d:Dab)=>void
/** Musterkanal des gemeinsamen Atlas. */
export const weave={fur:0,rosette:1,plate:2,feather:3} as const

/** Querschnitt: Mitte, halbe Breite, halbe Höhe, Gelenk. */
export type Cut=readonly [x:number,y:number,z:number,w:number,h:number,joint:number]
export type Part={from:number,to:number}
type Loft={brush:Brush,sides?:number,steps?:number,caps?:readonly [number,number],up?:Point,
  weave?:number,wrap?:readonly [around:number,along:number],square?:number}
type Leaf={camber?:number,bend?:number,steps?:number,root?:number,peak?:number,blunt?:number,weave?:number}

const scratch=new T.Color()
export const shade=(a:Tint,b:Tint,t:number)=>new T.Color(a).lerp(scratch.set(b),clamp(t,0,1))

/** Weicher Übergang von 0 bei a nach 1 bei b, auch fallend (a>b). */
export const fade=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}

export const flat=(c:Tint,o:{glow?:number,grain?:number}={}):Brush=>d=>{
  d.tint.set(c);d.ink.set(c);d.mark=0;d.glow=o.glow??0;d.grain=o.grain??.12
}
/** Fell mit dunklem Rücken und hellem Bauch. `at`: Höhe der Grenze in der Normalen, `soft`: Breite. */
export function coat(o:{top:Tint,low:Tint,ink?:Tint,mark?:number,at?:number,soft?:number,patch?:number,grain?:number,glow?:number}):Brush {
  const top=new T.Color(o.top),low=new T.Color(o.low),ink=new T.Color(o.ink??o.top)
  const at=o.at??-.25,soft=o.soft??.5,patch=o.patch??.5
  return d=>{
    const n=noise(d.x*9+d.z*7+31,d.y*9-d.z*5+17)
    const t=smooth(d.ny+(n-.5)*patch,at-soft/2,at+soft/2)
    d.tint.copy(low).lerp(top,t).multiplyScalar(.92+n*.16)
    d.ink.copy(ink)
    d.mark=(o.mark??0)*t
    d.grain=o.grain??.34
    d.glow=o.glow??0
  }
}
export const then=(...brushes:Brush[]):Brush=>d=>{for(const brush of brushes) brush(d)}
/** Färbt nur dort, wo `mask` über null liegt. */
export const over=(c:Tint,mask:(d:Dab)=>number,glow=0):Brush=>{
  const color=new T.Color(c)
  return d=>{
    const m=clamp(mask(d),0,1)
    d.tint.lerp(color,m)
    d.mark*=1-m
    if(glow) d.glow=mix(d.glow,glow,m)
  }
}

export class Clay {
  readonly position:number[]=[]
  readonly normal:number[]=[]
  readonly tint:number[]=[]
  readonly ink:number[]=[]
  readonly weave:number[]=[]
  readonly joint:number[]=[]
  readonly index:number[]=[]
  private readonly dab:Dab={x:0,y:0,z:0,nx:0,ny:1,nz:0,s:0,a:0,tint:new T.Color(),ink:new T.Color(),mark:0,glow:0,grain:0}
  private along:number[]=[]
  private around:number[]=[]

  /** `q`: 1 nah, kleiner für die Ferne. */
  constructor(readonly q=1) {}
  get fine(){return this.q>.75}
  private get count(){return this.position.length/3}
  private add(x:number,y:number,z:number,joint:number,s:number,a:number,u:number,v:number,kind:number){
    this.position.push(x,y,z)
    this.joint.push(joint)
    this.weave.push(u,v,kind,0)
    this.along.push(s);this.around.push(a)
    return this.count-1
  }

  /** Normalen und Farbe eines fertigen Teils. `welds`: Punktpaare an einer Naht. */
  private finish(from:number,index:number,brush:Brush,welds:readonly (readonly number[])[]=[]):Part {
    const {position:p,normal:n,index:tri}=this,to=this.count
    for(let i=from;i<to;i++) n.push(0,0,0)
    for(let i=index;i<tri.length;i+=3){
      const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
      for(const k of [a,b,c]){n[k]+=x;n[k+1]+=y;n[k+2]+=z}
    }
    for(const group of welds) for(let axis=0;axis<3;axis++){
      let sum=0
      for(const i of group) sum+=n[i*3+axis]
      for(const i of group) n[i*3+axis]=sum
    }
    const d=this.dab
    for(let i=from;i<to;i++){
      const k=i*3,l=Math.hypot(n[k],n[k+1],n[k+2])||1
      n[k]/=l;n[k+1]/=l;n[k+2]/=l
      d.x=p[k];d.y=p[k+1];d.z=p[k+2];d.nx=n[k];d.ny=n[k+1];d.nz=n[k+2]
      d.s=this.along[i];d.a=this.around[i]
      d.mark=d.glow=d.grain=0
      brush(d)
      this.tint.push(d.tint.r,d.tint.g,d.tint.b,d.glow)
      this.ink.push(d.ink.r,d.ink.g,d.ink.b,d.mark)
      this.weave[i*4+3]=d.grain
    }
    return {from,to}
  }

  /** Runder Zug durch Querschnitte: Rumpf, Hals, Kopf, Bein, Horn. */
  loft(cuts:readonly Cut[],o:Loft):Part {
    const from=this.count,start=this.index.length
    const sides=Math.max(4,Math.round((o.sides??12)*this.q)),steps=Math.max(1,Math.round((o.steps??3)*this.q))
    const around=Math.max(1,Math.round(o.wrap?.[0]??3)),repeat=o.wrap?.[1]??2.2,kind=o.weave??0
    const square=o.square??1
    // Hermite über Sehnenlängen: kein Überschwingen bei ungleichen Abständen.
    const gaps=cuts.slice(1).map((c,i)=>Math.max(1e-4,Math.hypot(c[0]-cuts[i][0],c[1]-cuts[i][1],c[2]-cuts[i][2])))
    const slope=(i:number,k:number)=>{
      if(i===0) return (cuts[1][k]-cuts[0][k])/gaps[0]
      if(i===cuts.length-1) return (cuts[i][k]-cuts[i-1][k])/gaps[i-1]
      const a=(cuts[i][k]-cuts[i-1][k])/gaps[i-1],b=(cuts[i+1][k]-cuts[i][k])/gaps[i]
      return (a*gaps[i]+b*gaps[i-1])/(gaps[i]+gaps[i-1])
    }
    type Ring=[x:number,y:number,z:number,w:number,h:number,joint:number,tx:number,ty:number,tz:number]
    const rings:Ring[]=[]
    for(let i=0;i<gaps.length;i++) for(let j=0;j<steps+Number(i===gaps.length-1);j++){
      const t=j/steps,g=gaps[i],t2=t*t,t3=t2*t
      const value=(k:number)=>(2*t3-3*t2+1)*cuts[i][k]+(t3-2*t2+t)*g*slope(i,k)+(3*t2-2*t3)*cuts[i+1][k]+(t3-t2)*g*slope(i+1,k)
      const rate=(k:number)=>(6*t2-6*t)*(cuts[i][k]-cuts[i+1][k])/g+(3*t2-4*t+1)*slope(i,k)+(3*t2-2*t)*slope(i+1,k)
      const l=Math.hypot(rate(0),rate(1),rate(2))||1
      const ease=t*t*(3-2*t)
      const j0=cuts[i][5],j1=cuts[i+1][5]
      rings.push([value(0),value(1),value(2),Math.max(.0005,value(3)),Math.max(.0005,value(4)),
        // Gelenke mischen nur zwischen Nachbarn einer Kette.
        Math.abs(j1-j0)<=1?mix(j0,j1,Number.isInteger(j0)&&Number.isInteger(j1)?ease:t):t<.5?j0:j1,
        rate(0)/l,rate(1)/l,rate(2)/l])
    }
    const first=rings[0],ty=first[7]
    const up=new T.Vector3(...(o.up??(Math.abs(ty)>.86?(ty>0?[0,0,-1]:[0,0,1]):[0,1,0]) as Point))
    const right=new T.Vector3(),axis=new T.Vector3()
    let length=0
    const ends:number[]=[]
    const ring=(r:Ring,scale:number,push:number,s:number,v:number)=>{
      axis.set(r[6],r[7],r[8])
      up.addScaledVector(axis,-up.dot(axis)).normalize()
      right.crossVectors(up,axis)
      const base=this.count
      for(let j=0;j<=sides;j++){
        const a=j/sides*tau
        let c=Math.cos(a),q=Math.sin(a)
        if(square!==1){c=Math.sign(c)*Math.abs(c)**square;q=Math.sign(q)*Math.abs(q)**square}
        const w=r[3]*scale*c,h=r[4]*scale*q
        this.add(r[0]+right.x*w+up.x*h+axis.x*push,r[1]+right.y*w+up.y*h+axis.y*push,r[2]+right.z*w+up.z*h+axis.z*push,
          r[5],s,j/sides,j/sides*around,v*repeat,kind)
      }
      return base
    }
    const rows:number[]=[]
    const bulge=this.fine?2:1
    const round=(r:Ring,k:number,at:number)=>k*Math.min(r[3],r[4])*at
    const caps=o.caps??[1,1]
    const r0=rings[0],r1=rings[rings.length-1]
    if(caps[0]) for(let j=bulge;j>0;j--){
      const a=j/(bulge+1)*Math.PI/2
      rows.push(ring(r0,Math.cos(a),-round(r0,caps[0],Math.sin(a)),0,-round(r0,caps[0],Math.sin(a))))
    }
    for(const [i,r] of rings.entries()){
      if(i) length+=Math.hypot(r[0]-rings[i-1][0],r[1]-rings[i-1][1],r[2]-rings[i-1][2])
      rows.push(ring(r,1,0,i/(rings.length-1),length))
    }
    if(caps[1]) for(let j=1;j<=bulge;j++){
      const a=j/(bulge+1)*Math.PI/2
      rows.push(ring(r1,Math.cos(a),round(r1,caps[1],Math.sin(a)),1,length+round(r1,caps[1],Math.sin(a))))
    }
    for(let i=1;i<rows.length;i++) for(let j=0;j<sides;j++){
      const a=rows[i-1]+j,c=rows[i]+j
      this.index.push(a,a+1,c,a+1,c+1,c)
    }
    for(const [r,k,row,s] of [[r0,-caps[0],rows[0],0],[r1,caps[1],rows[rows.length-1],1]] as const){
      const push=round(r,k,1)
      const pole=this.add(r[0]+r[6]*push,r[1]+r[7]*push,r[2]+r[8]*push,r[5],s,.25,0,s*length*repeat,kind)
      ends.push(pole)
      for(let j=0;j<sides;j++) if(s) this.index.push(row+j,row+j+1,pole); else this.index.push(row+j+1,row+j,pole)
    }
    return this.finish(from,start,o.brush,rows.map(row=>[row,row+sides]))
  }

  /** Ellipsoid, Pole vorn und hinten. */
  ball(at:Point,radius:Point,joint:number,brush:Brush,o:{turn?:Point,sides?:number,weave?:number,wrap?:readonly [number,number]}={}):Part {
    const from=this.count,start=this.index.length
    const sides=Math.max(5,Math.round((o.sides??10)*this.q)),rows=Math.max(3,Math.round(sides*.6))
    const spin=new T.Quaternion().setFromEuler(new T.Euler(...(o.turn??[0,0,0]))),v=new T.Vector3()
    const welds:number[][]=[]
    for(let i=0;i<=rows;i++){
      const b=i/rows*Math.PI,row=this.count
      for(let j=0;j<=sides;j++){
        const a=j/sides*tau
        v.set(Math.cos(a)*Math.sin(b)*radius[0],Math.sin(a)*Math.sin(b)*radius[1],-Math.cos(b)*radius[2]).applyQuaternion(spin)
        this.add(at[0]+v.x,at[1]+v.y,at[2]+v.z,joint,i/rows,j/sides,j/sides*Math.round(o.wrap?.[0]??2),i/rows*(o.wrap?.[1]??1),o.weave??0)
        if(i && j){
          const k=row+j
          this.index.push(k-sides-2,k-sides-1,k-1,k-sides-1,k,k-1)
        }
      }
      welds.push(i && i<rows?[row,row+sides]:Array.from({length:sides+1},(_,j)=>row+j))
    }
    return this.finish(from,start,brush,welds)
  }

  /** Feder, Ohr, Flosse, Blatt: eine gewölbte Fläche. `face`: Seite, zu der die Mitte steht. */
  leaf(base:Point,tip:Point,width:number,face:Point,joint:number|readonly [number,number],brush:Brush,o:Leaf={}):Part {
    const from=this.count,start=this.index.length
    const steps=Math.max(2,Math.round((o.steps??4)*this.q)),camber=o.camber??.22,bend=o.bend??0
    const root=o.root??.3,peak=o.peak??.45,blunt=o.blunt??0
    const dir=new T.Vector3(tip[0]-base[0],tip[1]-base[1],tip[2]-base[2]),length=dir.length()
    dir.normalize()
    const f=new T.Vector3(...face).addScaledVector(dir,-dir.dot(new T.Vector3(...face))).normalize()
    const side=new T.Vector3().crossVectors(dir,f)
    for(let i=0;i<=steps;i++){
      const t=i/steps
      const full=t<peak?mix(root,1,Math.sin(t/peak*Math.PI/2)):mix(blunt,1,Math.cos((t-peak)/(1-peak)*Math.PI/2)**.8)
      const w=width*Math.max(.02,full),lift=bend*length*t*t
      const j=typeof joint==='number'?joint:mix(joint[0],joint[1],t)
      for(const k of [-1,0,1]){
        const drop=k?-camber*w:0
        this.add(base[0]+dir.x*length*t+side.x*w*k+f.x*(lift+drop),base[1]+dir.y*length*t+side.y*w*k+f.y*(lift+drop),
          base[2]+dir.z*length*t+side.z*w*k+f.z*(lift+drop),j,t,k*.5+.5,k*.5+.5,t*length*4,o.weave??0)
      }
      if(i) for(const k of [0,1]){
        const a=from+(i-1)*3+k,c=a+3
        this.index.push(a,a+1,c,a+1,c+1,c)
      }
    }
    return this.finish(from,start,brush)
  }

  /** Freie Fläche aus (u,v): Flughaut, Flügel, Glocke, Panzer. Rückgabe von `at`: Ort und Gelenk. */
  sheet(nu:number,nv:number,at:(u:number,v:number)=>readonly [number,number,number,number],brush:Brush,
    o:{closed?:boolean,weave?:number,wrap?:readonly [number,number]}={}):Part {
    const from=this.count,start=this.index.length
    const w=Math.max(o.closed?5:2,Math.round(nu*this.q)),h=Math.max(2,Math.round(nv*this.q))
    for(let i=0;i<=h;i++) for(let j=0;j<=w;j++){
      const [x,y,z,joint]=at(j/w,i/h)
      this.add(x,y,z,joint,i/h,j/w,j/w*(o.wrap?.[0]??2),i/h*(o.wrap?.[1]??2),o.weave??0)
      if(i && j){
        const k=from+i*(w+1)+j
        this.index.push(k-w-2,k-w-1,k-1,k-w-1,k,k-1)
      }
    }
    const welds=o.closed?Array.from({length:h+1},(_,i)=>[from+i*(w+1),from+i*(w+1)+w]):[]
    return this.finish(from,start,brush,welds)
  }

  /** Auge mit Iris und Lichtpunkt; `out`: Blickrichtung. */
  eye(at:Point,r:number,joint:number,o:{iris?:Tint,glow?:number,out?:Point,tall?:number}={}) {
    const tall=o.tall??1,out=new T.Vector3(...(o.out??[Math.sign(at[0]),.06,.32])).normalize()
    const iris=new T.Color(o.iris??0x2c1a14),dark=new T.Color(0x0c0810)
    this.ball(at,[r,r*tall,r],joint,d=>{
      const f=((d.x-at[0])*out.x+(d.y-at[1])*out.y+(d.z-at[2])*out.z)/r
      d.tint.copy(dark).lerp(iris,smooth(f,.2,.45)*(1-smooth(f,.78,.87)))
      d.ink.copy(d.tint)
      d.glow=(o.glow??0)*smooth(f,.1,.4)*(1-smooth(f,.78,.87))
    },{sides:12})
    if(this.fine) {
      const l=out.clone().add(new T.Vector3(0,.62,.22)).normalize()
      this.ball([at[0]+l.x*r*.86,at[1]+l.y*r*.86*tall,at[2]+l.z*r*.86],[r*.27,r*.27,r*.27],joint,flat(0xffffff,{glow:.8,grain:0}),{sides:6})
    }
  }

  /** Übergang glätten: Der Ansatz eines Beins übernimmt in Körpernähe die Normalen und Farben des Rumpfs. */
  melt(part:Part,body:Part,reach:number,color=.0) {
    const {position:p,normal:n,tint,ink}=this
    for(let i=part.from;i<part.to;i++){
      let best=Infinity,near=0
      for(let j=body.from;j<body.to;j++){
        const d=(p[i*3]-p[j*3])**2+(p[i*3+1]-p[j*3+1])**2+(p[i*3+2]-p[j*3+2])**2
        if(d<best){best=d;near=j}
      }
      const w=1-smooth(Math.sqrt(best),reach*.25,reach)
      if(!w) continue
      let l=0
      for(let k=0;k<3;k++){
        n[i*3+k]=mix(n[i*3+k],n[near*3+k],w*.92)
        l+=n[i*3+k]**2
      }
      l=Math.sqrt(l)||1
      for(let k=0;k<3;k++) n[i*3+k]/=l
      if(color) for(let k=0;k<4;k++){
        tint[i*4+k]=mix(tint[i*4+k],tint[near*4+k],w*color)
        ink[i*4+k]=mix(ink[i*4+k],ink[near*4+k],w*color)
      }
    }
  }

  /**
   * Büschel auf einem fertigen Teil: Fell, Daunen, Zotteln. Sie erben Farbe, Gelenk und Normale der Stelle,
   * lösen aber den glatten Umriss auf. `flow`: Strichrichtung, `lift`: Abstehen.
   */
  fluff(part:Part,o:{count:number,length:readonly [number,number],width:number,flow:Point,lift?:number,droop?:number,seed?:number,
    tip?:Tint,tipGlow?:number,where?:(x:number,y:number,z:number,ny:number,nz:number)=>number}) {
    const rng=random(o.seed??7),{position:p,normal:n,tint,joint}=this
    const count=Math.round(o.count*(this.fine?1:.3)),wide=o.width*(this.fine?1:1.7)
    const dir=new T.Vector3(),normal=new T.Vector3(),root=new T.Color(),tip=new T.Color()
    const span=part.to-part.from
    for(let i=0,tries=0;i<count && tries<count*40;tries++){
      const v=part.from+Math.floor(rng()*span),k=v*3
      if(o.where && rng()>=o.where(p[k],p[k+1],p[k+2],n[k+1],n[k+2])) continue
      i++
      normal.set(n[k],n[k+1],n[k+2])
      dir.set(o.flow[0]+(rng()-.5)*.5,o.flow[1]+(rng()-.5)*.3,o.flow[2]+(rng()-.5)*.3)
      dir.addScaledVector(normal,-dir.dot(normal)).normalize().addScaledVector(normal,o.lift??.4).normalize()
      const l=mix(o.length[0],o.length[1],rng()),jit=o.width*1.6
      const base:Point=[p[k]-normal.x*l*.12+(rng()-.5)*jit,p[k+1]-normal.y*l*.12+(rng()-.5)*jit,p[k+2]-normal.z*l*.12+(rng()-.5)*jit]
      root.setRGB(tint[v*4],tint[v*4+1],tint[v*4+2])
      tip.copy(root).multiplyScalar(1.16)
      if(o.tip!==undefined) tip.lerp(scratch.set(o.tip),.75)
      const glow=tint[v*4+3],tone=.9+rng()*.2
      const leaf=this.leaf(base,[base[0]+dir.x*l,base[1]+dir.y*l,base[2]+dir.z*l],wide*(.7+rng()*.6),[normal.x,normal.y,normal.z],joint[v],d=>{
        d.tint.copy(root).lerp(tip,d.s).multiplyScalar(tone);d.ink.copy(d.tint)
        d.grain=.25;d.glow=mix(glow,o.tipGlow??glow,d.s)
      },{steps:2,root:.75,peak:.25,bend:-(o.droop??.12),camber:.15})
      for(let j=leaf.from;j<leaf.to;j++) for(let axis=0;axis<3;axis++) n[j*3+axis]=normal.getComponent(axis)
    }
  }

  /**
   * Weiche Eigenschatten in Falten, zwischen den Beinen und unter dem Hals. Ein grobes Raster der eigenen Form genügt:
   * Wo nahe vor der Oberfläche wieder Körper liegt, kommt weniger Licht hin.
   */
  crease(strength=.42) {
    const {position:p,normal:n,tint,ink}=this,count=this.count,low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9]
    for(let i=0;i<count;i++) for(let k=0;k<3;k++) {low[k]=Math.min(low[k],p[i*3+k]);high[k]=Math.max(high[k],p[i*3+k])}
    const cell=Math.max(high[0]-low[0],high[1]-low[1],high[2]-low[2])/30,full=new Set<number>()
    const key=(x:number,y:number,z:number)=>(Math.floor((x-low[0])/cell)+8)*16384+(Math.floor((y-low[1])/cell)+8)*128+Math.floor((z-low[2])/cell)+8
    for(let i=0;i<count;i++) full.add(key(p[i*3],p[i*3+1],p[i*3+2]))
    for(let i=0;i<count;i++) {
      if(tint[i*4+3]>.3) continue
      const x=p[i*3],y=p[i*3+1],z=p[i*3+2],nx=n[i*3],ny=n[i*3+1],nz=n[i*3+2]
      // Zwei Achsen quer zur Normalen.
      const flat=Math.abs(ny)<.9,l=flat?Math.hypot(nx,nz):Math.hypot(ny,nz),ax=flat?nz/l:0,ay=flat?0:-nz/l,az=flat?-nx/l:ny/l
      const bx=ny*az-nz*ay,by=nz*ax-nx*az,bz=nx*ay-ny*ax
      let hit=0
      for(const [u,v] of [[0,0],[.8,0],[-.8,0],[0,.8],[0,-.8]]) for(const [r,w] of [[2.4,.5],[3.8,.3],[5.6,.2]]) {
        const d=r*cell/Math.hypot(1,u,v)
        if(full.has(key(x+(nx+ax*u+bx*v)*d,y+(ny+ay*u+by*v)*d,z+(nz+az*u+bz*v)*d))) hit+=w
      }
      const dark=1-strength*Math.min(1,hit/3.2)
      for(let k=0;k<3;k++) {const w=k?dark:Math.sqrt(dark)*.3+dark*.7;tint[i*4+k]*=w;ink[i*4+k]*=w}
    }
    return this
  }

  geometry():T.InstancedBufferGeometry {
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.position,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normal,3))
    g.setAttribute('tint',new T.Float32BufferAttribute(this.tint,4))
    g.setAttribute('ink',new T.Float32BufferAttribute(this.ink,4))
    g.setAttribute('weave',new T.Float32BufferAttribute(this.weave,4))
    g.setAttribute('joint',new T.Float32BufferAttribute(this.joint,1))
    g.setIndex(this.index)
    return g
  }
}

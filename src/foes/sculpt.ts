import * as T from 'three/webgpu'
import { clamp, mix, random, smooth, tau, type Tint } from '../geometry'

// Körper entstehen aus weich verschmolzenen Abstandsformen: ein Raster sucht die Oberfläche, jede Form
// bringt Farbe und Knochen mit. Dünne Teile (Hörner, Klingen, Blätter) kommen als eigene Flächen dazu.
// Alles wird in Modellkoordinaten angegeben: Füße bei y=0, Blick nach +z.

export type V3=[number,number,number]
export type Look={
  /** Zweite Farbe: bei Kugeln oben, bei Gliedern am Ende. */
  c2?:Tint
  /** Weichheit der Verschmelzung in Metern. */
  k?:number
  glow?:number
  gloss?:number
  /** Ausfransen zu Rauch, 0..1. */
  fray?:number
  turn?:V3
}
type Bone={name:string,parent:number,at:V3}
type Prim={type:'blob'|'limb',carve:boolean,paint:boolean,bone:number,a:V3,b:V3,r:V3,k:number,m:number[]|null,
  c:T.Color,c2:T.Color,glow:number,gloss:number,fray:number,strength:number}
export type Model={geometry:T.BufferGeometry,
  /** Dieselben Punkte mit gröberer Dreiecksliste: für Ferne und schwache Geräte. */
  plain:T.BufferGeometry,bones:Bone[],radius:number,points:Float32Array}
/** Eine Form wächst in kleinen Schritten, damit sie sich auf viele Bilder verteilen lässt. */
export type Growing=Generator<void,Model>
type Skin=[number,number][]
type Growth={count:number,seed:number,style:'fur'|'leaf'|'shard'|'feather',where:(x:number,y:number,z:number,nx:number,ny:number,nz:number)=>number,
  flow:V3,lift:number,length:number,width:number,colors:Tint[],glow?:number,gloss?:number,bend?:number}

const bump=(i:number,j:number,k:number)=>{
  let n=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,1440662683)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
/** Weiches Rauschen im Raum, 0..1. */
export function cloud(x:number,y:number,z:number) {
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
  const u=smooth(x-i,0,1),v=smooth(y-j,0,1),w=smooth(z-k,0,1)
  const plane=(h:number)=>mix(mix(bump(i,j,h),bump(i+1,j,h),u),mix(bump(i,j+1,h),bump(i+1,j+1,h),u),v)
  return mix(plane(k),plane(k+1),w)
}

function distance(p:Prim,x:number,y:number,z:number) {
  let a=x-p.a[0],b=y-p.a[1],c=z-p.a[2]
  if(p.type==='limb'){
    const u=p.b[0]-p.a[0],v=p.b[1]-p.a[1],w=p.b[2]-p.a[2]
    const h=clamp((a*u+b*v+c*w)/(u*u+v*v+w*w),0,1)
    a-=u*h;b-=v*h;c-=w*h
    return Math.sqrt(a*a+b*b+c*c)-mix(p.r[0],p.r[1],h)
  }
  const m=p.m
  if(m){
    const u=m[0]*a+m[1]*b+m[2]*c,v=m[3]*a+m[4]*b+m[5]*c
    c=m[6]*a+m[7]*b+m[8]*c;a=u;b=v
  }
  const [r,s,t]=p.r
  const n=Math.sqrt((a/r)**2+(b/s)**2+(c/t)**2)
  if(n<1e-5) return -Math.min(r,s,t)
  return n*(n-1)/Math.sqrt((a/(r*r))**2+(b/(s*s))**2+(c/(t*t))**2)
}

export class Sculpt {
  bones:Bone[]=[]
  private prims:Prim[]=[]
  private growths:Growth[]=[]
  private index=new Map<string,number>()
  private pos:number[]=[]
  private nor:number[]=[]
  private tone:number[]=[]
  private trait:number[]=[]
  private joints:number[]=[]
  private weights:number[]=[]
  private tris:number[]=[]
  /** Dreiecke der einfachen Fassung. */
  private few:number[]=[]
  /** Farbe am Ende je Punkt anpassen: Streifen, Flecken, Verlauf. */
  tint?:(x:number,y:number,z:number,c:T.Color,ny:number)=>void
  /** Verformung der Oberfläche in Metern. */
  rough?:(x:number,y:number,z:number)=>number

  bone(name:string,parent:string|null,at:V3) {
    this.index.set(name,this.bones.length)
    this.bones.push({name,parent:parent===null?-1:this.id(parent),at})
    return name
  }
  id(name:string) {
    const i=this.index.get(name)
    if(i===undefined) throw new Error(`Knochen fehlt: ${name}`)
    return i
  }
  at(name:string):V3 {return this.bones[this.id(name)].at}
  private prim(type:Prim['type'],bone:string,a:V3,b:V3,r:V3,color:Tint,look:Look):Prim {
    let m:number[]|null=null
    if(look.turn){
      const e=new T.Matrix4().makeRotationFromEuler(new T.Euler(...look.turn,'YXZ')).elements
      m=[e[0],e[1],e[2],e[4],e[5],e[6],e[8],e[9],e[10]]
    }
    const c=new T.Color(color),p:Prim={type,bone:this.id(bone),a,b,r,m,k:look.k??.09,c,c2:look.c2===undefined?c:new T.Color(look.c2),
      glow:look.glow??0,gloss:look.gloss??.12,fray:look.fray??0,carve:false,paint:false,strength:1}
    this.prims.push(p)
    return p
  }
  blob(bone:string,at:V3,r:V3|number,color:Tint,look:Look={}) {
    this.prim('blob',bone,at,at,typeof r==='number'?[r,r,r]:r,color,look)
  }
  limb(bone:string,a:V3,b:V3,ra:number,rb:number,color:Tint,look:Look={}) {
    this.prim('limb',bone,a,b,[ra,rb,0],color,look)
  }
  /** Aushöhlung: Augenhöhle, Maul, Fuge. */
  carve(at:V3,r:V3|number,color:Tint,look:Look={}) {
    this.prim('blob',this.bones[0].name,at,at,typeof r==='number'?[r,r,r]:r,color,{k:.03,...look}).carve=true
  }
  /** Nur Farbe: Bauch, Maske, Leuchtfleck. */
  paint(at:V3,r:V3|number,color:Tint,look:Look&{strength?:number}={}) {
    const p=this.prim('blob',this.bones[0].name,at,at,typeof r==='number'?[r,r,r]:r,color,look)
    p.paint=true;p.strength=look.strength??1
  }
  /** Halme, Blätter oder Kristalle auf der fertigen Oberfläche wachsen lassen. */
  grow(g:Growth) {this.growths.push(g)}

  private vertex(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:T.Color,glow:number,gloss:number,fray:number,ao:number,skin:Skin) {
    this.pos.push(x,y,z);this.nor.push(nx,ny,nz);this.tone.push(c.r,c.g,c.b);this.trait.push(glow,gloss,fray,ao)
    let sum=0
    for(let i=0;i<4;i++) sum+=skin[i]?.[1]??0
    for(let i=0;i<4;i++){this.joints.push(skin[i]?.[0]??0);this.weights.push((skin[i]?.[1]??0)/sum)}
    return this.pos.length/3-1
  }
  private chain(bones:string|string[],t:number):Skin {
    if(typeof bones==='string') return [[this.id(bones),1]]
    const n=bones.length,f=clamp(t*n-.5,0,n-1),i=Math.min(n-1,Math.floor(f)),u=smooth(f-i,0,1)
    return u>0 && i+1<n?[[this.id(bones[i]),1-u],[this.id(bones[i+1]),u]]:[[this.id(bones[i]),1]]
  }

  /** Körper entlang einer Linie: Horn, Schweif, Klinge. `r` je Stützpunkt als Radius oder [Breite, Dicke]. */
  loft(bones:string|string[],points:V3[],r:(number|[number,number])[],colors:Tint[],
    look:{side?:V3,sides?:number,rings?:number,glow?:number|number[],gloss?:number,fray?:number,twist?:number}={}) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal')
    const sides=look.sides??7,rings=look.rings??Math.max(3,points.length*3)
    const palette=colors.map(c=>new T.Color(c)),c=new T.Color()
    const p=new T.Vector3(),tan=new T.Vector3(),last=new T.Vector3(),u=new T.Vector3(...(look.side??[1,.02,.01])),v=new T.Vector3(),n=new T.Vector3()
    const turn=new T.Quaternion(),size=(t:number,axis:0|1)=>{
      const f=t*(r.length-1),i=Math.min(r.length-2,Math.floor(f)),pick=(q:number|[number,number])=>typeof q==='number'?q:q[axis]
      return r.length===1?pick(r[0]):mix(pick(r[i]),pick(r[i+1]),f-i)
    }
    const glow=(t:number)=>{
      const g=look.glow??0
      if(typeof g==='number') return g
      const f=t*(g.length-1),i=Math.min(g.length-2,Math.floor(f))
      return mix(g[i],g[i+1],f-i)
    }
    const start=this.pos.length/3
    for(let j=0;j<=rings;j++){
      const t=j/rings
      curve.getPoint(t,p);curve.getTangent(t,tan)
      if(j) u.applyQuaternion(turn.setFromUnitVectors(last,tan))
      last.copy(tan)
      u.addScaledVector(tan,-u.dot(tan)).normalize()
      v.crossVectors(tan,u)
      const w=size(t,0),h=size(t,1),slope=(size(Math.min(1,t+.04),0)-size(Math.max(0,t-.04),0))/(.08*curve.getLength())
      const f=t*(palette.length-1),i=Math.min(palette.length-2,Math.floor(f))
      if(palette.length===1) c.copy(palette[0]);else c.copy(palette[i]).lerp(palette[i+1],f-i)
      const skin=this.chain(bones,t),twist=(look.twist??0)*t
      for(let k=0;k<=sides;k++){
        const a=k*tau/sides+twist,cs=Math.cos(a),sn=Math.sin(a)
        n.set(0,0,0).addScaledVector(u,cs*h).addScaledVector(v,sn*w).normalize().addScaledVector(tan,-slope).normalize()
        this.vertex(p.x+u.x*cs*w+v.x*sn*h,p.y+u.y*cs*w+v.y*sn*h,p.z+u.z*cs*w+v.z*sn*h,n.x,n.y,n.z,c,glow(t),look.gloss??.35,(look.fray??0)*t,1,skin)
      }
    }
    for(let j=0;j<rings;j++) for(let k=0;k<sides;k++){
      const a=start+j*(sides+1)+k,b=a+sides+1
      this.tris.push(a,a+1,b,a+1,b+1,b)
      if(j%2) continue
      const c=b+(j+1<rings?sides+1:0)
      this.few.push(a,a+1,c,a+1,c+1,c)
    }
    for(const end of [0,1]) if(size(end,0)>.004){
      curve.getPoint(end,p);curve.getTangent(end,tan).multiplyScalar(end?1:-1)
      const ring=start+(end?rings*(sides+1):0),centre=this.vertex(p.x,p.y,p.z,tan.x,tan.y,tan.z,c.copy(palette[end?palette.length-1:0]),glow(end),look.gloss??.35,(look.fray??0)*end,1,this.chain(bones,end))
      for(let k=0;k<sides;k++){
        const face=end?[centre,ring+k,ring+k+1]:[centre,ring+k+1,ring+k]
        this.tris.push(...face);this.few.push(...face)
      }
    }
  }

  /** Dünne Fläche aus einem Punktegitter: Flügel, Umhang, Flosse. */
  sheet(rows:V3[][],skin:(u:number,v:number)=>[string,number][],color:(u:number,v:number)=>Tint,
    look:{glow?:(u:number,v:number)=>number,gloss?:number,fray?:(u:number,v:number)=>number}={}) {
    const start=this.pos.length/3,h=rows.length,w=rows[0].length,c=new T.Color()
    const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3()
    const p=(i:number,j:number)=>rows[clamp(j,0,h-1)][clamp(i,0,w-1)]
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      a.set(...p(i+1,j)).sub(n.set(...p(i-1,j)))
      b.set(...p(i,j+1)).sub(n.set(...p(i,j-1)))
      n.crossVectors(a,b).normalize()
      const u=i/(w-1),v=j/(h-1),q=rows[j][i]
      c.set(color(u,v))
      this.vertex(...q,n.x,n.y,n.z,c,look.glow?.(u,v)??0,look.gloss??.2,look.fray?.(u,v)??0,1,
        skin(u,v).filter(s=>s[1]>0).map(([name,x])=>[this.id(name),x]))
    }
    for(let j=0;j<h-1;j++) for(let i=0;i<w-1;i++){
      const k=start+j*w+i
      this.tris.push(k,k+1,k+w,k+1,k+w+1,k+w);this.few.push(k,k+1,k+w,k+1,k+w+1,k+w)
    }
  }

  orb(bone:string,at:V3,r:V3|number,color:Tint,glow=1,gloss=.8,turn:V3=[0,0,0]) {
    const [a,b,d]=typeof r==='number'?[r,r,r]:r,g=new T.SphereGeometry(1,12,8),q=g.getAttribute('position'),start=this.pos.length/3
    const c=new T.Color(color),v=new T.Vector3(),n=new T.Vector3(),e=new T.Euler(...turn,'YXZ'),skin:Skin=[[this.id(bone),1]]
    for(let i=0;i<q.count;i++){
      v.fromBufferAttribute(q,i);n.set(v.x/a,v.y/b,v.z/d).normalize().applyEuler(e)
      v.set(v.x*a,v.y*b,v.z*d).applyEuler(e)
      this.vertex(at[0]+v.x,at[1]+v.y,at[2]+v.z,n.x,n.y,n.z,c,glow,gloss,0,1,skin)
    }
    for(const i of g.index!.array){this.tris.push(start+i);this.few.push(start+i)}
    g.dispose()
  }

  *build({cell=.04,sharp=34,soft=.05,fray=0}:{cell?:number,sharp?:number,soft?:number,fray?:number}={}):Growing {
    yield* this.mesh(cell,sharp,soft,fray)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3))
    g.setAttribute('tone',new T.Float32BufferAttribute(this.tone,3))
    g.setAttribute('nature',new T.Float32BufferAttribute(this.trait,4))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4))
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4))
    g.setIndex(this.tris)
    g.computeBoundingSphere()
    const plain=new T.BufferGeometry()
    for(const [name,a] of Object.entries(g.attributes)) plain.setAttribute(name,a)
    plain.setIndex(this.few)
    plain.boundingSphere=g.boundingSphere
    // Stichprobe der Oberfläche: daraus lösen sich beim Tod Blätter und Licht.
    const count=64,points=new Float32Array(count*4),n=this.pos.length/3
    for(let i=0;i<count;i++){
      const k=Math.floor((i+.5)/count*n)
      points.set([this.pos[k*3],this.pos[k*3+1],this.pos[k*3+2],this.joints[k*4]],i*4)
    }
    return {geometry:g,plain,bones:this.bones,radius:g.boundingSphere!.radius+g.boundingSphere!.center.length(),points}
  }

  private *mesh(cell:number,sharp:number,soft:number,fray:number):Generator<void,void> {
    const solid=this.prims.filter(p=>!p.paint),paints=this.prims.filter(p=>p.paint),rough=this.rough
    if(!solid.length) return
    const low:V3=[1e3,1e3,1e3],high:V3=[-1e3,-1e3,-1e3]
    for(const p of solid) if(!p.carve) for(let i=0;i<3;i++){
      const r=p.type==='limb'?Math.max(p.r[0],p.r[1]):Math.max(...p.r)
      low[i]=Math.min(low[i],p.a[i]-r,p.b[i]-r);high[i]=Math.max(high[i],p.a[i]+r,p.b[i]+r)
    }
    const B=4,blocks=low.map((v,i)=>Math.ceil((high[i]-v+cell*6)/cell/B)),[nx,ny,nz]=blocks.map(b=>b*B)
    const [ox,oy,oz]=low.map(v=>v-cell*3)
    const field=(list:Prim[],x:number,y:number,z:number)=>{
      let d=9
      for(const p of list) if(!p.carve){
        const e=distance(p,x,y,z),h=Math.max(p.k-Math.abs(d-e),0)/p.k
        d=Math.min(d,e)-h*h*p.k*.25
      }
      for(const p of list) if(p.carve){
        const e=-distance(p,x,y,z),h=Math.max(p.k-Math.abs(d-e),0)/p.k
        d=Math.max(d,e)+h*h*p.k*.25
      }
      return rough && Math.abs(d)<.3?d-rough(x,y,z):d
    }
    const values=new Float32Array(nx*ny*nz).fill(1),lists=new Map<number,Prim[]>()
    const key=(i:number,j:number,k:number)=>i+blocks[0]*(j+blocks[1]*k)
    const half=B*cell/2,reach=half*Math.sqrt(3)
    for(let k=0;k<blocks[2];k++) for(let j=0;j<blocks[1];j++,yield) for(let i=0;i<blocks[0];i++){
      const x=ox+(i+.5)*B*cell,y=oy+(j+.5)*B*cell,z=oz+(k+.5)*B*cell
      const d=field(solid,x,y,z),near=Math.abs(d)<reach*1.7+.06
      const list=near?solid.filter(p=>distance(p,x,y,z)<Math.max(d,0)+reach*2+p.k+.16):solid
      if(near) lists.set(key(i,j,k),list)
      for(let c=0;c<B;c++) for(let b=0;b<B;b++) for(let a=0;a<B;a++){
        const u=i*B+a,v=j*B+b,w=k*B+c
        values[u+nx*(v+ny*w)]=near?field(list,ox+u*cell,oy+v*cell,oz+w*cell):d
      }
    }
    const ids=new Int32Array(nx*ny*nz).fill(-1),corner=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1]
    const color=new T.Color(),part=new T.Color(),eps=cell*.6,first=this.pos.length/3
    const skins:Skin[]=[]
    for(let k=0;k<nz-1;k++) for(let j=0;j<ny-1;j++,yield) for(let i=0;i<nx-1;i++){
      const at=i+nx*(j+ny*k)
      let mask=0
      for(let c=0;c<8;c++) if(values[at+corner[c]]<0) mask|=1<<c
      if(mask===0 || mask===255) continue
      let x=0,y=0,z=0,n=0
      for(let a=0;a<8;a++) for(const bit of [1,2,4]) if(!(a&bit)){
        const b=a|bit,p=values[at+corner[a]],q=values[at+corner[b]]
        if((p<0)===(q<0)) continue
        const t=p/(p-q)
        x+=(a&1)+(bit===1?t:0);y+=(a>>1&1)+(bit===2?t:0);z+=(a>>2&1)+(bit===4?t:0);n++
      }
      x=ox+(i+x/n)*cell;y=oy+(j+y/n)*cell;z=oz+(k+z/n)*cell
      const list=lists.get(key(i/B|0,j/B|0,k/B|0))??solid
      let gx=0,gy=0,gz=0
      for(let pass=0;pass<2;pass++){
        gx=field(list,x+eps,y,z)-field(list,x-eps,y,z)
        gy=field(list,x,y+eps,z)-field(list,x,y-eps,z)
        gz=field(list,x,y,z+eps)-field(list,x,y,z-eps)
        const l=Math.hypot(gx,gy,gz)||1
        gx/=l;gy/=l;gz/=l
        if(!pass){
          const d=clamp(field(list,x,y,z),-cell*.6,cell*.6)
          x-=gx*d;y-=gy*d;z-=gz*d
        }
      }
      // Verdeckung aus dem Abstandsfeld: Falten und Gelenke dunkeln von selbst.
      let shade=0
      for(let s=1;s<=3;s++){
        const h=.035*s*s
        shade+=Math.max(0,h-field(solid,x+gx*h,y+gy*h,z+gz*h))/h*[0,.4,.35,.25][s]
      }
      let nearest=9
      const dist=list.map(p=>{const d=distance(p,x,y,z);if(!p.carve) nearest=Math.min(nearest,d);return d})
      let sum=0,glow=0,gloss=0,tatter=fray
      color.setRGB(0,0,0)
      const pull=new Map<number,number>()
      for(const [s,p] of list.entries()){
        if(p.carve) continue
        const e=dist[s]-nearest,w=Math.exp(-e*sharp)
        pull.set(p.bone,(pull.get(p.bone)??0)+Math.exp(-e/soft*2.2))
        if(w<.004) continue
        let t=0
        if(p.c2!==p.c) {
          if(p.type==='limb'){
            const u=p.b[0]-p.a[0],v=p.b[1]-p.a[1],q=p.b[2]-p.a[2]
            t=clamp(((x-p.a[0])*u+(y-p.a[1])*v+(z-p.a[2])*q)/(u*u+v*v+q*q),0,1)
          } else t=smooth((y-p.a[1])/p.r[1],-.75,.75)
        }
        part.copy(p.c).lerp(p.c2,t)
        color.r+=part.r*w;color.g+=part.g*w;color.b+=part.b*w
        glow+=p.glow*w;gloss+=p.gloss*w;tatter+=p.fray*w;sum+=w
      }
      color.multiplyScalar(1/sum);glow/=sum;gloss/=sum;tatter/=sum
      for(const p of paints){
        const w=p.strength*(1-smooth(distance(p,x,y,z),-.03,.025))
        if(!w) continue
        color.lerp(p.c2!==p.c?part.copy(p.c).lerp(p.c2,smooth((y-p.a[1])/p.r[1],-.75,.75)):p.c,w)
        glow=mix(glow,p.glow,w);gloss=mix(gloss,p.gloss,w)
      }
      for(const [s,p] of list.entries()) if(p.carve){
        const w=1-smooth(dist[s],0,.028)
        color.lerp(p.c,w);glow=mix(glow,p.glow,w)
      }
      this.tint?.(x,y,z,color,gy)
      const skin:Skin=[...pull].filter(q=>q[1]>.02).sort((a,b)=>b[1]-a[1]).slice(0,4)
      skins.push(skin)
      ids[at]=this.vertex(x,y,z,gx,gy,gz,color,glow,gloss,tatter,clamp(1-shade*1.15,.16,1),skin)
    }
    const step=[1,nx,nx*ny],body=this.tris.length
    for(let k=1;k<nz-1;k++,yield) for(let j=1;j<ny-1;j++) for(let i=1;i<nx-1;i++){
      const at=i+nx*(j+ny*k),inside=values[at]<0
      for(let axis=0;axis<3;axis++){
        if(inside===values[at+step[axis]]<0) continue
        const u=step[(axis+1)%3],v=step[(axis+2)%3]
        const a=ids[at-u-v],b=ids[at-v],c=ids[at],d=ids[at-u]
        if(a<0||b<0||c<0||d<0) continue
        if(inside) this.tris.push(a,b,c,a,c,d)
        else this.tris.push(a,c,b,a,d,c)
      }
    }
    this.thin(first,body,cell*2.3)
    for(const g of this.growths){yield;this.sprout(g,first,skins)}
  }

  /** Einfache Haut: Punkte je Würfel zusammenlegen. Getrennt nach Blickseite, damit dünne Glieder nicht verschwinden. */
  private thin(first:number,body:number,size:number) {
    const {pos,nor,tris}=this,n=pos.length/3,groups=new Map<string,number[]>(),to=new Int32Array(n)
    for(let i=first;i<n;i++){
      const k=i*3,side=(nor[k]>0?1:0)+(nor[k+1]>0?2:0)+(nor[k+2]>0?4:0)
      const key=`${Math.floor(pos[k]/size)}:${Math.floor(pos[k+1]/size)}:${Math.floor(pos[k+2]/size)}:${side}`
      const list=groups.get(key)
      if(list) list.push(i);else groups.set(key,[i])
    }
    for(const list of groups.values()){
      const mid=[0,1,2].map(a=>list.reduce((sum,i)=>sum+pos[i*3+a],0)/list.length)
      let best=list[0],near=Infinity
      for(const i of list){
        const d=(pos[i*3]-mid[0])**2+(pos[i*3+1]-mid[1])**2+(pos[i*3+2]-mid[2])**2
        if(d<near){near=d;best=i}
      }
      for(const i of list) to[i]=best
    }
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),seen=new Set<string>()
    for(let t=body;t<tris.length;t+=3){
      const [i,j,k]=[to[tris[t]],to[tris[t+1]],to[tris[t+2]]]
      if(i===j || j===k || i===k) continue
      const key=[i,j,k].sort((p,q)=>p-q).join()
      if(seen.has(key)) continue
      seen.add(key)
      // Beim Zusammenlegen umgeklappte Flächen wieder nach außen drehen.
      a.fromArray(pos,i*3);b.fromArray(pos,j*3).sub(a);c.fromArray(pos,k*3).sub(a);b.cross(c)
      const out=b.x*(nor[i*3]+nor[j*3]+nor[k*3])+b.y*(nor[i*3+1]+nor[j*3+1]+nor[k*3+1])+b.z*(nor[i*3+2]+nor[j*3+2]+nor[k*3+2])
      if(out<0) this.few.push(i,k,j);else this.few.push(i,j,k)
    }
  }

  private sprout(g:Growth,first:number,skins:Skin[]) {
    const rng=random(g.seed),p=new T.Vector3(),n=new T.Vector3(),dir=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),q=new T.Vector3()
    const flow=new T.Vector3(...g.flow),c=new T.Color(),tip=new T.Color(),palette=g.colors.map(v=>new T.Color(v))
    let made=0
    for(let tries=0;tries<g.count*14 && made<g.count;tries++){
      const i=Math.floor(rng()*skins.length),k=(first+i)*3
      p.fromArray(this.pos,k);n.fromArray(this.nor,k)
      const s=g.where(p.x,p.y,p.z,n.x,n.y,n.z)
      if(s<=0 || rng()>s*1.6) continue
      made++
      const from=this.tris.length
      const skin=skins[i],size=(.62+rng()*.72)*(.45+.55*s),l=g.length*size,w=g.width*size
      dir.copy(flow).addScaledVector(n,-flow.dot(n)*(1-g.lift)).addScaledVector(n,g.lift)
      dir.x+=(rng()-.5)*.55;dir.y+=(rng()-.5)*.4;dir.z+=(rng()-.5)*.55
      dir.normalize()
      side.crossVectors(dir,n)
      if(side.lengthSq()<.01) side.set(1,0,0)
      side.normalize()
      up.crossVectors(side,dir).normalize()
      const ao=this.trait[(first+i)*4+3]
      tip.copy(palette[Math.floor(rng()*palette.length)]).multiplyScalar(.82+rng()*.34)
      // Fell übernimmt an der Wurzel die Farbe der Haut, so bleibt es ein Pelz und keine Nadeln.
      c.fromArray(this.tone,k)
      if(g.style==='fur'){tip.lerp(c,.45);c.multiplyScalar(.8)}
      else c.lerp(tip,.7).multiplyScalar(g.style==='shard'?.6:.46)
      const gloss=g.gloss??.14,glow=g.glow??0,bend=g.bend??.25
      const put=(along:number,across:number,height:number,t:number,flat:number)=>{
        q.copy(p).addScaledVector(n,-.012).addScaledVector(dir,along*l).addScaledVector(side,across*w).addScaledVector(up,height*l-bend*along*along*l)
        const normal=dir.clone().set(0,0,0).addScaledVector(n,1-flat).addScaledVector(up,flat*.8).addScaledVector(side,across*flat*1.4).normalize()
        return this.vertex(q.x,q.y,q.z,normal.x,normal.y,normal.z,part(t),glow*t,gloss,0,mix(ao*.8,1,t),skin)
      }
      const shade=new T.Color(),part=(t:number)=>shade.copy(c).lerp(tip,t)
      if(g.style==='fur'){
        const a=put(0,-.5,0,0,.2),b=put(0,.5,0,0,.2),d=put(.5,-.38,.03,.6,.2),e=put(.5,.38,.03,.6,.2),f=put(1,0,0,1,.2)
        this.tris.push(a,b,d,b,e,d,d,e,f)
      } else if(g.style==='shard'){
        const ring=[0,1,2,3,4].map(j=>put(0,Math.cos(j*tau/5),Math.sin(j*tau/5)*w/l,0,.9))
        const mid=[0,1,2,3,4].map(j=>put(.62,Math.cos(j*tau/5)*.78,Math.sin(j*tau/5)*w/l*.78,.6,.9)),top=put(1,0,0,1,.5)
        for(let j=0;j<5;j++){
          const m=(j+1)%5
          this.tris.push(ring[j],ring[m],mid[j],ring[m],mid[m],mid[j],mid[j],mid[m],top)
        }
      } else {
        const broad=g.style==='leaf'?.5:.34,a=put(0,0,0,0,.45),m=put(.5,0,.04,.45,.45),f=put(1,0,-.02,1,.45)
        const l1=put(.34,-broad,.1,.5,.45),r1=put(.34,broad,.1,.5,.45),l2=put(.72,-broad*.72,.07,.8,.45),r2=put(.72,broad*.72,.07,.8,.45)
        this.tris.push(a,m,l1,a,r1,m,l1,m,l2,m,r1,r2,l2,m,f,m,r2,f)
      }
      if(made%(g.style==='fur'?3:2)===0) for(let t=from;t<this.tris.length;t++) this.few.push(this.tris[t])
    }
  }
}

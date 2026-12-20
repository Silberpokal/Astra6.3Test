import * as T from 'three/webgpu'
import { clamp, mix, noise, random, smooth, tau } from '../geometry'
import type { Painter, Tile } from './leaves'

// Baukasten für alle Gewächse. Jede Art beschreibt sich einmal; im fernen Modus
// nehmen dieselben Aufrufe weniger Seiten, weniger Karten und lassen dünne Zweige weg.

export type V=T.Vector3
export const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export const polar=(a:number,r:number,y=0)=>v(Math.cos(a)*r,y,Math.sin(a)*r)
export const up=v(0,1,0)
export const golden=2.39996

export type Ramp=(t:number)=>T.Color
export function ramp(...stops:number[]):Ramp {
  const colors=stops.map(c=>new T.Color(c))
  return t=>{
    const u=clamp(t,0,1)*(colors.length-1),i=Math.min(colors.length-2,Math.floor(u))
    return colors[i].clone().lerp(colors[i+1],u-i)
  }
}
export const solid=(x:number,y:number,z:number)=>(noise(x,y+7.3)+noise(y+31.7,z)+noise(z+57.1,x))/3

export type Wood={tone:Ramp,sides?:number,
  /** Wiederholungen der Faser um den Umfang (ganzzahlig) und je Meter Länge. */
  grain?:readonly [number,number],
  /** Längsrippen: Anzahl und Tiefe; flare verbreitert den Fuß zu Wurzeln. */
  lobes?:number,depth?:number,flare?:number,twist?:number,taper?:number,
  /** Moos oder Schnee auf Oberseiten. */
  cover?:number,
  /** Leuchten: positiv glatt, negativ als Glut in den Rissen. */
  glow?:number,
  bulge?:(t:number)=>number,keep?:boolean,cap?:boolean,
  /** Abgebrochenes Ende: gezackter Rand in Metern, innen hohl. */
  jag?:number,
  /** 1 = Glas im Kristallstoff. */
  kind?:number}
type Course={steps?:number,wander?:number,lift?:number,swirl?:number}
export type Leafage={tiles:readonly Tile[],tone:Ramp,cards:number,
  /** Anteil abstehender Karten, Stauchung der Unterseite, Kartengröße, Leuchten. */
  standing?:number,flat?:number,size?:number,glow?:number,distant?:number,core?:number,loose?:number,shade?:number}
type Strip={tile?:Tile,tone:(t:number,edge:number)=>T.Color,fold?:number,round?:V,glow?:number,loose?:number,
  cover?:number,lean?:number,sides?:number}
type Stone={tone:Ramp,cover?:number,glow?:number,cuts?:number,rough?:number,detail?:number,strata?:number,
  sink?:number,grain?:number,kind?:number,
  /** Gewundene Furchen wie auf einer Hirnkoralle. */
  folds?:number}

const spheres=new Map<number,{dirs:V[],faces:number[]}>()
function sphere(detail:number) {
  let found=spheres.get(detail)
  if(found) return found
  const source=new T.IcosahedronGeometry(1,detail).getAttribute('position')
  const known=new Map<string,number>(),dirs:V[]=[],faces:number[]=[]
  for(let i=0;i<source.count;i++){
    const p=v(source.getX(i),source.getY(i),source.getZ(i)),key=p.toArray().map(c=>Math.round(c*4096)).join()
    if(!known.has(key)){known.set(key,dirs.length);dirs.push(p.normalize())}
    faces.push(known.get(key)!)
  }
  found={dirs,faces}
  spheres.set(detail,found)
  return found
}

export class Sprout {
  readonly rng:()=>number
  /** Höhe und Ausschlag bestimmen, wie weit der Wind einen Punkt an jeder Stelle mitnimmt. */
  height=8
  sway=.3
  private readonly dice:()=>number
  private positions:number[]=[]
  private normals:number[]=[]
  private colors:number[]=[]
  private uvs:number[]=[]
  private natures:number[]=[]
  private faces:number[]=[]
  private puffs:{c:V,r:V,k:number}[]=[]

  constructor(seed:number,readonly far=false) {
    this.rng=random(seed*7919+13)
    this.dice=random(seed*104729+77)
    for(let i=0;i<4;i++){this.rng();this.dice()}
  }

  get triangles() {return this.faces.length/3}
  /** Zufall zwischen a und b, in beiden Fassungen gleich. */
  span(a:number,b:number) {return a+(b-a)*this.rng()}

  flex(p:V) {
    const h=Math.max(0,p.y)/this.height
    return this.sway*(h**1.8*.8+.22*h*Math.min(1,Math.hypot(p.x,p.z)*2/this.height))
  }

  /** kind: 0 Holz oder Stein, 1 Laub. extra: Moosanteil bei Holz, Zufallsphase bei Laub. */
  vertex(p:V,n:V,c:T.Color,u:number,w:number,flex:number,kind:number,glow:number,extra:number) {
    this.positions.push(p.x,p.y,p.z)
    this.normals.push(n.x,n.y,n.z)
    this.colors.push(c.r,c.g,c.b)
    this.uvs.push(u,w)
    this.natures.push(flex,kind,glow,extra)
    return this.positions.length/3-1
  }
  face(...k:number[]) {this.faces.push(...k)}

  // ---------------------------------------------------------------- Holz

  /** Geschwungener Verlauf: Richtung wandert, steigt (lift>0) oder hängt (lift<0). */
  grow(from:V,dir:V,length:number,{steps=5,wander=.3,lift=0,swirl=0}:Course={}) {
    const d=dir.clone().normalize(),p=from.clone(),points=[p.clone()]
    for(let i=0;i<steps;i++){
      d.x+=(this.rng()-.5)*wander
      d.y+=(this.rng()-.5)*wander*.6+lift/steps
      d.z+=(this.rng()-.5)*wander
      if(swirl) d.applyAxisAngle(up,swirl/steps)
      d.normalize()
      points.push(p.addScaledVector(d,length/steps).clone())
    }
    return points
  }

  at(path:V[],t:number) {
    const u=clamp(t,0,1)*(path.length-1),i=Math.min(path.length-2,Math.floor(u))
    return path[i].clone().lerp(path[i+1],u-i)
  }
  heading(path:V[],t:number) {
    const i=Math.min(path.length-2,Math.floor(clamp(t,0,1)*(path.length-1)))
    return path[i+1].clone().sub(path[i]).normalize()
  }

  tube(route:V[],r0:number,r1:number,w:Wood) {
    let path=route,sides=w.sides??6
    if(this.far){
      if(!w.keep && r0<this.height*.0125) return route
      sides=r0>this.height*.03?5:3
      const n=w.keep?Math.min(route.length-1,4):2
      path=Array.from({length:n+1},(_,i)=>this.at(route,i/n))
    }
    const last=path.length-1,[turns,along]=w.grain??[2,.16]
    const depth=w.depth??0,lobes=w.lobes??0,flare=w.flare??0,twist=w.twist??0,spin=this.dice()*tau
    const side=v(1,0,0),axis=v(0,1,0),radial=v(0,0,0),normal=v(0,0,0),p=v(0,0,0)
    if(Math.abs(this.heading(path,0).x)>.9) side.set(0,0,1)
    const teeth=Array.from({length:sides},()=>this.dice()**2*1.5-.25)
    let run=0,first=0
    for(let i=0;i<=last;i++){
      const t=i/last
      axis.copy(path[Math.min(last,i+1)]).sub(path[Math.max(0,i-1)]).normalize()
      side.addScaledVector(axis,-side.dot(axis)).normalize()
      const cross=axis.clone().cross(side)
      if(i) run+=path[i].distanceTo(path[i-1])
      const r=mix(r0,r1,t**(w.taper??.8))*(w.bulge?.(t)??1)
      const foot=flare*Math.max(0,1-run/(r0*5))**2.2,ridge=depth*(1-.7*t)+foot*.5
      for(let j=0;j<=sides;j++){
        const a=j/sides*tau,phase=lobes*a+spin+twist*t*tau
        const wave=lobes?Math.cos(phase)*ridge:0
        radial.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(cross,Math.sin(a))
        normal.copy(radial)
        if(lobes) normal.addScaledVector(side,-Math.sin(a)*Math.sin(phase)*lobes*ridge*.6).addScaledVector(cross,Math.cos(a)*Math.sin(phase)*lobes*ridge*.6)
        normal.normalize()
        p.copy(path[i]).addScaledVector(radial,r*(1+foot+wave))
        if(w.jag && i===last) p.addScaledVector(axis,w.jag*teeth[j%sides])
        const c=w.tone(.12+.62*t+(lobes?wave/(ridge+.001)*.16:0)+.13*normal.y+(this.dice()-.5)*.16)
        c.multiplyScalar(mix(.68,1,smooth(p.y,-.2,this.height*.07)))
        const k=this.vertex(p,normal,c,j/sides*turns,run*along,this.flex(p),w.kind??0,w.glow??0,w.cover??0)
        if(!i && !j) first=k
        if(i && j) this.face(k-sides-2,k-sides-1,k-1,k-1,k-sides-1,k)
      }
    }
    if(w.jag){
      const ring=first+last*(sides+1),end=path[last].clone().addScaledVector(this.heading(path,1),-w.jag*.8)
      const k=this.vertex(end,up,w.tone(0).multiplyScalar(.3),.5,.5,this.flex(end),0,w.glow??0,0)
      for(let j=0;j<sides;j++) this.face(ring+j,ring+j+1,k)
    }
    if(w.cap){
      const ring=first+last*(sides+1),n=this.heading(path,1),end=path[last].clone().addScaledVector(n,r1*.18)
      const c=w.tone(1),k=this.vertex(end,n,c,.5,.5,this.flex(end),0,w.glow??0,w.cover??0)
      for(let j=0;j<sides;j++) this.face(ring+j,ring+j+1,k)
    }
    return route
  }

  // ---------------------------------------------------------------- Laub

  /** Merkt einen Laubballen vor; foliage() verteilt danach die Karten auf alle Ballen. */
  puff(c:V,r:number|V,k=0) {
    this.puffs.push({c:c.clone(),r:typeof r==='number'?v(r,r*.78,r):r.clone(),k})
  }

  foliage(o:Leafage) {
    const puffs=this.puffs
    this.puffs=[]
    if(!puffs.length) return
    const area=(r:V)=>(r.x*r.z+r.x*r.y+r.y*r.z)/3,center=v(0,0,0)
    let total=0,low=Infinity,high=-Infinity
    for(const {c,r} of puffs){
      const a=area(r)
      total+=a
      center.addScaledVector(c,a)
      low=Math.min(low,c.y-r.y);high=Math.max(high,c.y+r.y)
    }
    center.divideScalar(total)
    let reach=.01
    for(const {c,r} of puffs) reach=Math.max(reach,c.distanceTo(center)+Math.max(r.x,r.z)*.8)
    center.y=mix(center.y,low,.3)
    const budget=this.far?(o.distant??88):o.cards,cover=this.far?1.5:1.75
    let due=0
    for(const {c,r,k} of puffs){
      due+=budget*area(r)/total
      const n=Math.floor(due+.5)
      due-=n
      if(!n) continue
      const size=Math.min((o.size??9)*(this.far?3:1),Math.sqrt(area(r)*Math.PI*cover*2/n))
      const set=clamp(1-.32*size/Math.cbrt(r.x*r.y*r.z),.12,.92),spin=this.dice()*tau
      for(let i=0;i<n;i++){
        const y=1-(i+.5)*2/n,q=Math.sqrt(1-y*y),a=spin+i*golden
        const d=v(q*Math.cos(a),n===1?.4:y,q*Math.sin(a))
        const inner=!this.far && i%7===3?.35:1
        const p=d.clone().multiply(r).multiplyScalar(set*inner*(.86+this.dice()*.22))
        if(p.y<0) p.y*=o.flat??.5
        p.add(c)
        this.card(p,d,c,r,center,reach,low,high,size*(.8+this.dice()*.42),k,inner<1,o)
      }
    }
  }

  private card(p:V,d:V,c:V,r:V,center:V,reach:number,low:number,high:number,size:number,k:number,inner:boolean,o:Leafage) {
    const roll=()=>this.dice()-.5
    const facing=v(roll(),roll(),roll()).multiplyScalar(this.far?.5:.95).add(d).normalize()
    if(this.dice()<(this.far?.4:o.standing??.3)) facing.cross(v(roll(),roll(),roll())).normalize()
    if(this.far) facing.y*=.45,facing.normalize()
    const along=v(roll()*1.3,roll()*1.3+.35,roll()*1.3).add(d)
    along.addScaledVector(facing,-along.dot(facing)).normalize()
    const side=along.clone().cross(facing)
    const tile=o.tiles[Math.floor(this.dice()*o.tiles.length)],flip=this.dice()<.5,seed=this.dice(),shift=roll()*.26+k
    const depth=inner?.3:1,base=this.positions.length/3
    for(const [s,t] of [[0,0],[1,0],[1,1],[0,1]]){
      const q=p.clone().addScaledVector(side,(s-.5)*size).addScaledVector(along,(t-.5)*size)
      if(s===t) q.addScaledVector(facing,-size*.17)
      const near=q.clone().sub(c).divide(r),whole=q.clone().sub(center)
      const rim=clamp(whole.length()/reach,0,1.1),local=.5+.5*near.y/Math.max(1,near.length())
      const n=near.normalize().multiplyScalar(.62).addScaledVector(whole.normalize(),.6).addScaledVector(up,.2)
        .addScaledVector(facing,facing.dot(d)>0?.22:-.22).normalize()
      const tone=.06+.36*local+.24*(q.y-low)/(high-low+.01)+.2*rim+shift
      const ao=mix(o.shade??.36,1,smooth(rim,.16,.8))*mix(.56,1,smooth(local,.06,.6))*depth
      this.vertex(q,n,o.tone(tone*depth).multiplyScalar(ao),
        tile.u+(flip?1-s:s)*tile.s,tile.v+(1-t)*tile.s,this.flex(q)+(o.loose??.05)*t*this.sway,1,(o.glow??0)*ao,seed)
    }
    this.face(base,base+1,base+2,base,base+2,base+3)
  }

  /** Band entlang eines Verlaufs: Nadelast, Palmwedel, hängender Trieb oder Schwimmhaut. */
  strip(route:V[],width:(t:number)=>number,o:Strip,side?:V) {
    const n=this.far?Math.min(route.length-1,1+(o.sides??0)):route.length-1
    const path=n===route.length-1?route:Array.from({length:n+1},(_,i)=>this.at(route,i/n))
    const tile=o.tile??{u:0,v:0,s:1},fold=o.fold??0,cols=fold && !this.far?[-1,0,1]:[-1,1],seed=this.dice()
    const across=side?.clone()??this.heading(path,0).cross(up)
    if(across.lengthSq()<.001) across.set(1,0,0)
    across.normalize()
    for(let i=0;i<=n;i++){
      const t=i/n,axis=path[Math.min(n,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize()
      across.addScaledVector(axis,-across.dot(axis)).normalize()
      const face=across.clone().cross(axis)
      if(face.y<0) face.negate()
      const w=width(t)*.5
      for(const s of cols){
        const q=path[i].clone().addScaledVector(across,s*w).addScaledVector(face,-Math.abs(s)*w*fold)
        const normal=face.clone().multiplyScalar(o.lean??.7).addScaledVector(across,s*(.25+fold*.6))
        if(o.round) normal.addScaledVector(q.clone().sub(o.round).normalize(),.75)
        normal.normalize()
        const k=this.vertex(q,normal,o.tone(t,s),tile.u+(s+1)/2*tile.s,tile.v+(1-t)*tile.s,
          this.flex(q)+(o.loose??.1)*this.sway*t*t,o.tile?1:0,(o.glow??0)*(o.tile?t:1),o.tile?seed:o.cover??0)
        if(i && s>-1) this.face(k-cols.length-1,k-cols.length,k-1,k-1,k-cols.length,k)
      }
    }
  }

  // ---------------------------------------------------------------- Stein und Drehkörper

  /** Behauener Fels: Kugel, von zufälligen Ebenen beschnitten, mit Rauheit und hellen Kanten. */
  rock(at:V,size:V,o:Stone) {
    const planes=Array.from({length:o.cuts??13},()=>{
      const y=this.rng()*2-1,a=this.rng()*tau,q=Math.sqrt(1-y*y)
      return {n:v(q*Math.cos(a),y,q*Math.sin(a)),d:.6+this.rng()*.34}
    })
    const shift=this.rng()*90,turn=this.rng()*tau,rough=o.rough??.1,strata=o.strata??0
    const {dirs,faces}=sphere(this.far?1:o.detail??4)
    const radii=dirs.map(d=>{
      let r=1.06
      for(const {n,d:distance} of planes){
        const k=d.dot(n)
        if(k>.05) r=Math.min(r,distance/k)
      }
      r+=(solid(d.x*1.7+shift,d.y*1.7,d.z*1.7)-.5)*rough*2.4+(solid(d.x*5+shift,d.y*5,d.z*5)-.5)*rough*1.1
      if(o.folds) r+=o.folds*(Math.abs(Math.sin((solid(d.x*2.1+shift,d.y*2.1,d.z*2.1)*9+d.y*2)*Math.PI))-.5)
      if(strata) r*=1+strata*(((solid(shift,d.y*size.y*1.3,3)*7)%1)-.5)
      return r
    })
    const points=dirs.map((d,i)=>d.clone().multiplyScalar(radii[i]).applyAxisAngle(up,turn).multiply(size).add(at))
    const normals=dirs.map(()=>v(0,0,0)),around=dirs.map(()=>0),count=dirs.map(()=>0)
    for(let i=0;i<faces.length;i+=3){
      const [a,b,c]=[faces[i],faces[i+1],faces[i+2]]
      const n=points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a]))
      for(const [k,l] of [[a,b],[b,c],[c,a]]){
        normals[k].add(n)
        around[k]+=radii[l];count[k]++
        around[l]+=radii[k];count[l]++
      }
    }
    const base=this.positions.length/3,sink=o.sink??0,g=o.grain??.21
    points.forEach((p,i)=>{
      const n=normals[i].normalize(),edge=clamp((radii[i]-around[i]/Math.max(1,count[i]))*9,-.5,.5)
      const band=strata?((solid(shift,(p.y-at.y)*1.3/Math.max(.4,size.y)*size.y,3)*7)%1-.5)*.3:0
      const c=o.tone(.42+edge*.8+.2*n.y+band+(solid(p.x*.8+shift,p.y*.8,p.z*.8)-.5)*.5)
      c.multiplyScalar(mix(.5,1,smooth(p.y-sink,-.1,.55*Math.min(2,size.y))))
      this.vertex(p,n,c,(p.x-p.z*.68+p.y*.37)*g,(p.y*.8+p.z*.34-p.x*.24)*g,0,o.kind??0,o.glow??0,o.cover??0)
    })
    for(const k of faces) this.faces.push(base+k)
    return points
  }

  /** Drehkörper aus [Radius, Höhe, Farbwert]; wobble verzieht den Umriss. */
  lathe(at:V,dir:V,profile:readonly (readonly [number,number,number?])[],o:{tone:Ramp,sides?:number,wobble?:number,
    glow?:number|((t:number)=>number),cover?:number,lobes?:number,depth?:number,kind?:number,grain?:readonly [number,number],dark?:number}) {
    const turn=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize()),spin=this.rng()*tau,shift=this.rng()*70
    let rows=profile
    const sides=this.far?Math.max(5,Math.round((o.sides??12)*.45)):o.sides??12
    if(this.far && rows.length>6) rows=rows.filter((_,i)=>i%2===0 || i===rows.length-1)
    const last=rows.length-1,[turns,along]=o.grain??[2,.3],n=v(0,0,0),p=v(0,0,0)
    for(let i=0;i<=last;i++){
      const [r,y,t=i/last]=rows[i],[ra,ya]=rows[Math.max(0,i-1)],[rb,yb]=rows[Math.min(last,i+1)]
      const slope=Math.atan2(yb-ya,rb-ra)
      for(let j=0;j<=sides;j++){
        const a=j/sides*tau,x=Math.cos(a+spin),z=Math.sin(a+spin)
        const wave=1+(o.wobble??0)*(solid(x*1.3+shift,y*.8,z*1.3)-.5)*2+(o.depth??0)*Math.cos((o.lobes??0)*a)
        n.set(x*Math.sin(slope),-Math.cos(slope),z*Math.sin(slope)).applyQuaternion(turn).normalize()
        p.set(x*r*wave,y,z*r*wave).applyQuaternion(turn).add(at)
        const c=o.tone(t+(this.dice()-.5)*.1)
        if(o.dark) c.multiplyScalar(mix(o.dark,1,smooth(p.y,0,1)))
        const k=this.vertex(p,n,c,j/sides*turns,y*along,this.flex(p),o.kind??0,
          typeof o.glow==='function'?o.glow(i/last):o.glow??0,o.cover??0)
        if(i && j) this.face(k-sides-2,k-1,k-sides-1,k-sides-1,k-1,k)
      }
    }
  }

  /** Kristall mit ebenen Flächen. kind 1 nutzt im Kristallstoff Tiefe und Leuchten, 0 bleibt Gestein. */
  prism(at:V,dir:V,length:number,radius:number,o:{tone:Ramp,sides?:number,tip?:number,taper?:number,glow?:number,
    kind?:number,skew?:number,cover?:number,flat?:boolean}) {
    const sides=this.far && (o.sides??6)>4?4:o.sides??6,turn=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize())
    const spin=this.rng()*tau,neck=length*(1-(o.tip??.3)),taper=o.taper??.82,glow=o.glow??0
    const rims=Array.from({length:sides},(_,j)=>{const w=.78+this.rng()*.4;return [spin+j/sides*tau,w,(this.rng()-.5)*(o.skew??.12)*length]})
    const place=(j:number,y:number,k:number,tilt=0)=>{
      const [a,w,h]=rims[j%sides]
      return v(Math.cos(a)*radius*w*k,y+h*tilt,Math.sin(a)*radius*w*k).applyQuaternion(turn).add(at)
    }
    const peak=v((this.rng()-.5)*radius*.5,length,(this.rng()-.5)*radius*.5).applyQuaternion(turn).add(at)
    const flat=(points:V[],tones:number[])=>{
      const n=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize()
      const shade=this.dice()*.16-.08,base=this.positions.length/3,u=this.dice(),w=this.dice()
      points.forEach((p,i)=>this.vertex(p,n,o.tone(tones[i]+shade),u+(i===1||i===2?.23:0)*radius,w+tones[i]*length*.14,0,o.kind??1,glow*(.4+.6*tones[i]),o.cover??0))
      for(let i=2;i<points.length;i++) this.face(base,base+i-1,base+i)
    }
    for(let j=0;j<sides;j++){
      const i=j+1,h=1-(o.tip??.3)
      flat([place(i,0,1),place(j,0,1),place(j,neck,taper,1),place(i,neck,taper,1)],[0,0,h,h])
      if(o.flat) flat([place(i,neck,taper,1),place(j,neck,taper,1),turnTop()],[h,h,h])
      else flat([place(i,neck,taper,1),place(j,neck,taper,1),peak],[h,h,1])
    }
    function turnTop() {
      const top=v(0,0,0)
      for(let j=0;j<sides;j++) top.addScaledVector(place(j,neck,taper,1),1/sides)
      return top
    }
  }

  geometry() {
    const g=new T.BufferGeometry()
    for(const [name,values,size] of [['position',this.positions,3],['normal',this.normals,3],['color',this.colors,3],
      ['uv',this.uvs,2],['nature',this.natures,4]] as const) g.setAttribute(name,new T.Float32BufferAttribute(values,size))
    g.setIndex(this.faces)
    g.computeBoundingSphere()
    return g
  }
}

/** Eine Art. Maße in Metern bei Skalierung 1. */
export type Species={name:string,grow:(b:Sprout)=>void,radius:number,height:number,share:number,
  scale:readonly [number,number],slope:number,crystal?:boolean,
  /** Höhe und Windausschlag des ganzen Gewächses; fels: steht still. */
  tall?:number,sway?:number}
export type Look={cover:number,ember?:number}
export type Grove<K extends string=string>={look:Look,leaves:Record<K,Painter>,species:(tiles:Record<K,Tile>)=>Species[]}
export const grove=<K extends string>(g:Grove<K>)=>g

import * as T from 'three/webgpu'
import { abs, attribute, cameraPosition, cross, dFdx, dFdy, dot, mix as blend, normalGeometry, normalView, normalWorld, positionGeometry, positionLocal, positionView, positionWorld, sign, sin, smoothstep, uniform, vec3, vertexColor } from 'three/tsl'
import { clamp, mix, smooth, tau, type Point, type Tint } from '../geometry'
import { clock, sample, sun, windAt } from '../weather'

/*
 * Glatte, verformbare Körper mit Skelett. In der Grundhaltung sind alle Knochen achsparallel: bone.rotation.x
 * nickt also immer um die Modellachse. Modelle schauen nach +z, Füße bei y=0, Maße in Metern.
 */
function hash(x:number,y:number,z:number) {
  let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1440662683)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
/** Räumliches Rauschen, 0..1. */
export function grain(x:number,y:number,z:number) {
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=smooth(x-i,0,1),v=smooth(y-j,0,1),w=smooth(z-k,0,1)
  const row=(b:number,c:number)=>mix(hash(i,b,c),hash(i+1,b,c),u)
  return mix(mix(row(j,k),row(j+1,k),v),mix(row(j,k+1),row(j+1,k+1),v),w)
}

type Bones=string|readonly string[]
export type Look={
  bones:Bones
  color:Tint|((t:number,a:number,x:number,y:number,z:number)=>Tint)
  /** Eigenleuchten 0..n, multipliziert die Farbe. */
  glow?:number|((t:number,a:number)=>number)
  /** Stärke des Flatterns im Wind in Metern; zugleich Kennzeichen für Laub, Federn und Stoff. */
  flutter?:number|((t:number,a:number)=>number)
}
export type Tube=Look&{
  sides?:number
  /** Ringe je Wegstück. */
  per?:number
  /** Vielfaches des Radius; t 0..1 längs, a Winkel, 0 zeigt nach `up`. */
  form?:(t:number,a:number)=>number
  /** Streckung quer zu `up`. */
  wide?:number
  /** Rauheit als Anteil des Radius und ihre Körnung je Meter. */
  rough?:number,grit?:number
  up?:Point
}
const value=<A extends unknown[],V>(f:V|((...a:A)=>V),...a:A)=>typeof f==='function'?(f as (...a:A)=>V)(...a):f

export class Sculpt {
  private position:number[]=[]
  private tint:number[]=[]
  private vital:number[]=[]
  private index:number[]=[]
  private joints:number[]=[]
  private weights:number[]=[]
  readonly names:string[]=[]
  readonly parents:(string|null)[]=[]
  readonly rest=new Map<string,T.Vector3>()
  private rgb=new T.Color()

  bone(name:string,parent:string|null,at:Point) {
    this.names.push(name)
    this.parents.push(parent)
    this.rest.set(name,new T.Vector3(...at))
    return this
  }
  private segment=new T.Line3()
  private near=new T.Vector3()
  /** Nächste Knochenstücke entlang der Liste; am Gelenk geht eins weich ins andere über. */
  private weigh(p:T.Vector3,bones:Bones,soft:number) {
    if(typeof bones==='string') return [[this.names.indexOf(bones),1]]
    const list=bones.map((name,i)=>{
      const a=this.rest.get(name)!,b=this.rest.get(bones[i+1]??name)!
      this.segment.start.copy(a);this.segment.end.copy(b)
      const d=a===b?p.distanceToSquared(a):this.segment.closestPointToPoint(p,true,this.near).distanceToSquared(p)
      return [this.names.indexOf(name),1/(d+soft*soft*.36+1e-4)**2]
    }).sort((a,b)=>b[1]-a[1]).slice(0,4)
    const sum=list.reduce((n,e)=>n+e[1],0)
    for(const e of list) e[1]/=sum
    return list
  }
  private vertex(p:T.Vector3,c:Tint,glow:number,flutter:number,w:number[][]) {
    this.position.push(p.x,p.y,p.z)
    this.rgb.set(c)
    this.tint.push(this.rgb.r,this.rgb.g,this.rgb.b)
    this.vital.push(glow,flutter)
    for(let i=0;i<4;i++) {this.joints.push(w[i]?.[0]??0);this.weights.push(w[i]?.[1]??0)}
    return this.position.length/3-1
  }

  tube(points:readonly Point[],radius:number|readonly number[],o:Tube) {
    const n=points.length,curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal')
    const sides=o.sides??10,rings=(n-1)*(o.per??4),step=new T.Vector3(),last=new T.Vector3(),normal=new T.Vector3(...(o.up??[0,1,0])),side=new T.Vector3()
    const p=new T.Vector3(),q=new T.Vector3()
    curve.getTangent(0,last)
    if(Math.abs(normal.dot(last))>.97) normal.set(0,0,1)
    normal.addScaledVector(last,-normal.dot(last)).normalize()
    const start=this.position.length/3,turn=new T.Quaternion()
    for(let i=0;i<=rings;i++) {
      const t=i/rings,s=t*(n-1),k=Math.min(n-2,Math.floor(s)),f=s-k
      const r=typeof radius==='number'?radius:mix(radius[k],radius[k+1],f*f*(3-2*f)*.5+f*.5)
      curve.getPoint(t,p)
      curve.getTangent(t,step)
      normal.applyQuaternion(turn.setFromUnitVectors(last,step))
      last.copy(step)
      normal.addScaledVector(step,-normal.dot(step)).normalize()
      side.crossVectors(step,normal)
      const w=this.weigh(p,o.bones,r)
      for(let j=0;j<sides;j++) {
        const a=j*tau/sides
        let e=r*(o.form?.(t,a)??1)
        q.copy(p).addScaledVector(normal,Math.cos(a)*e).addScaledVector(side,Math.sin(a)*e*(o.wide??1))
        if(o.rough) {
          const g=o.grit??1.4
          e*=o.rough*((grain(q.x*g,q.y*g,q.z*g)-.5)*1.4+(grain(q.x*g*2.7,q.y*g*2.7,q.z*g*2.7)-.5)*.6)
          q.addScaledVector(normal,Math.cos(a)*e).addScaledVector(side,Math.sin(a)*e)
        }
        this.vertex(q,value(o.color,t,a,q.x,q.y,q.z),value(o.glow??0,t,a),value(o.flutter??0,t,a),w)
      }
    }
    for(let i=0;i<rings;i++) for(let j=0;j<sides;j++) {
      const a=start+i*sides+j,b=start+i*sides+(j+1)%sides
      this.index.push(a,b,a+sides,b,b+sides,a+sides)
    }
    // Enden runden
    for(const end of [0,1]) {
      curve.getPoint(end,p)
      curve.getTangent(end,step)
      const ring=start+end*rings*sides,r=typeof radius==='number'?radius:radius[end?n-1:0]
      p.addScaledVector(step,(end?1:-1)*r*.45)
      const tip=this.vertex(p,value(o.color,end,0,p.x,p.y,p.z),value(o.glow??0,end,0),value(o.flutter??0,end,0),this.weigh(p,o.bones,r))
      for(let j=0;j<sides;j++) {
        const a=ring+j,b=ring+(j+1)%sides
        if(end) this.index.push(a,b,tip)
        else this.index.push(b,a,tip)
      }
    }
    return this
  }

  /** Glatter Körper. `form(x,y,z)` auf der Einheitskugel gibt ein Vielfaches des Radius. */
  ball(at:Point,size:number|Point,o:Look&{rough?:number,grit?:number,detail?:number,turn?:Point,
    form?:(x:number,y:number,z:number)=>number}) {
    const [w,h,d]=typeof size==='number'?[size,size,size]:size
    const n=o.detail??10,rows=n,cols=n*2,p=new T.Vector3(),spin=new T.Euler(...(o.turn??[0,0,0]),'YXZ')
    const start=this.position.length/3,soft=Math.min(w,h,d)
    for(let i=0;i<=rows;i++) for(let j=0;j<cols;j++) {
      const a=i*Math.PI/rows,b=j*tau/cols,x=Math.sin(a)*Math.cos(b),y=Math.cos(a),z=Math.sin(a)*Math.sin(b)
      let r=o.form?.(x,y,z)??1
      if(o.rough) {
        const g=o.grit??1.4,u=at[0]+x*w,v=at[1]+y*h,s=at[2]+z*d
        r+=o.rough*((grain(u*g,v*g,s*g)-.5)*1.5+(grain(u*g*2.9,v*g*2.9,s*g*2.9)-.5)*.6)
      }
      p.set(x*w*r,y*h*r,z*d*r).applyEuler(spin)
      p.x+=at[0];p.y+=at[1];p.z+=at[2]
      this.vertex(p,value(o.color,(1-y)/2,b,p.x,p.y,p.z),value(o.glow??0,(1-y)/2,b),value(o.flutter??0,(1-y)/2,b),this.weigh(p,o.bones,soft))
    }
    for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
      const a=start+i*cols+j,b=start+i*cols+(j+1)%cols
      this.index.push(a,b,a+cols,b,b+cols,a+cols)
    }
    return this
  }

  /** Gewölbtes Blatt, Feder oder Schuppe von `base` nach `tip`. `face`: Richtung der Oberseite. */
  blade(base:Point,tip:Point,width:number,o:Look&{face?:Point,bend?:number,rows?:number,point?:number}) {
    const a=new T.Vector3(...base),b=new T.Vector3(...tip),axis=b.clone().sub(a),length=axis.length()
    const up=new T.Vector3(...(o.face??[0,1,0]))
    axis.divideScalar(length)
    if(Math.abs(up.dot(axis))>.96) up.set(axis.z,axis.x,axis.y)
    const side=new T.Vector3().crossVectors(axis,up).normalize()
    up.crossVectors(side,axis)
    const rows=o.rows??4,bend=o.bend??.12,peak=o.point??.38,p=new T.Vector3(),start=this.position.length/3
    for(let i=0;i<=rows;i++) {
      const t=i/rows,w=width*.5*(t<peak?smooth(t,-.35*peak,peak):Math.sqrt(Math.max(0,1-((t-peak)/(1-peak))**2)))
      for(const s of [-1,0,1]) {
        p.copy(a).addScaledVector(axis,length*t).addScaledVector(side,w*s)
          .addScaledVector(up,length*bend*Math.sin(Math.PI*t)-Math.abs(s)*w*.28)
        this.vertex(p,value(o.color,t,s,p.x,p.y,p.z),value(o.glow??0,t,s),value(o.flutter??0,t,s),this.weigh(p,o.bones,width*.5))
      }
    }
    for(let i=0;i<rows;i++) for(let s=0;s<2;s++) {
      const k=start+i*3+s
      this.index.push(k,k+1,k+3,k+1,k+4,k+3)
    }
    return this
  }

  /** Freie Fläche, etwa eine Flughaut. `weights` nennt je Punkt Knochen und Anteile. */
  sheet(nu:number,nv:number,at:(u:number,v:number)=>Point,o:{color:(u:number,v:number)=>Tint,weights:(u:number,v:number)=>readonly (readonly [string,number])[],
    glow?:(u:number,v:number)=>number,flutter?:(u:number,v:number)=>number}) {
    const start=this.position.length/3,p=new T.Vector3()
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) {
      const u=i/nu,v=j/nv
      p.set(...at(u,v))
      this.vertex(p,o.color(u,v),o.glow?.(u,v)??0,o.flutter?.(u,v)??0,o.weights(u,v).map(([name,w])=>[this.names.indexOf(name),w]))
      if(i<nu && j<nv) {const a=start+j*(nu+1)+i;this.index.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}
    }
    return this
  }

  /** Kantiger Kristall: Splitter, Dornen, Korallenspitzen. */
  shard(base:Point,tip:Point,radius:number,o:Look&{sides?:number,waist?:number}) {
    const a=new T.Vector3(...base),b=new T.Vector3(...tip),axis=b.clone().sub(a).normalize(),n=o.sides??5
    const u=new T.Vector3(1,.13,.2).cross(axis).normalize(),v=new T.Vector3().crossVectors(axis,u)
    const mid=a.clone().lerp(b,o.waist??.3),p=new T.Vector3()
    const ring=Array.from({length:n},(_,i)=>{
      const k=i*tau/n,r=radius*(.82+.36*hash(i,n,Math.round(radius*97)))
      return mid.clone().addScaledVector(u,Math.cos(k)*r).addScaledVector(v,Math.sin(k)*r)
    })
    const face=(corners:T.Vector3[],shade:number)=>{
      const first=this.position.length/3
      for(const c of corners) {
        p.copy(c)
        const t=clamp(p.distanceTo(a)/a.distanceTo(b),0,1),base=new T.Color(value(o.color,t,0,p.x,p.y,p.z))
        this.vertex(p,base.multiplyScalar(shade),value(o.glow??0,t,0),value(o.flutter??0,t,0),this.weigh(p,o.bones,radius))
      }
      this.index.push(first,first+1,first+2)
    }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n,shade=.8+.4*hash(i,3,n)
      face([ring[i],ring[j],b],shade)
      face([ring[j],ring[i],a],shade*.8)
    }
    return this
  }

  geometry() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.position,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.tint,3))
    g.setAttribute('vital',new T.Float32BufferAttribute(this.vital,2))
    if(this.names.length) {
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4))
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4))
    }
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
  get size() {return this.index.length/3}

  rig(parent:T.Object3D,hide:Hide) {
    const root=new T.Group(),bones=new Map<string,T.Bone>(),list:T.Bone[]=[]
    this.names.forEach((name,i)=>{
      const bone=new T.Bone(),up=this.parents[i],at=this.rest.get(name)!
      bone.name=name
      bone.position.copy(at)
      if(up) {bone.position.sub(this.rest.get(up)!);bones.get(up)!.add(bone)}
      else root.add(bone)
      bones.set(name,bone)
      list.push(bone)
    })
    const home=list.map(b=>b.position.clone())
    const mesh=new T.SkinnedMesh(this.geometry(),hide.material)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    root.add(mesh)
    root.updateMatrixWorld(true)
    mesh.bind(new T.Skeleton(list),new T.Matrix4())
    parent.add(root)
    const rest=this.rest
    const get=(name:string)=>{
      const b=bones.get(name)
      if(!b) throw new Error(`Knochen fehlt: ${name}`)
      return b
    }
    const pos=new T.Vector3(),quat=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),knee=new T.Vector3(),pole=new T.Vector3(),q=new T.Quaternion()
    /** Lage eines Knochens im Modellraum. */
    function model(bone:T.Object3D,outPos:T.Vector3,outQuat:T.Quaternion) {
      outPos.copy(bone.position);outQuat.copy(bone.quaternion)
      for(let up=bone.parent;up && up!==root;up=up.parent) {
        outPos.applyQuaternion(up.quaternion).add(up.position)
        outQuat.premultiply(up.quaternion)
      }
    }
    function orient(bone:T.Object3D,world:T.Quaternion) {
      if(bone.parent===root) {bone.quaternion.copy(world);return}
      model(bone.parent!,pos,quat)
      bone.quaternion.copy(quat.invert()).multiply(world)
    }
    return {root,mesh,bones:list,hide,get,model,orient,
      reset() {list.forEach((bone,i)=>{bone.position.copy(home[i]);bone.quaternion.identity();bone.scale.setScalar(1)})},
      /** Weltpunkt an einem Knochen; `offset` in Modellachsen der Grundhaltung. */
      at(name:string,out:T.Vector3,x=0,y=0,z=0) {
        const bone=get(name)
        bone.updateWorldMatrix(true,false)
        return out.set(x,y,z).applyMatrix4(bone.matrixWorld)
      },
      /**
       * Zwei Glieder auf einen Punkt im Modellraum ausrichten. `bend` zeigt, wohin das Gelenk knickt.
       * Ist `end` angegeben, bleibt der Fuß waagerecht (plus `tip` als Nicken).
       */
      reach(upper:string,lower:string,end:string,target:T.Vector3,bend:Point,tip=0) {
        const hip=get(upper),shin=get(lower),foot=get(end)
        const u=rest.get(upper)!,l=rest.get(lower)!,e=rest.get(end)!,first=u.distanceTo(l),second=l.distanceTo(e)
        model(hip,a,quat)
        b.copy(target).sub(a)
        const d=clamp(b.length(),Math.abs(first-second)*1.04+.01,(first+second)*.998)
        b.normalize()
        pole.set(...bend).addScaledVector(b,-pole.dot(b)).normalize()
        const along=(d*d+first*first-second*second)/(2*d),out=Math.sqrt(Math.max(0,first*first-along*along))
        knee.copy(a).addScaledVector(b,along).addScaledVector(pole,out)
        pos.copy(l).sub(u).normalize()
        q.setFromUnitVectors(pos,pole.copy(knee).sub(a).normalize())
        orient(hip,q)
        b.multiplyScalar(d).add(a)
        pos.copy(e).sub(l).normalize()
        q.setFromUnitVectors(pos,pole.copy(b).sub(knee).normalize())
        orient(shin,q)
        q.setFromAxisAngle(pole.set(1,0,0),tip)
        orient(foot,q)
      },
      dispose() {
        parent.remove(root)
        mesh.geometry.dispose()
        mesh.skeleton.dispose()
        hide.material.dispose()
      }}
  }
}
export type Rig=ReturnType<Sculpt['rig']>

/** Relief aus einer Höhe am Bildpunkt, ohne Texturkoordinaten. */
function relief(h:T.Node<'float'>,power:T.Node<'float'>) {
  const dx=dFdx(positionView),dy=dFdy(positionView)
  const u=cross(dy,normalView),v=cross(normalView,dx),det=dot(dx,u)
  return abs(det).mul(normalView).sub(sign(det).mul(dFdx(h).mul(u).add(dFdy(h).mul(v))).mul(power)).normalize()
}

/**
 * Haut für alle Bosse: Maserung aus drei Richtungen, Relief, Gegenlicht am Rand, Adern, Treffer und Auflösen.
 * `stretch` streckt die Maserung, etwa längs der Rinde.
 */
export function skin(o:{scale?:number,stretch?:Point,relief?:number,rim?:T.ColorRepresentation,rimPower?:number,gloss?:number,
  shine?:number,contrast?:number}={}) {
  const heat=uniform(1),flash=uniform(0),gone=uniform(0),season=uniform(new T.Color(1,1,1)),blink=uniform(new T.Color(0xfff0d0))
  const edge=uniform(new T.Color(0xffd9a0)),halo=uniform(new T.Color(o.rim??0xffc98a))
  const s=o.scale??.22,[sx,sy,sz]=o.stretch??[1,1,1]
  const p=positionGeometry.mul(vec3(s*sx,s*sy,s*sz)),n=normalGeometry.abs().pow(3),w=n.div(n.x.add(n.y).add(n.z).max(.001))
  const tri=(k:number)=>sample(p.yz.mul(k)).rg.mul(w.x).add(sample(p.zx.mul(k)).rg.mul(w.y)).add(sample(p.xy.mul(k)).rg.mul(w.z))
  const broad=tri(1),fine=tri(3.7),h=broad.g.mul(.62).add(fine.g.mul(.38))
  const vital=attribute<'vec2'>('vital','vec2'),leaf=smoothstep(0,.02,vital.y)
  const c=o.contrast??1
  const tone=h.mul(1.15*c).add(1.02-.62*c).mul(broad.r.mul(.42).add(.79))
  const base=vertexColor().rgb.mul(blend(vec3(1),season,leaf))
  const m=new T.MeshPhongNodeMaterial({side:T.DoubleSide,shininess:o.shine??26})
  m.colorNode=base.mul(blend(tone,1,leaf.mul(.78)))
  m.specularNode=vec3(h.mul(o.gloss??.12))
  m.normalNode=relief(h,leaf.mul(-.82).add(1).mul(o.relief??.35))
  const view=cameraPosition.sub(positionWorld).normalize()
  const rim=dot(view,normalWorld).abs().oneMinus().pow(o.rimPower??3.2)
  const back=dot(normalWorld,sun).add(.45).saturate()
  // Durch Laub scheint die Sonne, wenn man gegen das Licht schaut.
  const through=dot(view.negate(),sun).saturate().pow(2).mul(leaf)
  const pulse=sin(clock.mul(2.3).add(positionGeometry.y.mul(.55)).add(positionGeometry.z.mul(.4))).mul(.17).add(.9)
  const veins=base.mul(vital.x).mul(heat).mul(blend(pulse,1,smoothstep(2.4,3,vital.x)))
  const melt=broad.r.mul(.55).add(fine.g.mul(.45)),front=smoothstep(0,.075,melt.sub(gone)).oneMinus().mul(smoothstep(0,.04,gone))
  m.emissiveNode=veins.add(halo.mul(rim).mul(back.mul(.5).add(.1)))
    .add(base.mul(through).mul(.75)).add(blink.mul(flash).mul(rim.mul(.8).add(.22))).add(edge.mul(front).mul(3.4))
  m.maskNode=melt.greaterThan(gone.mul(1.08).sub(.001))
  const breeze=windAt(positionWorld.mul(.7))
  m.positionNode=positionLocal.add(vec3(breeze.mul(.8),sin(clock.mul(3.1).add(positionGeometry.x.mul(1.7)).add(positionGeometry.z)).mul(.5),breeze.mul(.5)).mul(vital.y))
  return {material:m,
    /** Helligkeit der Adern und Augen, 1 = ruhig. */
    heat,
    /** Trefferblitz 0..1 und seine Farbe. */
    flash,blink,
    /** 0 = ganz da, 1 = aufgelöst; `edge` färbt den Brandrand. */
    gone,edge,
    /** Färbung von allem, was flattert: Laub, Gefieder, Stoff. */
    season}
}
export type Hide=ReturnType<typeof skin>

import * as T from 'three/webgpu'
import { clamp, smooth } from '../geometry'
import { hide, hue, type Hue } from './skin'
import type { Model, V3 } from './sculpt'

// Gleich viele Knochen für alle: so teilen sich sämtliche Gegner einen Zeichenzustand.
const slots=40
const axisX=new T.Vector3(),axisZ=new T.Vector3(),flat=new T.Matrix4()
/** Dreht die x-Achse in Gliedrichtung, z zeigt zum Knie. */
function frame(out:T.Quaternion,dir:T.Vector3,pole:T.Vector3) {
  axisZ.crossVectors(dir,pole)
  if(axisZ.lengthSq()<1e-6) axisZ.set(dir.y,-dir.x,.01)
  axisZ.normalize()
  axisX.crossVectors(axisZ,dir)
  return out.setFromRotationMatrix(flat.makeBasis(dir,axisX,axisZ))
}

export class Rig {
  readonly root=new T.Group()
  readonly mesh:T.SkinnedMesh
  readonly look:Hue
  readonly bones:T.Bone[]=[]
  private readonly index=new Map<string,number>()
  private readonly rest:Float32Array
  private readonly want:Float32Array
  private readonly have:Float32Array
  private readonly driven:Uint8Array
  constructor(readonly model:Model,rim:number) {
    const n=model.bones.length
    if(n>slots) throw new Error(`Zu viele Knochen: ${n}`)
    this.rest=new Float32Array(n*3);this.want=new Float32Array(n*6);this.have=new Float32Array(n*6);this.driven=new Uint8Array(n)
    const inverse:T.Matrix4[]=[]
    for(const [i,b] of model.bones.entries()){
      const bone=new T.Bone(),up=b.parent<0?null:model.bones[b.parent].at
      bone.rotation.order='YXZ'
      for(let a=0;a<3;a++) this.rest[i*3+a]=b.at[a]-(up?up[a]:0)
      bone.position.fromArray(this.rest,i*3)
      ;(b.parent<0?this.root:this.bones[b.parent]).add(bone)
      this.bones.push(bone);this.index.set(b.name,i)
      inverse.push(new T.Matrix4().makeTranslation(-b.at[0],-b.at[1],-b.at[2]))
    }
    while(this.bones.length<slots){
      const spare=new T.Bone()
      this.root.add(spare);this.bones.push(spare);inverse.push(new T.Matrix4())
    }
    this.mesh=new T.SkinnedMesh(model.geometry,hide)
    this.mesh.bind(new T.Skeleton(this.bones,inverse),new T.Matrix4())
    this.mesh.castShadow=this.mesh.receiveShadow=true
    this.mesh.boundingSphere=new T.Sphere(new T.Vector3(),model.radius*1.5)
    this.look=hue(rim)
    this.mesh.userData.hue=this.look
    this.root.add(this.mesh)
    this.root.rotation.order='YXZ'
  }
  id(name:string) {
    const i=this.index.get(name)
    if(i===undefined) throw new Error(`Knochen fehlt: ${name}`)
    return i
  }
  bone(name:string) {return this.bones[this.id(name)]}
  rested(name:string):T.Vector3 {return new T.Vector3().fromArray(this.model.bones[this.id(name)].at)}
  /** Feine oder einfache Form; Skelett und Material bleiben gleich. */
  get fine() {return this.mesh.geometry===this.model.geometry}
  set fine(on:boolean) {if(on!==this.fine) this.mesh.geometry=on?this.model.geometry:this.model.plain}
  /** Drehung zur Zielhaltung dieses Bildes addieren: x nicken, y drehen, z kippen. */
  turn(name:string,x:number,y=0,z=0) {
    const i=this.id(name)*6
    this.want[i]+=x;this.want[i+1]+=y;this.want[i+2]+=z
  }
  move(name:string,x:number,y:number,z:number) {
    const i=this.id(name)*6
    this.want[i+3]+=x;this.want[i+4]+=y;this.want[i+5]+=z
  }
  /** Zielhaltung annähern. Hohe `rate` = schlagartig. */
  settle(dt:number,rate:number) {
    const blend=1-Math.exp(-dt*rate),{want,have,rest}=this
    for(let i=0;i<this.model.bones.length;i++){
      const k=i*6,bone=this.bones[i]
      for(let a=0;a<6;a++) have[k+a]+=(want[k+a]-have[k+a])*blend
      if(!this.driven[i]) bone.rotation.set(have[k],have[k+1],have[k+2])
      bone.position.set(rest[i*3]+have[k+3],rest[i*3+1]+have[k+4],rest[i*3+2]+have[k+5])
    }
    want.fill(0)
  }
  /** Diesen Knochen führt ein Glied, nicht die Haltung. */
  drive(name:string) {this.driven[this.id(name)]=1}
  reset() {
    this.want.fill(0);this.have.fill(0)
    Object.assign(this.look,{flash:0,fade:0,heat:0,crack:0})
    this.root.scale.setScalar(1)
  }
}

const inv=new T.Matrix4(),turnP=new T.Quaternion(),hipP=new T.Vector3(),aim=new T.Vector3(),pole=new T.Vector3(),knee=new T.Vector3()
const q1=new T.Quaternion(),q2=new T.Quaternion(),qw=new T.Quaternion()
/** Zwei Knochen, die ein Ziel greifen: Bein oder Arm. */
export class Limb {
  private readonly a:T.Bone
  private readonly b:T.Bone
  readonly end:T.Bone
  private readonly la:number
  private readonly lb:number
  private readonly fa=new T.Quaternion()
  private readonly fb=new T.Quaternion()
  private readonly bend:T.Vector3
  constructor(private readonly rig:Rig,hip:string,knee:string,ankle:string,bend:V3) {
    this.a=rig.bone(hip);this.b=rig.bone(knee);this.end=rig.bone(ankle)
    for(const n of [hip,knee,ankle]) rig.drive(n)
    const p=rig.rested(hip),q=rig.rested(knee),r=rig.rested(ankle),u=q.clone().sub(p),v=r.sub(q)
    this.la=u.length();this.lb=v.length()
    this.bend=new T.Vector3(...bend).normalize()
    frame(this.fa,u.normalize(),this.bend).invert()
    frame(this.fb,v.normalize(),this.bend).invert()
  }
  get parent() {return this.a.parent!}
  /** Ziel und Ausrichtung in Weltkoordinaten; die Matrizen darüber müssen aktuell sein. */
  reach(target:T.Vector3,orient:T.Quaternion,bend?:T.Vector3) {
    const parent=this.a.parent!
    inv.copy(parent.matrixWorld).invert()
    parent.getWorldQuaternion(turnP).invert()
    hipP.copy(this.a.position)
    aim.copy(target).applyMatrix4(inv).sub(hipP)
    const long=this.la+this.lb,d=clamp(aim.length(),Math.abs(this.la-this.lb)+.01,long*.999)
    aim.normalize()
    pole.copy(bend??this.bend)
    pole.addScaledVector(aim,-pole.dot(aim))
    if(pole.lengthSq()<1e-5) pole.set(0,0,1).addScaledVector(aim,-aim.z)
    pole.normalize()
    const along=(this.la**2-this.lb**2+d*d)/(2*d),out=Math.sqrt(Math.max(0,this.la**2-along*along))
    knee.copy(aim).multiplyScalar(along).addScaledVector(pole,out)
    const lower=aim.multiplyScalar(d).sub(knee).normalize()
    frame(q1,knee.normalize(),pole).multiply(this.fa)
    frame(q2,lower,pole).multiply(this.fb)
    this.a.quaternion.copy(q1)
    this.b.quaternion.copy(q1).invert().multiply(q2)
    this.end.quaternion.copy(q2).invert().multiply(qw.copy(turnP).multiply(orient))
  }
}

const orient=new T.Quaternion(),right=new T.Vector3(),bladeUp=new T.Vector3(),bladeDir=new T.Vector3(),basis=new T.Matrix4(),grip=new T.Vector3(),rootTurn=new T.Quaternion()
/** Arm, dessen Hand an eine Stelle im Modellraum greift. Was die Hand hält, zeigt im Ruhezustand nach +z. */
export class Hand {
  private readonly limb:Limb
  private readonly base:T.Vector3
  private readonly want=new T.Vector3()
  private readonly have=new T.Vector3()
  private readonly wantDir=new T.Vector3(0,0,1)
  private readonly dir=new T.Vector3(0,0,1)
  private readonly wantUp=new T.Vector3(0,1,0)
  private readonly edge=new T.Vector3(0,1,0)
  private readonly bend:T.Vector3
  private readonly pole=new T.Vector3()
  constructor(private readonly rig:Rig,shoulder:string,elbow:string,hand:string,bend:V3) {
    this.limb=new Limb(rig,shoulder,elbow,hand,bend)
    this.base=rig.rested(hand);this.bend=new T.Vector3(...bend)
    this.reset()
  }
  reset() {this.want.copy(this.base);this.have.copy(this.base);this.dir.set(0,0,1);this.edge.set(0,1,0)}
  /** Griffpunkt und Richtung der Klinge; ux..uz zeigt zur Schneide. */
  aim(at:T.Vector3,dx:number,dy:number,dz:number,ux=0,uy=1,uz=0) {
    this.want.copy(at);this.wantDir.set(dx,dy,dz).normalize();this.wantUp.set(ux,uy,uz)
  }
  update(dt:number,rate:number,_scale:number) {
    const blend=1-Math.exp(-dt*rate),root=this.rig.root
    this.have.lerp(this.want,blend)
    this.dir.lerp(this.wantDir,blend)
    if(this.dir.lengthSq()<.02) this.dir.x+=.2
    this.edge.lerp(this.wantUp,blend)
    bladeDir.copy(this.dir).normalize()
    right.crossVectors(this.edge,bladeDir)
    if(right.lengthSq()<.001) right.set(1,0,0)
    right.normalize();bladeUp.crossVectors(bladeDir,right)
    root.getWorldQuaternion(rootTurn)
    orient.setFromRotationMatrix(basis.makeBasis(right,bladeUp,bladeDir)).premultiply(rootTurn)
    // Der Ellbogen knickt im Raum des Modells, nicht im Raum der gedrehten Brust.
    this.pole.copy(this.bend).applyQuaternion(rootTurn)
    const parent=this.limb.parent
    parent.getWorldQuaternion(turnP)
    this.pole.applyQuaternion(turnP.invert())
    this.limb.reach(grip.copy(this.have).applyMatrix4(root.matrixWorld),orient,this.pole)
  }
}

export type LegSpec={hip:string,knee:string,ankle:string,bend:V3,
  /** Versatz im Schrittzyklus 0..1 */
  phase:number,
  /** Auftrittspunkt in Modellkoordinaten; ohne Angabe lotrecht unter dem Knöchel. */
  toe?:V3}
type Leg={limb:Limb,home:T.Vector3,lift:T.Vector3,phase:number,foot:T.Vector3,from:T.Vector3,swing:number,planted:boolean}
export type Ground=(x:number,z:number)=>number
const up=new T.Vector3(0,1,0),spot=new T.Vector3(),goal=new T.Vector3(),tilt=new T.Quaternion()

/** Schritte mit festem Stand: Der Fuß bleibt in der Welt stehen, bis er an der Reihe ist. */
export class Gait {
  private readonly legs:Leg[]
  phase=0
  /** Anteil 0..1, mit dem die Füße gerade in der Luft hängen (Sprung, Flug, Tod). */
  air=0
  constructor(rig:Rig,specs:LegSpec[],private readonly step:{stride:number,lift:number,swing:number,pitch?:number}) {
    this.legs=specs.map(s=>{
      const ankle=rig.rested(s.ankle),home=s.toe?new T.Vector3(...s.toe):ankle.clone().setY(0)
      return {limb:new Limb(rig,s.hip,s.knee,s.ankle,s.bend),home,lift:ankle.sub(home),phase:s.phase,
        foot:new T.Vector3(NaN,0,0),from:new T.Vector3(),swing:1,planted:true}
    })
  }
  reset() {for(const l of this.legs) l.foot.x=NaN}
  /** `position`, `yaw` und Geschwindigkeit gehören dem Körper; `floor` liefert den Boden. */
  update(dt:number,position:T.Vector3,yaw:number,vx:number,vz:number,spin:number,scale:number,floor:Ground) {
    const speed=Math.hypot(vx,vz),moving=speed>.25 || Math.abs(spin)>.5
    const {stride,lift,swing}=this.step
    const rate=moving?Math.max(speed/stride,Math.min(2.2,Math.abs(spin)*.5),.9):0
    this.phase=(this.phase+dt*rate)%1
    const hold=rate?(1-swing)/rate:0,c=Math.cos(yaw),s=Math.sin(yaw)
    for(const leg of this.legs){
      const hx=leg.home.x*scale,hz=leg.home.z*scale
      spot.set(position.x+hx*c+hz*s,0,position.z-hx*s+hz*c)
      if(Number.isNaN(leg.foot.x)){leg.foot.copy(spot);leg.foot.y=floor(spot.x,spot.z);leg.swing=1}
      const t=(this.phase+leg.phase)%1
      const drift=Math.hypot(leg.foot.x-spot.x,leg.foot.z-spot.z)
      const go=moving?t<swing:drift>.1*scale+.03
      if(go && leg.planted && leg.swing>=1 && (moving || !this.legs.some(l=>l.swing<1))){leg.from.copy(leg.foot);leg.swing=0;leg.planted=false}
      if(drift>stride*1.6+.6){leg.foot.copy(spot);leg.foot.y=floor(spot.x,spot.z);leg.swing=1}
      if(leg.swing<1){
        leg.swing=Math.min(1,leg.swing+dt/(moving?swing/Math.max(rate,.001):.24))
        const u=smooth(leg.swing,0,1)
        // Vorhalten: der Fuß landet dort, wo der Körper in der Mitte der Standphase ist.
        const lead=hold*.5+(1-leg.swing)*(moving?swing/rate:0)
        goal.set(spot.x+vx*lead,0,spot.z+vz*lead)
        goal.y=floor(goal.x,goal.z)
        leg.foot.lerpVectors(leg.from,goal,u)
        leg.foot.y+=Math.sin(Math.PI*leg.swing)*lift*scale*(moving?clamp(.5+speed*.16,.5,1.5):.45)
      } else if(!moving || t>=swing) leg.planted=true
      const pitch=leg.swing<1?Math.sin(leg.swing*Math.PI*2)*(this.step.pitch??.5)*(moving?1:.3):0
      orient.setFromAxisAngle(up,yaw).multiply(tilt.setFromAxisAngle(axisX.set(1,0,0),pitch+this.air*.5))
      goal.copy(leg.foot)
      if(this.air>0) goal.lerp(spot.setY(position.y+leg.home.y*scale-.12*scale).addScaledVector(up,.18*scale),this.air)
      goal.addScaledVector(knee.copy(leg.lift).multiplyScalar(scale).applyQuaternion(orient),1)
      leg.limb.reach(goal,orient)
    }
  }
  /** Boden unter der Mitte aller Füße: damit neigt sich der Körper am Hang. */
  shake(amount:number) {for(const l of this.legs) l.foot.y+=amount}
}

/** Nachschwingende Kette: Schweif, Mähne, Bänder. */
export class Tail {
  private readonly x:number[]
  private readonly y:number[]
  private readonly vx:number[]
  private readonly vy:number[]
  constructor(private readonly rig:Rig,private readonly names:string[],private readonly loose=1) {
    this.x=names.map(()=>0);this.y=names.map(()=>0);this.vx=names.map(()=>0);this.vy=names.map(()=>0)
  }
  /** `x`, `y` sind die Grundbiegung je Glied, `spin` die Drehgeschwindigkeit des Körpers. */
  update(dt:number,t:number,x:number,y:number,spin:number,sway:number,tempo=2) {
    const n=this.names.length,step=Math.min(dt,.033)
    for(let i=0;i<n;i++){
      const phase=t*tempo-i*.75
      const wantY=y-spin*.11*this.loose+Math.sin(phase)*sway*(.5+i/n),wantX=x+Math.sin(phase*.73+1)*sway*.35
      const stiff=90-i*38/n,drag=11-i*3/n
      this.vx[i]+=((wantX-this.x[i])*stiff-this.vx[i]*drag)*step
      this.vy[i]+=((wantY-this.y[i])*stiff-this.vy[i]*drag)*step
      this.x[i]=clamp(this.x[i]+this.vx[i]*step,-1.2,1.2);this.y[i]=clamp(this.y[i]+this.vy[i]*step,-1.2,1.2)
      this.rig.turn(this.names[i],this.x[i],this.y[i],0)
    }
  }
}

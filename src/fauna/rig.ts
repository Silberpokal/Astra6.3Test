import { clamp, mix, smooth, tau, type Point } from '../geometry'

// Skelett und Schritte. Vorn ist +z, oben +y, +x ist die linke Seite des Tiers.
// Ein gesetzter Fuß bleibt an seinem Weltpunkt stehen, bis er wieder abhebt.

/** Gelenk: Elternteil (-1 = Körperursprung am Boden) und Ort in Ruhestellung. */
export type Joint=readonly [parent:number,x:number,y:number,z:number]

export class Skeleton {
  readonly n:number
  readonly rest:Float32Array
  readonly parent:Int8Array
  /** Drehung je Gelenk in Reihenfolge YXZ: x nickt nach unten, y dreht nach links, z rollt. */
  readonly turn:Float32Array
  readonly shift:Float32Array
  readonly size:Float32Array
  /** Drehmatrix (9) und Ort (3) je Gelenk in der Welt. */
  readonly world:Float32Array
  readonly base=new Float32Array(12)
  scale=1
  yaw=0
  private readonly free:Uint8Array
  constructor(joints:readonly Joint[]) {
    const n=this.n=joints.length
    this.rest=new Float32Array(n*3);this.parent=new Int8Array(n)
    this.turn=new Float32Array(n*3);this.shift=new Float32Array(n*3);this.size=new Float32Array(n*3).fill(1)
    this.world=new Float32Array(n*12);this.free=new Uint8Array(n)
    for(const [i,j] of joints.entries()){this.parent[i]=j[0];this.rest.set([j[1],j[2],j[3]],i*3)}
  }
  reset() {
    this.turn.fill(0);this.shift.fill(0);this.size.fill(1)
  }
  bend(i:number,x:number,y=0,z=0) {
    const k=i*3
    this.turn[k]+=x;this.turn[k+1]+=y;this.turn[k+2]+=z
  }
  move(i:number,x:number,y:number,z:number) {
    const k=i*3
    this.shift[k]+=x;this.shift[k+1]+=y;this.shift[k+2]+=z
  }
  stretch(i:number,x:number,y=x,z=x) {
    const k=i*3
    this.size[k]=x;this.size[k+1]=y;this.size[k+2]=z
  }
  /** Gelenke einer Beinkette: sie folgen `limb` statt der eigenen Drehung. */
  ik(first:number) {for(let i=0;i<3;i++) this.free[first+i]=1}
  place(x:number,y:number,z:number,yaw:number,pitch:number,roll:number,scale:number) {
    euler(this.base,0,pitch,yaw,roll,scale,scale,scale)
    this.base[9]=x;this.base[10]=y;this.base[11]=z
    this.scale=scale;this.yaw=yaw
  }
  solve() {
    const {world:w,rest,turn,shift,size,parent}=this
    for(let i=0;i<this.n;i++){
      if(this.free[i]) continue
      const p=parent[i],m=p<0?this.base:w,o=p<0?0:p*12,k=i*3,d=i*12
      const x=rest[k]-(p<0?0:rest[p*3])+shift[k],y=rest[k+1]-(p<0?0:rest[p*3+1])+shift[k+1],z=rest[k+2]-(p<0?0:rest[p*3+2])+shift[k+2]
      euler(local,0,turn[k],turn[k+1],turn[k+2],size[k],size[k+1],size[k+2])
      for(let r=0;r<3;r++){
        const a=m[o+r*3],b=m[o+r*3+1],c=m[o+r*3+2]
        for(let s=0;s<3;s++) w[d+r*3+s]=a*local[s]+b*local[3+s]+c*local[6+s]
        w[d+9+r]=a*x+b*y+c*z+m[o+9+r]
      }
    }
  }
  /** Ruheort, vom Gelenk i mitgenommen, in der Welt. */
  point(i:number,x:number,y:number,z:number,out:Float32Array|number[]) {
    const w=i<0?this.base:this.world,o=i<0?0:i*12
    if(i>=0){x-=this.rest[i*3];y-=this.rest[i*3+1];z-=this.rest[i*3+2]}
    for(let r=0;r<3;r++) out[r]=w[o+r*3]*x+w[o+r*3+1]*y+w[o+r*3+2]*z+w[o+9+r]
    return out
  }
  /**
   * Dreigliedriges Bein: Oberschenkel `u`, Unterschenkel `u+1`, Fuß `u+2`. Der Fuß steht auf (x,y,z),
   * `pitch` kippt ihn um den Auflagepunkt, `pole` ist die Beugerichtung des Knies in Ruhestellung.
   */
  limb(leg:Leg,x:number,y:number,z:number,pitch:number,twist=0,roll=0) {
    const {rest:r,world:w}=this,u=leg.joint,k=u*3,s=this.scale
    // Fuß: eigene Ausrichtung, unabhängig vom Körper.
    const f=(u+2)*12
    euler(w,f,pitch,this.yaw+twist,roll,s,s,s)
    const ax=r[k+6]-leg.sole[0],ay=r[k+7]-leg.sole[1],az=r[k+8]-leg.sole[2]
    const tx=w[f+9]=x+w[f]*ax+w[f+1]*ay+w[f+2]*az
    const ty=w[f+10]=y+w[f+3]*ax+w[f+4]*ay+w[f+5]*az
    const tz=w[f+11]=z+w[f+6]*ax+w[f+7]*ay+w[f+8]*az
    const p=this.parent[u]
    this.point(p,r[k],r[k+1],r[k+2],hip)
    let dx=tx-hip[0],dy=ty-hip[1],dz=tz-hip[2]
    const l1=leg.l1*s,l2=leg.l2*s
    const real=Math.hypot(dx,dy,dz)||1e-5,d=clamp(real,Math.abs(l1-l2)*1.02+1e-4,(l1+l2)*.999)
    dx/=real;dy/=real;dz/=real
    const m=p<0?this.base:w,o=p<0?0:p*12,q=leg.pole
    let px=(m[o]*q[0]+m[o+1]*q[1]+m[o+2]*q[2])/s,py=(m[o+3]*q[0]+m[o+4]*q[1]+m[o+5]*q[2])/s,pz=(m[o+6]*q[0]+m[o+7]*q[1]+m[o+8]*q[2])/s
    const along=px*dx+py*dy+pz*dz
    px-=dx*along;py-=dy*along;pz-=dz*along
    const l=Math.hypot(px,py,pz)||1
    px/=l;py/=l;pz/=l
    const a=(l1*l1+d*d-l2*l2)/(2*l1*d),h=Math.sqrt(Math.max(0,1-a*a))
    const kx=dx*a+px*h,ky=dy*a+py*h,kz=dz*a+pz*h
    // Normale der Beinebene bleibt für beide Knochen dieselbe, dadurch verdreht sich nichts.
    const nx=dy*pz-dz*py,ny=dz*px-dx*pz,nz=dx*py-dy*px
    align(w,u*12,leg.frame,0,kx,ky,kz,nx,ny,nz,s)
    w[u*12+9]=hip[0];w[u*12+10]=hip[1];w[u*12+11]=hip[2]
    const e=(u+1)*12
    const ex=hip[0]+kx*l1,ey=hip[1]+ky*l1,ez=hip[2]+kz*l1
    let gx=hip[0]+dx*d-ex,gy=hip[1]+dy*d-ey,gz=hip[2]+dz*d-ez
    const g=Math.hypot(gx,gy,gz)||1
    gx/=g;gy/=g;gz/=g
    align(w,e,leg.frame,9,gx,gy,gz,nx,ny,nz,s)
    w[e+9]=ex;w[e+10]=ey;w[e+11]=ez
    // Reicht das Bein nicht, bleibt der Fuß am Knöchel statt in der Luft.
    if(real>d){
      const back=real-d
      w[f+9]-=dx*back;w[f+10]-=dy*back;w[f+11]-=dz*back
    }
  }
  /** Schreibt die fertigen Gelenkmatrizen als drei Zeilen je Gelenk. */
  bake(out:Float32Array,first:number) {
    const {world:w,rest:r}=this
    for(let i=0;i<this.n;i++){
      const o=i*12,d=(first+i)*12,k=i*3
      for(let row=0;row<3;row++){
        const a=w[o+row*3],b=w[o+row*3+1],c=w[o+row*3+2]
        out[d+row*4]=a;out[d+row*4+1]=b;out[d+row*4+2]=c
        out[d+row*4+3]=w[o+9+row]-a*r[k]-b*r[k+1]-c*r[k+2]
      }
    }
  }
}
const local=new Float32Array(9),hip=new Float32Array(3)

function euler(m:Float32Array,o:number,x:number,y:number,z:number,a:number,b:number,c:number) {
  const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z)
  m[o]=(cy*cz+sy*sx*sz)*a;m[o+1]=(sy*sx*cz-cy*sz)*b;m[o+2]=sy*cx*c
  m[o+3]=cx*sz*a;m[o+4]=cx*cz*b;m[o+5]=-sx*c
  m[o+6]=(cy*sx*sz-sy*cz)*a;m[o+7]=(cy*sx*cz+sy*sz)*b;m[o+8]=cy*cx*c
}
/** R=[d n d×n]·[d₀ n₀ d₀×n₀]ᵀ, Ruhebasis in `frame` ab `at`. */
function align(m:Float32Array,o:number,frame:Float32Array,at:number,dx:number,dy:number,dz:number,nx:number,ny:number,nz:number,s:number) {
  const cx=dy*nz-dz*ny,cy=dz*nx-dx*nz,cz=dx*ny-dy*nx,f=frame
  for(let k=0;k<3;k++){
    const a=f[at+k]*s,b=f[at+3+k]*s,c=f[at+6+k]*s
    m[o+k]=dx*a+nx*b+cx*c;m[o+3+k]=dy*a+ny*b+cy*c;m[o+6+k]=dz*a+nz*b+cz*c
  }
}

export type Leg={
  joint:number,sole:Point,pole:Point
  /** Einsatz im Schrittzyklus für Schritt, Trab und Galopp. */
  beat:readonly [number,number,number]
  front:boolean,l1:number,l2:number,frame:Float32Array
  /** Versatz des Fußes nach außen und vorn beim Liegen und beim Sitzen. */
  lie:readonly [number,number],sit:readonly [number,number]
}
/** Bein aus Ruhepunkten; die Beugerichtung ergibt sich aus dem Knie, wenn `pole` fehlt. */
export function leg(joints:readonly Joint[],joint:number,sole:Point,beat:readonly [number,number,number],front:boolean,pole?:Point):Leg {
  const at=(i:number)=>joints[joint+i].slice(1) as number[]
  const [a,b,c]=[at(0),at(1),at(2)]
  const d=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],l=Math.hypot(d[0],d[1],d[2])
  for(let i=0;i<3;i++) d[i]/=l
  let p=pole?[...pole]:[b[0]-a[0],b[1]-a[1],b[2]-a[2]]
  const t=p[0]*d[0]+p[1]*d[1]+p[2]*d[2]
  p=p.map((v,i)=>v-d[i]*t)
  const w=Math.hypot(...p)||1
  p=p.map(v=>v/w)
  const n=[d[1]*p[2]-d[2]*p[1],d[2]*p[0]-d[0]*p[2],d[0]*p[1]-d[1]*p[0]]
  const frame=new Float32Array(18)
  const l1=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l2=Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2])
  for(const [k,from,to,length] of [[0,a,b,l1],[9,b,c,l2]] as const){
    const u=[(to[0]-from[0])/length,(to[1]-from[1])/length,(to[2]-from[2])/length]
    // Steht das Bein aus der Ebene, wird die Normale passend zur Knochenrichtung gestellt.
    const e=n[0]*u[0]+n[1]*u[1]+n[2]*u[2]
    const m=n.map((v,i)=>v-u[i]*e),h=Math.hypot(...m)||1
    for(let i=0;i<3;i++) m[i]/=h
    frame.set([...u,...m,u[1]*m[2]-u[2]*m[1],u[2]*m[0]-u[0]*m[2],u[0]*m[1]-u[1]*m[0]],k)
  }
  return {joint,sole,pole:p as Point,beat,front,l1,l2,frame,lie:[0,0],sit:[0,0]}
}

/** Laufzustand eines Tiers. Je Fuß: Standpunkt, Abhebepunkt, Schwungfortschritt. */
export class Feet {
  phase=0
  trot=0
  gallop=0
  /** Schritte je Sekunde und Anteil am Boden. */
  rate=0
  duty=.7
  height=0
  tilt=0
  lean=0
  /** Bodenhöhe; die Schauseite setzt hier eine Ebene ein. */
  static floor:(x:number,z:number)=>number=()=>0
  get ground(){return Feet.floor}
  readonly x:Float32Array;readonly y:Float32Array;readonly z:Float32Array
  readonly fx:Float32Array;readonly fy:Float32Array;readonly fz:Float32Array
  /** 0 = steht, sonst Fortschritt im Schwung. */
  readonly swing:Float32Array
  /** Richtung, in die der Fuß beim Aufsetzen zeigte. Er dreht sich am Boden nicht mit. */
  readonly heading:Float32Array
  /** Last auf Vorder- und Hinterbeinen: 0 in der Luft, am größten in der Mitte der Standphase, um ihren Mittelwert verschoben. */
  readonly load=[0,0]
  /** Zähler gesetzter Füße; der Klang hört darauf. */
  steps=0
  private readonly span:Float32Array
  private readonly last:Float32Array
  constructor(readonly legs:readonly Leg[],
    /** Beinlänge, Schrittweite, Hubhöhe in Metern bei Größe 1. */
    readonly shape:{length:number,reach:number,lift:number,gallops:boolean}) {
    const n=legs.length
    this.x=new Float32Array(n);this.y=new Float32Array(n);this.z=new Float32Array(n)
    this.fx=new Float32Array(n);this.fy=new Float32Array(n);this.fz=new Float32Array(n)
    this.swing=new Float32Array(n);this.span=new Float32Array(n);this.last=new Float32Array(n)
    this.heading=new Float32Array(n)
  }
  /** Alle Füße ohne Schritt an ihren Platz stellen. */
  plant(x:number,z:number,yaw:number,scale:number) {
    const s=Math.sin(yaw),c=Math.cos(yaw)
    for(const [i,l] of this.legs.entries()){
      const a=l.sole[0]*scale,b=l.sole[2]*scale
      this.x[i]=this.fx[i]=x+a*c+b*s
      this.z[i]=this.fz[i]=z-a*s+b*c
      this.y[i]=this.fy[i]=this.ground(this.x[i],this.z[i])
      this.swing[i]=0
      this.heading[i]=yaw
    }
    this.settle(1,scale)
  }
  private settle(k:number,scale:number) {
    let front=0,back=0,nf=0,nb=0,left=0,right=0,fz=0,bz=0,w=0
    for(const [i,l] of this.legs.entries()){
      const y=this.swing[i]?mix(this.fy[i],this.y[i],this.swing[i]):this.y[i]
      if(l.sole[0]>0) left+=y; else right+=y
      w+=Math.abs(l.sole[0])
      if(l.front){front+=y;nf++;fz+=l.sole[2]} else {back+=y;nb++;bz+=l.sole[2]}
    }
    const n=this.legs.length
    if(nf && nb){
      front/=nf;back/=nb;fz/=nf;bz/=nb
      // Höhe an der Körpermitte, nicht am Mittel der Füße.
      this.height=mix(this.height,mix(back,front,clamp(-bz/Math.max(.01,fz-bz),0,1)),k)
      this.tilt=mix(this.tilt,Math.atan2(back-front,(fz-bz)*scale),k)
    } else this.height=mix(this.height,(front+back)/n,k)
    this.lean=mix(this.lean,Math.atan2(left-right,w*scale),k)
  }
  /**
   * Ein Zeitschritt. (vx,vz): Geschwindigkeit, spin: Drehrate. `lie` und `sit` 0..1: Füße rutschen unter den Körper.
   */
  walk(dt:number,x:number,z:number,yaw:number,scale:number,vx:number,vz:number,spin:number,lie=0,sit=0) {
    const v=Math.hypot(vx,vz),L=this.shape.length*scale,fr=v*v/(9.81*L)
    const stride=this.shape.reach*2.3*L*Math.max(.02,fr)**.3
    this.rate=v/stride
    this.duty=clamp(.55*Math.max(.01,fr)**-.14,.32,.72)
    const ease=1-Math.exp(-dt*4)
    this.trot=mix(this.trot,smooth(fr,.32,.75),ease)
    this.gallop=mix(this.gallop,this.shape.gallops?smooth(fr,2,3.3):0,ease)
    this.phase=(this.phase+this.rate*dt)%1
    const s=Math.sin(yaw),c=Math.cos(yaw),moving=v>.06*Math.sqrt(L)
    let lifted=0
    for(const a of this.swing) lifted+=Number(a>0)
    for(const [i,l] of this.legs.entries()){
      const offset=mix(mix(l.beat[0],l.beat[1],this.trot),l.beat[2],this.gallop)
      const psi=(this.phase+offset+2)%1,prev=this.last[i]
      this.last[i]=psi
      const home=(ahead:number)=>{
        const turn=spin*ahead,u=s*Math.cos(turn)+c*Math.sin(turn),w=c*Math.cos(turn)-s*Math.sin(turn)
        const a=(l.sole[0]+Math.sign(l.sole[0])*(l.lie[0]*lie+l.sit[0]*sit))*scale,b=(l.sole[2]+l.lie[1]*lie+l.sit[1]*sit)*scale
        goal[0]=x+vx*ahead+a*w+b*u
        goal[1]=z+vz*ahead-a*u+b*w
      }
      if(this.swing[i] || lie+sit>.02) this.heading[i]+=Math.atan2(Math.sin(yaw-this.heading[i]),Math.cos(yaw-this.heading[i]))*(1-Math.exp(-dt*14))
      if(lie+sit>.02){
        home(0)
        const k=1-Math.exp(-dt*5)
        this.x[i]=mix(this.x[i],goal[0],k);this.z[i]=mix(this.z[i],goal[1],k)
        this.y[i]=mix(this.y[i],this.ground(goal[0],goal[1]),k)
        this.swing[i]=0
        continue
      }
      if(!this.swing[i]){
        home(0)
        const off=Math.hypot(this.x[i]-goal[0],this.z[i]-goal[1])
        const due=moving?(prev<this.duty && psi>=this.duty) || off>L*1.05:off>L*.2 && lifted<Math.max(1,this.legs.length/3)
        if(due){
          this.swing[i]=1e-4
          this.span[i]=moving?clamp((1-this.duty)/Math.max(.2,this.rate),.07,.9):.3*Math.sqrt(L)+.06
          this.fx[i]=this.x[i];this.fy[i]=this.y[i];this.fz[i]=this.z[i]
          lifted++
          this.aim(i,home,moving,0)
          this.y[i]=this.ground(goal[0],goal[1])
        }
      }
      if(this.swing[i]){
        this.swing[i]+=dt/this.span[i]
        const left=Math.max(0,1-this.swing[i])
        this.aim(i,home,moving,left)
        this.x[i]=goal[0];this.z[i]=goal[1]
        if(this.swing[i]>=1){
          this.swing[i]=0
          this.y[i]=this.ground(goal[0],goal[1])
          this.steps++
        }
      }
    }
    // Der Rumpf bekommt seine Bewegung von den Füßen, nicht aus einer eigenen Uhr: So passt er in jeder Gangart.
    let front=0,hind=0,nf=0,nh=0
    for(const [i,l] of this.legs.entries()) {
      const u=this.last[i]/this.duty,force=u<1?Math.sin(Math.PI*u):0
      if(l.front) {front+=force;nf++} else {hind+=force;nh++}
    }
    const mean=this.duty*.6366,soft=1-Math.exp(-dt*26)
    this.load[0]=mix(this.load[0],nf?front-nf*mean:0,soft);this.load[1]=mix(this.load[1],nh?hind-nh*mean:0,soft)
    this.settle(1-Math.exp(-dt*9),scale)
  }
  private aim(i:number,home:(ahead:number)=>void,moving:boolean,left:number) {
    // Landung: dort, wo der Körper in der Mitte der nächsten Standphase sein wird.
    home(left*this.span[i]+(moving?this.duty/Math.max(.2,this.rate)*.5:0))
  }
  /** Fußpunkt jetzt, mit Hub. out: x,y,z, Schwung 0..1 (0 = steht). */
  at(i:number,scale:number,out:Float32Array) {
    const t=this.swing[i]
    if(!t){out[0]=this.x[i];out[1]=this.y[i];out[2]=this.z[i];out[3]=0;return out}
    const e=t*t*(3-2*t)
    out[0]=mix(this.fx[i],this.x[i],e);out[2]=mix(this.fz[i],this.z[i],e)
    const lift=this.shape.lift*scale*(1+.7*this.trot+.5*this.gallop)
    out[1]=mix(this.fy[i],this.y[i],e)+lift*Math.sin(Math.PI*Math.min(1,t**.85))
    out[3]=t
    return out
  }
  /** Federn des Rumpfs: -1..1, zweimal je Zyklus im Schritt und Trab, einmal im Galopp. */
  get bounce(){return mix(Math.cos(this.phase*tau*2),Math.cos(this.phase*tau+.6),this.gallop)}
}
const goal=[0,0]

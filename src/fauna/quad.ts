import { clamp, mix, smooth, tau, type Point } from '../geometry'
import { type Brush, type Clay, type Cut, flat, type Part } from './clay'
import { type Beast, lid } from './kinds'
import { type Joint, leg, Skeleton } from './rig'

// Gemeinsamer Bauplan der Vierbeiner: Gelenke, Gangarten, Grasen, Liegen, Sitzen.
// Nummern: 0 Becken, 1 Brust, 2–3 Hals, 4 Kopf, 5 Augen, 6–7 Ohren, 8–11 Schwanz, ab 12 Beine.

export const bone={hips:0,chest:1,neck:2,nape:3,head:4,eyes:5,ear:6,tail:8,front:12,hind:18} as const
type Limb=readonly [hip:Point,knee:Point,ankle:Point,sole:Point]
export type Plan={
  hips:Point,chest:Point,neck:Point,nape:Point,head:Point,eyes:Point,ear:Point
  tail:readonly [Point,Point,Point,Point]
  front:Limb,hind:Limb
  /** Nasenspitze, damit das Maul beim Grasen genau den Boden erreicht. */
  muzzle:Point
  /** Absenkung im Liegen und im Sitzen. */
  drop:number,seat:number
  reach?:number,lift?:number,gallops?:boolean
  /** Wie weit Schultern und Brust beim Grasen mitgehen. */
  stoop?:number
  /** Verhältnis der Beugung beim Grasen: Hals, Nacken, Kopf. */
  bow?:readonly [number,number,number]
  /** Beugung des Fußes im Schwung, vorn und hinten. */
  fold?:readonly [number,number]
  /** Biegsamkeit der Wirbelsäule: Katze 1, Pferd .4. */
  supple?:number
  /** Kopfgröße gegenüber der geformten. */
  skull?:number
  /** Wie eng sich die Art im Schlaf einrollt. */
  curl?:number
  /** Hoppelt: Vorder- und Hinterbeine setzen paarweise auf. */
  bound?:boolean
  /** Wirft sich bei der eigenen Geste auf den Rücken. */
  rolls?:boolean
  /** Schwanz: Ruhebogen je Glied und Anheben bei Aufmerksamkeit. */
  curve?:number,perk?:number
}

export function quad(o:Plan) {
  const mirror=(p:Point,s:number):Point=>[p[0]*s,p[1],p[2]]
  const joints:Joint[]=[[-1,...o.hips],[0,...o.chest],[1,...o.neck],[2,...o.nape],[3,...o.head],[4,...o.eyes],
    [4,...o.ear],[4,...mirror(o.ear,-1)],[0,...o.tail[0]],[8,...o.tail[1]],[9,...o.tail[2]],[10,...o.tail[3]]]
  for(const [limb,parent] of [[o.front,1],[o.hind,0]] as const) for(const s of [1,-1]){
    const u=joints.length
    joints.push([parent,...mirror(limb[0],s)],[u,...mirror(limb[1],s)],[u+1,...mirror(limb[2],s)])
  }
  const legs=[
    leg(joints,12,mirror(o.front[3],1),[.25,.5,.55],true,[0,0,-1]),leg(joints,15,mirror(o.front[3],-1),[.75,1,.68],true,[0,0,-1]),
    leg(joints,18,mirror(o.hind[3],1),[0,0,0],false,[0,0,1]),leg(joints,21,mirror(o.hind[3],-1),[.5,.5,.13],false,[0,0,1])
  ]
  if(o.bound) for(const [i,l] of legs.entries()) l.beat=([[.44,.44,.44],[.52,.52,.52],[0,0,0],[.04,.04,.04]] as const)[i]
  const length=o.hind[0][1]-o.hind[3][1]
  const shape={length,reach:o.reach??1,lift:o.lift??length*.15,gallops:o.gallops??true}
  const cannon=[o.front[2][1]-o.front[3][1],o.hind[2][1]-o.hind[3][1]]
  for(const l of legs){
    l.lie=l.front?[.015,-cannon[0]*.55]:[length*.1,cannon[1]*.8]
    l.sit=l.front?[0,-.02]:[length*.06,o.seat*.52]
  }
  const body=o.front[0][2]-o.hips[2]
  const fold=o.fold??[1.05,.75],supple=o.supple??.6,bow=o.bow??[1,.35,-.5]
  const k0=new Skeleton(joints),nose=[0,0,0]
  // Kleinste Beugung suchen, bei der das Maul den Boden berührt; im Stehen gehen die Schultern mit.
  const stoop=o.stoop??.2
  function dip(lie:number) {
    let best=0,least=Infinity
    for(let g=0;g<2.8;g+=.02){
      k0.reset();k0.place(0,-lie*o.drop-(1-lie)*stoop*.3*length,0,0,0,0,1)
      k0.bend(1,stoop*(1-lie));k0.bend(2,g*bow[0]);k0.bend(3,g*bow[1]);k0.bend(4,g*bow[2]);k0.stretch(4,o.skull??1)
      k0.solve()
      k0.point(4,...o.muzzle,nose)
      if(nose[1]<least){least=nose[1];best=g}
      if(nose[1]<.02*length) break
    }
    return best
  }
  const reachDown=dip(0),reachLie=dip(1),spot=new Float32Array(4),air=new Float32Array(3),rel=[0,0,0,0]
  /** Halbe Rumpfbreite: So hoch liegt die Mitte, wenn das Tier auf der Seite liegt. */
  const foot=.045*length
  const flank=o.front[0][0]*1.65,height=o.hips[1]
  function pose(k:Skeleton,a:Beast,t:number) {
    const f=a.feet!,s=a.scale,p=f.phase*tau,run=f.gallop
    const walk=Math.min(1,a.speed/(.42*Math.sqrt(9.81*length*s)))
    const {lie,sit,graze,alert,fear,seed}=a
    const still=1-walk,breath=Math.sin(t*(1.5-.6*a.sleep)+seed*30)
    const {joy,grip,fight,fold:buckle,fall,limp,side,kick}=a,alive=1-limp
    const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),half=Math.max(.04*length,a.speed*f.duty/Math.max(.2,f.rate)*.5)
    for(const [i,l] of legs.entries()) {
      f.at(i,s,spot)
      const hx=a.x+l.sole[0]*s*cs+l.sole[2]*s*sn,hz=a.z-l.sole[0]*s*sn+l.sole[2]*s*cs
      rel[i]=clamp(((spot[0]-hx)*sn+(spot[2]-hz)*cs)/half,-1.3,1.3)*walk
    }
    // Im Schritt hebt sich der Rumpf über dem stehenden Bein, in Trab und Galopp federt er darauf ein.
    const spring=(1-(o.bound?walk:0))*walk*length*mix(mix(.018,-.05,f.trot),-.075,run)
    const front=f.load[0]*spring,hind=f.load[1]*spring
    // 1 = Hinterbeine weit untergesetzt, Rücken rund; -1 = gestreckt.
    const gather=clamp((rel[2]+rel[3]-rel[0]-rel[1])*.25,-1,1)
    const twistHip=(rel[3]-rel[2])*.5,twistChest=(rel[1]-rel[0])*.5
    const leap=o.bound?walk:0,roll=o.rolls?a.show*a.show*(3-2*a.show):0
    let up=(front+hind)*.5-Math.abs(f.tilt)*length*.1-buckle*(1-fall)*o.drop*.62-lie*o.drop-graze*(1-lie)*stoop*.3*length+breath*.004*length
      +leap*length*(.22+.25*run)*Math.max(0,Math.sin(p-.5))+roll*o.hips[1]*1.45
    // Ruhig stehen heißt: das Gewicht wandert, ein Hinterbein ruht auf der Spitze.
    const idle=(1-walk)*(1-lie)*(1-sit)*(1-fall)*(1-graze*.5)*(1-fight)*alive,shift=Math.sin(t*.23+seed*40),ease=smooth(Math.abs(shift),.35,.8)*idle
    const rock=leap*.2*Math.sin(p+2.2)+(hind-front)/body+buckle*(1-fall)*.3
    // Auf die Seite fallen: Der Rücken sinkt zur haltenden Figur, die Beine strecken sich von ihr weg.
    const topple=-side*Math.PI*.485*fall
    if(fall) up=mix(height+up,flank,fall)-height*Math.cos(topple)
    const slip=Math.sin(topple)*height*s
    const tip=mix(clamp(f.lean,-.3,.3)*.5*(1-lie),f.lean,fall)+clamp(-a.spin*a.speed*.02,-.14,.14)
      +topple-side*joy*(.05+.025*Math.sin(t*2.6))+.03*shift*ease+roll*(Math.PI+.22*Math.sin(t*2.1+seed*9))
    k.reset()
    k.place(a.x+slip*cs,f.height+up*s,a.z-slip*sn,a.yaw,f.tilt*mix(.86,1,fall)*(1-sit)+rock,tip,s)
    const curl=(seed>.5?1:-1)*a.sleep*(o.curl??1)
    const calm=1-run*.7
    // Gegenwehr ohne Takt: Zerren, Werfen, kurzes Innehalten.
    const wild=fight*Math.sin(t*9.3+seed*7)*(.55+.45*Math.sin(t*3.7+seed*3)),jerk=fight*Math.sin(t*13.1+seed*11)*Math.sin(t*4.9)
    k.bend(0,-run*.17*supple*gather+.05*jerk,.075*supple*twistHip*calm+.16*wild+curl*.1*lie,.05*twistHip*calm+.04*shift*ease+.08*jerk)
    k.bend(1,run*.31*supple*gather+.012*breath*alive+stoop*graze*(1-lie)-.12*jerk,
      -.13*supple*(twistHip-.4*twistChest)*calm+curl*.22*supple+clamp(a.spin*.07,-.16,.16)*supple-.24*wild,-.06*twistChest*calm-.09*wild)
    if(sit){
      k.move(0,0,-o.seat*sit,o.seat*.1*sit)
      k.bend(0,-Math.asin(Math.min(.9,o.seat/body))*sit*.92)
      k.bend(2,.22*sit);k.bend(3,.16*sit)
    }
    const chew=graze*(1-walk)*Math.sin(t*7+seed*9)*.035
    const down=Math.max(graze,a.sleep*lie)*(1-grip)*(1-fall),g=mix(reachDown*down,reachLie*down,lie)
    const look=1-.5*graze
    const nod=walk*(1-run)*(.05*Math.cos(p*2+.9)-front/length*.6)
    k.bend(2,g*bow[0]-.15*alert+.2*run+nod+.018*breath*still-.3*grip+.09*joy+.52*limp*(1-grip),a.lookYaw*.3*look+curl*.5+side*(.2*grip+.14*joy+.15*limp)+.2*wild)
    k.bend(3,g*bow[1]-.1*alert+.1*run-.26*grip+.2*limp*(1-grip),a.lookYaw*.3*look+curl*.4+side*(.14*grip+.12*joy+.12*limp),-curl*.2)
    k.bend(4,g*bow[2]+.2*alert-.24*run-rock-nod*.8+chew+a.lookPitch+.2*a.sleep*(1-down)-.34*grip+.06*joy-.1*limp+.2*jerk,a.lookYaw*.4*look+curl*.3+side*(.12*joy+.1*limp)-.25*wild,
      -side*joy*(.24+.08*Math.sin(t*2.6+1))+.12*Math.sin(t*.7+seed*17)*a.play+.16*Math.sin(seed*50+Math.floor(t*.31+seed*3))*alert)
    k.stretch(4,o.skull??1)
    k.stretch(5,1,mix(lid(t,seed,a.sleep)*(1-.62*joy),.5,limp),1)
    for(const [i,side] of [1,-1].entries()){
      const flick=Math.exp(-46*Math.sin(t*(.83+seed*.3)+seed*20+i*1.9)**2)*alive
      k.bend(6+i,.55*fear*(.4+.6*walk)+.3*run-.1*alert*alive+.5*grip+.2*limp+.16*joy,side*(flick*.5-.25*alert),side*(-.32*flick*(1-a.sleep)-.28*fear+.16*a.sleep))
    }
    const curve=o.curve??0,perk=o.perk??0
    for(let i=0;i<4;i++) k.bend(8+i,curve*(1-alert*.6)*(1-lie*.4)*alive-perk*(alert*.5+fear*.6+.4*run+.3*a.play+1.1*joy)*alive-.12*run+a.tail[4+i],
      a.tail[i]*(1+i*.22)+curl*.45*lie)
    k.solve()
    const low=Math.max(lie,buckle*(1-fall))
    for(const [i,l] of legs.entries()){
      f.at(i,s,spot)
      const lean=l.front?.3:.4,e=spot[3]
      let pitch=-lean*rel[i]*(1-low)
      if(e) pitch+=fold[l.front?0:1]*Math.sin(Math.PI*e**.8)*(.55+.45*walk)*(l.front?1:.9)
      if(!l.front && (i===2)===(shift>0)) pitch+=.42*ease
      // Sohlen liegen am Hang an und drehen sich im Stand nicht mit dem Körper.
      pitch+=f.tilt*(1-low)*(e?1-Math.sin(Math.PI*e):1)
      const twist=clamp(Math.atan2(Math.sin(f.heading[i]-a.yaw),Math.cos(f.heading[i]-a.yaw)),-.8,.8)*(1-low)*(1-fall)
      pitch=mix(pitch,l.front?1.36:-1.3,low*(l.front?1:mix(.35,1,Math.max(lie,fall))))
      if(!l.front) pitch=mix(pitch,-1.05,sit)
      if(roll>.01){
        // Auf dem Rücken rudern die Pfoten in der Luft.
        k.point(l.front?1:0,l.sole[0]*.8,l.sole[1]+length*.42,l.sole[2]+(l.front?-.1:.2)*length,air)
        const paddle=Math.sin(t*3.4+i*1.7)*length*.12*s
        for(let j=0;j<3;j++) spot[j]=mix(spot[j],air[j],roll)
        spot[1]+=paddle*roll
        k.limb(l,spot[0],spot[1],spot[2],mix(pitch,l.front?1.9:-1.9,roll))
        continue
      }
      if(fall>.001 || fight>.01){
        const thrash=kick*Math.sin(t*(8.4+i*.7)+i*2.3)*(.6+.4*Math.sin(t*2.9+i)),upper=l.sole[0]*side<0
        k.point(l.front?1:0,l.sole[0]*.9,l.sole[1]+length*(.1+.1*Math.abs(thrash)),l.sole[2]+length*((l.front?.04:.13)+.24*thrash),air)
        const ground=f.ground(air[0],air[2])+(foot+(upper?.07*length:0))*s
        air[1]=Math.max(ground,mix(air[1],ground,.8))+Math.max(0,thrash)*length*.1*s
        for(let j=0;j<3;j++) spot[j]=mix(spot[j],air[j],fall)
        // Vor dem Fallen stampft und scharrt es auf der Stelle.
        spot[1]+=Math.max(0,Math.sin(t*10.3+i*1.9))*fight*(1-fall)*length*.12*s
        pitch=mix(pitch,f.tilt,fall)
      }
      k.limb(l,spot[0],spot[1]+low*length*.035*s,spot[2],pitch,twist,mix(f.lean*(1-low),tip,fall))
    }
  }
  return {joints,legs,shape,pose}
}

export type Girth=readonly (readonly [number,number])[]
/**
 * Vier Beine nach Plan. `girth`: [halbe Breite, halbe Tiefe] an Ansatz, Oberschenkel, Knie, Wade, Knöchel,
 * Mittelfuß, Fessel. `foot`: Huf oder Pfote mit Radius.
 */
export function limbs(c:Clay,o:Plan,body:Part,brush:Brush,front:Girth,hind:Girth,
  foot:{hoof?:number,paw?:number,color:number,claw?:number,long?:number,weave?:number,wrap?:readonly [number,number]},reach=.14) {
  const parts:Part[]=[]
  for(const [limb,g,base] of [[o.front,front,12],[o.hind,hind,18]] as const) for(const [i,s] of [1,-1].entries()){
    const u=base+i*3
    const at=(a:Point,b:Point,t:number):Point=>[mix(a[0],b[0],t)*s,mix(a[1],b[1],t),mix(a[2],b[2],t)]
    const [p0,p1,p2,p3]=limb
    const cut=(p:Point,r:readonly [number,number],joint:number):Cut=>[...p,r[0],r[1],joint]
    const heel:Point=foot.hoof?[p3[0],foot.hoof*1.9,p3[2]-foot.hoof*.5]:[p3[0],foot.paw!*.95,p3[2]-foot.paw!*.6]
    // Der Muskel über dem Ansatz greift in den Rumpf und verdeckt die Naht, wenn das Bein weit ausholt.
    const crown:Point=[p0[0]*.72,p0[1]+(p0[1]-p1[1])*.3,p0[2]]
    const part=c.loft([
      cut(at(crown,crown,0),[g[0][0]*.72,g[0][1]*.74],u),cut(at(p0,p1,.06),g[0],u),cut(at(p0,p1,.52),g[1],u),cut(at(p1,p1,0),g[2],u+.5),cut(at(p1,p2,.42),g[3],u+1),
      cut(at(p2,p2,0),g[4],u+1.5),cut(at(p2,heel,.4),g[5],u+2),cut(at(heel,heel,0),g[6],u+2)
    ],{brush,sides:14,steps:4,caps:[1,.6],weave:foot.weave,wrap:foot.wrap??[2,3]})
    c.melt(part,body,reach,.85)
    parts.push(part)
    if(foot.hoof){
      const r=foot.hoof
      c.loft([[p3[0]*s,r*1.75,p3[2]-r*.25,g[6][0]*1.02,g[6][1]*1.05,u+2],[p3[0]*s,r*.9,p3[2]+r*.12,r*.82,r*1.02,u+2],
        [p3[0]*s,r*.04,p3[2]+r*.34,r,r*1.28,u+2]],{brush:flat(foot.color,{grain:.3}),sides:9,steps:1,caps:[0,.1]})
    } else {
      const r=foot.paw!,l=foot.long??1.35
      const toes=flat(foot.color)
      c.ball([p3[0]*s,r*.62,p3[2]+r*.35],[r*.98,r*.66,r*l],u+2,brush,{sides:10})
      if(c.fine) for(const j of [-1.1,-.36,.36,1.1]){
        c.ball([p3[0]*s+j*r*.48,r*.42,p3[2]+r*(.35+l*.82-Math.abs(j)*.16)],[r*.27,r*.38,r*.4],u+2,brush,{sides:7})
        if(foot.claw) c.loft([[p3[0]*s+j*r*.5,r*.42,p3[2]+r*(.6+l*.86),r*.1,r*.12,u+2],[p3[0]*s+j*r*.54,r*.12,p3[2]+r*(.6+l*.86+foot.claw),r*.02,r*.02,u+2]],
          {brush:toes,sides:5,steps:2})
      }
    }
  }
  return parts
}
/** Schwanz als Zug durch die vier Schwanzgelenke. */
export function tail(c:Clay,o:Plan,tip:Point,girth:readonly number[],brush:Brush) {
  const p=[...o.tail,tip]
  return c.loft(p.map((q,i):Cut=>[...q,girth[i],girth[i],Math.min(11,8+Math.max(0,i-.5))]),{brush,sides:9,steps:3,wrap:[2,3]})
}
export const ramp=(v:number,a:number,b:number)=>smooth(v,a,b)

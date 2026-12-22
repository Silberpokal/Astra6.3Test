import * as T from 'three/webgpu'
import { clamp, mix, smooth, tau } from '../geometry'
import { damp, turnTo } from '../fauna/kinds'
import { type Pixels, type Sign } from './pixels'
import { dims, px } from './skin'
import { bump, cry } from './voice'

// Clawds Körper: Bewegung, Haltung und Gesicht. Wer ihn steuert, sagt nur „lauf dorthin“, „fühle Freude“, „tanz“;
// Gewicht, Stauchen, Schritte und Übergänge entstehen hier.

/** Boden unter und Hindernisse vor einem Clawd. */
export type Land={ground(x:number,z:number,y:number):number,free(x:number,y:number,z:number,dx:number,dz:number,reach:number):boolean}
export type Emotion='ruhig'|'freude'|'neugier'|'staunen'|'liebe'|'stolz'|'muede'|'angst'|'trauer'|'wut'|'schmollen'|'schwindel'
export type Act='sitzen'|'schlafen'|'winken'|'tanzen'|'stolpern'|'strecken'|'umsehen'|'kratzen'|'schuetteln'|'niesen'|'wippen'|'jubeln'|'schmiegen'|'recken'|'nicken'

const calm={open:1,wink:0,flush:0,happy:0,heart:0,spiral:0,pinch:0,gx:0,gy:0,eye:1,blush:.22,squeeze:0,slant:0}
/** `low` absitzen, `puff` strecken, `arm` heben, `fore` nach vorn führen, `kick` Beine ausstrecken. */
const rest={low:0,pitch:0,roll:0,twist:0,dy:0,puff:0,armL:-.1,armR:-.1,foreL:0,foreR:0,kick:0}
type Face=typeof calm
type Pose=typeof rest
const faces=Object.keys(calm) as (keyof Face)[],poses=Object.keys(rest) as (keyof Pose)[]
const both=(arm:number,fore=0)=>({armL:arm,armR:arm,foreL:fore,foreR:fore})

const feelings:Record<Emotion,{face:Partial<Face>,pose:Partial<Pose>,sign?:Sign}>={
  ruhig:{face:{},pose:{}},
  freude:{face:{happy:1,blush:.75},pose:{puff:.05,pitch:-.05,...both(.5)}},
  neugier:{face:{eye:1.1,open:1.06},pose:{roll:.15,pitch:.1,puff:.04,armL:.1,armR:-.3},sign:'frage'},
  staunen:{face:{eye:1.2,open:1.22},pose:{puff:.13,pitch:-.12,...both(.75)},sign:'ruf'},
  liebe:{face:{heart:1,blush:1},pose:{puff:.04,...both(.35,.9)},sign:'herz'},
  stolz:{face:{open:.52,squeeze:.22,blush:.4},pose:{puff:.12,pitch:-.2,...both(-.65,.35)},sign:'glanz'},
  muede:{face:{open:.36},pose:{puff:-.07,pitch:.1,...both(-.6)}},
  angst:{face:{eye:.84,open:1.12,slant:-.45,blush:0},pose:{puff:-.17,pitch:-.08,...both(.5,1)},sign:'tropfen'},
  trauer:{face:{open:.74,slant:-.75,gy:-.28,blush:.1},pose:{puff:-.12,pitch:.17,...both(-.75,.2)},sign:'tropfen'},
  wut:{face:{open:.86,slant:.85,squeeze:.25,flush:1,blush:0},pose:{puff:.08,pitch:.13,...both(.35,-.3)},sign:'zorn'},
  schmollen:{face:{open:.5,slant:.4,blush:.8,flush:.25,gx:.45},pose:{puff:-.05,pitch:.05,...both(-.2,1.15)},sign:'wolke'},
  schwindel:{face:{spiral:1},pose:{...both(-.4)}}
}

const gravity=13
/** Ruheort der Füße im Körper: vier nebeneinander, die äußeren eine Spur weiter vorn. */
const stance=[-2.5,-1.05,1.05,2.5].map((x,i)=>({x:x*px,z:(i===0 || i===3?.45:-.45)*px}))
type Foot={x:number,y:number,z:number,ax:number,ay:number,az:number,bx:number,by:number,bz:number,t:number}

const m1=new T.Matrix4(),m2=new T.Matrix4(),q1=new T.Quaternion(),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),one=new T.Vector3(1,1,1)
const yAxis=new T.Vector3(0,1,0),turnBody=new T.Euler(0,0,0,'YXZ')
const identity=new T.Quaternion()

export class Body {
  readonly matrix=new T.Matrix4()
  readonly arms=[new T.Matrix4(),new T.Matrix4()]
  readonly legs=[0,1,2,3].map(()=>new T.Matrix4())
  readonly now:Face={...calm}
  readonly pose:Pose={...rest}
  /** Scheitel in der Welt, für Zeichen und Rotor. */
  readonly top=new T.Vector3()
  x=0;y=0;z=0;yaw=0;scale=1;tone=1;seed=0
  presence=0;shown=1;lid=1
  vx=0;vy=0;vz=0;grounded=true
  /** Wunsch: Tempo in m/s und Richtung. */
  speed=0;aim=0
  look:{x:number,y:number,z:number}|null=null
  /** `held`: jemand anders bestimmt den Ort. `roll` kullert, `flat` platt, `dazed` benommen. */
  state:'free'|'held'|'roll'|'flat'|'dazed'='free'
  emotion:Emotion='ruhig'
  /** Grundstimmung, in die jedes Gefühl zurückfällt. */
  mood:Emotion='ruhig'
  act:Act|null=null
  /** Takt der Musik, sonst zählt die eigene Uhr. */
  beat:number|null=null
  /** Läuft, sobald er sich nach einem Treffer wieder gefangen hat. */
  recovered:(()=>void)|null=null
  /** Er schwebt aus eigener Kraft: keine Schwerkraft, Beine baumeln. */
  aloft=false
  /** Neigung im Flug. */
  tilt=0
  /** Überschlag um die Querachse, zum Beispiel beim Hochwerfen. */
  flip=0
  actTime=0
  private feel0=0;private feelFor=0;private actFor=Infinity
  private readonly feet:Foot[]=stance.map(()=>({x:0,y:0,z:0,ax:0,ay:0,az:0,bx:0,by:0,bz:0,t:-1}))
  private group=0;private loose=0;private light=false
  private s=0;private sv=0;private kx=0;private kz=0;private kvx=0;private kvz=0;private flap=0;private flapV=0
  private readonly tumble=new T.Quaternion();private rolled=0;private spun=0
  private timer=0;private wind=0;private leapV=0;private leapX=0;private leapZ=0
  private blinkAt=1;private blinkT=1;private dart=0;private dx=0;private dy=0;private signAt=0;private once=0
  private readonly face:Face={...calm};private readonly goal:Pose={...rest}
  private breath=Math.random()*tau
  constructor(readonly land:Land,readonly pixels:Pixels) {}

  get busy(){return this.state!=='free'}
  get moving(){return Math.hypot(this.vx,this.vz)}
  /** Höhe des Scheitels über den Füßen. */
  get tall(){return (dims.leg+dims.h)*this.scale}

  put(x:number,y:number,z:number,yaw:number) {
    this.x=x;this.y=y;this.z=z;this.yaw=this.aim=yaw
    this.vx=this.vy=this.vz=this.speed=0;this.grounded=true;this.state='free';this.act=null;this.rolled=0;this.tumble.identity()
    this.s=this.sv=this.kx=this.kz=this.kvx=this.kvz=this.wind=this.loose=0;this.aloft=false
    this.emotion=this.mood;this.feelFor=0
    this.plant()
  }
  private plant() {
    this.feet.forEach((f,i)=>{const h=this.home(i);f.x=h.x;f.z=h.z;f.y=this.land.ground(h.x,h.z,this.y);f.t=-1})
  }
  private home(i:number) {
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw),u=stance[i].x*this.scale,w=stance[i].z*this.scale
    return {x:this.x+u*c+w*s,z:this.z-u*s+w*c}
  }
  private readonly tip=()=>this.top

  /** Gefühl zeigen; danach zurück zur Grundstimmung. */
  feel(e:Emotion,seconds=2.6,quiet=false) {
    const f=feelings[e]
    if(e!==this.emotion) this.blink()
    this.emotion=e;this.feel0=0;this.feelFor=seconds;this.signAt=0
    if(quiet) this.signAt=1.6
    else if(f.sign) {this.pixels.sign(f.sign,this.tip,{size:Math.max(.5,this.scale)});this.signAt=1.7}
  }
  show(sign:Sign,size=1,orbit=0,life=1.5) {this.pixels.sign(sign,this.tip,{size:size*Math.max(.45,this.scale),orbit,life})}
  say(name:Parameters<typeof cry>[0],level=1) {cry(name,this,level)}
  do(act:Act|null,seconds=Infinity) {
    if(act===this.act){this.actFor=this.actTime+seconds;return}
    this.act=act;this.actTime=0;this.actFor=seconds;this.once=0
  }
  blink() {if(this.blinkT>=1) this.blinkT=0}
  /** Drückt den Körper zusammen (negativ) oder streckt ihn. */
  poke(v:number) {this.sv+=v}
  nudge(x:number,z:number) {this.kvx+=x;this.kvz+=z}

  /** Sprung mit Ausholen; Höhe in Metern. */
  leap(height=.3,vx=this.vx,vz=this.vz) {
    if(!this.grounded || this.wind>0) return
    this.wind=.11;this.leapV=Math.sqrt(2*gravity*height*Math.max(.5,this.scale));this.leapX=vx;this.leapZ=vz
  }
  /** Aus der Hand in die Luft oder von Bord. */
  toss(vx:number,vy:number,vz:number,spin=false) {
    this.state=spin?'roll':'free';this.grounded=false;this.vx=vx;this.vy=vy;this.vz=vz;this.wind=0;this.timer=0
    this.sv+=3
  }
  /** Treffer aus Richtung (dx,dz) weg; Kraft 0..1. `down` drückt platt. */
  strike(dx:number,dz:number,power:number,down=false) {
    const n=Math.hypot(dx,dz)||1,ux=dx/n,uz=dz/n,c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    this.do(null);this.speed=0;this.aloft=false;this.wind=0
    this.light=false;this.once=0
    this.now.pinch=1;this.now.happy=this.now.heart=this.now.spiral=0
    const at={x:this.x,y:this.y+dims.h*.7*this.scale,z:this.z}
    this.pixels.crumble(at.x,at.y,at.z,Math.round(5+9*power),0xe58a68,1.2+2.2*power,.034,1.8)
    this.pixels.crumble(at.x,at.y,at.z,3,0xffe7a8,2.4,.03,1.6,3)
    this.say('aua',.7+.4*power)
    // Der Körper gibt in Schlagrichtung nach wie Gelee.
    this.kvx+=(ux*c-uz*s)*(5+9*power);this.kvz+=(ux*s+uz*c)*(5+9*power)
    if(down) {
      this.state='flat';this.timer=0;this.vx=this.vz=0;this.sv-=14;this.y=this.grounded?this.y:this.land.ground(this.x,this.z,this.y);this.grounded=true;this.vy=0
      bump('platt',this)
      this.pixels.crumble(this.x,this.y+.06,this.z,14,0xe9d8bd,2.6,.045,.7,4)
    } else if(power<.38) {
      this.state='dazed';this.timer=1.7;this.light=true
      this.vx=ux*2.4;this.vz=uz*2.4;this.vy=1.5;this.grounded=false;this.sv-=5
      bump('klopf',this,1.6)
    } else {
      this.state='roll';this.timer=0;this.spun=0
      this.vx=ux*(2.6+5.2*power);this.vz=uz*(2.6+5.2*power);this.vy=2+2.7*power;this.grounded=false;this.sv-=7
      bump('plop',this,1.4)
    }
  }

  update(dt:number,t:number) {
    if(dt<=0) return
    dt=Math.min(dt,.05)
    this.presence+=clamp(this.shown-this.presence,-dt*1.8,dt*1.8)
    this.breath+=dt*(this.act==='schlafen'?1.5:2.6)
    this.actTime+=dt;this.feel0+=dt
    if(this.act && this.actTime>this.actFor) this.do(null)
    if(this.emotion!==this.mood && this.feel0>this.feelFor){this.emotion=this.mood;this.blink()}
    this.travel(dt)
    this.compose(t,dt)
    this.wobble(dt)
    this.express(dt)
    this.build()
    this.step(dt)
    this.limbs(t)
  }

  /** Ort und Geschwindigkeit. */
  private travel(dt:number) {
    this.timer+=dt
    if(this.state==='held') {this.loose=damp(this.loose,1,16,dt);this.grounded=false;this.tumble.slerp(identity,1-Math.exp(-dt*12));this.rolled=damp(this.rolled,0,12,dt);return}
    if(this.aloft) {this.loose=damp(this.loose,1,9,dt);this.grounded=false;this.yaw+=clamp(turnTo(this.yaw,this.aim),-dt*5,dt*5);return}
    const {state}=this
    if(state==='free') {
      const off=turnTo(this.yaw,this.aim),rate=(3.4+this.speed*2.2)*(this.grounded?1:.4)
      this.yaw+=clamp(off*(1-Math.exp(-dt*9)),-dt*rate,dt*rate)
      const go=this.wind>0?0:this.speed*Math.max(0,Math.cos(off))**1.5
      if(this.grounded) {
        const k=1-Math.exp(-dt*9),ox=this.vx,oz=this.vz
        this.vx+=(Math.sin(this.yaw)*go-this.vx)*k;this.vz+=(Math.cos(this.yaw)*go-this.vz)*k
        const c=Math.cos(this.yaw),s=Math.sin(this.yaw),ax=this.vx-ox,az=this.vz-oz
        this.kvx-=(ax*c-az*s)*2.3;this.kvz-=(ax*s+az*c)*2.3
      }
      if(this.wind>0 && (this.wind-=dt)<=0) {
        this.vy=this.leapV;this.vx=this.leapX;this.vz=this.leapZ;this.grounded=false;this.sv+=4.5+this.leapV
        bump('sprung',this)
      }
    } else if(this.grounded) {
      const drag=state==='roll'?2.5:7,k=Math.exp(-dt*drag)
      this.vx*=k;this.vz*=k
    }
    const pace=Math.hypot(this.vx,this.vz)
    if(pace>.02) {
      const ux=this.vx/pace,uz=this.vz/pace,reach=.36*this.scale+pace*dt
      if(this.land.free(this.x,this.y+.3*this.scale,this.z,ux,uz,reach)) {this.x+=this.vx*dt;this.z+=this.vz*dt}
      else if(state==='roll' || !this.grounded) {
        this.vx*=-.45;this.vz*=-.45;this.sv-=5;bump('boing',this,Math.min(1,pace*.2))
      } else this.vx=this.vz=0
    }
    const ground=this.land.ground(this.x,this.z,this.y)
    if(this.grounded) {
      if(this.y-ground>.32*this.scale+.12) {this.grounded=false;this.vy=0}
      else this.y=damp(this.y,ground,this.y<ground?26:18,dt)
    } else {
      this.vy-=gravity*dt;this.y+=this.vy*dt
      if(this.y<=ground && this.vy<=0) this.touch(ground)
    }
    if(state==='roll') this.kuller(dt)
    else {
      this.tumble.slerp(identity,1-Math.exp(-dt*11));this.rolled=damp(this.rolled,0,11,dt)
      if(state==='flat' && this.timer>1.05) {
        // Zurückfedern: ein Satz in die Luft, dann benommen.
        this.state='dazed';this.timer=0;this.sv+=17;this.vy=3.3;this.grounded=false
        bump('boing',this,1.2)
      }
      if(state==='dazed' && this.timer>2.7) {
        this.state='free';this.do('schuetteln',.75)
        this.emotion=this.mood;this.recovered?.()
      }
    }
    this.loose=damp(this.loose,this.grounded && state!=='roll'?0:1,this.grounded?24:15,dt)
  }
  private touch(ground:number) {
    const fall=-this.vy
    this.y=ground
    if(this.state==='roll' && fall>1.6) {this.vy=fall*.42;this.sv-=fall*1.5;bump('kuller',this,1.5);this.dust(4);return}
    this.vy=0;this.grounded=true;this.sv-=1.6+fall*2.1
    if(fall>.8) bump('plop',this,Math.min(1.2,fall*.3))
    if(fall>2) this.dust(Math.round(fall*2))
    this.plant()
  }
  private dust(n:number) {this.pixels.crumble(this.x,this.y+.03,this.z,n,0xe2cfae,1.2*this.scale,.034*this.scale,.7,3)}
  /** Kullern: dreht genau so schnell, wie er rollt. */
  private kuller(dt:number) {
    const v=Math.hypot(this.vx,this.vz),turn=v*dt/(.29*this.scale)
    this.rolled=damp(this.rolled,1,18,dt)
    if(v>.05) {
      const c=Math.cos(this.yaw),s=Math.sin(this.yaw),wx=this.vz/v,wz=-this.vx/v
      this.tumble.premultiply(q1.setFromAxisAngle(v1.set(wx*c-wz*s,0,wx*s+wz*c),turn))
      this.spun+=turn
      if(this.grounded && this.spun>Math.PI/2) {this.spun-=Math.PI/2;bump('kuller',this,Math.min(1,v*.3));this.sv-=1.4}
    }
    if(this.grounded && v<.75 && this.timer>.35) {
      this.state='dazed';this.timer=0;this.vy=2.1;this.grounded=false;this.vx=this.vz=0;this.sv+=4
    }
  }

  /** Zielhaltung und Zielgesicht aus Gefühl, Beschäftigung und Lauf. */
  private compose(t:number,dt:number) {
    const f=this.face,p=this.goal,e=feelings[this.emotion],a=this.actTime,run=smooth(this.moving,1.3,2.6)
    Object.assign(f,calm,e.face);Object.assign(p,rest,e.pose)
    const beat=this.beat??a*2.05
    switch(this.emotion) {
      case 'freude':p.dy+=Math.abs(Math.sin(t*7+this.seed*9))*.03*(1-run);break
      case 'liebe':p.roll+=Math.sin(t*2.6)*.12;break
      case 'angst':p.roll+=Math.sin(t*47)*.022;p.twist+=Math.sin(t*39)*.03;break
      case 'wut':p.dy+=Math.max(0,Math.sin(t*13))*.012;break
    }
    if(this.state==='dazed' && this.light) {
      // Nur gezwickt: zusammenzucken, dann verdattert schauen.
      Object.assign(f,calm,this.timer<2.15?{pinch:1}:{eye:1.15,slant:-.4});Object.assign(p,rest,{puff:-.2,...both(.5,.9)});return
    }
    if(this.state==='dazed') {
      const k=smooth(this.timer,0,.35)*(1-smooth(this.timer,2.2,2.7))
      Object.assign(f,calm,this.timer<.3?{pinch:1}:{spiral:1})
      Object.assign(p,rest,{low:.85*k,kick:k,roll:Math.sin(t*3.6)*.17*k,pitch:-.1+Math.cos(t*3.6)*.12*k,...both(-.35)})
      if(this.once<1 && this.timer>.3 && this.grounded) {this.once=1;for(let i=0;i<3;i++) this.pixels.sign('stern',this.tip,{life:2.2,size:.5*this.scale,orbit:.26*this.scale})}
      return
    }
    this.once=this.state==='flat' || this.state==='roll'?0:this.once
    if(this.state==='flat') {Object.assign(f,calm,{pinch:1});Object.assign(p,rest,{low:1,...both(-.15)});return}
    if(this.state==='roll') {Object.assign(f,calm,{pinch:1});Object.assign(p,rest,{...both(.9,.3)});return}
    if(this.state==='held') {
      const w=Math.sin(t*9)*.25
      p.armL=.55+w;p.armR=.55-w;p.puff+=.09
    }
    if(this.aloft) {p.pitch+=this.tilt;p.armL=.25+Math.sin(t*9+this.seed*9)*.2;p.armR=.25-Math.sin(t*9+this.seed*9)*.2}
    if(this.wind>0) {p.puff=-.34;p.armL=p.armR=-.9}
    else if(!this.grounded && this.state==='free' && !this.aloft) {p.armL=p.armR=clamp(.4-this.vy*.22,-.3,1.25);p.puff+=clamp(this.vy*.03,-.05,.12)}
    if(run>0 && this.grounded) {
      p.pitch+=.2*run;p.foreL-=.5*run;p.foreR-=.5*run;p.armL+=(.45+Math.sin(t*22)*.35)*run;p.armR+=(.45-Math.sin(t*22)*.35)*run
    }
    const w=(from:number,to:number)=>smooth(a,from,to)
    const at=(n:number,time:number,call:()=>void)=>{if(this.once<n && a>time){this.once=n;call()}}
    switch(this.act) {
      case 'sitzen':{
        const swing=Math.sin(t*2.1+this.seed*8)
        p.low=1;p.kick=1;p.pitch-=.07;p.roll+=swing*.035;p.armL-=.35;p.armR-=.35;break
      }
      case 'schlafen':
        p.low=1;p.kick=.2;p.pitch=.13;p.roll=.05;p.puff=Math.sin(this.breath)*.055-.05;Object.assign(p,both(-.75))
        Object.assign(f,calm,{open:a<1.4?.36*(1-w(.3,1.4)):0,blush:.55})
        if(a>1.5 && this.signAt<=0) {this.show('schlaf',.55+.25*Math.random(),0,2.4);this.signAt=2.1;if(Math.random()<.45) this.say('schnarch')}
        break
      case 'winken':{
        const k=w(0,.18)*(1-(this.actFor<1e6?smooth(a,this.actFor-.25,this.actFor):0))
        p.armR=mix(p.armR,1.15+Math.sin(a*15)*.42,k);p.roll+=.13*k+Math.sin(a*15)*.03*k;p.puff+=.05*k;break
      }
      case 'tanzen':{
        const b=beat%8,q=beat%1,side=Math.floor(beat)%2?1:-1,hit=Math.exp(-q*5)
        p.puff=-.17*hit+.1*Math.sin(q*Math.PI);p.dy=.07*Math.sin(q*Math.PI)
        if(b<4) {p.roll=side*.2;p.armL=side<0?1.2:-.5;p.armR=side>0?1.2:-.5}
        else if(b<6) {p.twist=side*.6;Object.assign(p,both(.3+Math.sin(beat*tau)*.5,.6*side));p.pitch=.1}
        else {p.twist=(b-6)/2*tau;Object.assign(p,both(.9));if(b>7.85) p.twist=tau}
        if(this.emotion==='ruhig') f.happy=1
        f.blush=.7;break
      }
      case 'stolpern':
        // Arme rudern, vornüber aufs Gesicht, kurz liegen, hochstemmen.
        p.pitch=a<.28?.5*w(0,.28):1.42*w(.26,.44)*(1-w(1.25,1.7));Object.assign(p,both(a<.4?1.1+Math.sin(a*50)*.3:.1,a<.4?-.3:w(1.1,1.3)*1.2))
        f.pinch=a>.35 && a<1.3?1:0;f.happy=0
        at(1,.05,()=>this.say('staunen',.6))
        at(2,.44,()=>{bump('platt',this,.45);this.sv-=6;this.dust(6)})
        at(3,1.75,()=>{this.do(null);this.do('schuetteln',.7)});break
      case 'strecken':case 'recken':{
        const k=w(0,.5)*(1-w(1.5,1.9))
        p.puff=-.12*w(0,.25)+.34*k;Object.assign(p,both(1.25*k));p.pitch=-.12*k;f.open=mix(1,.12,k)
        at(1,.25,()=>this.say('gaehn'));at(2,1.95,()=>this.do(null));break
      }
      case 'umsehen':{
        const side=a<1?w(0,.2):a<2.1?1-2*w(1,1.25):-1+w(2.1,2.3)
        p.twist=side*.5;f.gx=side*.6;p.puff+=.05;p.roll=side*-.05;break
      }
      case 'kratzen':p.armL=1.05+Math.sin(a*28)*.24;p.foreL=.5;p.roll=-.13;f.wink=.8;f.gy=.3;at(1,1.25,()=>this.do(null));break
      case 'schuetteln':{
        const k=1-w(.35,.7)
        p.twist=Math.sin(a*34)*.42*k;p.roll=Math.cos(a*34)*.09*k;Object.assign(p,both(.25+.3*k));f.pinch=k>.3?1:0
        at(1,.72,()=>this.do(null));break
      }
      case 'niesen':
        p.pitch=a<.5?-.32*w(0,.45):.42*(1-w(.62,1));p.puff=a<.5?.17*w(0,.45):-.1*(1-w(.6,.9));f.open=.3;f.pinch=a>.42 && a<.8?1:0
        at(1,.1,()=>this.say('nies'));at(2,.44,()=>{this.sv-=5;this.vx-=Math.sin(this.yaw)*1.1;this.vz-=Math.cos(this.yaw)*1.1})
        at(3,1.05,()=>{this.do(null);this.feel('staunen',.9,true)});break
      case 'wippen':p.puff=Math.sin(a*8)*.07;p.roll+=Math.sin(a*4)*.09;Object.assign(p,both(-.2+Math.sin(a*8)*.2));break
      case 'jubeln':p.dy=Math.abs(Math.sin(a*8.5))*.16;p.puff=Math.cos(a*17)*-.09;Object.assign(p,both(1.05+Math.sin(a*17)*.25));f.happy=1;f.heart=0;f.blush=.8;break
      case 'schmiegen':{
        // Lehnt sich in die Hand und walkt langsam mit.
        const s=Math.sin(a*3.4)
        p.roll=s*.15;p.pitch=.07;p.puff=-.09+Math.sin(a*6.8)*.05;p.twist=Math.sin(a*3.4+1)*.12;Object.assign(p,both(-.3+.2*s,.5));if(!f.heart) f.happy=1;f.blush=1;break
      }
      case 'nicken':p.pitch=.18*Math.sin(a*13)*(1-w(.6,.9));at(1,.9,()=>this.do(null));break
    }
    // Wiederkehrende Zeichen eines anhaltenden Gefühls.
    this.signAt-=dt
    if(e.sign && this.signAt<=0 && this.emotion!==this.mood && this.act!=='schlafen') {this.signAt=2.2;this.pixels.sign(e.sign,this.tip,{size:Math.max(.45,this.scale*.85)})}
    // Blick: Augen wandern zum Ziel, sonst kleine eigene Sprünge.
    if((this.dart-=dt)<=0) {this.dart=.7+Math.random()*2.2;this.dx=(Math.random()-.5)*.5;this.dy=(Math.random()-.5)*.24}
    if(this.look && this.emotion!=='schmollen') {
      const lx=this.look.x-this.x,lz=this.look.z-this.z,ly=this.look.y-(this.y+.4*this.scale),d=Math.hypot(lx,lz)||1
      const side=turnTo(this.yaw+this.pose.twist,Math.atan2(lx,lz))
      if(Math.abs(side)<1.75) {f.gx+=clamp(side*.85,-.72,.72)+this.dx*.12;f.gy+=clamp(ly/d*.55,-.4,.46)}
    } else {f.gx+=this.dx;f.gy+=this.dy}
  }

  /** Federn: Stauchung, Neigung, Arme. */
  private wobble(dt:number) {
    const n=Math.ceil(dt/.007),h=dt/n,flat=this.state==='flat',hold=flat && this.timer<1.05
    const aim=hold?-.83:this.pose.puff+Math.sin(this.breath)*.013
    for(let i=0;i<n;i++) {
      this.sv+=((aim-this.s)*(hold?900:250)-this.sv*(hold?48:11.5))*h;this.s+=this.sv*h
      if(this.s<-.85) {this.s=-.85;this.sv=Math.max(0,this.sv)}
      if(this.s>.75) {this.s=.75;this.sv=Math.min(0,this.sv)}
      this.kvx+=(-this.kx*260-this.kvx*9)*h;this.kx=clamp(this.kx+this.kvx*h,-.55,.55)
      this.kvz+=(-this.kz*260-this.kvz*9)*h;this.kz=clamp(this.kz+this.kvz*h,-.55,.55)
      this.flapV+=((-this.sv*.09-this.flap)*190-this.flapV*13)*h;this.flap=clamp(this.flap+this.flapV*h,-.9,.9)
    }
    const quick=this.act==='tanzen' || this.act==='winken' || this.act==='schuetteln' || this.act==='stolpern' || this.wind>0?26:12
    for(const k of poses) this.pose[k]=damp(this.pose[k],this.goal[k],quick,dt)
    // Eine volle Drehung endet ohne Rückdrehen.
    if(this.goal.twist<.8 && this.pose.twist>Math.PI) this.pose.twist-=tau
  }
  private express(dt:number) {
    for(const k of faces) this.now[k]=damp(this.now[k],this.face[k],k==='gx' || k==='gy'?17:k==='flush' || k==='blush'?4:20,dt)
    this.blinkT+=dt/.17
    if((this.blinkAt-=dt)<=0) {this.blinkAt=Math.random()<.18?.28:1.6+Math.random()*3.6;this.blink()}
    const k=clamp(this.blinkT,0,1)
    this.lid=1-Math.sin(k*Math.PI)**.7
  }

  private sy=1
  private build() {
    const {scale:g,pose:p}=this
    const tall=Math.max(.15,1+this.s),wide=Math.min(1.72,1/Math.sqrt(tall))
    this.sy=tall
    const tuck=Math.max(this.rolled,this.state==='flat'?1:0)
    const gait=this.stride,hip=dims.leg*g*(1-p.low*.93)*(1-tuck*.95)*clamp(.45+tall*.55,.1,1.12)
    const pitch=p.pitch,roll=p.roll+gait.roll,half=dims.h*tall*g/2
    const lean=Math.max(0,Math.abs(Math.sin(pitch))*dims.d*wide*g/2+Math.abs(Math.sin(roll))*dims.w*wide*g/2-hip)
    // Beim Kullern liegt immer die tiefste Kante auf dem Boden.
    m1.makeRotationFromQuaternion(this.tumble)
    if(this.flip) m1.multiply(m2.makeRotationX(this.flip))
    const e=m1.elements,support=Math.abs(e[1])*dims.w/2*g+Math.abs(e[5])*half+Math.abs(e[9])*dims.d/2*g
    const lift=(support-half)*Math.min(1,this.rolled*1.5)
    turnBody.set(pitch,this.yaw+p.twist,roll)
    this.matrix.compose(v1.set(this.x,this.y+hip+lean+lift+(p.dy+gait.lift)*g,this.z),q1.setFromEuler(turnBody),one)
    this.matrix.multiply(m2.makeTranslation(0,half,0)).multiply(m1).multiply(m2.makeTranslation(0,-half,0))
    this.rigid.copy(this.matrix)
    this.wide=wide
    m2.set(wide*g,this.kx*g,0,0, 0,tall*g,0,0, 0,this.kz*g,wide*g,0, 0,0,0,1)
    this.matrix.multiply(m2)
    this.top.set(0,dims.h,0).applyMatrix4(this.matrix)
  }
  private readonly rigid=new T.Matrix4()
  private wide=1

  private readonly stride={roll:0,lift:0}
  /** Schritte: ein Fuß steht fest, bis er sich löst. Je zwei Beine wechseln sich ab. */
  private step(dt:number) {
    const v=this.moving,g=this.scale,unit=px*g,time=clamp(1.15*unit/Math.max(.01,v),.062,.15)
    let swinging=-1,phase=0
    for(let i=0;i<4;i++) {
      const f=this.feet[i]
      if(f.t<0) continue
      f.t+=dt/time
      if(f.t>=1) {
        f.x=f.bx;f.z=f.bz;f.y=f.by;f.t=-1
        if(i<2 && this.loose<.5) bump('tapp',this,.4+Math.min(1,v*.4))
      } else {
        const h=this.home(i),lead=time*.55
        f.bx=h.x+this.vx*lead;f.bz=h.z+this.vz*lead
        const k=smooth(f.t,0,1)
        f.x=mix(f.ax,f.bx,k);f.z=mix(f.az,f.bz,k);f.y=mix(f.ay,f.by,k)+Math.sin(f.t*Math.PI)*unit*(.32+Math.min(.5,v*.2))
        swinging=i%2;phase=f.t
      }
    }
    if(swinging<0 && this.loose<.4 && this.state!=='flat') {
      // Nächstes Paar, wenn es weit genug von seinem Platz ist.
      for(const pair of [1-this.group,this.group]) {
        let worst=0
        for(let i=pair;i<4;i+=2) {const h=this.home(i),f=this.feet[i];worst=Math.max(worst,Math.hypot(h.x-f.x,h.z-f.z))}
        if(worst<unit*(v>.15?.2:.42)) continue
        for(let i=pair;i<4;i+=2) {
          const f=this.feet[i],h=this.home(i)
          f.ax=f.x;f.ay=f.y;f.az=f.z;f.bx=h.x+this.vx*time*1.5;f.bz=h.z+this.vz*time*1.5;f.by=this.land.ground(f.bx,f.bz,this.y);f.t=0
        }
        this.group=pair
        break
      }
    }
    const pace=Math.min(1,v/1.1),up=swinging<0?0:Math.sin(phase*Math.PI)
    this.stride.roll=damp(this.stride.roll,swinging<0?0:(swinging?-1:1)*.1*pace*(1-smooth(v,1.6,3)*.55),15,dt)
    this.stride.lift=damp(this.stride.lift,up*(.022+.028*smooth(v,1.4,3))*pace,30,dt)
  }
  private limbs(t:number) {
    const g=this.scale,p=this.pose,len=dims.leg+dims.sunk,spread=this.wide*g,free=Math.max(this.loose,p.kick,p.low*.6)
    for(let i=0;i<4;i++) {
      const s=stance[i],f=this.feet[i]
      const hip=v1.set(s.x*spread,dims.sunk*this.sy*g,s.z*spread).applyMatrix4(this.rigid)
      // Lose Beine hängen am Körper: baumeln in der Luft, strecken sich im Sitzen nach vorn.
      const swing=this.loose*(1-p.low)*Math.sin(t*(this.state==='held'?11:this.aloft?4:16)+i*1.9)*.4
      const kick=p.kick*(1-this.loose),out=dims.leg*g*(1-this.rolled*.35)
      const foot=v2.set(s.x*spread*(1+.1*kick),
        mix(-out,.24*px*g,Math.max(kick,p.low*.6*(1-this.loose))),
        s.z*spread*(1-kick)+swing*out+kick*(dims.d*.5+.72*px)*g).applyMatrix4(this.rigid)
      foot.lerp(v3.set(f.x,f.y,f.z),1-free)
      const dir=v3.subVectors(hip,foot),l=Math.max(.3*px*g,dir.length())
      dir.normalize()
      q1.setFromUnitVectors(yAxis,dir)
      // Drehung um die eigene Achse, damit die Beine zum Körper ausgerichtet bleiben.
      const k=this.legs[i],face=turnBody.set(0,this.yaw+p.twist,0)
      k.makeRotationFromQuaternion(q1).multiply(m1.makeRotationFromEuler(face))
      const thick=clamp(Math.sqrt(len*g/l),.85,1.3)*g
      k.scale(v3.set(thick,l/len,thick)).setPosition(foot)
    }
    for(let j=0;j<2;j++) {
      const side=j?1:-1,raise=clamp((j?p.armR:p.armL)+this.flap,-1.35,1.45),fore=clamp(j?p.foreR:p.foreL,-1.1,1.3)
      const up=Math.abs(Math.sin(raise)),ahead=Math.max(0,Math.sin(fore))
      const y=(1.95+.35*Math.max(0,Math.sin(raise)))*px*this.sy*g
      const k=this.arms[j]
      k.makeTranslation(side*(dims.w/2*spread+(.42*up+.3*ahead)*px*g)+this.kx*y/this.sy,y,ahead*.75*px*spread+this.kz*y/this.sy)
      // side −1: um die Hochachse gewendet, dann heben wie rechts.
      k.multiply(m1.makeRotationY((j?0:Math.PI)-side*fore)).multiply(m2.makeRotationZ(raise))
      const long=g*(1+.24*up)
      k.scale(v3.set(long,g*clamp(this.sy*.5+.5,.4,1.2),g))
      k.premultiply(this.rigid)
    }
  }
}

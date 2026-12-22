import { Vector3 } from 'three/webgpu'
import type { Blow, Target } from '../contracts'
import { turnTo } from '../fauna/kinds'
import { clamp, tau } from '../geometry'
import { Body, type Act, type Land } from './body'
import { remember } from './memory'
import type { Pixels } from './pixels'

// Der Kopf eines Clawds: was er gerade vorhat, wen er mag, wovor er sich fürchtet.

export type Around={hero:Vector3,speed:number,/** Sekunden, die Nami schon steht. */still:number,flying:boolean,
  live:readonly Clawd[],danger:{x:number,z:number}|null,trail:readonly {x:number,z:number}[],open(x:number,z:number):boolean}
/** `led`: eine Begegnung führt ihn. */
export type Plan='ruhen'|'gehen'|'treffen'|'spielen'|'starren'|'schlafen'|'fliehen'|'gruss'|'neugier'|'meiden'|'folgen'|'fangen'|'fest'|'led'

const quirks:[Act,number][]=[['umsehen',3.2],['kratzen',2],['strecken',2.4],['niesen',1.6],['wippen',3],['sitzen',9],['sitzen',13]]
const far=(a:{x:number,z:number},b:{x:number,z:number})=>Math.hypot(a.x-b.x,a.z-b.z)

export class Clawd {
  readonly body:Body
  readonly target:Target
  id='';hx=0;hz=0;range=8
  trust=0;plan:Plan='ruhen';left=1
  /** 0 ängstlich … 1 trotzig; entscheidet, wie er Kränkungen nimmt. */
  nerve=.5
  distance=99
  leaving=false
  /** Platz in der Reihe hinter Nami. */
  rank=0
  private gx=0;private gz=0;private pace=0;private heading=0;private probe=0;private stuck=0
  private greeted=0;private sore=0;private partner:Clawd|null=null;private beat=0;private told=0
  /** Meldet einen Treffer an die Gruppe. */
  onHit:((c:Clawd,power:number)=>void)|null=null
  constructor(land:Land,pixels:Pixels) {
    const b=this.body=new Body(land,pixels),self=this,position=new Vector3()
    this.target={name:'Clawd',get position(){return position.set(b.x,b.y,b.z)},get radius(){return .42*b.scale},get height(){return b.tall},
      get alive(){return b.presence>.5},hit(blow){self.struck(blow)}}
    b.recovered=()=>this.after()
  }
  wake(id:string,x:number,z:number,y:number,range:number,seed:number) {
    const b=this.body
    this.id=id;this.hx=x;this.hz=z;this.range=range;this.trust=remember.of(id)
    this.nerve=(seed*7.31)%1;this.greeted=2+seed*4;this.sore=0;this.leaving=false;this.partner=null
    b.seed=seed;b.scale=.82+.34*((seed*13.7)%1);b.tone=.93+.14*((seed*5.9)%1)
    b.mood='ruhig';b.put(x,y,z,seed*tau);b.presence=0;b.shown=1
    this.heading=b.yaw
    this.rest(seed*4)
  }
  learn(d:number) {this.trust=clamp(this.trust+d,-1,1);remember.set(this.id,this.trust)}
  get calm(){return !this.body.busy && !this.leaving && (this.plan==='ruhen' || this.plan==='gehen' || this.plan==='starren' || this.plan==='neugier' || this.plan==='gruss')}
  get asleep(){return this.plan==='schlafen'}
  /** Nimmt er gerade Anteil an dem, was Nami tut? */
  get here(){return !this.body.busy && !this.leaving && this.plan!=='fliehen' && this.plan!=='fangen' && this.plan!=='led' && this.body.presence>.8}
  set(plan:Plan,seconds:number,act:Act|null=null) {
    this.plan=plan;this.left=seconds;this.pace=0;this.body.do(act)
    if(plan!=='treffen' && plan!=='spielen') this.partner=null
  }
  rest(seconds=1.5) {this.set('ruhen',seconds)}
  goto(x:number,z:number,pace:number) {this.gx=x;this.gz=z;this.pace=pace}
  face(p:{x:number,z:number}) {this.body.aim=this.heading=Math.atan2(p.x-this.body.x,p.z-this.body.z)}

  // ---------- Treffer
  private struck(blow:Blow) {
    const b=this.body,power=clamp(.1+blow.damage/48+(blow.finisher?.25:0)+blow.push/40,0,1)
    if(this.sore<=0) {this.learn(-(.24+.3*power));this.sore=.9}
    this.partner=null;this.plan='ruhen';this.left=99;this.pace=0;this.rank=0
    b.strike(b.x-blow.from.x,b.z-blow.from.z,power,(blow.lift??0)<-1 || (blow.finisher && blow.push<5))
    this.onHit?.(this,power)
  }
  /** Wieder auf den Beinen: Wie nimmt er es? */
  private after() {
    const b=this.body
    if(this.trust>.3) {b.feel('trauer',5);b.say('trauer');this.set('ruhen',5)}
    else if(this.nerve>.5 && this.trust>-.85) {b.feel('wut',3.4);b.say('wut');this.set('meiden',9);this.told=0}
    else {b.feel('angst',6);b.say('angst');this.set('fliehen',5)}
  }
  /** Ein anderer wurde vor seinen Augen geschlagen. */
  witness(from:Vector3) {
    if(!this.here) return
    this.learn(-.07)
    const b=this.body
    if(b.act==='schlafen') b.leap(.2,0,0)
    if(this.nerve>.72) {this.face(from);b.feel('wut',4);this.set('ruhen',4)}
    else {b.feel(this.nerve>.4?'staunen':'angst',4);b.say('angst',.7);this.set('fliehen',3.5)}
  }
  wakeUp() {
    if(!this.asleep) return
    this.body.do(null);this.body.leap(.16,0,0);this.body.feel('staunen',1.3);this.rest(1.6)
  }

  // ---------- Leben
  update(dt:number,t:number,w:Around) {
    const b=this.body,d=this.distance=far(b,w.hero)
    this.sore-=dt;this.greeted-=dt
    b.shown=this.leaving?0:1
    if(this.trust<-.45) b.mood='ruhig'
    if(b.busy || this.plan==='led') {this.pace=0;if(this.plan!=='led') b.speed=0;b.look=this.plan==='led'?b.look:null;b.update(dt,t);return}
    b.speed=0
    this.left-=dt
    const level=Math.abs(w.hero.y-b.y)<3,seen=d<7.5 && level && !w.flying
    b.look=seen && !this.asleep && this.plan!=='treffen' && this.plan!=='starren'?this.eyes.set(w.hero.x,w.hero.y+1.25,w.hero.z):null
    if(w.danger && this.plan!=='fliehen' && far(b,w.danger)<13) {b.feel('angst',5);if(Math.random()<.4) b.say('angst',.7);this.set('fliehen',4)}
    this.act(dt,t,w,d,seen)
    // Nami rennt ihn um: Er purzelt, nimmt es ihr aber kaum übel.
    if(level && d<.62 && w.speed>5.2 && this.sore<=0 && b.grounded) {this.sore=3;b.do('stolpern');b.feel('staunen',2.4);this.learn(-.03);this.rest(3.4)}
    this.steer(dt,w)
    b.update(dt,t)
  }
  private readonly eyes=new Vector3()
  private act(dt:number,t:number,w:Around,d:number,seen:boolean) {
    const b=this.body
    // Begegnung mit Nami, je nach Erinnerung
    if(seen && this.calm) {
      if(this.trust<-.18 && d<6.5) {
        if(this.nerve>.5) {this.set('meiden',7);this.told=0} else if(d<5) {b.feel('angst',4.5);this.set('fliehen',3)}
        return
      }
      if(this.trust>.3 && this.greeted<=0 && w.speed<6) {
        this.greeted=50;this.set('gruss',4.5);this.beat=0
        return
      }
      if(w.still>2.2 && this.greeted<=0 && this.trust>-.1 && d<6.5 && b.seed>.35) {this.greeted=24;this.set('neugier',7);b.feel('neugier',5);b.say('frage',.7);return}
    }
    switch(this.plan) {
      case 'ruhen':case 'gehen':
        if(this.pace && far(b,{x:this.gx,z:this.gz})<.35) {this.pace=0;this.left=Math.min(this.left,.4+Math.random())}
        if(this.left<0) this.choose(w,t)
        break
      case 'gruss':
        if(d>2.1 && this.left>1) this.goto(w.hero.x,w.hero.z,Math.min(3.4,1.2+d*.4));else {this.pace=0;this.face(w.hero)}
        if(!this.beat && d<5.5) {this.beat=1;b.feel(this.trust>.75?'liebe':'freude',4);b.say('hallo');b.leap(.24)}
        if(d<2.4 && b.act!=='winken' && this.beat===1) {this.beat=2;b.do('winken',2)}
        if(this.left<0) this.rest(1)
        break
      case 'neugier':
        if(d>1.9) this.goto(w.hero.x,w.hero.z,.75);else {this.pace=0;this.face(w.hero)}
        if(w.speed>4) {b.leap(.15,0,0);this.rest(1)}
        if(this.left<0) this.rest()
        break
      case 'meiden':{
        // Trotzig: dreht Nami den Rücken zu und hält Abstand.
        const away=Math.atan2(b.x-w.hero.x,b.z-w.hero.z)
        if(b.emotion==='ruhig' && d<8) {b.feel('schmollen',6);if(!this.told) {this.told=1;b.say('hmpf')}}
        if(d<2.6) this.goto(b.x+Math.sin(away)*2.4,b.z+Math.cos(away)*2.4,1.5);else {this.pace=0;b.aim=this.heading=away}
        if(this.left<0 || d>9) this.rest()
        break
      }
      case 'fliehen':{
        const from=w.danger ?? w.hero
        if(!this.pace || far(b,{x:this.gx,z:this.gz})<.8) {
          const a=Math.atan2(b.x-from.x,b.z-from.z)+(Math.random()-.5)*1.1
          this.goto(b.x+Math.sin(a)*7,b.z+Math.cos(a)*7,3.4)
        }
        if(this.left<0) {if(far(b,from)<7 && w.danger) this.left=2;else {this.rest(2);b.do('umsehen',2.2)}}
        break
      }
      case 'treffen':{
        const p=this.partner
        if(!p || p.partner!==this || p.leaving || p.body.busy) {this.rest();break}
        b.look={x:p.body.x,y:p.body.y+.4,z:p.body.z}
        const gap=far(b,p.body)
        if(!this.beat && gap>1.15) {if(b.seed<=p.body.seed || gap>4) this.goto(p.body.x,p.body.z,1.1);else {this.pace=0;this.face(p.body)}
          if(this.left<0) this.rest();break}
        if(!this.beat) {this.beat=1;this.left=5.5+Math.random()*2;this.pace=0;this.told=t}
        this.face(p.body)
        // Hüpfen, winken, plappern: abwechselnd.
        const mine=b.seed<=p.body.seed,step=Math.floor((t-this.told)/1.15)+(mine?0:1)
        if(step>=this.beat) {
          this.beat=step+1
          if(step%2===0) {
            if(step<2) {b.do('winken',1);b.say('hallo',.55)} else {b.do(Math.random()<.5?'nicken':'wippen',1);b.say(Math.random()<.5?'kicher':'frage',.4);if(Math.random()<.4) b.show('note',.7)}
          } else if(step>1 && Math.random()<.6) b.leap(.13,0,0)
        }
        if(this.left<0) {b.feel('freude',2);if(Math.random()<.4) {this.set('spielen',12);if(mine) this.partner=p} else this.rest()}
        break
      }
      case 'spielen':{
        // Fangen untereinander: einer jagt, der andere rennt; berührt er ihn, wechselt es.
        const p=this.partner ?? w.live.find(o=>o!==this && o.plan==='spielen' && far(o.body,b)<14)
        if(!p || p.plan!=='spielen' || this.left<0) {b.feel('freude',2);this.rest();break}
        this.partner=p
        const hunting=b.seed<p.body.seed===(Math.floor(t/4)%2===0)
        if(hunting) this.goto(p.body.x,p.body.z,2.5)
        else if(!this.pace || far(b,{x:this.gx,z:this.gz})<.7) {
          const a=Math.atan2(b.x-p.body.x,b.z-p.body.z)+(Math.random()-.5)*2,x=b.x+Math.sin(a)*4,z=b.z+Math.cos(a)*4
          const home=Math.hypot(x-this.hx,z-this.hz)>this.range*1.4
          this.goto(home?this.hx:x,home?this.hz:z,2.7)
        }
        if(b.emotion==='ruhig') b.feel('freude',5)
        if(Math.random()<dt*.35) {b.say('kicher',.5);b.leap(.16)}
        break
      }
      case 'starren':
        b.look={x:this.gx,y:b.y+.1+.9*this.told,z:this.gz}
        if(this.left<0) {b.feel(Math.random()<.5?'staunen':'freude',1.6);this.rest()}
        break
      case 'schlafen':
        if(d<3.4 && w.speed>4.6 && !w.flying) {this.wakeUp();break}
        if(this.left<0) {b.do('strecken');this.rest(2.6)}
        break
      case 'folgen':this.follow(w,d,t);break
      case 'fangen':case 'fest':break
    }
  }
  /** Hinter Nami her, jeder auf ihrer Spur an seinem Platz. */
  private follow(w:Around,d:number,t:number) {
    const b=this.body,want=1+.85*this.rank
    let run=0,at:{x:number,z:number}=w.hero,last:{x:number,z:number}=w.hero
    for(let i=w.trail.length-1;i>=0 && run<want;i--) {at=w.trail[i];run+=far(at,last);last=at}
    if(w.flying || d>46) {b.feel('trauer',4);b.do('winken',2.2);b.say('trauer',.8);this.hx=b.x;this.hz=b.z;this.set('ruhen',4,'winken');return}
    const gap=far(b,at)
    if(gap>.45 && (w.speed>.3 || gap>1.1)) {this.goto(at.x,at.z,clamp(gap*2.1,.9,7.4));if(b.act) b.do(null)}
    else {
      this.pace=0
      if(w.speed<.3) {
        this.face(w.hero)
        if(w.still>7 && !b.act) b.do('sitzen')
        else if(!b.act && Math.random()<.004) {b.do('wippen',2);b.show('note',.7)}
      }
    }
    if(w.speed>4.5 && b.grounded && Math.sin(t*2.3+this.rank*1.7)>.995) b.leap(.18)
  }
  private choose(w:Around,t:number) {
    const b=this.body,u=Math.random(),away=Math.hypot(b.x-this.hx,b.z-this.hz)>this.range
    b.do(null)
    if(u<.36 || away) {
      for(let i=0;i<7;i++) {
        const a=Math.random()*tau,r=this.range*Math.sqrt(Math.random()),x=this.hx+Math.sin(a)*r,z=this.hz+Math.cos(a)*r
        if(!w.open(x,z)) continue
        const brisk=Math.random()<.25
        this.set('gehen',5+Math.random()*5);this.goto(x,z,brisk?2.2:.75+.35*b.seed)
        return
      }
      this.rest(2)
    } else if(u<.56) {
      const [act,s]=quirks[Math.floor(Math.random()*quirks.length)]
      this.set('ruhen',s,act)
    } else if(u<.76) {
      const p=w.live.find(o=>o!==this && o.calm && far(o.body,b)<11)
      if(!p) {this.set('ruhen',2.5,'umsehen');return}
      for(const [me,you] of [[this,p],[p,this]]) {me.set('treffen',9);me.partner=you;me.beat=0}
    } else if(u<.85) {
      const a=b.yaw+(Math.random()-.5)*2.2
      this.set('starren',5+Math.random()*4)
      this.gx=b.x+Math.sin(a)*2;this.gz=b.z+Math.cos(a)*2;this.told=Math.random()<.5?0:1
      b.aim=this.heading=a;b.feel('neugier',4);b.do(Math.random()<.5?'wippen':null,3)
    } else if(u<.93) {b.do('schlafen');this.plan='schlafen';this.left=22+Math.random()*30;this.pace=0;b.feel('muede',2,true)}
    else if(u<.97) {this.set('ruhen',5,'tanzen');b.feel('freude',5);b.show('note',.8)}
    else {b.leap(.22);this.rest(1.2)}
    void t
  }

  /** Zum Ziel, um Hindernisse herum. */
  private steer(dt:number,w:Around) {
    const b=this.body
    if(!this.pace) {b.aim=this.heading;return}
    const want=Math.atan2(this.gx-b.x,this.gz-b.z),d=Math.hypot(this.gx-b.x,this.gz-b.z)
    if((this.probe-=dt)<0) {
      this.probe=.12+Math.random()*.06
      const reach=.55*b.scale+.35+b.moving*.3
      let clear=false
      for(const turn of [0,.5,-.5,1,-1,1.6,-1.6,2.3]) {
        const a=want+turn*(b.seed>.5?1:-1),x=b.x+Math.sin(a)*reach,z=b.z+Math.cos(a)*reach
        if(!w.open(x,z) || !b.land.free(b.x,b.y+.3*b.scale,b.z,Math.sin(a),Math.cos(a),reach)) continue
        this.heading=a;clear=true
        break
      }
      this.stuck=clear?Math.max(0,this.stuck-.3):this.stuck+1
      if(this.stuck>4) {
        this.stuck=0;this.pace=0
        if(this.plan==='gehen') this.rest()
        // Kein Weg: ein Satz über das Hindernis, wenn er unbedingt hinwill.
        else if(this.plan==='folgen' || this.plan==='fliehen') b.leap(.5,Math.sin(want)*2.4,Math.cos(want)*2.4)
      }
    }
    b.aim=this.heading
    if(Math.abs(turnTo(b.yaw,this.heading))<1.5) b.speed=Math.min(this.pace,.35+d*2.4)
  }
}

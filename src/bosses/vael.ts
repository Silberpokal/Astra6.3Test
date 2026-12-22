import * as T from 'three/webgpu'
import { cameraPosition, dot, normalWorld, positionWorld, vec3 } from 'three/tsl'
import { stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import { clock, sample } from '../weather'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait, walker } from './shared-duel'
import { grain, Sculpt, skin, type Rig } from './shared-sculpt'
import { spikes } from './shared-spikes'

const {sin,cos,PI}=Math
/** Fallende Flanke: 0 über `high`, 1 unter `low`. */
const fall=(x:number,high:number,low:number)=>1-smooth(x,low,high)
const snow=0xdbe6fb,frost=0x9db9ea,night=0x26346f,ink=0x141a3c,ice=0x86b8ff,cold=0xb1bcff,light=0xbfeaff

/** Kirin aus Reif, gebaut wie ein Windhund: tiefe Brust, schmale Flanken, Läufe auf Kufen. */
export function vaelModel(parent:T.Object3D):Rig {
  const s=new Sculpt(),rng=random(31)
  s.bone('body',null,[0,3.75,0]).bone('chest','body',[0,3.75,1]).bone('rump','body',[0,3.8,-1.1])
    .bone('neck','chest',[0,4.35,1.85]).bone('nape','neck',[0,5.25,2.5]).bone('head','nape',[0,6.05,2.95]).bone('jaw','head',[0,5.86,3.25])
    .bone('maneA','neck',[0,4.75,1.9]).bone('maneB','nape',[0,5.6,2.4]).bone('maneC','head',[0,6.35,2.8])
    .bone('shellC','chest',[0,4,1.2]).bone('shellR','rump',[0,3.9,-1.4])
    .bone('tail0','rump',[0,4,-2.15]).bone('tail1','tail0',[0,4.05,-3.1]).bone('tail2','tail1',[0,3.95,-4.2]).bone('tail3','tail2',[0,3.95,-5.4])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.bone(`fore${k}`,'chest',[q*.5,3.35,1.35]).bone(`knee${k}`,`fore${k}`,[q*.52,1.8,1.72]).bone(`hoof${k}`,`knee${k}`,[q*.52,.42,1.45])
      .bone(`hind${k}`,'rump',[q*.5,3.45,-1.35]).bone(`hock${k}`,`hind${k}`,[q*.56,1.75,-2.3]).bone(`heel${k}`,`hock${k}`,[q*.56,.42,-1.95])
      .bone(`ear${k}`,'head',[q*.2,6.42,2.85]).bone(`wing${k}`,'chest',[q*.42,4.25,.95])
  }
  const spine=['rump','body','chest','neck'] as const,neck=['chest','neck','nape','head'] as const,tail=['rump','tail0','tail1','tail2','tail3'] as const
  // Rücken bereift, Bauch wie Nachthimmel, dazwischen Flammen aus Frost.
  const coat=(t:number,a:number,x:number,y:number,z:number)=>{
    const n=grain(x*2.2,y*2.2,z*2.2),top=cos(a)*.7+(n-.5)*1.1
    const lick=smooth(sin(z*4.4+y*3.1+n*5.2),.35,.8)*fall(Math.abs(cos(a)),.95,.5)
    return paint(paint(night,paint(frost,snow,n),smooth(top,-.55,.2)),0x5a78c8,lick*.75)
  }
  s.tube([[0,3.85,-2.3],[0,3.95,-1.6],[0,4.08,-.6],[0,3.95,.35],[0,3.85,1.15],[0,4.1,1.95]],[.3,.66,.44,.62,.8,.58],{bones:spine,sides:28,per:9,color:coat,wide:.74,rough:.05,grit:4,
    form:(t,a)=>1+.3*Math.max(0,-cos(a))**2*smooth(t,.35,.72)*(1-.6*smooth(t,.85,1))-.18*Math.max(0,-cos(a))*smooth(t,.12,.3)*(1-smooth(t,.35,.5))+.035*Math.max(0,sin(a*2))**2*sin(t*70)*smooth(t,.45,.6)*(1-smooth(t,.8,.9))})
  s.tube([[0,4,1.5],[0,4.65,2.12],[0,5.45,2.52],[0,6.1,2.92]],[.66,.46,.33,.29],{bones:neck,sides:22,per:9,color:coat,wide:.74,rough:.05,grit:4,form:(t,a)=>1+.1*Math.max(0,cos(a))**3})
  // Schuppen aus Reif an Flanke, Hals und Keule
  for(const q of [-1,1]) {
    for(let i=0;i<15;i++) for(let j=0;j<4;j++) {
      const u=i/14,z=mix(-1.9,1.75,u),a=.42+j*.27+(i%2)*.13,r=mix(.6,.46,smooth(u,0,.35))+.36*smooth(u,.45,.8)
      const x=q*sin(a)*r*.77,y=mix(3.95,4.1,sin(u*PI))+cos(a)*r*.98
      s.blade([x,y,z],[x+q*.05,y-.06,z-.34],.24,{bones:spine,face:[q*sin(a),cos(a),-.15],bend:.16,rows:3,color:t=>paint(snow,j%2?0x6f90dc:0x8fb2f2,t),glow:t=>.12*t})
    }
    for(let i=0;i<9;i++) for(let j=0;j<3;j++) {
      const u=i/8,y=mix(4.45,5.75,u),z=mix(2,2.75,u),w=mix(.5,.3,u),a=.6+j*.42
      s.blade([q*sin(a)*w*.8,y,z-cos(a)*w*.7],[q*sin(a)*w*.88,y-.27,z-cos(a)*w*.8-.1],.2,{bones:neck,face:[q,.2,-.4],bend:.14,rows:3,color:t=>paint(snow,0x7fa0e6,t),glow:t=>.1*t})
    }
    // Leuchtende Zeichen: eine Spur läuft von der Schulter zur Keule.
    s.tube([[q*.38,4.75,2],[q*.56,4.1,1.55],[q*.6,3.7,.9],[q*.47,3.85,.1],[q*.36,4.1,-.6],[q*.48,3.95,-1.3],[q*.42,3.5,-1.9]],[.008,.03,.035,.02,.025,.035,.008],{bones:spine,sides:6,per:7,color:light,glow:1.5})
    s.tube([[q*.6,3.7,.9],[q*.57,3.3,.75],[q*.44,3.15,.35]],[.026,.02,.004],{bones:spine,sides:5,per:5,color:light,glow:1.4})
    s.tube([[q*.48,3.95,-1.3],[q*.56,3.4,-1.15],[q*.54,2.95,-1.35],[q*.5,2.75,-1.7]],[.02,.032,.022,.004],{bones:['rump',`hind${q<0?'L':'R'}`],sides:5,per:5,color:light,glow:1.4})
  }
  // Läufe
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    const leg=(t:number,a:number,x:number,y:number,z:number)=>paint(coat(t,a*.5+.6,x,y,z),0x3a4f9c,fall(y,1.9,.5)*.85)
    s.tube([[q*.3,4.05,1.25],[q*.5,3.35,1.3],[q*.53,2.55,1.55],[q*.52,1.8,1.72],[q*.52,1.1,1.6],[q*.52,.4,1.45]],[.44,.4,.22,.17,.095,.13],{bones:[`fore${k}`,`knee${k}`,`hoof${k}`],sides:14,per:6,color:leg,rough:.04,grit:5,wide:.85})
    s.tube([[q*.28,4.1,-1.4],[q*.5,3.4,-1.2],[q*.56,2.65,-1.5],[q*.56,1.78,-2.28],[q*.56,1.1,-2.18],[q*.56,.4,-1.95]],[.5,.56,.32,.15,.1,.13],{bones:[`hind${k}`,`hock${k}`,`heel${k}`],sides:16,per:6,color:leg,rough:.04,grit:5,wide:.72})
    for(const [foot,x,z] of [[`hoof${k}`,.52,1.48],[`heel${k}`,.56,-1.92]] as const) {
      // Huf aus Klareis, darunter die Kufe
      s.tube([[q*x,.58,z-.02],[q*x,.34,z+.05],[q*x,.12,z+.12]],[.1,.145,.17],{bones:foot,sides:9,per:3,color:(t)=>paint(0x3a4f9c,0x9cc4ff,t),glow:t=>.2*t})
      s.tube([[q*x,.32,z-.62],[q*x,.05,z-.4],[q*x,.03,z+.15],[q*x,.09,z+.55],[q*x,.36,z+.78]],[.012,.05,.055,.04,.008],{bones:foot,sides:6,per:6,wide:.42,color:0xeaf6ff,glow:.5})
      for(let i=0;i<9;i++) {
        const a=(i-4)*.32,l=.4+.34*rng()
        s.shard([q*x+sin(a)*.1,.52,z-cos(a)*.08],[q*x+sin(a)*l*.75+q*.05,.75+rng()*.4,z-cos(a)*l*1.1-.06],.045,{bones:foot,color:t=>paint(frost,0xffffff,t),glow:.2,sides:4})
      }
    }
  }
  // Kopf: lang und schmal, weiße Maske, Augen wie Schnitte im Eis
  const face=(t:number,a:number,x:number,y:number,z:number)=>{
    const n=grain(x*5,y*5,z*5),side=Math.abs(x),stripe=fall(Math.abs(side-.1-.07*sin(z*3.4-9.2)),.035,.012)*smooth(z,3.45,3.6)
    return paint(paint(0xd9e6ff,0x8fabe6,n*.55+.45*fall(y,5.95,5.6)),0x3557b0,stripe*.9*fall(z,4.35,4))
  }
  s.ball([0,6.1,3],[.31,.36,.46],{bones:'head',color:face,detail:14})
  s.tube([[0,6.28,3.02],[0,6.16,3.42],[0,5.95,3.86],[0,5.78,4.22],[0,5.7,4.42]],[.26,.29,.19,.135,.085],{bones:'head',sides:24,per:9,color:face,wide:.86,
    form:(t,a)=>1+.12*Math.max(0,cos(a*2+PI))**2*(1-t)-.1*Math.max(0,cos(a))**4*sin(t*PI)})
  s.tube([[0,5.9,3.2],[0,5.74,3.62],[0,5.62,4.02],[0,5.6,4.2]],[.2,.14,.09,.05],{bones:'jaw',sides:14,per:6,color:face,wide:.86})
  s.ball([0,5.75,4.46],[.09,.07,.07],{bones:'head',color:ink,detail:8})
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    // Auge: dunkle Höhle, schmaler Lichtspalt, langer Lidstrich
    s.ball([q*.225,6.14,3.5],[.06,.1,.2],{bones:'head',color:ink,detail:9,turn:[.35,q*.3,q*-.2]})
    s.ball([q*.262,6.15,3.52],[.034,.052,.135],{bones:'head',color:0xd8f8ff,glow:3.6,detail:8,turn:[.45,q*.3,q*-.2]})
    s.tube([[q*.15,6.02,3.86],[q*.235,6.16,3.68],[q*.285,6.28,3.46],[q*.28,6.38,3.16],[q*.24,6.5,2.8]],[.01,.034,.045,.035,.006],{bones:'head',sides:7,per:6,color:t=>paint(ink,0x3d5fc4,t)})
    s.tube([[q*.235,6.06,3.6],[q*.2,5.93,3.78],[q*.15,5.8,4.02]],[.024,.02,.004],{bones:'head',sides:6,per:5,color:ink})
    s.ball([q*.06,5.79,4.44],[.02,.02,.03],{bones:'head',color:0x05060c,detail:5})
    s.blade([q*.17,6.4,2.92],[q*.52,6.82,2.12],.3,{bones:`ear${k}`,color:(t,c)=>c?paint(frost,snow,t):paint(0x3a55ac,0x7fa0f0,t),face:[q*.5,.4,.8],bend:.2,rows:7,point:.3})
    s.blade([q*.19,6.36,2.95],[q*.4,6.62,2.2],.16,{bones:`ear${k}`,color:0x2d3f8c,face:[q*.5,.4,.8],bend:.22,rows:5})
    // Zweites, kleines Gehörn neben dem Hauptgeweih
    s.tube([[q*.13,6.4,3.2],[q*.28,6.85,3.02],[q*.42,7.3,2.55],[q*.4,7.62,1.95]],[.07,.06,.04,.006],{bones:'head',sides:8,per:7,color:t=>paint(0x5a83dc,0xf2fbff,t),glow:t=>.35*t,form:(t,a)=>1+.18*sin(a*2+t*34)})
    // Bart und Barteln aus Eisnadeln
    for(let i=0;i<7;i++) s.shard([q*(.03+i*.018),5.62-i*.004,4-i*.1],[q*(.05+i*.035),5.02+rng()*.22+i*.03,3.82-i*.13],.03,{bones:'jaw',color:t=>paint(frost,0xffffff,t),glow:.15,sides:4})
    s.tube([[q*.08,5.72,4.32],[q*.36,5.66,4.3],[q*.62,5.42,3.96],[q*.72,5.5,3.4]],[.018,.02,.014,.003],{bones:'head',sides:5,per:7,color:snow,flutter:t=>t*.12})
  }
  // Das Horn ist um den Splitter gewachsen.
  s.shard([0,6.24,3.52],[0,6.98,3.62],.12,{bones:'head',color:0xbfffe6,glow:2.8,sides:6,waist:.4})
  s.tube([[0,6.36,3.3],[0,6.95,3.26],[0,7.75,2.85],[0,8.5,2.1],[0,8.95,1.1]],[.13,.105,.085,.055,.006],{bones:'head',sides:10,per:14,color:t=>paint(0x5a83dc,0xf6fdff,t**.7),glow:t=>.12+.5*t,form:(t,a)=>1+.2*sin(a*2+t*60)})
  for(const [t0,l] of [[0,1],[1,.8],[2,.6]] as const) for(const q of [-1,1]) {
    const y=[7.4,8.02,8.52][t0],z=[3.06,2.62,2.06][t0]
    s.tube([[0,y,z],[q*.22*l,y+.32*l,z-.02],[q*.34*l,y+.85*l,z-.3*l]],[.05*l,.036*l,.004],{bones:'head',sides:6,per:5,color:t=>paint(0x8fb4f4,0xffffff,t),glow:t=>.4*t})
  }
  // Mähne: Eisnadeln in Lagen, dazwischen wehende Strähnen
  for(let i=0;i<120;i++) {
    const u=rng(),bone=u<.42?'maneA':u<.8?'maneB':'maneC',y=mix(4.55,6.42,u),z=mix(1.72,2.72,u),x=(rng()-.5)*.34,l=mix(1.5,1,u)*(.45+rng()*.75)
    s.shard([x,y,z+.06],[x*3.4+(rng()-.5)*.5,y+l*(.42+rng()*.5),z-l*(.7+rng()*.35)],.035+rng()*.03,{bones:bone,color:t=>paint(0x6f97ee,0xffffff,smooth(t,.1,.8)),glow:t=>.12+.35*t,sides:4,waist:.22,flutter:.024})
  }
  for(let i=0;i<70;i++) {
    const u=rng(),bone=u<.42?'maneA':u<.8?'maneB':'maneC',y=mix(4.6,6.42,u),z=mix(1.74,2.7,u),q=rng()<.5?-1:1,l=1.2+rng()*1.3
    s.blade([q*.1,y,z],[q*(.35+rng()*.55),y-l*(.1+rng()*.5),z-l*(.75+rng()*.3)],.16+rng()*.1,{bones:bone,color:t=>paint(0xa9c4fa,0xf4f9ff,t),glow:t=>.14*t,flutter:t=>.022+t*t*.24,face:[q*.7,.7,.1],rows:6,bend:.18})
  }
  for(let i=0;i<34;i++) {
    const u=i/33,z=mix(1.6,-2.2,u),y=4.62-.18*smooth(u,0,.3)+.06*sin(u*8),l=.34+.36*sin(u*PI)+rng()*.18
    s.shard([(rng()-.5)*.12,y-.08,z],[(rng()-.5)*.4,y+l*.7,z-l],.05,{bones:spine,color:t=>paint(0x7ea2f0,0xffffff,t),glow:t=>.1+.3*t,sides:4,waist:.25,flutter:.022})
  }
  // Harnisch aus Winterjahren; er platzt in der letzten Phase ab.
  for(const q of [-1,1]) {
    for(let i=0;i<5;i++) {
      const v=i/4
      s.blade([q*(.42+.1*sin(v*PI)),4.5-v*.62,1.75-v*.5],[q*(.66+.12*sin(v*PI)),4.22-v*.72,.55-v*.25],.56-.05*i,{bones:'shellC',face:[q,.45,.1],bend:.2,rows:7,color:(t,c)=>paint(c?0xeef5ff:0xaecbff,0x5a7fe0,t),glow:t=>.12*t})
      s.shard([q*.6,4.4-v*.66,1.1-v*.4],[q*(.98+.1*rng()),4.62-v*.58,.5-v*.42],.075,{bones:'shellC',color:t=>paint(0x7ea2f0,0xffffff,t),glow:.2,sides:5})
      s.blade([q*(.4+.08*sin(v*PI)),4.45-v*.5,-.75-v*.12],[q*(.62+.1*sin(v*PI)),4.05-v*.62,-1.95-v*.1],.52-.05*i,{bones:'shellR',face:[q,.45,.1],bend:.2,rows:7,color:(t,c)=>paint(c?0xeef5ff:0xaecbff,0x5a7fe0,t),glow:t=>.12*t})
    }
    // Schwingen aus Nadeln; sie wachsen erst in Phase 2.
    const k=q<0?'L':'R'
    for(let i=0;i<13;i++) {
      const u=i/12,a=mix(1.25,-.22,u),l=mix(2.1,3.7,sin(u*PI*.8+.25)),b:Point=[q*.45,4.3-u*.35,1-u*.5]
      s.shard(b,[b[0]+q*l*.52*cos(a*.5),b[1]+sin(a)*l*.86,b[2]-l*.72*cos(a)-.2],.1+.03*sin(u*PI),{bones:`wing${k}`,color:t=>paint(0x4f74dc,0xf4fbff,smooth(t,.15,.85)),glow:t=>.2+.6*t,sides:5,waist:.3,flutter:.022})
      if(i%2) s.blade(b,[b[0]+q*l*.4*cos(a*.5),b[1]+sin(a)*l*.6,b[2]-l*.52*cos(a)-.2],.34,{bones:`wing${k}`,face:[0,.3,1],color:t=>paint(0x7fa2f4,0xeef6ff,t),glow:t=>.3*t,flutter:t=>.022+t*.06,rows:5})
    }
  }
  // Schweif: Kettenknochen, Strähnen und Nadeln
  s.tube([[0,3.9,-2.05],[0,4.05,-2.6],[0,4.05,-3.4],[0,3.95,-4.4]],[.24,.15,.1,.03],{bones:tail,sides:10,per:7,color:coat})
  for(let i=0;i<110;i++) {
    const u=rng(),z=mix(-2.3,-4.6,u),a=rng()*tau,l=1.4+rng()*1.7,w=.22+.34*u
    s.blade([sin(a)*.08,4+cos(a)*.08,z],[sin(a)*w*1.3,3.95+cos(a)*w-.25*rng(),z-l],.17+rng()*.12,{bones:tail,color:t=>paint(paint(0x6d90e6,0xb9cffa,rng()*.7),0xf7fbff,t),glow:t=>.16*t,flutter:t=>.022+t*t*.2,face:[sin(a),cos(a),0],rows:6,bend:.12})
  }
  for(let i=0;i<46;i++) {
    const u=rng(),z=mix(-2.5,-4.9,u),a=rng()*tau,l=.7+rng()*.9
    s.shard([0,4,z],[sin(a)*.5,4+cos(a)*.42,z-l],.04,{bones:tail,color:t=>paint(0x86a9f2,0xffffff,t),glow:t=>.1+.4*t,sides:4,flutter:.024})
  }
  return s.rig(parent,skin({scale:.42,relief:.1,rim:0xc6d8ff,rimPower:2.6,gloss:.22,shine:46,contrast:.65}))
}

const still={drop:0,pitch:0,roll:0,neck:0,nod:0,sway:0,jaw:0,run:0,rear:0,brake:0,fold:0,swipe:0,flare:0,shiver:0,wings:0,shell:1}

function vaelBody(parent:T.Object3D,ground:number,land:(x:number,z:number,speed:number)=>void) {
  const rig=vaelModel(parent),{root}=rig,pose=rein(still)
  const steps=walker([{name:'foreL',x:-.52,z:1.5,group:0},{name:'foreR',x:.52,z:1.5,group:1},{name:'hindL',x:-.56,z:-1.8,group:1},{name:'hindR',x:.56,z:-1.8,group:0}],
    {stride:1.7,lift:.75,time:.3,land})
  const foot=new T.Vector3(),free=new T.Vector3(),inverse=new T.Matrix4(),lag=[0,0,0,0],before=new T.Vector3()
  let yaw=0,breath=0,stride=0,last=0,speed=0,twist=0
  root.position.y=ground
  return {rig,root,pose,steps,
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    get stride(){return stride},set stride(v:number){stride=v},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*2.1),slow=sin(breath*.8)
      stride+=dt*tau*2.5*(.25+.75*v.run)
      root.rotation.y=yaw
      if(dt>0) {
        speed=mix(speed,Math.min(30,before.distanceTo(root.position)/dt),1-Math.exp(-dt*8))
        twist=mix(twist,clamp(turn(last,yaw)/dt,-5,5),1-Math.exp(-dt*7))
      }
      before.copy(root.position);last=yaw
      if(v.run>.85) steps.reset()
      steps.update(root.position,yaw,dt)
      rig.reset()
      const flex=cos(stride)*v.run,hop=sin(stride+.6)*v.run,body=rig.get('body')
      body.position.y+=-.1-v.drop*1.5-v.fold*2.35-v.brake*.62+air*.022*(1-v.run)+hop*.2-v.run*.22+v.rear*.75
      body.position.z-=v.rear*.75+v.brake*.35
      body.rotation.set(v.pitch-v.rear*.78-v.brake*.2+hop*.07,v.swipe*.35,v.roll-twist*.05+sin(breath*51)*.018*v.shiver,'YXZ')
      // Der Rücken eines Windhunds arbeitet wie ein Bogen.
      rig.get('chest').rotation.set(-flex*.16+air*.012+v.brake*.12,v.sway*.14+v.swipe*.3,0)
      rig.get('rump').rotation.set(flex*.3-v.brake*.35+v.rear*.25,-v.sway*.1-twist*.05,0)
      rig.get('neck').rotation.set(v.neck*.7+v.run*.55+flex*.1+v.rear*.3+air*.018,v.sway*.3+v.swipe*.4,0)
      rig.get('nape').rotation.set(v.neck*.55+v.run*.3+v.rear*.18,v.sway*.32+twist*.06,0)
      rig.get('head').rotation.set(v.nod+v.neck*.2-v.run*.62-flex*.06-air*.02,v.sway*.3+twist*.05,slow*.035-v.swipe*.3+sin(breath*43)*.025*v.shiver)
      rig.get('jaw').rotation.x=v.jaw*.5+.025*air
      const wind=Math.min(1,speed/14)
      for(const [i,k] of ['maneA','maneB','maneC'].entries()) {
        const m=rig.get(k)
        m.rotation.set(.1*sin(breath*2.4-i*.8)*(1+wind)+.32*wind-.5*v.flare,-twist*.09+.05*slow,.05*sin(breath*1.7+i))
        m.scale.setScalar(1+.42*v.flare+.3*v.wings)
      }
      for(const k of ['shellC','shellR']) rig.get(k).scale.setScalar(Math.max(.001,v.shell))
      for(let i=0;i<4;i++) {
        // Jedes Glied folgt dem vorigen etwas später.
        lag[i]=mix(lag[i],i?lag[i-1]:-twist*.16,1-Math.exp(-dt*(9-i*1.6)))
        rig.get(`tail${i}`).rotation.set((i?-.16+.1*i:-.3)*(1-wind)*(1-v.flare)-.22*v.flare+.09*sin(breath*2.6-i*.95)*(1+wind*1.4)+.1*v.fold,lag[i]*1.5+.13*sin(breath*1.35-i*.8),0)
      }
      for(const q of [-1,1]) {
        const k=q<0?'L':'R',twitch=Math.exp(-30*sin(breath*1.1+q*.6)**2)
        rig.get(`ear${k}`).rotation.set(-.35*wind-.3*v.jaw,q*.3*twitch,q*(.3*v.neck+.2*wind))
        const w=rig.get(`wing${k}`)
        w.scale.setScalar(Math.max(.001,v.wings))
        w.rotation.set(-.22*v.flare+.35*wind+.04*air,0,q*(.3*v.flare+.07*sin(breath*1.9)-.4*wind))
      }
      root.updateMatrixWorld(true)
      inverse.copy(root.matrixWorld).invert()
      steps.feet.forEach((f,i)=>{
        foot.copy(f.at).applyMatrix4(inverse)
        const front=i<2,q=i%2?1:-1,k=q<0?'L':'R'
        if(v.run>.001) {
          const a=stride+(front?0:PI)+q*.32
          free.set(q*(front?.4:.46),.05+(front?1.15:.95)*Math.max(0,-sin(a)),(front?1.7:-1.5)+(front?1.9:1.75)*cos(a))
          foot.lerp(free,v.run)
        }
        if(v.brake>.001) {
          // Bremsspur: vorn gestreckt, hinten untergesetzt
          free.set(q*(front?.72:.95),0,front?3.1:.15)
          foot.lerp(free,v.brake)
        }
        if(v.fold>.001) {
          free.set(q*(front?.62:.95),0,front?2.6:-.7)
          foot.lerp(free,v.fold)
        }
        if(front && v.rear>.001) {
          free.set(q*.5,4.3+.45*sin(breath*8+q*1.6)*v.rear+q*v.swipe,2.9+.35*cos(breath*8+q))
          foot.lerp(free,smooth(v.rear,.05,.7))
        }
        foot.y+=.42
        if(front) rig.reach(`fore${k}`,`knee${k}`,`hoof${k}`,foot,[0,.15,1],.7*v.rear+.5*v.fold-.25*v.brake+.5*v.run*Math.max(0,-sin(stride+q*.32)))
        else rig.reach(`hind${k}`,`hock${k}`,`heel${k}`,foot,[0,.1,-1],.9*v.run*Math.max(0,sin(stride+q*.32)))
      })
      rig.hide.flash.value=Math.max(0,rig.hide.flash.value-dt*5)
    }}
}

type Lane={x:number,z:number,yaw:number,len:number}
type Ghost=Lane&{u:number,speed:number,glow:number,want:number}
const crowd=6
/** Nachbilder: der Läufer mitten im Sprung, als Licht aus Reif. Ein Zeichenvorgang für alle. */
function mirages(scene:T.Scene,body:ReturnType<typeof vaelBody>,ground:number) {
  const {rig,root,pose}=body,home=root.position.clone(),mesh=rig.mesh
  root.position.set(0,0,0)
  body.yaw=0;body.stride=-.15
  pose.set({run:1})
  body.update(0)
  mesh.updateMatrixWorld(true)
  const g=new T.BufferGeometry(),from=mesh.geometry.getAttribute('position'),to=new Float32Array(from.count*3),p=new T.Vector3()
  for(let i=0;i<from.count;i++) {
    p.fromBufferAttribute(from,i)
    mesh.applyBoneTransform(i,p)
    to.set([p.x,p.y,p.z],i*3)
  }
  g.setAttribute('position',new T.BufferAttribute(to,3))
  g.setIndex(mesh.geometry.index!.clone())
  g.computeVertexNormals()
  pose.set({run:0})
  root.position.copy(home)
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending})
  const rim=dot(normalWorld,cameraPosition.sub(positionWorld).normalize()).abs().oneMinus()
  const drift=sample(positionWorld.xy.mul(.32).add(vec3(clock.mul(.35),clock.mul(-.2),0).xy)).g
  m.colorNode=vec3(rim.pow(1.7).mul(.95).add(.07)).mul(drift.mul(1.3).add(.25))
  const cast=new T.InstancedMesh(g,m,crowd),pen=new T.Object3D(),tint=new T.Color(),base=new T.Color(0x8fb6ff)
  cast.instanceMatrix.setUsage(T.DynamicDrawUsage)
  for(let i=0;i<crowd;i++) cast.setColorAt(i,tint.set(0))
  cast.frustumCulled=cast.visible=false
  cast.renderOrder=2
  scene.add(cast)
  const list:Ghost[]=Array.from({length:crowd},()=>({x:0,z:0,yaw:0,len:0,u:0,speed:0,glow:0,want:0}))
  return {list,
    stand(i:number,l:Lane,power=.7) {Object.assign(list[i],l,{u:0,speed:0,want:power})},
    /** Läuft die Bahn in `time` Sekunden; `late` verzögert den Start. */
    run(i:number,l:Lane,time:number,power=1,late=0) {Object.assign(list[i],l,{u:-late/time,speed:1/time,glow:0,want:power})},
    go(i:number,time:number) {list[i].speed=1/time},
    clear() {for(const g of list) g.want=0},
    update(dt:number) {
      let seen=0
      list.forEach(g=>{
        g.u+=g.speed*dt
        if(g.u>.93) g.want=0
        g.glow=mix(g.glow,g.u<0?0:g.want,1-Math.exp(-dt*(g.want>g.glow?16:7)))
        if(g.want===0 && g.glow<.01) {g.glow=0;g.speed=0}
        if(g.glow<.004) return
        const d=g.len*Math.max(0,Math.min(1.1,g.u))
        pen.position.set(g.x+sin(g.yaw)*d,ground,g.z+cos(g.yaw)*d)
        pen.rotation.y=g.yaw
        pen.updateMatrix()
        cast.setMatrixAt(seen,pen.matrix)
        cast.setColorAt(seen++,tint.copy(base).multiplyScalar(g.glow))
      })
      cast.visible=seen>0
      cast.count=seen
      if(seen) cast.instanceMatrix.needsUpdate=cast.instanceColor!.needsUpdate=true
    },
    dispose() {scene.remove(cast);g.dispose();cast.dispose();m.dispose()}}
}

const lines={
  wake:'Du bist langsam, Botin. Der Winter wartet nicht.',
  reply:'Ich hab eine Nachricht. Bleib stehen.',
  skid:'Er bremst. Dann ist er offen!',
  bloom:'Bleibe ich stehen, holt mich die Erinnerung ein.',
  core:'Ein ganzes Herz verbrennt den jüngsten Drachen. Davor laufe ich weg.',
  fell:'Er steht. Zum ersten Mal steht er.',
  free:'So klingt also Stille. Lauf du weiter, kleine Botin.',
  last:'Nachricht angekommen.'
}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const land=(x:number,z:number,speed:number)=>{
    const p=Math.min(1,.3+speed*.07)
    sparks.burst('dust',x,arena.y+.12,z,Math.round(3*p+1),{color:snow,blend:frost,radius:.35,speed:1.8*p,up:.6,size:1.1*p+.3,life:.7,gravity:-.1})
  }
  const body=vaelBody(c.scene,arena.y,land),{rig,root,pose}=body,hide=rig.hide,pos=root.position
  pos.set(arena.x,arena.y,arena.z)
  const ghosts=mirages(c.scene,body,arena.y)
  const needles=spikes(c.scene,s=>{
    for(let i=0;i<5;i++) {
      const a=i*tau/5+.3,r=i?.26:0,l=i?.55+.16*(i%3):1.15
      s.shard([sin(a)*r*.6,-.15,cos(a)*r*.6],[sin(a)*r*1.9,l,cos(a)*r*1.9],i?.12:.19,{bones:'x',color:t=>paint(0x3f63cc,0xf0f8ff,smooth(t,.1,.85)),glow:t=>.12+.4*t,sides:5,waist:.3})
    }
  },arena.y,84,skin({scale:.8,relief:.2,rim:0xc6d8ff,gloss:.5,shine:80,contrast:.6}))
  const at=new T.Vector3(),w=new T.Vector3(),site={x:arena.x,y:arena.y,z:arena.z}
  const camera=film(site)
  const lanes:Lane[]=Array.from({length:crowd},()=>({x:0,z:0,yaw:0,len:0}))
  const tints=[new T.Color(1,1,1),new T.Color(.86,.8,1.35),new T.Color(.75,1.45,1.4)],tint=new T.Color(1,1,1)
  let pace=0,open=0,hinted=false,side=1,veil=0,haste=6,cue=0,heading=0

  // ---------------------------------------------------------------- Helfer
  function inside(p:{x:number,z:number},r:number) {
    const x=p.x-arena.x,z=p.z-arena.z,d=Math.hypot(x,z)
    if(d>r) {p.x=arena.x+x*r/d;p.z=arena.z+z*r/d}
  }
  function face(goal:number,rate:number,dt:number) {
    const d=turn(body.yaw,goal)
    body.yaw+=clamp(d,-rate*dt,rate*dt)
    return Math.abs(d)
  }
  function go(yaw:number,speed:number,dt:number) {
    pace=mix(pace,speed,1-Math.exp(-dt*4))
    pos.x+=sin(yaw)*pace*dt
    pos.z+=cos(yaw)*pace*dt
    inside(pos,19)
  }
  /** Bahn durch einen Punkt, begrenzt auf den Kampfplatz. */
  function lane(l:Lane,x:number,z:number,yaw:number,back=14,on=13) {
    at.set(x,0,z)
    inside(at,17)
    const ux=sin(yaw),uz=cos(yaw),px=at.x-arena.x,pz=at.z-arena.z,b=px*ux+pz*uz,k=Math.sqrt(Math.max(1,20*20-(px*px+pz*pz)+b*b))
    const a=Math.max(-back,-b-k),e=Math.min(on,-b+k)
    l.x=at.x+ux*a;l.z=at.z+uz*a;l.yaw=yaw;l.len=e-a
    return l
  }
  function swirl(x:number,z:number,n=14,size=1) {
    sparks.burst('dust',x,arena.y+1.6,z,n,{color:snow,blend:frost,radius:1.4*size,speed:3.4,up:1.6,size:2.6*size,life:.8,gravity:-.4})
    sparks.burst('shard',x,arena.y+2,z,n,{color:light,blend:0xffffff,radius:1.4*size,speed:6,up:3,size:.3,life:.7,gravity:5})
  }
  /** Im Schneewirbel verschwinden und auftauchen. */
  function hideAway(on:boolean,speed=6) {
    veil=on?1.02:0
    haste=speed
    swirl(pos.x,pos.z)
  }
  function trail(yaw:number) {
    const q=Math.random()-.5
    sparks.burst('dust',pos.x-sin(yaw)*1.5+q,arena.y+.3,pos.z-cos(yaw)*1.5-q,2,{color:snow,blend:frost,radius:.6,speed:1.6,up:2,size:1.9,life:.85,gravity:0})
    sparks.burst('shard',pos.x,arena.y+.2,pos.z,1,{color:light,speed:5,up:4,size:.26,life:.5})
  }
  /** Die Bahn laufen, so schnell, dass nur der Schnee ihn verrät. */
  function* race(l:Lane,time:number,stretch=1):Play {
    body.yaw=l.yaw
    pose.to({run:1,brake:0,drop:.1},.07)
    yield* wait(time,u=>{
      const d=l.len*u*stretch
      pos.x=l.x+sin(l.yaw)*d;pos.z=l.z+cos(l.yaw)*d
      trail(l.yaw)
    })
    pace=0
  }
  /** Bremsen heißt: offen. Hier wird der Kampf gewonnen. */
  function* skid(seconds:number,slide=3.4):Play {
    const yaw=body.yaw,x=pos.x,z=pos.z
    pose.to({run:0,brake:1,neck:-.25,nod:.1,jaw:.35,drop:0},.14,ease.out)
    stage.shake=Math.max(stage.shake,.25)
    open=seconds+.45
    yield* wait(.45,u=>{
      const d=slide*ease.out(u)
      pos.x=x+sin(yaw)*d;pos.z=z+cos(yaw)*d
      inside(pos,21)
      for(const q of [-1,1]) sparks.burst('dust',pos.x+sin(yaw)*2.6+cos(yaw)*q*.7,arena.y+.2,pos.z+cos(yaw)*2.6-sin(yaw)*q*.7,2,{color:0xffffff,blend:frost,speed:2,up:3.4*(1-u)+.6,size:1.7,life:.9,gravity:1,dir:w.set(sin(yaw)*7*(1-u),0,cos(yaw)*7*(1-u))})
    })
    if(!hinted) {hinted=true;c.say(lines.skid,'Nami')}
    pose.to({brake:.35,neck:.62,nod:.28,jaw:.55,drop:.3,shiver:.5},.35)
    hide.heat.value=.45
    yield* wait(seconds)
    open=0
    hide.heat.value=1
    pose.rest(.4,'wings','shell')
    yield* wait(.25)
  }
  const strike=(l:Lane,o:{delay:number,hold?:number,damage:number,width?:number})=>
    h.line(l.x,l.z,l.yaw,l.len+3.5,o.width??3.6,{delay:o.delay,hold:o.hold??.3,damage:o.damage,push:10,color:ice,quiet:true,
      touched:r=>{if(r==='parry') {duelist.shake(.24);swirl(player.x,player.z,10,.7);c.slow(.3,.18)}}})
  function rime(l:Lane,n:number,size=1) {
    for(let i=0;i<n;i++) {
      const d=l.len*(i+.5)/n,q=(i%2?1:-1)*(1.1+Math.random()*.5)
      needles.rise(l.x+sin(l.yaw)*d+cos(l.yaw)*q,l.z+cos(l.yaw)*d-sin(l.yaw)*q,size*(.7+Math.random()*.6),{delay:i*.012,hold:.45,yaw:Math.random()*6,lean:.25})
    }
  }

  // ---------------------------------------------------------------- Angriffe
  /** Gerader Sprint, ab Phase 2 im Zickzack. */
  function* sprint():Play {
    const n=view.phase
    for(let i=0;i<n;i++) {
      const delay=i?.62:1
      duelist.tell('Reifsprint',delay)
      pose.to({drop:.42,neck:.7,nod:-.1,pitch:.1,brake:0,run:0,jaw:0},delay*.45)
      yield* wait(delay*.42,(u,dt)=>{face(angleTo(pos,player),i?9:4,dt);if(Math.random()<.3) land(pos.x,pos.z,5)})
      const l=lane(lanes[0],player.x,player.z,angleTo(pos,player),99,9)
      // Von da, wo er steht, durch Nami hindurch
      const d=Math.max(0,(pos.x-l.x)*sin(l.yaw)+(pos.z-l.z)*cos(l.yaw))
      l.x=pos.x;l.z=pos.z;l.len=Math.max(8,l.len-d)
      body.yaw=l.yaw
      strike(l,{delay:delay*.58,damage:19})
      yield* wait(delay*.58)
      rime(l,9,.8)
      yield* race(l,.13+l.len*.013)
    }
    yield* skid([2.2,1.9,1.7][view.phase-1])
  }
  /** Mehrere Nachbilder, nur eines trägt den Läufer: das, dessen Horn aufleuchtet. */
  function* mirage():Play {
    const n=view.phase+2,start=Math.random()*tau
    duelist.tell('Nachbilder',1.75)
    pose.to({rear:.4,nod:-.3},.25)
    yield* wait(.2)
    hideAway(true)
    yield* wait(.3)
    for(let i=0;i<n;i++) {
      ghosts.stand(i,lane(lanes[i],player.x,player.z,start+i*tau/n+(Math.random()-.5)*.3),.75)
      sparks.burst('dust',lanes[i].x,arena.y+1,lanes[i].z,6,{color:snow,speed:2,up:1.5,size:2,life:.8,gravity:-.2})
    }
    yield* wait(.55)
    const times=view.phase>2?2:1
    let pick=Math.floor(Math.random()*n)
    for(let k=0;k<times;k++) {
      const l=lanes[pick]
      pos.set(l.x,arena.y,l.z)
      body.yaw=l.yaw
      ghosts.list[pick].want=0
      hideAway(false,9)
      pose.set({rear:0,nod:0})
      pose.to({drop:.42,neck:.7,pitch:.1},.2)
      sparks.ring(l.x,l.z,4,light,3)
      rig.at('head',at,0,.5,.7)
      sparks.burst('glow',at.x,at.y,at.z,4,{color:0xd8f8ff,speed:.3,size:2.6,life:.5,shine:2.6})
      strike(l,{delay:.8,damage:20})
      yield* wait(.8)
      for(let i=0;i<n;i++) if(i!==pick && (k===times-1)) ghosts.go(i,.42)
      rime(l,9)
      yield* race(l,.36)
      if(k<times-1) {hideAway(true,14);yield* wait(.12);pick=(pick+1+Math.floor(Math.random()*(n-1)))%n}
    }
    yield* skid([2.5,2.3,2][view.phase-1])
  }
  /** Die Nachbilder laufen vor, er läuft nach: dieselben Bahnen in derselben Folge. */
  function* traces():Play {
    const n=view.phase+2,turnBy=1.05+Math.random()*.5
    let yaw=Math.random()*tau
    duelist.tell('Spurenlauf',.4+n*.3)
    pose.to({rear:.4,nod:-.3},.2)
    yield* wait(.18)
    hideAway(true)
    yield* wait(.22)
    for(let i=0;i<n;i++) {
      yaw+=PI*.5+turnBy*(i%2?.6:1)
      lane(lanes[i],player.x+sin(i*2.4)*2.2*Math.min(i,1),player.z+cos(i*2.4)*2.2*Math.min(i,1),yaw)
      ghosts.run(i,lanes[i],.4,1.25)
      yield* wait(.3)
    }
    pose.set({rear:0,nod:0,run:1})
    const gap=view.phase>2?.5:.58,lead=.66
    for(let i=0;i<n;i++) {
      // Die nächste Bahn leuchtet schon, während er noch läuft.
      if(!i) strike(lanes[0],{delay:lead,hold:.24,damage:16})
      if(i<n-1) strike(lanes[i+1],{delay:(i?0:lead)+gap,hold:.24,damage:16})
      if(!i) yield* wait(lead-.05)
      pos.set(lanes[i].x,arena.y,lanes[i].z)
      veil=0;haste=30
      rime(lanes[i],7,.8)
      yield* race(lanes[i],.3)
      if(i<n-1) {veil=1.02;haste=16;yield* wait(gap-.3)}
    }
    yield* skid(2.7)
  }
  /** Er läuft einen Kreis um Nami, der Kreis zieht sich zu, dann springt er hinein. */
  function* circle():Play {
    duelist.tell('Weißer Kreis',1.7)
    at.copy(player)
    inside(at,10.5)
    const x=at.x,z=at.z,r=8.6,start=Math.atan2(pos.x-x,pos.z-z),way=side=-side,fx=pos.x,fz=pos.z
    pose.to({run:1,roll:way*.24,drop:.1},.2)
    h.wave(x,z,r+1,.4,1.5,{delay:1.75,hold:.95,damage:13,color:light,height:.9,struck:()=>{for(let i=0;i<22;i++) needles.rise(x+sin(i*tau/22)*(r+.8),z+cos(i*tau/22)*(r+.8),1.3,{delay:i*.008,hold:.5,yaw:i*tau/22,lean:-.35})}})
    let puff=0
    yield* wait(1.8,(u,dt)=>{
      const a=start+way*u*tau*1.6,k=smooth(u,0,.12)
      pos.x=mix(fx,x+sin(a)*r,k);pos.z=mix(fz,z+cos(a)*r,k)
      body.yaw=a+way*PI*.5
      if((puff-=dt)<=0) {puff=.045;trail(body.yaw)}
    })
    pose.to({run:0,roll:0,rear:.7,nod:-.2},.22)
    const sx=pos.x,sz=pos.z
    body.yaw=angleTo(pos,at.set(x,0,z))
    yield* wait(.2,(u,dt)=>face(angleTo(pos,player),12,dt))
    at.copy(player)
    inside(at,18)
    const gx=at.x,gz=at.z
    duelist.tell('Sprung ins Weiß',.85)
    h.circle(gx,gz,4.4,{delay:.85,damage:19,color:ice,quiet:true,push:9,struck:()=>{
      stage.shake=Math.max(stage.shake,.4)
      sparks.ring(gx,gz,8,light,2.8)
      swirl(gx,gz,16,1.3)
      for(let i=0;i<14;i++) needles.rise(gx+sin(i*.45)*3.2,gz+cos(i*.45)*3.2,1.3+Math.random()*.5,{yaw:i*.45,lean:.45,hold:.5,delay:.02*(i%3)})
    },touched:r=>{if(r==='parry') duelist.shake(.24)}})
    yield* wait(.3)
    pose.to({rear:.25,run:.6},.2)
    yield* wait(.55,u=>{
      pos.x=mix(sx,gx,u);pos.z=mix(sz,gz,u)
      pos.y=arena.y+4*u*(1-u)*2.6
    })
    pos.y=arena.y
    body.steps.reset()
    pose.to({rear:0,run:0,drop:.65,neck:.4,nod:.2},.1,ease.out)
    open=1.3
    yield* wait(1.3)
    open=0
    pose.rest(.35,'wings','shell')
  }
  /** Zwei Hiebe mit den Kufen, aus dem Aufbäumen. */
  function* skates():Play {
    const n=view.phase>1?3:2
    for(let i=0;i<n;i++) {
      const delay=i?.55:.85
      side=-side
      duelist.tell('Kufenschlag',delay)
      pose.to({rear:.62,swipe:side*.85,nod:-.1,jaw:.3},delay*.6,ease.out)
      yield* wait(delay*.5,(u,dt)=>{face(angleTo(pos,player),4.2,dt);go(body.yaw,Math.hypot(player.x-pos.x,player.z-pos.z)>4?7:0,dt)})
      const yaw=body.yaw
      h.cone(pos.x,pos.z,yaw,7.6,.9,{delay:delay*.5,hold:.12,damage:14,push:7,color:0xd8e4ff,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.22)}})
      yield* wait(delay*.5-.08)
      pose.to({rear:.05,swipe:-side*.7,pitch:.12},.13,ease.in)
      yield* wait(.09)
      for(let k=0;k<7;k++) {
        const a=yaw+side*(k/6-.5)*1.6
        sparks.burst('shard',pos.x+sin(a)*4.6,arena.y+.6+k%3*.3,pos.z+cos(a)*4.6,3,{color:0xeaf6ff,blend:ice,speed:3,up:2,size:.42,life:.45,dir:w.set(cos(yaw)*side*9,0,-sin(yaw)*side*9)})
        needles.rise(pos.x+sin(a)*5.6,pos.z+cos(a)*5.6,.9,{delay:k*.012,hold:.25,yaw:a,lean:.5})
      }
      stage.shake=Math.max(stage.shake,.2)
      yield* wait(.12)
    }
    pose.rest(.4,'wings','shell')
    pace=0
    yield* wait(.7)
  }
  /** Die Mähne sträubt sich, die Nadeln steigen auf und zielen. Pariert fliegen sie zurück. */
  function* volley():Play {
    const n=[5,7,9][view.phase-1]
    duelist.tell('Eisnadeln',.9)
    pose.to({flare:1,neck:-.2,nod:-.1,drop:.1},.4,ease.out)
    yield* wait(.4,(u,dt)=>face(angleTo(pos,player),4,dt))
    for(let i=0;i<n;i++) {
      const a=(i/(n-1)-.5)*2.4
      rig.at('maneB',at,0,1.1+cos(a)*1.1,-.6)
      at.x+=cos(body.yaw)*sin(a)*2.6;at.z-=sin(body.yaw)*sin(a)*2.6
      w.set(player.x-at.x,player.y+.9-at.y,player.z-at.z).setLength(17)
      h.shot(at,w,.3,2.4,{delay:.62,damage:10,color:i===n>>1?0xe8f2ff:ice},.3)
      sparks.burst('shard',at.x,at.y,at.z,3,{color:light,speed:2,size:.25,life:.4})
      yield* wait(.12,(u,dt)=>face(angleTo(pos,player),2.5,dt))
    }
    yield* wait(.45)
    pose.to({flare:0,neck:.25,nod:.1},.2,ease.in)
    yield* wait(.55)
    pose.rest(.3,'wings','shell')
    yield* wait(.4)
  }
  /** Atem des Nordens: nicht zu parieren, nur zu verlassen. */
  function* breath():Play {
    duelist.tell('Frosthauch',1.15)
    pose.to({neck:-.75,nod:-.55,rear:.12,flare:.6},.8,ease.out)
    yield* wait(.55,(u,dt)=>{
      face(angleTo(pos,player),2.6,dt)
      rig.at('head',at,0,-.3,1.5)
      if(Math.random()<.5) sparks.burst('glow',at.x+(Math.random()-.5)*3,at.y+(Math.random()-.5)*2,at.z+(Math.random()-.5)*3,1,{color:ice,speed:.2,size:.9,life:.4})
    })
    const yaw=body.yaw
    h.cone(pos.x,pos.z,yaw,16,.46,{delay:.6,hold:1,every:.45,damage:12,push:4,unblockable:true,quiet:true})
    yield* wait(.55)
    pose.to({neck:.42,nod:.06,rear:0,jaw:1,drop:.2},.12,ease.in)
    let k=0
    yield* wait(1.05,(u,dt)=>{
      body.yaw=yaw+.1*sin(u*9)
      rig.at('head',at,0,-.3,1.4)
      w.set(sin(body.yaw)*17,-5.5,cos(body.yaw)*17)
      sparks.burst('dust',at.x,at.y,at.z,3,{color:0xf2f8ff,blend:frost,speed:3.2,size:2.2,life:.95,gravity:0,drag:.8,dir:w})
      sparks.burst('shard',at.x,at.y,at.z,1,{color:light,speed:3,size:.35,life:.7,gravity:3,dir:w})
      while(k<u*30) {
        const d=2.5+k*.45,a=yaw+(Math.random()-.5)*.8
        needles.rise(pos.x+sin(a)*d,pos.z+cos(a)*d,.8+Math.random()*.7,{hold:.7,yaw:a,lean:.55})
        k++
      }
    })
    pose.to({jaw:.45,neck:.5,nod:.25,flare:0,shiver:.4},.3)
    open=1.4
    yield* wait(1.4)
    open=0
    pose.rest(.35,'wings','shell')
    yield* wait(.2)
  }
  /** Der ganze Platz wird Bahn: dreimal gekreuzt, dann bleibt er erschöpft in der Mitte stehen. */
  function* whiteout():Play {
    duelist.tell('Letzter Winter',2.1)
    pose.to({rear:.85,nod:-.4,jaw:1,flare:1},.5,ease.out)
    yield* wait(.6)
    sparks.ring(pos.x,pos.z,20,light,3)
    hideAway(true,7)
    yield* wait(.3)
    pose.set({rear:0,nod:0,jaw:0,flare:0,run:1})
    const base=angleTo(player,arena)
    for(let k=0;k<3;k++) {
      const yaw=base+[0,PI/2,PI/4][k],delay=k?.95:1.25,shift=(Math.random()-.5)*3
      let mine=0,best=99
      for(let i=0;i<crowd;i++) {
        const off=(i-2.5)*7+shift,l=lanes[i],reach=Math.sqrt(Math.max(9,24*24-off*off))
        l.yaw=yaw+(i%2?PI:0);l.len=reach*2
        l.x=arena.x+cos(yaw)*off-sin(l.yaw)*reach
        l.z=arena.z-sin(yaw)*off-cos(l.yaw)*reach
        const away=Math.abs((player.x-l.x)*cos(yaw)-(player.z-l.z)*sin(yaw))
        if(away<best) {best=away;mine=i}
        h.line(l.x,l.z,l.yaw,l.len,3.7,{delay,hold:.3,damage:16,push:6,color:i%2?ice:cold,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.12)}})
        ghosts.stand(i,l,.9)
      }
      yield* wait(delay-.06)
      stage.shake=Math.max(stage.shake,.3)
      for(let i=0;i<crowd;i++) {ghosts.go(i,.34);rime(lanes[i],6,.9)}
      const l=lanes[mine]
      veil=0;haste=30
      // Er bleibt dabei innerhalb des Kampfplatzes.
      const cut=Math.max(0,l.len/2-19)
      l.x+=sin(l.yaw)*cut;l.z+=cos(l.yaw)*cut;l.len-=cut*2
      pos.set(l.x,arena.y,l.z)
      yield* race(l,.3)
      if(k<2) {veil=1.02;haste=14}
    }
    hideAway(true,14)
    yield* wait(.16)
    // Aus der Mitte heraus zu Nami, und dann ist Schluss.
    lane(lanes[0],mix(arena.x,player.x,.6),mix(arena.z,player.z,.6),angleTo(arena,player),7,0)
    pos.set(lanes[0].x,arena.y,lanes[0].z)
    hideAway(false,12)
    yield* race(lanes[0],.32)
    yield* skid(3.4)
  }

  const duelist=duel(c,{
    max:1650,poise:240,gates:[.66,.33],pause:[1.4,1.05,.75],stagger:5,
    moves:[
      {name:'sprint',run:sprint,near:6,weight:1.3},{name:'mirage',run:mirage,weight:1.4,again:9},
      {name:'skates',run:skates,far:9,weight:1.3},{name:'volley',run:volley,near:5,again:7},
      {name:'circle',run:circle,again:11,weight:1.1},{name:'breath',run:breath,from:2,far:14,again:9,weight:1.2},
      {name:'traces',run:traces,from:2,again:12,weight:1.6},{name:'whiteout',run:whiteout,from:3,again:17,weight:1.6}
    ],
    roam(dt) {
      // Er kann nicht stillstehen: traben, umkreisen, schauen.
      const d=Math.hypot(player.x-pos.x,player.z-pos.z),yaw=angleTo(pos,player),round=d>11?0:d>5?side*.75:side*1.35
      face(yaw+round,3.2,dt)
      go(body.yaw,d>11?6.5:3.1+view.phase*.4,dt)
      pose.v.sway=mix(pose.v.sway,clamp(turn(body.yaw,yaw),-1.1,1.1),1-Math.exp(-dt*5))
      if(Math.random()<dt*.35) side=-side
    },
    broke() {
      open=0;veil=0;haste=12
      pos.y=arena.y
      ghosts.clear()
      pose.to({run:0,rear:0,brake:0,swipe:0,flare:0,roll:0,fold:.72,drop:0,neck:.7,nod:.35,jaw:.6,shiver:1,sway:0,pitch:0},.4,ease.out)
      hide.heat.value=.3
      sparks.ring(pos.x,pos.z,9,0xffffff,3)
      swirl(pos.x,pos.z,24,1.3)
    },
    rose() {
      hide.heat.value=1
      pose.rest(.5,'wings','shell')
      h.wave(pos.x,pos.z,2,14,1.4,{delay:.6,damage:10,color:light})
    },
    fell() {
      open=0;veil=0;haste=12
      pos.y=arena.y
      ghosts.clear()
      pose.to({run:0,rear:0,brake:0,swipe:0,flare:0,roll:0,pitch:0,fold:.35,drop:.35,neck:.75,nod:.3,jaw:.4,shiver:.7,sway:0},.9,ease.out)
      hide.heat.value=.3
      c.say(lines.fell,'Nami')
    },
    armor:()=>open>0?1.45:1,
    struck(blow,damage) {
      hide.flash.value=blow.finisher?1.4:.75
      w.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+w.x*1.3,z=pos.z+w.z*1.3,y=blow.from.y+1.5
      sparks.burst('shard',x,y,z,blow.finisher?36:9,{color:0xf2faff,blend:ice,speed:blow.finisher?13:7,up:2.5,size:.4,life:.55})
      sparks.burst('dust',x,y,z,blow.finisher?8:2,{color:snow,speed:2,up:1,size:1.2,life:.6,gravity:0})
      if(open>0 && damage>0) duelist.shake(.03)
    }
  })
  duelist.stand(pos)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[7,1.1,15],to:[4,1.5,14],look:[-1,2.4,0],lookTo:[0,2.8,0],fov:52,ease:ease.line},
    {at:3.4,from:[-4,.7,14],to:[-4.6,.9,12.4],look:[-.4,2.6,0],lookTo:[0,4.3,1],fov:52},
    {at:5.6,from:[4.6,5.7,7.9],to:[3.6,5.6,7.4],look:[0,5.8,2.7],lookTo:[0,6,2.8],fov:34,ease:ease.line},
    {at:8.2,from:[-5.6,1.2,10.6],to:[-6.6,1.5,12.6],look:[0,4.6,.4],lookTo:[0,5.2,.4],fov:48,ease:ease.out}
  ]
  const ending=11.8
  const once=(n:number,t:number,when:number,f:()=>void)=>{if(cue===n && t>=when) {cue++;f()}}
  function settle(dt:number) {
    hide.gone.value+=clamp(veil-hide.gone.value,-haste*dt,haste*dt)
    root.visible=hide.gone.value<1
    body.update(dt)
    ghosts.update(dt)
    needles.update(dt)
  }
  function season(dt:number) {
    tint.lerp(tints[view.phase-1],1-Math.exp(-dt*2))
    hide.season.value.copy(tint)
  }
  function ready(phase:number) {
    pose.set({...still,wings:phase>1?1:0,shell:phase>2?0:1})
    veil=hide.gone.value=0
    hide.heat.value=1
    pos.y=arena.y
    hide.season.value.copy(tint.copy(tints[phase-1]))
    body.steps.reset()
    settle(0)
  }
  const streak=(i:number,x:number,z:number,yaw:number,len:number,time:number,power:number)=>{
    const l=lanes[i]
    l.x=arena.x+x;l.z=arena.z+z;l.yaw=yaw;l.len=len
    ghosts.run(i,l,time,power)
  }
  hide.edge.value.set(0xcfe6ff)
  hide.blink.value.set(0xe2f0ff)
  veil=hide.gone.value=1.02
  settle(0)

  return {
    name:view.name,position:pos,radius:1.75,height:6.4,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=cold;stage.mood.strength=smooth(t,0,2)*.5;stage.mood.dark=.2*smooth(t,0,2)
      if(t>900) {
        cue=99
        pos.set(arena.x,arena.y,arena.z)
        body.yaw=0
        ghosts.clear()
        ready(1)
        return true
      }
      camera.play(t,intro,ending)
      if(t<8 && Math.random()<dt*30) sparks.burst('dust',arena.x+(Math.random()-.5)*20,arena.y+.6+Math.random()*2,arena.z+(Math.random()-.5)*12,1,{color:snow,blend:frost,speed:1,size:3.4,life:1.6,gravity:0,dir:w.set(5,.3,1)})
      // Erst sieht man nur, wo er war.
      once(0,t,.7,()=>streak(0,-16,2,PI/2+.12,34,.75,1.5))
      once(1,t,1.5,()=>{streak(1,15,-5,-PI/2+.2,34,.7,1.3);stage.shake=.1})
      once(2,t,2.25,()=>{streak(2,-14,7,PI/2+.3,30,.6,1.7);streak(3,14,-9,-PI/2-.1,32,.7,1.1);stage.shake=.18})
      once(3,t,3.35,()=>{
        veil=0;haste=8
        pos.set(arena.x-1,arena.y,arena.z-19)
        body.yaw=.05
        pose.set({run:1,drop:.1})
      })
      if(t>3.35 && t<4.35) {
        const u=(t-3.35)/1,e=1-(1-u)**2.4
        pos.set(arena.x-1+e,arena.y,arena.z-19+19*e)
        trail(body.yaw)
      }
      once(4,t,3.95,()=>{pose.to({run:0,brake:1,neck:-.3,jaw:.3,drop:0},.16,ease.out);stage.shake=.4})
      if(t>3.95 && t<4.5) for(const q of [-1,1]) sparks.burst('dust',pos.x+q*.7,arena.y+.2,pos.z+3,2,{color:0xffffff,blend:frost,speed:2.4,up:3.6,size:2.2,life:1.1,gravity:1,dir:w.set(q*2,0,6)})
      once(5,t,4.6,()=>{pos.set(arena.x,arena.y,arena.z);body.yaw=0;pose.rest(.7)})
      once(6,t,5.8,()=>{c.say(lines.wake);pose.to({neck:.22,nod:.1,sway:.25},1)})
      if(t>5.8 && t<8 && Math.random()<dt*9) sparks.burst('dust',...rig.at('jaw',at,0,-.1,1.1).toArray(),1,{color:0xffffff,speed:.4,size:.7,life:.9,gravity:-.4,dir:w.set(0,.2,1.4)})
      once(7,t,7.5,()=>pose.to({neck:-.1,nod:-.1,sway:0,flare:.3},.5))
      once(8,t,8.4,()=>pose.to({drop:.4,neck:.4,nod:.2},.32))
      once(9,t,8.75,()=>{
        pose.to({rear:.95,drop:0,neck:-.35,nod:-.35,jaw:1,flare:1},.4,ease.out)
        c.card()
        stage.shake=.35
        rig.at('head',at,0,1,.4)
        sparks.burst('glow',at.x,at.y,at.z,8,{color:0xd8f8ff,speed:1,size:3,life:.7,shine:2.4})
        sparks.burst('shard',at.x,at.y,at.z,34,{color:0xffffff,blend:ice,speed:9,up:3,size:.42,life:1.2,gravity:4})
      })
      once(10,t,10.3,()=>{pose.to({rear:0,pitch:.1,neck:.2,nod:.1,jaw:.2,flare:.2},.22,ease.in)})
      once(11,t,10.52,()=>{
        stage.shake=.6
        sparks.ring(arena.x,arena.z+2,17,light,3)
        swirl(arena.x,arena.z+2,22,1.8)
        for(let i=0;i<26;i++) needles.rise(arena.x+sin(i*tau/26)*(4.4+i%3*.7),arena.z+1.5+cos(i*tau/26)*(4.4+i%3*.7),1.5+Math.random()*.8,{yaw:i*tau/26,lean:.45,hold:.7,delay:(i%3)*.05})
        pose.rest(.7)
        c.say(lines.reply,'Nami')
      })
      hide.heat.value=.5+.5*smooth(t,5.6,6.2)+.7*smooth(t,8.7,9)*(1-smooth(t,10.2,11.4))
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      duelist.fight(dt)
      season(dt)
      if(hide.gone.value<.3 && pose.v.run<.4 && pos.y<arena.y+.4) for(const f of body.steps.feet) if(f.at.y<arena.y+.5) block(player,f.at.x,f.at.z,.45,arena.y+3)
      if(view.phase>1 && root.visible && Math.random()<dt*(view.phase>2?14:6)) {
        rig.at(Math.random()<.5?'maneB':'tail2',at,0,.4,0)
        sparks.burst(view.phase>2?'glow':'shard',at.x,at.y,at.z,1,{color:view.phase>2?0x8ffff0:light,speed:1,radius:.6,size:view.phase>2?.7:.24,life:1,gravity:.6,shine:1.4})
      }
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0;open=0
        Object.assign(site,{x:arena.x,z:arena.z})
        heading=angleTo(arena,player)
        camera.reset()
        ghosts.clear()
        pos.y=arena.y
        pose.rest(.2,'wings','shell')
        hideAway(true,5)
      }
      if(t>900) {
        pos.set(arena.x,arena.y,arena.z)
        ready(phase)
        duelist.next(phase===2?'traces':'whiteout')
        return true
      }
      camera.play(t,[
        {at:0,from:[5,1.4,11],to:[4.2,2,9.4],look:[0,4,0],lookTo:[0,4.4,.6],fov:50,blend:.35},
        {at:2.1,from:[-4.4,2.4,12.4],to:[-5.4,2,14],look:[0,5.6,.6],lookTo:[0,5.1,0],fov:50}
      ],4.2,heading)
      once(0,t,.45,()=>{
        pos.set(arena.x,arena.y,arena.z)
        body.yaw=heading
        body.steps.reset()
        pose.set({...still,wings:phase>2?1:0,fold:.4,neck:.8,nod:.4,shiver:1})
        hideAway(false,2.4)
      })
      once(1,t,.8,()=>c.say(phase===2?lines.bloom:lines.core))
      if(t>1.4) season(dt*2)
      hide.heat.value=1+1.3*smooth(t,1.2,2.1)*(1-smooth(t,3.2,4.1))
      once(2,t,2.1,()=>{
        pose.to({fold:0,rear:.8,neck:-.35,nod:-.35,jaw:1,flare:1,shiver:.2},.42,ease.out)
        pose.to(phase===2?{wings:1}:{shell:0},phase===2?.9:.12,phase===2?ease.back:ease.in)
        stage.shake=.55
        sparks.ring(pos.x,pos.z,15,phase===2?cold:0x8ffff0,3)
        rig.at('chest',at,0,.3,0)
        sparks.burst('shard',at.x,at.y,at.z,phase===2?40:90,{color:0xf2faff,blend:phase===2?0x9a8bff:0x7fe8ff,radius:1,speed:13,up:4,size:.6,life:1.3,gravity:8})
        swirl(pos.x,pos.z,20,1.6)
      })
      once(3,t,3.45,()=>pose.to({rear:0,pitch:.1,jaw:.1,flare:.1,neck:.2,nod:0},.2,ease.in))
      once(4,t,3.65,()=>{stage.shake=.5;pose.rest(.45,'wings','shell');sparks.ring(pos.x,pos.z,12,light,2.6);for(let i=0;i<18;i++) needles.rise(pos.x+sin(i*.35)*4,pos.z+cos(i*.35)*4,1.4,{yaw:i*.35,lean:.4,hold:.6})})
      settle(dt)
      if(t<4.2) return false
      ready(phase)
      duelist.next(phase===2?'traces':'whiteout')
      return true
    },
    outro(t,dt) {
      if(t<=dt || cue>90) {
        cue=0;open=0
        Object.assign(site,{x:pos.x,z:pos.z})
        heading=body.yaw
        camera.reset()
        ghosts.clear()
        veil=0
        pos.y=arena.y
        // Platz für die Kamera: Er schaut zur Mitte.
        if(Math.hypot(pos.x-arena.x,pos.z-arena.z)>9) heading=body.yaw=angleTo(pos,arena)
        pose.rest(.6,'wings','shell','fold','drop','neck','nod')
      }
      if(t>900) return true
      camera.play(t,[
        {at:0,from:[5.4,2.6,11],to:[4.4,3,9.8],look:[0,3.4,1.6],lookTo:[0,4.2,1.8],fov:42},
        {at:4.2,from:[-4.6,1.2,8.4],to:[-5.6,1.6,10],look:[0,3.4,.8],lookTo:[0,4.4,1],fov:46},
        {at:8,from:[4.6,1.5,13],to:[7,3.2,20],look:[0,4.6,1.2],lookTo:[0,4.4,7],fov:46}
      ],12.4,heading)
      hide.heat.value=.3+.7*smooth(t,2.6,4.6)
      stage.mood.dark=.2*(1-smooth(t,2,6))
      rig.at('head',at,0,.7,.7)
      once(0,t,.15,()=>{
        sparks.ring(at.x,at.z,10,0xeafff4,3.4,at.y)
        sparks.burst('shard',at.x,at.y,at.z,60,{color:0xd8fff0,blend:0xbfffe6,speed:14,size:.5,life:1.1,gravity:2})
        pose.to({fold:1,drop:0,neck:.5,nod:.2,shiver:0,jaw:0},1.6)
      })
      if(t>1 && t<4.2) sparks.burst('glow',at.x,at.y+smooth(t,1,4)*3,at.z,1,{color:0xd8fff0,speed:.4,size:1.4,life:.5})
      once(1,t,2.6,()=>pose.to({wings:0,shell:0},2.2))
      if(t>2.2) {tint.lerp(tints[0],1-Math.exp(-dt*1.3));hide.season.value.copy(tint)}
      once(2,t,4.4,()=>{c.say(lines.free);pose.to({neck:-.05,nod:.05,sway:.3},1.4)})
      once(3,t,7.4,()=>pose.to({fold:0,sway:0,neck:.05,nod:0},1.2))
      once(4,t,8.8,()=>c.say(lines.last,'Nami'))
      if(t>3 && Math.random()<dt*18) sparks.burst('dust',pos.x+(Math.random()-.5)*14,arena.y+7,pos.z+(Math.random()-.5)*14,1,{color:0xffffff,speed:.3,size:.24,life:5,gravity:.35,drag:3})
      // Er geht. Langsam, zum ersten Mal.
      if(t>8.6) go(body.yaw,2.1,dt)
      const fade=smooth(t,10,12.2)
      veil=fade*1.02;haste=30
      if(fade>0 && fade<1) for(let i=0;i<2;i++) sparks.burst('shard',pos.x+(Math.random()-.5)*2,arena.y+1+Math.random()*5,pos.z+(Math.random()-.5)*5,1,{color:0xffffff,blend:light,up:1.4,speed:1,size:.24,life:1.8,gravity:-.6,drag:.6})
      settle(dt)
      return t>=12.4
    },
    dispose() {
      ghosts.dispose()
      needles.dispose()
      rig.dispose()
    }
  }
}

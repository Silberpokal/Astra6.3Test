import * as T from 'three/webgpu'
import { mix as blend, positionGeometry, positionWorld, sin as wave, smoothstep, uniform, vec2, vec3 } from 'three/tsl'
import { stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import { clock, sample } from '../weather'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait } from './shared-duel'
import { grain, Sculpt, skin, type Rig } from './shared-sculpt'

const {sin,cos,PI,exp,hypot,abs,min,max}=Math
const tide=0x70eaff,pearl=0xf4f1ec,gold=0xd9a648,deep=0x0d2a4f,sea=0x1f86a8,abyss=0x071426,rose=0xe9b7c4
const panels=11,ribbons=8,links=6

/** Schwebender Hofrochen: Laternenkopf unter einer Bischofshaube, Ärmel wie Mantaflügel, ein Gewand aus Wasser. */
export function siluModel(parent:T.Object3D):Rig {
  const s=new Sculpt(),rng=random(23)
  s.bone('body',null,[0,6,0]).bone('chest','body',[0,7.2,0]).bone('neck','chest',[0,8.7,.05]).bone('head','neck',[0,9.35,.1]).bone('eyes','head',[0,9.98,.8])
    .bone('halo','head',[0,10.6,-1]).bone('heart','chest',[0,7.35,1.75])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.bone(`wing${k}0`,'chest',[q*.7,8.25,-.25]).bone(`wing${k}1`,`wing${k}0`,[q*2.7,8.9,-.35]).bone(`wing${k}2`,`wing${k}1`,[q*4.9,8.95,-.8]).bone(`wing${k}3`,`wing${k}2`,[q*6.7,8.3,-1.7])
      .bone(`arm${k}`,'chest',[q*.72,8.1,.35]).bone(`fore${k}`,`arm${k}`,[q*1.25,6.5,.9]).bone(`hand${k}`,`fore${k}`,[q*.75,6.9,2.35])
  }
  const angle=(i:number)=>(i+.5)*tau/panels
  for(let i=0;i<panels;i++) {const a=angle(i);s.bone(`hem${i}`,'body',[sin(a)*.85,5.9,cos(a)*.75]).bone(`seam${i}`,`hem${i}`,[sin(a)*1.75,3.3,cos(a)*1.65])}
  for(let i=0;i<panels;i++) {const a=angle(i);s.bone(`veil${i}`,'body',[sin(a)*.95,6.1,cos(a)*.85])}
  const roots:Point[]=[]
  for(let i=0;i<ribbons;i++) {
    const q=i%2?1:-1,n=i>>1,at:Point=[q*[1.5,3.3,5.4,.7][n],[8.1,8.4,8.2,6.4][n],[-.5,-.7,-1.4,-.8][n]]
    roots.push(at)
    for(let j=0;j<links;j++) s.bone(`band${i}_${j}`,j?`band${i}_${j-1}`:n===3?'body':n?`wing${q<0?'L':'R'}${n}`:'chest',[at[0]+q*j*.05,at[1]-j*1.35,at[2]-j*.16])
  }
  const core=['body','chest','neck'] as const
  const brocade=(t:number,a:number,x:number,y:number,z:number)=>{
    const u=a*8/tau*2,v=y*2.6,d=abs((u%1+1)%1-.5)+abs(((v+Math.floor(u)*.5)%1+1)%1-.5)
    return paint(paint(deep,sea,smooth(y,5,8.6)*.7),gold,(1-smooth(abs(d-.36),.03,.075))*.85)
  }
  // Rumpf und inneres Kleid
  s.tube([[0,.75,0],[0,2.1,0],[0,3.9,0],[0,5.4,0],[0,6.4,0],[0,7.4,0],[0,8.2,0],[0,8.75,.03]],[1.75,1.55,1.15,.78,.64,.85,.8,.32],{bones:core,sides:30,per:7,
    form:(t,a)=>1+.09*sin(a*11)*(1-smooth(t,.35,.6)),wide:1.08,up:[0,0,1],color:(t,a,x,y,z)=>y<5.3?paint(paint(0x7ff0ff,abyss,smooth(y,.6,2.6)),deep,.35+.35*sin(a*11)):brocade(t,a,x,y,z),glow:t=>.9*(1-smooth(t,0,.2))})
  s.tube(Array.from({length:17},(_,i):Point=>{const a=i*tau/16;return [sin(a)*.78,6.25+.05*cos(a),cos(a)*.72]}),.3,{bones:'body',sides:10,per:4,wide:.55,color:(t,a)=>paint(0xfff6e2,gold,.5+.5*sin(a*3)),form:()=>1.1})
  s.ball([0,6.25,.86],[.3,.34,.13],{bones:'body',color:gold,detail:9,form:(x,y)=>1+.12*cos(Math.atan2(y,x)*6)})
  // Gewandbahnen in drei Lagen; jede Bahn hängt an eigenen Knochen
  const sheet=(bones:string|string[],a:number,top:number,low:number,r0:number,r1:number,width:number,from:number,to:number,trim:number,light:number)=>{
    const p=(u:number,y:number,r:number):Point=>[sin(u)*r,y,cos(u)*r*.95]
    s.blade(p(a,top,r0),p(a,low,r1),width,{bones,face:[sin(a),.35,cos(a)],bend:-.09,rows:14,point:.8,
      color:(t,c,x,y,z)=>{const n=grain(x*1.6,y*.7,z*1.6);return c?paint(paint(from,to,t),trim,.9):paint(paint(from,to,smooth(t,.1,.95)+.25*(n-.5)),0xffffff,.55*smooth(sin(t*26+n*5),.86,1)*smooth(t,.35,.8))},
      glow:(t,c)=>light*(t*t*.8+(c?.12:0)),flutter:(t)=>.012+t*t*.2})
  }
  for(let i=0;i<panels*2;i++) {
    const a=i*tau/(panels*2),k=Math.floor(i/2)%panels
    sheet([`hem${k}`,`seam${k}`],a,6,.55+.35*sin(i*2.3),.75,3.15+.3*sin(i*1.7),1.62,0x2fa0bf,0xa8f4ff,i%4===0?gold:0xe9ffff,.42)
    sheet([`hem${k}`,`seam${k}`],a+.14,6.1,1.75+.3*cos(i*1.9),.82,2.95,1.5,0x114a77,0x39b4cf,gold,.2)
  }
  for(let i=0;i<panels;i++) sheet(`veil${i}`,angle(i),6.35,3.55-(i%2)*.55,.8,2.55,1.75,pearl,i%2?0xcfeef4:rose,gold,.1)
  // Perlenschnüre über dem Überwurf
  for(let i=0;i<panels;i++) for(let j=0;j<9;j++) {const a=angle(i)+.5*tau/panels,u=j/8,r=mix(.95,2.05,u);s.ball([sin(a)*r,mix(6,4.3,u)-.25*sin(u*PI),cos(a)*r*.95],.065+.05*Number(j===8),{bones:`veil${i}`,color:0xffffff,glow:j===8?1.6:.3,detail:5})}
  // Kragen: zwei Fächerreihen und eine Reihe Muscheln
  for(let row=0;row<2;row++) for(let i=0;i<18;i++) {
    const a=(i+row*.5)*tau/18,back=.5-.5*cos(a),l=(row?.85:1.25)*(1+.75*back),lift=.25+.85*back+row*.18
    s.blade([sin(a)*.42,8.5+row*.09,cos(a)*.4],[sin(a)*(.42+l),8.5+lift,cos(a)*(.4+l*.9)],.52,{bones:'chest',color:(t,c)=>c?gold:paint(row?0xffffff:0x2a9dba,row?rose:0xd8fbff,t),glow:t=>t*.12,face:[-sin(a)*.4,1,-cos(a)*.4],bend:-.12,rows:6,point:.7,flutter:t=>.004+t*t*.02})
  }
  // Ärmelflügel
  for(const q of [-1,1]) {
    const k=q<0?'L':'R',own=[0,1,2,3].map(i=>`wing${k}${i}`)
    const edge:Point[]=[[q*.45,8.05,-.1],[q*1.6,8.7,-.15],[q*2.7,8.95,-.35],[q*3.9,9.1,-.5],[q*4.9,9,-.8],[q*5.9,8.7,-1.2],[q*6.7,8.3,-1.7],[q*7.7,7.6,-2.6]]
    const rim=new T.CatmullRomCurve3(edge.map(p=>new T.Vector3(...p)))
    s.tube(edge,[.42,.36,.31,.27,.22,.17,.12,.03],{bones:own,sides:14,per:7,wide:1.25,color:(t,a,x,y,z)=>paint(paint(deep,0x2a8fb0,grain(x*2,y*2,z*2)),0xeafcff,smooth(cos(a),.35,.9)*.75),form:(t,a)=>1+.08*sin(t*70)})
    for(let i=0;i<24;i++) {
      const u=(i+.3)/24,p=rim.getPoint(u),l=mix(3.7,1.5,u**1.5)*(1+.12*sin(i*2.1)),drop=mix(.85,.35,u)
      for(const layer of [0,1]) {
        const g=l*(layer?.62:1)
        s.blade([p.x,p.y-.05+layer*.08,p.z-.05],[p.x+q*(u*1.5+.1)*g*.42,p.y-g*drop+layer*.1,p.z-g*(1.15-drop*.55)],layer?.62:.78,{bones:own,
          color:(t,c,x,y,z)=>{
            const eye=layer?0:(1-smooth(abs(t-.78),.03,.09))*Number(c===0)
            return paint(c && t>.3?paint(sea,layer?gold:0xc8fbff,.85):paint(layer?pearl:0x123f6e,layer?0x9fe6f2:0x3fc2dc,smooth(t,.05,.9)),0xffffff,eye)
          },glow:(t,c)=>layer?.05:t*t*.35+(c===0 && abs(t-.78)<.09?.7:0),flutter:t=>.01+t*t*.16,face:[0,1,-.4],bend:.12,rows:8,point:.66})
      }
    }
    for(let i=0;i<9;i++) {const p=rim.getPoint(.1+i*.095);s.ball([p.x,p.y+.24-.015*i,p.z+.12],.09-.005*i,{bones:own,color:0xffffff,glow:.9,detail:6})}
    // Arme: schmal, blass, in Seide; Hände mit langen Fingern
    s.tube([[q*.6,8.15,.25],[q*.95,7.4,.55],[q*1.25,6.5,.9]],[.27,.24,.2],{bones:[`arm${k}`,`fore${k}`],sides:12,per:6,color:(t,a,x,y,z)=>brocade(t,a,x,y,z)})
    s.tube([[q*1.25,6.5,.9],[q*1.05,6.65,1.55],[q*.85,6.83,2.1]],[.21,.19,.13],{bones:[`fore${k}`,`hand${k}`],sides:12,per:6,color:(t,a)=>paint(pearl,0x8fdcec,.25+.2*sin(t*24))})
    for(let i=0;i<9;i++) {const a=i*tau/9;s.blade([q*.95+sin(a)*.12,6.72+cos(a)*.12,1.75],[q*(1.15+.2*u01(i))+sin(a)*.38,5.85+cos(a)*.3-.35*u01(i),1.35],.34,{bones:`fore${k}`,color:(t,c)=>c?gold:paint(0xffffff,0x7fe2f2,t),flutter:t=>t*t*.12,face:[sin(a),cos(a),0],rows:5,point:.75})}
    s.ball([q*.79,6.88,2.28],[.12,.15,.17],{bones:`hand${k}`,color:0xfbf3ee,detail:8})
    for(let i=0;i<5;i++) {
      const u=(i-2)*.055,l=i===0?.3:.5-abs(i-2.4)*.06,y=6.93+(i?-.03:.1)
      s.tube([[q*.77-q*.03,y+u*1.7,2.38],[q*.72,y+u*2.1+.03,2.38+l*.5],[q*.64,y+u*2.3,2.38+l]],[.042,.036,.012],{bones:`hand${k}`,sides:7,per:4,color:t=>paint(0xfbf3ee,0x9feaf5,smooth(t,.6,1))})
    }
  }
  function u01(i:number) {return ((i*37)%11)/11}

  // Kopf: Porzellangesicht in einer Laterne aus Goldrippen
  s.tube([[0,8.6,.02],[0,9,.08],[0,9.4,.12]],[.27,.2,.24],{bones:['neck','head'],sides:14,per:5,color:0xf6efe9})
  const face=(t:number,b:number,x:number,y:number,z:number)=>{
    const u=x,v=y-9.98,blush=exp(-(((abs(u)-.33)/.13)**2)-(((v+.2)/.1)**2)),lip=exp(-((u/.105)**2)-(((v+.42)/.045)**2))
    const mark=exp(-(((abs(u)-.2)/.07)**2)-(((v-.43)/.05)**2)),lid=exp(-(((abs(u)-.23)/.17)**4)-(((v-.055-.9*(abs(u)-.23)**2)/.06)**2))
    const drop=(1-smooth(abs(abs(u)-.25),.012,.024))*smooth(v,-.36,-.3)*(1-smooth(v,-.06,-.02))
    return paint(paint(paint(paint(paint(0xffffff,0xf2dfd6,smooth(t,.55,1)*.5),0xf0a0a0,blush*.5),0xb8202c,smooth(lip,.25,.6)),0x1c2436,max(smooth(mark,.2,.8)*.6,smooth(lid,.4,.8)*.3)),gold,drop)
  }
  s.ball([0,9.98,.36],[.56,.8,.5],{bones:'head',color:face,detail:46,form:(x,y,z)=>{
    const front=smooth(z,0,.7),nose=exp(-((x/.13)**2))*smooth(y,-.3,-.18)*(1-smooth(y,-.12,.42)),eye=exp(-(((abs(x)-.4)/.17)**2)-(((y-.07)/.09)**2))
    const mouth=exp(-((x/.2)**2)-(((y+.52)/.09)**2)),chin=exp(-((x/.25)**2)-(((y+.86)/.16)**2)),seam=exp(-((x/.2)**2)-(((y+.52)/.014)**2))
    return (1-.12*smooth(-y,.35,1)*(1-chin))*(1+front*(.17*nose-.055*eye+.055*mouth+.05*chin-.045*seam))
  }})
  for(const q of [-1,1]) {
    // Geschlossene Lider mit langen Wimpern
    s.tube([[q*.07,9.99,.845],[q*.17,9.945,.85],[q*.29,9.95,.815],[q*.42,10.02,.715]],[.008,.02,.022,.008],{bones:'head',sides:6,per:5,color:0x101420})
    for(let i=0;i<5;i++) s.shard([q*(.2+i*.05),9.945+i*i*.004,.845-i*.018],[q*(.23+i*.07),9.87+i*i*.008,.93-i*.02],.012,{bones:'head',color:0x101420,sides:4})
    s.ball([q*.235,9.985,.835],[.15,.07,.05],{bones:'eyes',color:0x0a1420,detail:9,turn:[0,q*.3,q*.12]})
    s.ball([q*.235,9.985,.86],[.115,.05,.045],{bones:'eyes',color:0xd8fbff,glow:3.6,detail:9,turn:[0,q*.3,q*.12]})
    // Haarschleier wie nasse Seide
    for(let i=0;i<9;i++) {const u=i/8;s.blade([q*(.4+.14*u),10.35-.1*u,.42-u*.85],[q*(.72+.45*u),7.6+.5*sin(i*2),.3-u*1.5],.34,{bones:['head','neck','chest'],color:t=>paint(0x0a1830,0x2aa0c0,t*t),glow:t=>t*t*.3,flutter:t=>t*t*.1,face:[q,0,.4],rows:8,point:.7,bend:.05})}
    // Kopfflossen des Mantas, eingerollt wie Bischofsstäbe
    s.tube([[q*.62,9.45,.5],[q*1.1,9.5,1.05],[q*1.3,10.1,1.6],[q*1.05,10.6,1.75],[q*.85,10.3,1.72],[q*1,10.08,1.66],[q*1.1,10.22,1.66]],[.13,.12,.1,.08,.06,.045,.02],{bones:'head',sides:10,per:7,color:t=>paint(sea,0xffe2a0,smooth(t,.2,.7))})
  }
  // Glas und Rippen der Haube
  s.ball([0,10.75,-.12],[.78,1.25,.62],{bones:'head',color:(t)=>paint(0xffffff,0x7fe8ff,t),glow:1.25,detail:16,form:(x,y)=>1-.18*smooth(y,.3,1)+.02*sin(Math.atan2(x,y)*20)})
  const mitre=(a:number,y:number):Point=>{const u=clamp((y-9.3)/3.4,0,1),r=mix(.72,.98,sin(min(1,u*1.7)*PI*.5))*(1-smooth(u,.45,1)*.93);return [sin(a)*r,y,cos(a)*r*.86-.12]}
  for(let i=0;i<14;i++) {
    const a=i*tau/14,front=cos(a)
    if(front>.72) continue
    s.tube(Array.from({length:8},(_,j)=>mitre(a,9.35+j*.47)),[.055,.05,.05,.045,.045,.04,.035,.02],{bones:'head',sides:7,per:4,color:gold})
  }
  for(const y of [10.95,11.45]) s.tube(Array.from({length:21},(_,i)=>mitre(i*tau/20,y)),.055,{bones:'head',sides:7,per:3,color:0xf0cf7a})
  for(const z of [1,-1]) {
    s.blade([0,10.72,.12+z*.5],[0,13.35,-.12+z*.28],1.9,{bones:'head',color:(t,c)=>c?paint(0xf6dfa6,0xffffff,t*.5):paint(0xffffff,0xa8ecfa,t),face:[0,.1,z],bend:.1,rows:14,point:.36,glow:t=>t*.12})
    s.blade([0,10.95,.2+z*.54],[0,12.85,-.05+z*.4],.9,{bones:'head',color:(t,c)=>c?0x2c8fb4:0x0f4f78,face:[0,.1,z],bend:.11,rows:10,point:.36})
  }
  s.ball([0,11.55,.84],[.17,.24,.09],{bones:'head',color:0xe6fdff,glow:2.2,detail:9});for(const q of [-1,1]) s.blade([0,11.2,.84],[q*.42,11.72,.62],.17,{bones:'head',color:gold,face:[0,0,1],bend:.2})
  s.tube([[-.62,10.72,.32],[-.36,10.68,.74],[0,10.76,.88],[.36,10.68,.74],[.62,10.72,.32]],.085,{bones:'head',sides:9,per:6,color:t=>paint(gold,0xfff0c0,.5+.5*sin(t*60))})
  for(let i=0;i<9;i++) {const u=(i-4)/4,l=.18+.12*(1-abs(u));for(let j=0;j<2;j++) s.ball([u*.6,10.6-j*l*.42,.87-u*u*.42],.035,{bones:'head',color:0xffffff,glow:.5,detail:5})}
  // Heiligenschein: Fensterrose aus Salz und Gold
  const wheel=(r:number,a:number,z=-1):Point=>[sin(a)*r,10.6+cos(a)*r,z]
  for(const [r,w,c] of [[2.35,.1,gold],[2.12,.05,0xffffff],[1.42,.06,gold]] as const) s.tube(Array.from({length:33},(_,i)=>wheel(r,i*tau/32)),w,{bones:'halo',sides:8,per:3,color:c,up:[0,0,1]})
  for(let i=0;i<16;i++) {
    const a=i*tau/16,b=a+tau/32
    s.tube([wheel(1.42,a),wheel(2.12,a)],.04,{bones:'halo',sides:6,per:2,color:gold})
    s.tube(Array.from({length:9},(_,j):Point=>{const u=j*tau/8,[x,y,z]=wheel(1.8,b);return [x+sin(u)*.21,y+cos(u)*.21,z]}),.028,{bones:'halo',sides:5,per:2,color:0xffffff,up:[0,0,1]})
    s.ball(wheel(1.8,b),[.13,.13,.035],{bones:'halo',color:i%2?tide:rose,glow:1.3,detail:6})
    s.shard(wheel(2.35,a),wheel(i%2?2.85:3.35,a),i%2?.08:.12,{bones:'halo',color:t=>paint(gold,0xffffff,t),glow:t=>t*.6,sides:5,waist:.2})
  }
  // Splitter zwischen den Händen
  s.shard([0,6.75,1.8],[0,8.05,1.8],.27,{bones:'heart',color:0xbfffe6,glow:2.8,sides:6,waist:.5})
  for(let i=0;i<3;i++) s.tube(Array.from({length:17},(_,j):Point=>{const a=j*tau/16,b=i*PI/3;return [sin(a)*.55*cos(b),7.4+cos(a)*.62,1.8+sin(a)*.55*sin(b)]}),.018,{bones:'heart',sides:5,per:2,color:0xffe7a8,glow:.4})
  // Lange Bänder mit Glöckchen
  roots.forEach((at,i)=>{
    const q=i%2?1:-1,own=Array.from({length:links},(_,j)=>`band${i}_${j}`),end:Point=[at[0]+q*.3,at[1]-links*1.35,at[2]-links*.16]
    s.tube([...own.map((_,j):Point=>[at[0]+q*j*.05,at[1]-j*1.35,at[2]-j*.16]),end],[.05,.075,.085,.085,.08,.07,.03],{bones:own,sides:10,per:7,wide:4.2,up:[0,0,1],
      color:(t,a)=>paint(paint(i>>1===3?rose:0x8feaf8,i%4<2?0x1a6f98:pearl,t),gold,smooth(abs(sin(a)),.9,.99)),glow:t=>.1+t*.45,flutter:t=>.01+t*.05})
    s.ball([end[0],end[1]-.12,end[2]],[.15,.2,.15],{bones:own[links-1],color:gold,detail:8,form:(_,y)=>1+.35*smooth(-y,.3,.9)})
    s.ball([end[0],end[1]-.33,end[2]],.07,{bones:own[links-1],color:0xeaffff,glow:2,detail:6})
  })
  // Rochenschwanz als Schleppe
  for(let i=0;i<40;i++) {const u=i/39,z=-.7-u*6.2,a=sin(i*1.3)*.4;void rng;s.blade([a*.5,5.4-u*3.4,z],[a*1.4,4.6-u*3.6,z-1.6],.9*(1-u*.6),{bones:[`seam${Math.floor(panels/2)}`,`hem${Math.floor(panels/2)}`],color:(t,c)=>c?0xcffaff:paint(0x0f3a64,0x4fd0e6,t),glow:t=>t*t*.3,flutter:t=>.02+(u*.2+.1)*t,bend:.1,rows:5,point:.6})}
  return s.rig(parent,skin({scale:.5,stretch:[1,.6,1],relief:.12,rim:0xbff6ff,rimPower:2.6,gloss:.2,shine:80,contrast:.35}))
}

type Reins='lift'|'lean'|'roll'|'nod'|'look'|'flap'|'sweep'|'hx'|'hy'|'hz'|'shift'|'spread'|'lash'|'flare'|'halo'|'veil'|'eyes'|'heart'|'spin'
const still:Record<Reins,number>={lift:.35,lean:0,roll:0,nod:.05,look:0,flap:0,sweep:0,hx:.42,hy:7.2,hz:2.05,shift:0,spread:0,lash:0,flare:0,halo:1,veil:1,eyes:.001,heart:1,spin:0}

/** Schweben, Stoff und Bänder: alles Hängende läuft dem Körper nach. */
export function siluBody(parent:T.Object3D,origin:{x:number,y:number,z:number}) {
  const rig=siluModel(parent),{root}=rig,pose=rein(still)
  root.rotation.order='YXZ'
  root.position.set(origin.x,origin.y,origin.z)
  const before=root.position.clone(),speed=new T.Vector3(),drag=new T.Vector3(),axis=new T.Vector3(),hand=new T.Vector3(),q=new T.Quaternion()
  const hems=Array.from({length:panels},(_,i)=>[rig.get(`hem${i}`),rig.get(`seam${i}`),rig.get(`veil${i}`)])
  const bands=Array.from({length:ribbons},(_,i)=>Array.from({length:links},(_,j)=>rig.get(`band${i}_${j}`)))
  let yaw=0,breath=0,last=0,twist=0,wheel=0,rise=0,sag=0,beat=0
  return {rig,root,pose,ground:root.position,
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*1.15),slow=sin(breath*.57)
      if(dt>0) {
        speed.copy(root.position).sub(before).divideScalar(dt)
        const c=cos(yaw),s=sin(yaw),x=speed.x*c-speed.z*s,z=speed.x*s+speed.z*c,k=1-exp(-dt*3.2)
        if(speed.length()<90) {drag.x=mix(drag.x,x,k);drag.z=mix(drag.z,z,k);rise=mix(rise,speed.y,k)}
        twist=mix(twist,turn(last,yaw)/dt,k)
        sag=mix(sag,v.lift,1-exp(-dt*3.5))
      }
      before.copy(root.position);last=yaw
      root.position.y=origin.y+v.lift+.16*air
      root.rotation.set(clamp(drag.z*.022,-.25,.32)+v.lean,yaw+v.spin,clamp(-drag.x*.03,-.3,.3)+v.roll+.025*slow)
      rig.reset()
      const pull=clamp((v.lift-sag)*.16,-.3,.3)
      rig.get('body').rotation.set(.02*air,twist*-.05,0)
      rig.get('chest').rotation.set(.025*sin(breath*1.15+.5)-v.flare*.12,0,v.shift*.1)
      rig.get('neck').rotation.set(v.nod*.4-v.lean*.4,v.look*.4,.03*slow)
      rig.get('head').rotation.set(v.nod*.6-v.lean*.35+.03*sin(breath*1.15+1.1),v.look*.6-twist*.08,.05*sin(breath*.57+.7)-v.shift*.12)
      rig.get('eyes').scale.set(1,max(.001,v.eyes),1)
      wheel+=dt*(.12+v.flare*1.6)
      const halo=rig.get('halo')
      halo.rotation.z=wheel
      halo.scale.setScalar(max(.001,v.halo*(1+v.flare*.14)))
      const heart=rig.get('heart')
      heart.rotation.y=breath*.8
      heart.scale.setScalar(max(.001,v.heart))
      heart.position.y+=.08*sin(breath*1.7)
      beat+=dt*(1.5+v.flare*1.2+min(3,hypot(drag.x,drag.z)*.22))
      for(const s of [-1,1]) {
        const k=s<0?'L':'R'
        for(let i=0;i<4;i++) {
          const w=.13+.05*i,lagged=sin(beat-i*.75)
          rig.get(`wing${k}${i}`).rotation.set((i?.05:.12)*cos(beat-i*.75)+(i?0:.1*v.flap),s*(-v.sweep*(i?.42:.75)-twist*.05*i),s*(lagged*w+v.flap*(i?.2:.62)-rise*.02*(i+1)-pull*.5)+drag.x*-.012)
        }
        hand.set(s*v.hx+v.shift*1.7,v.hy+.07*sin(breath*1.15+.9),v.hz)
        rig.reach(`arm${k}`,`fore${k}`,`hand${k}`,hand,[s*.9,-.7,-.25],-.15)
      }
      hems.forEach(([hem,seam,veil],i)=>{
        const a=(i+.5)*tau/panels,out=-(sin(a)*drag.x+cos(a)*drag.z)*.055
        axis.set(-cos(a),0,sin(a))
        const wave1=.07*sin(breath*1.6+i*1.9)+.05*sin(breath*1.15),swing=clamp(out,-.16,.75)+wave1+v.spread*.62+abs(twist)*.07+max(0,-rise)*.04-pull
        hem.quaternion.setFromAxisAngle(axis,swing)
        seam.quaternion.setFromAxisAngle(axis,swing*.75+.12*sin(breath*1.6+i*1.9-1)+v.spread*.55)
        veil.quaternion.setFromAxisAngle(axis,swing*1.15+.05*sin(breath*2.1+i))
        veil.scale.setScalar(max(.001,v.veil))
      })
      bands.forEach((band,i)=>{
        const s=i%2?1:-1,n=i>>1,lash=v.lash*(n===3?0:1)
        band.forEach((bone,j)=>{
          const w=(j?.13:.1)*sin(breath*1.7-j*.8+i*1.3)
          bone.rotation.set((j?.04:.1)+clamp(drag.z*.045,-.3,.5)/(1+j*.3)*(j?.5:1)+w*(1-abs(lash)*.7)-(j?.07:1.75)*lash,twist*.04,s*(.1*sin(breath*1.25-j*.7+i)+(j?0:.12+v.spread*.4+v.flap*.12))-clamp(drag.x*.03,-.3,.3)*(j?.4:1))
        })
      })
      void q
      root.updateMatrixWorld(true)
      rig.hide.flash.value=max(0,rig.hide.flash.value-dt*5)
    }}
}

/** Dünner Wasserspiegel über dem Kampfplatz; `level` 0..1 ist die Flut. */
function mirror() {
  const level=uniform(0),tone=uniform(new T.Color(0x1688a8))
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
  const p=positionWorld.xz,a=sample(p.mul(.05).add(vec2(clock.mul(.012),clock.mul(.007)))),b=sample(p.mul(.16).sub(vec2(clock.mul(.02),clock.mul(.013))))
  const r=positionGeometry.xz.length(),net=a.g.sub(b.g).abs(),vein=smoothstep(.07,0,net),foam=smoothstep(.55,.72,b.r.add(wave(r.mul(1.1).sub(clock.mul(1.7))).mul(.12)))
  m.colorNode=blend(tone.mul(.3),tone.mul(1.25),a.r).add(vec3(.5,.9,1).mul(vein.mul(.7))).add(vec3(foam.mul(.22)))
  m.opacityNode=level.mul(vein.mul(.35).add(foam.mul(.16)).add(.42)).mul(smoothstep(27,23.5,r)).saturate()
  const mesh=new T.Mesh(new T.CircleGeometry(27,72).rotateX(-PI/2),m)
  mesh.renderOrder=-2
  return {mesh,level,tone}
}

const lines={
  wake:'Knie dich ins Wasser, Kind. Es kommt ohnehin.',
  flood:'Ebbe hat mir alles genommen. Jetzt nehme ich Flut.',
  storm:'Ich sehe dich. Ich sehe alles, was ertrinkt.',
  free:'So ruhig war das Meer zuletzt, bevor es Salz wurde.',
  nami:'Dann ruh dich aus. Den Rest trägt der Wind.'
}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const body=siluBody(c.scene,arena),{rig,root,pose}=body,hide=rig.hide
  const water=mirror()
  water.mesh.position.set(arena.x,arena.y+.05,arena.z)
  c.scene.add(water.mesh)
  // Lichtstrahl der Laterne, ein Meter lang, wird gestreckt.
  const ray=new Sculpt()
  ray.tube([[0,0,0],[0,0,.5],[0,0,1]],[.12,.2,.3],{bones:'x',sides:12,per:3,color:0xdafcff,glow:3.2})
  const beam=new T.Mesh(ray.geometry(),hide.material)
  beam.frustumCulled=beam.visible=false
  c.scene.add(beam)

  const spot=new T.Vector3(arena.x,arena.y,arena.z),focus={x:arena.x,y:arena.y,z:arena.z},v=new T.Vector3(),w=new T.Vector3(),at=new T.Vector3(),speed=new T.Vector3()
  const pos=root.position,camera=film(focus)
  let level=.25,flood=0,open=0,cue=0,bow=0,told=0,beaming=0,around=1,wander=0
  const shade=new T.Color(1,1,1),moods=[new T.Color(1,1,1),new T.Color(.55,.78,1.25),new T.Color(.62,.42,1.05)],seas=[new T.Color(0x1f9fc0),new T.Color(0x1560a8),new T.Color(0x4a2f9a)]
  const once=(n:number,t:number,when:number,f:()=>void)=>{if(cue===n && t>=when) {cue++;f()}}
  function face(goal:number,rate:number,dt:number) {const d=turn(body.yaw,goal);body.yaw+=clamp(d,-rate*dt,rate*dt);return abs(d)}
  function hold(p:T.Vector3,r:number) {const x=p.x-arena.x,z=p.z-arena.z,d=hypot(x,z);if(d>r) {p.x=arena.x+x*r/d;p.z=arena.z+z*r/d}}
  /** Weich dahingleiten: `speed` ist Schwung, kein Schieben. */
  function drift(x:number,z:number,top:number,dt:number) {
    w.set(x-pos.x,0,z-pos.z)
    const d=w.length()
    w.multiplyScalar(d>.01?min(top,d*1.6)/d:0)
    speed.lerp(w,1-exp(-dt*2.2))
    pos.x+=speed.x*dt;pos.z+=speed.z*dt
    hold(pos,15)
  }
  function spray(x:number,z:number,p:number) {
    sparks.burst('shard',x,arena.y+.2,z,Math.round(5*p+2),{color:0xdafcff,blend:tide,shine:1.2,speed:2.5*p,up:6*p,size:.36,life:.8,gravity:12})
    sparks.burst('dust',x,arena.y+.3,z,Math.round(3*p+1),{color:0xbfeaf2,blend:0xffffff,speed:2.4*p,up:3.4*p,size:p+.35,life:.7,gravity:3})
  }
  function choir(power=1) {
    rig.at('head',at,0,.8,.2)
    sparks.ring(at.x,at.z,11*power,0xe6fdff,2.6,at.y)
    sparks.ring(pos.x,pos.z,18*power,tide,2.6)
    sparks.burst('glow',at.x,at.y,at.z,Math.round(16*power),{color:0xffffff,blend:tide,speed:9,size:.8,life:1.4,drag:1.4})
    for(let i=0;i<14;i++) {const a=i*tau/14;spray(pos.x+sin(a)*5,pos.z+cos(a)*5,power)}
    stage.shake=max(stage.shake,.38*power)
  }
  /** Szenen blicken zur Arenamitte, damit keine Kamera in den Aufbauten steht. */
  const inward=()=>hypot(pos.x-arena.x,pos.z-arena.z)>5?angleTo(pos,arena):body.yaw
  function settle(dt:number) {
    body.update(dt)
    level=mix(level,flood,1-exp(-dt*1.8))
    water.level.value=level
    water.tone.value.lerp(seas[view.phase-1],1-exp(-dt*1.4))
    spot.set(pos.x,arena.y,pos.z)
    beam.visible=beaming>0
    if(beaming>0) beaming-=dt
  }
  function season(dt:number) {
    shade.lerp(moods[view.phase-1],1-exp(-dt*1.6))
    hide.season.value.copy(shade)
  }

  // ---------------------------------------------------------------- Angriffe
  /** Die Arena wird in Sechstel geteilt; jedes zweite läuft voll. Dann kippt es. */
  function* tides():Play {
    const beats=[2,3,3][view.phase-1],first=1.5
    duelist.tell('Gezeitenwechsel',first)
    pose.to({hx:2.3,hy:10.4,hz:.9,flap:.75,lift:1.5,nod:-.3,flare:.6},1)
    flood=.75
    const base=angleTo(pos,player)+(Math.random()<.5?0:PI/6)
    if(!told++) c.say('Nur jedes zweite Feld läuft voll. Raus da!','Nami')
    for(let i=0;i<beats;i++) {
      const delay=i?1.35:first,x=pos.x,z=pos.z,long=1.7
      for(let k=0;k<3;k++) h.cone(x,z,base+i*PI/3+k*tau/3,32,PI/6-.015,{delay,hold:long,every:.6,damage:5,push:0,unblockable:true,quiet:true,struck:()=>{
        for(let n=1;n<9;n++) for(const o of [-.32,.05,.36]) spray(x+sin(base+i*PI/3+k*tau/3+o)*n*3,z+cos(base+i*PI/3+k*tau/3+o)*n*3,.8)
        stage.shake=max(stage.shake,.25)
      }})
      if(i) duelist.tell(i%2?'Ebbe':'Flut',delay)
      yield* wait(delay*.72,(u,dt)=>{drift(pos.x,pos.z,1,dt)})
      pose.to({hy:i%2?10.6:6.4,hx:i%2?2.4:3,lift:i%2?1.6:.5,flap:i%2?.8:-.5,flare:1},delay*.28,ease.in)
      yield* wait(delay*.28)
      if(view.phase>1) h.wave(x,z,3,27,1.4,{delay:.55,damage:9,color:0xeaffff})
      yield* wait(long-.75)
    }
    flood=.3
    pose.rest(1,'veil','eyes','halo')
    yield* wait(1.4)
  }
  /** Ringe in ungleichem Takt. */
  function* springs():Play {
    const n=view.phase+2
    duelist.tell('Springflut',1.1)
    pose.to({lift:2.6,flap:1,hy:9.6,hx:1.6,nod:-.2},.85,ease.out)
    flood=.5
    yield* wait(.85,(u,dt)=>face(angleTo(pos,player),1.5,dt))
    for(let i=0;i<n;i++) {
      const gap=i%3===1?.55:.95
      pose.to({lift:.1,flap:-.7,hy:6,spread:.7},.24,ease.in)
      yield* wait(.24)
      spray(pos.x,pos.z,1.5)
      sparks.ring(pos.x,pos.z,7,0xeaffff)
      stage.shake=max(stage.shake,.35)
      h.wave(pos.x,pos.z,2.5,27,1.5,{delay:.12,hold:1.9,damage:12,color:i%2?0xeaffff:tide,struck:()=>{for(let k=0;k<12;k++) spray(pos.x+sin(k*.52)*3,pos.z+cos(k*.52)*3,.8)}})
      if(i<n-1) {pose.to({lift:1.7,flap:.8,hy:8.6,spread:.1},gap*.7,ease.out);yield* wait(gap)}
    }
    pose.rest(.9,'veil','eyes','halo')
    flood=.3
    yield* wait(1.4)
  }
  /** Bänder peitschen auf Linien, erst einzeln, dann als Kreuz. */
  function* lashes():Play {
    const n=view.phase+1
    for(let i=0;i<n;i++) {
      const delay=i?.68:.95
      duelist.tell('Seidenhieb',delay)
      pose.to({lash:1.5,hy:9.4,hx:1.1,hz:1.4,lean:-.14,shift:i%2?1:-1},delay*.7,ease.out)
      yield* wait(delay*.45,(u,dt)=>face(angleTo(pos,player),4,dt))
      const yaw=angleTo(pos,player),fan=view.phase>2?[-.42,0,.42]:i%2?[-.24,.24]:[0]
      for(const f of fan) h.line(pos.x+sin(yaw+f)*1.5,pos.z+cos(yaw+f)*1.5,yaw+f,13,2.5,{delay:delay*.55,hold:.13,damage:15,push:7,color:0xffd67a,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.2)},
        struck:()=>{for(let k=2;k<8;k++) spray(pos.x+sin(yaw+f)*k*1.8,pos.z+cos(yaw+f)*k*1.8,.5)}})
      yield* wait(delay*.55-.14)
      pose.to({lash:.72,hy:6.4,hz:3,lean:.2},.14,ease.in)
      yield* wait(.16)
      stage.shake=max(stage.shake,.22)
      yield* wait(.2)
    }
    pose.to({lash:0,hy:still.hy,hx:still.hx,hz:still.hz,lean:0,shift:0},.7)
    yield* wait(.95)
  }
  /** Perlen aus dem Heiligenschein; pariert kehren sie zurück. */
  function* prayer():Play {
    duelist.tell('Perlengebet',1.1)
    pose.to({flare:1,nod:.25,hx:.2,hy:7.7,hz:1.9,lift:1.1},.8)
    yield* wait(.6,(u,dt)=>face(angleTo(pos,player),2,dt))
    const n=[8,12,16][view.phase-1]
    for(let i=0;i<n;i++) {
      const a=i*tau/8+.2,wide=view.phase>1 && i%2?.32*(i%4===1?1:-1):0
      rig.at('halo',at)
      at.x+=cos(body.yaw)*sin(a)*2.3;at.z-=sin(body.yaw)*sin(a)*2.3;at.y+=cos(a)*2.3
      w.set(player.x-at.x,player.y+1-at.y,player.z-at.z).applyAxisAngle(v.set(0,1,0),wide).setLength(13+view.phase)
      h.shot(at,w,.36,4,{delay:.7,damage:9,push:3,color:i%2?rose:tide},wide?0:.35)
      yield* wait(.15,(u,dt)=>{face(angleTo(pos,player),1.6,dt);drift(pos.x,pos.z,1,dt)})
    }
    yield* wait(.4)
    pose.rest(.8,'veil','eyes','halo')
    yield* wait(1.1)
  }
  /** Beide Ärmel schlagen zusammen. Nah, laut, parierbar. */
  function* clap():Play {
    for(let i=0;i<(view.phase>1?2:1);i++) {
      const delay=i?.7:1
      duelist.tell('Mantelschlag',delay)
      pose.to({sweep:-.75,flap:.5,lean:-.2,hx:2.6,hy:8.2,hz:.4,nod:-.1},delay*.7,ease.out)
      yield* wait(delay*.55,(u,dt)=>{face(angleTo(pos,player),3.6,dt);drift(player.x-sin(body.yaw)*5,player.z-cos(body.yaw)*5,4,dt)})
      h.cone(pos.x,pos.z,body.yaw,10.5,1.05,{delay:delay*.45,hold:.15,damage:18,push:12,color:0xffd67a,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.3)}})
      yield* wait(delay*.45-.14)
      pose.to({sweep:1.5,flap:-.15,lean:.3,hx:.3,hy:7.2,hz:3},.15,ease.in)
      yield* wait(.16)
      v.set(pos.x+sin(body.yaw)*5,0,pos.z+cos(body.yaw)*5)
      spray(v.x,v.z,2.2)
      sparks.ring(v.x,v.z,8,0xeaffff)
      stage.shake=max(stage.shake,.42)
      yield* wait(.3)
    }
    open=1.3
    pose.to({sweep:.5,lean:.12,nod:.35,lift:.05},.4)
    yield* wait(1.3)
    pose.rest(.8,'veil','eyes','halo')
    yield* wait(.4)
  }
  /** Als Rochen flach über den Platz; seitlich laufen Kielwellen weg. */
  function* glide():Play {
    const times=view.phase
    for(let i=0;i<times;i++) {
      const delay=i?.85:1.15
      duelist.tell('Brandungsgang',delay)
      pose.to({lift:.9,lean:-.35,flap:.9,sweep:-.4,hx:.5,hy:6.6,hz:1},delay*.6,ease.out)
      yield* wait(delay*.4,(u,dt)=>face(angleTo(pos,player),4,dt))
      const yaw=angleTo(pos,player),from=pos.clone(),to=pos.clone()
      body.yaw=yaw
      to.x+=sin(yaw)*24;to.z+=cos(yaw)*24
      hold(to,16)
      const length=max(9,hypot(to.x-from.x,to.z-from.z))
      h.line(from.x,from.z,yaw,length+3,6.4,{delay:delay*.6,hold:.62,damage:20,push:12,unblockable:true,quiet:true})
      yield* wait(delay*.6)
      pose.to({lean:.95,lift:-1.6,flap:.1,sweep:-.6,nod:-.7},.16,ease.out)
      flood=.6
      let mark=0
      yield* wait(.66,u=>{
        const k=ease.soft(u)
        pos.x=mix(from.x,to.x,k);pos.z=mix(from.z,to.z,k)
        for(const s of [-1,1]) spray(pos.x+cos(yaw)*s*2.6,pos.z-sin(yaw)*s*2.6,.7)
        if(u>mark && view.phase>1) {mark+=.34;h.wave(pos.x,pos.z,3,12,1.2,{delay:.25,damage:8,color:tide})}
      })
      speed.set(0,0,0)
      pose.to({lean:-.12,lift:.5,flap:.6,sweep:0,nod:0},.45,ease.out)
      yield* wait(.3)
    }
    // Außer Atem: Der Saum liegt auf dem Boden.
    open=1.6
    flood=.3
    pose.to({lean:.15,lift:-.45,flap:-.3,spread:.35,nod:.4,hy:6.4},.5)
    yield* wait(1.6,(u,dt)=>face(angleTo(pos,player),1.2,dt))
    pose.rest(.7,'veil','eyes','halo')
    yield* wait(.4)
  }
  /** Erst steigt das Wasser innen, dann außen. Hinein, sobald es fällt. */
  function* heave():Play {
    const x=arena.x,z=arena.z
    duelist.tell('Ebbe und Flut',1.5)
    pose.to({hx:.3,hy:7,hz:2.8,lift:2.2,spread:-.1},.9)
    yield* wait(.6,(u,dt)=>drift(x,z,14,dt))
    for(let i=0;i<view.phase;i++) {
      const inner=i%2===0,delay=i?1.35:.95
      if(i) duelist.tell(inner?'Ebbe und Flut':'Flut und Ebbe',delay)
      if(inner) h.circle(x,z,10,{delay,hold:1.1,every:.55,damage:7,push:0,unblockable:true,quiet:true,struck:()=>gush(0,9)})
      else h.wave(x,z,18.5,18.5,17,{delay,hold:1.1,every:.55,damage:7,push:0,height:3,unblockable:true,quiet:true,struck:()=>gush(11,25)})
      pose.to(inner?{hx:.3,hy:6.2,hz:3,flap:-.6,spread:.5}:{hx:3.2,hy:8.4,hz:1.4,flap:.8,spread:-.1},delay)
      flood=.9
      yield* wait(delay+.35,(u,dt)=>drift(x,z,6,dt))
      if(!inner) continue
      h.wave(x,z,10,27,1.5,{delay:.85,damage:11,color:0xeaffff})
    }
    flood=.3
    yield* wait(.9)
    pose.rest(.9,'veil','eyes','halo')
    yield* wait(1.2)
  }
  function gush(from:number,to:number) {
    for(let i=0;i<40;i++) {const a=i*2.4,r=mix(from,to,Math.sqrt((i+.5)/40));spray(arena.x+sin(a)*r,arena.z+cos(a)*r,.8)}
    stage.shake=max(stage.shake,.35)
  }
  /** Der Blick des Leuchtturms wandert einmal herum. Darüber springen oder hindurchweichen. */
  function* beacon():Play {
    duelist.tell('Leuchtfeuer',1.4)
    around=-around
    pose.to({lift:2.2,nod:.35,hx:2.8,hy:9.4,hz:.6,flare:1.2,flap:.4},1)
    yield* wait(.4,(u,dt)=>drift(arena.x,arena.z,10,dt))
    const start=angleTo(pos,player)-around*1.3,n=32,span=around*(tau+.9),step=.115,x=pos.x,z=pos.z
    for(let i=0;i<n;i++) {
      const a=start+span*i/n
      // Der Strahl ist flach: ein Sprung im rechten Augenblick genügt.
      h.line(x+sin(a)*1.6,z+cos(a)*1.6,a,25,1.9,{delay:1+0*i,hold:.13,damage:14,push:5,height:1.2,color:0xeaffff,quiet:true,struck:()=>{
        rig.at('head',at,0,.6,1)
        beam.position.copy(at)
        w.set(x+sin(a)*24,arena.y+.2,z+cos(a)*24)
        beam.lookAt(w)
        beam.scale.set(1.5,1.5,at.distanceTo(w))
        beaming=step+.06
        for(let k=2;k<8;k++) sparks.burst('shard',x+sin(a)*k*3.2,arena.y+.2,z+cos(a)*k*3.2,1,{color:0xffffff,blend:tide,speed:2,up:4,size:.4,life:.5})
        sparks.burst('glow',x+sin(a)*13,arena.y+.6,z+cos(a)*13,1,{color:tide,speed:1,size:4,life:.35})
      }})
      if(i===12) pose.to({eyes:1.5},.2)
      yield* wait(step,(u,dt)=>{body.yaw+=turn(body.yaw,start+span*max(0,i-1/step+u)/n)*(1-exp(-dt*9));drift(x,z,3,dt)})
    }
    yield* wait(1,(u,dt)=>{body.yaw+=turn(body.yaw,start+span*mix(1-1/step/n,1,u))*(1-exp(-dt*9))})
    open=2
    pose.to({lift:-.3,nod:.45,hx:1.2,hy:6.2,hz:1.6,flare:0,flap:-.4,spread:.3,eyes:.7},.7)
    yield* wait(2)
    pose.rest(.7,'veil','eyes','halo')
    pose.to({eyes:1},.7)
    yield* wait(.4)
  }

  const duelist=duel(c,{
    max:1750,poise:290,gates:[.66,.33],pause:[1.4,1.05,.75],stagger:5.2,
    moves:[
      {name:'tides',run:tides,weight:1.5,again:13},{name:'springs',run:springs,again:10,weight:1.1},{name:'lashes',run:lashes,far:15,weight:1.3},
      {name:'prayer',run:prayer,near:5,again:9},{name:'clap',run:clap,far:13,weight:2.2},{name:'glide',run:glide,near:6,again:8,weight:1.2},
      {name:'heave',run:heave,from:2,again:14,weight:1.4},{name:'beacon',run:beacon,from:3,again:17,weight:1.5}
    ],
    roam(dt) {
      const d=hypot(player.x-pos.x,player.z-pos.z),yaw=angleTo(pos,player)
      wander+=dt
      face(yaw,1.5+view.phase*.25,dt)
      // Umkreist Nami in ruhigem Bogen.
      const a=yaw+PI+.5*sin(wander*.35)*around,r=d<5?6:6.5
      drift(player.x+sin(a)*r,player.z+cos(a)*r,2.6+view.phase*.5,dt)
      pose.v.look=mix(pose.v.look,clamp(turn(body.yaw,yaw),-.6,.6),1-exp(-dt*4))
    },
    broke() {
      open=0;beaming=0
      pose.to({lift:-2.35,lean:.2,nod:.75,roll:.12,flap:-.75,sweep:.3,hx:1.5,hy:5.2,hz:1.8,spread:1,lash:0,flare:0,shift:.4},.6,ease.out)
      hide.heat.value=.35
      flood=.15
      sparks.ring(pos.x,pos.z,11,0xfff0c0,3)
      rig.at('head',at)
      sparks.burst('shard',at.x,at.y,at.z,34,{color:0xfff0c0,blend:tide,speed:12,up:3,size:.6,life:.8})
      spray(pos.x,pos.z,2.4)
    },
    rose() {
      hide.heat.value=1+(view.phase-1)*.25
      pose.rest(.8,'veil','eyes','halo')
      h.wave(pos.x,pos.z,3,17,1.5,{delay:.55,damage:10,color:tide})
    },
    fell() {
      open=0;beaming=0;flood=.35
      pose.to({lift:-2.5,lean:.12,nod:.6,roll:0,flap:-.85,sweep:.1,hx:.35,hy:6.7,hz:1.9,spread:1.1,lash:0,flare:0,shift:0},1.2,ease.out)
      hide.heat.value=.3
      c.say('Das Licht in der Haube wird klein.','Momo')
      c.say('Er hält den Splitter fest. Wie ein Kind.','Nami')
    },
    armor:()=>open>0?1.35:1,
    struck(blow,damage) {
      hide.flash.value=blow.finisher?1.4:.7
      v.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+v.x*2.2,z=pos.z+v.z*2.2,y=blow.from.y+1.3
      sparks.burst('shard',x,y,z,blow.finisher?34:8,{color:0xffffff,blend:tide,speed:blow.finisher?13:7,up:3,size:.42,life:.55})
      sparks.burst('dust',x,y,z,blow.finisher?8:1,{color:0xd8f8ff,speed:3,up:2,size:1.4,life:.6,gravity:3})
      if(open>0 && damage>0) duelist.shake(.03)
    }
  })
  duelist.stand(spot)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[2.5,.9,19],to:[1.2,1,16.5],look:[0,6.5,0],lookTo:[0,8.5,0],fov:52},
    {at:3.4,from:[-3.4,8.6,9.4],to:[-2.2,9.4,7],look:[0,9.6,.4],lookTo:[0,10.2,.4],fov:42,ease:ease.line},
    {at:6,from:[15,2.2,13],to:[13,4.5,17],look:[0,6,0],lookTo:[0,7.4,0],fov:56},
    {at:8.4,from:[1.2,3,20],to:[.4,5.4,16.8],look:[0,7.6,0],lookTo:[0,8.4,0],fov:54,ease:ease.out}
  ]
  const ending=12.4,closed:Partial<Record<Reins,number>>={flap:-1.3,sweep:1.25,hx:.2,hy:7.5,hz:1.7,nod:.55,spread:-.12,lift:15}
  pose.set(closed)
  settle(0)
  water.level.value=.25

  return {
    name:view.name,position:spot,radius:2.7,height:10,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=tide;stage.mood.strength=smooth(t,0,3)*.5;stage.mood.dark=.25*smooth(t,0,3)
      if(t>900) {
        cue=99
        pos.x=arena.x;pos.z=arena.z
        body.yaw=0
        pose.set(still)
        hide.heat.value=1
        flood=level=.3
        settle(0)
        return true
      }
      if(t<=dt) {cue=0;flood=.55}
      camera.play(t,intro,ending)
      hide.heat.value=.5+.5*smooth(t,3.6,4.6)+.7*smooth(t,8.9,9.3)*(1-smooth(t,10.8,12))
      // Er sinkt wie eine geschlossene Blüte.
      once(0,t,.05,()=>{pose.to({lift:1.6},5.4,ease.out);pose.set({spin:-tau});pose.to({spin:0},3.9,ease.out)})
      if(t<6 && Math.random()<dt*26) sparks.burst('glow',arena.x+(Math.random()-.5)*7,arena.y+pose.v.lift+Math.random()*9,arena.z+(Math.random()-.5)*7,1,{color:tide,blend:0xffffff,speed:.5,size:.7,life:1.6})
      if(t<6) once(1,t,1.8,()=>{sparks.ring(arena.x,arena.z,14,0xbff6ff,1.2);spray(arena.x,arena.z,.8)})
      once(2,t,3.9,()=>{c.say(lines.wake);pose.to({nod:.05},1.4)})
      once(3,t,6.2,()=>{pose.set({spin:0});pose.to({flap:.55,sweep:-.2,hx:2.6,hy:8.4,hz:1.6,spread:.4},1.1,ease.back);sparks.ring(arena.x,arena.z,15,tide,2);for(let i=0;i<16;i++) spray(arena.x+sin(i*.4)*5,arena.z+cos(i*.4)*5,1)})
      once(4,t,8.5,()=>pose.to({flap:-.4,hx:.4,hy:7,hz:2.2,nod:.4,lift:.4,spread:0},.45))
      once(5,t,9,()=>{pose.to({flap:1,hx:2.5,hy:11,hz:.7,nod:-.3,flare:1.3,lift:1.8,spread:.5},.4,ease.out);choir(1.4);c.card();flood=.9})
      once(6,t,11,()=>{pose.rest(1.2);flood=.3;h.clear()})
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      if(open>0) open-=dt
      duelist.fight(dt)
      season(dt)
      block(player,pos.x,pos.z,1.5,arena.y+3.5)
      if(Math.random()<dt*(2+view.phase*2)) {
        const a=Math.random()*tau,r=Math.sqrt(Math.random())*22
        sparks.burst('glow',arena.x+sin(a)*r,arena.y+.2,arena.z+cos(a)*r,1,{color:tide,blend:view.phase>2?0xc79cff:0xffffff,speed:.2,up:1.6,size:.45,life:2.6,gravity:-.3})
      }
      // Tropfen vom Saum
      if(Math.random()<dt*14) {const a=Math.random()*tau;sparks.burst('shard',pos.x+sin(a)*2.8,arena.y+1.2+pose.v.lift,pos.z+cos(a)*2.8,1,{color:0xdafcff,shine:1,speed:.3,size:.26,life:.6,gravity:10})}
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0;open=0;beaming=0
        speed.set(0,0,0)
        bow=inward()
        focus.x=pos.x;focus.z=pos.z
        camera.reset()
        pose.rest(.3,'veil','eyes','halo')
        pose.to({lift:-.6,nod:.7,hx:.25,hy:7.4,hz:1.6,flap:-1,sweep:.9,lean:.12},.7,ease.out)
        flood=.95
      }
      const strong=1+(phase-1)*.25
      if(t>900) {
        pose.set(still)
        pose.set(phase===2?{veil:.001}:{veil:.001,eyes:1,halo:1})
        hide.heat.value=strong
        hide.season.value.copy(shade.copy(moods[phase-1]))
        flood=.35
        settle(0)
        duelist.next(phase===2?'heave':'beacon')
        return true
      }
      body.yaw+=turn(body.yaw,bow)*(1-exp(-dt*7))
      camera.play(t,phase===2?[
        {at:0,from:[5.5,4,12],to:[4.4,4.6,11],look:[0,6.4,0],lookTo:[0,6.8,0],fov:52,blend:.35},
        {at:1.8,from:[-9,2,14],to:[-11,3.4,17],look:[0,6.6,0],lookTo:[0,7.6,0],fov:56}
      ]:[
        {at:0,from:[1.7,8,8],to:[.5,8.4,5.6],look:[0,8.9,.3],lookTo:[0,9.3,.3],fov:42,blend:.35},
        {at:2.1,from:[1,2.4,16],to:[.4,3.6,19],look:[0,7,0],lookTo:[0,8.4,0],fov:56}
      ],4.3,bow)
      hide.heat.value=strong+1.3*smooth(t,.7,1.9)*(1-smooth(t,3.3,4.2))
      once(0,t,.45,()=>c.say(phase===2?lines.flood:lines.storm))
      if(phase===3) once(1,t,1.35,()=>pose.to({eyes:1.35,nod:.1},.18,ease.back))
      else once(1,t,1.35,()=>{})
      if(t>1.4) season(dt*2.6)
      once(2,t,2.05,()=>{
        pose.to({lift:1.9,flap:1.05,sweep:-.3,hx:2.7,hy:10.6,hz:.9,nod:-.2,flare:1.4,spread:.7,lean:-.08},.38,ease.out)
        choir(1.5)
        if(phase===2) {
          // Der helle Überwurf reißt ab.
          pose.to({veil:.001},.16)
          for(let i=0;i<10;i++) {const a=i*tau/10;sparks.burst('leaf',pos.x+sin(a)*1.6,pos.y+4.5,pos.z+cos(a)*1.6,8,{color:0xffffff,blend:rose,speed:7,up:3,size:.9,life:2.8,gravity:1.6,drag:1.4})}
        } else {
          pose.to({eyes:1},.6)
          rig.at('halo',at)
          sparks.burst('shard',at.x,at.y,at.z,46,{color:0xffe2a0,blend:0xc79cff,speed:12,up:3,size:.7,life:1.3,gravity:6})
        }
      })
      once(3,t,3.5,()=>{pose.rest(.8,'veil','eyes','halo');flood=.35})
      settle(dt)
      if(t<4.3) return false
      duelist.next(phase===2?'heave':'beacon')
      return true
    },
    outro(t,dt) {
      if(t<=dt || cue===99) {
        cue=0
        camera.reset()
        bow=body.yaw=inward()
        beaming=0
        focus.x=pos.x;focus.z=pos.z
        flood=.6
      }
      if(t>900) return true
      camera.play(t,[
        {at:0,from:[4.4,3,14],to:[3,3.8,11.6],look:[0,6.2,.6],lookTo:[0,6.2,.6],fov:50},
        {at:4.2,from:[-2.6,7.4,8.4],to:[-1.6,7.6,6.8],look:[0,7.3,.4],lookTo:[0,7.7,.4],fov:42},
        {at:8.4,from:[1,2,17],to:[0,3.6,24],look:[0,6,0],lookTo:[0,10,0],fov:54}
      ],13,bow)
      rig.at('heart',at)
      once(0,t,.15,()=>{
        sparks.ring(at.x,at.z,12,0xeafff4,3.4,at.y)
        sparks.burst('shard',at.x,at.y,at.z,60,{color:0xd8fff0,blend:tide,speed:15,size:.6,life:1.1,gravity:2})
        pose.to({hx:1.1,hy:7.9,hz:2.2,nod:.35,spread:.8,lift:-2.1},1.8)
      })
      if(t>1.4 && t<4.2) {
        // Er lässt ihn los, statt ihn herzugeben.
        pose.v.heart=1-smooth(t,1.4,1.7)
        sparks.burst('glow',at.x+sin(bow)*(t-1.4)*.5,at.y+smooth(t,1.4,4.2)*3,at.z+cos(bow)*(t-1.4)*.5,1,{color:0xd8fff0,speed:.4,size:1.6,life:.5})
      }
      if(t>2) {shade.lerp(moods[0],1-exp(-dt*1.3));hide.season.value.copy(shade);water.tone.value.lerp(seas[0],1-exp(-dt*1.5))}
      if(t>2.4) pose.v.eyes=max(.001,pose.v.eyes-dt*.9)
      hide.heat.value=.3+.7*smooth(t,3,5.5)
      stage.mood.dark=.25*(1-smooth(t,2,6))
      once(1,t,4.3,()=>{c.say(lines.free);pose.to({nod:.05,hx:.35,hy:7.3,hz:1.9},1.8)})
      once(2,t,7.5,()=>c.say(lines.nami,'Nami'))
      once(3,t,8.5,()=>{pose.to({lift:7,flap:.5,spread:.1,lash:0,nod:-.2,hx:2.4,hy:9.4,hz:1.2},4.4,ease.soft);pose.to({spin:PI},4.6,ease.soft);flood=0;sparks.ring(pos.x,pos.z,18,0xbff6ff,2)})
      const fade=smooth(t,9.6,12.6)
      hide.gone.value=fade*1.02
      hide.edge.value.set(0xd8fbff)
      if(fade>0 && fade<1) for(let i=0;i<2;i++) sparks.burst('shard',pos.x+(Math.random()-.5)*8,pos.y+1+Math.random()*10,pos.z+(Math.random()-.5)*4,1,{color:0xeaffff,blend:tide,speed:.6,size:.4,life:1.6,gravity:7})
      settle(dt)
      return t>=13
    },
    dispose() {
      c.scene.remove(water.mesh,beam)
      water.mesh.geometry.dispose();(water.mesh.material as T.Material).dispose()
      beam.geometry.dispose()
      rig.dispose()
    }
  }
}

import * as T from 'three/webgpu'
import { type Defence, stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait, walker } from './shared-duel'
import { grain, Sculpt, skin, type Rig } from './shared-sculpt'

const {sin,cos,PI,exp,hypot,abs,min,max,floor}=Math
const volt=0xb9a8ff,flash=0xf1ebff,gold=0xd8a040,lack=0x17131f,hidePale=0x8a7fc4,hideDark=0x2c2454,crimson=0xa3202c,cream=0xf4e6c8,iron=0x3b3a4a,ember=0xffa040
const drums=8,wreathAt:Point=[0,8.1,-1.75],wide=3.75

/** Kantiger Querschnitt für Hammer und Amboss. */
const square=(a:number)=>min(1.32,1/max(abs(cos(a)),abs(sin(a))))
/** Trommelfell: voller Mond, Ring, roter Rand. Bewusst ohne Wirbel, die von fern wie ein Hakenkreuz wirken. */
const drumhead=(x:number,y:number,r:number)=>{
  const d=hypot(x,y)/r,moon=1-smooth(d,.27,.32),ring=smooth(d,.46,.5)*(1-smooth(d,.57,.61))
  return paint(paint(cream,0x4a3aa0,max(moon,ring)),crimson,smooth(d,.76,.8)*(1-smooth(d,.9,.94)))
}
function drum(s:Sculpt,at:Point,r:number,bones:string) {
  const [x,y,z]=at
  s.tube([[x,y,z-.62],[x,y,z-.55],[x,y,z-.28],[x,y,z],[x,y,z+.28],[x,y,z+.5],[x,y,z+.55]],[r*.2,r*.86,r*1.08,r*1.14,r*1.08,r*.94,r*.2],{bones,sides:22,per:2,up:[0,1,0],color:(t,a)=>paint(paint(0x7a1c22,0xc23a30,.5+.5*sin(a*11)),gold,smooth(abs(t-.5),.27,.3)*.9)})
  s.ball([x,y,z+.56],[r*.93,.1,r*.93],{bones,turn:[PI/2,0,0],detail:16,color:(t,b,u,v)=>drumhead(u-x,v-y,r*.93),glow:t=>.12})
  for(let i=0;i<11;i++) {const a=i*tau/11;s.ball([x+sin(a)*r*.98,y+cos(a)*r*.98,z+.5],.075,{bones,color:0xffe0a0,detail:4})}
}

/** Vierarmiger Donner-Oni: Schmied mit Trommelkranz, Hammer und Amboss. */
export function raidenModel(parent:T.Object3D):Rig {
  const s=new Sculpt(),rng=random(88)
  s.bone('body',null,[0,4.5,0]).bone('chest','body',[0,6.2,.05]).bone('neck','chest',[0,8.25,.25]).bone('head','neck',[0,8.85,.5]).bone('menpo','head',[0,8.9,1])
    .bone('wreath','chest',wreathAt).bone('anvil',null,[0,4.6,2.6])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.bone(`thigh${k}`,'body',[q*.95,4.3,0]).bone(`shin${k}`,`thigh${k}`,[q*1.3,2.45,.6]).bone(`foot${k}`,`shin${k}`,[q*1.4,.5,.05])
      .bone(`arm${k}`,'chest',[q*1.95,7.65,.1]).bone(`fore${k}`,`arm${k}`,[q*3,5.6,.2]).bone(`hand${k}`,`fore${k}`,[q*3,3.5,1])
      .bone(`low${k}`,'chest',[q*1.6,6.45,.35]).bone(`wrist${k}`,`low${k}`,[q*2.35,4.9,.7]).bone(`palm${k}`,`wrist${k}`,[q*1.5,4.35,2.1])
      .bone(`plate${k}`,`arm${k}`,[q*2,7.95,.05])
  }
  for(let i=0;i<drums;i++) {const a=(i+.5)*tau/drums;s.bone(`drum${i}`,'wreath',[sin(a)*wide,wreathAt[1]+cos(a)*wide,wreathAt[2]])}
  // Haut mit Blitznarben: gezackte Stränge, die leuchten
  const flesh=(t:number,a:number,x:number,y:number,z:number)=>paint(hideDark,hidePale,.22+.6*grain(x*1.3,y*1.3,z*1.3)+.22*smooth(cos(a),-.2,1))
  const scar=(path:readonly Point[],w:number,bones:string|readonly string[])=>s.tube(path,path.map((_,i)=>w*(1-.75*i/(path.length-1))),{bones,sides:5,per:2,color:flash,glow:1.5})
  // Rumpf mit Bauch, Brust und Schulterbergen
  const trunk=(t:number,a:number)=>1+.05*cos(a*2)+.09*smooth(t,.55,.72)*(1-smooth(t,.86,.97))*exp(-(((abs(a>PI?a-tau:a)-.42)/.32)**2))-.05*exp(-(((a>PI?a-tau:a)/.07)**2))*smooth(t,.25,.4)-.03*max(0,cos(t*44))*smooth(cos(a),.5,.9)*(1-smooth(t,.45,.6))
  s.tube([[0,3.85,0],[0,4.5,.08],[0,5.4,.14],[0,6.3,.1],[0,7.2,.08],[0,7.9,.05],[0,8.35,.15]],[1.05,1.42,1.36,1.42,1.62,1.35,.7],{bones:['body','chest'],sides:40,per:7,up:[0,0,1],wide:1.24,form:trunk,color:flesh})
  s.tube([[0,8,.12],[0,8.5,.3],[0,8.9,.45]],[.82,.64,.6],{bones:['chest','neck','head'],sides:18,per:5,color:flesh})
  // Splitter im Brustbein, eingeschmiedet
  s.ball([0,7.2,1.62],[.42,.62,.2],{bones:'chest',color:iron,detail:10})
  s.shard([0,6.62,1.84],[0,7.82,1.8],.25,{bones:'chest',color:0xbfffe6,glow:2.8,sides:6,waist:.5})
  for(let i=0;i<8;i++) {const a=i*tau/8+.39;s.tube([[sin(a)*.28,7.2+cos(a)*.42,1.8],[sin(a)*.5,7.2+cos(a)*.7,1.7],[sin(a+.25)*.75,7.2+cos(a+.25)*1,1.48]],[.06,.05,.01],{bones:'chest',sides:6,per:3,color:ember,glow:1})}
  // Gebetskette aus Donnersteinen
  for(let i=0;i<21;i++) {const a=(i/20-.5)*4.4,big=i===10;s.ball([sin(a)*1.5,8.2-.36*cos(a),.22+cos(a)*1.5],big?.3:.21,{bones:'chest',color:i%4===2?gold:0x33206a,glow:i%4===0?.4:0,detail:6})}
  // Gürtel: Kranzseil mit Papierstreifen, davor die Schmiedeschürze
  s.tube(Array.from({length:19},(_,i):Point=>{const a=i*tau/18;return [sin(a)*1.72,4.55+.07*cos(a),.08+cos(a)*1.42]}),.29,{bones:'body',sides:12,per:7,color:(t,a)=>paint(0xf6e8c0,0xa88346,.5+.5*cos(a*3-t*170)),form:(t,a)=>1+.2*cos(a*3-t*170)})
  for(let i=0;i<9;i++) {
    const a=PI/2+.25+i*(PI-.5)/8+PI*.0,b=a+PI*.0,x=sin(b)*1.85,z=.08+cos(b)*1.55
    for(let j=0;j<3;j++) s.blade([x+(j%2?.12:-.12),4.35-j*.36,z],[x+(j%2?-.14:.14),3.9-j*.36,z],.38,{bones:'body',color:0xfffcf2,flutter:.03+j*.05,face:[sin(b),0,cos(b)],bend:0,rows:2,point:.5})
  }
  for(let i=0;i<5;i++) {
    const u=(i-2)/2,x=u*.95
    s.blade([x,4.6,1.5-.16*u*u],[x*1.3,1.75+.25*abs(u),1.95-.2*u*u],.86,{bones:'body',color:(t,c,X,y,z)=>c?paint(gold,0x6d4426,.35):paint(paint(0x3a2418,0x7a4f30,grain(X*3,y*3,z*3)),0x1a1014,smooth(t,.6,1)*.6),flutter:t=>t*t*.09,face:[u*.3,0,1],bend:.05,rows:9,point:.86})
  }
  s.blade([0,4.55,1.7],[0,2.5,2.08],.62,{bones:'body',color:(t,c)=>c?gold:paint(crimson,0x5a1018,t),flutter:t=>t*t*.09,face:[0,0,1],rows:7,point:.85})
  s.ball([0,4.6,1.72],[.42,.16,.42],{bones:'body',turn:[PI/2,0,0],detail:10,color:(t,b,x,y)=>drumhead(x,y-4.6,.42)})
  for(const q of [-1,1]) for(let i=0;i<6;i++) {const a=q*(.95+i*.32);s.blade([sin(a)*1.6,4.55,.05+cos(a)*1.35],[sin(a)*2.15,2.7-(i%2)*.3,.05+cos(a)*1.75],.92,{bones:['body',`thigh${q<0?'L':'R'}`],color:(t,c)=>c?gold:paint(0x2a1f5c,0x6a56c8,t),flutter:t=>t*t*.1,face:[sin(a),0,cos(a)],rows:7,point:.82,bend:.08})}
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    // Beine: weite Hose, Schienen, Klauen
    s.tube([[q*.75,4.6,0],[q*1.1,3.7,.2],[q*1.32,2.7,.5],[q*1.36,2,.5],[q*1.38,1.55,.35]],[1.02,1.12,1,.9,.5],{bones:[`thigh${k}`,`shin${k}`],sides:26,per:7,form:(t,a)=>1+.07*sin(a*9+t*4)*smooth(t,.1,.5),
      color:(t,a,x,y,z)=>{const zig=abs(((a*8/tau)%1)*2-1)*.28,d=abs(((y+zig)*1.15)%1-.5);return paint(paint(0x1b1638,0x3a2f7c,.5+.5*sin(a*9+t*4)),gold,(1-smooth(d,.05,.1))*.85)}})
    s.tube([[q*1.36,2.1,.42],[q*1.4,1.3,.25],[q*1.4,.55,.05]],[.6,.5,.42],{bones:[`shin${k}`,`foot${k}`],sides:18,per:6,color:flesh})
    for(let i=-1;i<2;i++) s.blade([q*1.4+i*.3,.75,.62-.08*abs(i)],[q*1.38+i*.33,2.35-.2*abs(i),.98-.12*abs(i)],.42,{bones:`shin${k}`,color:(t,c)=>c?gold:paint(iron,0x6d6a88,t),face:[i*.4,0,1],bend:.1,rows:6,point:.6})
    s.ball([q*1.42,.36,.42],[.56,.42,.86],{bones:`foot${k}`,color:(t,b,x,y,z)=>paint(hideDark,hidePale,.3+.6*grain(x*2,y*2,z*2)),detail:12,form:(x,y)=>y<-.6?.86:1})
    for(let i=0;i<4;i++) {const x=q*1.42+(i-1.5)*.29;s.tube([[x,.36,.95],[x*1.02,.3,1.35],[x*1.03,.2,1.55]],[.2,.18,.12],{bones:`foot${k}`,sides:9,per:3,color:hidePale});s.shard([x*1.03,.24,1.5],[x*1.05,.06,1.95],.1,{bones:`foot${k}`,color:t=>paint(0x2a2030,cream,t),sides:6})}
    s.shard([q*1.44,.3,-.2],[q*1.46,.1,-.75],.12,{bones:`foot${k}`,color:cream,sides:6})
    // Obere Arme
    s.ball([q*2.02,7.55,.08],[.92,.88,.86],{bones:['chest',`arm${k}`],color:(t,b,x,y,z)=>paint(hideDark,hidePale,.35+.6*grain(x*1.3,y*1.3,z*1.3)),detail:11})
    s.tube([[q*2,7.5,.1],[q*2.5,6.6,.15],[q*2.95,5.65,.2],[q*3,4.7,.55],[q*3,3.75,.92]],[.8,.82,.58,.7,.4],{bones:[`arm${k}`,`fore${k}`,`hand${k}`],sides:24,per:8,color:flesh,form:(t,a)=>1+.06*cos(a*2+1)})
    for(let i=0;i<7;i++) {const a=i*tau/7;s.blade([q*3+sin(a)*.5,3.95+cos(a)*.2,.86+cos(a)*.42],[q*3+sin(a)*.8,5.35,.3+cos(a)*.78],.52,{bones:`fore${k}`,color:(t,c)=>c?gold:paint(lack,0x3a2f7c,t),face:[sin(a),0,cos(a)],bend:.08,rows:5,point:.6})}
    s.tube([[q*3,3.92,.86],[q*3,3.7,.95]],.5,{bones:`fore${k}`,sides:18,per:2,color:gold})
    s.ball([q*3,3.4,1.02],[.44,.42,.46],{bones:`hand${k}`,color:hidePale,detail:10})
    for(let i=0;i<4;i++) {const y=3.62-i*.18;s.tube([[q*3.3,y,1.1],[q*3.32,y,1.5],[q*3,y,1.62],[q*2.72,y,1.42]],[.13,.14,.13,.1],{bones:`hand${k}`,sides:9,per:4,color:t=>paint(hidePale,hideDark,t*.5)})}
    s.tube([[q*2.75,3.75,1.15],[q*2.75,3.86,1.5],[q*2.98,3.86,1.68]],[.13,.13,.09],{bones:`hand${k}`,sides:8,per:4,color:hidePale})
    // Schulterplatten in Lamellen
    for(let row=0;row<4;row++) for(let i=0;i<5;i++) {
      const u=(i-2)*.5,th=.3+row*.37,on=(g:number,l:number):Point=>[q*(2.02+l*sin(g)*cos(u)),7.55+l*cos(g)*(.7+.3*cos(u)),.08+sin(u)*l]
      s.blade(on(th,1),on(th+.72,1.2),.7,{bones:`plate${k}`,color:(t,c)=>c?gold:paint(row%2?0x3a2f7c:lack,crimson,smooth(t,.72,.9)),face:[q,.35,sin(u)*.5],bend:.08,rows:4,point:.7})
    }
    s.tube([[q*1.5,8.45,-.95],[q*2.25,8.6,-.4],[q*2.4,8.62,.05],[q*2.25,8.6,.5],[q*1.5,8.45,1.05]],[.03,.14,.17,.14,.03],{bones:`plate${k}`,sides:9,per:5,color:gold})
    // Narben laufen vom Hals über Brust und Arm bis zur Faust, eine zweite über den Rücken
    scar([[q*.75,8,1.02],[q*1.25,7.75,1.34],[q*1.1,7.35,1.62],[q*1.62,7.15,1.36],[q*1.4,6.7,1.55],[q*1.72,6.35,1.12]],.075,'chest')
    scar([[q*2.55,7.95,.55],[q*2.95,7.35,.52],[q*2.72,6.95,.86],[q*3.2,6.4,.62],[q*3,6.05,.82]],.085,`arm${k}`)
    scar([[q*3.05,5.5,.8],[q*3.55,5.1,.75],[q*3.2,4.75,1.18],[q*3.6,4.3,1.02],[q*3.35,3.9,1.36]],.075,`fore${k}`)
    scar([[q*.5,8.1,-.85],[q*1.05,7.5,-1.38],[q*.6,7,-1.5],[q*1.2,6.35,-1.3],[q*.75,5.7,-1.34],[q*1.1,5.1,-1.22]],.08,['body','chest'])
    // Untere Arme: schmaler, sie tragen
    s.tube([[q*1.4,6.6,.25],[q*1.95,5.8,.5],[q*2.33,4.95,.7],[q*2.05,4.65,1.35],[q*1.58,4.4,2]],[.6,.6,.44,.5,.31],{bones:[`low${k}`,`wrist${k}`,`palm${k}`],sides:20,per:7,color:flesh})
    s.tube([[q*1.72,4.46,1.82],[q*1.58,4.4,2]],.38,{bones:`wrist${k}`,sides:16,per:2,color:gold})
    s.ball([q*1.45,4.35,2.18],[.24,.32,.36],{bones:`palm${k}`,color:hidePale,detail:9})
    for(let i=0;i<4;i++) {const z=2+i*.17;s.tube([[q*1.42,4.1,z],[q*1.2,3.95,z+.06],[q*.95,4,z+.08]],[.1,.1,.07],{bones:`palm${k}`,sides:8,per:3,color:hidePale})}
  }
  // Kopf: breites Oni-Gesicht, schwere Brauen, Goldhörner, Sturmhaar
  const oni=(t:number,b:number,x:number,y:number,z:number)=>{
    const v=y-9.3,war=(1-smooth(abs(abs(x)-(.28+.2*v)),.035,.075))*smooth(z,.8,1)*(1-smooth(v,.1,.2))*smooth(v,-.5,-.4)
    return paint(paint(paint(hideDark,hidePale,.45+.5*grain(x*2,y*2,z*2)),0x241a48,smooth(-abs(v-.17)-abs(abs(x)-.33)*.6,-.2,-.05)*.8),crimson,war)
  }
  s.ball([0,9.3,.6],[.8,.92,.82],{bones:'head',color:oni,detail:30,form:(x,y,z)=>{
    const f=smooth(z,0,.6),brow=exp(-(((y-.3)/.13)**2))*f*(.12+.1*exp(-(((abs(x)-.32)/.2)**2))),eye=exp(-(((abs(x)-.4)/.17)**2)-(((y-.1)/.11)**2))*f
    const nose=exp(-((x/.17)**2)-(((y+.16)/.17)**2))*f,cheek=exp(-(((abs(x)-.5)/.18)**2)-(((y+.2)/.14)**2))*f,jaw=smooth(-y,.4,.8)*smooth(abs(x),.2,.6)
    return 1+brow-.12*eye+.34*nose+.13*cheek+.12*jaw
  }})
  for(const q of [-1,1]) {
    s.ball([q*.33,9.4,1.25],[.17,.1,.12],{bones:'head',color:0x0a0612,detail:9,turn:[0,q*.35,-q*.28]})
    s.ball([q*.34,9.4,1.31],[.125,.062,.09],{bones:'head',color:0xfff2a8,glow:3.4,detail:9,turn:[0,q*.35,-q*.28]})
    // Brauen wie Wolkenbänke
    for(let i=0;i<8;i++) {const u=i/7;s.blade([q*(.1+u*.5),9.55+u*.1,1.48-u*.32],[q*(.32+u*.95),9.78+u*.35+.1*sin(i*2.4),1.42-u*.6],.2,{bones:'head',color:t=>paint(0xd6ccff,0xffffff,t),glow:t=>t*.3,flutter:t=>t*t*.04,face:[0,.4,1],rows:4,bend:.2})}
    s.tube([[q*.42,9.95,.75],[q*.78,10.45,.85],[q*1.18,10.95,.65],[q*1.3,11.55,.45],[q*1.08,12.15,.55]],[.27,.25,.2,.13,.012],{bones:'head',sides:16,per:12,color:(t,a)=>paint(paint(0x3a2a20,gold,smooth(t,.05,.45)),0xfff4c8,smooth(t,.6,1)),glow:t=>smooth(t,.75,1)*.8,form:t=>1+.09*sin(t*62)*(1-t)})
    s.blade([q*.72,9.3,.55],[q*1.5,9.62,.1],.4,{bones:'head',color:(t,c)=>c?hidePale:0x6a3a66,face:[0,.2,1],bend:.2,rows:6});s.tube(Array.from({length:9},(_,i):Point=>{const a=i*tau/8;return [q*.98+sin(a)*.13,9.12+cos(a)*.15,.42]}),.03,{bones:'head',sides:6,per:3,color:gold})
    // Hauer
    s.tube([[q*.27,8.78,1.32],[q*.34,8.95,1.45],[q*.36,9.2,1.46]],[.085,.07,.01],{bones:'head',sides:8,per:5,color:t=>paint(0xe0cc98,0xffffff,t)})
  }
  // Mund, der erst zu sehen ist, wenn die Halbmaske fällt
  s.tube([[-.36,8.86,1.18],[-.15,8.8,1.36],[.15,8.8,1.36],[.36,8.86,1.18]],[.03,.075,.075,.03],{bones:'head',sides:8,per:5,color:0x2a0c18})
  for(let i=0;i<8;i++) s.shard([(i-3.5)*.075,8.86,1.36-abs(i-3.5)*.02],[(i-3.5)*.075,8.76,1.39-abs(i-3.5)*.02],.035,{bones:'head',color:0xfffbea,sides:4})
  // Halbmaske aus Lack mit Goldzähnen
  for(let i=0;i<7;i++) {
    const a=(i-3)*.36
    s.blade([sin(a)*.86,9.08+.1*abs(i-3)*.5,.52+cos(a)*.98],[sin(a)*.6,8.3+.04*abs(i-3),.6+cos(a)*.78],.46,{bones:'menpo',color:(t,c)=>c?0x6a4a34:paint(0x2a2038,lack,t),face:[sin(a),0,cos(a)],bend:.18,rows:7,point:.4})
  }
  s.tube(Array.from({length:9},(_,i):Point=>{const a=(i-4)*.32;return [sin(a)*.93,9.1+.16*abs(sin(a)),.52+cos(a)*1.02]}),[.02,.05,.06,.06,.07,.06,.06,.05,.02],{bones:'menpo',sides:8,per:4,color:gold})
  for(let i=0;i<6;i++) {const a=(i-2.5)*.17,up=i%2;s.shard([sin(a)*.95,8.72,.54+cos(a)*1.02],[sin(a)*.98,up?8.98:8.5,.6+cos(a)*1.06],.055,{bones:'menpo',color:0xffe2a0,sides:5})}
  // Haar wie eine Gewitterwolke, Bart in Strähnen
  for(let i=0;i<130;i++) {
    const a=(rng()-.5)*4.6+PI,h=rng(),r=.72,x=sin(a)*r,z=.5+cos(a)*r,y=9.05+h*1.05,l=.9+rng()*1.3+h*.5,out=.5+rng()*.5
    s.blade([x*.9,y,z],[x*.9+sin(a)*l*out,y+l*(h*.95-.35),z+cos(a)*l*out-.2],.26+rng()*.18,{bones:'head',color:t=>paint(paint(0x6a5cc0,0xc8bcff,rng()*.6+h*.3),0xffffff,t*.9),glow:t=>t*t*.45,flutter:t=>.01+t*t*.16,face:[sin(a)*.3,1,cos(a)*.3],rows:5,bend:.18})
  }
  for(let i=0;i<22;i++) {const u=(i/21-.5)*2,l=1+.75*(1-u*u)+rng()*.3;s.blade([u*.52,8.55+.18*u*u,1.18-.35*u*u],[u*.75,8.5-l,1.45-.2*u*u+rng()*.2],.24,{bones:'head',color:t=>paint(0x9d8fe0,0xffffff,t),glow:t=>t*t*.25,flutter:t=>t*t*.13,face:[u*.3,0,1],rows:6,bend:.12})}
  // Trommelkranz mit Wolkenrollen
  const [,wy,wz]=wreathAt
  for(const [r,w,c] of [[wide,.13,gold],[wide-.42,.05,volt],[wide+.42,.05,volt]] as const) s.tube(Array.from({length:49},(_,i):Point=>{const a=i*tau/48;return [sin(a)*r,wy+cos(a)*r,wz-.1]}),w,{bones:'wreath',sides:7,per:2,color:c,up:[0,0,1],glow:c===volt?.9:0})
  for(let i=0;i<6;i++) {const a=i*tau/6+.5;s.tube([[sin(a)*.5,wy-.3+cos(a)*.5,-1.2],[sin(a)*wide*.6,wy+cos(a)*wide*.6,wz-.05],[sin(a)*wide,wy+cos(a)*wide,wz-.1]],[.16,.11,.09],{bones:'wreath',sides:8,per:3,color:iron})}
  for(let i=0;i<drums;i++) {
    const a=(i+.5)*tau/drums,b=i*tau/drums
    drum(s,[sin(a)*wide,wy+cos(a)*wide,wz],.78,`drum${i}`)
    const cx=sin(b)*(wide+.1),cy=wy+cos(b)*(wide+.1)
    for(const q of [-1,1]) s.tube(Array.from({length:10},(_,j):Point=>{const u=j/9,g=b+q*(.06+u*4.6),r=.52*(1-u*.78);return [cx+sin(b)*.25+sin(g)*r,cy+cos(b)*.25+cos(g)*r,wz+.05+u*.12]}),[.05,.13,.16,.16,.15,.14,.12,.1,.07,.03],{bones:'wreath',sides:9,per:4,color:t=>paint(0x7566d8,0xffffff,t),glow:.22,up:[0,0,1]})
  }
  // Hammer in der rechten Hand, Griff nach oben
  s.tube([[3,2.3,1.42],[3,3.5,1.42],[3,5,1.42],[3,6.6,1.42]],[.13,.12,.12,.15],{bones:'handR',sides:12,per:12,color:(t,a)=>paint(0x3a1d18,crimson,.5+.5*sin(a*2+t*70)),form:(t,a)=>1+.08*sin(a*2+t*70)})
  s.ball([3,2.2,1.42],[.2,.24,.2],{bones:'handR',color:gold,detail:8})
  const block1=(z0:number,z1:number,r:number,c:number,glow=0)=>s.tube([[3,6.75,z0],[3,6.75,(z0+z1)/2],[3,6.75,z1]],r,{bones:'handR',sides:24,per:5,up:[0,1,0],form:(t,a)=>square(a)*(1-.1*smooth(abs(t-.5),.42,.5)),color:(t,a,x,y,z)=>paint(paint(c,0x8582a4,smooth(grain(x*4,y*4,z*4),.5,.9)*.35),flash,glow?smooth(sin(a*2+t*8),.8,.95):0),glow:glow?(t,a)=>glow*smooth(sin(a*2+t*8),.8,.95):0})
  block1(.25,2.6,.6,0x2c2b3a,1.6);block1(-.05,.35,.72,0x55536c);block1(2.5,2.95,.72,0x55536c);block1(.5,.68,.68,gold);block1(2.18,2.36,.68,gold)
  for(const x of [2.32,3.68]) s.ball([x,6.75,1.42],[.42,.06,.42],{bones:'handR',turn:[0,0,PI/2],detail:14,color:(t,b,X,y,z)=>drumhead(z-1.42,y-6.75,.42),glow:.3})
  // Schlegel links
  s.tube([[-3,2.4,1.42],[-3,3.4,1.42],[-3,5.4,1.42]],[.1,.11,.17],{bones:'handL',sides:12,per:6,color:t=>paint(0x7a2a1c,0xe0a060,t)})
  s.ball([-3,5.5,1.42],[.23,.3,.23],{bones:'handL',color:crimson,detail:9});s.tube([[-3,5.18,1.42],[-3,5.28,1.42]],.22,{bones:'handL',sides:14,per:2,color:gold})
  // Amboss: glühende Bahn, Horn nach links
  const stock=(a:Point,b:Point,r:number[],c:number,o:{wide?:number,glow?:number}={})=>s.tube([a,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],b],r,{bones:'anvil',sides:24,per:6,up:[0,0,1],form:(t,k)=>square(k),wide:o.wide??1,color:(t,k,x,y,z)=>paint(c,0x77749a,smooth(grain(x*4,y*4,z*4),.5,.9)*.6),glow:o.glow??0})
  stock([0,3.75,2.6],[0,4.15,2.6],[.78,.7,.5],0x2c2b3a,{wide:1.35})
  stock([0,4.1,2.6],[0,4.7,2.6],[.46,.4,.5],0x3a394c,{wide:1.3})
  s.tube([[-.9,5,2.6],[0,5,2.6],[1.25,5,2.6]],.46,{bones:'anvil',sides:24,per:6,up:[0,1,0],form:(t,a)=>square(a),color:(t,a,x,y,z)=>paint(paint(0x34334a,0x77749a,grain(x*4,y*4,z*4)*.7),ember,smooth(cos(a),.75,.95)*.8),glow:(t,a)=>1.3*smooth(cos(a),.78,.95)})
  s.tube([[-.85,5.08,2.6],[-1.5,5.12,2.6],[-2.15,5.3,2.6]],[.44,.3,.02],{bones:'anvil',sides:18,per:7,color:0x5a5878})
  s.tube(Array.from({length:21},(_,i):Point=>{const a=i*tau/20;return [sin(a)*.62,4.42,2.6+cos(a)*.52]}),.09,{bones:'anvil',sides:8,per:4,color:(t,a)=>paint(0xf6e8c0,0xa88346,.5+.5*cos(a*2-t*120))})
  return s.rig(parent,skin({scale:.36,relief:.34,rim:0xc9bcff,rimPower:2.7,gloss:.08,shine:44,contrast:.6}))
}

type Reins='drop'|'pitch'|'twist'|'nod'|'look'|'air'|'fold'|'ax'|'ay'|'az'|'ap'|'ar'|'bx'|'by'|'bz'|'bp'|'set'|'grip'|'plate'|'mask'|'shiver'|'spread'
const still:Record<Reins,number>={drop:.25,pitch:.06,twist:0,nod:.05,look:0,air:0,fold:0,ax:3.1,ay:5.3,az:1.5,ap:-.5,ar:-.42,bx:3.2,by:4.9,bz:1.5,bp:.35,set:0,grip:1,plate:1,mask:1,shiver:0,spread:0}

/** Schwerer Gang, vier Arme mit eigenen Zielen; der Kranz dreht sich von selbst. */
export function raidenBody(parent:T.Object3D,ground:number,land:(x:number,z:number,speed:number)=>void) {
  const rig=raidenModel(parent),{root}=rig,pose=rein(still)
  const steps=walker([{name:'L',x:-1.5,z:.1,group:0},{name:'R',x:1.5,z:.1,group:1}],{stride:2.5,lift:.95,time:.44,land})
  const goal=new T.Vector3(),free=new T.Vector3(),inverse=new T.Matrix4(),angle=new T.Euler(0,0,0,'YXZ'),q=new T.Quaternion(),before=new T.Vector3()
  const beats=new Float32Array(drums),anvil=new T.Vector3()
  let yaw=0,breath=0,lag=0,wheel=0,pace=0,flying=0
  root.position.y=ground
  return {rig,root,pose,steps,anvil,
    /** Trommel i schlagen: sie springt vor und leuchtet. */
    drum(i:number) {beats[((i%drums)+drums)%drums]=1},
    /** Amboss losgelassen: Lage im Modellraum, 0 = in den Händen. */
    fly(k:number) {flying=k},
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*1.6),slow=sin(breath*.7)
      root.rotation.y=yaw
      if(dt>0) pace=mix(pace,min(20,before.distanceTo(root.position)/dt),1-exp(-dt*6))
      before.copy(root.position)
      steps.update(root.position,yaw,dt)
      rig.reset()
      const left=steps.feet[0],right=steps.feet[1],swing=(left.u<1?sin(PI*left.u):0)-(right.u<1?sin(PI*right.u):0),step=abs(swing)
      const body=rig.get('body'),chest=rig.get('chest')
      body.position.y+=-v.drop-v.fold*2+v.air+.05*air+step*.12
      body.position.z-=v.pitch*.7
      body.rotation.set(v.pitch*.45,v.twist*.35+swing*.06,swing*.05)
      chest.rotation.set(v.pitch*.55+.025*air+v.shiver*.02*sin(breath*51),v.twist*.65-swing*.08,-swing*.04+.012*slow)
      lag=mix(lag,v.twist,1-exp(-dt*9))
      rig.get('neck').rotation.set(v.nod*.4-v.pitch*.4,v.look*.4-lag*.25,0)
      rig.get('head').rotation.set(v.nod*.6-v.pitch*.35-.03*air,v.look*.6-lag*.3,.04*slow+v.shiver*.03*sin(breath*43))
      rig.get('menpo').scale.setScalar(max(.001,v.mask))
      wheel+=dt*.05*(1+v.spread*9)
      const wreath=rig.get('wreath')
      wreath.rotation.set(-.05-v.pitch*.2,0,wheel+.03*slow)
      wreath.scale.setScalar(1+.12*v.spread)
      wreath.position.y+=.06*sin(breath*1.6-.8)
      for(let i=0;i<drums;i++) {
        const b=beats[i]
        beats[i]=max(0,b-dt*3.4)
        const d=rig.get(`drum${i}`)
        // Das Fell bleibt aufrecht, auch wenn der Kranz läuft.
        d.rotation.z=-wheel
        d.scale.setScalar(1+.3*b*b)
        d.position.z+=.7*b*b
      }
      root.updateMatrixWorld(true)
      inverse.copy(root.matrixWorld).invert()
      steps.feet.forEach((f,i)=>{
        const s=i?1:-1,k=i?'R':'L'
        goal.copy(f.at).applyMatrix4(inverse)
        if(v.fold>.001) goal.lerp(free.set(s*1.95,0,s<0?1.3:-.9),v.fold)
        const up=smooth(v.air,.05,1.2)
        if(up>0) goal.lerp(free.set(s*1.3,v.air+.35+(s<0?.5:0),s<0?1.1:-.8),up)
        goal.y+=.5
        rig.reach(`thigh${k}`,`shin${k}`,`foot${k}`,goal,[s*.35,.1,1],.35*up)
      })
      // Hände: Ziele drehen sich mit dem Oberkörper.
      const ts=sin(v.twist),tc=cos(v.twist)
      const put=(x:number,y:number,z:number)=>goal.set(x*tc+z*ts,y+v.air-v.fold*1.1+.05*air,z*tc-x*ts)
      put(v.ax,v.ay,v.az)
      rig.reach('armR','foreR','handR',goal,[.8,-.5,-.6])
      rig.orient(rig.get('handR'),q.setFromEuler(angle.set(v.ap,v.twist,v.ar)))
      put(-v.bx,v.by,v.bz)
      rig.reach('armL','foreL','handL',goal,[-.8,-.5,-.6])
      rig.orient(rig.get('handL'),q.setFromEuler(angle.set(v.bp,v.twist,.2)))
      // Der Amboss: getragen, abgestellt oder in der Luft
      const block1=rig.get('anvil')
      put(0,4.35-v.drop*.8,2.75)
      free.set(0,.86,4.7)
      goal.lerp(free,v.set)
      if(flying) goal.lerp(anvil,flying)
      block1.position.copy(goal)
      block1.rotation.set(0,v.twist*(1-v.set)*(1-flying),0)
      const ax=goal.x,ay=goal.y,az=goal.z,hold=v.grip*(1-v.set)
      for(const s of [-1,1]) {
        const k=s<0?'L':'R'
        put(s*(2.5+.2*air*.5),5-v.drop*.6,1.35+.3*sin(breath*1.6+s))
        free.set(ax+s*1.05*tc,ay-.1,az-s*1.05*ts)
        goal.lerp(free,hold)
        rig.reach(`low${k}`,`wrist${k}`,`palm${k}`,goal,[s*.9,-.6,-.4])
        rig.get(`plate${k}`).scale.setScalar(max(.001,v.plate))
        rig.get(`plate${k}`).rotation.z=s*.06*air+s*.1*step
      }
      void pace
      root.updateMatrixWorld(true)
      rig.hide.flash.value=max(0,rig.hide.flash.value-dt*5)
    }}
}

const lines={
  wake:'Ohne Wind kein Takt. Also schlage ich ihn selbst.',
  faster:'Du hörst zu. Gut. Dann schneller!',
  storm:'Der Himmel schuldet mir noch einen Schlag!',
  free:'Da. Hörst du? Der Takt war nie weg.',
  nami:'Nur leise. Wie mein Magen seit dem Frühstück.'
}

type Spark={ax:number,ay:number,az:number,bx:number,by:number,bz:number,wide:number,age:number,life:number,seed:number}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const land=(x:number,z:number,speed:number)=>{
    const p=min(1,.4+speed*.08)
    sparks.burst('dust',x,arena.y+.2,z,Math.round(4*p+2),{color:0x4a475c,blend:0x8a84a8,radius:.8,rim:true,speed:2.4*p,up:.8,size:1.6*p+.5,life:.9,gravity:-.2})
    stage.shake=max(stage.shake,.06*p)
  }
  const body=raidenBody(c.scene,arena.y,land),{rig,root,pose}=body,hide=rig.hide,pos=root.position
  pos.set(arena.x,arena.y,arena.z)
  // Blitze: ein Vorrat gezackter Stränge, ein Zeichenvorgang
  const zig=new Sculpt(),rng=random(31)
  const main:Point[]=Array.from({length:12},(_,i):Point=>i===0||i===11?[0,i/11,0]:[(rng()-.5)*.9,i/11+(rng()-.5)*.03,(rng()-.5)*.9])
  zig.tube(main,main.map((_,i)=>.13*(1-i/16)),{bones:'x',sides:5,per:2,color:flash,glow:3.6})
  for(const i of [3,5,8]) {const [x,y,z]=main[i],d=i%2?1:-1;zig.tube([[x,y,z],[x+d*.7,y-.05,z+.3],[x+d*1.1,y-.13,z-.2],[x+d*1.8,y-.18,z+.2]],[.07,.06,.04,.01],{bones:'x',sides:5,per:2,color:volt,glow:3})}
  const bolts=new T.InstancedMesh(zig.geometry(),hide.material,26),live:Spark[]=Array.from({length:26},()=>({ax:0,ay:0,az:0,bx:0,by:0,bz:0,wide:1,age:9,life:.1,seed:0}))
  let nextBolt=0
  // Trommeln, die auf dem Boden stehen
  const kit=new Sculpt()
  drum(kit,[0,0,0],.95,'x')
  const stands=new T.InstancedMesh(kit.geometry(),hide.material,4),places=Array.from({length:4},()=>({x:0,z:0,age:0,on:false,beat:0}))
  for(const mesh of [bolts,stands]) {mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=mesh.visible=false;c.scene.add(mesh)}
  stands.castShadow=true
  const knot=new T.Object3D(),up=new T.Vector3(0,1,0),v=new T.Vector3(),w=new T.Vector3(),at=new T.Vector3(),two=new T.Vector3()
  const spot=new T.Vector3().copy(pos),focus={x:arena.x,y:arena.y,z:arena.z},camera=film(focus)
  let pace=0,open=0,chain=0,told=0,cue=0,bow=0,storm=0,scene:Cut[]=[]
  const shade=new T.Color(1,1,1),moods=[new T.Color(1,1,1),new T.Color(1.2,.95,1.35),new T.Color(1.5,1.2,1.75)]
  const once=(n:number,t:number,when:number,f:()=>void)=>{if(cue===n && t>=when) {cue++;f()}}

  function bolt(ax:number,ay:number,az:number,bx:number,by:number,bz:number,wide=1,life=.24) {
    Object.assign(live[nextBolt],{ax,ay,az,bx,by,bz,wide,life,age:0,seed:Math.random()*7})
    nextBolt=(nextBolt+1)%live.length
  }
  function thunder(x:number,z:number,p=1) {
    bolt(x+(Math.random()-.5)*4,arena.y+26,z+(Math.random()-.5)*4,x,arena.y,z,1.5*p,.3)
    sparks.burst('glow',x,arena.y+.6,z,3,{color:flash,blend:volt,speed:1,size:5*p,life:.3,shine:2})
    sparks.burst('shard',x,arena.y+.2,z,Math.round(12*p),{color:flash,blend:volt,speed:8*p,up:8*p,size:.42,life:.6})
    sparks.burst('dust',x,arena.y+.2,z,4,{color:0x4a475c,blend:volt,speed:2,up:2,size:2,life:.9,gravity:0})
    stage.shake=max(stage.shake,.24*p)
  }
  function arcs(dt:number) {
    let shown=false
    live.forEach((b,i)=>{
      b.age+=dt
      const on=b.age<b.life
      if(on) {
        shown=true
        v.set(b.bx-b.ax,b.by-b.ay,b.bz-b.az)
        const l=v.length()
        knot.position.set(b.ax,b.ay,b.az)
        knot.quaternion.setFromUnitVectors(up,v.divideScalar(max(.01,l)))
        // Flackern: alle paar Bilder eine andere Seite.
        knot.rotateY(b.seed+floor(b.age*28)*2.1)
        const k=b.wide*(1-.7*b.age/b.life)
        knot.scale.set(k,l,k)
      } else knot.scale.setScalar(0)
      knot.updateMatrix()
      bolts.setMatrixAt(i,knot.matrix)
    })
    bolts.visible=shown
    bolts.instanceMatrix.needsUpdate=true
    shown=false
    places.forEach((p,i)=>{
      if(p.on) {
        shown=true
        p.age+=dt;p.beat=max(0,p.beat-dt*4)
        const fall=max(0,1-p.age/.45)
        knot.position.set(p.x,arena.y+.55+fall*fall*16+.12*p.beat,p.z)
        knot.rotation.set(-PI/2,0,i+fall*4)
        knot.scale.setScalar(1+.22*p.beat)
      } else {knot.position.set(p.x,arena.y,p.z);knot.scale.setScalar(0)}
      knot.updateMatrix()
      stands.setMatrixAt(i,knot.matrix)
    })
    stands.visible=shown
    stands.instanceMatrix.needsUpdate=true
  }
  function stow() {
    for(const p of places) if(p.on) {p.on=false;sparks.burst('shard',p.x,arena.y+.6,p.z,10,{color:crimson,blend:gold,speed:6,up:4,size:.5,life:.7})}
  }

  function hold(p:{x:number,z:number},r:number) {const x=p.x-arena.x,z=p.z-arena.z,d=hypot(x,z);if(d>r) {p.x=arena.x+x*r/d;p.z=arena.z+z*r/d}}
  function face(goal:number,rate:number,dt:number) {const d=turn(body.yaw,goal);body.yaw+=clamp(d,-rate*dt,rate*dt);return abs(d)}
  function go(speed:number,dt:number) {pace=mix(pace,speed,1-exp(-dt*3.5));pos.x+=sin(body.yaw)*pace*dt;pos.z+=cos(body.yaw)*pace*dt;hold(pos,18)}
  const ahead=(d:number,out:T.Vector3)=>out.set(pos.x+sin(body.yaw)*d,arena.y,pos.z+cos(body.yaw)*d)
  /** Szenen blicken zur Arenamitte, damit keine Kamera in den Aufbauten steht. */
  const inward=()=>hypot(pos.x-arena.x,pos.z-arena.z)>5?angleTo(pos,arena):body.yaw
  function settle(dt:number) {
    body.update(dt)
    arcs(dt)
    spot.set(pos.x,arena.y,pos.z)
  }
  function season(dt:number) {shade.lerp(moods[view.phase-1],1-exp(-dt*1.6));hide.season.value.copy(shade)}
  /** Eine Trommel im Kranz schlägt; Funken springen zur nächsten. */
  function beat(i:number,power=1) {
    body.drum(i)
    rig.at(`drum${i%drums}`,at,0,0,.6);rig.at(`drum${(i+3)%drums}`,two,0,0,.6)
    sparks.ring(at.x,at.z,2.6*power,volt,2.6,at.y)
    sparks.burst('shard',at.x,at.y,at.z,6,{color:flash,blend:volt,speed:6,size:.36,life:.45})
    bolt(at.x,at.y,at.z,two.x,two.y,two.z,.45,.2)
  }
  function roar(power=1) {
    rig.at('head',at,0,0,1)
    sparks.ring(at.x,at.z,12*power,flash,2.6,at.y)
    sparks.ring(pos.x,pos.z,19*power,volt,2.6)
    for(let i=0;i<drums;i++) beat(i,1.2)
    stage.shake=max(stage.shake,.55*power)
  }
  function clang(power=1) {
    rig.at('anvil',at,0,.75,0)
    sparks.burst('shard',at.x,at.y,at.z,Math.round(22*power),{color:0xfff0c0,blend:ember,speed:11*power,up:6,size:.46,life:.8,gravity:14})
    sparks.burst('glow',at.x,at.y,at.z,2,{color:0xffe0a0,speed:.5,size:4*power,life:.24,shine:2.2})
    sparks.ring(at.x,at.z,5*power,0xffd67a,2.6)
    stage.shake=max(stage.shake,.3*power)
  }
  const raised:Partial<Record<Reins,number>>={ax:2.3,ay:9.6,az:-.2,ap:-.75,ar:-.1,twist:-.15,pitch:-.12,drop:.05,nod:-.05}
  const struckPose:Partial<Record<Reins,number>>={ax:1.35,ay:3.8,az:3.1,ap:2.2,ar:.32,twist:.12,pitch:.42,drop:.8,nod:.25}
  /** Drei Paraden hintereinander: Der Takt gehört Nami, seine Haltung bricht. */
  function heard(r:Defence) {
    if(r==='hit') chain=0
    if(r!=='parry') return
    chain++
    sparks.ring(player.x,player.z,2+chain*1.6,0xffe9ad,3,player.y+1.1)
    if(chain>=3) {chain=0;c.say('Und eins, zwei, drei.','Nami');duelist.shake(1)}
    else duelist.shake(.12)
  }

  // ---------------------------------------------------------------- Angriffe
  /** Erst trommelt er den Takt vor: lang, kurz, kurz. Dann schlägt der Hammer genau so. */
  function* forge():Play {
    const long=[1.1,1,.9][view.phase-1],short=[.64,.6,.54][view.phase-1],bars=view.phase>1?2:1
    pose.to({set:1,grip:0,pitch:.3,drop:.6},.4,ease.in)
    yield* wait(.4,(u,dt)=>{face(angleTo(pos,player),2.6,dt);go(0,dt)})
    clang(.5)
    duelist.tell('Schmiedetakt',long+short*2)
    if(!told++) c.say('Er trommelt vor. Lang, kurz, kurz.','Nami')
    for(let i=0;i<3;i++) {
      pose.to({bx:2.9,by:i%2?10.2:9.4,bz:-.5,bp:-.7,twist:-.1},.12,ease.in)
      yield* wait(.12)
      beat(6+i,1.3)
      pose.to({bx:3.3,by:8.6,bz:.6,bp:-.2},.2,ease.out)
      yield* wait((i?short:long)*.8-.12,(u,dt)=>face(angleTo(pos,player),1.4,dt))
    }
    for(let i=0;i<bars*3;i++) {
      const gap=i%3===0?long:short
      duelist.tell(i%3?'kurz':'lang',gap)
      ahead(4.7,v)
      h.circle(v.x,v.z,9,{delay:gap,hold:.13,damage:i%3?11:16,push:3,color:0xffd67a,quiet:true,touched:heard,struck:()=>{clang(i%3?1:1.4);beat(i+2)}})
      pose.to(raised,gap*.55,ease.out)
      yield* wait(gap-.13)
      pose.to(struckPose,.12,ease.in)
      yield* wait(.13)
    }
    // Er stützt sich auf den Hammer und horcht nach.
    open=1.7
    pose.to({nod:.4,pitch:.5},.4)
    yield* wait(1.7)
    pose.rest(.7,'plate','mask')
    yield* wait(.5)
  }
  /** Weiter Schwung mit dem Hammer, in beide Richtungen. */
  function* swing():Play {
    let side=1
    for(let i=0;i<(view.phase>1?2:1);i++) {
      const delay=i?.7:1
      duelist.tell('Hammerschwung',delay)
      pose.to({twist:-side*1.35,ax:3.4,ay:5.6,az:.9,ap:1.35,ar:-side*.35,drop:.7,pitch:.14,look:side*.5},delay*.7,ease.out)
      yield* wait(delay*.5,(u,dt)=>{face(angleTo(pos,player),3,dt);go(2.4,dt)})
      h.cone(pos.x,pos.z,body.yaw,10.5,1.15,{delay:delay*.5,hold:.16,damage:18,push:12,color:0xffd67a,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.24)}})
      yield* wait(delay*.5-.1,(u,dt)=>go(0,dt))
      pose.to({twist:side*1.45,ay:4.4,az:2.4,ap:1.75,look:-side*.4},.24,ease.out)
      for(let k=0;k<4;k++) {
        yield* wait(.06)
        rig.at('handR',at,0,3.3,.4)
        sparks.burst('shard',at.x,at.y,at.z,6,{color:flash,blend:volt,speed:6,size:.46,life:.5})
        sparks.burst('dust',at.x,arena.y+.3,at.z,2,{color:0x5a5670,speed:3,up:2,size:2,life:.7,gravity:0})
      }
      side=-side
      yield* wait(.2)
    }
    pose.rest(.65,'plate','mask')
    yield* wait(.85)
  }
  /** Der Amboss fliegt hoch und kommt genau dort herunter, wo Nami stand. */
  function* toss():Play {
    const delay=1.35
    duelist.tell('Ambosssturz',delay)
    pose.to({drop:1.1,pitch:.35},.35)
    yield* wait(.35,(u,dt)=>{face(angleTo(pos,player),3,dt);go(0,dt)})
    pose.to({drop:-.1,pitch:-.25,nod:-.5,grip:0},.2,ease.out)
    const x=player.x,z=player.z,fly=delay-.35
    v.set(x-pos.x,0,z-pos.z)
    const d=min(19,v.length()),yaw=turn(body.yaw,angleTo(pos,player)),tx=sin(yaw)*d,tz=cos(yaw)*d
    ahead(0,w);w.x+=sin(body.yaw+yaw)*d;w.z+=cos(body.yaw+yaw)*d
    const lx=w.x,lz=w.z
    h.circle(lx,lz,5.6,{delay:fly,damage:24,push:12,unblockable:true,quiet:true,struck:()=>{
      thunder(lx,lz,1.6);clang(1.7)
      sparks.ring(lx,lz,11,volt,3)
      stage.shake=max(stage.shake,.65)
      h.wave(lx,lz,4,view.phase>1?24:15,1.5,{delay:.05,damage:11,color:volt})
    }})
    yield* wait(fly,u=>{
      body.fly(1)
      body.anvil.set(mix(0,tx,u),mix(4.4,.86,u)+15*4*u*(1-u),mix(2.75,tz,u))
      if(u>.1) {rig.at('anvil',at);sparks.burst('glow',at.x,at.y,at.z,1,{color:volt,speed:.5,size:1.8,life:.3})}
    })
    pose.to({nod:.15,pitch:.1,drop:.3},.4)
    // Ohne Amboss steht er da wie jeder andere. Er ruft ihn zurück.
    open=1.5
    yield* wait(1.5,(u,dt)=>face(angleTo(pos,player),1,dt))
    const sx=body.anvil.x,sy=body.anvil.y,sz=body.anvil.z
    pose.to({grip:1,pitch:-.05},.3)
    rig.at('anvil',at);rig.at('chest',two,0,-1.5,2)
    bolt(two.x,two.y,two.z,at.x,at.y,at.z,.6,.45)
    yield* wait(.42,u=>{const k=ease.in(u);body.anvil.set(mix(sx,0,k),mix(sy,4.3,k)+3*sin(k*PI),mix(sz,2.75,k))})
    body.fly(0)
    clang(.7)
    pose.rest(.6,'plate','mask')
    yield* wait(.6)
  }
  /** Blitze in markierte Kreise, im selben Takt wie der Hammer. */
  function* bolts8():Play {
    duelist.tell('Himmelsfunken',1.2)
    pose.to({ax:2.4,ay:10.4,az:.6,ap:-.1,ar:-.2,bx:2.6,by:10,bz:.4,bp:0,nod:-.5,pitch:-.12,spread:.7},.6,ease.out)
    yield* wait(.7,(u,dt)=>go(0,dt))
    const bars=view.phase+1
    let n=0
    for(let b=0;b<bars;b++) for(const gap of [.85,.42,.42]) {
      const x=player.x,z=player.z,r=n%3?2.7:3.8
      h.circle(x,z,r,{delay:.95,damage:n%3?12:16,color:volt,quiet:true,struck:()=>thunder(x,z,n%3?1:1.3)})
      for(let k=0;k<view.phase+1;k++) {
        const a=n*2.4+k*2.1,q=6+Math.random()*7,gx=x+sin(a)*q,gz=z+cos(a)*q
        if(hypot(gx-arena.x,gz-arena.z)<25) h.circle(gx,gz,2.7,{delay:.95,damage:12,color:volt,quiet:true,struck:()=>thunder(gx,gz,.8)})
      }
      beat(n)
      pose.to({ay:9.6},.08);pose.to({ay:10.4},.25)
      n++
      yield* wait(gap,(u,dt)=>face(angleTo(pos,player),1,dt))
    }
    yield* wait(.8)
    pose.rest(.7,'plate','mask')
    yield* wait(1)
  }
  /** Kugelblitze aus dem Kranz. Zurückgeschlagen treffen sie ihn selbst. */
  function* balls():Play {
    duelist.tell('Kugelblitz',1)
    pose.to({bx:1.9,by:9.8,bz:1.6,bp:.5,spread:.5,pitch:-.08},.6)
    yield* wait(.55,(u,dt)=>{face(angleTo(pos,player),2.4,dt);go(-1.4,dt)})
    const n=[3,5,7][view.phase-1]
    for(let i=0;i<n;i++) {
      const k=(i*3+1)%drums
      pose.to({by:8.8,bp:1.1},.1,ease.in)
      yield* wait(.1)
      beat(k,1.2)
      rig.at(`drum${k}`,at,0,0,1)
      w.set(player.x-at.x,player.y+1-at.y,player.z-at.z).setLength(12+view.phase*1.5)
      h.shot(at,w,.55,4.5,{delay:.4,damage:12,push:6,color:volt},.6)
      pose.to({by:9.8,bp:.5},.2,ease.out)
      yield* wait(i%3===0?.52:.3,(u,dt)=>face(angleTo(pos,player),1.6,dt))
    }
    pose.rest(.7,'plate','mask')
    yield* wait(1.1)
  }
  /** Vier Trommeln fallen vom Himmel; zwischen ihnen springen die Funken. */
  function* links():Play {
    duelist.tell('Funkenkette',1.5)
    pose.to({bx:2.2,by:10.6,bz:.4,bp:-.2,ax:3.2,ay:7,ap:-.4,nod:-.3,spread:.9},.6,ease.out)
    const start=Math.random()*tau
    for(let i=0;i<4;i++) {
      const p=places[i],a=start+i*tau/4,r=11
      p.x=player.x*.45+arena.x*.55+sin(a)*r;p.z=player.z*.45+arena.z*.55+cos(a)*r
      hold(p,23)
      p.age=-.06*i;p.on=true;p.beat=0
    }
    yield* wait(.62,(u,dt)=>{go(0,dt);face(angleTo(pos,player),1.4,dt)})
    for(const p of places) land(p.x,p.z,6)
    const order=view.phase>2?[[0,1],[2,3],[0,2],[1,3],[1,2],[3,0],[0,2],[1,3]]:[[0,1],[2,3],[1,2],[3,0],[0,2],[1,3]]
    for(let i=0;i<order.length;i+=2) {
      const delay=i?.95:1.05
      if(i) duelist.tell('Funkenkette',delay)
      for(const [m,n] of [order[i],order[i+1]]) {
        const a=places[m],b=places[n],yaw=angleTo(a,b),l=hypot(b.x-a.x,b.z-a.z)
        h.line(a.x,a.z,yaw,l,2.4,{delay,hold:.4,damage:14,push:4,color:volt,quiet:true,struck:()=>{
          a.beat=b.beat=1
          for(let k=0;k<2;k++) bolt(a.x,arena.y+1.2,a.z,b.x,arena.y+1.2,b.z,1.1,.42)
          for(let k=1;k<7;k++) sparks.burst('shard',mix(a.x,b.x,k/7),arena.y+.8,mix(a.z,b.z,k/7),3,{color:flash,blend:volt,speed:4,up:4,size:.4,life:.5})
          stage.shake=max(stage.shake,.26)
        }})
      }
      yield* wait(delay-.1)
      pose.to({by:9,bp:.5},.1,ease.in)
      yield* wait(.1)
      beat(i+1,1.3)
      pose.to({by:10.6,bp:-.2},.3,ease.out)
      yield* wait(.2)
    }
    stow()
    pose.rest(.7,'plate','mask')
    yield* wait(1.2)
  }
  /** Sprung mit dem Hammer voran. */
  function* leap():Play {
    for(let i=0;i<view.phase-1;i++) {
      const delay=i?1.1:1.3,crouch=delay-.72
      duelist.tell('Donnersprung',delay)
      pose.to({drop:1.5,pitch:.4,ax:3,ay:5,ap:-.6},crouch*.9)
      yield* wait(crouch,(u,dt)=>{face(angleTo(pos,player),4,dt);go(0,dt)})
      const from=pos.clone()
      two.set(player.x-sin(body.yaw)*2.5,arena.y,player.z-cos(body.yaw)*2.5)
      hold(two,18)
      const tx=two.x,tz=two.z
      h.circle(tx,tz,6.6,{delay:.72,damage:23,push:13,unblockable:true,quiet:true,struck:()=>{
        for(let k=0;k<6;k++) thunder(tx+sin(k*1.05)*4.4,tz+cos(k*1.05)*4.4,.8)
        sparks.ring(tx,tz,13,flash,3)
        stage.shake=max(stage.shake,.8)
        h.wave(tx,tz,5,24,1.5,{delay:.05,damage:11,color:volt})
      }})
      pose.to({...raised,drop:0},.3,ease.out)
      yield* wait(.72,u=>{
        pos.x=mix(from.x,tx,u);pos.z=mix(from.z,tz,u)
        pose.set({air:5.4*4*u*(1-u)*(1+.25*u)})
        if(u>.72 && pose.v.ap<0) pose.to({...struckPose,drop:.3},.18,ease.in)
      })
      pose.set({air:0})
      pose.to({drop:1.5,pitch:.5},.1,ease.out)
      pace=0
      yield* wait(.45)
    }
    open=1.4
    yield* wait(1.4)
    pose.rest(.7,'plate','mask')
    yield* wait(.5)
  }
  /** Alle Trommeln zugleich: Ringe im Takt, dazwischen Blitze. */
  function* gods():Play {
    duelist.tell('Trommel der Götter',1.4)
    pose.to({set:1,grip:0,ax:2.4,ay:10,az:.2,ap:-.4,bx:2.4,by:10,bz:.2,bp:-.4,spread:1.6,nod:-.35},.8,ease.out)
    yield* wait(.9,(u,dt)=>{hide.heat.value=1.5+u*1.2;go(0,dt)})
    let left=true
    for(const [i,gap] of [1,.52,.52,1,.52,.52,1].entries()) {
      left=!left
      pose.to(left?{by:8.2,bp:.7,pitch:.15}:{ay:8.2,ap:.7,pitch:.15},.12,ease.in)
      yield* wait(.13)
      for(let k=0;k<drums;k+=2) beat(k+i%2,1.4)
      thunder(pos.x+sin(i*2.2)*4.5,pos.z+cos(i*2.2)*4.5,.7)
      h.wave(pos.x,pos.z,3,27,1.45,{delay:.3,hold:1.75,damage:12,color:i%3?volt:0xffd67a})
      if(i%3===0) {const x=player.x,z=player.z;h.circle(x,z,3.2,{delay:.95,damage:14,color:volt,quiet:true,struck:()=>thunder(x,z,1.2)})}
      pose.to(left?{by:10,bp:-.4,pitch:0}:{ay:10,ap:-.4,pitch:0},gap*.6,ease.out)
      yield* wait(gap-.13)
    }
    hide.heat.value=1.4
    open=2.2
    pose.to({spread:0,drop:.9,pitch:.35,nod:.4,ax:2.2,ay:4,az:2.4,ap:.2,bx:2.4,by:4,bz:2,bp:.6},.7)
    yield* wait(2.2)
    pose.rest(.8,'plate','mask')
    yield* wait(.5)
  }

  const duelist=duel(c,{
    max:1850,poise:330,gates:[.66,.33],pause:[1.4,1.05,.75],stagger:5.4,
    moves:[
      {name:'forge',run:forge,far:15,weight:1.9,again:9},{name:'swing',run:swing,far:12,weight:1.4},{name:'toss',run:toss,again:9,weight:1.1},
      {name:'bolts',run:bolts8,again:11},{name:'balls',run:balls,near:5,again:8},
      {name:'links',run:links,from:2,again:15,weight:1.4},{name:'leap',run:leap,from:2,near:5,again:8,weight:1.3},
      {name:'gods',run:gods,from:3,again:17,weight:1.5}
    ],
    roam(dt) {
      const d=hypot(player.x-pos.x,player.z-pos.z),yaw=angleTo(pos,player),off=face(yaw,1.2+view.phase*.2,dt)
      go(d>6.5 && off<.8?2.7+view.phase*.55:d<3.2?-1.4:0,dt)
      pose.v.look=mix(pose.v.look,clamp(turn(body.yaw,yaw),-.8,.8),1-exp(-dt*4))
    },
    broke() {
      open=0;chain=0
      stow()
      body.fly(0)
      pose.set({air:0})
      pose.to({fold:.72,drop:.6,pitch:.55,nod:.45,twist:.12,ax:2.6,ay:3.4,az:3,ap:1.75,ar:-.5,bx:2.2,by:2.9,bz:2.7,bp:1.2,set:1,grip:0,spread:0,look:0},.55,ease.out)
      hide.heat.value=.3
      sparks.ring(pos.x,pos.z,11,0xfff0c0,3)
      rig.at('head',at)
      sparks.burst('shard',at.x,at.y,at.z,34,{color:0xfff0c0,blend:volt,speed:12,up:3,size:.6,life:.8})
      stage.shake=max(stage.shake,.5)
    },
    rose() {
      hide.heat.value=1+(view.phase-1)*.4
      pose.rest(.75,'plate','mask')
      h.wave(pos.x,pos.z,3,16,1.5,{delay:.55,damage:10,color:volt})
    },
    fell() {
      open=0
      stow()
      body.fly(0)
      pose.set({air:0})
      pose.to({fold:.85,drop:.7,pitch:.4,nod:.35,twist:0,ax:2.4,ay:2.6,az:2.8,ap:.1,ar:0,bx:2.4,by:3.2,bz:2.2,bp:1.3,set:1,grip:0,spread:0,shiver:.7,look:0},1.1,ease.out)
      hide.heat.value=.25
      c.say('Die Trommeln schweigen. Er lauscht.','Momo')
      c.say('Ein Schlag noch. Mitten auf die Brust.','Nami')
    },
    armor:()=>open>0?1.35:1,
    struck(blow,damage) {
      hide.flash.value=blow.finisher?1.4:.7
      v.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+v.x*2,z=pos.z+v.z*2,y=blow.from.y+1.3
      sparks.burst('shard',x,y,z,blow.finisher?34:8,{color:0xfff0c0,blend:volt,speed:blow.finisher?13:7,up:2,size:.42,life:.5})
      if(blow.finisher) bolt(x,y,z,pos.x,arena.y+8,pos.z,.8,.3)
      if(open>0 && damage>0) duelist.shake(.035)
    }
  })
  duelist.stand(spot)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[3.4,1.5,9.6],to:[2.4,1.7,8.6],look:[.1,1.9,4.4],lookTo:[.1,2.1,4.4],fov:44},
    {at:3,from:[-1.9,4.4,9.4],to:[-1.2,5,7.8],look:[0,6.6,1.4],lookTo:[0,7,1.4],fov:42,ease:ease.line},
    {at:5.8,from:[14,1.8,11],to:[12.5,3.2,15],look:[0,5.6,0],lookTo:[0,7.2,0],fov:54},
    {at:8.4,from:[1.4,1.6,19.5],to:[.4,3.6,16.5],look:[0,6.8,0],lookTo:[0,7.6,0],fov:56,ease:ease.out}
  ]
  const ending=12.4
  const seated:Partial<Record<Reins,number>>={fold:.55,drop:.35,pitch:.32,nod:.4,set:1,grip:0}
  pose.set({...still,...seated,...{ax:2.2,ay:7.6,az:1,ap:-.3,ar:-.1}})
  body.yaw=0
  hide.heat.value=.6
  settle(0)
  /** Ein Schlag in der Szene. */
  const tap=(power:number)=>{pose.to({ax:1.3,ay:3.9,az:2.9,ap:2.15,ar:.32},.1,ease.in);return power}

  return {
    name:view.name,position:spot,radius:2.3,height:9,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=volt;stage.mood.strength=smooth(t,0,3)*.5;stage.mood.dark=.34*smooth(t,0,2)
      if(t>900) {
        cue=99
        pose.set(still)
        hide.heat.value=1
        settle(0)
        return true
      }
      if(t<=dt) cue=0
      camera.play(t,intro,ending)
      hide.heat.value=.6+.4*smooth(t,5.6,6.4)+.8*smooth(t,8.9,9.2)*(1-smooth(t,11,12.2))
      // Lang, kurz, kurz: Der Takt ist zu hören, bevor man ihn sieht.
      const lift=()=>pose.to({ax:2.2,ay:7.8,az:1,ap:-.35,ar:-.1},.36,ease.out)
      once(0,t,.7,()=>tap(1));once(1,t,.8,()=>{clang(1.2);lift()})
      once(2,t,1.75,()=>tap(1));once(3,t,1.85,()=>{clang(.9);lift()})
      once(4,t,2.35,()=>tap(1));once(5,t,2.45,()=>{clang(1);lift()})
      once(6,t,3.5,()=>{c.say(lines.wake);pose.to({nod:-.05,pitch:.2},1.2)})
      once(7,t,5.8,()=>{pose.to({fold:0,drop:.1,pitch:-.05,nod:.05,ax:3.2,ay:6,az:1.2,ap:-.4,bx:3.2,by:6},1.3,ease.soft);stage.shake=.25})
      for(let i=0;i<6;i++) once(8+i,t,6.3+i*.28,()=>beat(i+5,1.1))
      once(14,t,8.3,()=>pose.to({...raised,bx:2.4,by:9.8,bz:0,bp:-.5,drop:.5},.5,ease.out))
      once(15,t,8.9,()=>{
        pose.to({ax:2.8,ay:10.6,az:.8,ap:.05,bx:2.8,by:10.4,bz:.8,bp:.1,nod:-.35,pitch:-.15,spread:1.4,drop:0,twist:0},.25,ease.out)
        roar(1.5);c.card()
        for(let i=0;i<7;i++) thunder(arena.x+sin(i*.9)*(8+i%3*2),arena.z-3-abs(cos(i*.9))*(5+i%3*2),1.2)
        rig.at('handR',at,0,3.4,0)
        bolt(at.x+2,arena.y+27,at.z-3,at.x,at.y,at.z,2,.6)
      })
      for(let i=0;i<4;i++) once(16+i,t,9.3+i*.3,()=>{rig.at('handR',at,0,3.4,0);bolt(at.x-3+i*2,arena.y+27,at.z-2,at.x,at.y,at.z,1.6,.3);thunder(arena.x+sin(i*2)*12,arena.z-4-abs(cos(i*2))*7,1)})
      once(20,t,10.9,()=>{pose.to({...struckPose,ay:4.2},.2,ease.in)})
      once(21,t,11.12,()=>{clang(1.5);sparks.ring(arena.x,arena.z,18,volt,3);stage.shake=.7;pose.rest(1,'plate','mask')})
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      if(open>0) open-=dt
      duelist.fight(dt)
      season(dt)
      for(const f of body.steps.feet) if(f.at.y<arena.y+.8 && pose.v.air<.5) block(player,f.at.x,f.at.z,.85,arena.y+3)
      if(pose.v.set>.9) {ahead(4.7,v);block(player,v.x,v.z,1.15,arena.y+2)}
      // Im Kranz knistert es, je später, desto lauter.
      storm-=dt
      if(storm<0) {
        storm=[1.1,.5,.24][view.phase-1]*(.5+Math.random())
        const i=floor(Math.random()*drums)
        rig.at(`drum${i}`,at,0,0,.5);rig.at(`drum${(i+1)%drums}`,two,0,0,.5)
        bolt(at.x,at.y,at.z,two.x,two.y,two.z,.3,.16)
        if(view.phase>2 && Math.random()<.4) {const a=Math.random()*tau;bolt(arena.x+sin(a)*34,arena.y+30,arena.z+cos(a)*34,arena.x+sin(a)*32,arena.y,arena.z+cos(a)*32,1.6,.22)}
      }
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0;open=0;pace=0
        stow()
        body.fly(0)
        bow=inward()
        focus.x=pos.x;focus.z=pos.z
        scene=phase===2?[
          {at:0,from:[5,3.4,12],to:[4,3.8,10.6],look:[0,5.8,.5],lookTo:[0,6.2,.5],fov:50,blend:.35},
          {at:1.8,from:[-9,1.8,13],to:[-11,3,16],look:[0,6.4,0],lookTo:[0,7.4,0],fov:56}
        ]:[
          {at:0,from:[-1.8,6.2,8.8],to:[-1,6.6,7],look:[0,7.7,1],lookTo:[0,8.2,1],fov:42,blend:.35},
          {at:1.9,from:[1.6,1.6,16],to:[.5,2.8,20],look:[0,7,0],lookTo:[0,8.2,0],fov:58}
        ]
        camera.reset()
        pose.set({air:0})
        pose.rest(.3,'plate','mask')
        pose.to({drop:1.1,pitch:.4,nod:.4,shiver:1,ax:2.4,ay:4.4,az:2.4,ap:.3,bx:2.4,by:4.4,bz:2.2},.6,ease.out)
      }
      const strong=1+(phase-1)*.4
      if(t>900) {
        pose.set(still)
        pose.set(phase===2?{plate:.001}:{plate:.001,mask:.001})
        hide.heat.value=strong
        hide.season.value.copy(shade.copy(moods[phase-1]))
        settle(0)
        duelist.next(phase===2?'links':'gods')
        return true
      }
      body.yaw+=turn(body.yaw,bow)*(1-exp(-dt*7))
      camera.play(t,scene,4.3,bow)
      hide.heat.value=strong+1.5*smooth(t,.6,2)*(1-smooth(t,3.3,4.2))
      once(0,t,.45,()=>c.say(phase===2?lines.faster:lines.storm))
      if(phase===3) once(1,t,1.35,()=>{
        // Die Halbmaske springt ab.
        pose.to({mask:.001},.08)
        rig.at('menpo',at)
        sparks.burst('shard',at.x,at.y,at.z,26,{color:lack,blend:gold,shine:1.2,speed:7,up:3,size:.7,life:1.1,gravity:11})
        sparks.ring(at.x,at.z,3,0xffe0a0,2.4,at.y)
      })
      else once(1,t,1.35,()=>beat(1))
      if(t>1.3) season(dt*2.6)
      once(2,t,2,()=>{
        pose.to({drop:0,pitch:-.18,nod:-.3,shiver:.2,spread:1.4,ax:3.2,ay:10.4,az:.4,ap:-.05,bx:3.2,by:10.2,bz:.4,bp:0},.32,ease.out)
        roar(1.5)
        if(phase===2) {
          for(const k of ['plateL','plateR']) {rig.at(k,at);sparks.burst('shard',at.x,at.y,at.z,26,{color:0x3a2f7c,blend:gold,shine:1.2,speed:9,up:5,size:.8,life:1.2,gravity:11})}
          pose.to({plate:.001},.08)
        }
        for(let i=0;i<8;i++) thunder(pos.x+sin(i*.785)*(6+i%2*3),pos.z+cos(i*.785)*(6+i%2*3),1.1)
      })
      for(let i=0;i<4;i++) once(3+i,t,2.3+i*.24,()=>{rig.at('handR',at,0,3.4,0);bolt(at.x+3-i*2,arena.y+27,at.z-2,at.x,at.y,at.z,1.6,.26);beat(i*2+1)})
      once(7,t,3.5,()=>pose.rest(.75,'plate','mask'))
      settle(dt)
      if(t<4.3) return false
      duelist.next(phase===2?'links':'gods')
      return true
    },
    outro(t,dt) {
      if(t<=dt || cue===99) {
        cue=0
        camera.reset()
        bow=body.yaw=inward()
        body.steps.reset()
        focus.x=pos.x;focus.z=pos.z
      }
      if(t>900) return true
      camera.play(t,[
        {at:0,from:[-4.2,2.6,12.4],to:[-3,3,10.6],look:[0,4.4,1],lookTo:[0,5,1],fov:46},
        {at:4.2,from:[-2.6,4.6,9.4],to:[-1.7,4.8,8],look:[0,5.7,1],lookTo:[0,5.9,1],fov:42},
        {at:8.4,from:[1.4,1.8,16],to:[.4,4.4,24],look:[0,4.6,0],lookTo:[0,8,0],fov:52}
      ],13,bow)
      rig.at('chest',at,0,1,2)
      once(0,t,.15,()=>{
        sparks.ring(at.x,at.z,12,0xeafff4,3.4,at.y)
        sparks.burst('shard',at.x,at.y,at.z,60,{color:0xd8fff0,blend:volt,speed:15,size:.6,life:1.1,gravity:2})
        pose.to({shiver:0,fold:.75,drop:.5,pitch:.2,nod:.3},1.6)
      })
      if(t>.9 && t<4.2) sparks.burst('glow',at.x+sin(bow)*.8,at.y+smooth(t,1,4)*3.6,at.z+cos(bow)*.8,1,{color:0xd8fff0,speed:.4,size:1.6,life:.5})
      if(t>2) {shade.lerp(moods[0],1-exp(-dt*1.3));hide.season.value.copy(shade)}
      hide.heat.value=.25+.6*smooth(t,3,5.5)
      stage.mood.dark=.34*(1-smooth(t,2,6))
      // Er legt den Hammer weg und klopft den Takt mit der Hand.
      once(1,t,4.1,()=>{pose.to({nod:.02,ax:2.7,ay:2.4,az:2.6,ap:1.55,ar:-.6,bx:.9,by:3.6,bz:3.6,bp:.9},1.2)})
      once(2,t,5.5,()=>{c.say(lines.free);body.drum(2);sparks.ring(pos.x,pos.z,6,0xffe0a0,1.6);pose.to({nod:.16},.1);pose.to({by:3.2},.1)})
      once(3,t,6.4,()=>{body.drum(4);sparks.ring(pos.x,pos.z,6,0xffe0a0,1.4);pose.to({by:3.6,nod:.04},.2)})
      once(4,t,6.85,()=>{body.drum(6);sparks.ring(pos.x,pos.z,7,0xffe0a0,1.6);pose.to({by:3.2,nod:.14},.1)})
      once(5,t,8.1,()=>{c.say(lines.nami,'Nami');pose.to({by:3.7,nod:-.2},1.2)})
      once(6,t,9,()=>{pose.to({pitch:0,spread:.6},2);sparks.ring(pos.x,pos.z,18,0xd8ccff,2)})
      const fade=smooth(t,9.7,12.6)
      hide.gone.value=fade*1.02
      hide.edge.value.set(0xe0d4ff)
      if(fade>0 && fade<1) {
        for(let i=0;i<2;i++) sparks.burst('glow',pos.x+(Math.random()-.5)*6,arena.y+1+Math.random()*9,pos.z+(Math.random()-.5)*4,1,{color:flash,blend:volt,up:3,speed:1,size:.6,life:2,gravity:-1})
        if(Math.random()<dt*4) sparks.burst('shard',pos.x+(Math.random()-.5)*14,arena.y+11,pos.z+(Math.random()-.5)*14,6,{color:0xcfe0ff,speed:1,size:.3,life:1.6,gravity:9})
      }
      settle(dt)
      return t>=13
    },
    dispose() {
      c.scene.remove(bolts,stands)
      for(const mesh of [bolts,stands]) {mesh.geometry.dispose();mesh.dispose()}
      rig.dispose()
    }
  }
}

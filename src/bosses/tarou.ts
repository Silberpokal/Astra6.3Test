import * as T from 'three/webgpu'
import { type Blow, stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait, walker } from './shared-duel'
import { grain, Sculpt, skin, type Hide, type Rig } from './shared-sculpt'
import { spikes } from './shared-spikes'

const {sin,cos,PI}=Math
const straw=0xd9a441,pale=0xffe6a3,shade=0x8a5a22,lacquer=0x2e1a1c,gilt=0xd8a24a,red=0xb52f25,ink=0x17100f,gold=0xffc543,fire=0xff7a2a

/** Vergessene Vogelscheuche in Rüstung, 13 m. Das Gesicht ist gemalt wie von Kinderhand: he-no-he-no-mo-he-ji. */
export function tarouModel(parent:T.Object3D,hide:Hide):Rig {
  const s=new Sculpt(),rng=random(23)
  s.bone('hips',null,[0,5.3,0]).bone('chest','hips',[0,6.3,0]).bone('neck','chest',[0,9.1,.15]).bone('head','neck',[0,9.5,.3])
    .bone('maw','head',[0,9.42,1.45]).bone('flame','head',[0,11.1,.2]).bone('blaze','chest',[0,9.1,-.5])
    .bone('hat',null,[0,11.25,.3]).bone('scythe','chest',[0,6.2,2.5]).bone('cape','chest',[0,9.2,-.7])
    .bone('flag','chest',[0,9,-1.5]).bone('cloth','flag',[0,14.6,-1.7]).bone('hem','cloth',[0,11.8,-1.75])
    .bone('bird0','chest',[-1.75,9.95,.25]).bone('bird1','flag',[.75,14.85,-1.7]).bone('bird2','hat',[1.5,12.15,1.1])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.bone(`arm${k}`,'chest',[q*2.05,8.85,.1]).bone(`fore${k}`,`arm${k}`,[q*2.95,6.75,.1]).bone(`hand${k}`,`fore${k}`,[q*3.15,4.6,.4])
      .bone(`sode${k}`,'chest',[q*2.2,9.45,0]).bone(`brow${k}`,'head',[q*.48,10.5,1.2])
      .bone(`thigh${k}`,'hips',[q*.95,5.2,0]).bone(`shin${k}`,`thigh${k}`,[q*1.25,2.8,.4]).bone(`foot${k}`,`shin${k}`,[q*1.4,.45,0])
      .bone(`tas${k}`,'hips',[q*1.35,5.5,0])
  }
  s.bone('tasF','hips',[0,5.5,1.2]).bone('tasB','hips',[0,5.5,-1.2])

  // Halmbündel: jede zweite Kante steht vor, die Farbe wechselt mit.
  const stalks=(n:number)=>(t:number,a:number)=>1+.075*cos(a*n)+.03*sin(a*3+t*17)
  const hay=(n:number)=>(t:number,a:number,x:number,y:number,z:number)=>
    paint(paint(shade,straw,.55+.45*cos(a*n)),pale,smooth(grain(x*1.7,y*.6,z*1.7),.45,.85)*.75)
  const twist=(t:number,a:number)=>1+.2*cos(a*3-t*62)
  const cord=(t:number,a:number)=>paint(0xf0d48f,0x8d5f2a,.5+.5*cos(a*3-t*62))
  const loop=(at:Point,rx:number,rz:number,w:number,bones:string|readonly string[],lean=0,color:(t:number,a:number)=>T.Color=cord)=>
    s.tube(Array.from({length:13},(_,i):Point=>{const a=i*tau/12;return [at[0]+sin(a)*rx,at[1]+cos(a)*lean,at[2]+cos(a)*rz]}),w,
      rx<.3?{bones,sides:5,per:2,color}:{bones,sides:rx<.7?7:9,per:rx<.7?4:5,color,form:twist})
  const board=(at:Point,size:Point,bones:string,face:number,tip=0,tone=lacquer)=>s.ball(at,size,{bones,detail:6,turn:[tip,face,0],
    form:(x,y,z)=>(x**8+y**8+z**8)**-.125,rough:.03,grit:3,
    color:(t,a,x,y,z)=>paint(paint(tone,0x6d3a26,grain(x*1.1,y*5,z*1.1)*.9),gilt,t>.86?.8:0)})
  const lace=(a:Point,b:Point,bones:string)=>s.tube([a,b],.055,{bones,sides:5,per:2,color:red})

  // Rumpf: Garbe, Seile, Harnisch aus Hofbrettern
  s.tube([[0,4.7,0],[0,5.4,0],[0,6.4,0],[0,7.6,.05],[0,8.7,.05],[0,9.35,.12]],[1.05,1.3,1.32,1.62,1.75,.75],
    {bones:['hips','chest','neck'],sides:44,per:5,color:hay(22),form:stalks(22),rough:.04,wide:1.1})
  loop([0,5.75,0],1.62,1.45,.2,'hips');loop([0,6.05,0],1.6,1.42,.17,['hips','chest'])
  for(let i=0;i<3;i++) s.tube([[(i-1)*.3,5.85,1.5],[(i-1)*.42,5.1,1.85],[(i-1)*.5+.1,4.1,1.75]],[.13,.12,.06],{bones:'tasF',sides:7,per:7,color:cord,form:twist})
  s.ball([0,5.85,1.55],[.42,.34,.3],{bones:'hips',color:0xe6c273,rough:.18,grit:5})
  const waist=(y:number)=>mix(1.42,1.9,smooth(y,6.2,8.4))
  for(let j=0;j<5;j++) for(let i=0;i<13;i++) {
    const a=(i+(j%2)*.5)*tau/13,y=6.45+j*.52,r=waist(y),off=Math.abs(turn(a,0))
    if(j>1 && j<4 && off<.4) continue
    const x=sin(a)*r*1.1,z=cos(a)*r*.98
    board([x,y,z],[.42,.29,.09],'chest',a,-.12)
    if(j<4) for(const e of [-.17,.17]) lace([x+cos(a)*e+sin(a)*.1,y+.1,z-sin(a)*e+cos(a)*.1],[x+cos(a)*e+sin(a)*.17,y+.44,z-sin(a)*e+cos(a)*.17],'chest')
  }
  // Wo das Brett gebrochen ist, steckt der Splitter im Stroh.
  s.ball([0,7.75,1.5],[.62,.7,.36],{bones:'chest',color:0x3a2413,rough:.3,grit:4})
  s.shard([.12,6.95,1.6],[-.14,8.65,1.98],.3,{bones:'chest',color:0xbfffe6,glow:2.7,sides:6,waist:.45})
  s.shard([.42,7.3,1.6],[.5,8.05,2.02],.13,{bones:'chest',color:0xbfffe6,glow:2.3,sides:5})
  for(let i=0;i<34;i++) {
    const a=i*2.4,r=.5+rng()*.3,x=sin(a)*r,y=7.75+cos(a)*r*1.15,l=.35+rng()*.45
    s.blade([x*1.05,y,1.62],[x*.6+sin(a)*l*.5,y+cos(a)*l*.3-.1,1.95+l*.5],.11,{bones:'chest',color:t=>paint(shade,pale,t),flutter:t=>t*.03,rows:3})
  }

  // Strohmantel: vier Lagen, hinten lang, vorn ein Kragen
  for(let j=0;j<4;j++) for(let i=0;i<58;i++) {
    const a=(i+rng()*.8+j*.3)*tau/58,front=cos(a),back=smooth(front,.55,-.2),y=9.45-j*.42
    if(front>.72 && j>1) continue
    const r0=.85+j*.38,l=mix(.85,2.3+j*.35,back)*(.8+rng()*.4),out=mix(.35,.95,back),r1=r0+out+rng()*.3
    const x=sin(a)*r0*1.35,z=cos(a)*r0*.9
    s.blade([x,y,z],[sin(a)*r1*1.35,y-l,cos(a)*r1*.95],.3+rng()*.12,{bones:front<.1?['chest','cape']:'chest',rows:5,bend:.14,point:.6,face:[sin(a),.35,cos(a)],
      color:t=>paint(paint(shade,straw,rng()*.6+.4),pale,t*.6),flutter:t=>t*t*(.08+.2*back)})
  }
  loop([0,9.42,.15],1.12,.98,.24,['chest','neck'],-.1)

  // Rock: Halme bis übers Knie, darüber Schurzplatten
  const flank=(a:number)=>Math.abs(cos(a))>.72?(cos(a)>0?'tasF':'tasB'):sin(a)<0?'tasL':'tasR'
  for(let j=0;j<3;j++) for(let i=0;i<56;i++) {
    const a=(i+rng()+j*.33)*tau/56,l=2.7+rng()*.6-j*.55,r=1.28+j*.09,o=r+.62+rng()*.35-j*.1
    s.blade([sin(a)*r*1.08,5.6-j*.12,cos(a)*r],[sin(a)*o*1.12,5.6-l,cos(a)*o],.36+rng()*.12,{bones:['hips',flank(a)],rows:5,bend:.1,point:.62,face:[sin(a),.25,cos(a)],
      color:t=>paint(paint(shade,straw,.35+rng()*.55),j===2?pale:0xc98a35,t*.55),flutter:t=>t*t*.2})
  }
  for(let i=0;i<8;i++) {
    const a=(i+.5)*tau/8,b=flank(a)
    for(let j=0;j<3;j++) {
      const r=1.72+j*.17,y=5.35-j*.5,x=sin(a)*r*1.08,z=cos(a)*r
      board([x,y,z],[.52,.27,.085],b,a,-.3)
      for(const e of [-.26,0,.26]) lace([x+cos(a)*e+sin(a)*.09,y+.02,z-sin(a)*e+cos(a)*.09],[x+cos(a)*e-sin(a)*.02,y+.42,z-sin(a)*e-cos(a)*.02],b)
    }
  }

  // Glieder
  for(const q of [-1,1]) {
    const k=q<0?'L':'R',arm=[`arm${k}`,`fore${k}`,`hand${k}`],leg=[`thigh${k}`,`shin${k}`,`foot${k}`]
    s.tube([[q*1.5,9,.1],[q*2.15,8.7,.1],[q*2.6,7.65,.1],[q*2.95,6.75,.1],[q*3.08,5.7,.25],[q*3.15,4.75,.4]],[.7,.72,.56,.47,.52,.34],
      {bones:arm,sides:28,per:5,color:hay(14),form:stalks(14),rough:.05})
    loop([q*2.95,6.75,.1],.56,.56,.11,arm);loop([q*3.12,5,.36],.45,.45,.12,arm);loop([q*2.35,8.2,.1],.66,.66,.1,arm)
    for(let i=0;i<14;i++) {
      const a=i*tau/14
      s.blade([q*3.13+sin(a)*.36,5,.36+cos(a)*.36],[q*3.17+sin(a)*.78,4.2-rng()*.3,.4+cos(a)*.78],.2,{bones:`hand${k}`,color:t=>paint(straw,pale,t),flutter:t=>t*.05,face:[sin(a),.4,cos(a)],rows:3})
    }
    for(let j=0;j<3;j++) board([q*(3.55+j*.03),6.2-j*.48,.22],[.09,.25,.36-j*.03],`fore${k}`,0)
    // Hand: hält eine Stange entlang y
    s.ball([q*3.15,4.45,.32],[.36,.46,.36],{bones:`hand${k}`,color:hay(9),rough:.16,grit:4})
    for(let i=0;i<4;i++) {
      const y=4.72-i*.19
      s.tube([[q*3.42,y,.3],[q*3.5,y,.66],[q*3.2,y,.92],[q*2.86,y+.01,.74],[q*2.9,y,.48]],[.1,.115,.11,.1,.06],{bones:`hand${k}`,sides:7,per:4,color:hay(3),rough:.1})
    }
    s.tube([[q*2.9,4.75,.2],[q*2.72,4.86,.52],[q*2.92,4.9,.84]],[.12,.12,.07],{bones:`hand${k}`,sides:7,per:4,color:hay(3),rough:.1})
    // Schulterschild
    for(let j=0;j<5;j++) {
      const x=q*(2.62+j*.13),y=9.5-j*.5
      board([x,y,0],[.1,.3,1.02-j*.03],`sode${k}`,0,0,j%2?lacquer:0x3d2020)
      for(const e of [-.72,-.36,0,.36,.72]) lace([x+q*.1,y-.1,e],[x+q*.03,y+.3,e],`sode${k}`)
    }
    s.tube([[q*1.6,9.75,-.5],[q*2.3,9.95,-.75],[q*2.65,9.75,-.8]],.07,{bones:`sode${k}`,sides:6,color:red})
    s.tube([[q*1.6,9.75,.6],[q*2.3,9.95,.8],[q*2.65,9.75,.8]],.07,{bones:`sode${k}`,sides:6,color:red})
    // Beine auf Pfahl und Garbe
    s.tube([[q*.85,5.5,0],[q*1.05,4.6,.1],[q*1.2,3.6,.3],[q*1.25,2.8,.4],[q*1.33,1.7,.25],[q*1.4,.55,0]],[.72,.8,.68,.5,.56,.4],
      {bones:leg,sides:30,per:5,color:hay(15),form:stalks(15),rough:.05})
    loop([q*1.25,2.8,.4],.6,.6,.12,leg);loop([q*1.27,2.55,.38],.58,.58,.1,leg);loop([q*1.39,.95,.06],.52,.52,.13,leg)
    for(let j=0;j<4;j++) board([q*1.31+(j%2?.03:-.03),2.25-j*.36,.95-j*.05],[.42-j*.03,.2,.08],`shin${k}`,0,.08)
    for(let i=0;i<18;i++) {
      const a=i*tau/18+rng()*.2
      s.blade([q*1.4+sin(a)*.4,1,cos(a)*.4],[q*1.42+sin(a)*(.8+rng()*.2),.12+rng()*.2,cos(a)*(.8+rng()*.2)],.24,{bones:`foot${k}`,color:t=>paint(shade,straw,t+.2),face:[sin(a),.5,cos(a)],rows:3})
    }
    // Strohsandale
    s.ball([q*1.42,.17,.42],[.72,.18,1.3],{bones:`foot${k}`,color:(t,a,x,y,z)=>paint(0x9a6a2c,0xf0cd80,.5+.5*sin(z*22)),rough:.06,grit:4,detail:12,form:(x,y,z)=>1+.12*x*x*(z>0?1:-.6)})
    for(const e of [-1,1]) s.tube([[q*1.42,.3,1.45],[q*1.42+e*.34,.48,.75],[q*1.42+e*.46,.72,-.05]],.075,{bones:`foot${k}`,sides:7,per:6,color:red})
  }

  // Kopf: Sackleinen, mit Tusche bemalt
  const W=1.12,H=1.28,D=1.14,cy=10.22,cz=.32
  const sack=(t:number,a:number,x:number,y:number,z:number)=>{
    const weave=.5+.25*sin(y*46)+.25*sin(Math.atan2(x,z-cz)*46)
    return paint(paint(0xfff2d2,0xd8b47c,weave*.45+grain(x*1.6,y*1.6,z*1.6)*.35),0x8c6438,smooth(y,9.6,9)*.7)
  }
  s.ball([0,cy,cz],[W,H,D],{bones:'head',color:sack,glow:.3,rough:.045,grit:2,detail:26,form:(x,y,z)=>1+.05*Math.max(0,-y)*cos(Math.atan2(x,z)*16)})
  const on=(x:number,y:number,lift=.025):Point=>[x,cy+y,cz+D*Math.sqrt(Math.max(.02,1-(x/W)**2-(y/H)**2))+lift]
  const brush=(line:readonly (readonly [number,number])[],w:readonly number[],bones:string,color:number=ink,glow=0)=>
    s.tube(line.map(([x,y])=>on(x,y)),w,{bones,sides:7,per:7,color,glow,rough:glow?0:.25,grit:9})
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    brush([[q*.86,.2],[q*.56,.47],[q*.12,.2]],[.045,.1,.04],`brow${k}`)
    // の als glühendes Auge in dunkler Höhle
    s.ball(on(q*.45,.02,-.1),[.3,.25,.13],{bones:'head',color:0x24130c,detail:10,turn:[0,q*.42,0]})
    brush([[q*.47,.15],[q*.42,-.12],[q*.3,-.1],[q*.27,.05],[q*.42,.17],[q*.61,.1],[q*.63,-.06],[q*.54,-.17]],[.035,.045,.045,.05,.055,.055,.045,.02],'head',0xffb84a,2.7)
  }
  brush([[.04,.16],[-.02,-.16],[.02,-.34],[.16,-.36],[.2,-.24]],[.06,.07,.075,.06,.03],'head')
  brush([[-.13,-.02],[.15,0]],[.035,.04],'head');brush([[-.12,-.16],[.16,-.13]],[.035,.04],'head')
  brush([[-.46,-.78],[-.02,-.52],[.5,-.8]],[.05,.1,.045],'head')
  brush([[-.8,.55],[-.98,.1],[-.93,-.4],[-.66,-.82],[-.3,-1.02]],[.03,.06,.07,.06,.02],'head')
  brush([[.8,-.35],[.86,-.22]],[.055,.02],'head');brush([[.9,-.55],[.94,-.4]],[.05,.02],'head')
  // Der Mund reißt auf, wenn er ruft.
  s.ball([0,9.42,1.28],[.44,.3,.16],{bones:'maw',color:t=>paint(0xff8a2a,0x241008,smooth(t,.1,.75)),glow:t=>1.5*(1-t),detail:10})
  for(let i=0;i<9;i++) s.blade([(i-4)*.1,9.68-.02*(i-4)**2,1.4],[(i-4)*.11,9.35-rng()*.1,1.46],.09,{bones:'maw',color:t=>paint(0xf2e2bd,0x8c6438,t),rows:2})
  loop([0,9.24,.25],.86,.8,.13,['neck','head'],0,(t,a)=>paint(red,0x5e1512,.5+.5*cos(a*3-t*62)))
  for(let i=0;i<46;i++) {
    const a=i*2.4,r=.72,l=.5+rng()*.5
    s.blade([sin(a)*r,9.2,.25+cos(a)*r],[sin(a)*(r+.55),9.2-l,.25+cos(a)*(r+.5)],.17,{bones:'neck',color:t=>paint(straw,pale,t),flutter:t=>t*.06,face:[sin(a),.4,cos(a)],rows:3})
  }
  // Halme, die aus dem Sack stehen; man sieht sie erst ohne Hut.
  for(let i=0;i<40;i++) {
    const a=i*2.4,r=.5*Math.sqrt(i/40),l=.7+rng()*.7
    s.blade([sin(a)*r,11.3,.25+cos(a)*r],[sin(a)*(r+.6),11.3+l,.1+cos(a)*(r+.6)],.15,{bones:'head',color:t=>paint(straw,pale,t),flutter:t=>t*.1,rows:3,face:[0,.3,1]})
  }

  // Hut: drei Lagen Halme, genäht; der Rand ist ausgefranst.
  const apex:Point=[0,13.35,.3],slope=(r:number)=>13.3-r*.78-.05*r*r
  for(let j=0;j<3;j++) for(let i=0;i<72;i++) {
    const a=(i+j*.33)*tau/72,r0=[.05,.7,1.5][j],r1=[1.5,2.45,3.2][j]+rng()*.22,y=(3-j)*-.035
    s.blade([sin(a)*r0,slope(r0)+y,apex[2]+cos(a)*r0],[sin(a)*r1,slope(r1)+y-(j===2?rng()*.12:0),apex[2]+cos(a)*r1],[.17,.26,.33][j],
      {bones:'hat',rows:4,point:.82,bend:.03,face:[sin(a)*.6,1,cos(a)*.6],color:t=>paint(paint(shade,straw,.3+rng()*.6),pale,.15+t*.45),flutter:j===2?t=>t>.8?.04:0:0})
  }
  for(const [r,w] of [[.55,.05],[1.45,.05],[2.3,.055],[2.95,.08]]) s.tube(Array.from({length:25},(_,i):Point=>{const a=i*tau/24;return [sin(a)*r,slope(r)+.05,apex[2]+cos(a)*r]}),w,{bones:'hat',sides:6,per:2,color:r>2.8?red:0x7a4a20})
  s.ball([0,13.4,.3],[.2,.24,.2],{bones:'hat',color:red})
  for(const q of [-1,1]) s.tube([[q*1.5,11.9,.5],[q*1.2,10.5,.75],[q*.7,9.35,1.05],[q*.1,8.98,1.2]],.055,{bones:'hat',sides:6,color:red})

  // Banner: ein Dorf, das es nicht mehr gibt
  s.tube([[0,6.6,-1.55],[0,10,-1.62],[0,15.2,-1.72]],[.13,.12,.09],{bones:'flag',sides:9,color:(t,a,x,y,z)=>paint(0x4b2c1c,0x8c5b34,grain(x*4,y*.8,z*4)),rough:.1})
  s.tube([[-1.15,14.75,-1.72],[1.15,14.9,-1.72]],[.07,.07],{bones:'flag',sides:7,color:0x5a3822})
  s.ball([0,15.3,-1.72],[.17,.22,.17],{bones:'flag',color:gilt})
  for(let i=0;i<9;i++) {
    const x=(i-4)*.245,l=[5.2,4.4,5.6,3.3,5.9,5,4.1,5.7,3.6][i]
    s.blade([x,14.8,-1.75],[x*1.05,14.8-l,-1.95],.36,{bones:['cloth','hem'],rows:14,point:.8,bend:.03,face:[0,0,-1],flutter:t=>t*t*.45+.021,
      color:(t,e)=>{
        const y=t*l,u=x+e*.15
        // Ähre als Wappen
        const crest=Math.abs(u)<.07 && y>.7 && y<3.2 || y>.7 && y<2 && Math.abs(Math.abs(u)-.28-.12*sin(y*14))<.12
        return paint(crest?0xffe9b0:paint(0xa52b22,0x6e1a1c,t),0x4a2418,smooth(t,.75,1)*.7)
      }})
  }

  // Sense: Stiel aus einem Deichselbaum, Blatt aus der Pflugschar
  const grip=(t:number,a:number,x:number,y:number,z:number)=>paint(0x4a2d1e,0x99683c,grain(x*3,y*.7,z*3)*.9)
  s.tube([[0,1.05,2.5],[.05,4,2.42],[-.04,7,2.56],[0,10,2.46],[0,12.75,2.5]],[.15,.19,.18,.2,.24],{bones:'scythe',sides:12,per:7,color:grip,rough:.12,grit:2.4})
  for(const y of [7.8,5.3]) for(let i=0;i<5;i++) loop([0,y+(i-2)*.15,2.5],.22,.22,.075,'scythe',0,i===2?()=>new T.Color(red):cord)
  s.shard([0,1.5,2.5],[0,.55,2.5],.24,{bones:'scythe',color:0x5d5750,sides:6})
  const steel=(t:number,a:number,x:number,y:number,z:number)=>{
    const edge=smooth(cos(a),-.35,-.85),rust=grain(x*3,y*2.2,z*2.2)
    return paint(paint(0x4a3a38,0x9a5a34,smooth(rust,.45,.8)),0xffefc8,edge*.95)
  }
  s.tube([[0,12.5,1.75],[0,12.75,2.5],[0,12.85,3.7],[0,12.45,5],[0,11.5,6.15],[0,10.3,6.75]],[.3,.62,.72,.6,.38,.02],{bones:'scythe',sides:16,per:8,wide:.14,color:steel,rough:.04,grit:3,
    glow:(t,a)=>cos(a)<-.75?.55:0,form:(t,a)=>cos(a)<0?1+.25*sin(t*PI):.62+.1*sin(t*19)})
  // Alte Schar als Gegengewicht
  s.shard([0,12.45,2.3],[0,13.5,.75],.42,{bones:'scythe',color:0x6a5148,sides:4,waist:.35})
  for(let i=0;i<4;i++) s.ball([0,12.2+i*.27,2.62],[.3,.09,.34],{bones:'scythe',color:i%2?0x3b302e:gilt,detail:8})
  for(let i=0;i<3;i++) s.blade([.05,12.1,2.3-i*.1],[.2-i*.2,10.6-i*.35,2-i*.2],.34,{bones:'scythe',color:t=>paint(0xfff4dc,red,smooth(t,.7,1)),flutter:t=>t*t*.35,rows:6,face:[0,0,-1]})

  // Spatzen. Er hat ihnen nie Angst gemacht.
  for(const [i,[x,y,z]] of ([[-1.75,9.95,.25],[.75,14.85,-1.7],[1.5,12.15,1.1]] as Point[]).entries()) {
    const b=`bird${i}`
    s.ball([x,y+.2,z],[.17,.18,.27],{bones:b,color:t=>paint(0x7a4526,0xf3e3c4,smooth(t,.5,.8)),detail:9,turn:[-.35,0,0]})
    s.ball([x,y+.46,z+.17],[.14,.135,.14],{bones:b,color:t=>t<.42?0x8a3f22:0xf3e6cc,detail:8})
    s.shard([x,y+.45,z+.28],[x,y+.42,z+.43],.045,{bones:b,color:0x2a1c18,sides:4})
    for(const q of [-1,1]) {
      s.ball([x+q*.09,y+.49,z+.27],.025,{bones:b,color:0x0a0606,detail:4})
      s.blade([x+q*.13,y+.3,z+.08],[x+q*.12,y+.12,z-.36],.2,{bones:b,color:t=>paint(0x9a5a2e,0x3a2218,t),face:[q,.4,0],rows:3})
    }
    s.blade([x,y+.13,z-.2],[x,y+.08,z-.56],.13,{bones:b,color:0x4a2c1c,rows:2})
  }

  // Flammen: schlafen bis zur letzten Phase.
  for(let i=0;i<54;i++) {
    const a=i*2.4,head=i<26,r=(head?.75:1.9)*Math.sqrt((i%26+1)/27),l=(head?1.5:1.7)*(.5+rng()*.8)
    const x=sin(a)*r,y=head?11.15-r*.35:9.55-Math.abs(x)*.1,z=(head?.25:-.55)+cos(a)*r*(head?1:.5)
    s.blade([x,y,z],[x*1.25,y+l,z-.55-rng()*.5],.42+rng()*.3,{bones:head?'flame':'blaze',color:t=>paint(0xffd25a,0xff3a0c,smooth(t,.05,.75)),glow:t=>1.9-t*.9,flutter:t=>t*.42,rows:5,point:.3,bend:.2,face:[0,.3,1]})
  }
  return s.rig(parent,hide)
}

type Reins='drop'|'lean'|'twist'|'roll'|'nod'|'look'|'maw'|'frown'|'cross'|'kneel'|'shiver'|'whirl'|'plant'
  |'wx'|'wy'|'wz'|'yaw'|'pitch'|'tilt'|'spin'|'off'|'shed'|'birds'|'blaze'|'hat'
/** Sense aufgestellt, eine Hand am Stiel. */
const hold={wx:2.6,wy:-1,wz:-.5,yaw:0,pitch:.05,tilt:-.12,spin:.7,off:1}
const high={wx:1.3,wy:2.5,wz:-.9,yaw:.1,pitch:-.95,tilt:-.25,spin:0,off:0}
const chopped={wx:.4,wy:.1,wz:.7,yaw:0,pitch:1.45,tilt:0,spin:0,off:0}
const swing=(q:number,u:number)=>({wx:0,wy:0,wz:.2,yaw:q*u,pitch:1.72,tilt:0,spin:q*1.45,off:0})
const still:Record<Reins,number>={drop:.25,lean:0,twist:0,roll:0,nod:0,look:0,maw:0,frown:.5,cross:0,kneel:0,shiver:0,whirl:0,plant:0,...hold,shed:0,birds:1,blaze:0,hat:1}

/** Haltung, Schritt und Griff: Die Sense führt, beide Arme folgen ihr. */
export function tarouBody(parent:T.Object3D,ground:number,hide:Hide,land:(x:number,z:number,speed:number)=>void) {
  const rig=tarouModel(parent,hide),{root}=rig,pose=rein(still)
  const steps=walker([{name:'L',x:-1.6,z:.45,group:0},{name:'R',x:1.6,z:-.35,group:1}],{stride:2.5,lift:1.1,time:.42,land})
  const foot=new T.Vector3(),free=new T.Vector3(),inverse=new T.Matrix4(),hand=new T.Vector3(),held=new T.Vector3()
  const q=new T.Quaternion(),wq=new T.Quaternion(),e=new T.Euler(0,0,0,'YZX'),flat=new T.Quaternion()
  /** Hut in der Luft: Ort in der Welt; sonst sitzt er auf dem Kopf. */
  const hat={fly:false,at:new T.Vector3(),turn:0}
  let yaw=0,breath=0,lag=0,wave=0,flap=0
  root.position.y=ground
  return {rig,root,pose,steps,hat,
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*1.35),slow=sin(breath*.57),shake=sin(breath*43)*.03*v.shiver
      root.rotation.y=yaw+v.whirl*tau
      steps.update(root.position,yaw,dt)
      rig.reset()
      lag=mix(lag,v.twist+v.yaw*.4+(v.plant>.5?-1.2:0),1-Math.exp(-dt*6))
      wave=mix(wave,lag,1-Math.exp(-dt*4))
      flap=mix(flap,v.lean+v.drop*.12,1-Math.exp(-dt*7))
      const [l,r]=steps.feet,up=(l.at.y-r.at.y)*(1-v.plant)
      const hips=rig.get('hips')
      hips.position.y+=-v.drop+air*.04-v.kneel*2.2
      hips.position.x+=up*.12
      hips.rotation.set(v.lean*.25+v.kneel*.1,v.twist*.25,v.roll+up*.035+shake)
      rig.get('chest').rotation.set(v.lean*.75+air*.014,v.twist*.75,-up*.05+slow*.012+shake)
      rig.get('neck').rotation.set(v.nod*.4-v.lean*.3,v.look*.4-v.twist*.25,slow*.02)
      rig.get('head').rotation.set(v.nod*.6-v.lean*.3-air*.015,v.look*.6-v.twist*.3,-lag*.06+slow*.05+shake)
      rig.get('maw').scale.set(.55+.6*v.maw,Math.max(.02,v.maw*(1.25+.12*sin(breath*21))),.4+v.maw)
      for(const g of [-1,1]) {
        const k=g<0?'L':'R'
        rig.get(`brow${k}`).rotation.z=g*(.55*v.frown-.18)
        rig.get(`brow${k}`).position.y-=v.frown*.07
        // Schulterschilde klappen nach, später fallen sie.
        const plate=rig.get(`sode${k}`),off=v.shed
        plate.rotation.set(0,0,g*(.1+.12*Math.abs(lag)+.03*air)+g*off*2.6)
        plate.position.y-=off*off*7.5
        plate.position.x+=g*off*2.2
        plate.scale.setScalar(Math.max(.001,1-smooth(off,.8,1)))
        rig.get(`tas${k}`).rotation.set(0,0,g*(.05+.14*Math.abs(lag))-up*.05)
      }
      rig.get('tasF').rotation.x=-.05-.18*Math.abs(lag)-.55*v.kneel-.25*Math.max(0,v.drop)+v.lean*-.2
      rig.get('tasB').rotation.x=.08+.2*Math.abs(lag)+.2*v.kneel-v.lean*.2
      rig.get('cape').rotation.set(.05+.25*Math.abs(lag)-flap*.35,-lag*.25,lag*.12)
      rig.get('flag').rotation.set(-.12-flap*.25+.012*air,0,-lag*.06)
      rig.get('cloth').rotation.set(.12+flap*.35+.05*sin(breath*1.9),lag*.35,-lag*.1)
      rig.get('hem').rotation.set(.1*sin(breath*1.9-.8),wave*.35,-wave*.14)
      for(let i=0;i<3;i++) {
        const bird=rig.get(`bird${i}`),gone=1-v.birds,hop=Math.max(0,sin(breath*2.3+i*2.1)-.93)*2
        bird.position.y+=hop*.5+gone*(7+i*2)
        bird.position.x+=(i-1.2)*gone*5
        bird.position.z-=gone*(6-i*2)
        bird.rotation.set(gone*-.4+.25*Math.max(0,sin(breath*1.7+i*3)),sin(breath*.8+i*2)*.8*v.birds,sin(breath*31)*gone*.7)
        bird.scale.setScalar(Math.max(.001,smooth(v.birds,0,.25)))
      }
      for(const k of ['flame','blaze']) rig.get(k).scale.set(Math.max(.001,v.blaze),Math.max(.001,v.blaze*(1+.13*sin(breath*13))),Math.max(.001,v.blaze))
      // Sense
      const w=rig.get('scythe')
      w.position.x+=v.wx;w.position.y+=v.wy+air*.03;w.position.z+=v.wz
      w.quaternion.setFromEuler(e.set(v.pitch,v.yaw,v.tilt)).multiply(q.setFromAxisAngle(free.set(0,1,0),v.spin))
      rig.model(w,held,wq)
      for(const g of [1,-1]) {
        const k=g<0?'L':'R'
        hand.set(0,g>0?1.55:-.95,0).applyQuaternion(wq).add(held)
        q.copy(wq)
        if(g<0 && v.off>.001) {
          free.set(-3.3-.2*air-v.twist*.3,4.9-v.drop+.1*air,.9+lag*.5+(r.at.y-ground)*.3)
          hand.lerp(free,v.off);q.slerp(flat,v.off)
        }
        if(v.cross>.001) {
          free.set(g*6.6,8.55-v.drop*.8,.1+air*.05)
          hand.lerp(free,v.cross);q.slerp(flat,v.cross)
        }
        rig.reach(`arm${k}`,`fore${k}`,`hand${k}`,hand,[g*.9,-.55,-.45])
        // Der Daumenballen liegt am Stiel an: Handfläche um die Stange.
        rig.orient(rig.get(`hand${k}`),q)
      }
      root.updateMatrixWorld(true)
      inverse.copy(root.matrixWorld).invert()
      steps.feet.forEach((f,i)=>{
        const g=i?1:-1,k=g<0?'L':'R'
        foot.copy(f.at).applyMatrix4(inverse)
        if(v.plant>.001) foot.lerp(free.set(g*1.9,Math.max(0,sin(v.whirl*tau*2+i*PI))*.35*v.plant,g*-.5),v.plant)
        if(v.kneel>.001) foot.lerp(free.set(g*1.55,0,g<0?1.7:-2.1),v.kneel)
        foot.y+=.45
        rig.reach(`thigh${k}`,`shin${k}`,`foot${k}`,foot,[g*.28,0,1],g>0?.9*v.kneel:0)
      })
      const top=rig.get('hat')
      if(hat.fly) {
        top.position.copy(hat.at).applyMatrix4(inverse)
        top.quaternion.setFromEuler(e.set(.12,hat.turn,.1))
      } else {
        rig.model(rig.get('head'),held,wq)
        top.position.set(0,1.75,0).applyQuaternion(wq).add(held)
        top.quaternion.copy(wq)
      }
      top.scale.setScalar(Math.max(.001,v.hat))
      hide.flash.value=Math.max(0,hide.flash.value-dt*5)
    }}
}

/** Lichtband hinter der Klinge. */
function ribbon(scene:T.Scene,color:number,n=22) {
  const place=new Float32Array(n*6),tone=new Float32Array(n*6),power=new Float32Array(n),index:number[]=[]
  for(let i=0;i<n-1;i++) index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)
  const g=new T.BufferGeometry(),a=new T.BufferAttribute(place,3).setUsage(T.DynamicDrawUsage),b=new T.BufferAttribute(tone,3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',a);g.setAttribute('color',b);g.setIndex(index)
  const m=new T.MeshBasicNodeMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false})
  const mesh=new T.Mesh(g,m),tint=new T.Color(color)
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=2
  scene.add(mesh)
  let live=0
  return {tint,
    push(tip:T.Vector3,root:T.Vector3,strength:number) {
      live=strength>.01?n:live-1
      mesh.visible=live>0
      if(live<=0) {power.fill(0);return}
      place.copyWithin(6,0,(n-1)*6);power.copyWithin(1,0,n-1)
      tip.toArray(place,0);root.toArray(place,3);power[0]=strength
      for(let i=0;i<n;i++) {
        const k=power[i]*(1-i/(n-1))**2
        tone[i*6]=tint.r*k;tone[i*6+1]=tint.g*k;tone[i*6+2]=tint.b*k
        tone[i*6+3]=tint.r*k*.12;tone[i*6+4]=tint.g*k*.12;tone[i*6+5]=tint.b*k*.12
      }
      a.needsUpdate=b.needsUpdate=true
    },
    dispose() {scene.remove(mesh);g.dispose();m.dispose()}}
}

/** Garben auf dem Feld: wachsen, stehen im Weg, werden gemäht. */
type Sheaf={x:number,z:number,size:number,yaw:number,age:number,cut:number}
function sheaves(scene:T.Scene,ground:number,hide:Hide,count=36) {
  const s=new Sculpt(),rng=random(5)
  for(let i=0;i<9;i++) {
    const a=i*2.4,r=.3*Math.sqrt(i/9)
    s.tube([[sin(a)*r*1.5,-.1,cos(a)*r*1.5],[sin(a)*r*.75,.95,cos(a)*r*.75],[sin(a)*r*1.4,1.6,cos(a)*r*1.4]],[.15,.12,.08],{bones:'x',sides:6,per:2,color:paint(straw,shade,rng()*.6)})
  }
  for(let i=0;i<34;i++) {
    const a=i*2.4,r=.12+.3*Math.sqrt(i/34),h=1.35+rng()*.3,l=.75+rng()*.35
    s.blade([sin(a)*r,h,cos(a)*r],[sin(a)*(r+.42),h+l,cos(a)*(r+.42)],.19,{bones:'x',color:t=>paint(straw,pale,t),flutter:t=>t*.07,bend:.18,rows:4,face:[sin(a),.6,cos(a)]})
  }
  s.tube(Array.from({length:9},(_,i):Point=>[sin(i*tau/8)*.3,.98,cos(i*tau/8)*.3]),.07,{bones:'x',sides:6,per:3,color:red})
  const mesh=new T.InstancedMesh(s.geometry(),hide.material,count),pose=new T.Object3D(),list:Sheaf[]=[]
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=mesh.visible=false
  mesh.count=0
  scene.add(mesh)
  return {list,
    plant(x:number,z:number,size:number,delay=0) {
      if(list.length>=count) list.shift()
      list.push({x,z,size,yaw:Math.random()*6,age:-delay,cut:0})
    },
    /** Mäht alles; `each` zeigt den Schnitt. */
    mow(each:(k:Sheaf)=>void) {for(const k of list) if(!k.cut) {k.cut=.001;each(k)}},
    update(dt:number) {
      for(let i=list.length-1;i>=0;i--) {
        const k=list[i]
        k.age+=dt
        if(k.cut && (k.cut+=dt)>1.6) list.splice(i,1)
      }
      list.forEach((k,i)=>{
        const up=k.age<0?.001:Math.max(.001,ease.back(clamp(k.age/.4,0,1))),down=1-smooth(k.cut,1,1.6)
        pose.position.set(k.x,ground,k.z)
        pose.rotation.set(0,k.yaw,0)
        pose.scale.set(k.size*(.6+.4*up)*down+.001,k.size*up*(k.cut?.3:1)*down+.001,k.size*(.6+.4*up)*down+.001)
        pose.updateMatrix()
        mesh.setMatrixAt(i,pose.matrix)
      })
      mesh.count=list.length
      mesh.visible=list.length>0
      mesh.instanceMatrix.needsUpdate=true
    },
    dispose() {scene.remove(mesh);mesh.geometry.dispose();mesh.dispose()}}
}

const lines={
  wake:'Die Ernte ist noch nicht eingebracht. Bleib vom Feld.',
  nobody:'Hier hat seit Jahren niemand gesät.',
  autumn:'Im Herbst kommen sie zurück. Sie kommen immer.',
  alone:'Dann ernte ich eben allein!',
  free:'Es kommt niemand mehr, nicht wahr?',
  there:'Doch. Ich war hier.',
  rest:'Dann lass es wachsen, wie es will.'
}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const land=(x:number,z:number,speed:number)=>{
    const p=Math.min(1,.4+speed*.08)
    sparks.burst('dust',x,arena.y+.2,z,Math.round(5*p+2),{color:0x9a7a48,blend:0xe0c07a,radius:1,rim:true,speed:2.6*p,up:.8,size:1.8*p+.5,life:.9,gravity:-.2})
    sparks.burst('leaf',x,arena.y+.4,z,2,{color:pale,blend:straw,speed:2,up:2,size:.3,life:1.2,gravity:3})
    stage.shake=Math.max(stage.shake,.06*p)
  }
  const hide=skin({scale:.42,stretch:[1.6,.4,1.6],relief:.34,rim:0xffd98a,rimPower:3,contrast:.85,gloss:.2}),meadow=skin({scale:1.1,stretch:[1.6,.4,1.6],relief:.3,rim:0xffe2a0})
  const body=tarouBody(c.scene,arena.y,hide,land),{rig,root,pose,hat}=body
  const wheat=spikes(c.scene,s=>{
    const rng=random(9)
    for(let i=0;i<9;i++) {
      const a=i*2.4,r=.3*Math.sqrt(i/9),h=.8+rng()*.35,x=sin(a)*r,z=cos(a)*r
      s.tube([[x*.6,-.1,z*.6],[x,h*.6,z],[x*1.5,h,z*1.5]],[.022,.018,.012],{bones:'x',sides:4,per:2,color:paint(0xa8812f,straw,rng())})
      s.ball([x*1.6,h+.1,z*1.6],[.055,.16,.055],{bones:'x',color:t=>paint(pale,straw,t),detail:5,flutter:.02,turn:[z,0,-x]})
      s.blade([x,.2,z],[x*3.4,.75,z*3.4],.09,{bones:'x',color:t=>paint(0x9c8a32,straw,t),flutter:t=>t*.03+.001,bend:.25})
    }
  },arena.y,130,meadow)
  const field=sheaves(c.scene,arena.y,meadow)
  const streak=ribbon(c.scene,0xffd98a)
  const pos=root.position,at=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),tip=new T.Vector3(),heel=new T.Vector3()
  const camera=film(arena)
  root.position.set(arena.x,arena.y,arena.z)
  let pace=0,stuck=0,cutting=0,scene:Cut[]=[],bow=0,hinted=false,cue=0
  const tone=new T.Color(1,1,1),tones=[new T.Color(1,1,1),new T.Color(1.5,.82,.5),new T.Color(1.25,.42,.22)]

  const clampField=(p:T.Vector3,r:number)=>{
    const x=p.x-arena.x,z=p.z-arena.z,d=Math.hypot(x,z)
    if(d>r) {p.x=arena.x+x*r/d;p.z=arena.z+z*r/d}
  }
  function face(goal:number,rate:number,dt:number) {
    const d=turn(body.yaw,goal)
    body.yaw+=clamp(d,-rate*dt,rate*dt)
    return Math.abs(d)
  }
  function go(speed:number,dt:number) {
    pace=mix(pace,speed,1-Math.exp(-dt*3))
    pos.x+=sin(body.yaw)*pace*dt
    pos.z+=cos(body.yaw)*pace*dt
    clampField(pos,arena.radius-8)
  }
  const ahead=(d:number)=>{v.set(pos.x+sin(body.yaw)*d,arena.y,pos.z+cos(body.yaw)*d);return v}
  const chaff=(x:number,y:number,z:number,n:number,speed=7)=>
    sparks.burst('leaf',x,y,z,n,{color:view.phase>2?0xff9a3a:pale,blend:view.phase>2?0x6a2a18:straw,speed,up:speed*.45,size:.42,life:1.9,gravity:3,drag:1.2})
  function shout(power=1) {
    rig.at('head',at,0,.4,1.6)
    sparks.ring(pos.x,pos.z,13*power,gold,2.6)
    chaff(at.x,at.y,at.z,Math.round(44*power),10)
    stage.shake=Math.max(stage.shake,.42*power)
  }
  function slam(x:number,z:number,size:number) {
    sparks.burst('dust',x,arena.y+.3,z,12,{color:0x8a6c42,blend:0xd9b877,radius:size*.5,speed:4,up:3,size:2.8,life:1.2,gravity:.4})
    sparks.burst('shard',x,arena.y+.4,z,16,{color:0xffe0a0,speed:9,up:6,size:.45,life:.7})
    sparks.ring(x,z,size,gold,2.4)
  }
  const burning=()=>view.phase>2

  // ---------------------------------------------------------------- Angriffe
  /** Weiter Schnitt von Seite zu Seite. Gut zu parieren. */
  function* mow():Play {
    let q=Math.random()<.5?1:-1
    const n=view.phase>1?view.phase:1
    for(let i=0;i<n;i++) {
      const delay=i?.72:1.05
      duelist.tell('Halmschnitt',delay)
      pose.to({...swing(q,-1.25),twist:-q*.75,lean:.06,drop:.35,nod:.05,look:q*.5},delay*.66,ease.soft)
      yield* wait(delay*.4,(u,dt)=>{face(angleTo(pos,player),2.4,dt);go(i?5:2.4,dt)})
      h.cone(pos.x,pos.z,body.yaw,11,1.05,{delay:delay*.6,hold:.16,damage:16,push:9,color:gold,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.26)}})
      yield* wait(delay*.6-.09,(u,dt)=>go(1,dt))
      cutting=1
      pose.to({yaw:q*1.3,twist:q*.85,lean:.24,drop:.75,look:-q*.3},.27,ease.out)
      yield* wait(.09)
      const p=ahead(7)
      chaff(p.x,arena.y+1,p.z,18,8)
      yield* wait(.2)
      cutting=0
      q=-q
    }
    yield* wait(.3)
    pose.rest(.7,'blaze','birds','shed','hat')
    yield* wait(.55)
  }
  /** Von ganz oben. Danach steckt das Blatt in der Erde, und er zerrt daran. */
  function* chop():Play {
    const n=view.phase>2?2:1
    for(let i=0;i<n;i++) {
      const last=i===n-1,delay=i?.95:1.25
      duelist.tell('Senkrechter Schnitt',delay)
      pose.to({...high,lean:-.24,twist:.2,drop:0,nod:-.2,maw:.35},delay*.55,ease.out)
      yield* wait(delay*.36,(u,dt)=>{face(angleTo(pos,player),2.8,dt);go(2.5,dt)})
      pace=0
      const yaw=body.yaw,x=pos.x+sin(yaw)*2,z=pos.z+cos(yaw)*2
      h.line(x,z,yaw,11.5,4,{delay:delay*.64,hold:.14,damage:24,push:11,color:gold,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.2)},struck:()=>{
        const p=ahead(8.6)
        slam(p.x,p.z,8)
        stage.shake=Math.max(stage.shake,.62)
        for(let k=0;k<12;k++) wheat.rise(x+sin(yaw)*(k+.5)+(Math.random()-.5)*3,z+cos(yaw)*(k+.5)+(Math.random()-.5)*3,1.6+Math.random(),{delay:k*.012,hold:.25,lean:.4})
        if(view.phase>1) h.wave(p.x,p.z,1.5,17,1.5,{delay:.12,damage:12,color:gold})
        if(burning()) h.line(x,z,yaw,11.5,3,{delay:.5,hold:2.6,every:.7,damage:7,color:fire,push:3})
      }})
      yield* wait(delay*.64-.13)
      cutting=1
      pose.to({...chopped,lean:.45,drop:1.4,twist:0,nod:.1,maw:0},.15,ease.in)
      yield* wait(.3)
      cutting=0
      if(!last) yield* wait(.15)
    }
    stuck=view.phase>2?2.1:2.7
    if(!hinted) {hinted=true;c.say('Sie steckt fest. Na dann.','Nami')}
    yield* wait(stuck,u=>{
      const pull=Math.max(0,sin(u*22))
      pose.v.wy=.1+pull*.16;pose.v.lean=.45-pull*.13;pose.v.roll=.05*sin(u*22)
      pose.v.nod=.1-pull*.2
      if(Math.random()<.12) {const p=ahead(8.6);sparks.burst('dust',p.x,arena.y+.3,p.z,1,{color:0x9a7a48,speed:2,up:2,size:1.4,life:.7})}
    })
    stuck=0
    const p=ahead(8.6)
    slam(p.x,p.z,4)
    pose.to({...hold,lean:-.12,drop:.2,roll:0,nod:-.1},.45,ease.back)
    yield* wait(.5)
    pose.rest(.4,'blaze','birds','shed','hat')
  }
  /** Er dreht sich um sich selbst; die Schwaden laufen als Ringe übers Feld. */
  function* harvest():Play {
    const n=view.phase,beat=view.phase>2?[.95,.62]:[.95,.95]
    duelist.tell('Erntewelle',1.2)
    pose.to({...swing(1,-.6),twist:-.7,drop:.7,lean:.14,plant:1,look:.4},.8)
    const ring=(delay:number,i:number)=>h.wave(pos.x,pos.z,4,27,1.6,{delay,hold:1.75,damage:14,color:i%2?0xffe9a8:gold,struck:()=>{
      stage.shake=Math.max(stage.shake,.24)
      sparks.ring(pos.x,pos.z,9,gold)
      // Halme stehen auf, wo die Welle gleich schneidet.
      for(const [r,m] of [[8,12],[13,17],[18,21]]) for(let k=0;k<m;k++) {
        const a=k*tau/m+r
        wheat.rise(pos.x+sin(a)*r,pos.z+cos(a)*r,1.1+Math.random()*.5,{delay:(r-5.2)/13.1,hold:.1,lean:.3})
      }
    }})
    ring(1.2,0)
    yield* wait(.9)
    cutting=1
    for(let i=0;i<n;i++) {
      if(i<n-1) ring(beat[i]+.3,i+1)
      pose.set({whirl:0})
      pose.to({whirl:1,yaw:.3,twist:.2,drop:.95,lean:.2},Math.min(.72,(beat[i]??1)-.02),ease.soft)
      yield* wait(beat[i]??.75)
    }
    cutting=0
    pose.set({whirl:0})
    yield* wait(.35)
    pose.rest(.7,'blaze','birds','shed','hat')
    yield* wait(.9)
  }
  /** Eine Handvoll Halme, hart wie Speere. */
  function* lances():Play {
    const rounds=view.phase>1?2:1
    for(let j=0;j<rounds;j++) {
      const n=5+view.phase*2,delay=j?.75:1
      duelist.tell('Spreulanzen',delay)
      pose.to({twist:-.5,lean:-.1,nod:-.1,off:1,look:.3,roll:-.05},delay*.6)
      yield* wait(.15,(u,dt)=>face(angleTo(pos,player),3,dt))
      const yaw=angleTo(pos,player)
      for(let i=0;i<n;i++) {
        const u=i-(n-1)/2,a=yaw+u*(j?.17:.13)
        at.set(pos.x+cos(yaw)*u*1.25+sin(yaw)*2.6,arena.y+7.4-u*u*.12,pos.z-sin(yaw)*u*1.25+cos(yaw)*2.6)
        const d=Math.max(8,Math.hypot(player.x-pos.x,player.z-pos.z)-1.5),fly=d/19
        h.shot(at,w.set(sin(a)*19,(arena.y+1-at.y)/fly,cos(a)*19),.34,2.4,{delay:delay-.15+Math.abs(u)*.05,damage:10,color:gold,landed:(x,z)=>{
          wheat.rise(x,z,1.3,{hold:.5,lean:.5});chaff(x,arena.y+.5,z,3,4)
        }},.18)
      }
      yield* wait(delay-.2,(u,dt)=>face(angleTo(pos,player),1,dt))
      pose.to({twist:.45,lean:.24,nod:.12},.16,ease.out)
      yield* wait(.45)
    }
    pose.rest(.5,'blaze','birds','shed','hat')
    yield* wait(.6)
  }
  /** Garben wachsen um Nami; ein Schritt, ein Schnitt, und alles liegt. */
  function* fence():Play {
    const delay=1.75
    duelist.tell('Garbenkreis',delay)
    w.copy(player)
    clampField(w,arena.radius-8)
    const x=w.x,z=w.z,start=Math.random()*tau
    pose.to({nod:.2,drop:.5,off:1,twist:.3},.35)
    for(let i=0;i<9;i++) {
      const a=start+i*tau/9
      field.plant(x+sin(a)*5.4,z+cos(a)*5.4,1.25+Math.random()*.2,.1+i*.035)
      sparks.burst('dust',x+sin(a)*5.4,arena.y+.2,z+cos(a)*5.4,2,{color:0x8a6c42,speed:2,up:2,size:1.5,life:.8})
    }
    h.circle(x,z,6.6,{delay,damage:22,unblockable:true,quiet:true,push:10,struck:()=>{
      field.mow(k=>chaff(k.x,arena.y+1.4,k.z,7,8))
      stage.shake=Math.max(stage.shake,.5)
      sparks.ring(x,z,9,gold,3)
      if(view.phase>1) h.wave(x,z,2,18,1.5,{delay:.25,damage:12,color:gold})
    }})
    yield* wait(.45,(u,dt)=>face(Math.atan2(x-pos.x,z-pos.z),4,dt))
    pose.to({...swing(-1,-1.3),twist:.8,lean:0,drop:.5,nod:0},.6)
    // Ein Riesenschritt bis auf Schnittweite
    const from=pos.clone(),d=Math.hypot(x-pos.x,z-pos.z),k=clamp((d-7.5)/Math.max(d,.1),-.4,1)
    yield* wait(delay-.45-.12,(u,dt)=>{
      pos.x=mix(from.x,x+(from.x-x)*(1-k),ease.soft(u));pos.z=mix(from.z,z+(from.z-z)*(1-k),ease.soft(u))
      clampField(pos,arena.radius-7)
      face(Math.atan2(x-pos.x,z-pos.z),4,dt)
    })
    cutting=1
    pose.to({yaw:-1.35,twist:-.9,lean:.26,drop:.9},.28,ease.out)
    yield* wait(.4)
    cutting=0
    yield* wait(.5)
    pose.rest(.8,'blaze','birds','shed','hat')
    yield* wait(.8)
  }
  /** Der Pflug zieht Furchen durchs ganze Feld, dann die Reihen dazwischen. */
  function* furrows():Play {
    duelist.tell('Furchenzug',1.35)
    pose.to({...hold,wy:.7,wz:.2,wx:1.6,nod:-.15,lean:-.1,off:0,maw:.5},.7,ease.out)
    yield* wait(.25,(u,dt)=>face(angleTo(pos,player),3,dt))
    const yaw=body.yaw,sx=cos(yaw),sz=-sin(yaw),dx=sin(yaw),dz=cos(yaw)
    // Reihen an Nami ausrichten, damit die erste sie wirklich meint.
    const mid=(player.x-arena.x)*sx+(player.z-arena.z)*sz
    const row=(shift:number,delay:number)=>{
      for(let i=-4;i<=4;i++) {
        const o=mid+i*5.6+shift,reach=Math.sqrt(Math.max(0,25*25-o*o))
        if(reach<5) continue
        const x=arena.x+sx*o-dx*reach,z=arena.z+sz*o-dz*reach
        h.line(x,z,yaw,reach*2,2.9,{delay,hold:.3,damage:15,color:burning()?fire:gold,quiet:true,struck:()=>{
          for(let k=0;k<reach*2;k+=2.7) wheat.rise(x+dx*k+(Math.random()-.5),z+dz*k+(Math.random()-.5),1.5+Math.random()*.7,{delay:k*.004,hold:.25,yaw,lean:.3})
        }})
      }
    }
    row(0,1.1)
    yield* wait(.95)
    pose.to({wy:-1,lean:.2,drop:.8,nod:.15,maw:0},.15,ease.in)
    yield* wait(.15)
    stage.shake=Math.max(stage.shake,.5)
    slam(pos.x+sx*2.6+dx*2,pos.z+sz*2.6+dz*2,8)
    row(2.8,.85)
    if(view.phase>2) {
      yield* wait(.8)
      row(0,.85)
    }
    yield* wait(.85)
    stage.shake=Math.max(stage.shake,.4)
    yield* wait(.45)
    pose.rest(.6,'blaze','birds','shed','hat')
    yield* wait(.9)
  }
  /** Der Hut fliegt hinaus, wartet, und kommt zurück. */
  function* toss():Play {
    duelist.tell('Hutwurf',1)
    pose.to({off:.4,lean:-.15,twist:-.7,nod:-.1},.6)
    yield* wait(.3,(u,dt)=>face(angleTo(pos,player),3,dt))
    const yaw=body.yaw,far=clamp(Math.hypot(player.x-pos.x,player.z-pos.z)+6,13,24),n=8
    const from=new T.Vector3(pos.x+sin(yaw)*3,arena.y+1.5,pos.z+cos(yaw)*3),to=new T.Vector3(pos.x+sin(yaw)*far,arena.y+1.5,pos.z+cos(yaw)*far)
    clampField(to,arena.radius-2)
    const run=(a:T.Vector3,b:T.Vector3,lead:number)=>{
      for(let i=0;i<n;i++) {
        const u=(i+.5)/n
        h.circle(mix(a.x,b.x,u),mix(a.z,b.z,u),2.7,{delay:lead+u*.62,damage:11,push:6,color:gold,quiet:true,height:2.4})
      }
    }
    const glide=(a:T.Vector3,b:T.Vector3)=>(u:number,dt:number)=>{
      hat.at.lerpVectors(a,b,u)
      hat.turn+=dt*24
      sparks.burst('leaf',hat.at.x,hat.at.y,hat.at.z,1,{color:pale,blend:straw,speed:5,size:.36,life:1,gravity:2,radius:2})
      if(Math.random()<.5) sparks.burst('glow',hat.at.x,hat.at.y,hat.at.z,1,{color:gold,speed:1,size:3.4,life:.25,shine:.7})
    }
    run(from,to,.75)
    yield* wait(.45)
    rig.at('hat',hat.at)
    w.copy(hat.at)
    hat.fly=true
    const start=w.clone()
    pose.to({twist:.6,lean:.2},.2,ease.out)
    yield* wait(.3,(u,dt)=>{hat.at.lerpVectors(start,from,ease.in(u));hat.turn+=dt*18})
    yield* wait(.62,glide(from,to))
    yield* wait(.25,(u,dt)=>{hat.turn+=dt*24})
    // Zurück: über Namis neuen Platz, dann heim.
    const via=player.clone().setY(arena.y+1.5),home=new T.Vector3(pos.x,arena.y+1.5,pos.z)
    clampField(via,arena.radius-2)
    const curve=new T.QuadraticBezierCurve3(to,via.multiplyScalar(2).sub(w.copy(to).add(home).multiplyScalar(.5)),home)
    for(let i=0;i<n;i++) {const p=curve.getPoint((i+.5)/n);h.circle(p.x,p.z,2.7,{delay:.7+(i+.5)/n*.7,damage:11,push:6,color:0xffe9a8,quiet:true,height:2.4})}
    yield* wait(.7,(u,dt)=>{hat.turn+=dt*(24+u*14);hat.at.y=arena.y+1.5+sin(u*PI)*.7})
    yield* wait(.7,(u,dt)=>{glide(from,to)(0,dt);curve.getPoint(u,hat.at)})
    rig.at('head',w,0,1.75,0)
    const last=hat.at.clone(),crown=w.clone()
    pose.to({off:.4,lean:0,twist:0,nod:.15},.3)
    yield* wait(.3,(u,dt)=>{hat.at.lerpVectors(last,crown,ease.out(u));hat.at.y+=sin(u*PI)*2;hat.turn+=dt*16})
    hat.fly=false
    pose.rest(.5,'blaze','birds','shed','hat')
    yield* wait(.7)
  }
  /** Alles auf einmal. Nur hinter den Garben ist der Schnitt taub. */
  function* last():Play {
    const delay=2.4
    duelist.tell('Der letzte Schnitt',delay)
    if(pose.v.kneel>0) pose.to({kneel:0},.2)
    pose.to({...high,wy:2.9,nod:-.3,lean:-.15,maw:1},.6,ease.out)
    const start=angleTo(pos,player)+(Math.random()<.5?.55:-.55),gap=.23
    for(let i=0;i<4;i++) {
      const a=start+i*PI/2
      for(const [r,o,z] of [[6.5,0,1.7],[7.7,-.13,1.4],[7.7,.13,1.4]]) field.plant(pos.x+sin(a+o)*r,pos.z+cos(a+o)*r,z,.1+i*.06)
      h.cone(pos.x,pos.z,a+PI/4,34,PI/4-gap,{delay,hold:.2,damage:26,unblockable:true,push:12,quiet:true,height:7})
    }
    c.say('Hinter die Garben!','Nami')
    yield* wait(.7)
    pose.to({...swing(1,-.8),twist:-.8,plant:1,drop:.8,lean:.1,maw:.3},.5)
    yield* wait(delay-.7-.42,()=>{
      rig.at('scythe',at,0,6,2)
      sparks.burst('glow',at.x,at.y,at.z,1,{color:fire,speed:2,size:2.2,life:.4,radius:1.4})
      hide.heat.value=mix(hide.heat.value,2,.05)
    })
    cutting=1.6
    pose.set({whirl:0})
    pose.to({whirl:1,yaw:.4,twist:.3,drop:1.1,lean:.25},.62,ease.out)
    yield* wait(.42)
    field.mow(k=>chaff(k.x,arena.y+1.4,k.z,8,9))
    stage.shake=Math.max(stage.shake,.8)
    for(const r of [12,20,28]) sparks.ring(pos.x,pos.z,r,r>15?fire:0xffe9a8,3.2)
    for(let i=0;i<44;i++) {
      const a=i*2.4,r=5+18*Math.sqrt(i/44),o=Math.abs(((turn(start,a)+tau)%(PI/2)+PI/4)%(PI/2)-PI/4)
      if(o>gap) {wheat.rise(pos.x+sin(a)*r,pos.z+cos(a)*r,1.6,{hold:.15,lean:.6,yaw:a,delay:r*.01});sparks.burst('shard',pos.x+sin(a)*r,arena.y+.6,pos.z+cos(a)*r,1,{color:fire,up:9,speed:3,size:.6,life:.8})}
    }
    yield* wait(.4)
    cutting=0
    pose.set({whirl:0})
    hide.heat.value=1
    // Außer Atem: Hier ist er offen.
    stuck=2
    pose.to({...hold,lean:.42,nod:.35,drop:1.1,plant:0,maw:.5,twist:0,off:0,wz:.6},.5)
    yield* wait(2,u=>{pose.v.maw=.35+.3*sin(u*24)})
    stuck=0
    pose.rest(.6,'blaze','birds','shed','hat')
    yield* wait(.5)
  }

  const duelist=duel(c,{
    max:1350,poise:300,gates:[.66,.33],pause:[1.4,1.05,.8],stagger:5,
    moves:[
      {name:'mow',run:mow,far:12,weight:1.3},{name:'chop',run:chop,far:15,weight:1.6,again:6},
      {name:'harvest',run:harvest,weight:1.3,again:7},{name:'lances',run:lances,near:7,weight:1,again:5},
      {name:'fence',run:fence,weight:1.1,again:10},
      {name:'furrows',run:furrows,from:2,again:11,weight:1.5},{name:'toss',run:toss,near:5,from:2,until:2,again:9,weight:1.9},
      {name:'last',run:last,from:3,again:17,weight:2}
    ],
    roam(dt) {
      const d=Math.hypot(player.x-pos.x,player.z-pos.z),yaw=angleTo(pos,player),off=face(yaw,1.05+view.phase*.2,dt)
      go(d>8.5 && off<.8?3.4+view.phase*.6:d<4?-1.6:0,dt)
      pose.v.look=mix(pose.v.look,clamp(turn(body.yaw,yaw),-.9,.9),1-Math.exp(-dt*4))
    },
    broke() {
      stuck=cutting=0
      field.mow(k=>chaff(k.x,arena.y+1,k.z,3))
      hat.fly=false
      pose.set({whirl:0})
      pose.to({...hold,plant:0,kneel:1,drop:.2,lean:.35,nod:.5,maw:.5,frown:-.2,twist:0,roll:0,off:0,wz:.5,wx:1.9},.55,ease.out)
      hide.heat.value=.4
      sparks.ring(pos.x,pos.z,11,0xfff0c0,3)
      rig.at('chest',at,0,1,1.5)
      sparks.burst('shard',at.x,at.y,at.z,30,{color:0xfff0c0,blend:gold,speed:12,up:3,size:.6,life:.8})
      chaff(at.x,at.y,at.z,40,10)
    },
    rose() {
      hide.heat.value=1
      pose.rest(.7,'blaze','birds','shed','hat')
      h.wave(pos.x,pos.z,3,15,1.5,{delay:.6,damage:10,color:gold})
    },
    fell() {
      stuck=cutting=0
      field.mow(k=>chaff(k.x,arena.y+1,k.z,3))
      pose.set({whirl:0})
      pose.to({...hold,plant:0,kneel:1,drop:.45,lean:.5,nod:.55,maw:.25,frown:-.6,twist:0,roll:0,off:0,wz:.5,wx:1.9,blaze:.35,shiver:.5},.9,ease.out)
      hide.heat.value=.35
      c.say('Der Splitter steckt zwischen den Brettern. Halt still.','Nami')
    },
    armor:()=>stuck>0?1.5:1,
    struck(blow:Blow,damage) {
      hide.flash.value=blow.finisher?1.4:.7
      v.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+v.x*2,z=pos.z+v.z*2,y=blow.from.y+1.3
      sparks.burst('shard',x,y,z,blow.finisher?32:7,{color:0xfff2c4,blend:straw,speed:blow.finisher?13:7,up:2,size:.4,life:.5})
      chaff(x,y+.6,z,blow.finisher?26:5,5)
      if(stuck>0 && damage>0) duelist.shake(.04)
    }
  })
  duelist.stand(pos)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[10,1,24],to:[6,1.2,21],look:[0,7.6,0],lookTo:[0,8,0],fov:46},
    {at:3,from:[-1.9,8.3,7.6],to:[-1.1,8.7,6],look:[0,9.9,.8],lookTo:[0,10,.8],fov:38,ease:ease.line},
    {at:5.7,from:[9,2.2,11],to:[11.5,2.6,13],look:[1,7,1],lookTo:[1,7.8,1],fov:50},
    {at:8,from:[3,1.3,16.5],to:[1.2,2.2,14],look:[0,8.4,1],lookTo:[0,9,1],fov:52,ease:ease.out}
  ]
  const ending=11.8,rest={...still,cross:1,nod:.75,frown:-.3,drop:-.05,wx:3.6,wy:-1.35,wz:.2,tilt:.06,spin:1.1,pitch:.04}
  const once=(n:number,t:number,at:number,f:()=>void)=>{if(cue===n && t>=at) {cue++;f()}}
  const shift=([x,y,z]:Point):Point=>[x+(pos.x-arena.x)*cos(bow)-(pos.z-arena.z)*sin(bow),y,z+(pos.x-arena.x)*sin(bow)+(pos.z-arena.z)*cos(bow)]
  const local=(cuts:Cut[])=>cuts.map(s=>({...s,from:shift(s.from),to:s.to && shift(s.to),look:shift(s.look),lookTo:s.lookTo && shift(s.lookTo)}))
  function settle(dt:number) {
    body.update(dt)
    wheat.update(dt)
    field.update(dt)
    rig.at('scythe',tip,0,4.3,4.2)
    rig.at('scythe',heel,0,6,.4)
    streak.push(tip,heel,cutting*(burning()?1.5:1.1))
    if(cutting && dt>0) sparks.burst('leaf',tip.x,tip.y,tip.z,1,{color:burning()?fire:pale,blend:straw,speed:2,size:.4,life:1.1,gravity:2})
  }
  function season(dt:number) {
    tone.lerp(tones[view.phase-1],1-Math.exp(-dt*1.6))
    hide.season.value.copy(tone);meadow.season.value.copy(tone)
  }
  /** Funken steigen aus dem brennenden Stroh. */
  function embers(dt:number) {
    if(!burning() || Math.random()>dt*22) return
    rig.at(Math.random()<.5?'flame':'blaze',at,(Math.random()-.5)*2,.6,0)
    sparks.burst('glow',at.x,at.y,at.z,1,{color:fire,blend:0xffd27a,speed:1.2,up:3,size:.55,life:1.4,gravity:-1,radius:.8})
  }
  pose.set(rest)
  hide.heat.value=.1
  settle(0)

  return {
    name:view.name,position:pos,radius:2.4,height:10,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=gold;stage.mood.strength=smooth(t,0,3)*.45;stage.mood.dark=.2*smooth(t,0,3)
      if(t>900) {
        cue=0
        pose.set(still)
        cutting=0
        hide.heat.value=1
        settle(0)
        return true
      }
      camera.play(t,intro,ending)
      hide.heat.value=.1+.9*smooth(t,3.7,4.3)+.7*smooth(t,8.6,9)*(1-smooth(t,10.4,11.4))
      once(0,t,.8,()=>chaff(arena.x,arena.y+6,arena.z+3,12,3))
      once(1,t,3.7,()=>{pose.to({nod:.12,frown:.4},1.1,ease.soft);stage.shake=.1;chaff(arena.x,arena.y+9,arena.z+1,14,3)})
      once(2,t,4.4,()=>c.say(lines.wake))
      // Die Arme fallen, eine Hand schließt sich um den Stiel.
      once(3,t,6,()=>{pose.to({cross:0,drop:.6},.85,ease.in);pose.to({...hold},1.2)})
      once(4,t,6.85,()=>{stage.shake=.4;pose.to({drop:.25,nod:-.05},.7,ease.back);land(arena.x+2.6,arena.z+1.6,9);chaff(arena.x,arena.y+7,arena.z+1,26,6)})
      once(5,t,8.1,()=>pose.to({...high,lean:-.22,nod:-.2,drop:0,frown:1},.7,ease.out))
      once(6,t,8.75,()=>{pose.to({maw:1,nod:-.35},.2);shout(1.5);c.card()})
      once(7,t,10,()=>{cutting=1;pose.to({...chopped,lean:.45,drop:1.4,nod:.05,maw:.1},.2,ease.in)})
      once(8,t,10.2,()=>{
        cutting=0
        stage.shake=.8
        slam(arena.x,arena.z+8.6,13)
        for(let i=0;i<60;i++) {const a=i*2.4,r=2.5+20*Math.sqrt(i/60);wheat.rise(arena.x+sin(a)*r,arena.z+cos(a)*r,1.4+Math.random(),{delay:r*.02,hold:.5,lean:.25})}
      })
      once(9,t,11,()=>pose.rest(.75))
      once(10,t,11.05,()=>c.say(lines.nobody,'Nami'))
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      duelist.fight(dt)
      season(dt)
      embers(dt)
      for(const f of body.steps.feet) if(f.at.y<arena.y+.8) block(player,f.at.x,f.at.z,.9,arena.y+4)
      for(const k of field.list) if(!k.cut && k.age>.1) block(player,k.x,k.z,.62*k.size,arena.y+1.7*k.size)
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0
        cutting=stuck=0
        hat.fly=false
        field.mow(k=>chaff(k.x,arena.y+1,k.z,3))
        bow=body.yaw
        camera.reset()
        scene=local(phase===2?[
          {at:0,from:[4.4,3.6,12],to:[3.4,4.6,10.5],look:[0,8,1],lookTo:[0,9.4,.8],fov:50,blend:.35},
          {at:1.8,from:[-2.5,1.4,14],to:[-1.4,2.2,15.5],look:[0,8,1],lookTo:[0,8.4,1],fov:54}
        ]:[
          {at:0,from:[-2.6,5.6,9.5],to:[-1.8,6.8,7.8],look:[0,9,1],lookTo:[0,10.2,.8],fov:48,blend:.35},
          {at:1.9,from:[1.5,1.3,14.5],to:[.8,2.4,16.5],look:[0,9,0],lookTo:[0,9,0],fov:56}])
        pose.set({whirl:0})
        pose.to({...hold,kneel:0,plant:0,lean:.2,nod:.12,drop:.9,twist:0,maw:0,roll:0,cross:0,shiver:1},.45,ease.out)
      }
      const start=()=>duelist.next(phase===2?'furrows':'last')
      if(t>900) {
        const v=phase===2?{...still,shed:1,birds:0}:{...still,shed:1,birds:0,hat:0,blaze:1}
        pose.set(v)
        hat.fly=false
        hide.heat.value=1
        hide.season.value.copy(tone.copy(tones[phase-1]));meadow.season.value.copy(tone)
        settle(0)
        start()
        return true
      }
      camera.play(t,scene,4.1,bow)
      hide.heat.value=1+1.3*smooth(t,.5,1.9)*(1-smooth(t,3,3.9))
      once(0,t,.5,()=>c.say(phase===2?lines.autumn:lines.alone))
      if(phase===2) once(1,t,1,()=>{pose.to({birds:0},1.6,ease.in);rig.at('hat',at);chaff(at.x,at.y,at.z,10,4)})
      else once(1,t,1,()=>{rig.at('hat',at);hat.at.copy(at);hat.turn=body.yaw;hat.fly=true;pose.to({hat:0},1.5,ease.in);pose.to({blaze:.5},.8)})
      if(hat.fly) {
        hat.at.y+=dt*5.5;hat.at.x-=dt*2.4;hat.turn+=dt*9
        for(let i=0;i<2;i++) sparks.burst('glow',hat.at.x,hat.at.y,hat.at.z,1,{color:fire,blend:0xffd27a,speed:2,size:1.6,life:.6,radius:2})
        if(pose.v.hat<=.01) hat.fly=false
      }
      if(t>1.4) season(dt*2.6)
      once(2,t,1.95,()=>{
        pose.to({...high,wy:2.9,lean:-.28,nod:-.4,maw:1,shiver:.2,drop:0,frown:1},.4,ease.out)
        pose.to(phase===2?{shed:1}:{blaze:1.35},phase===2?.75:.4,phase===2?ease.in:ease.back)
        shout(1.6)
        if(phase===3) for(let i=0;i<3;i++) {rig.at('blaze',at,(i-1)*1.6,.8,0);sparks.burst('glow',at.x,at.y,at.z,16,{color:fire,blend:0xffe08a,speed:6,up:4,size:1.5,life:1})}
      })
      once(3,t,2.75,()=>{if(phase===2) for(const q of [-1,1]) {rig.at(q<0?'sodeL':'sodeR',at);slam(at.x,at.z,3.5)}})
      once(4,t,3.35,()=>{pose.to({...hold,wy:-1,lean:.22,nod:.1,drop:.9,maw:.2,blaze:phase===3?1:0},.2,ease.in)})
      once(5,t,3.55,()=>{
        stage.shake=.65
        slam(pos.x,pos.z,15)
        for(let i=0;i<50;i++) {const a=i*2.4,r=3+18*Math.sqrt(i/50);wheat.rise(pos.x+sin(a)*r,pos.z+cos(a)*r,1.3+Math.random()*.8,{delay:r*.018,hold:.4,lean:.25})}
        pose.rest(.6,'blaze','birds','shed','hat')
      })
      embers(dt)
      settle(dt)
      if(t<4.1) return false
      pose.to({blaze:phase===3?1:0},.2)
      start()
      return true
    },
    outro(t,dt) {
      if(t<=dt) {
        cue=0
        cutting=stuck=0
        bow=body.yaw
        camera.reset()
        stage.mood.strength=.45
        scene=local([
          {at:0,from:[3.4,4.6,9.5],to:[2.2,4.8,8],look:[0,5.3,1.4],lookTo:[0,6.4,1.2],fov:42},
          {at:4,from:[-2.2,7,8.6],to:[-1.5,8.2,7.2],look:[0,7.2,.6],lookTo:[0,9.6,.4],fov:42},
          {at:8.2,from:[7,1.2,17],to:[9,2.4,23],look:[0,6.6,0],lookTo:[0,8.6,0],fov:48}])
      }
      if(t>900) return true
      camera.play(t,scene,13.2,bow)
      rig.at('chest',at,0,1.4,1.9)
      once(0,t,.15,()=>{
        sparks.ring(at.x,at.z,12,0xeafff4,3.4,at.y)
        sparks.burst('shard',at.x,at.y,at.z,60,{color:0xd8fff0,blend:0xbfffe6,speed:15,size:.6,life:1.1,gravity:2})
        pose.to({shiver:0,maw:0,blaze:0,nod:.4,lean:.32},1.6)
      })
      if(t>1 && t<4) sparks.burst('glow',at.x,at.y+smooth(t,1,4)*3.6,at.z,1,{color:0xd8fff0,speed:.5,size:1.5,life:.5})
      if(t>1.6) {tone.lerp(tones[0],1-Math.exp(-dt*1.2));hide.season.value.copy(tone);meadow.season.value.copy(tone)}
      hide.heat.value=.25+.5*smooth(t,3.4,5)*(1-smooth(t,9,11))
      stage.mood.dark=.2*(1-smooth(t,2,6))
      once(1,t,4.1,()=>{pose.to({nod:.05,frown:-1},1.4);c.say(lines.free)})
      once(2,t,6.6,()=>{c.say(lines.there,'Nami');pose.to({nod:.2},.9)})
      // Er stellt sich wieder hin, wie man ihn einst aufgestellt hat. Die Spatzen kommen zurück.
      once(3,t,8.2,()=>{pose.to({...rest,frown:-1,nod:.1,birds:0},1.9);pose.to({birds:1},2.4,ease.out)})
      once(4,t,8.9,()=>{
        c.say(lines.rest)
        for(let i=0;i<120;i++) {const a=i*2.4,r=2+19*Math.sqrt(i/120);wheat.rise(pos.x+sin(a)*r,pos.z+cos(a)*r,1.2+Math.random()*.7,{delay:r*.07,hold:9,lean:.12,wide:1.3})}
      })
      const fade=smooth(t,10.4,12.9)
      hide.gone.value=fade*1.02
      hide.edge.value.set(0xffe9a0)
      if(fade>0 && fade<1) for(let i=0;i<2;i++) sparks.burst('leaf',pos.x+(Math.random()-.5)*7,arena.y+2+Math.random()*10,pos.z+(Math.random()-.5)*4,1,{color:pale,blend:0xffc95a,up:3,speed:1.8,size:.45,life:2.6,gravity:-1,drag:.6})
      settle(dt)
      return t>=13.2
    },
    dispose() {
      streak.dispose()
      field.dispose()
      wheat.dispose()
      rig.dispose()
    }
  }
}

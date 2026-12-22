import * as T from 'three/webgpu'
import { type Blow, type Defence, stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait, walker } from './shared-duel'
import { grain, Sculpt, skin, type Hide, type Rig } from './shared-sculpt'
import { spikes } from './shared-spikes'

const {sin,cos,PI}=Math
const teal=0x14a08c,navy=0x1b2f7a,violet=0x7a3fb0,rose=0xff5f86,coral=0xff8a5c,pearl=0xffe9e2,sea=0x7ff0e4,gilt=0xf0bd62,flesh=0xe8707c

const tailLinks=6
/** Panzerteile je Stufe, in der Reihenfolge, in der sie abplatzen. */
const stages=[['shellL'],['shellR'],['helm','back'],['plate']] as const

/** Fangschreckenkrebs, aufgerichtet wie eine Kriegerin, 10 m. Zwischen den Stielaugen sitzt eine Maske aus Perlmutt. */
export function kaidaModel(parent:T.Object3D,hide:Hide):Rig {
  const s=new Sculpt(),rng=random(77)
  s.bone('body',null,[0,3.2,-.6]).bone('waist','body',[0,3.9,-.2]).bone('chest','waist',[0,5.4,.1]).bone('neck','chest',[0,7,.35]).bone('head','neck',[0,7.45,.5])
    .bone('jaw','head',[0,7.5,1.15]).bone('helm','head',[0,8.3,.3]).bone('plate','chest',[0,5.9,1.1]).bone('back','chest',[0,6.2,-.8]).bone('sash','waist',[0,4.1,.8])
  for(let i=0;i<tailLinks;i++) s.bone(`a${i}`,i?`a${i-1}`:'body',[0,[3.05,2.75,2.35,2,1.8,1.75][i],-1.3-i*1.12])
  s.bone('fan',`a${tailLinks-1}`,[0,1.75,-7.7])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.bone(`arm${k}`,'chest',[q*1.6,6.6,.3]).bone(`fore${k}`,`arm${k}`,[q*3.2,5.5,.3]).bone(`fist${k}`,`fore${k}`,[q*3.2,3.4,1])
      .bone(`shell${k}`,'chest',[q*1.9,7,.2]).bone(`brow${k}`,'head',[q*.26,8.02,1.3])
      .bone(`eye${k}`,'head',[q*.55,8.25,.85]).bone(`pad${k}`,'head',[q*.62,7.6,.95])
      .bone(`feel${k}0`,'head',[q*.24,8.4,1.05]).bone(`feel${k}1`,`feel${k}0`,[q*.9,10,1.5]).bone(`feel${k}2`,`feel${k}1`,[q*1.9,11,.6])
      .bone(`hand${k}`,'chest',[q*.55,5.1,1.25])
    for(let i=0;i<3;i++) {
      const z=.35-i*.95,f=[1.5,-.7,-2.9][i]
      s.bone(`hip${k}${i}`,'body',[q*.85,3.1,z]).bone(`shin${k}${i}`,`hip${k}${i}`,[q*2.5,3.6,mix(z,f,.6)]).bone(`toe${k}${i}`,`shin${k}${i}`,[q*3.35,.1,f])
    }
  }

  // Schillern: Farbe wandert mit Ort und Rauschen durch Türkis, Nachtblau, Violett und einen Hauch Rosé.
  const hues=[0x0f8f86,0x14698f,navy,0x4b2f8f,0xb8407e,0x55308c,0x16508f,0x1aa594].map(c=>new T.Color(c))
  const shimmer=(x:number,y:number,z:number,shift=0)=>{
    const u=(((y*.16+z*.1+Math.abs(x)*.15+grain(x*.6,y*.6,z*.6)*.6+shift)%1)+1)%1*hues.length,i=Math.floor(u)
    return paint(hues[i%hues.length],hues[(i+1)%hues.length],smooth(u-i,.2,.8))
  }
  /** Schale mit Leopardenflecken und hellem Rand. */
  const shell=(shift=0,rim=0xffb27a,edge=(t:number)=>smooth(t,.86,.96))=>(t:number,a:number,x:number,y:number,z:number)=>{
    const n=grain(x*2.1+9,y*2.1,z*2.1),ring=smooth(n,.66,.7)*(1-smooth(n,.74,.8))
    return paint(paint(shimmer(x,y,z,shift),0x12204a,ring*.75),rim,edge(t))
  }
  const soft=(t:number,a:number,x:number,y:number,z:number)=>paint(paint(flesh,0xffb9a0,grain(x*1.6,y*1.6,z*1.6)),0x9a3358,smooth(-z,0,1.4)*.7)
  const vein=(t:number,a:number)=>.16*smooth(sin(a*5+t*13)+sin(a*3-t*9),.9,1.7)
  /** Bogenschiene um den Leib, a von vorn gemessen. */
  const band=(bones:string|readonly string[],cx:number,cy:number,cz:number,rx:number,rz:number,a0:number,a1:number,h:number,o:{shift?:number,tilt?:number,color?:(t:number,a:number,x:number,y:number,z:number)=>T.Color,thin?:number,glow?:number}={})=>
    s.tube(Array.from({length:9},(_,i):Point=>{const a=mix(a0,a1,i/8);return [cx+sin(a)*rx,cy-(o.tilt??0)*cos(a),cz+cos(a)*rz]}),[h*.25,h*.8,h,h,h,h,h,h*.8,h*.25],{bones,sides:10,per:3,wide:o.thin??.34,
      color:o.color??((t,a,x,y,z)=>paint(shimmer(x,y,z,o.shift??0),0xffc08a,smooth(-cos(a),.55,.9))),glow:o.glow??0})
  /** Korallenast. */
  const branch=(bones:string,from:Point,dir:Point,length:number,w:number,depth:number,tone:number=rose)=>{
    const d=new T.Vector3(...dir).normalize(),end:Point=[from[0]+d.x*length,from[1]+d.y*length,from[2]+d.z*length]
    const mid:Point=[mix(from[0],end[0],.5)+(rng()-.5)*length*.2,mix(from[1],end[1],.5)+length*.06,mix(from[2],end[2],.5)+(rng()-.5)*length*.2]
    s.tube([from,mid,end],[w,w*.8,w*.52],{bones,sides:7,per:3,rough:.22,grit:6,color:t=>paint(tone,pearl,(depth?0:smooth(t,.4,1))*.85+t*.12),glow:t=>depth?0:.22*t})
    if(!depth) {s.ball(end,w*.68,{bones,color:pearl,glow:.3,detail:5});return}
    const n=depth>1?3:2
    for(let i=0;i<n;i++) {
      const v=d.clone().applyAxisAngle(new T.Vector3(.2,.1,1).normalize(),(i-(n-1)/2)*.95+(rng()-.5)*.4).applyAxisAngle(new T.Vector3(0,1,0),(rng()-.5)*1.1)
      branch(bones,i===1?mid:end,[v.x,Math.max(-.1,v.y),v.z],length*(.6+rng()*.18),w*.62,depth-1,tone)
    }
  }

  // Schwanz: sechs Ringe, die sich übereinanderschieben
  for(let i=0;i<tailLinks;i++) {
    const at=s.rest.get(`a${i}`)!,k=1-i*.075,z=at.z,y=at.y
    s.tube([[0,y+.02,z+.55],[0,y,z+.1],[0,y-.05,z-.5],[0,y-.1,z-1],[0,y-.12,z-1.28]],[.86*k,1.02*k,1.1*k,1.14*k,1.05*k],{bones:`a${i}`,sides:30,per:4,wide:1.22,color:shell(i*.11),
      form:(t,a)=>1+.05*cos(a*8)*smooth(t,.2,.7)+(t>.8?.05:0)+(Math.abs(turn(a,0))<.35?.05:0)})
    s.ball([0,y-.25*k,z-.35],[1*k,.75*k,.75],{bones:`a${i}`,color:soft,glow:vein,detail:9})
    for(const q of [-1,1]) {
      s.shard([q*1.2*k,y-.25,z-.7],[q*1.75*k,y-.55,z-1.45],.2*k,{bones:`a${i}`,color:t=>paint(coral,pearl,t),sides:5})
      // Schwimmfüße wie Quasten
      for(let j=0;j<5;j++) s.blade([q*(.35+j*.13)*k,y-.75*k,z-.2-j*.1],[q*(.55+j*.2)*k,y-1.6*k,z-.55-j*.14],.36,{bones:`a${i}`,color:t=>paint(rose,0xffd9a8,t),flutter:t=>.021+t*.2,rows:4,face:[q*.4,0,1],glow:t=>t*.18})
    }
  }
  // Schwanzfächer
  s.tube([[0,1.75,-7.3],[0,1.75,-8.1],[0,1.65,-9.1]],[.7,.85,.25],{bones:'fan',sides:20,per:5,wide:1.3,color:shell(.4),form:(t,a)=>.62+.38*Math.abs(sin(a))+.06*cos(a*6)})
  for(let i=0;i<6;i++) s.shard([(i-2.5)*.3,1.72,-8.9],[(i-2.5)*.42,1.66,-9.75+Math.abs(i-2.5)*.12],.12,{bones:'fan',color:t=>paint(coral,pearl,t),sides:5})
  for(const q of [-1,1]) for(const [r,l,w] of [[.75,2.3,1.15],[1.2,2.1,1]]) {
    s.blade([q*.45,1.72-r*.1,-7.9],[q*(.45+sin(r)*l),1.6,-7.9-cos(r)*l],w,{bones:'fan',rows:8,point:.66,bend:.08,flutter:t=>.021+t*.05,
      color:(t,e)=>paint(shimmer(t*2,e,0,.2),t>.86?rose:0xffd98a,Math.max(e?smooth(t,.2,.8)*.4:0,t>.86?.9:0)),glow:t=>t>.86?.4:.04})
    for(let j=0;j<7;j++) {const u=.55+j*.08;s.blade([q*(.45+sin(r)*l*u),1.68,-7.9-cos(r)*l*u],[q*(.45+sin(r+.25)*l*(u+.3)),1.6,-7.9-cos(r+.25)*l*(u+.3)],.12,{bones:'fan',color:rose,flutter:.1,rows:2})}
  }

  // Leib und Rumpf
  s.ball([0,3.15,-.75],[1.2,.95,1.5],{bones:'body',color:soft,glow:vein,detail:14,rough:.06})
  s.tube([[0,3.1,-.6],[0,3.9,-.2],[0,4.7,0],[0,5.6,.12],[0,6.5,.12],[0,7.1,.3],[0,7.55,.45]],[1,.95,.9,1.18,1.25,.62,.42],{bones:['body','waist','chest','neck','head'],sides:26,per:6,color:soft,glow:vein,wide:1.16,
    form:(t,a)=>1+.05*cos(a*2)-.06*Math.max(0,cos(a+PI))**6*smooth(t,.3,.6)})
  for(let i=0;i<5;i++) band(['body','waist','chest'],0,3.35+i*.42,-.15+i*.05,1.28-i*.05,1.22-i*.06,-1.75,1.75,.27,{shift:.1+i*.12,tilt:.12})
  for(let i=0;i<4;i++) band(['body','waist','chest'],0,3.55+i*.55,-.3+i*.05,1.3,1.12,PI-1.5,PI+1.5,.34,{shift:.5+i*.1,tilt:-.1})
  // Schärpe aus Tang mit Perlenschnur
  s.tube(Array.from({length:17},(_,i):Point=>{const a=i*tau/16;return [sin(a)*1.32,4.2+.1*cos(a),-.05+cos(a)*1.25]}),.2,{bones:['waist'],sides:9,per:3,color:(t,a)=>paint(0xc2264a,0x6d1232,.5+.5*sin(a*3+t*50)),form:(t,a)=>1+.12*sin(a*3+t*50)})
  for(let i=0;i<16;i++) {const a=(i+.5)*tau/16;s.ball([sin(a)*1.5,4.02+.1*cos(a),-.05+cos(a)*1.42],i%4?.1:.16,{bones:'waist',color:i%4?pearl:gilt,detail:7,glow:i%4?.12:.05})}
  for(let i=0;i<12;i++) {
    const x=(i%6-2.5)*.17,l=1.7+rng()*1.2
    s.blade([x,4.1,1.22],[x*1.9+(rng()-.5)*.2,4.1-l,1.5-rng()*.25],.34,{bones:'sash',color:t=>paint(i%2?0xc2264a:0x1f8f7a,i%2?0xff9a7a:0xb8ffd8,t*.8),flutter:t=>.021+t*t*.4,rows:8,point:.5,face:[0,0,1],glow:t=>t*.12})
  }

  // Splitter am Kragen, halb unter der Brustplatte
  s.shard([0,5.95,1.18],[0,7.05,1.32],.3,{bones:'chest',color:0xbfffe6,glow:2.7,sides:6,waist:.45})
  for(const q of [-1,1]) s.shard([q*.3,6.2,1.15],[q*.42,6.8,1.3],.12,{bones:'chest',color:0xbfffe6,glow:2.2,sides:5})

  // Beine
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    for(let i=0;i<3;i++) {
      const own=[`hip${k}${i}`,`shin${k}${i}`,`toe${k}${i}`],[a,b,e]=own.map(n=>s.rest.get(n)!)
      const leg=(t:number,_:number,x:number,y:number,z:number)=>paint(paint(coral,0xd83a5a,.5+.5*sin(t*26)),0xffe2b8,smooth(t,.88,1))
      s.tube([[a.x-q*.2,a.y,a.z],[mix(a.x,b.x,.45),mix(a.y,b.y,.5)+.12,mix(a.z,b.z,.5)],[b.x,b.y,b.z],[mix(b.x,e.x,.35),mix(b.y,e.y,.3)+.05,mix(b.z,e.z,.3)],[mix(b.x,e.x,.75),mix(b.y,e.y,.7),mix(b.z,e.z,.7)],[e.x,.03,e.z]],[.38,.34,.3,.25,.17,.02],{bones:own,sides:12,per:5,color:leg,rough:.05})
      s.ball([b.x,b.y+.05,b.z],[.38,.34,.36],{bones:own,color:shell(.2*i,gilt,()=>0),detail:9})
      s.shard([b.x+q*.1,b.y+.2,b.z],[b.x+q*.45,b.y+.95,b.z-.2],.14,{bones:own[1],color:t=>paint(rose,pearl,t)})
      for(let j=0;j<7;j++) s.blade([mix(b.x,e.x,.35+j*.07),mix(b.y,e.y,.35+j*.07),mix(b.z,e.z,.35+j*.07)],[mix(b.x,e.x,.5+j*.07)+q*.3,mix(b.y,e.y,.48+j*.07),mix(b.z,e.z,.5+j*.07)-.12],.1,{bones:own[1],color:0xffd0a0,rows:2,flutter:.03})
    }
  }

  // Arme mit den Keulenfäusten
  for(const q of [-1,1]) {
    const k=q<0?'L':'R',arm=[`arm${k}`,`fore${k}`,`fist${k}`]
    s.tube([[q*1.05,6.55,.25],[q*1.75,6.55,.3],[q*2.5,6.1,.3],[q*3.2,5.5,.3],[q*3.28,4.6,.55],[q*3.2,3.5,.96]],[.62,.66,.52,.5,.62,.42],{bones:arm,sides:18,per:5,color:soft,glow:vein,rough:.05})
    s.ball([q*3.24,5.5,.28],[.66,.6,.62],{bones:arm,color:shell(.3,gilt,()=>0),detail:12})
    s.shard([q*3.4,5.6,.05],[q*4.05,6.15,-.7],.24,{bones:`fore${k}`,color:t=>paint(rose,pearl,t),sides:6})
    // Unterarmschale
    s.tube([[q*3.3,5.35,.3],[q*3.36,4.7,.5],[q*3.32,4,.78],[q*3.24,3.55,.95]],[.62,.78,.74,.55],{bones:arm,sides:22,per:5,color:shell(.15,gilt),form:(t,a)=>1+.05*cos(a*6)+(t>.85?.12:0)})
    // Faust: Keule mit heller Schlagfläche. Handknochen schaut nach +z.
    const X=q*3.2,Y=3.4,Z=1
    s.ball([X,Y,Z+1.05],[1.12,1.15,1.35],{bones:`fist${k}`,detail:26,rough:.03,grit:2,
      form:(x,y,z)=>1+.07*cos(Math.atan2(y,x)*4)*smooth(z,.1,.7)*(1-z)+.07*smooth(z,.55,.95)-.08*smooth(-z,.2,.8),
      color:(t,a,x,y,z)=>{
        const front=smooth(z,Z+1.35,Z+2.2),d=Math.hypot(x-X,y-Y),ringed=.5+.5*sin(d*17-front)
        return paint(shell(.55,gilt,()=>0)(t,a,x,y,z),paint(0xffd6b0,0xff5a4a,ringed*.7),front)
      }})
    s.ball([X,Y,Z+2.28],[.46,.46,.17],{bones:`fist${k}`,color:pearl,glow:.45,detail:10})
    for(let i=0;i<9;i++) {
      const a=i*tau/9,c=cos(a),d=sin(a)
      s.shard([X+d*.9,Y+c*.92,Z+1.35],[X+d*1.5,Y+c*1.52,Z+1.2-.25*(i%2)],.17,{bones:`fist${k}`,color:t=>paint(rose,pearl,t),glow:t=>t*.15,sides:5})
    }
    s.tube(Array.from({length:13},(_,i):Point=>[X+sin(i*tau/12)*.72,Y+cos(i*tau/12)*.72,Z+.02]),.13,{bones:`fist${k}`,sides:7,per:3,color:gilt,glow:.08})
    for(let i=0;i<6;i++) s.blade([X+(i-2.5)*.16,Y-.65,Z],[X+(i-2.5)*.24,Y-1.8-rng()*.5,Z-.35],.2,{bones:`fist${k}`,color:t=>paint(0xc2264a,0xff9a7a,t),flutter:t=>.021+t*t*.3,rows:6,face:[0,0,1]})

    // Schulterpanzer (Stufe 1 und 2)
    s.ball([q*2.02,7.02,.2],[1.12,.86,1.22],{bones:`shell${k}`,detail:20,turn:[0,0,-q*.35],color:shell(.05,gilt,()=>0),form:(x,y,z)=>1+.05*cos(Math.atan2(z,x)*9)*smooth(y,-.4,.6)-.25*smooth(-y,.35,1)})
    for(let i=0;i<3;i++) s.tube(Array.from({length:7},(_,j):Point=>{const a=(j/6-.5)*2.5;return [q*(2.28+cos(a)*(.85+i*.1)),6.55-i*.4,.2+sin(a)*(1.12+i*.02)]}),[.1,.28,.33,.33,.33,.28,.1],{bones:`shell${k}`,sides:9,per:3,wide:.3,color:(t,a,x,y,z)=>paint(shimmer(x,y,z,.3+i*.15),0xffc08a,smooth(-cos(a),.5,.9))})
    branch(`shell${k}`,[q*2.2,7.7,-.1],[q*.55,1,-.35],1.05,.24,2)
    branch(`shell${k}`,[q*2.7,7.3,.5],[q*1,.7,.1],.7,.17,1)
    branch(`shell${k}`,[q*1.7,7.75,-.5],[q*.1,1,-.6],.8,.18,1,coral)
    // Kleine Greifhände, vor der Brust gefaltet
    for(let i=0;i<2;i++) s.tube([[q*(.6+i*.2),5.1-i*.35,1.2],[q*(1+i*.18),4.75-i*.35,1.95],[q*(.5+i*.1),4.95-i*.4,2.35],[q*(.12+i*.08),5.2-i*.38,2.25]],[.15,.14,.12,.03],{bones:`hand${k}`,sides:8,per:4,color:t=>paint(coral,0xffe2b8,t),rough:.06})
  }

  // Brustplatte und Rückenpanzer (Stufe 4 und 3)
  s.ball([0,5.72,.32],[1.42,1.05,1.12],{bones:'plate',detail:28,color:(t,a,x,y,z)=>{
    // Wellenlinien wie auf einer Jakobsmuschel
    const u=Math.atan2(x,y-4.4),rib=.5+.5*cos(u*22)
    return paint(paint(shimmer(x,y,z,.62),0x12204a,(1-rib)*.55),0xffd3a0,smooth(y,6.45,6.7)*.9)
  },form:(x,y,z)=>1+.035*cos(Math.atan2(x,y+1.25)*22)*smooth(z,0,.5)-.3*smooth(-z,-.05,.4)})
  for(let i=0;i<7;i++) s.shard([(i-3)*.36,4.95+.03*(i-3)**2,1.2-.035*(i-3)**2],[(i-3)*.42,4.5+.04*(i-3)**2,1.45-.04*(i-3)**2],.15,{bones:'plate',color:t=>paint(gilt,pearl,t),sides:5})
  s.ball([0,5.65,1.42],[.32,.32,.12],{bones:'plate',color:gilt,glow:.12,detail:9});s.ball([0,5.65,1.5],[.2,.2,.1],{bones:'plate',color:0xff3a5a,glow:.8,detail:8})
  s.ball([0,6.1,-.5],[1.42,1.35,.92],{bones:'back',detail:22,color:shell(.35,gilt,()=>0),form:(x,y,z)=>1+.05*cos(y*9)*smooth(-z,0,.6)-.3*smooth(z,0,.5)})
  branch('back',[0,6.9,-1.1],[.05,1,-.55],1.35,.32,2)
  branch('back',[-.7,6.6,-1.05],[-.75,1,-.7],1.1,.25,2,coral)
  branch('back',[.75,6.6,-1.05],[.75,1,-.65],1.2,.25,2)
  branch('back',[0,5.8,-1.3],[.1,.45,-1],.9,.22,1,coral)

  // Kopf: Perlmuttmaske
  s.ball([0,7.95,.5],[.62,.72,.72],{bones:'head',color:soft,detail:14})
  // Haar aus Anemonen; der Helm verdeckt den Ansatz.
  for(let i=0;i<64;i++) {
    const a=(i*.618%1-.5)*4.3,e=.25+.75*((i*.381)%1),x=sin(a)*.6*cos(e*.9),z=.42-cos(a)*.62*cos(e*.9),y=8+.68*sin(e*1.25),l=1.5+rng()*1.7
    s.tube([[x,y,z],[x*1.35,y+.16,z-.28],[x*1.75+sin(i)*.1,y-.5*l,z-.62],[x*2+sin(i*2)*.22,y-l,z-.55-rng()*.45]],[.075,.085,.065,.03],{bones:'head',sides:5,per:3,
      color:t=>paint(paint(0x24103c,0x7a1f56,t*1.4),0xffb0b4,smooth(t,.72,1)),glow:t=>.55*smooth(t,.7,1),flutter:t=>.021+t*t*.16})
  }
  const cy=7.93,W=.6,H=.72,D=.5,cz=.95
  const mask=(t:number,a:number,x:number,y:number,z:number)=>{
    const g=grain(x*2.2,y*2.2,z*2.2),stripe=Math.abs(Math.abs(x)-(.36+.12*sin((y-7.3)*4)))
    return paint(paint(paint(0xfff6f0,0xffd2de,g*.7),0xcff4f0,smooth(g,.6,.9)*.6),0xd21f44,(1-smooth(stripe,.02,.05))*(y<8.05 && y>7.4?1:0)*.95)
  }
  s.ball([0,cy,cz],[W,H,D],{bones:'head',detail:30,color:mask,glow:.24,form:(x,y,z)=>1-.12*smooth(-y,.3,1)*Math.abs(x)-.05*Math.exp(-((Math.abs(x)-.45)**2*30+(y-.12)**2*40))*smooth(z,0,.4)})
  const on=(x:number,y:number,lift=.02):Point=>[x,cy+y,cz+D*Math.sqrt(Math.max(.03,1-(x/W)**2-(y/H)**2))+lift]
  s.tube([on(0,.2),on(0,.02,.06),on(0,-.12,.12),on(0,-.17,.03)],[.04,.05,.075,.03],{bones:'head',sides:9,per:5,color:0xfff2ec,glow:.24})
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    // Augen: schmale, leuchtende Schlitze mit rotem Lidstrich
    s.ball(on(q*.27,.07,-.05),[.17,.075,.09],{bones:'head',color:0x140a18,detail:9,turn:[0,q*.5,q*.25]})
    s.ball(on(q*.27,.07,-.012),[.12,.036,.07],{bones:'head',color:sea,glow:3.2,detail:9,turn:[0,q*.5,q*.25]})
    s.tube([on(q*.1,.05),on(q*.26,.17),on(q*.43,.18),on(q*.54,.27,.01)],[.012,.03,.032,.008],{bones:'head',sides:6,per:5,color:0xd21f44})
    s.tube([on(q*.09,.24),on(q*.27,.36),on(q*.46,.33)],[.03,.055,.012],{bones:`brow${k}`,sides:7,per:5,color:0x2a1220})
    // Stielaugen mit Mittelband
    s.tube([[q*.45,8.15,.75],[q*.68,8.5,.95],[q*.88,8.72,1.15]],[.2,.16,.2],{bones:`eye${k}`,sides:10,per:4,color:t=>paint(rose,0xffc4a0,t)})
    s.ball([q*.98,8.86,1.25],[.33,.44,.33],{bones:`eye${k}`,detail:16,turn:[0,0,q*-.35],color:t=>{
      const m=Math.abs(t-.5);return m<.055?0x100818:m<.1?0xffe08a:paint(0xff6aa8,0x2fb8c8,.5+.5*sin(t*44))
    },glow:t=>{const m=Math.abs(t-.5);return m<.055?0:m<.1?1.5:.16}})
    // Fühlerpaddel
    s.blade([q*.55,7.6,.95],[q*2.05,7.15,1.75],.78,{bones:`pad${k}`,rows:9,point:.6,bend:.1,face:[0,1,.2],flutter:t=>.021+t*.05,color:(t,e)=>paint(paint(teal,0x1c6fb0,t),0xff5a6a,Math.max(e?.35:0,smooth(t,.8,1))),glow:t=>.05+.35*smooth(t,.82,1)})
    for(let i=0;i<9;i++) {const u=.4+i*.066,x=mix(.55,2.05,u),y=mix(7.6,7.15,u),z=mix(.95,1.75,u);s.blade([q*x,y+.02,z+.2],[q*(x+.22),y-.02,z+.62-Math.abs(i-4)*.03],.09,{bones:`pad${k}`,color:0xff5a6a,rows:2,flutter:.07,glow:.2})}
    // Lange Fühler
    for(const [e,r] of [[0,.055],[.16,.04]]) s.tube([[q*(.24+e),8.35,1.05],[q*(.5+e*2),9.2,1.6],[q*(.9+e*3),10,1.5],[q*(1.45+e*3),10.7,1.1],[q*(1.95+e*3),11.1,.4],[q*(2.5+e*4),11.2,-.7],[q*(3.1+e*4),10.9,-1.8]],[r,r*.95,r*.85,r*.7,r*.6,r*.45,.006],
      {bones:[`feel${k}0`,`feel${k}1`,`feel${k}2`],sides:6,per:5,color:t=>paint(0xff7a4a,pearl,.5+.5*sin(t*70)),flutter:t=>.021+t*.12})
  }
  s.tube([on(-.17,-.4),on(-.07,-.36,.045),on(0,-.385,.05),on(.07,-.36,.045),on(.17,-.4)],[.015,.04,.035,.04,.015],{bones:'head',sides:7,per:4,color:0xc2183c})
  s.tube([on(-.15,-.43),on(0,-.48,.045),on(.15,-.43)],[.012,.045,.012],{bones:'jaw',sides:7,per:5,color:0xc2183c})
  s.ball([0,7.42,1.2],[.3,.17,.24],{bones:'jaw',color:0xfff2ec,glow:.22,detail:12})
  s.ball([0,7.53,1.3],[.13,.05,.09],{bones:'jaw',color:0x30060f,detail:7})
  // Mundwerkzeuge als Kragen unter dem Kinn
  for(let i=0;i<11;i++) {const a=(i-5)*.3;s.tube([[sin(a)*.42,7.35,.6+cos(a)*.4],[sin(a)*.66,7.05,.75+cos(a)*.62],[sin(a)*.6,6.7,.8+cos(a)*.6]],[.1,.1,.02],{bones:'neck',sides:7,per:4,color:t=>paint(coral,0xffe2b8,t)})}

  // Helm (Stufe 3): Schale, Nackenschutz, Korallengeweih, Fächermuschel als Stirnzier
  s.ball([0,8.42,.32],[.78,.55,.88],{bones:'helm',detail:22,color:shell(.7,gilt,()=>0),form:(x,y,z)=>1+.05*cos(Math.atan2(x,z)*10)*smooth(y,-.2,.5)-.35*smooth(-y,.15,.9)})
  for(let i=0;i<3;i++) band('helm',0,8.2-i*.27,.2-i*.05,.86+i*.14,.95+i*.12,PI-1.75,PI+1.75,.2,{shift:.7+i*.1})
  s.tube(Array.from({length:9},(_,i):Point=>{const a=(i/8-.5)*2.5;return [sin(a)*.76,8.38+.06*cos(a),.36+cos(a)*.9]}),.07,{bones:'helm',sides:7,per:3,color:gilt,glow:.1})
  for(let i=0;i<9;i++) {const a=(i-4)*.21;s.blade([sin(a)*.08,8.5,1.2],[sin(a)*.82,8.5+cos(a)*.86,1.42],.24,{bones:'helm',rows:5,point:.8,bend:.05,face:[0,.1,1],color:t=>paint(0xffb3a0,i%2?pearl:gilt,t),glow:t=>.05+t*.12})}
  for(const q of [-1,1]) branch('helm',[q*.5,8.7,.15],[q*.75,1,-.2],1,.2,2)
  return s.rig(parent,hide)
}

type Reins='drop'|'lean'|'twist'|'roll'|'curl'|'tumble'|'nod'|'look'|'jaw'|'frown'|'shiver'|'sit'|'tail'|'ol'|'hl'|'dl'|'pl'|'or'|'hr'|'dr'|'pr'
/** Faust: o nach außen, h Höhe, d Tiefe ab Brust, p Neigung. */
const fist=(q:number,o:number,h:number,d:number,p=0)=>q<0?{ol:o,hl:h,dl:d,pl:p}:{or:o,hr:h,dr:d,pr:p}
const both=(o:number,h:number,d:number,p=0)=>({...fist(-1,o,h,d,p),...fist(1,o,h,d,p)})
const still:Record<Reins,number>={drop:.15,lean:.06,twist:-.12,roll:0,curl:0,tumble:0,nod:0,look:0,jaw:0,frown:.5,shiver:0,sit:0,tail:0,
  ol:1.95,hl:-.35,dl:2.05,pl:-.3,or:2.15,hr:-.85,dr:1.45,pr:-.2}

/** Haltung, sechs Beine, Fäuste, Schwanz und die Panzerteile. */
export function kaidaBody(parent:T.Object3D,ground:number,hide:Hide,land:(x:number,z:number,speed:number)=>void) {
  const rig=kaidaModel(parent,hide),{root}=rig,pose=rein(still)
  const steps=walker([0,1,2].flatMap(i=>[-1,1].map(q=>({name:`${q}${i}`,x:q*3.25,z:[1.5,-.7,-2.9][i],group:(i+(q>0?1:0))%2}))),{stride:1.7,lift:.8,time:.26,land})
  const foot=new T.Vector3(),free=new T.Vector3(),inverse=new T.Matrix4(),hold=new T.Vector3(),hand=new T.Vector3(),q0=new T.Quaternion(),q1=new T.Quaternion(),axis=new T.Vector3(1,0,0)
  const sway=new Float32Array(tailLinks+1),tilt=new T.Quaternion(),heights={shellL:7,shellR:7,helm:8.3,back:6.2,plate:5.9}
  /** Je Stufe: 0 = sitzt, sonst Sekunden seit dem Abplatzen. grow: 0..1 Größe. */
  const shed=[0,0,0,0],grow=[1,1,1,1]
  let yaw=0,breath=0,before=0
  root.position.y=ground
  return {rig,root,pose,steps,shed,grow,
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*1.7),slow=sin(breath*.6),shake=sin(breath*47)*.035*v.shiver
      const rate=dt>0?clamp(turn(before,yaw)/dt,-6,6):0
      before=yaw
      root.rotation.y=yaw
      steps.update(root.position,yaw,dt)
      rig.reset()
      const body=rig.get('body')
      body.position.y+=-v.drop-v.sit*1.9+air*.045-v.curl*.25
      body.rotation.set(v.lean*.3+v.tumble,v.twist*.2,v.roll+shake)
      rig.get('waist').rotation.set(v.lean*.35+v.curl*.95,v.twist*.3,-v.roll*.4)
      rig.get('chest').rotation.set(v.lean*.4+v.curl*.8+air*.02,v.twist*.55,shake)
      rig.get('neck').rotation.set(v.nod*.4-v.lean*.45+v.curl*.5,v.look*.4-v.twist*.45,0)
      rig.get('head').rotation.set(v.nod*.6-v.lean*.4+v.curl*.4-air*.015,v.look*.6-v.twist*.45,slow*.04+shake)
      rig.get('jaw').rotation.x=v.jaw*.42
      rig.get('sash').rotation.set(-v.lean*.7-v.curl*.6,-v.twist*.3,0)
      for(const q of [-1,1]) {
        const k=q<0?'L':'R'
        rig.get(`brow${k}`).rotation.z=q*(.42*v.frown-.12)
        // Stielaugen zucken unabhängig voneinander.
        const dart=sin(Math.floor(breath*1.3+q*.4)*7.3+q)*.3
        rig.get(`eye${k}`).rotation.set(dart*.7+.4*v.curl,q*.2*sin(breath*.9+q),q*(.12*air-.3*v.jaw))
        rig.get(`pad${k}`).rotation.set(.1*sin(breath*2.1+q),q*-.12*air-q*.5*v.curl,q*(.12*sin(breath*1.6)-.35*v.jaw))
        for(let i=0;i<3;i++) rig.get(`feel${k}${i}`).rotation.set(.1*sin(breath*1.5-i*.8+q)+.35*v.lean+v.curl*.5,.12*sin(breath*1.1-i*.7+q*2),q*.09*sin(breath*1.9-i)-sway[Math.min(i,2)]*.2)
        rig.get(`hand${k}`).rotation.set(.12*sin(breath*3+q),q*.14*sin(breath*2.6),0)
      }
      // Schwanz: Welle und Nachlauf, eingerollt unter dem Leib
      for(let i=0;i<=tailLinks;i++) {
        sway[i]=mix(sway[i],i?sway[i-1]:clamp(-rate*.3-v.twist*.35,-1,1),1-Math.exp(-dt*(9-i)))
        const b=rig.get(i<tailLinks?`a${i}`:'fan')
        b.rotation.set(-.72*v.curl+v.tail*(i<2?.12:.3)+.03*sin(breath*1.7-i*.7)-(i===0?v.lean*.3-v.sit*.35:0)+(i>2?v.sit*-.12:0),sway[i]*.3+.04*sin(breath*1.1-i*.6)*(1-v.curl),0)
      }
      stages.forEach((names,n)=>{
        const t=shed[n]
        names.forEach((name,j)=>{
          const b=rig.get(name),x=name==='shellL'?-1:name==='shellR'?1:j?0:.25,z=name==='back'?-1:name==='plate'?1:.2
          b.scale.setScalar(Math.max(.001,grow[n]*(t?1-smooth(t,1.3,1.7):1)))
          if(!t) return
          // Fällt mit etwas Schwung, bleibt liegen, zerbröselt.
          const fly=Math.min(t,1.15),down=Math.max(2.4*fly-6.4*fly*fly,-heights[name]+.6)
          b.position.x+=x*fly*3.4;b.position.y+=down;b.position.z+=z*fly*3
          b.rotation.set(z*fly*2.2,x*fly,-x*fly*2)
        })
      })
      // Fäuste hängen am Brustkorb.
      rig.model(rig.get('chest'),hold,q0)
      for(const q of [-1,1]) {
        const k=q<0?'L':'R',o=q<0?v.ol:v.or,h=q<0?v.hl:v.hr,d=q<0?v.dl:v.dr,p=q<0?v.pl:v.pr
        hand.set(q*mix(o,1,v.curl),mix(h+.05*sin(breath*1.7+q),-.6,v.curl),mix(d,1.5,v.curl)).applyQuaternion(q0).add(hold)
        rig.reach(`arm${k}`,`fore${k}`,`fist${k}`,hand,[q,-.35+h*.1,-.3])
        rig.orient(rig.get(`fist${k}`),q1.copy(q0).multiply(tilt.setFromAxisAngle(axis,p+v.curl*.8)))
      }
      root.updateMatrixWorld(true)
      inverse.copy(root.matrixWorld).invert()
      steps.feet.forEach((f,n)=>{
        const i=n>>1,q=n%2?1:-1,k=q<0?'L':'R'
        foot.copy(f.at).applyMatrix4(inverse)
        if(v.curl>.001) {
          free.set(q*1.35,-1.1-.2*i,.9-i*.55).applyQuaternion(body.quaternion).add(body.position)
          foot.lerp(free,smooth(v.curl,.1,.9))
        }
        foot.y+=.1
        rig.reach(`hip${k}${i}`,`shin${k}${i}`,`toe${k}${i}`,foot,[q*.35,1,0])
      })
      hide.flash.value=Math.max(0,hide.flash.value-dt*5)
    }}
}

/** Lichtband hinter den Fäusten. */
function ribbon(scene:T.Scene,material:T.Material,color:number,n=14) {
  const place=new Float32Array(n*6),tone=new Float32Array(n*6),power=new Float32Array(n),index:number[]=[]
  for(let i=0;i<n-1;i++) index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)
  const g=new T.BufferGeometry(),a=new T.BufferAttribute(place,3).setUsage(T.DynamicDrawUsage),b=new T.BufferAttribute(tone,3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',a);g.setAttribute('color',b);g.setIndex(index)
  const mesh=new T.Mesh(g,material),tint=new T.Color(color)
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=2
  scene.add(mesh)
  let live=0
  return {
    push(p:T.Vector3,size:number,strength:number) {
      live=strength>.01?n:live-1
      mesh.visible=live>0
      if(live<=0) {power.fill(0);return}
      place.copyWithin(6,0,(n-1)*6);power.copyWithin(1,0,n-1)
      place[0]=place[3]=p.x;place[1]=p.y+size;place[4]=p.y-size;place[2]=place[5]=p.z;power[0]=strength
      for(let i=0;i<n;i++) {
        const k=power[i]*(1-i/(n-1))**2
        for(const o of [0,3]) {tone[i*6+o]=tint.r*k;tone[i*6+o+1]=tint.g*k;tone[i*6+o+2]=tint.b*k}
      }
      a.needsUpdate=b.needsUpdate=true
    },
    dispose() {scene.remove(mesh);g.dispose()}}
}

const lines={
  wake:'Noch eine, die sammeln will. Zeig mir deine Hände.',
  empty:'Leer. Noch.',
  hint:'Der Panzer! Fest zuschlagen oder parieren.',
  molt:'Eine Schale wächst nach. Was sie hütet, nicht.',
  bare:'Keine Schale mehr. Nur noch Fäuste.',
  free:'Gute Hände. Halt damit fest. Füg nichts zusammen.',
  warn:'Das klingt wie eine Warnung.',
  plea:'Es ist eine Bitte.'
}
/** Schaden je nach Zahl der Platten, die noch sitzen. */
const guardFactor=[1.1,.72,.5,.34,.24],plateLife=90

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const land=(x:number,z:number,speed:number)=>{
    sparks.burst('dust',x,arena.y+.15,z,2,{color:0xc79a8a,blend:0xffd9c0,radius:.4,rim:true,speed:1.4,up:.6,size:1.1,life:.6,gravity:-.2})
    if(speed>5) stage.shake=Math.max(stage.shake,.03)
  }
  const hide=skin({scale:.45,relief:.2,rim:0x9af0ff,rimPower:2.4,contrast:.6,gloss:.3,shine:90}),reef=skin({scale:1.1,relief:.35,rim:0xffc0d0,contrast:.8,gloss:.3})
  const body=kaidaBody(c.scene,arena.y,hide,land),{rig,root,pose,shed,grow}=body
  const corals=spikes(c.scene,s=>{
    const rng=random(3)
    const twig=(from:Point,a:number,b:number,l:number,w:number,depth:number)=>{
      const to:Point=[from[0]+sin(a)*sin(b)*l,from[1]+cos(b)*l,from[2]+cos(a)*sin(b)*l]
      s.tube([from,[mix(from[0],to[0],.5)+(rng()-.5)*.08,mix(from[1],to[1],.55),mix(from[2],to[2],.5)+(rng()-.5)*.08],to],[w,w*.8,w*.45],{bones:'x',sides:6,per:2,rough:.25,grit:8,color:(t,_,x,y)=>paint(paint(0xc22a52,rose,smooth(y,0,.7)),pearl,smooth(y,.75,1.3)),glow:depth?0:.25})
      if(depth) for(let i=0;i<3;i++) twig(i?to:[mix(from[0],to[0],.6),mix(from[1],to[1],.6),mix(from[2],to[2],.6)],a+i*2.1+rng(),Math.min(1.1,b+.35+rng()*.35),l*.62,w*.6,depth-1)
    }
    for(let i=0;i<4;i++) twig([sin(i*1.7)*.16,-.15,cos(i*1.7)*.16],i*1.7,.25+.2*(i%2),.62,.13,i<2?2:1)
  },arena.y,48,reef)
  const glare=new T.MeshBasicNodeMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false})
  const streaks=[ribbon(c.scene,glare,0x7fe8ff),ribbon(c.scene,glare,0x7fe8ff)]
  const pos=root.position,at=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3()
  const camera=film(arena)
  root.position.set(arena.x,arena.y,arena.z)
  const crack=[plateLife,plateLife,plateLife,plateLife],swing=[0,0]
  let pace=0,slide=0,strafe=1,change=2,open=0,scene:Cut[]=[],bow=0,cue=0,hits=0,told=false,warmth=1
  const sitting=()=>shed.reduce((n,t)=>n+Number(!t),0)
  const tint=()=>view.phase>2?0xff5a7a:sea

  const clampField=(p:T.Vector3,r:number)=>{
    const x=p.x-arena.x,z=p.z-arena.z,d=Math.hypot(x,z)
    if(d>r) {p.x=arena.x+x*r/d;p.z=arena.z+z*r/d}
  }
  function face(goal:number,rate:number,dt:number) {
    const d=turn(body.yaw,goal)
    body.yaw+=clamp(d,-rate*dt,rate*dt)
    return Math.abs(d)
  }
  function go(speed:number,dt:number,side=0) {
    pace=mix(pace,speed,1-Math.exp(-dt*4));slide=mix(slide,side,1-Math.exp(-dt*4))
    pos.x+=(sin(body.yaw)*pace+cos(body.yaw)*slide)*dt
    pos.z+=(cos(body.yaw)*pace-sin(body.yaw)*slide)*dt
    clampField(pos,arena.radius-8)
  }
  const ahead=(d:number,yaw=body.yaw)=>{v.set(pos.x+sin(yaw)*d,arena.y,pos.z+cos(yaw)*d);return v}
  const distance=()=>Math.hypot(player.x-pos.x,player.z-pos.z)
  const bubbles=(x:number,y:number,z:number,n:number,speed=4,size=.5)=>
    sparks.burst('glow',x,y,z,n,{color:0xd8fbff,blend:tint(),speed,up:2,size,life:1.3,gravity:-2.4,drag:1.8,shine:1.3})
  function boom(x:number,z:number,r:number,y=arena.y) {
    sparks.ring(x,z,r*1.25,tint(),2.6)
    sparks.burst('shard',x,y+.5,z,Math.round(8+r*2),{color:0xeaffff,blend:rose,speed:6+r,up:5,size:.45,life:.6})
    sparks.burst('dust',x,arena.y+.3,z,Math.round(5+r),{color:0xb88a7c,blend:0xffd9c0,radius:r*.4,speed:3+r*.5,up:2.4,size:2.5,life:1.1,gravity:.3})
    bubbles(x,y+.8,z,Math.round(6+r*2),r)
  }
  /** Eine Platte der Stufe n platzt ab. */
  function burst(n:number) {
    if(shed[n]) return
    shed[n]=.001
    for(const name of stages[n]) {
      rig.at(name,at)
      sparks.burst('shard',at.x,at.y,at.z,26,{color:0xffffff,blend:teal,speed:11,up:4,size:.6,life:.9})
      sparks.burst('shard',at.x,at.y,at.z,14,{color:rose,blend:gilt,speed:8,up:5,size:.8,life:1.1})
      sparks.ring(at.x,at.z,5,0xeaffff,3,at.y)
    }
    hide.flash.value=1.2
    stage.shake=Math.max(stage.shake,.4)
    if(!duelist.broken) {c.slow(.3,.22);pose.to({shiver:1},.05);pose.to({roll:(n%2?1:-1)*.16},.08,ease.out)}
    calming=.4
  }
  let calming=0
  /** Schlag auf den Panzer: `power` Punkte gegen die nächste Platte. */
  function chip(power:number) {
    const n=shed.findIndex(t=>!t)
    if(n<0) return
    crack[n]-=power
    if(crack[n]<=0) burst(n)
  }
  const parried=(r:Defence,part=.14)=>{if(r==='parry') {chip(plateLife);duelist.shake(part)}}
  const recover=(s=.5)=>pose.rest(s)

  // ---------------------------------------------------------------- Angriffe
  /** Ausholen und zuschlagen; die Faust ist in sechs Hundertsteln da. */
  const cock=(q:number,s:number,low=0)=>pose.to({...fist(q,2.35,.75-low,-.7,-.2),...fist(-q,1.3,.6,2.1,-.4),twist:q*.75,lean:-.04,drop:.4+low*.4,nod:.05},s,ease.out)
  const throwFist=(q:number,h=.2,s=.07)=>{
    swing[q<0?0:1]=1.2
    pose.to({...fist(q,.35,h,4.5,.05),...fist(-q,1.75,.5,1.2,-.4),twist:-q*.62,lean:.3,drop:.75},s,ease.out)
  }
  function crackAir(q:number,power=1) {
    rig.at(q<0?'fistL':'fistR',at,0,0,2.4)
    sparks.ring(at.x,at.z,3.4*power,0xeaffff,3,at.y)
    sparks.burst('glow',at.x,at.y,at.z,3,{color:0xeaffff,speed:1,size:4*power,life:.16,shine:2})
    bubbles(at.x,at.y,at.z,Math.round(9*power),7*power)
    stage.shake=Math.max(stage.shake,.22*power)
  }
  /** Zwei, drei, vier Gerade. */
  function* jabs():Play {
    const n=view.phase+1
    let q=-1
    for(let i=0;i<n;i++) {
      const delay=i?.52-view.phase*.03:.95
      duelist.tell('Doppelschlag',delay)
      cock(q,delay*.55)
      yield* wait(delay*.42,(u,dt)=>{face(angleTo(pos,player),4,dt);go(distance()>6?8:1,dt)})
      h.line(pos.x+sin(body.yaw),pos.z+cos(body.yaw),body.yaw,9.5,3.2,{delay:delay*.58,hold:.12,damage:14,push:8,color:0xffc4a0,quiet:true,touched:r=>parried(r)})
      yield* wait(delay*.58-.06,(u,dt)=>go(3,dt))
      throwFist(q)
      yield* wait(.07)
      crackAir(q,.9)
      yield* wait(.1)
      swing[0]=swing[1]=0
      q=-q
    }
    yield* wait(.25)
    recover(.5)
    yield* wait(.6)
  }
  /** Weiter Haken von der Seite. */
  function* hook():Play {
    let q=Math.random()<.5?1:-1
    const n=view.phase>1?2:1
    for(let i=0;i<n;i++) {
      const delay=i?.66:1
      duelist.tell('Riffhaken',delay)
      pose.to({...fist(q,3.4,.2,-.9,0),...fist(-q,1.2,.7,1.9,-.4),twist:q*1.05,lean:.02,drop:.6,roll:q*.08},delay*.6,ease.out)
      yield* wait(delay*.45,(u,dt)=>{face(angleTo(pos,player),3.2,dt);go(distance()>6?6:0,dt)})
      h.cone(pos.x,pos.z,body.yaw,9.5,1.1,{delay:delay*.55,hold:.15,damage:17,push:11,color:0xffc4a0,quiet:true,touched:r=>parried(r,.18)})
      yield* wait(delay*.55-.1)
      swing[q<0?0:1]=1.3
      pose.to({...fist(q,2.2,-.1,3.7,0),twist:0,lean:.2},.09,ease.in)
      yield* wait(.09)
      pose.to({...fist(q,-.9,.1,3.4,0),twist:-q*.95},.12,ease.out)
      crackAir(q,1.1)
      yield* wait(.16)
      swing[0]=swing[1]=0
      q=-q
    }
    yield* wait(.25)
    recover(.55)
    yield* wait(.6)
  }
  /** Der Schlag reißt eine Blase ins Wasser der Luft. Wenn sie zusammenfällt, trifft er noch einmal. */
  function* cavitation():Play {
    const delay=view.phase>2?1.2:1.45,q=1
    duelist.tell('Leerschlag',delay)
    pose.to({...fist(q,2.2,.9,-1.2,-.1),...fist(-q,.9,.4,3,-.3),twist:1.1,lean:-.12,drop:.95,nod:.1,frown:1},.55,ease.out)
    yield* wait(delay*.45,(u,dt)=>{
      face(angleTo(pos,player),2.6,dt)
      rig.at('fistR',at,0,0,1)
      if(Math.random()<.6) sparks.burst('glow',at.x+(Math.random()-.5)*4,at.y+(Math.random()-.5)*4,at.z+(Math.random()-.5)*4,1,{color:tint(),speed:.4,size:.8,life:.35})
    })
    const yaw=body.yaw,x=pos.x+sin(yaw)*2,z=pos.z+cos(yaw)*2
    h.line(x,z,yaw,25,4,{delay:delay*.55,hold:.15,damage:22,push:13,color:tint(),quiet:true,touched:r=>parried(r,.25)})
    yield* wait(delay*.55-.05,u=>{pose.v.shiver=u*.6;hide.heat.value=warmth*(1+u*1.6)})
    pose.set({shiver:0})
    throwFist(q,.1,.05)
    yield* wait(.06)
    hide.heat.value=warmth
    crackAir(q,2)
    stage.shake=Math.max(stage.shake,.55)
    for(let i=0;i<7;i++) {
      const d=3+i*3.2,px=x+sin(yaw)*d,pz=z+cos(yaw)*d
      sparks.ring(px,pz,2.4,0xeaffff,2.4,arena.y+2.6)
      sparks.burst('shard',px,arena.y+2,pz,3,{color:0xeaffff,blend:tint(),speed:3,dir:w.set(sin(yaw)*26,0,cos(yaw)*26),size:.6,life:.4})
      bubbles(px,arena.y+1.5,pz,4,2.5,.6)
    }
    // Die Blasen fallen zusammen.
    for(let i=0;i<4;i++) {
      const d=5+i*5.4,px=x+sin(yaw)*d,pz=z+cos(yaw)*d
      h.circle(px,pz,3.1,{delay:.7+i*.13,damage:12,color:0xffc4a0,quiet:true,push:4,struck:()=>{boom(px,pz,3,arena.y+1);stage.shake=Math.max(stage.shake,.2)}})
    }
    yield* wait(.3)
    swing[0]=swing[1]=0
    // Die Faust dampft; so lange ist sie offen.
    open=1.9
    pose.to({...fist(q,.9,-1.3,3.2,.5),...fist(-q,1.6,-.6,1.9,0),twist:-.3,lean:.38,drop:.95,nod:.25,frown:0},.4)
    yield* wait(1.9,()=>{if(Math.random()<.35) {rig.at('fistR',at,0,.8,1);sparks.burst('dust',at.x,at.y,at.z,1,{color:0xffffff,speed:.4,up:2,size:1.2,life:.9,gravity:-1})}})
    open=0
    recover(.5)
    yield* wait(.4)
  }
  /** Beide Fäuste in den Grund. */
  function* quake():Play {
    const n=view.phase>2?2:1
    for(let i=0;i<n;i++) {
      const delay=i?.85:1.25
      duelist.tell('Faustbeben',delay)
      pose.to({...both(1.35,3,.2,-1.2),lean:-.28,drop:-.35,nod:-.25,jaw:.6,twist:0},delay*.6,ease.out)
      yield* wait(delay*.4,(u,dt)=>{face(angleTo(pos,player),3,dt);go(distance()>5?6:0,dt)})
      const p=ahead(4.6),x=p.x,z=p.z
      h.circle(x,z,6.2,{delay:delay*.6,damage:20,push:9,color:tint(),quiet:true,touched:r=>parried(r,.2),struck:()=>{
        boom(x,z,6.2)
        stage.shake=Math.max(stage.shake,.6)
        for(let k=0;k<12;k++) {const a=k*2.4,r=1.5+4*Math.sqrt(k/12);corals.rise(x+sin(a)*r,z+cos(a)*r,1.2+Math.random()*.9,{delay:r*.02,hold:.5,lean:.3})}
        h.wave(x,z,4,24,1.5,{delay:.1,damage:12,color:tint()})
        if(view.phase>1) h.wave(x,z,4,24,1.5,{delay:.75,damage:12,color:0xffc4a0})
      }})
      yield* wait(delay*.6-.12)
      swing[0]=swing[1]=1.1
      pose.to({...both(.95,-2.1,3,.9),lean:.62,drop:1.1,nod:.2,jaw:0},.12,ease.in)
      yield* wait(.4)
      swing[0]=swing[1]=0
    }
    yield* wait(.6)
    recover(.6)
    yield* wait(.55)
  }
  /** Langsame, zähe Blasen. Jede lässt sich zurückschlagen. */
  function* chain():Play {
    const n=4+view.phase*2
    duelist.tell('Blasenkette',1.1)
    pose.to({...both(2.6,1.3,1.6,-.6),lean:-.12,nod:-.2,jaw:.8},.6,ease.out)
    yield* wait(.25,(u,dt)=>face(angleTo(pos,player),3,dt))
    const yaw=angleTo(pos,player)
    for(let i=0;i<n;i++) {
      const u=i-(n-1)/2,a=yaw+u*.34
      at.set(pos.x+cos(yaw)*u*1.15+sin(yaw)*2.2,arena.y+5.6-Math.abs(u)*.5+(i%2)*.7,pos.z-sin(yaw)*u*1.15+cos(yaw)*2.2)
      w.set(sin(a)*8.5,-2.2,cos(a)*8.5)
      h.shot(at,w,.5,3.6,{delay:.85+Math.abs(u)*.16,damage:11,color:i%2?rose:sea,push:4},.85)
      bubbles(at.x,at.y,at.z,3,1.5)
    }
    yield* wait(.65,(u,dt)=>face(angleTo(pos,player),2,dt))
    pose.to({...both(.4,.6,3.4,-.1),lean:.25,jaw:0},.14,ease.out)
    yield* wait(.1)
    crackAir(1,1.2)
    yield* wait(.5)
    recover(.6)
    yield* wait(1)
  }
  /** Korallen brechen hinter Nami her aus dem Grund. */
  function* grove():Play {
    duelist.tell('Korallenhain',1)
    pose.to({...fist(1,1,-2,2.6,1.2),...fist(-1,1.6,.6,1.8,-.4),lean:.5,drop:1.05,twist:-.3},.5,ease.in)
    yield* wait(.5)
    stage.shake=Math.max(stage.shake,.35)
    rig.at('fistR',at,0,0,2)
    boom(at.x,at.z,3)
    const n=6+view.phase*2,seen:Point[]=[]
    for(let i=0;i<n;i++) {
      const lead=i%3===2?3:0
      const x=player.x+(player.x-(seen.at(-1)?.[0]??player.x))*.35+(Math.random()-.5)*lead,z=player.z+(player.z-(seen.at(-1)?.[2]??player.z))*.35+(Math.random()-.5)*lead
      seen.push([player.x,0,player.z])
      h.circle(x,z,2.7,{delay:.78,damage:13,color:rose,quiet:true,push:5,struck:()=>{
        corals.rise(x,z,2.6,{hold:1.5,lean:.08})
        for(let k=0;k<4;k++) corals.rise(x+sin(k*1.6+i)*1.5,z+cos(k*1.6+i)*1.5,1.3+Math.random()*.5,{hold:1.2,delay:.05*k,lean:.35})
        sparks.burst('shard',x,arena.y+.5,z,9,{color:rose,blend:pearl,speed:5,up:6,size:.45,life:.6})
        bubbles(x,arena.y+1,z,5,3)
      }})
      yield* wait(view.phase>2?.24:.3)
    }
    yield* wait(.35)
    recover(.6)
    yield* wait(.8)
  }
  /** Sie rollt sich ein und walzt quer durch die Arena. */
  function* tumble():Play {
    const n=view.phase
    duelist.tell('Panzerrolle',1.15)
    pose.to({curl:1,drop:.2,twist:0,lean:0,nod:0},.55,ease.back)
    yield* wait(.3,(u,dt)=>face(angleTo(pos,player),6,dt))
    for(let i=0;i<n;i++) {
      const delay=i?.72:.85
      if(i) duelist.tell('Panzerrolle',delay)
      const dx=pos.x-arena.x,dz=pos.z-arena.z
      const room=(a:number)=>{const b=dx*sin(a)+dz*cos(a);return -b+Math.sqrt(Math.max(0,b*b-dx*dx-dz*dz+19*19))}
      const yaw=room(angleTo(pos,player))>12?angleTo(pos,player):angleTo(pos,arena),length=room(yaw)
      h.line(pos.x,pos.z,yaw,length+2.5,5.6,{delay,hold:.62,damage:19,push:13,color:rose,quiet:true,touched:r=>parried(r,.25)})
      // Auf der Stelle durchdrehen, bis der Boden raucht.
      yield* wait(delay,(u,dt)=>{
        face(yaw,9,dt)
        pose.v.tumble+=dt*(4+u*15)
        if(Math.random()<.5) sparks.burst('dust',pos.x-sin(yaw)*2,arena.y+.3,pos.z-cos(yaw)*2,1,{color:0xc79a8a,speed:2,dir:w.set(-sin(yaw)*6,2,-cos(yaw)*6),size:1.9,life:.8,gravity:0})
      })
      body.yaw=yaw
      const x=pos.x,z=pos.z
      yield* wait(.62,(u,dt)=>{
        const k=ease.soft(u)*.35+u*.65
        pos.x=x+sin(yaw)*length*k;pos.z=z+cos(yaw)*length*k
        pose.v.tumble+=dt*21
        sparks.burst('dust',pos.x,arena.y+.3,pos.z,1,{color:0xc79a8a,blend:0xffd9c0,radius:2,speed:3,up:2.4,size:2.5,life:.9,gravity:0})
        sparks.burst('shard',pos.x,arena.y+.3,pos.z,1,{color:0xffe0c0,blend:tint(),speed:6,up:4,size:.4,life:.5})
        bubbles(pos.x,arena.y+1.5,pos.z,1,4)
      })
      stage.shake=Math.max(stage.shake,.42)
      boom(pos.x+sin(yaw)*2,pos.z+cos(yaw)*2,3)
    }
    pose.set({tumble:pose.v.tumble%tau})
    pose.to({tumble:tau},.3,ease.out)
    yield* wait(.3)
    pose.set({tumble:0})
    // Schwindlig.
    open=2.2
    pose.to({curl:0,...both(2.4,-1.6,1.3,.6),lean:.3,drop:1,nod:.3,frown:-.4},.45,ease.back)
    yield* wait(2.2,u=>{pose.v.roll=.13*sin(u*13)*(1-u);pose.v.look=.6*sin(u*13+.6)*(1-u)})
    open=0
    recover(.5)
    yield* wait(.4)
  }
  /** Ohne Panzer bleibt nur Tempo. Der letzte Schlag ist der einzige, den man nicht halten kann. */
  function* flurry():Play {
    duelist.tell('Tausend Fäuste',1.1)
    pose.to({...both(2,.8,-.6,-.3),lean:-.1,drop:.6,jaw:.7,shiver:.5,frown:1},.6,ease.out)
    yield* wait(.6,(u,dt)=>{face(angleTo(pos,player),4,dt);hide.heat.value=warmth*(1+u)})
    pose.set({shiver:0})
    let q=1
    for(let i=0;i<8;i++) {
      h.cone(pos.x,pos.z,body.yaw,9,.5,{delay:i?.36:.5,hold:.08,damage:8,push:2,color:0xffc4a0,quiet:true,touched:r=>{if(r==='parry') {chip(30);duelist.shake(.05)}}})
      yield* wait(i?.21:.36,(u,dt)=>{face(angleTo(pos,player),2.4,dt);go(distance()>5?5:0,dt)})
      throwFist(q,.45-.25*(i%3),.05)
      yield* wait(.05)
      crackAir(q,.7)
      q=-q
    }
    swing[0]=swing[1]=0
    duelist.tell('Letzte Faust',1.05)
    pose.to({...fist(1,2.1,1.7,-1.1,-.7),...fist(-1,1,.4,2.8,-.3),twist:1.15,lean:-.22,drop:.2,nod:-.1},.5,ease.out)
    yield* wait(.25,(u,dt)=>face(angleTo(pos,player),4,dt))
    const p=ahead(5.2),x=p.x,z=p.z
    h.circle(x,z,7,{delay:.8,damage:25,unblockable:true,push:14,quiet:true,struck:()=>{
      boom(x,z,7)
      stage.shake=Math.max(stage.shake,.75)
      h.wave(x,z,4,25,1.6,{delay:.1,damage:13,color:rose})
      for(let k=0;k<16;k++) {const a=k*2.4,r=1.5+5*Math.sqrt(k/16);corals.rise(x+sin(a)*r,z+cos(a)*r,1.4+Math.random(),{delay:r*.02,hold:.6,lean:.3})}
    }})
    yield* wait(.7,u=>{hide.heat.value=warmth*(1.6+u)})
    swing[1]=1.5
    pose.to({...fist(1,.5,-1.7,3.6,.75),twist:-.6,lean:.62,drop:1.15},.1,ease.in)
    yield* wait(.3)
    swing[1]=0
    hide.heat.value=warmth
    open=2.2
    pose.to({...fist(1,.9,-2,3,.8),...fist(-1,1.8,-1.6,1.6,.5),lean:.52,nod:.3,jaw:.4,frown:0},.4)
    yield* wait(2.2,u=>{pose.v.jaw=.3+.25*sin(u*26)})
    open=0
    recover(.5)
    yield* wait(.4)
  }

  const duelist=duel(c,{
    max:1500,poise:340,gates:[.66,.33],pause:[1.3,1,.65],stagger:5.2,
    moves:[
      {name:'jabs',run:jabs,far:13,weight:1.5},{name:'hook',run:hook,far:11,weight:1.2},
      {name:'cavitation',run:cavitation,near:4,weight:1.6,again:7},{name:'quake',run:quake,far:14,weight:1.2,again:5},
      {name:'chain',run:chain,near:7,weight:1.2,again:9},
      {name:'grove',run:grove,from:2,weight:1.2,again:10},{name:'tumble',run:tumble,from:2,weight:1.6,again:11},
      {name:'flurry',run:flurry,from:3,far:14,weight:2.2,again:13}
    ],
    roam(dt) {
      // Seitwärts lauern wie ein Krebs.
      const d=distance(),yaw=angleTo(pos,player),off=face(yaw,1.9+view.phase*.3,dt)
      if((change-=dt)<0) {change=1.2+Math.random()*1.6;strafe=-strafe}
      go(d>7.5 && off<.9?3.6+view.phase*.7:d<4?-2.2:0,dt,strafe*(2+view.phase*.5))
      pose.v.look=mix(pose.v.look,clamp(turn(body.yaw,yaw),-.8,.8),1-Math.exp(-dt*5))
      pose.v.roll=mix(pose.v.roll,-slide*.025,1-Math.exp(-dt*5))
    },
    broke() {
      open=swing[0]=swing[1]=0
      chip(plateLife)
      pose.set({tumble:0})
      pose.to({curl:0,...both(1.7,-2.2,2.6,.7),sit:.55,lean:.55,drop:.5,nod:.45,jaw:.6,frown:-.5,twist:0,roll:0,look:0,shiver:0},.45,ease.out)
      hide.heat.value=warmth*.5
      sparks.ring(pos.x,pos.z,11,0xfff0f4,3)
      rig.at('chest',at,0,.5,1)
      sparks.burst('shard',at.x,at.y,at.z,34,{color:0xffffff,blend:rose,speed:12,up:3,size:.6,life:.8})
    },
    rose() {
      hide.heat.value=warmth
      recover(.6)
      h.wave(pos.x,pos.z,3,15,1.5,{delay:.55,damage:10,color:tint()})
    },
    fell() {
      open=swing[0]=swing[1]=0
      for(let n=0;n<4;n++) burst(n)
      pose.set({tumble:0})
      pose.to({curl:0,...both(1.6,-2.4,2.3,.8),sit:.75,lean:.6,drop:.45,nod:.5,jaw:.25,frown:-.8,twist:0,roll:0,look:0,shiver:.6},.9,ease.out)
      hide.heat.value=.4
      c.say('Sie hebt die Fäuste nicht mehr. Nur noch der Splitter.','Nami')
    },
    armor(blow) {
      const sit=duelist.broken?Math.min(1,sitting()):sitting()
      return Math.max(guardFactor[sit]*(open>0?1.4:1),1/Math.max(1,blow.damage))
    },
    struck(blow:Blow,damage) {
      const hard=blow.finisher || blow.poise>=24,left=sitting()
      if(left && !duelist.fallen) chip(blow.finisher?plateLife:hard?46:Math.max(4,blow.poise*.6))
      if(++hits===4 && left>2 && !told) {told=true;c.say(lines.hint,'Nami')}
      hide.flash.value=blow.finisher?1.4:left?.4:.8
      v.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+v.x*1.9,z=pos.z+v.z*1.9,y=blow.from.y+1.4
      // Auf Panzer springen kalte Funken, auf Haut warme.
      sparks.burst('shard',x,y,z,blow.finisher?34:left?6:10,{color:left?0xdffcff:0xfff0d0,blend:left?teal:rose,speed:blow.finisher?13:left?9:6,up:2,size:left?.32:.44,life:.45})
      if(left) sparks.ring(x,z,1.5,0xbff6ff,1.8,y)
      if(open>0 && damage>0) duelist.shake(.035)
    }
  })
  duelist.stand(pos)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[8,1,17],to:[5,1.4,14],look:[0,2.6,-.5],lookTo:[0,2.8,-.5],fov:42},
    {at:3.2,from:[-8.5,1.5,8.5],to:[-10,2.4,10.5],look:[0,3.6,0],lookTo:[0,5.6,0],fov:52},
    {at:5.6,from:[1.9,7.6,5.2],to:[1,7.8,4.5],look:[0,7.8,1],lookTo:[0,7.85,1],fov:36,ease:ease.line},
    {at:8.2,from:[1.4,1.5,14.5],to:[.5,2.2,12.8],look:[0,5.6,0],lookTo:[0,6.2,0],fov:56,ease:ease.out}
  ]
  const ending=12
  const once=(n:number,t:number,when:number,f:()=>void)=>{if(cue===n && t>=when) {cue++;f()}}
  const shift=([x,y,z]:Point):Point=>[x+(pos.x-arena.x)*cos(bow)-(pos.z-arena.z)*sin(bow),y,z+(pos.x-arena.x)*sin(bow)+(pos.z-arena.z)*cos(bow)]
  const local=(cuts:Cut[])=>cuts.map(s=>({...s,from:shift(s.from),to:s.to && shift(s.to),look:shift(s.look),lookTo:s.lookTo && shift(s.lookTo)}))
  function settle(dt:number) {
    for(let n=0;n<4;n++) if(shed[n]) shed[n]+=dt
    if(calming>0 && (calming-=dt)<=0) pose.to({shiver:0,roll:0},.25)
    body.update(dt)
    corals.update(dt)
    streaks.forEach((k,i)=>{rig.at(i?'fistR':'fistL',at,0,0,1.6);k.push(at,.34,swing[i]*.6)})
  }
  function clash() {
    rig.at('chest',at,0,.4,4.4)
    sparks.ring(at.x,at.z,12,0xeaffff,3.2,at.y)
    sparks.ring(pos.x,pos.z,20,tint(),3)
    sparks.burst('shard',at.x,at.y,at.z,50,{color:0xffffff,blend:rose,speed:14,up:3,size:.6,life:.9})
    sparks.burst('glow',at.x,at.y,at.z,5,{color:0xeaffff,speed:1,size:7,life:.2,shine:2})
    bubbles(at.x,at.y,at.z,30,9,.7)
    stage.shake=Math.max(stage.shake,.6)
  }
  /** Fäuste zusammenschlagen: erst weit, dann Knall. */
  const wide={...both(3.6,1.1,.9,-.2),lean:-.25,nod:-.35,jaw:1,twist:0,frown:1}
  const together={...both(1.12,.4,3.2,0),lean:.12,nod:0,jaw:.2}
  pose.set({curl:1})
  hide.heat.value=.2
  settle(0)

  return {
    name:view.name,position:pos,radius:2.3,height:9,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=rose;stage.mood.strength=smooth(t,0,3)*.42;stage.mood.dark=.2*smooth(t,0,3)
      if(t>900) {
        cue=0
        swing[0]=swing[1]=0
        pose.set(still)
        hide.heat.value=1
        settle(0)
        return true
      }
      camera.play(t,intro,ending)
      hide.heat.value=.2+.8*smooth(t,3.4,5)+.9*smooth(t,9,9.2)*(1-smooth(t,10,11.4))
      if(t<4 && Math.random()<dt*14) bubbles(arena.x+(Math.random()-.5)*5,arena.y+.5+Math.random()*4,arena.z+(Math.random()-.5)*5,1,.5)
      once(0,t,1.4,()=>{pose.to({shiver:.7},.6);stage.shake=.12})
      once(1,t,2.6,()=>pose.to({tumble:-.35},.5))
      once(2,t,3.5,()=>{
        // Der Fels rollt sich auf.
        pose.to({curl:0,shiver:0,tumble:0,drop:.9,...both(2.2,-1.9,1.9,.7),lean:.4,nod:.4},1.15,ease.soft)
        boom(arena.x,arena.z,5)
        stage.shake=.4
        for(let i=0;i<14;i++) corals.rise(arena.x+sin(i*.45)*(3.6+i%3),arena.z+cos(i*.45)*(3.6+i%3),1+Math.random(),{delay:i*.04,hold:.6})
      })
      once(3,t,4.8,()=>recover(1))
      once(4,t,5.7,()=>pose.to({nod:.22,look:.35,frown:.1},.1))
      once(5,t,6,()=>{pose.to({nod:0,look:.1,frown:.8},1.1);c.say(lines.wake)})
      once(6,t,8.2,()=>c.say(lines.empty,'Nami'))
      once(7,t,8.4,()=>pose.to(wide,.55,ease.out))
      once(8,t,9.05,()=>{swing[0]=swing[1]=1.2;pose.to(together,.1,ease.in)})
      once(9,t,9.16,()=>{swing[0]=swing[1]=0;clash();c.card()})
      once(10,t,10,()=>cock(1,.5))
      once(11,t,10.7,()=>throwFist(1,.15,.06))
      once(12,t,10.77,()=>{crackAir(1,2.2);swing[1]=0;stage.shake=.6;for(let i=0;i<5;i++) sparks.ring(arena.x,arena.z+7+i*2.4,3+i*.7,0xeaffff,3,arena.y+5.4-i*.4)})
      once(13,t,11.25,()=>recover(.7))
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      duelist.fight(dt)
      if(pose.v.curl<.4) block(player,pos.x,pos.z,1.7,arena.y+5)
      if(view.phase>2 && Math.random()<dt*7) {rig.at('chest',at,(Math.random()-.5)*2,Math.random(),0);bubbles(at.x,at.y,at.z,1,1,.35)}
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0
        open=swing[0]=swing[1]=0
        bow=body.yaw
        camera.reset()
        scene=local(phase===2?[
          {at:0,from:[4.4,3.2,10.5],to:[3.4,4.4,9],look:[0,5,.5],lookTo:[0,6.2,.5],fov:50,blend:.35},
          {at:1.8,from:[-2,1.4,14],to:[-1,2.2,12.6],look:[0,5.6,0],lookTo:[0,6.2,0],fov:54}
        ]:[
          {at:0,from:[-2.6,6.6,7],to:[-1.7,7.4,5.8],look:[0,7,.8],lookTo:[0,7.7,1],fov:46,blend:.35},
          {at:1.9,from:[1.6,1.3,13],to:[.7,2,14.5],look:[0,5.6,0],lookTo:[0,6,0],fov:56}])
        pose.set({tumble:0})
        pose.to({curl:0,sit:.25,...both(1.5,-1.6,2.2,.6),lean:.42,drop:.7,nod:phase===2?.35:.1,jaw:0,twist:0,roll:0,look:0,shiver:1,frown:0},.45,ease.out)
        for(let n=0;n<4;n++) if(!shed[n] && phase===3) burst(n)
      }
      const start=()=>duelist.next(phase===2?'tumble':'flurry')
      /** Zwei Platten wachsen nach: Helm und Rücken, Brust. */
      const regrow=()=>{for(const n of [2,3]) {shed[n]=0;crack[n]=plateLife}}
      if(t>900) {
        warmth=phase===2?1.2:1.9
        pose.set(still)
        for(let n=0;n<4;n++) {grow[n]=1;if(phase===3 || n<2) shed[n]=shed[n]||2}
        if(phase===2) regrow()
        hide.heat.value=warmth
        settle(0)
        start()
        return true
      }
      camera.play(t,scene,4.1,bow)
      once(0,t,.45,()=>c.say(phase===2?lines.molt:lines.bare))
      if(phase===2) {
        hide.heat.value=1+1.4*smooth(t,.4,1.8)*(1-smooth(t,3,3.9))
        // Häutung: Was noch sitzt, fällt; dann schießt neue Schale hervor.
        once(1,t,1.15,()=>{for(let n=0;n<4;n++) burst(n)})
        once(2,t,2.05,()=>{regrow();grow[2]=grow[3]=.01;pose.to({...wide,sit:0,drop:-.1,shiver:.2},.35,ease.back);clash();warmth=1.2})
        if(t>2.05) grow[2]=grow[3]=ease.back(clamp((t-2.05)/.55,.01,1))
      } else {
        hide.heat.value=1.2+1.9*smooth(t,.4,1.9)*(1-smooth(t,3,3.9))
        if(t>.9 && t<1.9 && Math.random()<dt*40) {rig.at('chest',at,(Math.random()-.5)*3,(Math.random()-.5)*2,0);bubbles(at.x,at.y,at.z,1,2,.5)}
        once(1,t,1.95,()=>{pose.to({...wide,sit:0,drop:-.1,shiver:.3},.35,ease.back);warmth=1.9;stage.shake=.5})
        once(2,t,2.1,()=>{sparks.ring(pos.x,pos.z,17,rose,3);rig.at('chest',at);bubbles(at.x,at.y,at.z,40,10,.7);sparks.burst('shard',at.x,at.y,at.z,40,{color:rose,blend:0xffffff,speed:14,up:3,size:.6,life:1})})
      }
      once(3,t,3.1,()=>{swing[0]=swing[1]=1.2;pose.to(together,.09,ease.in)})
      once(4,t,3.2,()=>{swing[0]=swing[1]=0;clash();pose.set({shiver:0})})
      once(5,t,3.6,()=>recover(.5))
      settle(dt)
      if(t<4.1) return false
      grow[2]=grow[3]=1
      hide.heat.value=warmth
      start()
      return true
    },
    outro(t,dt) {
      if(t<=dt) {
        cue=0
        open=swing[0]=swing[1]=0
        bow=body.yaw
        camera.reset()
        stage.mood.strength=.42
        scene=local([
          {at:0,from:[3.4,3.6,8.4],to:[2.4,3.9,7.2],look:[0,4,1.4],lookTo:[0,5,1.3],fov:44},
          {at:4,from:[-2.4,6.4,7],to:[-1.5,6.9,5.9],look:[0,6.2,.8],lookTo:[0,7,1],fov:42},
          {at:8.1,from:[5,1.4,13],to:[7,2.4,17],look:[0,4.6,0],lookTo:[0,5.6,0],fov:48}])
      }
      if(t>900) return true
      camera.play(t,scene,13,bow)
      rig.at('chest',at,0,1.1,1.6)
      once(0,t,.15,()=>{
        sparks.ring(at.x,at.z,12,0xeafff4,3.4,at.y)
        sparks.burst('shard',at.x,at.y,at.z,60,{color:0xd8fff0,blend:0xbfffe6,speed:15,size:.6,life:1.1,gravity:2})
        pose.to({shiver:0,jaw:0,nod:.35,lean:.35},1.5)
      })
      if(t>1 && t<4) sparks.burst('glow',at.x,at.y+smooth(t,1,4)*3.2,at.z,1,{color:0xd8fff0,speed:.5,size:1.5,life:.5})
      hide.heat.value=.4+.6*smooth(t,3,5)
      stage.mood.dark=.2*(1-smooth(t,2,6))
      once(1,t,3.7,()=>pose.to({sit:.35,drop:.3,lean:.1,nod:.05,frown:-.6,...both(1.6,-1.2,2.2,.3)},1.4))
      once(2,t,4.2,()=>c.say(lines.free))
      once(3,t,6.9,()=>c.say(lines.warn,'Nami'))
      // Faust in die Hand, eine Verbeugung.
      once(4,t,8.1,()=>{pose.to({...both(1.1,.1,2.9,0),sit:0,drop:.2,lean:.05,nod:0},.8)})
      once(5,t,9,()=>{c.say(lines.plea);pose.to({lean:.5,nod:.45,drop:.5},1.2)
        for(let i=0;i<44;i++) {const a=i*2.4,r=4+14*Math.sqrt(i/44);corals.rise(pos.x+sin(a)*r,pos.z+cos(a)*r,.9+Math.random(),{delay:r*.1,hold:9,lean:.2})}})
      const fade=smooth(t,10.4,12.7)
      hide.gone.value=fade*1.02
      hide.edge.value.set(0xbff6ff)
      if(t>9.8 && t<12.8) {rig.at('chest',at,(Math.random()-.5)*5,(Math.random()-.7)*5,(Math.random()-.5)*4);bubbles(at.x,at.y,at.z,2,1.2,.7)}
      settle(dt)
      return t>=13
    },
    dispose() {
      for(const k of streaks) k.dispose()
      glare.dispose()
      corals.dispose()
      rig.dispose()
    }
  }
}

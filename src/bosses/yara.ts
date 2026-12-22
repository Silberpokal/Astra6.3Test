import * as T from 'three/webgpu'
import { type Blow, type Defence, stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait, walker } from './shared-duel'
import { grain, Sculpt, skin, type Hide, type Rig } from './shared-sculpt'
import { spikes } from './shared-spikes'

const {sin,cos,PI}=Math
const soot=0x1a1014,wine=0x7c1420,blood=0xc42a1c,ember=0xff6a24,flame=0xffb03a,gilt=0xe8b04a,light=0xffe9b0

const plumes=19,trains=5,links=5
/** Ansatz, Winkel zur Längsachse und Länge jeder Schwungfeder (rechte Seite). */
const quill=(i:number)=>{
  if(i<2) return {bone:'wingA',x:mix(1.7,2.45,i),y:5.5,z:.3-i*.02,turn:-.12+i*.06,length:2.3+i*.15,width:.8}
  if(i<9) {const u=(i-2)/6;return {bone:'wingB',x:mix(2.85,5,u),y:5.54-u*.04,z:mix(.28,.68,u),turn:mix(.02,.3,u),length:mix(2.55,3.1,u),width:.82}}
  const u=(i-9)/9
  return {bone:'wingC',x:mix(5.2,6.55,u),y:5.5-u*.1,z:mix(.7,.45,u),turn:mix(.38,1.32,u),length:mix(3.25,3.9,sin(u*PI*.62)),width:mix(.78,.56,u)}
}

/** Kranich aus Glut: 18 m Spannweite, Schweif wie eine Schleppe, das Gesicht hinter schwarzem Lack. */
export function yaraModel(parent:T.Object3D,hide:Hide):Rig {
  const s=new Sculpt(),rng=random(41)
  s.bone('body',null,[0,4.6,-.2]).bone('chest','body',[0,4.9,.9]).bone('rump','body',[0,4.75,-1.5])
    .bone('n0','chest',[0,5.3,1.5]).bone('n1','n0',[0,6.1,2.1]).bone('n2','n1',[0,7,2.25]).bone('n3','n2',[0,7.9,2.1])
    .bone('head','n3',[0,8.7,2.3]).bone('jaw','head',[0,8.48,2.75]).bone('crest','head',[0,9.1,2.15])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.bone(`wingA${k}`,'chest',[q*.75,5.35,.7]).bone(`wingB${k}`,`wingA${k}`,[q*2.7,5.55,.35]).bone(`wingC${k}`,`wingB${k}`,[q*5.1,5.5,.85])
      .bone(`fire${k}`,`wingB${k}`,[q*4,5.6,.6])
      .bone(`thigh${k}`,'body',[q*.62,4.3,-.2]).bone(`shin${k}`,`thigh${k}`,[q*.68,2.35,-.65]).bone(`foot${k}`,`shin${k}`,[q*.72,.2,-.1])
    for(let i=0;i<plumes;i++) {const f=quill(i);s.bone(`q${k}${i}`,f.bone+k,[q*f.x,f.y,f.z])}
  }
  const path:Point[]=[[0,4.85,-2.3],[0,4.25,-4.1],[0,2.7,-5.5],[0,1.15,-6.9],[0,.5,-8.7],[0,.4,-10.6]]
  for(let i=0;i<trains;i++) for(let j=0;j<links;j++) s.bone(`t${i}${j}`,j?`t${i}${j-1}`:'rump',[(i-2)*.16,path[j][1]+(2-Math.abs(i-2))*.05,path[j][2]])
  const neck=['chest','n0','n1','n2','n3','head'],trunk=['rump','body','chest','n0']

  /** Feder: dunkle Fahne, glühender Kiel, heller Saum. */
  const feather=(bones:string|readonly string[],from:Point,to:Point,width:number,o:{face?:Point,base?:number,tip?:number,flutter?:number,kiel?:number,glow?:number,rows?:number,bend?:number,point?:number}={})=>{
    const {face=[0,1,0],base=wine,tip=ember,flutter=.12,kiel=0,glow=.5,rows=6,bend=.05,point=.68}=o,shade=.85+rng()*.3
    s.blade(from,to,width,{bones,face,rows,bend,point,flutter:t=>.021+t*t*flutter,
      color:(t,e)=>paint(paint(paint(soot,base,.35+t*1.3),tip,smooth(t,.35,1)*(e?1:.7)),0xffd98a,e?smooth(t,.72,1)*.75:0).multiplyScalar(shade),
      glow:(t,e)=>glow*(smooth(t,.55,1)*(e?1.1:.6)+(e?.05:0))})
    if(kiel) {
      const p=(u:number,l:number):Point=>[mix(from[0],to[0],u),mix(from[1],to[1],u)+l,mix(from[2],to[2],u)],l=Math.hypot(to[0]-from[0],to[1]-from[1],to[2]-from[2])*bend
      s.tube([p(0,.01),p(.45,l+.025),p(.9,l*.35+.02)],[kiel,kiel*.8,.006],{bones,sides:5,per:3,color:t=>paint(light,flame,t),glow:1.25,flutter:t=>.021+t*t*flutter})
    }
  }

  // Leib und Hals unter dem Gefieder
  s.tube([[0,4.85,-2.4],[0,4.75,-1.6],[0,4.55,-.4],[0,4.75,.7],[0,5.2,1.45]],[.22,.72,1.08,1.05,.62],{bones:trunk,sides:20,per:4,color:wine,rough:.1})
  s.tube([[0,5,1.15],[0,5.5,1.72],[0,6.2,2.12],[0,7,2.25],[0,7.9,2.1],[0,8.6,2.26]],[.7,.52,.36,.29,.27,.3],{bones:neck,sides:14,per:4,color:(t)=>paint(wine,soot,smooth(t,.1,.35))})
  // Rumpfgefieder in Ziegellagen, von hinten nach vorn
  for(let j=0;j<15;j++) for(let i=0;i<20;i++) {
    const u=j/14,z=mix(-2.2,1.55,u),r=[.35,.8,1.08,1.14,1.02,.66][Math.min(5,Math.floor(u*5))],r2=[.35,.8,1.08,1.14,1.02,.66][Math.min(5,Math.floor(u*5)+1)],R=mix(r,r2,u*5%1)
    const a=(i+(j%2)*.5)*tau/20,y=4.72+smooth(u,.62,1)*.5-sin(u*PI)*.1,x=sin(a)*R,yy=y+cos(a)*R*1.02,l=.85+rng()*.3
    const belly=smooth(-cos(a),-.1,.8)
    feather(trunk,[x*.96,yy,z],[x*1.12+sin(a)*.08,yy+cos(a)*.06-.1,z-l],.44,{face:[sin(a),cos(a),.1],rows:4,flutter:.02,glow:.3,bend:.1,
      base:belly>.5?0x4a1018:wine,tip:belly>.5?0x9a2018:u>.7?flame:ember})
  }
  // Hals: oben rußschwarz wie beim Schneekranich, zur Brust hin Glut
  const spine=new T.CatmullRomCurve3([[0,5.1,1.3],[0,5.6,1.78],[0,6.2,2.12],[0,7,2.25],[0,7.9,2.1],[0,8.55,2.2]].map(p=>new T.Vector3(...p as Point)))
  for(let j=0;j<26;j++) for(let i=0;i<11;i++) {
    const u=j/25,p=spine.getPoint(u),g=spine.getTangent(u),a=(i+(j%2)*.5)*tau/11,R=mix(.72,.28,smooth(u,0,.42)),l=mix(.8,.46,u)
    const nx=sin(a),ny=cos(a)*g.z,nz=-cos(a)*g.y
    feather(neck,[p.x+nx*R*.95,p.y+ny*R,p.z+nz*R],[p.x+nx*(R+.1),p.y+ny*(R+.1)-g.y*l,p.z+nz*(R+.1)-g.z*l],mix(.52,.3,u),{face:[nx,ny,nz],rows:3,flutter:.015,bend:.08,
      base:u>.36?0x100a0d:wine,tip:u>.36?0x2c1418:ember,glow:u>.36?.1:.4})
  }
  // Brust: Lagen, die nach unten hängen
  for(let j=0;j<9;j++) for(let i=0;i<13;i++) {
    const e=mix(1.05,-1.15,j/8),a=((i+(j%2)*.5)/12-.5)*3.5,cx=sin(a)*cos(e),cy=sin(e),cz=cos(a)*cos(e)
    const o:Point=[cx*1.06,4.82+cy*1.08,.62+cz*1.12]
    feather(['chest','body'],o,[o[0]+cx*.1+sin(a)*-sin(e)*-.15,o[1]-.78,o[2]+cz*.06+cos(a)*sin(e)*.55],.52,{face:[cx,cy+.25,cz],rows:4,flutter:.015,bend:.1,glow:.32,base:wine,tip:j<3?ember:j<6?0xe0481c:blood})
  }
  // Brustschürze mit Splitter in goldenem Reif
  s.shard([0,4.85,1.85],[0,6.05,2.42],.27,{bones:'chest',color:0xbfffe6,glow:2.7,sides:6,waist:.42})
  for(const q of [-1,1]) {
    s.tube([[0,4.72,1.95],[q*.36,5,2.06],[q*.42,5.5,2.2],[q*.16,5.98,2.32],[q*.04,6.2,2.34]],[.03,.075,.085,.06,.02],{bones:'chest',sides:8,per:5,color:gilt,glow:.14})
    for(let i=0;i<3;i++) s.tube([[q*.4,5.2+i*.2,2.08],[q*(.75+i*.08),5.3+i*.24,1.75],[q*(.98+i*.02),5.5+i*.25,1.2]],[.04,.05,.012],{bones:'chest',sides:6,per:4,color:gilt,glow:.12})
  }
  for(let i=0;i<9;i++) {
    const a=(i-4)*.3
    s.tube([[sin(a)*.62,4.8,1.62+cos(a)*.3],[sin(a)*.72,4.45,1.7+cos(a)*.3]],.018,{bones:'chest',sides:4,per:1,color:gilt})
    s.ball([sin(a)*.73,4.33,1.7+cos(a)*.3],[.075,.11,.075],{bones:'chest',color:i%2?0xd8302a:gilt,detail:6,glow:.2})
  }

  // Flügel
  for(const q of [-1,1]) {
    const k=q<0?'L':'R',arm=[`wingA${k}`,`wingB${k}`,`wingC${k}`]
    s.tube([[q*.5,5.2,.7],[q*1.6,5.5,.5],[q*2.7,5.55,.35],[q*3.9,5.58,.62],[q*5.1,5.5,.85],[q*5.9,5.45,.75],[q*6.65,5.38,.5]],[.42,.36,.27,.23,.2,.14,.05],{bones:arm,sides:10,per:4,color:wine})
    for(let i=0;i<plumes;i++) {
      const f=quill(i),b=`q${k}${i}`,dx=sin(f.turn)*q,dz=-cos(f.turn),far=i>=9
      const go=(l:number,x=0,y=0,z=0):Point=>[q*f.x+dx*l+x,f.y+y,f.z+dz*l+z]
      feather(b,go(-.05),go(f.length,0,-.05),f.width,{kiel:.045,rows:9,flutter:.16,bend:.045,point:far?.6:.72,base:far?0x5a1018:wine,tip:far?0xff5a1c:ember,glow:.75})
      // Untere Lage, dunkler; schließt die Lücken
      feather(b,go(0,q*.16,-.05),go(f.length*.9,q*.2,-.14),f.width*.95,{rows:6,flutter:.14,base:0x3a0c14,tip:0xa82418,glow:.35})
      for(const [l,w,up,shift] of [[1.55,.56,.07,-.1],[1.5,.56,.09,.1],[.98,.46,.15,-.12],[.95,.46,.17,.12]])
        feather(b,go(-.12,q*shift,up),go(l*(far?1.1:1),q*shift*1.3,up-.03),w,{rows:5,flutter:.04,bend:.09,glow:.35,base:l>1.2?blood:wine,tip:l>1.2?flame:0xff8a2e})
    }
    // Kleine Decken schließen die Vorderkante
    for(let j=0;j<3;j++) for(let i=0;i<30;i++) {
      const u=(i+j*.33)/30,at=u<.33?[mix(.7,2.7,u*3),5.45,mix(.75,.4,u*3)]:u<.73?[mix(2.7,5.1,(u-.33)/.4),5.6,mix(.4,.9,(u-.33)/.4)]:[mix(5.1,6.5,(u-.73)/.27),5.52,mix(.9,.55,(u-.73)/.27)]
      const n=Math.min(plumes-1,u<.33?Math.floor(u*6):u<.73?2+Math.floor((u-.33)/.4*7):9+Math.floor((u-.73)/.27*10))
      feather(`q${k}${n}`,[q*at[0],at[1]+.18-j*.03,at[2]+.16-j*.16],[q*(at[0]+.12),at[1]+.2-j*.02,at[2]-.5-j*.2],.34,{rows:3,flutter:.012,bend:.16,glow:.2,base:0x8c1a20,tip:0xff9a3a})
    }
    for(let j=0;j<3;j++) for(let i=0;i<26;i++) {
      const u=(i+j*.33)/26,t=u*3,bone=t<1.02?`wingA${k}`:t<2.1?`wingB${k}`:`wingC${k}`
      const p:Point=t<1?[mix(.75,2.7,t),mix(5.3,5.55,t),mix(.7,.35,t)]:t<2?[mix(2.7,5.1,t-1),5.54,mix(.35,.85,t-1)]:[mix(5.1,6.6,t-2),mix(5.5,5.4,t-2),mix(.85,.5,t-2)]
      const r=mix(.34,.1,u),b=[1.1,-.1,-1.2][j]
      s.blade([q*p[0],p[1]+sin(b)*r,p[2]+cos(b)*r+.04],[q*(p[0]+.5),p[1]+sin(b)*r*1.3,p[2]+cos(b)*r-.06],.4,{bones:bone,rows:4,bend:.1,face:[0,sin(b),cos(b)+.1],
        color:t=>paint(wine,j===0?0xff8a2e:blood,t),glow:t=>t*.3,flutter:.021})
    }
    // Goldreife und Krallen am Handgelenk
    s.tube(Array.from({length:9},(_,i):Point=>[q*5.02,5.5+cos(i*tau/8)*.27,.84+sin(i*tau/8)*.27]),.06,{bones:arm,sides:6,per:3,color:gilt,glow:.15})
    s.tube([[q*5.1,5.55,1],[q*5.25,5.62,1.5],[q*5.2,5.45,1.95]],[.12,.09,.01],{bones:`wingC${k}`,sides:7,per:4,color:t=>paint(soot,gilt,t)})
    // Flammen auf dem Flügel, schlafen bis Phase 2
    for(let i=0;i<22;i++) {
      const x=mix(1.3,6.3,(i+rng()*.6)/22),l=.7+rng()*1.1
      s.blade([q*x,5.6,.55],[q*(x+.25),5.6+l,-.3-rng()*.8],.42+rng()*.25,{bones:`fire${k}`,color:t=>paint(0xffd25a,0xff3208,smooth(t,.05,.8)),glow:t=>1.7-t*.8,flutter:t=>.021+t*.4,rows:5,point:.3,bend:.2,face:[0,.4,1]})
    }

    // Beine: befiederte Schenkel, schwarze Läufe mit Goldringen
    s.tube([[q*.5,4.75,-.15],[q*.63,4,-.28],[q*.67,3.1,-.48],[q*.68,2.4,-.64]],[.52,.46,.24,.15],{bones:[`thigh${k}`,`shin${k}`],sides:12,per:4,color:wine})
    for(let j=0;j<7;j++) for(let i=0;i<9;i++) {
      const a=(i+j%2*.5)*tau/9,y=4.6-j*.3,R=mix(.52,.18,smooth(y,4.3,2.7)),z=-.18-(4.6-y)*.2
      feather(`thigh${k}`,[q*.62+sin(a)*R,y,z+cos(a)*R],[q*.65+sin(a)*(R+.06),y-.62,z-.14+cos(a)*(R+.06)],.32,{face:[sin(a),.2,cos(a)],rows:3,flutter:.02,base:0x5a1018,tip:j>4?ember:blood,glow:.35,bend:.08})
    }
    const shank=(t:number,a:number,x:number,y:number)=>paint(soot,0x4a2620,.5+.5*sin(y*26))
    s.tube([[q*.68,2.62,-.6],[q*.68,2.35,-.66],[q*.7,1.3,-.4],[q*.72,.3,-.12]],[.12,.17,.095,.13],{bones:[`thigh${k}`,`shin${k}`,`foot${k}`],sides:9,per:5,color:shank})
    for(const y of [1.95,1.8,.62]) s.tube(Array.from({length:7},(_,i):Point=>[q*.7+sin(i*tau/6)*.15,y,mix(-.12,-.62,(y-.3)/2)+cos(i*tau/6)*.15]),.035,{bones:`shin${k}`,sides:5,per:2,color:gilt,glow:.2})
    for(const [a,l] of [[-.55,1],[0,1.2],[.55,1],[PI,.62]] as const) {
      const x=q*.72,z=-.08,dx=sin(a),dz=cos(a)
      s.tube([[x,.3,z],[x+dx*l*.4,.2,z+dz*l*.4],[x+dx*l*.8,.1,z+dz*l*.8]],[.12,.09,.07],{bones:`foot${k}`,sides:7,per:3,color:shank})
      s.tube([[x+dx*l*.76,.12,z+dz*l*.76],[x+dx*l*.95,.16,z+dz*l*.95],[x+dx*l*1.14,.01,z+dz*l*1.14]],[.07,.06,.008],{bones:`foot${k}`,sides:6,per:3,color:t=>paint(ember,flame,t),glow:.8})
    }
  }

  // Schweif: kurzer Fächer, darunter fünf lange Schleppfedern
  for(let i=0;i<13;i++) {
    const a=(i-6)*.13
    feather('rump',[sin(a)*.35,4.95-Math.abs(a)*.12,-1.9],[sin(a)*3,4.5-Math.abs(a)*.5,-1.9-cos(a)*2.7],.62,{kiel:.035,rows:6,flutter:.12,base:wine,tip:flame,glow:.6})
  }
  for(let i=0;i<trains;i++) {
    const x=(i-2)*.16,own=Array.from({length:links},(_,j)=>`t${i}${j}`),lift=(2-Math.abs(i-2))*.05,cut=1-Math.abs(i-2)*.06
    const line=new T.CatmullRomCurve3(path.map(([,y,z])=>new T.Vector3(x,y+lift,-2.3+(z+2.3)*cut)))
    s.tube(Array.from({length:9},(_,j)=>line.getPoint(j/8).toArray() as Point),[.07,.065,.06,.055,.05,.045,.04,.03,.02],{bones:own,sides:6,per:3,color:t=>paint(light,ember,t),glow:1.1,flutter:t=>.021+t*.12})
    for(let j=0;j<30;j++) {
      const u=.06+j/30*.84,p=line.getPoint(u),g=line.getTangent(u),l=mix(.55,1.05,sin(u*PI)),e=j%2?1:-1
      feather(own,[p.x,p.y+.02,p.z],[p.x+e*l*.62,p.y+g.y*l*.85-.03,p.z+g.z*l*.85],.3,{rows:4,flutter:.1,base:i%2?blood:0x8a1838,tip:i%2?flame:0xff5a2a,glow:.45,bend:.06})
    }
    // Auge am Ende: Gold, Nacht, Glut
    const e=line.getPoint(1),b=`t${i}${links-1}`
    for(let j=0;j<9;j++) {const a=(j-4)*.34;feather(b,[e.x+sin(a)*.1,e.y+.02,e.z+.3],[e.x+sin(a)*1.05,e.y+.02,e.z+.3-cos(a)*1.55],.5,{rows:5,flutter:.15,base:0x8a1838,tip:flame,glow:.65})}
    s.ball([e.x,e.y+.1,e.z-.32],[.4,.05,.52],{bones:b,color:gilt,glow:.3,detail:8,flutter:.13})
    s.ball([e.x,e.y+.15,e.z-.3],[.27,.05,.36],{bones:b,color:soot,detail:8,flutter:.13})
    s.ball([e.x,e.y+.19,e.z-.27],[.13,.05,.18],{bones:b,color:0xff7a2a,glow:2.2,detail:8,flutter:.13})
  }

  // Kopf: schmaler Schädel unter der Lackmaske
  s.ball([0,8.78,2.42],[.34,.36,.5],{bones:'head',color:soot,detail:12})
  const lack=0x0e0709
  s.tube([[0,8.98,2.12],[0,9,2.5],[0,8.87,2.88],[0,8.74,3.22],[0,8.66,3.7],[0,8.52,4.4],[0,8.3,5]],[.24,.36,.29,.16,.105,.07,.01],{bones:'head',sides:20,per:6,wide:.9,
    color:t=>paint(lack,gilt,smooth(t,.74,.95)),form:(t,a)=>1+.14*Math.max(0,cos(a*2+PI))**2*sin(Math.min(1,t*2.2)*PI)-.16*Math.max(0,cos(a))**4*(1-t)})
  s.tube([[0,8.55,2.62],[0,8.56,3.15],[0,8.53,3.7],[0,8.42,4.35],[0,8.24,4.85]],[.15,.11,.07,.045,.01],{bones:'jaw',sides:10,per:5,color:t=>paint(lack,gilt,smooth(t,.6,.95))})
  s.ball([0,8.6,3.1],[.06,.03,.5],{bones:'jaw',color:0xff5a1a,glow:1.6,detail:6})
  // Goldeinlagen liegen als feine Drähte auf dem Lack.
  const wire=(line:Point[],r=.018,glow=.3)=>s.tube(line,r,{bones:'head',sides:5,per:5,color:gilt,glow})
  wire([[0,9.33,2.35],[0,9.29,2.7],[0,9.1,3],[0,8.915,3.25],[0,8.78,3.7],[0,8.6,4.4]],.026)
  for(const q of [-1,1]) {
    s.ball([q*.25,8.9,2.76],[.11,.13,.23],{bones:'head',color:0x050304,detail:9,turn:[.1,q*.3,q*-.35]})
    s.ball([q*.315,8.91,2.8],[.06,.07,.165],{bones:'head',color:0xffc23a,glow:3.1,detail:10,turn:[.16,q*.3,q*-.35]})
    wire([[q*.05,9.31,2.4],[q*.17,9.25,2.62],[q*.2,9.13,2.88],[q*.12,8.97,3.12],[q*.05,8.86,3.4]])
    wire([[q*.31,8.74,2.35],[q*.31,8.72,2.7],[q*.23,8.7,3],[q*.13,8.7,3.3],[q*.07,8.66,3.8]])
    wire([[q*.3,9.1,2.2],[q*.36,8.93,2.3],[q*.35,8.8,2.45],[q*.33,8.83,2.55]],.022)
    s.tube([[q*.2,8.93,3.08],[q*.36,8.99,2.78],[q*.41,9.02,2.4],[q*.52,9.16,1.95]],[.012,.05,.05,.01],{bones:'head',sides:7,per:5,color:gilt,glow:.35})
    s.tube([[q*.24,8.72,3.02],[q*.34,8.72,2.75],[q*.38,8.6,2.45],[q*.44,8.35,2.2]],[.01,.035,.035,.008],{bones:'head',sides:6,per:5,color:0xd8302a,glow:.5})
    // Quasten an der Maske
    s.tube([[q*.42,8.75,2.35],[q*.5,8.45,2.3],[q*.5,8.1,2.28]],.022,{bones:'head',sides:5,per:3,color:0xc22a22})
    s.ball([q*.5,8.08,2.28],.07,{bones:'head',color:gilt,detail:6,glow:.2})
    for(let i=0;i<5;i++) s.blade([q*.5,8.05,2.28],[q*.5+(i-2)*.05,7.5,2.26+(i%2)*.08],.07,{bones:'head',color:0xc22a22,flutter:t=>.021+t*.1,rows:3,face:[q,0,.3]})
    // Schmuckfedern hinter den Ohren
    for(let i=0;i<5;i++) feather('head',[q*(.3+i*.02),8.95-i*.08,2.1],[q*(.65+i*.14),9.55-i*.32,.85-i*.02],.26,{kiel:.018,rows:6,flutter:.12,base:i%2?soot:blood,tip:flame,glow:.7,face:[q*.6,.8,0],bend:.14})
  }
  // Krone: eine kleine Flamme, die nie ausgeht
  for(let i=0;i<20;i++) {
    const a=(i-9.5)*.13,l=.75+.65*cos(a)+rng()*.25
    s.blade([sin(a)*.2,9.08,2.35-(i%3)*.12],[sin(a)*.95,9.1+cos(a)*l*.9,1.95-l*.5-(i%3)*.15],.24,{bones:'crest',rows:6,point:.4,bend:.16,face:[0,.4,1],flutter:t=>.021+t*.16,
      color:t=>paint(paint(0xd81f1a,0xff6a1e,t),0xffe08a,smooth(t,.6,1)),glow:t=>.6+t*.7})
  }
  return s.rig(parent,hide)
}

type Reins='alt'|'air'|'flap'|'fold'|'drop'|'pitch'|'roll'|'ext'|'aim'|'coil'|'look'|'nod'|'jaw'|'upL'|'upR'|'fwL'|'fwR'|'fan'|'crest'|'fire'|'whirl'|'shiver'|'sit'
const still:Record<Reins,number>={alt:0,air:0,flap:0,fold:.84,drop:.1,pitch:-.2,roll:0,ext:0,aim:0,coil:.15,look:0,nod:0,jaw:0,upL:0,upR:0,fwL:0,fwR:0,fan:0,crest:1,fire:0,whirl:0,shiver:0,sit:0}
const lasting=['fire','crest'] as const
const spread={fold:0,upL:.35,upR:.35,fwL:0,fwR:0}
/** Schnabel in der Erde, Flügel halb offen auf dem Boden. */
const lodged={alt:0,air:0,flap:0,fold:.3,drop:.1,pitch:.5,roll:0,ext:1,aim:.76,coil:0,nod:0,jaw:0,look:0,upL:-.32,upR:-.32,fwL:.2,fwR:.2}

/** Gestalt mit Schwingen, Hals, Schleppe und Läufen. `pos` liegt am Boden, `alt` hebt den Leib. */
export function yaraBody(parent:T.Object3D,ground:number,hide:Hide,land:(x:number,z:number,speed:number)=>void) {
  const rig=yaraModel(parent,hide),{root}=rig,pose=rein(still),pos=new T.Vector3(0,ground,0)
  const steps=walker([{name:'L',x:-.72,z:.15,group:0},{name:'R',x:.72,z:-.15,group:1}],{stride:2,lift:.9,time:.34,land})
  const foot=new T.Vector3(),free=new T.Vector3(),inverse=new T.Matrix4()
  const drag=new Float32Array(links),rise=new Float32Array(links)
  const side=['L','R'].map((k,n)=>({k,q:n?1:-1,a:rig.get(`wingA${k}`),b:rig.get(`wingB${k}`),c:rig.get(`wingC${k}`),fire:rig.get(`fire${k}`),
    feathers:Array.from({length:plumes},(_,i)=>rig.get(`q${k}${i}`))}))
  const rest=Array.from({length:plumes},(_,i)=>{const f=quill(i),own=f.bone==='wingA'?1.3:f.bone==='wingB'?-1.35:1.42;return f.turn+.07-i*.006-own})
  const tails=Array.from({length:trains},(_,i)=>Array.from({length:links},(_,j)=>rig.get(`t${i}${j}`)))
  const straight=[.14,.5,.02,-.48,-.28],neck=['n0','n1','n2','n3'].map(rig.get)
  let yaw=0,breath=0,beat=0,before=0,height=0
  return {rig,root,pose,steps,pos,
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    get beat(){return beat},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*1.6),slow=sin(breath*.7),shake=sin(breath*45)*.03*v.shiver
      beat+=dt*(4.6+v.flap*3.4)
      const full=yaw+v.whirl*tau,rate=dt>0?clamp(turn(before,full)/dt,-7,7):0,climb=dt>0?clamp((v.alt-height)/dt,-20,20):0
      before=full;height=v.alt
      const stroke=v.flap*sin(beat),late=v.flap*sin(beat-.75),last=v.flap*sin(beat-1.45)
      root.position.set(pos.x,ground+v.alt-stroke*.28*v.air,pos.z)
      root.rotation.y=full
      steps.update(pos,yaw,dt)
      rig.reset()
      const body=rig.get('body'),tilt=v.pitch+air*.012
      body.position.y-=v.drop+v.sit*2.9-air*.04
      body.rotation.set(tilt,0,v.roll+shake)
      rig.get('chest').rotation.x=air*.015-.05*v.jaw
      // Hals: gestreckt, eingezogen oder in Ruhe; der Kopf bleibt waagerecht.
      const bend=[.84,.48,.33,-.4],curl=[-.75,.35,.6,.5],level=-tilt*(1-v.ext)*.9
      neck.forEach((n,i)=>n.rotation.set(v.ext*bend[i]+v.coil*curl[i]+(i===0?v.aim+level:0)+.025*sin(breath*1.6-i*.7)*(1-v.ext),v.look*.22+drag[0]*-.05,shake*(i-1)))
      rig.get('head').rotation.set(-1.49*v.ext-.55*v.coil+v.nod+.03*sin(breath*1.6-2.6),v.look*.35,slow*.05*(1-v.ext)+shake)
      rig.get('jaw').rotation.x=v.jaw*.5
      const crest=rig.get('crest'),flare=v.crest*(1+.35*v.jaw)+.06*sin(breath*9)
      crest.scale.set(flare,flare,flare)
      crest.rotation.x=-.35*v.ext+.25*v.jaw
      for(const w of side) {
        const up=w.q<0?v.upL:v.upR,fw=w.q<0?v.fwL:v.fwR,open=1-v.fold
        w.a.rotation.set(-.12*late*open-fw*.15,w.q*(v.fold*1.3-fw),w.q*(up+.72*stroke-v.fold*.2+.02*air),'ZYX')
        w.b.rotation.set(-.1*late*open,w.q*(-v.fold*2.65-fw*.35),w.q*(up*.25+.42*late)*open,'ZYX')
        w.c.rotation.set(0,w.q*(v.fold*2.77-fw*.45),w.q*(up*.3+.5*last)*open,'ZYX')
        w.feathers.forEach((f,i)=>f.rotation.set((-.16*last*open+.02*sin(breath*2.3+i*.8))*(i>8?1.3:.8),w.q*(v.fold*rest[i]+open*(-.05*late*(i/plumes))),w.q*(i%2?.02:-.02)))
        w.fire.scale.setScalar(Math.max(.001,v.fire*(1+.08*sin(breath*11+w.q))))
      }
      // Schleppe: jedes Glied läuft dem vorigen nach.
      for(let j=0;j<links;j++) {
        const k=1-Math.exp(-dt*(9-j))
        drag[j]=mix(drag[j],j?drag[j-1]:clamp(-rate*.32,-1.3,1.3),k)
        rise[j]=mix(rise[j],j?rise[j-1]:clamp(-climb*.055,-.7,.7),k)
      }
      rig.get('rump').rotation.x=-tilt*(1-v.air)*.92
      tails.forEach((chain,i)=>chain.forEach((b,j)=>b.rotation.set(
        straight[j]*Math.max(v.air,v.fan*.6)+rise[j]*.35*v.air+.05*sin(breath*1.7-j*.8+i*1.3)*(.3+v.air)-(j===0?v.sit*-.35:0),
        drag[j]*.42+(j===0?(i-2)*(.13+.2*v.fan+.05*v.air):(i-2)*.03)+.05*sin(breath*1.1-j*.7+i*2),drag[j]*.15)))
      root.updateMatrixWorld(true)
      inverse.copy(root.matrixWorld).invert()
      steps.feet.forEach((f,i)=>{
        const q=i?1:-1,k=i?'R':'L'
        foot.copy(f.at).applyMatrix4(inverse)
        if(v.sit>.001) foot.lerp(free.set(q*.75,0,.5),v.sit)
        if(v.air>.001) {
          // Im Flug hängen die Läufe nach hinten.
          free.set(q*.42,-2.2+.15*sin(beat+i),-3.1).applyQuaternion(body.quaternion).add(body.position)
          foot.lerp(free,smooth(v.air,.1,.9))
        }
        foot.y+=.2*(1-v.air)
        rig.reach(`thigh${k}`,`shin${k}`,`foot${k}`,foot,[q*.1,.1,-1],1.1*v.air)
      })
      hide.flash.value=Math.max(0,hide.flash.value-dt*5)
    }}
}

/** Lichtband hinter den Schwingen. */
function ribbon(scene:T.Scene,color:number,n=20) {
  const place=new Float32Array(n*6),tone=new Float32Array(n*6),power=new Float32Array(n),index:number[]=[]
  for(let i=0;i<n-1;i++) index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)
  const g=new T.BufferGeometry(),a=new T.BufferAttribute(place,3).setUsage(T.DynamicDrawUsage),b=new T.BufferAttribute(tone,3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',a);g.setAttribute('color',b);g.setIndex(index)
  return {geometry:g,tint:new T.Color(color),live:0,
    push(mesh:T.Mesh,tip:T.Vector3,root:T.Vector3,strength:number) {
      this.live=strength>.01?n:this.live-1
      mesh.visible=this.live>0
      if(this.live<=0) {power.fill(0);return}
      place.copyWithin(6,0,(n-1)*6);power.copyWithin(1,0,n-1)
      tip.toArray(place,0);root.toArray(place,3);power[0]=strength
      for(let i=0;i<n;i++) {
        const k=power[i]*(1-i/(n-1))**2,l=k*.1
        tone[i*6]=this.tint.r*k;tone[i*6+1]=this.tint.g*k;tone[i*6+2]=this.tint.b*k
        tone[i*6+3]=this.tint.r*l;tone[i*6+4]=this.tint.g*l;tone[i*6+5]=this.tint.b*l
      }
      a.needsUpdate=b.needsUpdate=true
    }}
}

/** Abgeworfene Federn: stecken als Klingen im Boden, glimmen und gehen nacheinander hoch. */
type Blade={x:number,z:number,yaw:number,lean:number,age:number,fuse:number,lit:boolean,gone:number}
function blades(scene:T.Scene,ground:number,hide:Hide,count=30) {
  const s=new Sculpt()
  for(const q of [-1,1]) for(let i=0;i<9;i++) {
    const y=.55+i*.24,l=.62-Math.abs(i-4)*.06
    s.blade([0,y,0],[q*l*.72,y+l,.02],.26,{bones:'x',color:t=>paint(paint(soot,wine,t*2),ember,smooth(t,.4,1)),glow:t=>smooth(t,.4,1)*.8,flutter:t=>.021+t*.03,rows:4,face:[0,0,1]})
  }
  s.blade([0,2.5,0],[0,3.25,.04],.42,{bones:'x',color:t=>paint(blood,flame,t),glow:.8,rows:4,face:[0,0,1],flutter:.03})
  s.tube([[0,-.5,0],[0,1.2,.03],[0,3,.02]],[.07,.06,.015],{bones:'x',sides:6,per:4,color:t=>paint(light,flame,t),glow:1.5})
  const mesh=new T.InstancedMesh(s.geometry(),hide.material,count),pose=new T.Object3D(),list:Blade[]=[]
  pose.rotation.order='YXZ'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.castShadow=true
  mesh.frustumCulled=mesh.visible=false
  mesh.count=0
  scene.add(mesh)
  return {list,
    stick(x:number,z:number,yaw:number,fuse:number) {
      if(list.length>=count) list.shift()
      list.push({x,z,yaw,lean:.25+Math.random()*.3,age:0,fuse,lit:false,gone:0})
    },
    update(dt:number,blow:(b:Blade)=>void) {
      for(let i=list.length-1;i>=0;i--) {
        const b=list[i]
        b.age+=dt
        if(!b.gone && !b.lit && b.age>b.fuse) {b.lit=true;blow(b)}
        if(b.gone && (b.gone+=dt)>.25) list.splice(i,1)
      }
      list.forEach((b,i)=>{
        const drop=Math.min(1,b.age*9),shiver=b.lit?sin(b.age*70)*.05:.04*sin(b.age*30)*Math.exp(-b.age*4),k=(b.lit?1.12:1)*(1-smooth(b.gone,0,.25))+.001
        pose.position.set(b.x,ground+(1-drop)*1.6,b.z)
        pose.rotation.set(b.lean+shiver,b.yaw,shiver)
        pose.scale.setScalar(k*.92)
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
  wake:'Du trägst Splitter bei dir. Sie rufen einander.',
  give:'Dann gib mir deinen, und es ist Ruhe.',
  apart:'Getrennt schweigt das Herz. Ganz verbrennt es, was es liebt.',
  ash:'Ich bin schon oft gestorben. Für weniger.',
  free:'Du bist stur wie eine Flamme.',
  quick:'Kommt vom Rennen.',
  last:'Dann lauf, kleine Botin. Lauf dem Feuer voraus.'
}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const land=(x:number,z:number,speed:number)=>{
    const p=Math.min(1,.4+speed*.08)
    sparks.burst('dust',x,arena.y+.2,z,Math.round(3*p+1),{color:0x5a4040,blend:0xa8604a,radius:.6,rim:true,speed:2*p,up:.8,size:1.3*p+.3,life:.8,gravity:-.2})
    sparks.burst('shard',x,arena.y+.2,z,3,{color:ember,speed:3,up:2.5,size:.24,life:.5})
  }
  const hide=skin({scale:.5,relief:.16,rim:0xffa04a,rimPower:2.6,contrast:.55,gloss:.38,shine:46}),cinder=skin({scale:.8,relief:.3,rim:0xff8a3a,contrast:.8})
  const body=yaraBody(c.scene,arena.y,hide,land),{rig,root,pose,pos}=body
  const mounds=spikes(c.scene,s=>{
    s.ball([0,.05,0],[1.5,.72,1.5],{bones:'x',color:(t,a,x,y,z)=>paint(paint(0x3a3032,0x8a7c78,grain(x*3,y*3,z*3)),ember,smooth(grain(x*2.3+7,y*2.3,z*2.3),.62,.8)),glow:(t,a)=>.35*smooth(sin(a*7)+cos(t*31),.6,1.6),rough:.35,grit:2.4,detail:16})
    for(let i=0;i<12;i++) s.blade([sin(i*2.4)*.7,.35,cos(i*2.4)*.7],[sin(i*2.4)*1.3,.85+.3*(i%3),cos(i*2.4)*1.3],.3,{bones:'x',color:t=>paint(soot,ember,t),glow:t=>t*.6,flutter:.03,rows:4,bend:.2})
  },arena.y,6,cinder)
  const stuckIn=blades(c.scene,arena.y,cinder)
  const glare=new T.MeshBasicNodeMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false})
  const streaks=[ribbon(c.scene,0xff8a34),ribbon(c.scene,0xff8a34)].map(r=>{
    const mesh=new T.Mesh(r.geometry,glare)
    mesh.frustumCulled=mesh.visible=false
    mesh.renderOrder=2
    c.scene.add(mesh)
    return {r,mesh}
  })
  const at=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),tip=new T.Vector3(),heel=new T.Vector3()
  const camera=film(arena)
  pos.set(arena.x,arena.y,arena.z)
  let pace=0,open=0,trailing=0,scene:Cut[]=[],bow=0,cue=0,missed=0,hidden=0,taught=false
  const tone=new T.Color(1,1,1),tones=[new T.Color(1,1,1),new T.Color(1.35,.72,.62),new T.Color(1.35,1.85,2.1)]
  const hue=()=>view.phase>2?0xffe2a0:ember

  const clampField=(p:T.Vector3,r:number)=>{
    const x=p.x-arena.x,z=p.z-arena.z,d=Math.hypot(x,z)
    if(d>r) {p.x=arena.x+x*r/d;p.z=arena.z+z*r/d}
  }
  function face(goal:number,rate:number,dt:number) {
    const d=turn(body.yaw,goal),move=clamp(d,-rate*dt,rate*dt)
    body.yaw+=move
    return Math.abs(d)
  }
  function go(speed:number,dt:number) {
    pace=mix(pace,speed,1-Math.exp(-dt*3.5))
    pos.x+=sin(body.yaw)*pace*dt
    pos.z+=cos(body.yaw)*pace*dt
    clampField(pos,arena.radius-7.5)
  }
  const ahead=(d:number,yaw=body.yaw)=>{v.set(pos.x+sin(yaw)*d,arena.y,pos.z+cos(yaw)*d);return v}
  const distance=()=>Math.hypot(player.x-pos.x,player.z-pos.z)
  const plume=(x:number,y:number,z:number,n:number,speed=6)=>{
    sparks.burst('leaf',x,y,z,n,{color:view.phase>2?0xfff0c0:blood,blend:view.phase>2?0xffc86a:flame,speed,up:speed*.4,size:.5,life:2.2,gravity:2,drag:1.4})
    sparks.burst('glow',x,y,z,Math.ceil(n/3),{color:hue(),blend:0xffe0a0,speed:speed*.7,up:2,size:.9,life:.9,gravity:-1})
  }
  function blast(x:number,z:number,r:number) {
    sparks.ring(x,z,r*1.3,hue(),2.8)
    sparks.burst('shard',x,arena.y+.3,z,Math.round(9+r*2),{color:0xffd08a,blend:ember,speed:5+r,up:7,size:.5,life:.8})
    sparks.burst('glow',x,arena.y+.6,z,Math.round(3+r),{color:hue(),blend:0xff3a10,speed:r,up:3,size:2.4,life:.5,radius:r*.4})
    sparks.burst('dust',x,arena.y+.4,z,Math.round(4+r),{color:0x3a2c30,blend:0x9a5a40,speed:r*.6,up:2,size:2.6,life:1.3,radius:r*.4,gravity:-.5})
  }
  function cry(power=1) {
    rig.at('head',at,0,-.2,1.6)
    sparks.ring(at.x,at.z,9*power,hue(),2.2,at.y)
    sparks.ring(pos.x,pos.z,14*power,hue(),2.4)
    plume(at.x,at.y,at.z,Math.round(30*power),9)
    stage.shake=Math.max(stage.shake,.36*power)
  }
  const downbeat=()=>sparks.burst('dust',pos.x,arena.y+.3,pos.z,10,{color:0x5a4442,blend:0xb06a4a,radius:2.4,rim:true,speed:9,up:1,size:2.2,life:.9,gravity:-.2})
  const settleDown=(s=.6)=>pose.rest(s,...lasting)
  /** Vom Boden in die Luft. */
  function* rise(height:number,seconds:number,to:T.Vector3,watch=true):Play {
    pose.to({drop:1.1,...spread,upL:.95,upR:.95,pitch:-.25,coil:.6},.24,ease.out)
    yield* wait(.24,(u,dt)=>face(angleTo(pos,player),4,dt))
    downbeat()
    trailing=.5
    pose.to({upL:0,upR:0,flap:1,drop:0,coil:.1},.2)
    pose.to({alt:height,air:1,pitch:.05},seconds,ease.out)
    const from=pos.clone()
    yield* wait(seconds,(u,dt)=>{
      pos.x=mix(from.x,to.x,ease.soft(u));pos.z=mix(from.z,to.z,ease.soft(u))
      face(watch?angleTo(pos,player):Math.atan2(to.x-from.x,to.z-from.z),5,dt)
    })
    trailing=0
  }

  // ---------------------------------------------------------------- Angriffe
  /** Sturzflug. Wer erst im letzten Moment weicht, lässt den Schnabel in der Erde stecken. */
  function* plunge():Play {
    const n=view.phase>2?2:1
    for(let i=0;i<n;i++) {
      const lock=view.phase>1?.82:.95
      duelist.tell('Glutsturz',1.3+lock)
      const a=angleTo(player,pos)+(Math.random()-.5)*.6
      w.set(player.x+sin(a)*10,arena.y,player.z+cos(a)*10)
      clampField(w,arena.radius-8)
      yield* rise(9.5,.85,w.clone())
      pose.to({flap:.55,pitch:-.35,coil:.7,upL:.3,upR:.3},.2)
      yield* wait(.21,(u,dt)=>face(angleTo(pos,player),6,dt))
      const goal=new T.Vector3(player.x,arena.y,player.z)
      clampField(goal,arena.radius-3)
      let result:Defence|''=''
      body.yaw=angleTo(pos,goal)
      h.circle(goal.x,goal.z,4.3,{delay:lock,damage:24,push:12,color:hue(),quiet:true,touched:r=>{result=r;if(r==='parry') duelist.shake(.3)}})
      pose.to({flap:0,fold:.12,upL:1,upR:1},.25)
      sparks.burst('glow',pos.x,arena.y+15,pos.z,6,{color:hue(),speed:2,size:2.2,life:.5})
      yield* wait(lock-.4)
      pose.to({pitch:1.05,ext:1,coil:0,fold:.62,upL:.1,upR:.1,aim:.1},.16)
      trailing=1.3
      const from=pos.clone(),yaw=body.yaw,to=goal.clone().sub(w.set(sin(yaw)*4,0,cos(yaw)*4))
      pose.to({alt:1.6},.4,u=>u**2.2)
      yield* wait(.385,u=>{pos.lerpVectors(from,to,u**1.6);rig.at('head',at);sparks.burst('glow',at.x,at.y,at.z,1,{color:hue(),speed:1,size:1.8,life:.35})})
      pos.copy(to)
      trailing=0
      pose.to(lodged,.1,ease.out)
      blast(goal.x,goal.z,5)
      plume(goal.x,arena.y+1.5,goal.z,18,8)
      stage.shake=Math.max(stage.shake,.65)
      if(view.phase>1) h.wave(goal.x,goal.z,2,18,1.5,{delay:.15,damage:12,color:hue()})
      yield* wait(.14)
      const near=Math.hypot(player.x-goal.x,player.z-goal.z)<8.5,caught=result as Defence|''
      if(i<n-1) {
        yield* wait(.45)
        pose.to({ext:0,aim:0,pitch:-.1},.25)
        continue
      }
      if(caught==='hit' || !near && caught!=='dodge') {
        if(++missed===2) c.say('Erst im letzten Moment. Dann steckt sie fest.','Nami')
        yield* wait(.55)
      } else {
        // Verkeilt: die Lücke des Kampfs.
        open=view.phase>2?2.2:2.8
        stage.shake=Math.max(stage.shake,.3)
        yield* wait(open,u=>{
          const pull=Math.max(0,sin(u*24))
          pose.v.pitch=.5-pull*.09;pose.v.aim=.76+pull*.05;pose.v.upL=-.32+pull*.5;pose.v.upR=-.32+Math.max(0,sin(u*24+.5))*.5
          pose.v.roll=.06*sin(u*24)
          if(Math.random()<.1) sparks.burst('shard',goal.x,arena.y+.3,goal.z,2,{color:ember,speed:4,up:4,size:.35,life:.5})
        })
        open=0
        blast(goal.x,goal.z,2)
      }
      pose.to({ext:0,aim:0,pitch:-.35,coil:.5,roll:0,nod:-.1},.3,ease.out)
      yield* wait(.3)
      settleDown(.5)
      yield* wait(.4)
    }
  }
  /** Erst die eine Schwinge, dann die andere. Sauber zu parieren. */
  function* buffet():Play {
    const n=view.phase>1?3:2
    let q=Math.random()<.5?1:-1
    for(let i=0;i<n;i++) {
      const delay=i?.62:1,hit=q>0?'R':'L',other=q>0?'L':'R'
      duelist.tell('Schwingenschlag',delay)
      pose.to({fold:0,pitch:-.12,drop:.35,roll:-q*.12,coil:.4,[`up${hit}`]:.85,[`fw${hit}`]:-.75,[`up${other}`]:.1,[`fw${other}`]:-.2},delay*.62,ease.out)
      yield* wait(delay*.45,(u,dt)=>{face(angleTo(pos,player),3.2,dt);go(distance()>7?6:0,dt)})
      h.cone(pos.x,pos.z,body.yaw,10.5,1,{delay:delay*.55,hold:.16,damage:15,push:9,color:flame,quiet:true,touched:r=>{if(r==='parry') duelist.shake(.24)}})
      yield* wait(delay*.55-.1)
      trailing=q>0?1.2:-1.2
      pose.to({[`up${hit}`]:-.3,[`fw${hit}`]:1.25,roll:q*.16,pitch:.12},.2,ease.out)
      yield* wait(.14)
      const p=ahead(6)
      plume(p.x,arena.y+1.2,p.z,9,8)
      sparks.burst('glow',p.x,arena.y+1,p.z,6,{color:hue(),speed:7,size:1.6,life:.4,radius:3})
      stage.shake=Math.max(stage.shake,.2)
      yield* wait(.14)
      trailing=0
      q=-q
    }
    settleDown(.6)
    yield* wait(.55)
  }
  /** Schnelle Stiche mit dem Schnabel. */
  function* pecks():Play {
    const n=view.phase+1
    pose.to({coil:1,drop:.5,pitch:-.1,fold:.55,upL:.3,upR:.3,crest:1.4},.35)
    for(let i=0;i<n;i++) {
      const delay=i?.5:.8
      duelist.tell('Schnabelstich',delay)
      yield* wait(delay*.4,(u,dt)=>{face(angleTo(pos,player),4.5,dt);go(distance()>6.5?9:0,dt)})
      pace=0
      h.line(pos.x+sin(body.yaw)*1.5,pos.z+cos(body.yaw)*1.5,body.yaw,8.2,2.3,{delay:delay*.6,hold:.12,damage:13,color:0xffe0a0,quiet:true,push:5,touched:r=>{if(r==='parry') duelist.shake(.14)}})
      yield* wait(delay*.6-.07)
      pose.to({coil:0,ext:1,aim:.42,pitch:.3,drop:.75},.08,ease.in)
      yield* wait(.1)
      rig.at('head',at,0,-.3,2)
      sparks.burst('shard',at.x,arena.y+.6,at.z,10,{color:0xffe0a0,speed:8,up:3,size:.4,life:.45})
      sparks.ring(at.x,at.z,2.6,hue(),2)
      yield* wait(.12)
      pose.to({coil:1,ext:0,aim:0,pitch:-.1,drop:.5},.2,ease.out)
      yield* wait(.1)
    }
    pose.to({crest:1},.4)
    pose.rest(.5,'fire')
    yield* wait(.6)
  }
  /** Die Schleppe zieht Feuerringe. */
  function* rings():Play {
    const n=view.phase
    duelist.tell('Schleppenkreis',1.15)
    pose.to({fold:.2,upL:.5,upR:.5,drop:.5,fan:1,coil:.5,pitch:.05,look:.6},.7)
    const ring=(delay:number,i:number)=>h.wave(pos.x,pos.z,4,27,1.5,{delay,hold:1.8,damage:13,color:i%2?0xffe0a0:hue(),struck:()=>{
      stage.shake=Math.max(stage.shake,.2)
      for(let k=0;k<20;k++) {
        const a=k*tau/20
        sparks.burst('glow',pos.x+sin(a)*5,arena.y+.4,pos.z+cos(a)*5,1,{color:hue(),dir:v.set(sin(a)*11,1.5,cos(a)*11),speed:.5,size:1.9,life:1.4,drag:.2})
      }
    }})
    const beat=[1,.68]
    ring(1.15,0)
    yield* wait(.85)
    for(let i=0;i<n;i++) {
      if(i<n-1) ring(beat[i]+.3,i+1)
      pose.set({whirl:0})
      pose.to({whirl:1},Math.min(.8,(beat[i]??.9)-.02))
      yield* wait(beat[i]??.85)
    }
    pose.set({whirl:0})
    yield* wait(.3)
    settleDown(.6)
    yield* wait(.8)
  }
  /** Federn, die stecken bleiben und später hochgehen. */
  function* volley():Play {
    const n=5+view.phase*2,fly=.85
    duelist.tell('Federklingen',1)
    pose.to({...spread,upL:1.05,upR:1.05,fwL:-.35,fwR:-.35,pitch:-.35,coil:.7,drop:0,jaw:.4},.6,ease.out)
    yield* wait(.8,(u,dt)=>face(angleTo(pos,player),3,dt))
    trailing=1
    pose.to({upL:-.15,upR:-.15,fwL:.7,fwR:.7,pitch:.1,coil:.2,jaw:0},.24,ease.out)
    yield* wait(.12)
    const start=Math.random()*tau
    for(let i=0;i<n;i++) {
      const a=start+i*2.4,r=i?2.6+4.6*Math.sqrt(i/n):0
      w.set(player.x+sin(a)*r,arena.y,player.z+cos(a)*r)
      clampField(w,arena.radius-1)
      const x=w.x,z=w.z,lead=.02+i*.05
      rig.at(i%2?'wingCL':'wingCR',at)
      h.circle(x,z,1.9,{delay:fly+lead,damage:11,color:hue(),quiet:true,push:3})
      h.shot(at,w.set((x-at.x)/fly,(arena.y-at.y)/fly+.5*12*fly,(z-at.z)/fly),.3,3,{delay:lead,damage:7,fall:12,color:hue(),landed:(lx,lz)=>{
        stuckIn.stick(lx,lz,Math.random()*6,2+i*.17)
        sparks.burst('shard',lx,arena.y+.3,lz,6,{color:0xffd08a,speed:4,up:4,size:.35,life:.5})
      }})
    }
    yield* wait(.4)
    trailing=0
    settleDown(.6)
    yield* wait(.9)
  }
  function ignite(b:Blade) {
    h.circle(b.x,b.z,3,{delay:.95,damage:14,color:hue(),quiet:true,struck:()=>{b.gone=.001;blast(b.x,b.z,2.6)}})
  }
  /** Sie ruft die Federn heim; jede zieht eine Feuerspur. */
  function* recall():Play {
    let live=stuckIn.list.filter(b=>!b.lit && !b.gone)
    if(live.length<4) {
      const start=Math.random()*tau
      for(let i=0;i<6;i++) {
        const a=start+i*tau/6
        w.set(player.x+sin(a)*(7+i%2*2.5),arena.y,player.z+cos(a)*(7+i%2*2.5))
        clampField(w,arena.radius-1)
        stuckIn.stick(w.x,w.z,a,9)
        sparks.burst('glow',w.x,arena.y+3,w.z,3,{color:hue(),speed:2,size:1.4,life:.4})
      }
      live=stuckIn.list.filter(b=>!b.lit && !b.gone)
    }
    duelist.tell('Heimruf',1.35)
    pose.to({...spread,upL:.8,upR:.8,fwL:.5,fwR:.5,pitch:-.3,nod:-.6,jaw:1,crest:1.5},.5,ease.out)
    yield* wait(.25,(u,dt)=>face(angleTo(pos,player),2,dt))
    cry(.7)
    live.forEach((b,i)=>{
      b.fuse=99
      const yaw=Math.atan2(pos.x-b.x,pos.z-b.z),length=Math.max(3,Math.hypot(pos.x-b.x,pos.z-b.z)-1.5)
      h.line(b.x,b.z,yaw,length,2,{delay:1.1+i*.07,hold:.18,damage:14,color:hue(),quiet:true,struck:()=>{
        b.gone=.001
        for(let k=0;k<length;k+=1.6) sparks.burst('glow',b.x+sin(yaw)*k,arena.y+1.2,b.z+cos(yaw)*k,1,{color:hue(),blend:0xffe0a0,speed:.8,size:1.9,life:.45})
        sparks.burst('shard',b.x+sin(yaw)*length*.5,arena.y+1.2,b.z+cos(yaw)*length*.5,8,{color:0xffd08a,speed:2,dir:v.set(sin(yaw)*22,1,cos(yaw)*22),size:.6,life:.5})
      }})
    })
    yield* wait(1.1+live.length*.07)
    pose.to({upL:.1,upR:.1,fwL:1.1,fwR:1.1,jaw:0,nod:.1,crest:1},.25)
    stage.shake=Math.max(stage.shake,.25)
    yield* wait(.5)
    pose.rest(.6,'fire')
    yield* wait(.8)
  }
  /** Flach übers Feld, Schwinge an Schwinge mit dem Boden. */
  function* skim():Play {
    const n=view.phase
    for(let i=0;i<n;i++) {
      const delay=i?.95:1.15
      duelist.tell('Aschenflug',delay+(i?.3:.75))
      const a=angleTo(player,pos)+(i?.9:0)
      w.set(arena.x+sin(a)*19,arena.y,arena.z+cos(a)*19)
      if(i) {
        const from=pos.clone(),to=w.clone()
        pose.to({alt:4,pitch:-.1,flap:.8},.3)
        yield* wait(.3,(u,dt)=>{pos.lerpVectors(from,to,ease.soft(u)*.35);face(angleTo(pos,player),9,dt)})
      } else yield* rise(3,.5,w.clone())
      const dx=pos.x-arena.x,dz=pos.z-arena.z
      const room=(a:number)=>{const b=dx*sin(a)+dz*cos(a);return -b+Math.sqrt(Math.max(0,b*b-dx*dx-dz*dz+19.5*19.5))}
      // Zu wenig Platz hinter Nami: quer über die Mitte.
      const yaw=room(angleTo(pos,player))>14?angleTo(pos,player):angleTo(pos,arena),length=room(yaw)
      const from=pos.clone(),to=pos.clone().add(w.set(sin(yaw)*length,0,cos(yaw)*length))
      h.line(from.x,from.z,yaw,length+2,8,{delay:delay-.15,hold:.55,damage:18,push:10,color:hue(),quiet:true})
      pose.to({pitch:-.25,flap:.5,upL:.5,upR:.5,coil:.4},.3)
      yield* wait(delay-.35,(u,dt)=>{face(yaw,8,dt);pos.addScaledVector(w.set(sin(yaw),0,cos(yaw)),-dt*2.2*(1-u))})
      from.copy(pos)
      pose.to({alt:-.9,pitch:.12,ext:1,aim:.05,coil:0,flap:.08,upL:.05,upR:.05,fold:.06},.2)
      yield* wait(.2)
      trailing=1.4
      yield* wait(.55,u=>{
        pos.lerpVectors(from,to,ease.soft(u)*.45+u*.55)
        pose.v.roll=.14*sin(u*9)
        sparks.burst('glow',pos.x,arena.y+.6,pos.z,1,{color:hue(),speed:5,up:3,size:2.2,life:.5,radius:3})
        sparks.burst('dust',pos.x,arena.y+.3,pos.z,1,{color:0x3a2c30,blend:0x9a5a40,radius:3,speed:3,up:2,size:2.6,life:1.1,gravity:-.3})
      })
      trailing=0
      stage.shake=Math.max(stage.shake,.35)
      h.line(from.x,from.z,yaw,length,2.6,{delay:.35,hold:2.4,every:.7,damage:6,push:2,color:hue()})
    }
    pose.to({alt:0,air:0,ext:0,aim:0,flap:.8,pitch:-.45,upL:.4,upR:.4,coil:.4,roll:0},.4,ease.out)
    yield* wait(.42,(u,dt)=>face(angleTo(pos,player),4,dt))
    land(pos.x,pos.z,9)
    // Ausgleiten: ein Moment zum Zuschlagen.
    open=1
    pose.to({flap:0,fold:.35,drop:.7,pitch:.1,upL:-.1,upR:-.1},.35)
    yield* wait(1)
    open=0
    settleDown(.5)
    yield* wait(.4)
  }
  /** Sie zerfällt und steigt aus einem von drei Aschehaufen auf. */
  function* ashes():Play {
    duelist.tell('Aschenkleid',1.5)
    pose.to({...spread,upL:.9,upR:.9,pitch:-.3,nod:-.3,jaw:.6},.35,ease.out)
    yield* wait(.3)
    blast(pos.x,pos.z,3)
    yield* wait(.35,u=>{hidden=u;burn(u)})
    hidden=1
    pose.set({alt:-3})
    const start=Math.random()*tau,spots=[0,1,2].map(i=>{
      const a=start+i*tau/3,p=new T.Vector3(player.x+sin(a)*(i<2?6.5:4.5),arena.y,player.z+cos(a)*(i<2?6.5:4.5))
      clampField(p,arena.radius-7)
      return p
    })
    pos.copy(spots[2])
    spots.forEach((p,i)=>{
      const delay=1.05+i*.5
      mounds.rise(p.x,p.z,1.7,{hold:delay-.1,lean:0})
      sparks.burst('dust',p.x,arena.y+.5,p.z,8,{color:0x6a5c5a,blend:0x2a2022,radius:1.5,speed:2,up:2,size:2.6,life:1.4,gravity:-.6})
      h.circle(p.x,p.z,5.6,{delay,damage:20,color:hue(),quiet:true,push:9,struck:()=>{
        blast(p.x,p.z,5.6)
        plume(p.x,arena.y+1.5,p.z,14,9)
        stage.shake=Math.max(stage.shake,.42)
      }})
    })
    yield* wait(1.95,(u,dt)=>{for(const p of spots) if(Math.random()<dt*9) sparks.burst('glow',p.x,arena.y+.8,p.z,1,{color:hue(),speed:.8,up:3,size:.8,life:.8,radius:1,gravity:-1})})
    body.yaw=angleTo(pos,player)
    pose.set({alt:-2,drop:1})
    pose.to({alt:0,drop:0,...spread,upL:1.1,upR:1.1,nod:-.5,jaw:1,crest:1.5},.3,ease.back)
    yield* wait(.4,u=>{hidden=1-u;burn(1-u)})
    hidden=0
    burn(0)
    cry(.8)
    yield* wait(.3)
    // Frisch geboren und außer Atem.
    open=1.7
    pose.to({upL:-.25,upR:-.25,drop:1.3,nod:.35,coil:.7,pitch:.15,fold:.3,jaw:.3,crest:1},.45)
    yield* wait(1.7)
    open=0
    pose.rest(.6,'fire')
    yield* wait(.5)
  }
  function burn(u:number) {
    hide.gone.value=u<=0?0:u*1.02
    hide.edge.value.set(view.phase>2?0xffe2a0:0xff8a3a)
    if(u>0 && u<1) {rig.at('chest',at,(Math.random()-.5)*4,(Math.random()-.5)*3,0);sparks.burst('leaf',at.x,at.y,at.z,2,{color:0x2a2022,blend:0x8a7c78,speed:3,up:2,size:.45,life:1.6,gravity:1})}
  }

  const duelist=duel(c,{
    max:1500,poise:280,gates:[.66,.33],pause:[1.3,1,.75],stagger:5,
    moves:[
      {name:'plunge',run:plunge,weight:2,again:6},{name:'buffet',run:buffet,far:13,weight:1.2},{name:'pecks',run:pecks,far:12,weight:1.2},
      {name:'rings',run:rings,weight:1,again:9},{name:'volley',run:volley,near:5,weight:1.3,again:7},
      {name:'recall',run:recall,from:2,again:12,weight:1.6},{name:'skim',run:skim,from:2,again:9,weight:1.4},
      {name:'ashes',run:ashes,from:3,again:10,weight:2}
    ],
    roam(dt) {
      const d=distance(),yaw=angleTo(pos,player),off=face(yaw,1.6+view.phase*.25,dt)
      go(d>8 && off<.8?4+view.phase*.7:d<4?-2.4:0,dt)
      pose.v.look=mix(pose.v.look,clamp(turn(body.yaw,yaw),-1,1),1-Math.exp(-dt*5))
    },
    broke() {
      open=trailing=hidden=0
      burn(0)
      pose.set({whirl:0})
      pose.to({...lodged,alt:0,ext:.7,aim:.55,pitch:.2,sit:.8,fold:.12,upL:-.42,upR:-.42,fwL:.5,fwR:.3,jaw:.5,crest:.4,fan:.6},.45,ease.in)
      hide.heat.value=.45
      sparks.ring(pos.x,pos.z,11,0xfff0c0,3)
      rig.at('chest',at)
      plume(at.x,at.y,at.z,40,10)
      downbeat()
    },
    rose() {
      hide.heat.value=1
      pose.rest(.7,'fire')
      cry(.6)
      h.wave(pos.x,pos.z,3,15,1.5,{delay:.55,damage:10,color:hue()})
    },
    fell() {
      open=trailing=hidden=0
      burn(0)
      pose.set({whirl:0})
      pose.to({...lodged,alt:0,ext:.55,aim:.5,pitch:.1,sit:1,fold:.2,upL:-.42,upR:-.42,fwL:.35,fwR:.35,jaw:.2,crest:.3,fire:.15,fan:.5,shiver:.5},.9,ease.out)
      hide.heat.value=.35
      for(const b of stuckIn.list) if(!b.gone) b.gone=.001
      c.say('Die Glut geht aus. Ganz ruhig, Vogel.','Nami')
    },
    armor:()=>open>0?1.5:1,
    struck(blow:Blow,damage) {
      hide.flash.value=blow.finisher?1.3:.6
      v.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+v.x*1.6,z=pos.z+v.z*1.6,y=blow.from.y+1.4
      sparks.burst('shard',x,y,z,blow.finisher?32:8,{color:0xfff0c0,blend:ember,speed:blow.finisher?13:7,up:2,size:.4,life:.5})
      plume(x,y+.6,z,blow.finisher?24:4,5)
      if(open>0 && damage>0) duelist.shake(.04)
    }
  })
  duelist.stand(pos)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[5,1.1,20],to:[3.6,1.3,18.5],look:[-9,17,-10],lookTo:[0,9,0],fov:58},
    {at:3.4,from:[-8,1.3,11.5],to:[-9.5,1.8,13.5],look:[0,6.4,0],lookTo:[0,5.2,.5],fov:56},
    {at:5.6,from:[2.9,8.2,6.6],to:[1.5,8.3,7.3],look:[0,8.3,2.3],lookTo:[0,8.4,2.6],fov:34,ease:ease.line},
    {at:8.2,from:[1.5,1.6,16.5],to:[.5,2.7,18.5],look:[0,6.4,0],lookTo:[0,7,0],fov:58,ease:ease.out}
  ]
  const ending=12.2
  const once=(n:number,t:number,when:number,f:()=>void)=>{if(cue===n && t>=when) {cue++;f()}}
  const shift=([x,y,z]:Point):Point=>[x+(pos.x-arena.x)*cos(bow)-(pos.z-arena.z)*sin(bow),y,z+(pos.x-arena.x)*sin(bow)+(pos.z-arena.z)*cos(bow)]
  const local=(cuts:Cut[])=>cuts.map(s=>({...s,from:shift(s.from),to:s.to && shift(s.to),look:shift(s.look),lookTo:s.lookTo && shift(s.lookTo)}))
  function settle(dt:number) {
    body.update(dt)
    mounds.update(dt)
    stuckIn.update(dt,ignite)
    streaks.forEach((k,i)=>{
      const name=i?'R':'L',q=i?1:-1,on=Math.abs(trailing)>0 && (Math.abs(trailing)<.0001 || trailing>0 && (trailing!==1.2 || i===1) || trailing<0 && i===0)
      rig.at(`q${name}15`,tip,q*2.6,0,-1.6)
      rig.at(`q${name}15`,heel,q*2,0,-1.2)
      k.r.tint.set(view.phase>2?0xffe0a0:0xff7a2a)
      k.r.push(k.mesh,tip,heel,on && hidden===0?Math.abs(trailing)*.75:0)
    })
    // Auf Namis Höhe treffbar, solange sie niedrig fliegt.
    pos.y=arena.y+Math.max(0,pose.v.alt-3)
    root.updateMatrixWorld()
  }
  function season(dt:number) {
    tone.lerp(tones[view.phase-1],1-Math.exp(-dt*1.6))
    hide.season.value.copy(tone)
  }
  function embers(dt:number,rate:number) {
    if(hidden || Math.random()>dt*rate) return
    rig.at(Math.random()<.5?'wingBL':'wingBR',at,0,0,-1)
    sparks.burst('glow',at.x,at.y,at.z,1,{color:hue(),blend:0xffe0a0,speed:.8,up:1.6,size:.4,life:1.5,gravity:-.6,radius:2})
  }
  const afloat={...still,alt:15,air:1,flap:.7,fold:0,pitch:.1,ext:1}
  function enter() {
    pose.set(afloat)
    pos.set(arena.x-13,arena.y,arena.z-15)
    body.yaw=.75
  }
  enter()
  settle(0)

  return {
    name:view.name,position:pos,radius:1.9,height:8,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit(blow) {if(!hidden) duelist.hit(blow)},
    intro(t,dt) {
      stage.mood.color=ember;stage.mood.strength=smooth(t,0,3)*.5;stage.mood.dark=.3*smooth(t,0,3)
      if(t>900) {
        cue=0
        trailing=0
        pose.set(still)
        pos.set(arena.x,arena.y,arena.z)
        body.yaw=0
        body.steps.reset()
        hide.heat.value=1
        settle(0)
        return true
      }
      if(t<=dt) {cue=0;enter();body.steps.reset()}
      camera.play(t,intro,ending)
      // Gleitflug in einem weiten Bogen, dann bremsen die Schwingen.
      if(t<4.1) {
        const u=smooth(t,0,4.1),a=mix(.7,-1.45,u)
        pos.x=arena.x-13*(1-u)**1.4+sin(a*2)*3*(1-u);pos.z=arena.z-15*(1-u)**1.2
        body.yaw=mix(.95,0,smooth(t,1.6,4))
        pose.v.roll=-.42*(1-smooth(t,.6,2.8))
      } else {pos.x=arena.x;pos.z=arena.z;body.yaw=0;pose.v.roll=0}
      if(t<4) trailing=.45
      once(0,t,.2,()=>pose.to({flap:.25},1))
      once(1,t,1.5,()=>pose.to({alt:9},1.7))
      once(2,t,3,()=>pose.to({pitch:-.7,ext:.2,coil:.4,flap:1,upL:.3,upR:.3,alt:1.2,air:.4},.75))
      once(3,t,4.05,()=>{
        trailing=0
        body.steps.reset()
        pose.to({alt:0,air:0,drop:1.1,pitch:-.1,ext:0,flap:0},.28,ease.in)
      })
      once(4,t,4.35,()=>{downbeat();blast(arena.x,arena.z,4);stage.shake=.45;pose.to({drop:.1,upL:.5,upR:.5,coil:.15,pitch:-.2},.7,ease.back)})
      once(5,t,4.95,()=>pose.to({fold:1,upL:0,upR:0},1.1))
      once(6,t,5.8,()=>{pose.to({look:.9,nod:.12},.05);pose.to({look:.1},1.5)})
      once(7,t,6.1,()=>c.say(lines.wake))
      once(8,t,8.1,()=>pose.to({drop:.7,coil:.8,nod:.2},.35))
      once(9,t,8.5,()=>{pose.to({...spread,upL:.62,upR:.62,drop:-.05,coil:0,nod:-.75,jaw:1,pitch:-.4,fan:1,crest:1.6},.5,ease.back);trailing=.8})
      once(10,t,8.8,()=>{cry(1.5);c.card();trailing=0})
      once(11,t,10.2,()=>{pose.to({upL:1.15,upR:1.15,nod:0,jaw:0},.35,ease.out)})
      once(12,t,10.6,()=>{pose.to({upL:-.2,upR:-.2,fwL:1,fwR:1,pitch:.1,drop:.6},.22,ease.in);trailing=1.2})
      once(13,t,10.85,()=>{
        stage.shake=.65
        trailing=0
        blast(arena.x,arena.z+5,8)
        sparks.ring(arena.x,arena.z,22,ember,3)
        c.say(lines.give,'Nami')
        pose.rest(.9)
      })
      hide.heat.value=1+.5*smooth(t,8.5,8.9)*(1-smooth(t,10.6,11.8))
      embers(dt,30)
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      duelist.fight(dt)
      season(dt)
      embers(dt,view.phase*8)
      clampField(pos,20)
      if(pose.v.alt<1 && !hidden) block(player,pos.x,pos.z,1.15,arena.y+5)
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0
        open=trailing=hidden=0
        burn(0)
        for(const b of stuckIn.list) if(!b.gone) b.gone=.001
        bow=body.yaw
        camera.reset()
        scene=local(phase===2?[
          {at:0,from:[-4.6,3.4,11],to:[-3.4,4.6,9.6],look:[0,5.6,1.4],lookTo:[0,7,1.8],fov:50,blend:.35},
          {at:1.8,from:[1.5,1.4,16],to:[.6,2.4,18.5],look:[0,6.4,0],lookTo:[0,7,0],fov:58}
        ]:[
          {at:0,from:[3.6,3,10.5],to:[2.6,1.8,8.6],look:[0,4.6,1],lookTo:[0,1.4,0],fov:50,blend:.35},
          {at:2.5,from:[-1.5,1.2,15],to:[-.6,2.6,18.5],look:[0,3.4,0],lookTo:[0,7,0],fov:58,ease:ease.out}])
        pose.set({whirl:0})
        pose.to({alt:0,air:0,flap:0,fold:.5,drop:.9,pitch:.1,roll:0,ext:.2,aim:.35,coil:.4,look:0,nod:.3,jaw:0,upL:-.2,upR:-.2,fwL:.3,fwR:.3,fan:0,sit:0,shiver:1,crest:.6},.45,ease.out)
      }
      const start=()=>duelist.next(phase===2?'recall':'ashes')
      if(t>900) {
        pose.set({...still,fire:phase===3?1:.7})
        hidden=0
        burn(0)
        hide.heat.value=1
        hide.season.value.copy(tone.copy(tones[phase-1]))
        settle(0)
        start()
        return true
      }
      camera.play(t,scene,4.4,bow)
      if(phase===2) {
        hide.heat.value=1+1.3*smooth(t,.5,1.9)*(1-smooth(t,3,4))
        once(0,t,.5,()=>c.say(lines.apart))
        if(t>1.3) season(dt*2.6)
        once(1,t,1.9,()=>{
          pose.to({...spread,upL:.7,upR:.7,drop:-.05,coil:0,aim:0,ext:0,nod:-.75,jaw:1,pitch:-.4,fan:1,crest:1.7,shiver:.2},.4,ease.back)
          pose.to({fire:1.25},.45,ease.back)
          cry(1.5)
          for(const k of ['wingBL','wingBR']) {rig.at(k,at);plume(at.x,at.y,at.z,26,9)}
        })
        once(2,t,3.5,()=>{pose.to({upL:-.2,upR:-.2,fwL:1,fwR:1,pitch:.1,drop:.6,jaw:0,nod:0,fire:.7},.22,ease.in)})
        once(3,t,3.74,()=>{stage.shake=.6;blast(pos.x+sin(bow)*4,pos.z+cos(bow)*4,8);pose.rest(.6,'fire')})
      } else {
        // Asche-Wiedergeburt: Sie verbrennt ganz, und aus dem Haufen steigt etwas Helles.
        once(0,t,.35,()=>c.say(lines.ash))
        once(1,t,.6,()=>{pose.to({sit:1,fold:.85,ext:.3,aim:.6,nod:.5,upL:-.1,upR:-.1,fire:1.3},.9);hide.heat.value=1.8})
        if(t>1.1 && t<2.5) burn(smooth(t,1.1,2.2))
        once(2,t,1.9,()=>{mounds.rise(pos.x,pos.z,2.3,{hold:1.05,lean:0});stage.mood.dark=.55;sparks.burst('dust',pos.x,arena.y+1,pos.z,26,{color:0x2a2022,blend:0x8a7c78,radius:2.4,speed:3,up:2,size:3.2,life:1.8,gravity:-.4})})
        if(t>2.2 && t<3.05) {
          sparks.burst('glow',pos.x,arena.y+.9,pos.z,1,{color:0xffe2a0,blend:ember,speed:1.5,up:4,size:.9,life:.8,radius:1.4,gravity:-1})
          stage.shake=Math.max(stage.shake,.12)
        }
        once(3,t,3.05,()=>{
          hide.season.value.copy(tone.copy(tones[2]))
          stage.mood.dark=.1
          pose.set({sit:.6,drop:1})
          pose.to({...spread,sit:0,upL:.75,upR:.75,drop:-.05,coil:0,aim:0,ext:0,nod:-.75,jaw:1,pitch:-.4,fan:1,crest:1.8,shiver:0,fire:1.3},.4,ease.back)
          stage.shake=.8
          blast(pos.x,pos.z,9)
          cry(1.7)
          sparks.burst('shard',pos.x,arena.y+3,pos.z,60,{color:0xfff4d0,blend:0xffc86a,speed:17,up:6,size:.6,life:1.2,gravity:4})
        })
        if(t>=3.05) burn(1-smooth(t,3.05,3.4))
        hide.heat.value=1+1.1*smooth(t,3,3.2)*(1-smooth(t,3.7,4.4))
        once(4,t,4.05,()=>{pose.rest(.6,'fire');pose.to({fire:1},.4);stage.mood.dark=.3})
      }
      embers(dt,40)
      settle(dt)
      if(t<4.4) return false
      burn(0)
      start()
      return true
    },
    outro(t,dt) {
      if(t<=dt) {
        cue=0
        open=trailing=hidden=0
        burn(0)
        bow=body.yaw
        camera.reset()
        stage.mood.strength=.45
        scene=local([
          {at:0,from:[3.6,2.6,9],to:[2.4,2.8,8],look:[0,2.8,1.6],lookTo:[0,5,1.6],fov:48},
          {at:4,from:[-7.4,5.6,8.4],to:[-6,6.4,7.6],look:[0,6.4,2.2],lookTo:[0,7.5,2.6],fov:40},
          {at:7.9,from:[4,1.2,16],to:[5,1.6,19],look:[0,5.5,0],lookTo:[0,14,-3],fov:56}])
      }
      if(t>900) return true
      camera.play(t,scene,13,bow)
      rig.at('chest',at,0,.6,1.4)
      once(0,t,.15,()=>{
        sparks.ring(at.x,at.z,12,0xeafff4,3.4,at.y)
        sparks.burst('shard',at.x,at.y,at.z,60,{color:0xd8fff0,blend:0xbfffe6,speed:15,size:.6,life:1.1,gravity:2})
        pose.to({fire:0,shiver:0,jaw:0,fold:.75,fwL:0,fwR:0,upL:0,upR:0},1.8)
        pose.to({ext:0,aim:0,coil:.8,nod:.35,pitch:-.05},2.4)
      })
      if(t>1 && t<4) sparks.burst('glow',at.x,at.y+smooth(t,1,4)*3.4,at.z,1,{color:0xd8fff0,speed:.5,size:1.5,life:.5})
      if(t>1.6) {tone.lerp(tones[0],1-Math.exp(-dt*1.1));hide.season.value.copy(tone)}
      hide.heat.value=.35+.75*smooth(t,3,5.5)
      stage.mood.dark=.3*(1-smooth(t,2,6))
      once(1,t,4.1,()=>{pose.to({coil:.25,nod:.05,crest:1,look:-.3,fold:1},1.5);c.say(lines.free)})
      once(2,t,6.1,()=>{c.say(lines.quick,'Nami');pose.to({nod:.2,look:0},.7)})
      once(3,t,7.7,()=>{pose.to({sit:0,drop:.9,...spread,upL:.95,upR:.95,coil:.4,fan:0},.75);c.say(lines.last)})
      once(4,t,8.75,()=>{downbeat();stage.shake=.3;trailing=.8;pose.to({upL:.1,upR:.1,flap:1,drop:0,pitch:-.35,coil:.1,nod:0},.25);pose.to({alt:17,air:1},3.8,u=>u*u*(2-u));pose.to({ext:.6},1.5)})
      if(t>9.4) {pos.x-=sin(bow)*dt*2.4;pos.z-=cos(bow)*dt*2.4}
      const fade=smooth(t,10.8,12.7)
      burn(fade)
      if(t>9 && t<12.8) {rig.at('body',at,(Math.random()-.5)*8,0,-1);sparks.burst('leaf',at.x,at.y,at.z,1,{color:flame,blend:blood,speed:1.4,size:.5,life:3,gravity:1,drag:1.6});embers(dt,60)}
      settle(dt)
      return t>=13
    },
    dispose() {
      for(const k of streaks) {c.scene.remove(k.mesh);k.r.geometry.dispose()}
      glare.dispose()
      stuckIn.dispose()
      mounds.dispose()
      rig.dispose()
    }
  }
}

import * as T from 'three/webgpu'
import { grain, Sculpt, skin } from './bosses/shared-sculpt'
import { clamp, mix, paint, random, smooth, tau, type Point } from './geometry'

/*
 * Momo, der Wolkendrache: ein durchgehender Körper mit Skelett. Klein neben Nami hat er einen großen Kopf und kurze
 * Schwingen. Trägt er sie, streckt er sich zum richtigen Drachen. Das Modell schaut nach +z, `root` dreht es in Flugrichtung.
 */
const {sin,cos,PI}=Math
const jade=0x1fa893,deep=0x0c5a73,mint=0x86f4cf,pearl=0xfff0c6,gold=0xffbe4a,cloud=0xf3fff9,blush=0xff9fae,ink=0x141b33,red=0xd9242f,leather=0x5a2b3a
const segments=11
const wingAt={S:[.26,.2,.5],E:[1.2,.44,.2],W:[2.02,.55,.72]} as const
/** Fingerspitzen der gestreckten Schwinge, von vorn nach hinten. */
const tips:Point[]=[[3.75,.62,.28],[3.6,.5,-.72],[2.86,.4,-1.42],[1.85,.3,-1.62]]
const flank:Point=[.2,.02,-.86]

function build() {
  const s=new Sculpt(),rng=random(23)
  s.bone('body',null,[0,0,0]).bone('chest','body',[0,.03,.42]).bone('neck','chest',[0,.16,.86]).bone('nape','neck',[0,.42,1.2]).bone('head','nape',[0,.72,1.46])
    .bone('jaw','head',[0,.62,1.6]).bone('eyes','head',[0,.86,1.72]).bone('hips','body',[0,0,-.5])
  for(let i=0;i<segments;i++) s.bone(`tail${i}`,i?`tail${i-1}`:'hips',[0,.01-i*.004,-.86-i*.3])
  for(const q of [-1,1]) {
    const k=q<0?'L':'R',m=([x,y,z]:readonly [number,number,number]):Point=>[x*q,y,z]
    s.bone(`arm${k}`,'chest',m(wingAt.S)).bone(`fore${k}`,`arm${k}`,m(wingAt.E)).bone(`hand${k}`,`fore${k}`,m(wingAt.W))
    for(let i=0;i<4;i++) s.bone(`f${i}${k}`,`hand${k}`,m(wingAt.W))
    s.bone(`leg${k}`,'chest',[q*.25,-.16,.5]).bone(`paw${k}`,`leg${k}`,[q*.33,-.46,.42])
      .bone(`thigh${k}`,'hips',[q*.25,-.12,-.52]).bone(`foot${k}`,`thigh${k}`,[q*.36,-.46,-.62])
      .bone(`ear${k}`,'head',[q*.27,.98,1.4])
  }
  const spine=['hips','body','chest','neck'],throat=['chest','neck','nape','head']
  const tail=Array.from({length:segments},(_,i)=>`tail${i}`)
  /** Rücken dunkel, Flanken jade, Bauch perlmutt mit Querschuppen. */
  const hide=(t:number,a:number,x:number,y:number,z:number)=>{
    const top=cos(a),n=grain(x*7,y*7,z*7)
    const side=paint(paint(jade,deep,smooth(top,.25,.98)*.85),mint,smooth(-top,-.15,.35)*.55*(.6+n*.6))
    const belly=paint(pearl,0xf2c98a,.55*smooth(sin(z*34),.55,.95))
    return paint(side,belly,smooth(-top,.5,.66))
  }
  const muscle=(t:number,a:number)=>1+.035*sin(a*2+PI/2)
  s.tube([[0,.0,-.98],[0,.0,-.62],[0,0,-.1],[0,.03,.4],[0,.12,.78],[0,.3,1.05],[0,.54,1.3],[0,.74,1.48]],[.2,.31,.35,.41,.33,.245,.215,.2],
    {bones:['hips','body','chest','neck','nape','head'],sides:28,per:7,color:hide,form:muscle,wide:.94})
  s.tube(Array.from({length:segments+1},(_,i):Point=>[0,.01-i*.004,-.8-i*.3]),Array.from({length:segments+1},(_,i)=>mix(.25,.035,(i/segments)**.82)),
    {bones:tail,sides:18,per:5,color:hide})
  // Rückenkamm aus weichen Wolkenfedern, Gold an den Wurzeln
  const crest=(p:Point,back:Point,size:number,bones:string|readonly string[])=>{
    for(let i=0;i<4;i++) {
      const w=(i-1.5)*.5
      s.blade([p[0]+w*.05,p[1],p[2]],[p[0]+w*size*.5,p[1]+back[1]*size,p[2]+back[2]*size],size*.34,
        {bones,color:t=>paint(paint(gold,mint,smooth(t,0,.3)),cloud,smooth(t,.3,.8)),flutter:t=>t*t*.05,bend:.16,rows:5,face:[w*.6,.5,1]})
    }
  }
  for(let i=0;i<7;i++) {const t=i/6;crest([0,mix(.83,.4,t),mix(1.26,.62,t)],[0,.72,-.9],mix(.44,.34,t),throat)}
  for(let i=0;i<3;i++) crest([0,.33,-.42-i*.2],[0,.55,-.9],.3-.02*i,spine)
  for(let i=0;i<segments-1;i++) crest([0,mix(.24,.04,i/segments),-.98-i*.3],[0,.5,-1],mix(.27,.17,i/segments),tail)
  // Schweifquaste wie ein Wolkenzipfel
  const end=-.86-(segments-1)*.3
  for(let i=0;i<64;i++) {
    const a=i*2.4,r=.04+.5*rng(),l=.35+rng()*.95
    s.blade([sin(a)*.03,-.03+cos(a)*.03,end+rng()*.22],[sin(a)*r,-.03+cos(a)*r*.8,end-l],.1+.07*rng(),
      {bones:tail.slice(-3),color:t=>paint(paint(jade,mint,smooth(t,0,.35)),cloud,smooth(t,.35,.8)),flutter:t=>t*t*.11,bend:.14,rows:6,face:[sin(a),cos(a),0]})
  }
  // Brustflaum
  for(let i=0;i<26;i++) {
    const a=(rng()-.5)*2.1,z=.56+rng()*.42,y=-.2-(.98-z)*.05+(z-.56)*.5
    s.blade([sin(a)*.26,y+.05,z+.1],[sin(a)*.36,y-.24-rng()*.12,z-.12],.17,{bones:['chest','neck'],color:t=>paint(pearl,cloud,t),flutter:t=>t*t*.035,face:[sin(a),-.2,1],rows:4})
  }

  // Kopf: runde Stirn, kurze weiche Schnauze, große Augen
  const face=(t:number,a:number,x:number,y:number,z:number)=>paint(paint(jade,deep,smooth(y,.9,1.12)*.75),paint(mint,pearl,.6),smooth(.82-y,.02,.14))
  s.ball([0,.87,1.56],[.335,.315,.36],{bones:'head',color:face,detail:20,form:(x,y,z)=>1+.05*Math.max(0,y)*Math.max(0,-z)})
  s.tube([[0,.84,1.66],[0,.795,1.86],[0,.765,2.02],[0,.76,2.13]],[.27,.235,.2,.13],{bones:'head',sides:24,per:7,wide:1.12,
    color:(t,a,x,y,z)=>paint(face(t,a,x,y+.03,z),mint,smooth(t,.35,1)*.55),form:(t,a)=>1+.07*t*Math.max(0,cos(a))})
  s.tube([[0,.7,1.6],[0,.655,1.82],[0,.655,2.03]],[.2,.18,.1],{bones:'jaw',sides:18,per:6,wide:1.15,color:pearl})
  s.ball([0,.695,1.86],[.15,.03,.2],{bones:'jaw',color:0xe0626d,detail:8})
  s.tube([[-.2,.735,1.84],[-.12,.7,2.04],[0,.692,2.105],[.12,.7,2.04],[.2,.735,1.84]],[.004,.008,.008,.008,.004],{bones:'head',sides:5,per:6,color:deep})
  for(const q of [-1,1]) {
    const k=q<0?'L':'R'
    s.ball([q*.075,.83,2.125],[.024,.018,.02],{bones:'head',color:ink,detail:6})
    // Auge: Lidrand, Augapfel, Iris, Pupille, zwei Lichter
    s.ball([q*.226,.892,1.735],[.138,.165,.1],{bones:'eyes',color:ink,detail:14,turn:[0,q*.55,0]})
    s.ball([q*.244,.888,1.762],[.112,.138,.086],{bones:'eyes',color:(t)=>paint(0x0f7f78,0x7dffd8,smooth(t,.35,.85)),glow:t=>.35*smooth(t,.4,.9),detail:14,turn:[0,q*.55,0]})
    s.ball([q*.262,.894,1.79],[.062,.088,.066],{bones:'eyes',color:0x0a1022,detail:10,turn:[0,q*.55,0]})
    s.ball([q*.25,.945,1.848],[.034,.04,.02],{bones:'eyes',color:0xffffff,glow:1.1,detail:8,turn:[0,q*.55,0]})
    s.ball([q*.305,.845,1.832],[.017,.02,.013],{bones:'eyes',color:0xffffff,glow:.8,detail:6})
    s.tube([[q*.12,1.03,1.78],[q*.24,1.075,1.735],[q*.36,1.01,1.63]],[.012,.026,.006],{bones:'head',sides:7,per:5,color:deep})
    s.ball([q*.31,.765,1.75],[.055,.028,.055],{bones:'head',color:blush,detail:8})
    // Hörner: goldenes, geschwungenes Geweih
    s.tube([[q*.13,1.13,1.5],[q*.2,1.33,1.38],[q*.25,1.5,1.17],[q*.22,1.66,.98]],[.055,.047,.033,.006],{bones:'head',sides:10,per:6,color:t=>paint(0xc87a24,0xffe39a,t),rough:.06,grit:9})
    s.tube([[q*.21,1.37,1.34],[q*.33,1.5,1.33],[q*.4,1.63,1.24]],[.034,.024,.004],{bones:'head',sides:8,per:5,color:t=>paint(gold,0xffe9b0,t)})
    // Ohren, Wangenfedern, Barthaare
    s.blade([q*.25,.98,1.42],[q*.78,1.2,1.12],.3,{bones:`ear${k}`,color:(t,c)=>c?paint(jade,mint,t):paint(blush,0xffd6cf,t),bend:.16,rows:9,face:[0,.35,1],flutter:t=>t*.012})
    for(let i=0;i<7;i++) {
      const y=.96-i*.062
      s.blade([q*.29,y,1.46-i*.01],[q*(.52+rng()*.14),y-.06-i*.012,1.08-rng()*.12],.15,{bones:'head',color:t=>paint(paint(jade,mint,t*1.6),cloud,smooth(t,.4,.9)),flutter:t=>t*t*.045,bend:.13,rows:5,face:[q,.3,0]})
    }
    s.tube([[q*.15,.775,2.06],[q*.4,.8,2.06],[q*.66,.7,1.82],[q*.86,.72,1.42]],[.016,.013,.009,.002],{bones:'head',sides:6,per:8,color:t=>paint(gold,pearl,t),flutter:t=>t*t*.09})
    // Vorder- und Hinterbeine mit weichen Pfoten
    s.tube([[q*.22,-.02,.5],[q*.3,-.2,.5],[q*.34,-.36,.44],[q*.34,-.48,.44]],[.15,.125,.078,.07],{bones:[`leg${k}`,`paw${k}`],sides:12,per:5,color:(t)=>paint(jade,mint,t)})
    s.tube([[q*.18,.02,-.5],[q*.31,-.14,-.5],[q*.37,-.34,-.64],[q*.37,-.48,-.62]],[.2,.18,.09,.075],{bones:[`thigh${k}`,`foot${k}`],sides:12,per:5,color:(t)=>paint(jade,mint,t)})
    for(const [bone,x,z] of [[`paw${k}`,.34,.5],[`foot${k}`,.37,-.55]] as const) {
      s.ball([q*x,-.5,z],[.1,.065,.13],{bones:bone,color:mint,detail:10})
      for(let j=-1;j<=1;j++) {
        s.ball([q*x+j*.058,-.515,z+.1],[.036,.034,.05],{bones:bone,color:mint,detail:7})
        s.tube([[q*x+j*.06,-.515,z+.13],[q*x+j*.064,-.545,z+.185]],[.017,.002],{bones:bone,sides:5,per:3,color:pearl})
      }
    }

    // ---------- Schwinge
    const m=(p:readonly [number,number,number]):Point=>[p[0]*q,p[1],p[2]]
    const {S,E,W}=wingAt,arm=`arm${k}`,fore=`fore${k}`,hand=`hand${k}`
    s.tube([m([.12,.1,.46]),m(S),m([.72,.36,.38]),m(E)],[.16,.15,.1,.075],{bones:[arm,fore],sides:12,per:6,color:t=>paint(jade,deep,t)})
    s.tube([m(E),m([1.62,.52,.46]),m(W)],[.078,.06,.055],{bones:[fore,hand],sides:10,per:6,color:t=>paint(deep,0x0a4b66,t)})
    s.ball(m(W),[.085,.075,.085],{bones:hand,color:gold,detail:9})
    s.tube([m([2.02,.58,.76]),m([2.1,.68,.98]),m([2.02,.74,1.12])],[.036,.022,.002],{bones:hand,sides:7,per:4,color:t=>paint(gold,pearl,t)})
    const middle=(i:number):Point=>{const t=tips[i];return [mix(W[0],t[0],.5),mix(W[1],t[1],.5)+.12,mix(W[2],t[2],.5)]}
    const finger=(i:number,v:number):Point=>{
      const a=W,b=middle(i),c=tips[i],x=(1-v)**2,y=2*v*(1-v),z=v*v
      const n=(j:number)=>x*a[j]+y*(2*b[j]-.5*(a[j]+c[j]))+z*c[j]
      return [n(0),n(1),n(2)]
    }
    for(let i=0;i<4;i++) s.tube(Array.from({length:7},(_,j)=>m(finger(i,j/6))),[.05,.04,.033,.027,.021,.014,.004],{bones:`f${i}${k}`,sides:7,per:3,color:t=>paint(deep,mint,t*.8)})
    // Haut zwischen den Fingern: dunkel an der Hand, zum Saum hin durchscheinend und rosa wie Morgenwolken
    const film=(u:number,v:number)=>{
      const vein=smooth(Math.abs(sin(v*21+Math.abs(u-.5)*7)),.9,1)*.18
      return paint(paint(paint(0x0f6f80,0x35c9b2,smooth(v,.05,.5)),paint(0xb6ffe0,0xffc9cf,smooth(v,.72,1)),smooth(v,.42,.96)),deep,vein)
    }
    for(let i=0;i<3;i++) s.sheet(12,14,(u,v)=>{
      const scallop=1-.17*sin(u*PI)*v,a=finger(i,v*scallop),b=finger(i+1,v*scallop)
      return m([mix(a[0],b[0],u),mix(a[1],b[1],u)-.1*sin(u*PI)*sin(v*PI*.8),mix(a[2],b[2],u)])
    },{color:film,weights:u=>[[`f${i}${k}`,1-u],[`f${i+1}${k}`,u]],flutter:(u,v)=>.021+.055*v*v*sin(u*PI)})
    // Innere Haut vom Arm bis zur Flanke
    s.sheet(22,14,(u,v)=>{
      const lead:Point=u<.52?[mix(S[0],E[0],u/.52),mix(S[1],E[1],u/.52),mix(S[2],E[2],u/.52)]:[mix(E[0],W[0],(u-.52)/.48),mix(E[1],W[1],(u-.52)/.48),mix(E[2],W[2],(u-.52)/.48)]
      const f=u,trail:Point=[mix(flank[0],tips[3][0],f),mix(flank[1],tips[3][1],f),mix(flank[2],tips[3][2],f)+.42*sin(f*PI)*(1-.25*f)]
      const w=v,edge=finger(3,v),blend=smooth(u,.8,1)
      return m([mix(mix(lead[0],trail[0],w),edge[0],blend),mix(mix(lead[1],trail[1],w),edge[1],blend)-.13*sin(u*PI)*sin(v*PI),mix(mix(lead[2],trail[2],w),edge[2],blend)])
    },{color:(u,v)=>film(.5+.5*sin(u*9)*.2,v*.96),
      weights:(u,v)=>{
        const front=smooth(u,.36,.7),tip=smooth(u,.72,1)*(1-v*.4)
        const lead:[string,number][]=[[arm,(1-front)*(1-tip)],[fore,front*(1-tip)],[`f3${k}`,tip]]
        const back=v*v*(1-tip),free=smooth(u,.1,.95)
        return [[lead[0][0],lead[0][1]*(1-back)+back*free*(1-free)*.9],[lead[1][0],lead[1][1]*(1-back)],[lead[2][0],lead[2][1]*(1-back)+back*free*(.1+.9*free)],['body',back*(1-free)]]
      },flutter:(u,v)=>.021+.045*v*v*sin(u*PI)})
    // Deckfedern aus Wolkenflaum auf dem Arm
    for(let i=0;i<20;i++) {
      const u=i/19,a=u<.5?S:E,b=u<.5?E:W,f=u<.5?u*2:u*2-1,x=mix(a[0],b[0],f),y=mix(a[1],b[1],f)+.06,z=mix(a[2],b[2],f)
      const l=.34-.1*u
      s.blade(m([x,y,z+.05]),m([x+.1,y+.06,z-l]),.2,{bones:u<.5?arm:fore,color:t=>paint(paint(jade,mint,t*1.5),cloud,smooth(t,.45,.95)),flutter:t=>t*t*.03,rows:5,bend:.12})
    }
    // Zaumzeug und Steigbügel
    s.tube([[q*.2,.79,1.93],[q*.31,.7,1.66],[q*.25,.6,1.2],[q*.16,.52,.62],[q*.12,.6,.36]],.014,{bones:['head','nape','neck','chest'],sides:5,per:7,color:red})
    s.tube([[q*.3,.36,.06],[q*.41,.12,.1],[q*.43,-.1,.12]],.018,{bones:'body',sides:5,per:4,color:leather})
  }
  // Sattel mit Decke, Goldsaum und Gurt
  const drape=(r:number,from:number,to:number,color:number)=>s.sheet(26,5,(u,v)=>{
    const a=(u-.5)*2.35,z=mix(from,to,v),n=r+.012*sin(a*8)
    return [sin(a)*n*.98,.02+cos(a)*n,z]
  },{color:(u,v)=>Math.abs(u-.5)>.46 || v<.05 || v>.95?gold:color,weights:()=>[['body',1]]})
  drape(.4,-.4,.36,red);drape(.425,-.28,.26,leather)
  s.tube([[0,.45,.3],[0,.55,.32],[0,.58,.26]],[.13,.08,.03],{bones:'body',sides:10,per:4,color:gold,wide:1.5})
  s.tube([[-.22,.44,-.27],[0,.55,-.33],[.22,.44,-.27]],[.045,.06,.045],{bones:'body',sides:8,per:6,color:leather})
  s.tube(Array.from({length:17},(_,i):Point=>{const a=i*tau/16;return [sin(a)*.4,.02+cos(a)*.42,-.02]}),.022,{bones:'body',sides:6,per:3,color:0x7a3a2a})
  s.tube(Array.from({length:17},(_,i):Point=>{const a=i*tau/16;return [sin(a)*.3,.2+cos(a)*.32,.84-cos(a)*.1]}),.03,{bones:['chest','neck'],sides:7,per:3,color:gold})
  s.ball([0,-.12,.98],[.055,.065,.055],{bones:'neck',color:gold,detail:9})
  return s
}

export type Flight={
  /** 0 = klein neben Nami, 1 = trägt sie. */
  ride:number,beat:number,effort:number,go:number
  /** Kurvenlage und Steigen, je etwa -1..1. */
  bank:number,climb:number
  /** Angelegte Schwingen im Sturzflug, 0..1. */
  dive:number
  /** Kräftiger Antritt nach einer Rolle oder beim Losrasen. */
  surge:number
  flare:number,call:number,cast:number
  joy:number,fear:number,weak:number,roar:number,sad:number
  blink:number
}

export function dragon(parent:T.Object3D) {
  const hide=skin({scale:.55,relief:.028,rim:0xffe2b0,rimPower:2.4,shine:58,gloss:.26,contrast:.26})
  const rig=build().rig(parent,hide),{root,get}=rig
  root.rotation.y=PI
  const bend=Array.from({length:segments+4},()=>({yaw:0,pitch:0}))
  const mouth=new T.Object3D(),wingtips=[-1,1].map(q=>{
    // Das Modell ist gedreht: Seine linke Schwinge liegt auf Namis rechter Seite.
    const mark=new T.Object3D(),t=tips[0],w=wingAt.W
    mark.position.set(-q*(t[0]-w[0]),t[1]-w[1],t[2]-w[2])
    get(`f0${q<0?'R':'L'}`).add(mark)
    return mark
  })
  mouth.position.set(0,0,.66)
  mouth.rotation.y=PI
  get('head').add(mouth)
  return {rig,mouth,wingtips,
    update(dt:number,t:number,f:Flight) {
      rig.reset()
      const {ride,beat,effort,go,bank,climb,dive,flare,call,cast,joy,fear,weak,roar,sad,surge}=f,small=1-ride
      const down=weak+sad,breath=sin(t*2.2)
      // Erst der Kopf, dann läuft jede Bewegung mit Verzug durch Hals, Rumpf und Schweif.
      const lead={yaw:-bank*1.05+.1*small*sin(t*1.3),pitch:-climb*.8}
      let before=lead
      for(const [i,b] of bend.entries()) {
        const k=1-Math.exp(-dt*(i<4?16:11))
        b.yaw+=(before.yaw-b.yaw)*k;b.pitch+=(before.pitch-b.pitch)*k
        before=b
      }
      const stroke=sin(beat),pulse=effort*(1-.7*weak)
      get('body').position.y+=0
      get('body').rotation.set(.03*stroke*pulse,0,0)
      get('chest').rotation.set(-.05*stroke*pulse+.02*breath-.12*flare,bend[2].yaw*.12,0)
      // Schnell gestreckt, langsam hoch getragen
      const reach=go*(1-.6*flare)
      get('neck').rotation.set(mix(-.12,.3,reach)-climb*.12+.12*down+.06*stroke*pulse-.25*call-.2*roar,bend[1].yaw*.3,-bank*.1)
      get('nape').rotation.set(mix(-.18,.3,reach)-climb*.1+.25*down-.2*roar,bend[0].yaw*.34,-bank*.12)
      get('head').rotation.set(mix(.26,-.52,reach)+climb*.2+.35*down+.04*breath-.05*stroke*pulse-.3*roar+.18*cast+.25*flare,
        lead.yaw*.35+.22*small*sin(t*.9)+.12*fear*sin(t*17),-bank*.16+.14*joy*sin(t*5)+.09*small*sin(t*.7))
      get('head').scale.setScalar(1+.5*small)
      get('jaw').rotation.x=.12+.55*roar+.5*call+.16*joy+.1*go+.07*dive
      get('eyes').scale.set(1,f.blink,1)
      const curl=.12*down+.05
      for(let i=0;i<segments;i++) {
        const b=bend[i+3],u=i/segments,wave=t*(2.3+2*joy)-i*.55
        get(`tail${i}`).rotation.set((b.pitch*.16+.05*sin(beat*.5-i*.5)*(1-.4*dive)+curl*(1-go)*(i<4?-.4:1)+.03*go)*(1-.3*dive),
          b.yaw*-.2+(.05+.07*u+.16*joy)*sin(wave)*(1-.55*dive),.03*sin(wave*.7)-bank*.03)
      }
      // Schlag: Abschlag schnell und gestreckt, Aufschlag langsamer und mit angewinkeltem Handgelenk.
      const phase=beat+.35*sin(beat),lift=cos(phase),fall=sin(phase),power=clamp(.16+.84*pulse+.45*surge,0,1.3)
      const flap=power*(1-dive)*(1-.85*call),up=smooth(-fall,0,1)*flap
      const fold=clamp(dive*.92+.42*small*(1-pulse)+.5*weak+.25*fear,0,1)
      for(const q of [-1,1]) {
        const k=q<0?'L':'R',inside=clamp(bank*q,-1,1)
        const raise=.08+.1*go+.62*flap*lift+.55*flare+.75*call+.5*roar-.55*weak-.5*cast+.16*inside-.25*fold
        get(`arm${k}`).rotation.set(-.1*flap*fall-.3*flare-.1*climb,q*(.12*go+.55*fold+.1*up-.2*flare),q*raise,'YXZ')
        get(`fore${k}`).rotation.set(0,q*(-.95*fold-.26*up),q*(.02+.32*flap*cos(phase-.75)-.16*up-.3*fold+.1*flare),'YXZ')
        get(`hand${k}`).rotation.set(.12*flap*fall,q*(1.25*fold+.3*up),q*(.04+.4*flap*cos(phase-1.35)-.1*fold),'YXZ')
        for(let i=0;i<4;i++) {
          // Zusammengelegt laufen die Finger zur vordersten Strebe.
          const close=[0,.32,.82,1.42][i]*fold,spread=(i-1.5)*.07*(flare+.6*surge)
          get(`f${i}${k}`).rotation.set(0,q*(-close+spread-.05*up*i),q*(.2*flap*cos(phase-1.75-i*.12)+.03*sin(t*7+i)*go),'YXZ')
        }
        const size=mix(.66,1.06,ride)
        get(`arm${k}`).scale.setScalar(size)
        const twitch=Math.exp(-34*sin(t*1.4+q*.2)**2)
        get(`ear${k}`).rotation.set(-.35*go-.4*fear,q*(.5*go+.35*down+.2*twitch*small),q*(-.55*go+.12*breath+.25*joy-.6*down-.4*fear+.2*twitch),'YXZ')
        // Beine im Flug nach hinten gelegt, zur Landung nach vorn
        const tuck=smooth(go,.1,.8)*(1-flare),swing=.12*sin(beat*.5+q)
        get(`leg${k}`).rotation.set(1.15*tuck-.55*flare+.15*swing+.35*small,0,q*.1)
        get(`paw${k}`).rotation.set(.75*tuck+.3*flare+.4*small,0,0)
        get(`thigh${k}`).rotation.set(1.2*tuck-.75*flare+.12*swing+.1*small,0,q*.08)
        get(`foot${k}`).rotation.set(-.15*tuck+.4*flare,0,0)
      }
      hide.heat.value=1+1.3*call+.8*roar+.6*surge
    }}
}

import * as T from 'three/webgpu'
import { attribute, cameraPosition, dot, mix as blend, normalWorld, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl'
import { stage } from '../contracts'
import { clamp, mix, paint, random, smooth, tau, type Point } from '../geometry'
import { clock, sample } from '../weather'
import type { Boss, BossContext, BossFactory } from './kit'
import { angleTo, block, type Cut, duel, ease, film, type Play, rein, turn, wait, walker } from './shared-duel'
import { grain, Sculpt, skin, type Rig } from './shared-sculpt'

const {sin,cos,PI}=Math
/** Fallende Flanke: 0 über `high`, 1 unter `low`. */
const fall=(x:number,high:number,low:number)=>1-smooth(x,low,high)
const violet=0xd14bff,pink=0xff8fd8,cloth=0x2f2350,dark=0x17112a,lacquer=0x1a1424,cord=0x8a3cc0,gold=0xc9a06a,red=0xc8233a,scarf=0xb8443f
const flesh=0xffc296,hair=0x1b1524,streak=0xe9e6f2,shell=0xf6efe6,steel=0xdfe6f4
/** Klinge ab Griffmitte, in Metern. */
const reach=1.62

/** Akane unter der Maske: Reisekleid einer Windläuferin, Schattenumhang, Odachi mit dem letzten Splitter im Stichblatt. */
export function kagerouModel(parent:T.Object3D):Rig {
  const s=new Sculpt(),rng=random(90)
  s.bone('hips',null,[0,.98,0]).bone('spine','hips',[0,1.12,0]).bone('chest','spine',[0,1.3,0]).bone('neck','chest',[0,1.53,-.01]).bone('head','neck',[0,1.62,0])
    .bone('eyes','head',[0,1.735,.15]).bone('brows','head',[0,1.79,.17]).bone('crack','head',[0,1.74,.1])
    .bone('maskA','head',[-.06,1.74,.12]).bone('maskB','head',[.06,1.74,.12]).bone('maskE','maskB',[.1,1.86,.08])
    .bone('hair0','head',[0,1.8,-.14]).bone('hair1','hair0',[0,1.58,-.2]).bone('hair2','hair1',[0,1.32,-.22]).bone('hair3','hair2',[0,1.05,-.22])
    .bone('scarf0','chest',[.06,1.5,-.12]).bone('scarf1','scarf0',[.1,1.38,-.32]).bone('scarf2','scarf1',[.13,1.24,-.56])
    .bone('saya','hips',[.17,.98,.1]).bone('cloak','chest',[0,1.48,-.05])
  for(const c of [0,1,2]) {
    const x=(c-1)*.2,z=c===1?-.17:-.1
    s.bone(`cape${c}0`,'cloak',[x,1.46,z]).bone(`cape${c}1`,`cape${c}0`,[x*1.25,1.1,z-.06]).bone(`cape${c}2`,`cape${c}1`,[x*1.45,.72,z-.1])
  }
  for(const q of [-1,1]) {
    // Sie blickt nach +z, ihre rechte Hand liegt bei −x.
    const k=q<0?'R':'L'
    s.bone(`armU${k}`,'chest',[q*.185,1.44,0]).bone(`armF${k}`,`armU${k}`,[q*.225,1.165,-.02]).bone(`hand${k}`,`armF${k}`,[q*.24,.91,.02])
      .bone(`legU${k}`,'hips',[q*.09,.95,0]).bone(`legF${k}`,`legU${k}`,[q*.1,.53,.04]).bone(`foot${k}`,`legF${k}`,[q*.1,.09,0])
  }
  s.bone('sword','handR',[-.24,.91,.02])
  const core=['hips','spine','chest'] as const
  const weave=(base:number,edge:number)=>(t:number,a:number,x:number,y:number,z:number)=>paint(base,edge,.32*grain(x*26,y*9,z*26)+.14*smooth(sin(y*62),.7,1))
  // Rumpf: Untergewand, überkreuzter Kragen, Schärpe
  s.tube([[0,.92,0],[0,1.02,0],[0,1.14,0],[0,1.3,.005],[0,1.42,0],[0,1.5,-.01]],[.15,.142,.128,.162,.158,.085],{bones:core,sides:26,per:6,wide:1.2,up:[0,0,1],color:weave(cloth,0x4b3a78),
    form:(t,a)=>1+.07*Math.max(0,cos(a))*smooth(t,.5,.68)*(1-smooth(t,.78,.95))+.02*sin(a*9+t*14)})
  s.tube([[0,1.49,-.01],[0,1.58,0],[0,1.66,.01]],[.062,.054,.056],{bones:['chest','neck','head'],sides:14,per:4,color:flesh})
  for(const [q,c,w] of [[1,0xe9dccd,.024],[1,0x5a3f92,.036],[-1,0xe9dccd,.022],[-1,0x6a4aa8,.036]] as const) {
    const o=w>.03?.012:0
    s.tube([[q*.075,1.53,-.055],[q*.088,1.5,.055+o],[q*.03,1.38,.158+o],[-q*.075,1.22,.142+o],[-q*.13,1.12,.095+o]],[w*.8,w,w,w,w*.7],{bones:core,sides:8,per:6,wide:.42,color:c})
  }
  s.tube([[0,1.035,0],[0,1.09,0],[0,1.15,0]],[.15,.148,.142],{bones:['hips','spine'],sides:26,per:4,wide:1.18,up:[0,0,1],color:(t,a,x,y,z)=>paint(0x7a1a2c,0x3e0d1c,.5+.5*sin(y*170+a*3)),form:(t,a)=>1+.025*sin(t*19+a*2)})
  s.tube(Array.from({length:13},(_,i):Point=>{const a=i*tau/12;return [sin(a)*.186,1.093+.006*sin(a*2),cos(a)*.157]}),.013,{bones:'spine',sides:7,per:4,color:t=>paint(gold,0xf4dca8,.5+.5*sin(t*150))})
  s.ball([0,1.093,.163],[.028,.028,.018],{bones:'spine',color:0xf0d49a,detail:9})
  for(const q of [-1,1]) s.blade([q*.012,1.08,.17],[q*.05,.84,.19],.05,{bones:['spine','hips'],face:[0,0,1],color:t=>paint(0x8a1f33,0x4e1220,t),flutter:t=>.001+t*.014,rows:6,bend:.05})
  // Schöße der Jacke
  for(let i=0;i<16;i++) {
    const a=(i+.5)*tau/16,q=sin(a),f=cos(a),k=q<0?'R':'L'
    s.blade([q*.16,1.06,f*.135],[q*.245,.64+.03*(i%3),f*.215],.13,{bones:['hips',`legU${k}`],face:[q,.12,f],color:(t,c)=>t>.9?0x7c4ec0:paint(cloth,0x1f1738,t*.7+Math.abs(c)*.2),flutter:t=>t*.012,rows:7,bend:.05,point:.72})
  }
  for(const q of [-1,1]) {
    const k=q<0?'R':'L',leg=[`legU${k}`,`legF${k}`,`foot${k}`]
    // Weite Hose mit Falten, gewickelte Waden, Tabi
    s.tube([[q*.075,1,0],[q*.095,.84,.005],[q*.105,.62,.035],[q*.108,.44,.035],[q*.108,.29,.01]],[.1,.118,.128,.138,.15],{bones:leg,sides:26,per:7,color:(t,a,x,y,z)=>paint(paint(dark,0x2c2148,.5+.5*sin(a*8)),0x3d2d66,.35*grain(x*20,y*8,z*20)),form:(t,a)=>1+(.03+.075*t)*sin(a*8+t*1.3)})
    s.tube([[q*.108,.3,.012],[q*.106,.296,.012]],[.15,.1],{bones:leg,sides:20,per:2,color:0x0c0916})
    s.tube([[q*.103,.38,.02],[q*.102,.24,.008],[q*.1,.12,0]],[.062,.056,.046],{bones:leg,sides:14,per:7,color:t=>paint(0x3b2f52,0x211a33,.5+.5*sin(t*52)),form:t=>1+.04*sin(t*52)})
    s.tube([[q*.1,.075,-.07],[q*.1,.07,.02],[q*.1,.045,.13],[q*.1,.035,.175]],[.045,.056,.044,.026],{bones:`foot${k}`,sides:12,per:5,color:0x14101f,wide:1.02})
    s.tube([[q*.1,.012,-.105],[q*.1,.012,.05],[q*.1,.014,.185]],[.03,.048,.036],{bones:`foot${k}`,sides:10,per:4,color:0x8d6a3e,wide:1.2,form:(t,a)=>Math.abs(cos(a))>.5?.5:1})
    for(const z of [.02,.075]) s.tube([[q*.1-.055,.04,z],[q*.1,.118-z*.5,z],[q*.1+.055,.04,z]],.0085,{bones:`foot${k}`,sides:6,per:5,color:0x7a1a2c})
    // Ärmel, Armschienen, Faust
    const arm=[`armU${k}`,`armF${k}`,`hand${k}`]
    s.tube([[q*.12,1.475,-.005],[q*.185,1.445,0],[q*.212,1.3,-.005],[q*.226,1.165,-.018],[q*.234,1.05,-.004]],[.062,.078,.074,.088,.108],{bones:arm,sides:20,per:6,color:weave(cloth,0x4b3a78),form:(t,a)=>1+.05*sin(a*5+t*9)*t})
    s.tube([[q*.2345,1.056,-.004],[q*.235,1.046,-.004]],[.111,.108],{bones:arm,sides:20,per:2,color:0x8a5cd8})
    s.tube([[q*.228,1.13,-.014],[q*.235,1.03,0],[q*.24,.945,.014]],[.044,.045,.035],{bones:arm,sides:14,per:6,color:(t,a)=>paint(lacquer,0x3c2f55,.5+.5*sin(t*40)),form:t=>1+.05*sin(t*40)})
    s.blade([q*.262,1.13,-.01],[q*.274,.94,.02],.068,{bones:`armF${k}`,face:[q,0,.15],color:(t,c)=>c?0x0f0b18:0x43335f,bend:.06,rows:6,point:.5})
    s.ball([q*.24,.91,.02],[.036,.043,.047],{bones:`hand${k}`,color:0x221a30,detail:11})
    for(let i=0;i<4;i++) s.ball([q*.24+q*.024,.922,-.014+i*.023],[.019,.026,.0125],{bones:`hand${k}`,color:i%2?flesh:0xf6b688,detail:7})
    s.ball([q*.24-q*.022,.936,.02],[.014,.014,.032],{bones:`hand${k}`,color:flesh,detail:7})
  }
  // Schulterpanzer: Lackplatten mit violetten Schnüren, nur links
  for(const q of [1,-1]) for(let i=0;i<(q>0?5:3);i++) {
    const w=q>0?.21:.16,y=1.5-i*.052,x=q*(.205+i*.0165)
    s.tube([[x-q*.012,y,-w*.5],[x+q*.018,y-.012,0],[x-q*.012,y,w*.5]],[.018,.032,.018],{bones:`armU${q<0?'R':'L'}`,sides:8,per:6,wide:.34,up:[0,1,0],color:(t)=>paint(lacquer,0x4c3a6e,.5+.5*sin(t*30))})
    for(let j=0;j<5;j++) s.tube([[x+q*.008,y+.02,(j-2)*w*.17],[x+q*.0165,y-.034,(j-2)*w*.17]],.0042,{bones:`armU${q<0?'R':'L'}`,sides:5,per:2,color:cord,glow:.12})
  }
  // Umhang aus Schatten: drei Bahnen Knochen, viele Streifen Stoff
  s.tube(Array.from({length:15},(_,i):Point=>{const a=i*tau/14;return [sin(a)*.2,1.475+.028*cos(a),-.01+cos(a)*.135]}),.046,{bones:'cloak',sides:9,per:4,color:(t,a)=>paint(0x150f24,0x35255a,.5+.5*cos(a+t*40)),form:(t,a)=>1+.16*sin(t*66+a)})
  for(let layer=0;layer<2;layer++) for(let i=0;i<15;i++) {
    const u=i/14,a=mix(-1.95,1.95,u)*(layer?.82:1),c=u<.3?0:u>.7?2:1,x=sin(a)*(layer?.185:.205),z=-.02-cos(a)*(layer?.12:.15),l=(layer?1.02:1.22)+rng()*.14
    s.blade([x,1.485,z],[x*1.75,1.485-l,z*1.9-.1],.2,{bones:[`cape${c}0`,`cape${c}1`,`cape${c}2`],face:[sin(a),.05,-cos(a)],rows:12,bend:.03,point:.55,
      color:(t,e)=>paint(paint(0x120c22,0x2b1d4e,.4+.6*rng()*(1-Math.abs(e))),violet,smooth(t,.72,1)*.75),glow:t=>.5*smooth(t,.76,1),flutter:t=>.0215+t*t*.05})
  }
  // Halstuch: dasselbe Rot, das Nami trägt
  s.tube(Array.from({length:13},(_,i):Point=>{const a=i*tau/12;return [sin(a)*.098,1.525+.016*cos(a),.008+cos(a)*.088]}),.042,{bones:['chest','neck'],sides:10,per:5,color:(t,a)=>paint(scarf,0x7e2a30,.5+.5*sin(a*2+t*30)),form:(t,a)=>1+.15*sin(a*3+t*44)})
  s.ball([.05,1.505,.1],[.035,.03,.026],{bones:'chest',color:0xc65048,detail:9})
  for(const q of [-1,1]) s.blade([.06+q*.02,1.52,-.09],[.12+q*.07,1.2+q*.04,-.74],.13,{bones:['scarf0','scarf1','scarf2'],face:[0,1,-.35],rows:14,bend:.04,point:.5,color:t=>paint(scarf,0x7a2530,smooth(t,.6,1)),flutter:t=>t*.045})
  // Kopf
  s.ball([0,1.74,.008],[.153,.168,.152],{bones:'head',color:flesh,detail:22,form:(x,y,z)=>1-.12*smooth(-y,.3,1)*(1-.4*Math.max(0,z))-.02*smooth(z,.75,1)})
  s.ball([0,1.632,.062],[.066,.044,.066],{bones:'head',color:flesh,detail:12})
  s.tube([[0,1.742,.152],[0,1.712,.168],[0,1.7,.164]],[.007,.0125,.0085],{bones:'head',sides:8,per:4,color:t=>paint(flesh,0xf2a27a,t)})
  s.tube([[-.03,1.662,.136],[-.014,1.6595,.1465],[0,1.659,.149],[.014,1.6595,.1465],[.03,1.662,.136]],[.0016,.0035,.004,.0035,.0016],{bones:'head',sides:6,per:4,color:0xa8433f})
  for(const q of [-1,1]) {
    s.ball([q*.152,1.73,-.005],[.017,.036,.024],{bones:'head',color:flesh,detail:8})
    s.ball([q*.062,1.737,.1335],[.0295,.0285,.021],{bones:'eyes',color:0xfff8ee,detail:12})
    s.ball([q*.06,1.735,.1435],[.0185,.0235,.0135],{bones:'eyes',color:(t)=>paint(0x3a1f18,0xc07a48,smooth(t,.35,.9)),glow:.18,detail:10})
    s.ball([q*.0595,1.737,.1515],[.0095,.0135,.0065],{bones:'eyes',color:0x140b10,detail:8})
    s.ball([q*.0595+.0065,1.747,.1565],[.0048,.0056,.003],{bones:'eyes',color:0xffffff,glow:.8,detail:6})
    s.tube([[q*.03,1.752,.1465],[q*.055,1.7675,.1505],[q*.084,1.759,.137],[q*.1,1.744,.118]],[.002,.0052,.0058,.0015],{bones:'eyes',sides:7,per:5,color:0x1c1220})
    s.tube([[q*.026,1.786,.153],[q*.058,1.7985,.1465],[q*.096,1.786,.121]],[.0035,.0062,.0018],{bones:'brows',sides:7,per:5,color:hair})
    // Die Narbe des zehnten Jahres
    if(q<0) s.tube([[-.074,1.722,.138],[-.084,1.69,.13],[-.08,1.66,.118]],[.0012,.0026,.001],{bones:'head',sides:5,per:4,color:0xd9745c})
    s.ball([q*.076,1.694,.122],[.022,.0085,.012],{bones:'head',color:0xff9c80,detail:7})
  }
  // Haar
  const mane=['hair0','hair1','hair2','hair3'] as const
  s.ball([0,1.782,-.028],[.17,.162,.158],{bones:'head',color:(t,a,x,y,z)=>paint(hair,0x3a2d4c,.55*smooth(sin(x*160+y*20),.2,1)),detail:20,form:(x,y,z)=>z>.52 && y<.42?.8:1})
  for(let i=0;i<18;i++) {
    // Seitenscheitel: Zur Mitte hin werden die Strähnen kürzer.
    const u=i/17*2-1,a=u*1.42,x=sin(a)*.158,z=cos(a)*.145+.012,white=i===12,l=smooth(Math.abs(u+.12),.02,.3)
    s.tube([[x*.25,1.945,-.02],[x*.72,1.925,z*.62],[x*1.02,1.852,z*.98],[x*1.13+.008*l,1.835-.045*l-.05*Math.abs(u),z*1.02],[x*1.16+.012*l,1.815-.07*l-.13*u*u,z*.99]],[.006,.024,.0225,.0145,.0012],{bones:'head',sides:8,per:5,wide:.7,color:t=>paint(white?streak:hair,white?0xffffff:0x43355a,.5*smooth(sin(t*9+i),.3,1))})
  }
  for(const q of [-1,1]) for(let j=0;j<3;j++) s.tube([[q*.1,1.9,.03],[q*(.158+j*.004),1.82,.07-j*.035],[q*(.17+j*.004),1.68,.075-j*.04],[q*(.162+j*.008),1.53-j*.02,.07-j*.03],[q*(.142+j*.012),1.38-j*.03,.075-j*.035]],[.008,.024,.021,.014,.0012],{bones:['head','head','neck'],sides:8,per:6,wide:.65,flutter:t=>t*t*.012,color:t=>paint(q>0 && j===0?streak:hair,q>0 && j===0?0xffffff:0x43355a,.4*sin(t*7+j)**2)})
  for(let i=0;i<34;i++) {
    const u=rng()*2-1,x=u*.13,d=.02+rng()*.06,l=.7+rng()*.34,white=i===4 || i===5
    s.tube([[x*.7,1.86-Math.abs(u)*.05,-.1],[x*1.08,1.7,-.155-d*.6],[x*1.15,1.45,-.2-d],[x*1.05,1.2,-.22-d],[x*.9+.02*sin(i),1.76-l,-.215-d*.6]],[.012,.031,.028,.02,.0012],{bones:mane,sides:7,per:5,wide:.6,flutter:t=>t*t*.02,color:t=>paint(white?streak:hair,white?0xffffff:0x3f3156,.6*smooth(sin(t*11+i*1.7),.2,1))})
  }
  s.tube([[-.05,1.62,-.225],[0,1.625,-.25],[.05,1.62,-.225]],.017,{bones:'hair1',sides:7,per:4,color:0x9a2636})
  // Fuchsmaske in zwei Hälften; sie überlappen, damit vor dem Bruch keine Naht zu sehen ist.
  const lid=(x:number,y:number)=>.03+.158*Math.sqrt(Math.max(0,1-(x/.166)**2-((y-1.742)/.186)**2))
  for(const q of [-1,1]) {
    const k=q<0?'maskA':'maskB'
    s.ball([0,1.742,.03],[.166,.186,.158],{bones:k,detail:26,color:(t,a,x,y,z)=>paint(shell,0xcfc0c4,.4*grain(x*30,y*30,z*30)+.35*fall(y,1.64,1.57)),
      form:(x,y,z)=>q*x>-.04+.07*sin(y*17)*q && z>.1?1-.13*smooth(-y,.25,1)+.03*smooth(y,.2,.5)*smooth(Math.abs(x),.2,.6):.18})
    s.ball([0,1.683,.172],[.056,.043,.083],{bones:k,detail:14,color:shell,form:(x,y,z)=>q*x>-.1?1-.25*smooth(z,.2,1)*smooth(y,-.2,.9):.1})
    const ear=q<0?'maskA':'maskE'
    s.tube([[q*.082,1.868,.085],[q*.108,1.945,.074],[q*.126,2.02,.058],[q*.13,2.075,.045]],[.047,.044,.024,.0015],{bones:ear,sides:14,per:6,wide:.55,color:shell})
    s.tube([[q*.093,1.893,.112],[q*.112,1.955,.098],[q*.125,2.012,.076]],[.018,.02,.0015],{bones:ear,sides:9,per:5,wide:.6,color:red})
    // Augenschlitz mit kaltem Glimmen dahinter
    const at=(x:number,y:number,o=.004):Point=>[q*x,y,lid(x,y)+o]
    s.tube([at(.03,1.727,.003),at(.062,1.743,.004),at(.096,1.766,.004),at(.123,1.79,.004)],[.0035,.0125,.0105,.0015],{bones:k,sides:9,per:6,color:0x0c0714})
    s.tube([at(.044,1.735,.011),at(.066,1.747,.0125),at(.09,1.762,.0115)],[.0012,.0042,.001],{bones:k,sides:6,per:5,color:0xf0a6ff,glow:3.4})
    s.tube([at(.026,1.714,.003),at(.066,1.722,.004),at(.112,1.75,.004),at(.146,1.79,.003)],[.0015,.0046,.0052,.0012],{bones:k,sides:7,per:6,color:red})
    s.tube([at(.052,1.672,.003),at(.092,1.668,.003),at(.13,1.688,.003)],[.0014,.0052,.0012],{bones:k,sides:7,per:5,color:red})
    s.tube([at(.06,1.652,.003),at(.09,1.645,.003),at(.115,1.655,.003)],[.0012,.004,.001],{bones:k,sides:7,per:5,color:red})
    s.tube([at(.034,1.816,.003),at(.048,1.834,.003),at(.05,1.855,.003)],[.004,.0062,.002],{bones:k,sides:7,per:4,color:0x1a1020})
    // Schnur und Glöckchen
    s.tube([[q*.15,1.735,.045],[q*.176,1.71,.02],[q*.18,1.62,.03],[q*.174,1.55,.05]],[.0055,.005,.0045,.004],{bones:k,sides:6,per:6,color:red,flutter:t=>t*t*.012})
    s.ball([q*.174,1.533,.051],[.0135,.0145,.0135],{bones:k,color:0xf0c668,detail:8,flutter:.012})
  }
  s.ball([0,1.697,.252],[.0165,.012,.0115],{bones:'maskA',color:0x140c1a,detail:9})
  // Der rote Strich
  s.tube([[0,1.912,lid(0,1.912)+.001],[0,1.87,lid(0,1.87)+.004],[0,1.81,lid(0,1.81)+.005],[0,1.752,lid(0,1.752)+.006],[0,1.728,.212]],[.0015,.0105,.0135,.0085,.002],{bones:'maskA',sides:9,per:7,color:red})
  // Risse ab Phase 2: dahinter leuchtet die Schuld.
  for(const path of [[[.012,1.9],[.03,1.862],[.022,1.83],[.052,1.8],[.046,1.775],[.078,1.742],[.07,1.71],[.095,1.682]],[[.052,1.8],[.088,1.812],[.112,1.8],[.136,1.812]],[[.078,1.742],[.112,1.728],[.146,1.734]],[[.046,1.775],[.016,1.758],[-.02,1.77],[-.042,1.752]]] as [number,number][][])
    s.tube(path.map(([x,y]):Point=>[x,y,lid(x,y)+.0045]),path.map((_,i)=>i===0 || i===path.length-1?.0008:.0036),{bones:'crack',sides:5,per:3,color:0xf3b0ff,glow:2.2})
  // Schwertscheide an der linken Hüfte
  s.tube([[.17,.99,.13],[.215,.965,-.32],[.27,.9,-.8],[.325,.8,-1.28]],[.026,.0255,.0245,.018],{bones:'saya',sides:12,per:7,wide:.62,color:(t,a)=>paint(0x120c1c,0x5c2f8a,.6*smooth(sin(t*60),.86,1))})
  for(const z of [.12,-.08]) s.tube([[.172-z*.1,.992+z*.05,z+.012],[.172-z*.1,.992+z*.05,z-.012]],.03,{bones:'saya',sides:12,per:1,wide:.68,color:gold})
  for(let i=0;i<3;i++) s.blade([.2,.97,-.06-i*.02],[.23+i*.02,.7-i*.04,-.14-i*.03],.026,{bones:'saya',face:[1,0,0],color:t=>paint(0x8a1f33,0xd2574c,t),flutter:t=>t*.03,rows:6})
  // Odachi: Griff um den Knochen `sword`, Klinge nach +z, Schneide nach −y
  const X=-.24,Y=.91,Z=.02,sword=(x:number,y:number,z:number):Point=>[X+x,Y+y,Z+z]
  s.tube([sword(0,-.012,-.4),sword(0,-.004,-.18),sword(0,0,.1)],[.0155,.0165,.0165],{bones:'sword',sides:10,per:12,wide:.8,color:(t,a)=>paint(0x4a1838,0xe6d9c4,smooth(sin(t*58+a*2)*sin(t*58-a*2),.1,.4)),form:(t,a)=>1+.06*sin(t*116)})
  s.ball(sword(0,-.013,-.41),[.018,.02,.016],{bones:'sword',color:gold,detail:9})
  for(let i=0;i<3;i++) s.blade(sword(0,-.02,-.415),sword(.02*(i-1),-.2-.05*i,-.46-.03*i),.022,{bones:'sword',face:[1,0,0],color:t=>paint(violet,0x5a1f8a,t),glow:.4,flutter:t=>t*.03,rows:6})
  // Stichblatt als Blüte, darin der Splitter
  s.ball(sword(0,0,.112),[.052,.058,.009],{bones:'sword',color:(t,a)=>paint(gold,0x5a3a22,.4+.4*sin(a*5)),detail:14,form:(x,y)=>1+.16*cos(Math.atan2(y,x)*5)})
  s.shard(sword(0,.052,.085),sword(0,.082,.215),.0175,{bones:'sword',color:0xbfffe6,glow:3,sides:6,waist:.4})
  s.tube([sword(0,0,.118),sword(0,.001,.152)],[.0165,.0145],{bones:'sword',sides:10,per:2,wide:.5,color:gold})
  s.tube([sword(0,0,.13),sword(0,.004,.5),sword(0,.026,.95),sword(0,.07,1.42),sword(0,.112,1.62)],[.0215,.0215,.0205,.0185,.0012],{bones:'sword',sides:14,per:12,wide:.17,
    color:(t,a,x,y,z)=>{const edge=-cos(a),wave=.12+.16*sin(t*46);return edge>wave?paint(0xf6f9ff,steel,.3):paint(0x6d7590,0x39405a,smooth(-edge,.3,1))},glow:(t,a)=>-cos(a)>.55?.3:.05})
  const rig=s.rig(parent,skin({scale:1.1,relief:.01,rim:0xe0a8ff,rimPower:2.4,gloss:.045,shine:38,contrast:.28}))
  // Die Klinge ohne Schatten.
  rig.mesh.castShadow=false
  return rig
}

const guard={sx:-.02,sy:-.2,sz:.33,yaw:.12,pitch:-.5,roll:0,two:1}
const still={drop:.06,lean:0,bend:0,twist:0,tilt:0,nod:0,look:0,lunge:0,dash:0,kneel:0,recoil:0,blow:0,hip:0,crack:0,broken:0,cloak:1,brow:0,shut:0,...guard}
type Posture=Partial<typeof still>
/** Lässig geführt: Die lange Klinge schleift neben ihr. */
const carry:Posture={sx:-.2,sy:-.33,sz:.06,yaw:-.5,pitch:.42,roll:.3,two:0,twist:-.12}
const sheath:Posture={sx:.07,sy:-.33,sz:.2,yaw:2.98,pitch:.13,roll:0,two:0,hip:1,twist:.42,bend:.12}
/** Ausholen und Durchziehen je Schnitt. Rolle dreht die Schneide in Schlagrichtung. */
const cuts:readonly {wind:Posture,hit:Posture}[]=[
  {wind:{sx:-.18,sy:-.02,sz:.1,yaw:-2.35,pitch:-.12,roll:PI/2,twist:-.75,bend:0,two:1},hit:{sx:.12,sy:-.16,sz:.35,yaw:1.95,pitch:.1,roll:PI/2,twist:.72,bend:.1}},
  {wind:{sx:.16,sy:.02,sz:.12,yaw:2.3,pitch:-.3,roll:-PI/2,twist:.75,bend:0,two:1},hit:{sx:-.14,sy:-.2,sz:.35,yaw:-2,pitch:.16,roll:-PI/2,twist:-.72,bend:.12}},
  {wind:{sx:-.02,sy:.3,sz:.1,yaw:0,pitch:-2.45,roll:0,twist:0,bend:-.2,two:1},hit:{sx:0,sy:-.3,sz:.4,yaw:0,pitch:.5,roll:0,twist:0,bend:.4}},
  {wind:{sx:-.17,sy:-.36,sz:.02,yaw:-2.5,pitch:.42,roll:2.2,twist:-.8,bend:.25,two:1},hit:{sx:.08,sy:.12,sz:.32,yaw:1.4,pitch:-1,roll:2.2,twist:.6,bend:-.15}}
]

function kagerouBody(parent:T.Object3D,ground:number,land:(x:number,z:number,speed:number)=>void) {
  const rig=kagerouModel(parent),{root}=rig,pose=rein(still)
  const steps=walker([{name:'R',x:-.12,z:.2,group:0},{name:'L',x:.15,z:-.22,group:1}],{stride:.55,lift:.13,time:.17,land})
  const foot=new T.Vector3(),free=new T.Vector3(),inverse=new T.Matrix4(),before=new T.Vector3()
  const hold=new T.Vector3(),dir=new T.Vector3(),q=new T.Quaternion(),q2=new T.Quaternion(),euler=new T.Euler(0,0,0,'YXZ')
  const sway=[0,0,0]
  let yaw=0,breath=0,last=0,speed=0,forward=0,twirl=0
  root.position.y=ground
  return {rig,root,pose,steps,
    get yaw(){return yaw},set yaw(v:number){yaw=v},
    update(dt:number) {
      pose.update(dt)
      breath+=dt
      const v=pose.v,air=sin(breath*1.7),slow=sin(breath*.7)
      root.rotation.y=yaw
      if(dt>0) {
        dir.copy(root.position).sub(before)
        const raw=Math.min(24,dir.length()/dt),ahead=raw>.01?(dir.x*sin(yaw)+dir.z*cos(yaw))/dt:0
        speed=mix(speed,raw,1-Math.exp(-dt*9))
        forward=mix(forward,clamp(ahead,-10,16),1-Math.exp(-dt*7))
        twirl=mix(twirl,clamp(turn(last,yaw)/dt,-9,9),1-Math.exp(-dt*8))
      }
      before.copy(root.position);last=yaw
      if(speed>9) steps.reset()
      steps.update(root.position,yaw,dt)
      rig.reset()
      const hips=rig.get('hips')
      hips.position.y+=-v.drop-v.lunge*.17-v.kneel*.5-v.dash*.16+air*.006*(1-v.kneel)
      hips.position.z+=v.lunge*.12-v.recoil*.12
      hips.rotation.set(v.lean+v.dash*.55+clamp(forward*.022,-.12,.2)-v.recoil*.16,v.twist*.3,v.tilt*.5,'YXZ')
      rig.get('spine').rotation.set(v.bend*.45+v.dash*.2-v.recoil*.2+air*.008,v.twist*.3,v.tilt*.3)
      rig.get('chest').rotation.set(v.bend*.55+air*.016-v.recoil*.22,v.twist*.4,v.tilt*.2)
      // Der Blick bleibt beim Gegner, was der Körper auch tut.
      rig.get('neck').rotation.set(-(v.bend+v.lean+v.dash*.75)*.4+v.nod*.4,-v.twist*.42+v.look*.5,0)
      rig.get('head').rotation.set(-(v.bend+v.lean+v.dash*.75)*.42+v.nod*.6+v.recoil*.3-air*.01,-v.twist*.42+v.look*.5,slow*.02-v.tilt*.5,'YXZ')
      const blink=Math.exp(-900*sin(breath*.55+.4)**2)
      rig.get('eyes').scale.y=Math.max(.08,1-Math.max(blink,v.shut))
      rig.get('brows').position.y+=.004*v.brow
      rig.get('brows').rotation.x=-.05*v.brow
      const wind=Math.min(1,speed/9)*Math.sign(forward||1),wave=.35+Math.abs(wind)+v.blow
      for(let i=0;i<3;i++) sway[i]=mix(sway[i],i?sway[i-1]:clamp(-twirl*.09-v.twist*.12,-.7,.7),1-Math.exp(-dt*(11-i*2.6)))
      for(let c=0;c<3;c++) for(let i=0;i<3;i++) rig.get(`cape${c}${i}`).rotation.set(
        (i?.13:.06)+.42*wind+v.blow*(i?.24:.5)-v.bend*(i?0:.7)-v.kneel*(i===2?-.5:.05)+.07*wave*sin(breath*3.1-i*1.1+c*.9),0,sway[i]*.8+(c-1)*(.05*v.blow+.02)+.045*wave*sin(breath*2.3-i*.9+c*1.7))
      rig.get('cloak').scale.setScalar(Math.max(.001,v.cloak))
      for(let i=0;i<4;i++) rig.get(`hair${i}`).rotation.set((i?.06:.02)+.3*wind+.2*v.blow-(i?0:v.bend*.8+v.nod*.5)+.05*wave*sin(breath*2.7-i),0,sway[Math.min(2,i)]*.6+.04*wave*sin(breath*1.9-i*.8))
      for(let i=0;i<3;i++) rig.get(`scarf${i}`).rotation.set(.16*wind+.12*v.blow-.25*(1-Math.min(1,wave))+.12*wave*sin(breath*3.7-i*1.3),sway[i]*1.1+.1*sin(breath*2.2-i),0)
      rig.get('crack').scale.setScalar(v.crack>.5 && v.broken<.01?1:.001)
      rig.get('maskE').scale.setScalar(v.crack>.5?.001:1)
      for(const [k,f] of [['maskA',-1],['maskB',1]] as const) {
        const m=rig.get(k),b=v.broken
        m.position.x+=f*b*.75;m.position.y+=.35*b*(1-b)*4*.5-1.5*b*b;m.position.z+=b*.65
        m.rotation.set(b*7,f*b*4,f*b*5)
        m.scale.setScalar(b>.97?.001:1)
      }
      root.updateMatrixWorld(true)
      inverse.copy(root.matrixWorld).invert()
      steps.feet.forEach((f,i)=>{
        foot.copy(f.at).applyMatrix4(inverse)
        const right=i===0,k=right?'R':'L',x=right?-1:1
        if(v.lunge>.001) {free.set(x*.14,0,right?.62:-.62);foot.lerp(free,v.lunge)}
        if(v.kneel>.001) {free.set(x*.13,right?0:.03,right?.36:-.42);foot.lerp(free,v.kneel)}
        if(v.dash>.001) {free.set(x*.1,right?.24:.2,right?.42:-.72);foot.lerp(free,v.dash)}
        foot.y+=.09
        rig.reach(`legU${k}`,`legF${k}`,`foot${k}`,foot,[x*.12,0,1],right?v.dash*.3:.9*Math.max(v.lunge*.5,v.kneel,v.dash))
      })
      // Griff im Raum des Brustkorbs: Dreht sich der Leib, schwingt die Klinge mit.
      const chest=rig.get('chest')
      rig.model(chest,hold,q)
      free.set(v.sx,v.sy+.006*air,v.sz-v.recoil*.1).applyQuaternion(q)
      hold.add(free)
      q.multiply(q2.setFromEuler(euler.set(v.pitch-v.recoil*.5+.012*air,v.yaw,v.roll)))
      rig.reach('armUR','armFR','handR',hold,[-.75,-.5,-.45])
      rig.orient(rig.get('handR'),q)
      dir.set(0,-.005,-.24).applyQuaternion(q)
      rig.model(rig.get('handR'),hold,q2)
      dir.add(hold)
      // Freie Hand: locker neben der Hüfte oder an der Scheide
      foot.set(mix(.3,.19,v.hip)+.01*slow,-.44+v.hip*.12,mix(.06,.13,v.hip))
      rig.model(chest,free,q2)
      foot.applyQuaternion(q2).add(free).lerp(dir,clamp(v.two,0,1))
      rig.reach('armUL','armFL','handL',foot,[.75,-.5,-.45],.2)
      if(v.two>.5) rig.orient(rig.get('handL'),q)
      rig.hide.flash.value=Math.max(0,rig.hide.flash.value-dt*5.5)
    }}
}

/** Schattenklone: zwei gebackene Haltungen (ausgeholt, durchgezogen), je ein Zeichenvorgang. */
const crowd=5
type Ghost={x:number,z:number,yaw:number,glow:number,want:number,cut:boolean,slide:number}
function shades(scene:T.Scene,body:ReturnType<typeof kagerouBody>,ground:number) {
  const {rig,root,pose}=body,home=root.position.clone(),mesh=rig.mesh
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:true,fog:false,side:T.DoubleSide})
  const rim=dot(normalWorld,cameraPosition.sub(positionWorld).normalize()).abs().oneMinus(),fade=attribute<'float'>('fade','float')
  const smoke=sample(positionWorld.xy.mul(.55).add(vec2(clock.mul(.05),clock.mul(-.22)))).g
  m.colorNode=blend(vec3(.025,.008,.05),vec3(1.5,.35,2.1),rim.pow(1.8)).mul(smoke.mul(.9).add(.55))
  m.opacityNode=smoothstep(.25,.75,fade.mul(1.5).sub(smoke.mul(.5))).mul(rim.mul(.55).add(.5))
  const pen=new T.Object3D(),poses=[{...cuts[2].wind,lunge:.35,drop:.1},{...cuts[2].hit,lunge:1}].map(goal=>{
    root.position.set(0,0,0)
    body.yaw=0
    pose.set({...still,...goal})
    body.steps.reset()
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
    const fades=new T.InstancedBufferAttribute(new Float32Array(crowd),1).setUsage(T.DynamicDrawUsage)
    g.setAttribute('fade',fades)
    const cast=new T.InstancedMesh(g,m,crowd)
    cast.instanceMatrix.setUsage(T.DynamicDrawUsage)
    cast.frustumCulled=cast.visible=false
    cast.renderOrder=2
    scene.add(cast)
    return {cast,fades}
  })
  pose.set(still)
  root.position.copy(home)
  body.steps.reset()
  const seen=[0,0],list:Ghost[]=Array.from({length:crowd},()=>({x:0,z:0,yaw:0,glow:0,want:0,cut:false,slide:0}))
  return {list,
    show(i:number,x:number,z:number,yaw:number,cut=false,glow=1) {Object.assign(list[i],{x,z,yaw,cut,want:1,glow:glow,slide:0})},
    strike(i:number) {list[i].cut=true;list[i].slide=1},
    fade(i:number) {list[i].want=0},
    clear() {for(const g of list) g.want=0},
    update(dt:number) {
      seen[0]=seen[1]=0
      list.forEach(g=>{
        g.glow=mix(g.glow,g.want,1-Math.exp(-dt*(g.want?12:6)))
        if(!g.want && g.glow<.02) g.glow=0
        if(g.slide>0) {
          const step=Math.min(g.slide,dt*7)
          g.slide-=step
          g.x+=sin(g.yaw)*step*1.8;g.z+=cos(g.yaw)*step*1.8
        }
        pen.position.set(g.x,ground,g.z)
        pen.rotation.y=g.yaw
        if(!g.glow) return
        const k=Number(g.cut),p=poses[k],n=seen[k]++
        pen.updateMatrix()
        p.cast.setMatrixAt(n,pen.matrix)
        p.fades.setX(n,g.glow)
      })
      poses.forEach((p,k)=>{
        p.cast.visible=seen[k]>0
        p.cast.count=seen[k]
        if(seen[k]) p.cast.instanceMatrix.needsUpdate=p.fades.needsUpdate=true
      })
    },
    dispose() {
      for(const p of poses) {scene.remove(p.cast);p.cast.geometry.dispose();p.cast.dispose()}
      m.dispose()
    }}
}

const spare=new T.Vector3()
/** Die Spur der Klinge: ein Band aus den letzten Lagen von Schneide und Spitze. */
function ribbon(scene:T.Scene,rig:Rig) {
  const n=72,sub=4,place=new Float32Array(n*6),power=new Float32Array(n*2),index:number[]=[]
  for(let i=0;i<n-1;i++) {const a=i*2;index.push(a,a+1,a+2,a+1,a+3,a+2)}
  const g=new T.BufferGeometry(),where=new T.BufferAttribute(place,3).setUsage(T.DynamicDrawUsage),shine=new T.BufferAttribute(power,1).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',where);g.setAttribute('shine',shine);g.setIndex(index)
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false,side:T.DoubleSide,blending:T.AdditiveBlending})
  const p=attribute<'float'>('shine','float')
  m.colorNode=blend(vec3(.5,.08,1),vec3(2.4,1.7,2.8),p.pow(2.2)).mul(p)
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=3
  scene.add(mesh)
  const tip=new T.Vector3(),base=new T.Vector3(),oldTip=new T.Vector3(),oldBase=new T.Vector3(),mid=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  const ages=new Float32Array(n).fill(9),amount=new Float32Array(n)
  let on=0,fresh=true
  const arc=(from:T.Vector3,to:T.Vector3,u:number,out:T.Vector3)=>{
    // Auf dem Bogen um den Leib bleiben, statt die Sehne zu nehmen
    a.copy(from).sub(mid);b.copy(to).sub(mid)
    const l=mix(a.length(),b.length(),u)
    return out.lerpVectors(a,b,u).setLength(l||.001).add(mid)
  }
  return {
    cut(seconds=.2) {on=seconds;if(!mesh.visible) fresh=true},
    clear() {on=0;ages.fill(9);mesh.visible=false},
    update(dt:number) {
      if(dt<=0) return
      rig.at('sword',tip,0,.112,reach);rig.at('sword',base,0,.02,.62);rig.at('chest',mid)
      if(fresh) {oldTip.copy(tip);oldBase.copy(base)}
      let any=false
      const far=oldTip.distanceTo(tip)
      if(far>4.5) {oldTip.copy(tip);oldBase.copy(base)}
      const push=on>0 && far>.05
      if(push) {
        place.copyWithin(sub*6,0);ages.copyWithin(sub,0);amount.copyWithin(sub,0)
        for(let k=0;k<sub;k++) {
          const u=1-k/sub
          arc(oldTip,tip,u,spare).toArray(place,k*6)
          arc(oldBase,base,u,spare).toArray(place,k*6+3)
          ages[k]=(1-u)*dt
          amount[k]=clamp(far*1.6,.2,1)
        }
      }
      for(let i=0;i<n;i++) {
        if(!push || i>=sub) ages[i]+=dt
        const s=Math.max(0,1-ages[i]/.3)*amount[i]
        power[i*2]=s;power[i*2+1]=s*.12
        if(s>0) any=true
      }
      on-=dt;fresh=false
      oldTip.copy(tip);oldBase.copy(base)
      mesh.visible=any
      if(any) where.needsUpdate=shine.needsUpdate=true
    },
    dispose() {scene.remove(mesh);g.dispose();m.dispose()}}
}

const lines={
  wake:'Zwei Schritte nach links. Mehr Rat hab ich nicht.',
  reply:'Ich bleib, wo ich bin.',
  crack:'Ich habe das Herz zerbrochen. Frag nicht, für wen.',
  heard:'Diese Stimme. Woher kenne ich deine Stimme?',
  face:'Du hältst die Klinge zu fest.',
  never:'Du hast sie mir nie gezeigt.',
  better:'Besser. Jetzt die Schulter tief.',
  fell:'Es reicht. Komm nach Hause.',
  sorry:'Zehn Jahre lang habe ich mir Sätze zurechtgelegt. Sie sind alle weg.',
  hello:'Dann fang mit Hallo an.',
  hi:'Hallo, Nami.'
}

export const create:BossFactory=(c:BossContext):Boss=>{
  const {arena,hazards:h,sparks,player,view}=c
  const land=(x:number,z:number,speed:number)=>{
    if(speed>1.2) sparks.burst('dust',x,arena.y+.05,z,1,{color:0x5a4a6c,blend:0x8d7fa0,radius:.1,speed:.6,up:.4,size:.5,life:.6,gravity:0})
  }
  const body=kagerouBody(c.scene,arena.y,land),{rig,root,pose}=body,hide=rig.hide,pos=root.position
  pos.set(arena.x,arena.y,arena.z)
  const ghosts=shades(c.scene,body,arena.y),blade=ribbon(c.scene,rig)
  const at=new T.Vector3(),w=new T.Vector3(),site={x:arena.x,y:arena.y,z:arena.z}
  const camera=film(site)
  let open=0,veil=0,haste=9,side=1,cue=0,heading=0,parries=0,deflect=0,answered=false,spoke=false,pace=0,drift=0
  /** Restzeit des Rückstoßes nach einer Parade. */
  let jolt=0,retreat=0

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
  function slip(yaw:number,speed:number,dt:number) {
    pos.x+=sin(yaw)*speed*dt
    pos.z+=cos(yaw)*speed*dt
    inside(pos,19.5)
  }
  const away=()=>Math.hypot(player.x-pos.x,player.z-pos.z)
  const petals=(x:number,y:number,z:number,n:number,speed=3)=>
    sparks.burst('leaf',x,y,z,n,{color:pink,blend:0x7a2fb0,speed,up:1.2,size:.16,life:2.2,gravity:1.1,drag:1.6,radius:.4})
  function smoke(x:number,z:number,n=12) {
    sparks.burst('dust',x,arena.y+.9,z,n,{color:0x1c1030,blend:0x6a2f9a,radius:.35,speed:1.6,up:.9,size:1.15,life:.7,gravity:-.4})
    sparks.burst('shard',x,arena.y+1,z,n>>1,{color:violet,blend:pink,radius:.3,speed:4.5,up:1,size:.2,life:.45,gravity:0})
  }
  /** Im Schatten verschwinden und auftauchen. */
  function vanish(on:boolean,speed=9) {
    veil=on?1.02:0
    haste=speed
    smoke(pos.x,pos.z)
  }
  /** Eine Parade nimmt ihr mehr als jeder Treffer. */
  const met=(part:number)=>(r:string)=>{
    if(r!=='parry') return
    parries++
    pose.to({recoil:1},.05)
    jolt=.22
    duelist.shake(part)
    c.slow(.25,.14)
    rig.at('sword',at,0,0,.8)
    sparks.burst('shard',at.x,at.y,at.z,16,{color:0xffe9b0,blend:pink,speed:9,up:2,size:.26,life:.4})
    if(view.phase>2 && !spoke) {spoke=true;c.say(lines.better,'Akane')}
  }

  /** Ein Schnitt: ausholen, zutreten, durchziehen. Der Bogen am Boden zeigt genau die Reichweite. */
  function* cut(kind:number,delay:number,o:{damage:number,name?:string,radius?:number,spread?:number,step?:number,rate?:number}) {
    const {wind,hit}=cuts[kind],yawRate=o.rate??7
    if(o.name) duelist.tell(o.name,delay)
    pose.to({...wind,lunge:.15,drop:.12,look:0,hip:0},delay*.55,ease.out)
    yield* wait(delay*.45,(u,dt)=>{face(angleTo(pos,player),yawRate,dt);const d=away();if(d>2.6) slip(body.yaw,Math.min(o.step??6,(d-2.2)*5),dt)})
    const yaw=body.yaw,narrow=kind===2
    if(narrow) h.line(pos.x,pos.z,yaw,(o.radius??4.6)+1.2,1.9,{delay:delay*.55,hold:.1,damage:o.damage,push:5,color:violet,quiet:true,touched:met(.15)})
    else h.cone(pos.x,pos.z,yaw,o.radius??4.6,o.spread??1.05,{delay:delay*.55,hold:.1,damage:o.damage,push:5,color:violet,quiet:true,touched:met(.15)})
    yield* wait(Math.max(.02,delay*.55-.1))
    blade.cut(.2)
    pose.to({...hit,lunge:.85,drop:.1},.13,ease.out)
    yield* wait(.1,(u,dt)=>{if(away()>1.7) slip(yaw,8,dt)})
    rig.at('sword',at,0,0,1.2)
    petals(at.x,at.y,at.z,3)
    sparks.burst('dust',pos.x+sin(yaw)*1.6,arena.y+.1,pos.z+cos(yaw)*1.6,3,{color:0x6a5a7c,speed:2.4,up:.8,size:.7,life:.6,gravity:0,dir:w.set(sin(yaw)*3,0,cos(yaw)*3)})
  }
  function* recover(seconds:number,posture:Posture=carry):Play {
    pose.to({...posture,lunge:.2,drop:.1,bend:.1,nod:.06,tilt:0},Math.min(.45,seconds*.6))
    open=seconds
    yield* wait(seconds)
    open=0
    pose.to({lunge:0,bend:0,nod:0,drop:.06},.25)
  }

  // ---------------------------------------------------------------- Angriffe
  /** Die Grundfolge. Jede Phase hängt einen Schnitt an und zieht den Takt an. */
  function* chain():Play {
    const beat=[[.8,.5,.72],[.72,.42,.42,.78],[.62,.36,.36,.62,.34]][view.phase-1],start=Math.random()<.5?0:1
    for(const [i,delay] of beat.entries()) {
      const end=i===beat.length-1
      yield* cut(end && view.phase<3?2:(i+start)%2===0?(i===2?3:0):1,delay,{damage:end?16:11,name:i?undefined:['Dreierschnitt','Viererschnitt','Fünferschnitt'][view.phase-1]})
      yield* wait(.05)
    }
    yield* recover([1.2,1,.85][view.phase-1])
  }
  /** Sie hebt die Klinge und wartet, bis Nami zu früh pariert. Erst das Aufblitzen zählt. */
  function* late():Play {
    const holdOn=.75+Math.random()*.75
    duelist.tell('Verzögerter Schnitt',holdOn+.55)
    pose.to({...cuts[2].wind,lunge:.3,drop:.14,nod:-.05,blow:.25},.45,ease.out)
    yield* wait(holdOn,(u,dt)=>{face(angleTo(pos,player),4,dt);if(away()>3.2) slip(body.yaw,2.6,dt);pose.v.tilt=.02*sin(u*40)})
    // Das Zeichen
    rig.at('sword',at,0,.08,1.45)
    sparks.burst('glow',at.x,at.y,at.z,3,{color:0xffffff,blend:violet,speed:.1,size:1.5,life:.3,shine:3})
    sparks.burst('shard',at.x,at.y,at.z,8,{color:0xffffff,speed:3,size:.2,life:.3,gravity:0})
    const yaw=body.yaw
    h.line(pos.x,pos.z,yaw,11,2.2,{delay:.5,hold:.12,damage:24,push:9,color:0xffd6ff,quiet:true,touched:met(.3),struck:()=>{
      stage.shake=Math.max(stage.shake,.22)
      for(let i=0;i<9;i++) {
        sparks.burst('shard',pos.x+sin(yaw)*(1.4+i),arena.y+.1,pos.z+cos(yaw)*(1.4+i),3,{color:violet,blend:0xffffff,speed:1.4,up:5,size:.34,life:.5,gravity:9})
        petals(pos.x+sin(yaw)*(1.4+i),arena.y+.4,pos.z+cos(yaw)*(1.4+i),1)
      }
    }})
    yield* wait(.41)
    blade.cut(.2)
    pose.to({...cuts[2].hit,lunge:1,tilt:0,blow:0},.12,ease.out)
    yield* wait(.12)
    yield* recover(1.35,{...cuts[2].hit,two:1})
  }
  /** Weg, und schon hinter Nami. */
  function* behind():Play {
    const n=view.phase
    duelist.tell('Schattenschritt',.95)
    pose.to({...carry,drop:.2,bend:.25,blow:.5},.22)
    yield* wait(.3,(u,dt)=>face(angleTo(pos,player),6,dt))
    for(let i=0;i<n;i++) {
      const yaw=angleTo(pos,player)+(i?(Math.random()-.5)*1.4:0)
      ghosts.show(0,pos.x,pos.z,body.yaw,false,.8)
      ghosts.fade(0)
      vanish(true,14)
      yield* wait(.2)
      // Der Rauch verrät die Stelle, bevor sie da ist.
      at.set(player.x+sin(yaw)*2.5,arena.y,player.z+cos(yaw)*2.5)
      inside(at,19.5)
      smoke(at.x,at.z,10)
      const gx=at.x,gz=at.z
      yield* wait(.12)
      pos.set(gx,arena.y,gz)
      body.yaw=angleTo(pos,player)
      body.steps.reset()
      pose.set({...cuts[i%2].wind,lunge:.1,drop:.16,blow:.3})
      vanish(false,14)
      if(i) duelist.tell('Schattenschritt',.5)
      yield* cut(i%2,i?.5:.6,{damage:15,step:4,rate:3.4,spread:1.15})
      yield* wait(i<n-1?.16:.02)
    }
    pose.to({blow:0},.4)
    yield* recover([1.25,1.05,.9][view.phase-1])
  }
  const lay=(x:number,z:number,yaw:number,back:number,on:number)=>{
    // Bahn durch einen Punkt, von Rand zu Rand
    at.set(x,0,z)
    inside(at,16)
    const ux=sin(yaw),uz=cos(yaw),px=at.x-arena.x,pz=at.z-arena.z,b=px*ux+pz*uz,k=Math.sqrt(Math.max(1,19.5*19.5-(px*px+pz*pz)+b*b))
    const from=Math.max(-back,-b-k),to=Math.min(on,-b+k)
    track.x=at.x+ux*from;track.z=at.z+uz*from;track.yaw=yaw;track.len=to-from
  }
  const track={x:0,z:0,yaw:0,len:0}
  function* through(time:number):Play {
    const {x,z,yaw,len}=track
    body.yaw=yaw
    blade.cut(time+.14)
    pose.to({sx:-.16,sy:-.12,sz:.34,yaw:-1.7,pitch:.05,roll:-PI/2,two:0,hip:0,twist:-.6,dash:1,bend:.1,kneel:0,lunge:0},time*.75,ease.out)
    yield* wait(time,u=>{
      const d=len*ease.soft(u)
      pos.x=x+sin(yaw)*d;pos.z=z+cos(yaw)*d
      sparks.burst('shard',pos.x,arena.y+1.1,pos.z,2,{color:violet,blend:0xffffff,speed:1.5,size:.3,life:.4,gravity:0,dir:w.set(-sin(yaw)*4,0,-cos(yaw)*4)})
      petals(pos.x,arena.y+1,pos.z,1,1.5)
    })
    pose.to({dash:0,lunge:.9,drop:.16},.12)
  }
  /** Iai: ein Zug aus der Scheide über den ganzen Platz. */
  function* iai():Play {
    const delay=view.phase>1?1.1:1.35
    duelist.tell('Iai · Leerer Mond',delay+.1)
    pose.to({...sheath,drop:.24,lunge:.55,nod:.1,look:-.1},.4,ease.out)
    stage.mood.dark=.45
    yield* wait(delay*.55,(u,dt)=>{face(angleTo(pos,player),5,dt);if(Math.random()<.35) sparks.burst('glow',pos.x+(Math.random()-.5)*2.4,arena.y+.2+Math.random()*2,pos.z+(Math.random()-.5)*2.4,1,{color:violet,speed:.2,size:.35,life:.5})})
    lay(pos.x,pos.z,angleTo(pos,player),0,40)
    track.x=pos.x;track.z=pos.z
    const {x,z,yaw,len}=track
    h.line(x,z,yaw,len+7,2.5,{delay:delay*.45+.1,hold:.16,damage:22,push:8,color:0xffd6ff,quiet:true,touched:met(.34)})
    yield* wait(delay*.45,(u,dt)=>{hide.heat.value=1+u*1.6;face(yaw,9,dt)})
    yield* through(.2)
    stage.shake=Math.max(stage.shake,.2)
    // Erst wenn die Klinge ruht, öffnet sich der Schnitt.
    yield* wait(.25)
    pose.to({...sheath,drop:.12,lunge:.2,nod:.12},.55)
    open=[2,1.7,1.5][view.phase-1]
    yield* wait(.5)
    hide.heat.value=1
    stage.mood.dark=.2
    for(let i=0;i<len;i+=1.5) sparks.burst('shard',x+sin(yaw)*i,arena.y+.2,z+cos(yaw)*i,3,{color:0xffffff,blend:violet,speed:1.6,up:5,size:.3,life:.6,gravity:7})
    if(view.phase>2) for(const q of [-1,1]) h.line(x+sin(yaw)*len*.5-sin(yaw+q*.7)*10,z+cos(yaw)*len*.5-cos(yaw+q*.7)*10,yaw+q*.7,20,1.6,{delay:.75,damage:14,color:violet,touched:met(.12)})
    yield* wait(open-.5)
    open=0
    pose.to({...guard,hip:0,lunge:0,drop:.06,nod:0,look:0,twist:0,bend:0},.35)
    yield* wait(.25)
  }
  /** Schnitte, die fliegen. Pariert kehren sie zurück. */
  function* crescents():Play {
    const n=[2,3,4][view.phase-1]
    duelist.tell('Fliegende Schnitte',.75)
    for(let i=0;i<n;i++) {
      const k=i%2,delay=i?.42:.75
      pose.to({...cuts[k].wind,lunge:.2,drop:.1},delay*.6,ease.out)
      yield* wait(delay-.08,(u,dt)=>{face(angleTo(pos,player),6,dt);if(away()<6) slip(body.yaw+PI,2.2,dt)})
      blade.cut(.2)
      pose.to({...cuts[k].hit,lunge:.6},.13,ease.out)
      yield* wait(.06)
      const spread=view.phase>1?[-.2,0,.2]:[-.09,.09]
      for(const o of spread) {
        const yaw=angleTo(pos,player)+o
        at.set(pos.x+sin(yaw)*1.4,arena.y+1.15,pos.z+cos(yaw)*1.4)
        h.shot(at,w.set(sin(yaw)*16,-.1,cos(yaw)*16),.24,1.7,{delay:0,damage:9,color:o?violet:0xffc6ff},.12)
      }
      yield* wait(.1)
    }
    yield* recover(.8)
  }
  /** Vier Schatten, ein Takt. Der letzte ist sie selbst. */
  function* clones():Play {
    const n=view.phase>2?4:3,start=Math.random()*tau,gap=view.phase>2?.46:.56,way=Math.random()<.5?-1:1
    duelist.tell('Schattenreigen',1.2)
    pose.to({...cuts[2].wind,drop:.15,blow:.5},.3)
    yield* wait(.28)
    vanish(true,12)
    yield* wait(.3)
    const x=player.x,z=player.z
    for(let i=0;i<=n;i++) {
      const a=start+way*i*tau/(n+1)
      at.set(x+sin(a)*4.6,0,z+cos(a)*4.6)
      inside(at,20)
      const yaw=Math.atan2(x-at.x,z-at.z)
      if(i<n) {
        ghosts.show(i,at.x,at.z,yaw,false,.1)
        smoke(at.x,at.z,5)
      } else {
        pos.set(at.x,arena.y,at.z)
        body.yaw=yaw
        body.steps.reset()
        pose.set({...cuts[2].wind,lunge:.35,drop:.1,blow:.4})
        vanish(false,8)
      }
      yield* wait(.09)
    }
    const lead=.7
    for(let i=0;i<=n;i++) {
      const g=ghosts.list[Math.min(i,n-1)],mine=i===n
      if(mine) body.yaw=angleTo(pos,player)
      const gx=mine?pos.x:g.x,gz=mine?pos.z:g.z,yaw=angleTo({x:gx,z:gz},player)
      if(!mine) g.yaw=yaw
      h.line(gx,gz,yaw,7.6,2,{delay:lead,hold:.1,damage:mine?17:11,push:4,color:mine?0xffd6ff:violet,quiet:true,touched:met(mine?.26:.09),struck:()=>{
        if(!mine) {ghosts.strike(i);smoke(gx+sin(yaw)*2,gz+cos(yaw)*2,4)}
        sparks.burst('shard',gx+sin(yaw)*2.6,arena.y+.9,gz+cos(yaw)*2.6,8,{color:violet,blend:0xffffff,speed:3,size:.28,life:.35,gravity:0,dir:w.set(sin(yaw)*7,-1,cos(yaw)*7)})
      }})
      if(!mine) yield* wait(gap)
      if(i>1 && !mine) ghosts.fade(i-2)
    }
    yield* wait(lead-.1)
    blade.cut(.2)
    const yaw=body.yaw
    pose.to({...cuts[2].hit,lunge:1,blow:0},.13,ease.out)
    yield* wait(.14,(u,dt)=>slip(yaw,9,dt))
    ghosts.clear()
    yield* recover(1.5,{...cuts[2].hit,two:1})
  }
  /** Klinge in den Kies: Der Schatten blüht auf. Raus aus der Blüte, dann springen. */
  function* bloom():Play {
    duelist.tell('Schattenblüte',1.2)
    pose.to({sx:0,sy:.22,sz:.3,yaw:0,pitch:1.35,roll:0,two:1,bend:-.12,drop:0,blow:1},.5,ease.out)
    yield* wait(.45,(u,dt)=>face(angleTo(pos,player),3,dt))
    h.circle(pos.x,pos.z,6.4,{delay:.8,damage:21,unblockable:true,push:11,quiet:true,struck:()=>{
      stage.shake=Math.max(stage.shake,.4)
      sparks.ring(pos.x,pos.z,9,violet,3.2)
      for(let i=0;i<40;i++) {
        const a=i*tau/40,r=1.2+(i%4)*1.5
        sparks.burst('shard',pos.x+sin(a)*r,arena.y+.1,pos.z+cos(a)*r,1,{color:violet,blend:pink,speed:1,up:8,size:.55,life:.6,gravity:12})
      }
      petals(pos.x,arena.y+1.5,pos.z,40,8)
      h.wave(pos.x,pos.z,6.4,23,1.4,{delay:.3,damage:12,color:pink,hold:1.15})
    }})
    yield* wait(.68,(u)=>{hide.heat.value=1+u*2;if(Math.random()<.6) {const a=Math.random()*tau;sparks.burst('dust',pos.x+sin(a)*5,arena.y+.3,pos.z+cos(a)*5,1,{color:0x24123c,blend:0x7a2fb0,speed:.3,size:1.4,life:.6,gravity:-.3,dir:w.set(-sin(a)*5,.4,-cos(a)*5)})}})
    pose.to({sy:-.42,sz:.34,pitch:1.5,bend:.5,kneel:.75,drop:.05},.12,ease.in)
    yield* wait(.35)
    hide.heat.value=1
    pose.to({blow:0},.5)
    open=1.5
    yield* wait(1.5)
    open=0
    pose.to({...guard,kneel:0,bend:0,lunge:0,drop:.06},.35)
    yield* wait(.3)
  }
  /** Phase 3: ein Iai nach dem anderen, quer durch Nami. */
  function* thousand():Play {
    const n=5
    duelist.tell('Tausend Schritte',1.3)
    pose.to({...sheath,drop:.26,lunge:.6,nod:.12,blow:.6},.4,ease.out)
    stage.mood.dark=.5
    yield* wait(.55,(u,dt)=>face(angleTo(pos,player),5,dt))
    let yaw=angleTo(pos,player)
    for(let i=0;i<n;i++) {
      const lead=i?.6:.75
      if(i) {
        vanish(true,20)
        yield* wait(.1)
        yaw+=PI*.62+Math.random()*.7
      }
      lay(player.x,player.z,yaw,i?10:away(),9)
      if(!i) {track.x=pos.x;track.z=pos.z}
      const {x,z,len}=track
      ghosts.show(i%crowd,x,z,yaw,false,.9)
      h.line(x,z,yaw,len+2.5,2.1,{delay:lead,hold:.14,damage:15,push:4,color:i===n-1?0xffd6ff:violet,quiet:true,touched:met(i===n-1?.28:.1)})
      yield* wait(lead-.12)
      pos.set(x,arena.y,z)
      pose.set({...sheath,drop:.2,dash:.6})
      veil=0;haste=30
      ghosts.fade(i%crowd)
      yield* through(.17)
      yield* wait(.05)
    }
    stage.mood.dark=.2
    pose.to({sx:-.1,sy:-.3,sz:.36,yaw:-.3,pitch:.75,roll:0,two:0,kneel:1,lunge:0,dash:0,bend:.35,nod:.25,twist:0,blow:0},.35)
    open=2.4
    yield* wait(2.4)
    open=0
    pose.to({...guard,kneel:0,bend:0,nod:0,drop:.06},.4)
    yield* wait(.35)
  }

  const duelist=duel(c,{
    max:1700,poise:260,gates:[.66,.33],pause:[1.2,.9,.65],stagger:4.8,
    moves:[
      {name:'chain',run:chain,far:9,weight:1.7},{name:'late',run:late,far:9,weight:1.1,again:7},
      {name:'behind',run:behind,near:3,weight:1.3,again:6},{name:'iai',run:iai,weight:1.2,again:10},
      {name:'crescents',run:crescents,near:6,weight:1.1,again:6},{name:'clones',run:clones,from:2,again:13,weight:1.5},
      {name:'bloom',run:bloom,from:2,far:7,again:12,weight:1.2},{name:'thousand',run:thousand,from:3,again:17,weight:1.7}
    ],
    roam(dt) {
      // Umkreisen auf Armlänge plus Klinge; Hüfte zum Gegner, Klinge zwischen beiden.
      const d=away(),yaw=angleTo(pos,player)
      face(yaw,6,dt)
      if((drift-=dt)<0) {drift=.7+Math.random()*1.1;side=Math.random()<.5?-1:1}
      pace=mix(pace,d>9?6.5:d>4.4?3.4:d<2.6?-2.2:0,1-Math.exp(-dt*5))
      slip(yaw,pace,dt)
      if(d<9) slip(yaw+PI/2,side*1.25,dt)
      if(!deflect) {
        const p=d>9?carry:guard
        for(const k of ['sx','sy','sz','yaw','pitch','roll','two'] as const) pose.v[k]=mix(pose.v[k],p[k]!,1-Math.exp(-dt*6))
      }
    },
    broke() {
      open=0;veil=0;haste=12
      ghosts.clear()
      stage.mood.dark=.2
      hide.heat.value=.6
      pose.to({kneel:1,lunge:0,dash:0,bend:.42,twist:0,nod:.35,tilt:.06,blow:0,hip:0,recoil:0,sx:-.14,sy:-.26,sz:.36,yaw:-.2,pitch:1.15,roll:0,two:0,drop:.02},.35,ease.out)
      sparks.ring(pos.x,pos.z,5,0xffe0ff,3)
      petals(pos.x,arena.y+1.2,pos.z,24,5)
      sparks.burst('shard',pos.x,arena.y+1.3,pos.z,24,{color:0xffe0ff,blend:violet,speed:9,up:3,size:.3,life:.6})
    },
    rose() {
      hide.heat.value=1
      pose.to({...guard,kneel:0,bend:0,nod:0,tilt:0,drop:.06},.4)
      // Ein Satz zurück, damit das Duell neu beginnt.
      vanish(true,14)
      retreat=.18
    },
    fell() {
      open=0;veil=0;haste=12
      ghosts.clear()
      hide.heat.value=.5
      pose.to({kneel:1,lunge:0,dash:0,bend:.38,twist:0,nod:.3,blow:0,hip:0,recoil:0,sx:-.14,sy:-.24,sz:.34,yaw:-.15,pitch:1.2,roll:0,two:0,drop:.02,brow:1},.7,ease.out)
      c.say(lines.fell,'Nami')
    },
    armor(blow) {
      if(open>0) return 1.4
      // Im freien Stand wehrt sie leichte Schläge manchmal ab und antwortet.
      if(!duelist.busy && !blow.finisher && blow.poise<24 && !deflect && Math.random()<.3) {deflect=.28;return .35}
      return 1
    },
    struck(blow,damage) {
      w.copy(blow.from).sub(pos).setY(0).normalize()
      const x=pos.x+w.x*.45,z=pos.z+w.z*.45,y=pos.y+1.25
      if(deflect>.27) {
        const k=Math.random()<.5?0:1
        pose.to({...cuts[k].hit,yaw:k?-.7:.7,pitch:-.6,two:1,lunge:.2},.07)
        sparks.burst('shard',x,y,z,14,{color:0xffe9b0,blend:0xffffff,speed:8,up:2,size:.24,life:.35})
        sparks.burst('glow',x,y,z,2,{color:0xffe9b0,speed:.2,size:1.2,life:.18,shine:2.4})
        return
      }
      hide.flash.value=blow.finisher?1.2:.7
      if(!duelist.busy) {pose.to({recoil:.5},.05);jolt=.14}
      sparks.burst('shard',x,y,z,blow.finisher?28:8,{color:0xffe6ff,blend:violet,speed:blow.finisher?11:6,up:2,size:.26,life:.45})
      petals(x,y,z,blow.finisher?18:3)
      if(open>0 && damage>0) duelist.shake(.025)
    }
  })
  duelist.stand(pos)

  // ---------------------------------------------------------------- Szenen
  const intro:Cut[]=[
    {at:0,from:[3.4,.35,6.4],to:[2.4,.45,5.4],look:[-.5,1.3,0],lookTo:[-.2,1,0],fov:50,ease:ease.line},
    {at:2.9,from:[-1.9,.62,1.25],to:[-1.6,.66,1.15],look:[-.48,.5,.42],lookTo:[-.44,.54,.4],fov:36,ease:ease.line},
    {at:4.8,from:[.62,1.22,1.55],to:[.44,1.3,1.35],look:[0,1.18,.1],lookTo:[0,1.24,.1],fov:32,ease:ease.line},
    {at:7.1,from:[-2.2,.5,3.7],to:[-2.6,.6,4.2],look:[0,1,0],lookTo:[0,1.25,0],fov:44},
    {at:9.1,from:[1.1,1,4.9],to:[1.35,.95,5.3],look:[0,1.25,1.6],lookTo:[0,1.3,1.6],fov:48,ease:ease.out}
  ]
  const ending=11.8
  const once=(n:number,t:number,when:number,f:()=>void)=>{if(cue===n && t>=when) {cue++;f()}}
  const bow:Posture={kneel:1,nod:.55,bend:.12,drop:.02,sx:-.28,sy:-.36,sz:.27,yaw:-.7,pitch:.33,roll:-.9,two:0}
  function settle(dt:number) {
    hide.gone.value+=clamp(veil-hide.gone.value,-haste*dt,haste*dt)
    root.visible=hide.gone.value<1
    if(jolt>0 && (jolt-=dt)<=0) pose.to({recoil:0},.18)
    body.update(dt)
    ghosts.update(dt)
    blade.update(dt)
  }
  function ready(phase:number) {
    pose.set({...still,crack:phase>1?1:0,broken:phase>2?1:0,cloak:phase>2?.001:1})
    veil=hide.gone.value=0
    hide.heat.value=1
    pos.y=arena.y
    body.steps.reset()
    blade.clear()
    settle(0)
  }
  const drizzle=(dt:number,rate:number)=>{if(Math.random()<dt*rate) sparks.burst('leaf',pos.x+(Math.random()-.5)*14,arena.y+5,pos.z+(Math.random()-.5)*14,1,{color:pink,blend:0x9a4fd0,speed:.6,size:.15,life:5,gravity:.35,drag:2})}
  hide.edge.value.set(0xd98bff)
  hide.blink.value.set(0xffe0ff)
  pose.set(bow)
  settle(0)

  return {
    name:view.name,position:pos,radius:.6,height:2,
    get alive(){return duelist.alive},
    get broken(){return duelist.broken},
    hit:duelist.hit,
    intro(t,dt) {
      stage.mood.color=violet;stage.mood.strength=smooth(t,0,2)*.5;stage.mood.dark=.35*smooth(t,0,2)
      if(t>900) {
        cue=99
        pos.set(arena.x,arena.y,arena.z)
        body.yaw=0
        stage.mood.dark=.2
        ghosts.clear()
        ready(1)
        return true
      }
      camera.play(t,intro,ending)
      drizzle(dt,14)
      hide.heat.value=.35+.65*smooth(t,3.2,4)+.8*smooth(t,5.2,5.6)*(1-smooth(t,6.6,7.4))
      once(0,t,3.4,()=>{rig.at('sword',at,0,.06,.15);sparks.burst('glow',at.x,at.y,at.z,3,{color:0xbfffe6,speed:.1,size:.5,life:.9,shine:1.6})})
      once(1,t,5.1,()=>pose.to({nod:-.02,look:.2},.9))
      once(2,t,5.7,()=>c.say(lines.wake))
      once(3,t,7.2,()=>pose.to({...carry,kneel:0,nod:0,look:0,bend:0,drop:.03,blow:.35},1.1))
      once(4,t,7.9,()=>c.say(lines.reply,'Nami'))
      once(5,t,8.75,()=>{ghosts.show(0,pos.x,pos.z,0,false,.7);ghosts.fade(0);vanish(true,10)})
      once(6,t,9.15,()=>{pos.set(arena.x-1,arena.y,arena.z-1.2);body.yaw=.25;body.steps.reset();pose.set({...sheath,kneel:0,drop:.24,lunge:.6,blow:.8,nod:.1});vanish(false,7)})
      once(7,t,9.85,()=>{
        blade.cut(.3)
        c.card()
        pose.to({sx:-.16,sy:-.1,sz:.34,yaw:-1.85,pitch:-.1,roll:-PI/2,twist:-.65,hip:0,lunge:1,drop:.12,bend:.12},.14,ease.out)
        stage.shake=.28
        sparks.ring(arena.x,arena.z+.6,9,violet,3)
        for(let i=0;i<26;i++) {
          const a=mix(1.6,-1.5,i/25)+.25
          sparks.burst('shard',arena.x-.6+sin(a)*2.4,arena.y+1.2,arena.z+cos(a)*2.4,2,{color:0xffffff,blend:violet,speed:.8,size:.34,life:.5,gravity:0,dir:w.set(sin(a)*6,.2,cos(a)*6)})
        }
        petals(arena.x,arena.y+1.4,arena.z+2,60,5)
      })
      if(t>9.86 && t<10.05) {pos.x+=dt*4.8;pos.z+=dt*7}
      once(8,t,10.9,()=>pose.to({...guard,twist:0,hip:0,lunge:0,bend:0,drop:.06,blow:0},.6))
      settle(dt)
      return t>=ending
    },
    fight(dt) {
      stage.mood.dark=mix(stage.mood.dark,.2,1-Math.exp(-dt*1.2))
      if(deflect>0 && (deflect-=dt)<=0) {
        deflect=0
        if(Math.random()<.45) duelist.next(view.phase>1 && Math.random()<.4?'behind':'chain')
      }
      if(retreat>0 && (retreat-=dt)<=0) {
        const yaw=angleTo(player,pos)
        pos.set(player.x+sin(yaw)*6.5,arena.y,player.z+cos(yaw)*6.5)
        inside(pos,18)
        body.yaw=angleTo(pos,player)
        body.steps.reset()
        vanish(false,10)
      }
      duelist.fight(dt)
      if(view.phase===2 && !answered && parries>0 && !duelist.busy) {answered=true;c.say(lines.heard)}
      if(hide.gone.value<.3 && pose.v.dash<.3) block(player,pos.x,pos.z,.62,arena.y+1.7)
      if(view.phase>1 && root.visible && Math.random()<dt*(view.phase>2?9:14)) {
        rig.at(view.phase>2?'sword':'cape12',at,0,view.phase>2?.03:-.3,view.phase>2?Math.random()*1.5:0)
        sparks.burst(view.phase>2?'glow':'dust',at.x,at.y,at.z,1,{color:view.phase>2?violet:0x24123c,blend:view.phase>2?0xffffff:0x6a2f9a,speed:.3,size:view.phase>2?.28:.7,life:.7,gravity:-.3})
      }
      drizzle(dt,2+view.phase*2)
      settle(dt)
    },
    turn(phase,t,dt) {
      if(t<=dt) {
        cue=0;open=0;deflect=0;retreat=0
        ghosts.clear()
        // Die Szene spielt nahe der Mitte, Gesicht zu Nami.
        heading=angleTo(pos,player)
        inside(pos,11)
        Object.assign(site,{x:pos.x,z:pos.z})
        body.yaw=heading
        body.steps.reset()
        veil=0;haste=14
        camera.reset()
        pose.to({...bow,kneel:.85,nod:.6,bend:.4,twist:0,lunge:0,dash:0,recoil:0,hip:0,tilt:0,blow:0},.3,ease.out)
      }
      if(t>900) {
        ready(phase)
        duelist.next(phase===2?'clones':'thousand')
        return true
      }
      if(phase===2) {
        camera.play(t,[
          {at:0,from:[1.5,1.2,2.8],to:[1.15,1.15,2.2],look:[0,1,.1],lookTo:[0,1.1,.1],fov:42,blend:.3},
          {at:1.9,from:[-.5,1.3,1.5],to:[-.7,1.5,2.4],look:[0,1.24,.05],lookTo:[0,1.4,0],fov:38}
        ],4.2,heading)
        hide.heat.value=1+1.4*smooth(t,.9,1.4)*(1-smooth(t,3.2,4))
        once(0,t,.95,()=>{
          pose.set({crack:1})
          rig.at('head',at,.05,.14,.16)
          stage.shake=.12
          sparks.burst('shard',at.x,at.y,at.z,26,{color:shell,blend:0xffffff,shine:1.1,speed:2.6,up:1,size:.12,life:.8})
          sparks.burst('glow',at.x,at.y,at.z,2,{color:violet,speed:.1,size:.8,life:.5,shine:1.8})
        })
        once(1,t,1.5,()=>c.say(lines.crack))
        once(2,t,2.2,()=>pose.to({nod:-.02,bend:.1},.7))
        once(3,t,3.1,()=>{
          pose.to({...guard,kneel:0,nod:0,bend:0,drop:.1,blow:1},.5,ease.out)
          sparks.ring(pos.x,pos.z,8,violet,3)
          smoke(pos.x,pos.z,20)
          petals(pos.x,arena.y+1,pos.z,40,6)
          stage.shake=.3
        })
      } else {
        camera.play(t,[
          {at:0,from:[1.3,1.1,2.4],to:[1,1.15,1.9],look:[0,1.05,.1],lookTo:[0,1.1,.1],fov:40,blend:.3},
          {at:1.35,from:[-.42,1.2,1.42],to:[-.3,1.3,1.22],look:[0,1.17,.1],lookTo:[0,1.27,.05],fov:34,ease:ease.out},
          {at:4.2,from:[2,.8,3.6],to:[2.5,.9,4.4],look:[0,1.2,0],lookTo:[0,1.25,0],fov:44}
        ],5.6,heading)
        hide.heat.value=1+1.8*smooth(t,.5,1.2)*(1-smooth(t,1.3,1.7))
        once(0,t,1.3,()=>{
          pose.to({broken:1},.75,ease.in)
          c.slow(.3,.6)
          stage.shake=.16
          rig.at('head',at,0,.13,.18)
          sparks.burst('shard',at.x,at.y,at.z,50,{color:shell,blend:0xffffff,shine:1.2,speed:3.6,up:1.4,size:.16,life:1.1})
          petals(at.x,at.y,at.z,24,2.5)
          pose.to({nod:.28,shut:1},.2)
        })
        once(1,t,2.1,()=>pose.to({nod:-.03,bend:.08,shut:0,brow:.7},.8))
        once(2,t,2.5,()=>c.say(lines.face,'Akane'))
        once(3,t,4.25,()=>{
          pose.to({cloak:.001},.35,ease.in)
          pose.to({...guard,kneel:0,nod:0,bend:0,drop:.1,blow:.8,brow:.2},.55,ease.out)
          smoke(pos.x,pos.z,26)
          sparks.ring(pos.x,pos.z,10,pink,3)
          petals(pos.x,arena.y+1,pos.z,60,8)
          stage.shake=.3
          c.say(lines.never,'Nami')
        })
      }
      settle(dt)
      if(t<(phase===2?4.2:5.6)) return false
      ready(phase)
      duelist.next(phase===2?'clones':'thousand')
      return true
    },
    outro(t,dt) {
      if(t<=dt || cue>90) {
        cue=0;open=0
        ghosts.clear()
        heading=angleTo(pos,player)
        body.yaw=heading
        Object.assign(site,{x:pos.x,z:pos.z})
        camera.reset()
        veil=0
        pose.to({kneel:1,lunge:0,dash:0,recoil:0,bend:.3,nod:.42,twist:0,shut:.7,brow:1},.5)
      }
      if(t>900) {
        pose.set({kneel:1,bend:.05,nod:.06,lunge:0,dash:0,recoil:0,twist:0,blow:0,shut:0,brow:.8,sx:-.12,sy:-.4,sz:.42,yaw:.9,pitch:.62,roll:PI/2,two:0})
        settle(0)
        return true
      }
      camera.play(t,[
        {at:0,from:[1.7,.9,2.7],to:[1.35,.95,2.2],look:[0,.95,.2],lookTo:[0,1,.2],fov:40},
        {at:4,from:[-.42,1.24,1.5],to:[-.32,1.26,1.28],look:[0,1.17,.08],lookTo:[0,1.2,.06],fov:32,ease:ease.line},
        {at:9.4,from:[-1.4,1,3.4],to:[-2,1.5,5],look:[0,.95,0],lookTo:[0,1,.3],fov:42}
      ],12.6,heading)
      stage.mood.dark=.2*(1-smooth(t,2,7));stage.mood.strength=.5*(1-smooth(t,5,11))
      hide.heat.value=.5+.4*smooth(t,3,5)
      rig.at('sword',at,0,.07,.15)
      once(0,t,.2,()=>{
        sparks.ring(at.x,at.z,6,0xeafff4,3,at.y)
        sparks.burst('shard',at.x,at.y,at.z,40,{color:0xd8fff0,blend:0xbfffe6,speed:6,size:.24,life:1,gravity:1})
        // Sie legt die Klinge hin. Von allein.
        pose.to({sx:-.12,sy:-.4,sz:.42,yaw:.9,pitch:.62,roll:PI/2,two:0},2.2)
      })
      if(t>1 && t<4) sparks.burst('glow',at.x,at.y+smooth(t,1,4)*1.6,at.z,1,{color:0xd8fff0,speed:.15,size:.55,life:.5})
      once(1,t,4.1,()=>{pose.to({nod:-.02,bend:.08,shut:0},1.2);c.say(lines.sorry,'Akane')})
      once(2,t,8,()=>{c.say(lines.hello,'Nami');pose.to({look:.1,brow:1.3},.6)})
      once(3,t,10,()=>{c.say(lines.hi,'Akane');pose.to({nod:.06,look:0,brow:.7},.8)})
      drizzle(dt,16)
      settle(dt)
      return t>=12.6
    },
    dispose() {
      ghosts.dispose()
      blade.dispose()
      rig.dispose()
    }
  }
}

import * as T from 'three/webgpu'
import { smooth, tau } from '../../geometry'
import { cloud, Sculpt, type V3 } from '../sculpt'
import { Gait, Hand } from '../rig'
import type { Animator, Foe, Kind } from '../foe'
import { wield, type Hold } from './shades'

const {sin,cos,PI}=Math,damp=T.MathUtils.damp
const p=new T.Vector3()

// ---------------------------------------------------------------- Ährenwächter

function scarecrowModel() {
  const s=new Sculpt(),straw=0xe0b04a,dry=0xa87630,cloth=0x2e4d7a,indigo=0x1d2f52,linen=0xf0e3c4,wood=0x6b4526,red=0xb8332a
  s.bone('pole',null,[0,0,0]);s.bone('body','pole',[0,.95,0]);s.bone('chest','body',[0,1.3,0]);s.bone('head','chest',[0,1.72,0])
  // Ein einziges Bein: der Pfahl, auf dem er springt.
  s.loft('pole',[[0,.0,0],[0,.14,0],[.015,.6,0],[0,1.1,0]],[.012,.05,.056,.05],[0x3d2716,wood],{sides:8,rings:10,gloss:.1})
  s.blob('body',[0,1.0,0],[.24,.26,.2],straw,{c2:cloth,k:.1})
  s.blob('chest',[0,1.4,0],[.3,.27,.21],cloth,{k:.12})
  s.limb('chest',[-.34,1.53,0],[.34,1.53,0],.1,.1,cloth,{k:.08})
  s.limb('head',[0,1.62,0],[0,1.76,.01],.085,.1,linen,{k:.05})
  s.blob('head',[0,1.84,.02],[.2,.205,.19],linen,{k:.06})
  // Tuschegesicht auf Leinen: Brauen, Augen, Nase, Mund.
  for(const a of [-1,1]){
    s.loft('head',[[a*.04,1.915,.2],[a*.09,1.94,.195],[a*.145,1.915,.17]],[.012,.016,.004],[0x15110f],{sides:5,gloss:.1})
    s.orb('head',[a*.085,1.862,.193],[.028,.02,.014],0xffa52a,1.2,.4,[0,a*.35,a*.2])
  }
  s.loft('head',[[.015,1.87,.212],[-.02,1.82,.222],[.02,1.8,.215]],[.008,.011,.005],[0x15110f],{sides:5})
  s.loft('head',[[-.07,1.765,.185],[0,1.748,.2],[.07,1.765,.185]],[.006,.011,.006],[0x15110f],{sides:5})
  const brim=(r:number,y:number):V3[]=>Array.from({length:29},(_,i)=>{const a=i/28*tau;return [sin(a)*r,y+.014*sin(a*11)*r,cos(a)*r]})
  s.sheet([brim(.005,2.24),brim(.1,2.18),brim(.25,2.08),brim(.42,1.99),brim(.52,1.95)],()=>[['head',1]],(u,v)=>v>.9?red:Math.floor(u*28)%2?0xd9aa4c:0xb98532,{gloss:.15})
  s.sheet([brim(.52,1.947),brim(.3,2.03),brim(.14,2.1)],()=>[['head',1]],()=>0x6b4a20)
  s.loft('head',[[-.2,1.9,.1],[-.12,1.68,.17],[0,1.62,.17],[.12,1.68,.17],[.2,1.9,.1]],[.012],[red],{sides:5,rings:16})
  s.loft('body',[[0,1.14,.21],[.23,1.13,0],[0,1.12,-.21],[-.23,1.13,0],[0,1.14,.21]],[[.045,.03]],[red],{side:[0,1,0],rings:24})
  for(const a of [-1,1]) s.loft('body',[[a*.02,1.13,.23],[a*.09,.95,.27],[a*.11,.76,.25]],[[.035,.01],[.04,.01],[.03,.006]],[red,0x7d1e1a],{side:[1,0,0]})
  for(const a of [-1,1]){
    const n=a<0?'L':'R'
    s.bone('arm'+n,'chest',[a*.34,1.53,0]);s.bone('fore'+n,'arm'+n,[a*.52,1.28,.06]);s.bone('hand'+n,'fore'+n,[a*.5,1.02,.22])
    s.blob('arm'+n,[a*.37,1.54,0],[.135,.1,.135],indigo,{k:.06})
    s.limb('arm'+n,[a*.35,1.52,0],[a*.52,1.28,.06],.095,.105,cloth,{c2:indigo,k:.05})
    s.limb('fore'+n,[a*.52,1.28,.06],[a*.5,1.06,.2],.06,.05,straw,{k:.04})
    s.blob('hand'+n,[a*.5,1.02,.23],[.055,.055,.065],dry,{k:.03})
  }
  // Schild: Deckel eines Mühlsteins mit Sonnenzeichen, Blick nach +z.
  const c:V3=[-.5,1.02,.34],disc=(r:number,z:number):V3[]=>Array.from({length:33},(_,i)=>{const a=i/32*tau;return [c[0]+sin(a)*r,c[1]+cos(a)*r,c[2]+z]})
  s.sheet([disc(.006,.12),disc(.1,.115),disc(.11,.08),disc(.3,.065),disc(.46,.03),disc(.5,.0),disc(.48,-.035),disc(.2,-.02),disc(.005,-.02)],()=>[['handL',1]],
    (u,v)=>v<.2?0xe9b23c:v>.5 && v<.72?0x8a5a2a:v>.72?0x4a2f18:(Math.floor(u*32)%4<2?red:linen),{gloss:.4})
  for(let i=0;i<8;i++){const a=i*tau/8;s.orb('handL',[c[0]+sin(a)*.43,c[1]+cos(a)*.43,c[2]+.05],[.03,.03,.022],0xe9b23c,0,1)}
  // Lanze mit Sichelblatt.
  const h:V3=[.5,1.02,.22]
  s.loft('handR',[[h[0],h[1],h[2]-.75],[h[0],h[1],h[2]+1.15]],[.02,.02],[wood,0x8a5a2a],{sides:7,gloss:.2})
  s.loft('handR',[[h[0],h[1],h[2]+1.08],[h[0],h[1]+.03,h[2]+1.34],[h[0],h[1]+.01,h[2]+1.66]],[[.03,.012],[.052,.01],[.002,.002]],[0xb9c2c8,0xf4f7f5],{side:[0,1,0],sides:6,gloss:1})
  s.loft('handR',[[h[0],h[1]-.02,h[2]+1.12],[h[0],h[1]-.16,h[2]+1.2],[h[0],h[1]-.3,h[2]+1.12]],[[.03,.01],[.028,.008],[.002,.002]],[0xb9c2c8,0xf4f7f5],{side:[0,.3,1],sides:6,gloss:1})
  s.loft('handR',[[h[0],h[1],h[2]+1.0],[h[0],h[1],h[2]+1.08]],[.036,.036],[red],{sides:8})
  s.tint=(x,y,z,col)=>{
    col.multiplyScalar(.8+.4*cloud(x*14,y*14,z*14))
    // Geflickter Stoff: heller Saum, Webmuster.
    if(y>1.1 && y<1.6) col.multiplyScalar(.9+.16*Number((Math.floor(x*26)+Math.floor(y*26))%2===0))
  }
  const strands=[0xf0c95e,0xc9943c,0xffe08a,0xa87630]
  s.grow({count:230,seed:71,style:'fur',flow:[0,-1,.05],lift:.35,length:.42,width:.026,bend:.22,colors:strands,where:(_,y)=>y<1.02 && y>.7?1:0})
  s.grow({count:90,seed:72,style:'fur',flow:[0,-.8,.5],lift:.5,length:.17,width:.018,colors:strands,where:(x,y,z)=>Math.abs(x)>.44 && y<1.24 && z<.3?1:0})
  s.grow({count:70,seed:73,style:'fur',flow:[0,-.9,0],lift:.45,length:.2,width:.02,colors:strands,where:(x,y)=>Math.abs(x)<.16 && y>1.58 && y<1.68?1:0})
  // Ähren stecken im Rücken wie ein Banner.
  for(let i=0;i<7;i++){
    const a=(i-3)*.2
    s.loft('chest',[[a*.3,1.3,-.2],[a*.8,1.85,-.36],[a*1.35,2.28,-.5]],[.012,.01,.012],[dry,straw],{sides:4})
    s.loft('chest',[[a*1.35,2.26,-.5],[a*1.5,2.4,-.55],[a*1.7,2.56,-.64]],[.018,.036,.004],[straw,0xffe08a],{sides:6})
  }
  return s.build({cell:.034,soft:.04,sharp:44})
}
export const waechter:Kind={
  id:'waechter',name:'Ährenwächter',role:'Schildträger',biome:5,hp:200,poise:92,radius:.5,height:2.15,walk:1.5,run:4.2,turn:3.4,sight:16,
  ring:[3,5.2],give:.4,pitch:170,rim:0xffcf6a,size:[.95,1.1],
  bits:{kind:'leaf',colors:[0xf0c95e,0xa87630,0xb8332a],gain:1.15},
  // Der Schild hält alles von vorn auf. Wer ihn umläuft, pariert oder die Haltung bricht, kommt durch.
  guard(f,blow) {
    const a=Math.atan2(blow.from.x-f.position.x,blow.from.z-f.position.z)-f.yaw
    const front=Math.abs(Math.atan2(sin(a),cos(a)))<.95
    return front && (f.mode==='stalk' || f.mode==='notice' || f.mode==='hop')?.1:1
  },
  strikes:[
    {id:'stoss',near:0,far:4.1,windup:.72,hold:.3,recover:.85,damage:13,push:5,dash:.9,contact:.45,cool:1.2,weight:1.5,area:{form:'line',reach:4.2,width:.45},next:'nachstoss',chance:.45},
    {id:'nachstoss',near:0,far:4.6,windup:.42,hold:.3,recover:1,damage:13,push:6,dash:1.2,contact:.45,chained:true,area:{form:'line',reach:4.4,width:.45}},
    {id:'schildstoss',near:2.4,far:5.6,windup:.7,hold:.42,recover:1,damage:11,push:10,dash:4,sweep:true,contact:.9,lock:.6,cool:3.5,firm:true,area:{form:'line',reach:4.6,width:.7}},
    {id:'maeher',near:0,far:3.4,windup:1,hold:.42,recover:1.15,damage:16,push:6,contact:.4,unblockable:true,tall:.75,cool:4.5,firm:true,area:{form:'circle',reach:3.4},fire(f) {
      for(let i=0;i<22;i++){const a=i/22*tau;f.field.motes.emit('leaf',f.position.x+sin(a)*2,f.position.y+.4,f.position.z+cos(a)*2,cos(a)*5,1.4,-sin(a)*5,0xf0c95e,1.2,.09,.8)}
    }}
  ],
  model:scarecrowModel,
  animate(f,rig):Animator {
    const shield=new Hand(rig,'armL','foreL','handL',[-.8,-.5,-.4]),spear=new Hand(rig,'armR','foreR','handR',[.8,-.5,-.5])
    const guard:Hold={at:[.42,1.06,.16],dir:[-.12,.28,1]},ease:Hold={at:[.46,1.08,.2],dir:[.05,1,.12]}
    const moves:Record<string,[Hold,Hold]>={
      stoss:[{at:[.4,1.3,-.42],dir:[-.06,-.02,1]},{at:[.16,1.26,.6],dir:[-.03,-.06,1]}],
      nachstoss:[{at:[.42,1.14,-.36],dir:[-.08,.06,1]},{at:[.14,1.2,.62],dir:[-.03,0,1]}],
      schildstoss:[{at:[.5,1.2,-.2],dir:[.1,.8,-.3]},{at:[.5,1.1,-.1],dir:[.2,.7,-.4]}],
      maeher:[{at:[-.1,1.1,-.3],dir:[-1,-.1,-.5]},{at:[.5,.86,.2],dir:[1,-.35,.25]}]
    }
    let beat=0,lean=0,side=0
    return {
      reset() {shield.reset();spear.reset()},
      pose(dt,t,s) {
        const {coil,snap,follow}=s,speed=Math.hypot(f.vel.x,f.vel.z),go=smooth(speed,.15,1.1)
        // Pfahlsprung: abstoßen, fliegen, federnd aufkommen.
        beat+=dt*(1.4+speed*.42)*go
        const hop=Math.abs(sin(beat*PI)),land=Math.max(0,cos(beat*PI*2))**3
        const c=cos(f.yaw),n=sin(f.yaw),vz=f.vel.x*n+f.vel.z*c,vx=f.vel.x*c-f.vel.z*n
        lean=damp(lean,vz*.045,6,dt);side=damp(side,vx*.05,6,dt)
        const bash=s.act==='schildstoss',reap=s.act==='maeher'
        rig.move('pole',0,go*hop*.26+(bash?.1*snap*(1-follow):0)-s.dead*.2,0)
        rig.turn('pole',lean+.03*sin(t*1.7)+(bash?-.12*coil+.22*snap:0)+s.stun*.12*sin(t*2.7)-s.hurt*.14+s.dead*1.2,reap?.9*coil-1.7*snap:0,-side+.035*sin(t*1.3)+s.stun*.22*sin(t*3.3))
        rig.move('body',0,-.05*go*land-.05*coil,0)
        rig.turn('body',.05*go*land,(s.act==='stoss'||s.act==='nachstoss'?-.5*coil+.6*snap:bash?.35*coil-.5*snap:0),0)
        rig.turn('chest',.04*sin(t*1.7)+s.stun*.4-s.hurt*.2+.12*snap,0,0)
        rig.turn('head',-.04*coil+s.stun*.35-lean*.5,(1-s.alert)*.5*sin(t*.6)-(s.act==='stoss'?-.4*coil+.5*snap:0),.16*sin(t*.9)*(1-s.alert)+s.stun*.4*sin(t*4.2)+.1*go*sin(beat*PI*2))
        const a=s.alert*(1-s.stun),mixHold=(x:Hold,y:Hold,w:number):Hold=>({at:x.at.map((v,i)=>v+(y.at[i]-v)*w) as V3,dir:x.dir.map((v,i)=>v+(y.dir[i]-v)*w) as V3})
        const idle=mixHold(ease,guard,a),[cw,sn]=moves[s.act]??[idle,idle]
        wield(spear,s,idle,cw,sn,[0,.02*sin(t*1.7)-.25*s.stun,0])
        const open=Math.max(s.act && !bash?coil*.6+snap*.8:0,s.stun)
        p.set(-.34-.28*open,1.16-.24*open+.02*sin(t*1.9)-(1-s.alert)*.2,.42-.22*open)
        let dx=-.1-.75*open-(1-s.alert)*.7
        if(bash){p.set(-.12,1.22+.04*coil,.36-.24*coil+.5*snap);dx=.05}
        shield.aim(p,dx,.02,1)
      },
      limbs(dt) {const r=f.mode==='strike'?34:13;shield.update(dt,r,1);spear.update(dt,r,1)}
    }
  }
}

// ---------------------------------------------------------------- Blütenmantis

function mantisModel() {
  const s=new Sculpt(),petal=0xffd3e6,rose=0xff5f9e,plum=0x7a1f5c,leaf=0x9fc46a,dark=0x2b1030
  s.bone('body',null,[0,1.0,-.1]);s.bone('thorax','body',[0,1.08,.08]);s.bone('head','thorax',[0,1.86,.42])
  s.blob('body',[0,1.02,-.06],[.15,.14,.19],petal,{c2:rose,k:.08,gloss:.5})
  s.limb('thorax',[0,1.08,.04],[0,1.5,.22],.1,.085,petal,{c2:rose,k:.08,gloss:.5})
  s.limb('thorax',[0,1.5,.22],[0,1.8,.38],.085,.06,rose,{c2:petal,k:.06,gloss:.5})
  // Dreieckiger Kopf mit riesigen Augen.
  s.blob('head',[0,1.92,.46],[.15,.085,.085],petal,{k:.05,gloss:.6})
  s.limb('head',[0,1.9,.49],[0,1.79,.56],.06,.028,petal,{c2:rose,k:.04})
  for(const a of [-1,1]){
    const n=a<0?'L':'R'
    s.blob('head',[a*.14,1.97,.46],[.07,.085,.075],plum,{k:.02,gloss:1})
    s.orb('head',[a*.155,1.98,.495],[.052,.066,.05],0xd11bff,.9,1)
    s.loft('head',[[a*.05,2.0,.48],[a*.12,2.26,.42],[a*.26,2.46,.2],[a*.34,2.5,-.02]],[.01,.008,.006,.002],[rose,dark],{sides:5,rings:14})
    s.loft('head',[[a*.03,1.8,.55],[a*.045,1.75,.6],[a*.01,1.71,.62]],[.018,.013,.002],[plum,dark],{sides:5})
    // Fangarme: Schenkel mit Blütenblatt, Klinge als eigene Hand.
    s.bone('arm'+n,'thorax',[a*.11,1.62,.28]);s.bone('fore'+n,'arm'+n,[a*.3,1.26,.5]);s.bone('hand'+n,'fore'+n,[a*.3,1.5,.82])
    s.limb('arm'+n,[a*.11,1.62,.28],[a*.3,1.26,.5],.05,.055,petal,{c2:rose,k:.03,gloss:.5})
    s.limb('fore'+n,[a*.3,1.26,.5],[a*.3,1.5,.82],.055,.04,rose,{c2:petal,k:.03,gloss:.5})
    const x=a*.3
    s.loft('hand'+n,[[x,1.5,.8],[x,1.55,1.12],[x,1.46,1.5],[x,1.22,1.78]],[[.05,.022],[.075,.014],[.055,.01],[.002,.002]],[rose,0xfff0f6,0xfff6fb],{side:[0,1,0],sides:6,rings:16,gloss:1})
    s.loft('hand'+n,[[x,1.452,.84],[x,1.476,1.12],[x,1.405,1.48],[x,1.21,1.76]],[[.008,.01],[.01,.008],[.008,.006],[.001,.001]],[0xff2f8a,0xff9fd0],{side:[0,1,0],sides:5,rings:16,glow:1.1})
    for(let i=0;i<5;i++) s.loft('fore'+n,[[x,1.3+i*.045,.56+i*.06],[x,1.24+i*.045,.64+i*.065]],[.014,.001],[dark],{sides:4})
    for(const [q,z,out,reach] of [['v',.02,.62,.5],['h',-.16,.66,-.62]] as const){
      const m=q+n
      s.bone(m+'1','body',[a*.1,.98,z]);s.bone(m+'2',m+'1',[a*(.1+out*.62),1.3,z+reach*.45]);s.bone(m+'3',m+'2',[a*(.1+out),.16,z+reach])
      s.limb(m+'1',[a*.1,.98,z],[a*(.1+out*.62),1.3,z+reach*.45],.05,.036,petal,{c2:rose,k:.04,gloss:.5})
      s.limb(m+'2',[a*(.1+out*.62),1.3,z+reach*.45],[a*(.1+out),.18,z+reach],.036,.018,rose,{c2:leaf,k:.03})
      s.loft(m+'3',[[a*(.1+out),.18,z+reach],[a*(.12+out),.04,z+reach*1.04],[a*(.16+out),.0,z+reach*1.14]],[.018,.016,.004],[leaf,dark],{sides:5})
      // Blütenblätter an den Schenkeln tarnen das Tier.
      const k1:V3=[a*.22,1.08,z+reach*.14],k2:V3=[a*(.1+out*.56),1.27,z+reach*.4],w=.17
      s.sheet(Array.from({length:6},(_,j)=>{const v=j/5;return Array.from({length:7},(_,i):V3=>{const u=i/6,b=sin(PI*u**.8)*w*v;return [k1[0]+(k2[0]-k1[0])*u+a*.03*v,k1[1]+(k2[1]-k1[1])*u-b,k1[2]+(k2[2]-k1[2])*u+.02*sin(v*3)]})}),
        ()=>[[m+'1',1]],(_u,v)=>new T.Color(petal).lerp(new T.Color(rose),smooth(v,.35,1)),{gloss:.3})
    }
  }
  // Hinterleib als aufgerollte Orchidee.
  const tail:V3[]=[[0,1.02,-.2],[0,1.14,-.5],[0,1.4,-.74],[0,1.74,-.78],[0,1.98,-.6]]
  for(let i=0;i<4;i++){
    s.bone('tail'+i,i?'tail'+(i-1):'body',tail[i])
    s.limb('tail'+i,tail[i],tail[i+1],[.13,.17,.16,.11][i],[.17,.16,.11,.03][i],petal,{c2:i>1?rose:petal,k:.06,gloss:.4})
  }
  for(let i=0;i<9;i++) for(const a of [-1,1]){
    const u=i/9,j=Math.min(3,Math.floor(u*4)),A=tail[j],B=tail[j+1],f=u*4-j,y=A[1]+(B[1]-A[1])*f,z=A[2]+(B[2]-A[2])*f,l=.44-.2*u
    s.sheet(Array.from({length:6},(_,q)=>{const v=q/5;return Array.from({length:5},(_,r):V3=>{const w=(r/4-.5)*2,b=sin(PI*(.12+.86*v))*.16;return [a*(.08+l*v),y+.12*v+.2*v*v+Math.abs(w)*.03,z-.04-.22*v*(1-u)+w*b]})}),
      ()=>[['tail'+j,1]],(_u,v)=>new T.Color(v<.25?plum:petal).lerp(new T.Color(i%2?rose:0xffffff),smooth(v,.55,1)*.8),{gloss:.3,glow:(_,v)=>v<.16?.3:0})
  }
  s.tint=(x,y,z,c)=>{c.multiplyScalar(.82+.3*cloud(x*16,y*16,z*16));if(y<1.6 && sin(y*60)>.82) c.lerp(new T.Color(rose),.5)}
  return s.build({cell:.026,soft:.04,sharp:50})
}
export const mantis:Kind={
  id:'mantis',name:'Blütenmantis',role:'Klingentänzer',biome:9,hp:235,poise:90,radius:.55,height:2.1,walk:1.5,run:6.6,turn:6.5,sight:17,
  ring:[3.6,5.8],give:.5,lean:.5,evade:.32,pitch:340,rim:0xff8fc8,size:[.95,1.12],
  bits:{kind:'leaf',colors:[0xffd3e6,0xff5f9e,0xffffff],gain:1.25},
  strikes:[
    {id:'eins',near:0,far:3.1,windup:.58,hold:.22,recover:.5,damage:9,push:2,dash:1.1,contact:.45,cool:1.2,weight:2,area:{form:'cone',reach:2.9,spread:.7},next:'zwei',chance:1},
    {id:'zwei',near:0,far:4,windup:.34,hold:.22,recover:.6,damage:9,push:2,dash:1.2,contact:.45,chained:true,area:{form:'cone',reach:2.9,spread:.7},next:'drei',chance:.75},
    {id:'drei',near:0,far:4.4,windup:.62,hold:.3,recover:1.25,damage:15,push:7,dash:1.5,contact:.45,chained:true,area:{form:'cone',reach:3.2,spread:1.05}},
    {id:'sprungschnitt',near:4,far:9,windup:.85,hold:.55,recover:1.05,damage:16,push:6,aim:'spot',leap:2.3,contact:.93,lock:.55,cool:3,weight:1.6,area:{form:'circle',reach:1.7},fire(f) {f.dust(12,4);f.bits(10,4)}},
    {id:'bluete',near:0,far:3.4,windup:1.05,hold:.4,recover:1.1,damage:18,push:8,contact:.4,unblockable:true,cool:6,firm:true,area:{form:'circle',reach:3.5},fire(f) {
      for(let i=0;i<30;i++){const a=i/30*tau;f.field.motes.emit('leaf',f.position.x+sin(a),f.position.y+1,f.position.z+cos(a),sin(a)*8+cos(a)*3,1,cos(a)*8-sin(a)*3,i%2?0xff5f9e:0xffd3e6,1.5,.13,.9)}
    }}
  ],
  model:mantisModel,
  animate(f,rig):Animator {
    const gait=new Gait(rig,['L','R'].flatMap(n=>{const a=n==='L'?-1:1;return ['v','h'].map(q=>({hip:q+n+'1',knee:q+n+'2',ankle:q+n+'3',bend:[a*.5,1,0] as V3,phase:(a<0)===(q==='v')?0:.5}))}),{stride:1.5,lift:.24,swing:.4,pitch:0})
    const left=new Hand(rig,'armL','foreL','handL',[-.45,-1,.1]),right=new Hand(rig,'armR','foreR','handR',[.45,-1,.1])
    const hold=(x:number,y:number,z:number,dx:number,dy:number,dz:number):Hold=>({at:[x,y,z],dir:[dx,dy,dz]})
    const rest=hold(.22,1.62,.6,-.05,-.75,.35)
    const flip=(h:Hold):Hold=>({at:[-h.at[0],h.at[1],h.at[2]],dir:[-h.dir[0],h.dir[1],h.dir[2]]})
    // Je Angriff: rechte Klinge, dann linke.
    const moves:Record<string,[Hold,Hold,Hold,Hold]>={
      eins:[hold(.6,1.95,.2,.4,.5,-.5),hold(-.1,1.15,.95,-.6,-.45,.8),flip(rest),flip(hold(.36,1.4,.5,0,-.5,.7))],
      zwei:[rest,hold(.36,1.4,.5,0,-.5,.7),flip(hold(.6,1.95,.2,.4,.5,-.5)),flip(hold(-.1,1.15,.95,-.6,-.45,.8))],
      drei:[hold(.75,2.0,.1,.5,.6,-.4),hold(-.15,1.1,1.0,-.8,-.4,.6),flip(hold(.75,2.0,.1,.5,.6,-.4)),flip(hold(-.15,1.25,1.0,-.8,-.2,.6))],
      sprungschnitt:[hold(.5,2.1,.1,.2,.8,-.4),hold(.16,1.0,.95,-.1,-.7,.8),flip(hold(.5,2.1,.1,.2,.8,-.4)),flip(hold(.16,1.0,.95,-.1,-.7,.8))],
      bluete:[hold(-.2,1.5,.5,-.9,-.1,.2),hold(.85,1.45,.35,1,-.05,.2),flip(hold(-.2,1.5,.5,-.9,-.1,.2)),flip(hold(.85,1.45,.35,1,-.05,.2))]
    }
    return {
      reset() {gait.reset();left.reset();right.reset()},
      pose(_dt,t,s) {
        const {coil,snap,follow}=s,w=Math.min(1,s.pace*2),a=gait.phase*PI*4
        // Wiegt sich wie ein Blatt, bis sie zuschlägt.
        const sway=sin(t*1.5+.6*sin(t*.7))*(1-coil)*(1-w*.6)
        const turn={eins:[.5,-.5],zwei:[-.5,.5],drei:[0,0],bluete:[-.9,1.2]}[s.act]??[0,0],leap=s.act==='sprungschnitt'
        rig.move('body',.07*sway,.035*w*sin(a)+.03*sin(t*2.1)-.16*coil-(leap?.1*coil:0)-s.stun*.28-s.dead*.5+(s.act==='bluete'?.22*coil:0),-.1*coil+.12*snap)
        rig.turn('body',.08*coil,(turn[0]*coil+turn[1]*snap)*.5,.07*sway+s.stun*.15*sin(t*3)+s.dead*.7)
        rig.turn('thorax',-.26*coil+.34*snap*(1-follow*.5)+s.stun*.45-s.hurt*.35+.04*sin(t*2.1),(turn[0]*coil+turn[1]*snap)*.7,-.04*sway)
        rig.turn('head',.16*coil-.25*snap-s.stun*.2,-(turn[0]*coil+turn[1]*snap)*.9+.3*sin(t*.8)*(1-s.alert),.35*smooth(sin(t*.63),.55,.8)-.35*smooth(-sin(t*.63),.55,.8)+s.stun*.4*sin(t*4))
        for(let i=0;i<4;i++) rig.turn('tail'+i,.05*sin(t*1.7-i*.6)+.16*coil-.2*snap+(s.act==='bluete'?-.3*coil+.34*snap:0)+s.stun*-.12,-s.spin*.03)
        const m=moves[s.act],guard:Hold={at:[rest.at[0]+.02*sin(t*2.3),rest.at[1]+.03*sin(t*1.9)-(1-s.alert)*.08-s.stun*.5,rest.at[2]],dir:rest.dir}
        wield(right,s,guard,m?.[0]??guard,m?.[1]??guard)
        wield(left,s,flip(guard),m?.[2]??flip(guard),m?.[3]??flip(guard))
      },
      limbs(dt,_t,s) {
        gait.air=damp(gait.air,s.dead?.7:Math.min(1,f.alt*2),16,dt)
        gait.update(dt,f.position,f.yaw,f.vel.x,f.vel.z,s.spin,f.scale,f.field.floor)
        const r=f.mode==='strike'?40:16
        left.update(dt,r,1);right.update(dt,r,1)
      }
    }
  }
}

// ---------------------------------------------------------------- Salzbohrer

const height=2.5
function borerModel() {
  const s=new Sculpt(),salt=0xf2efe6,crust=0xc9b79a,blush=0xe58f7a,deep=0x8a3f4a,cyan=0x5fe8ff
  s.bone('body',null,[0,-.5,0])
  const spine:V3[]=Array.from({length:8},(_,i)=>[0,-.5+i*.42,-.16*sin(i*.75)+.02*i])
  for(let i=0;i<7;i++){
    s.bone('seg'+i,i?'seg'+(i-1):'body',spine[i])
    const r=[.5,.48,.45,.41,.37,.34,.33]
    s.limb('seg'+i,spine[i],spine[i+1],r[i],r[Math.min(6,i+1)],blush,{c2:crust,k:.06})
    // Schuppenring aus Salz um jedes Glied.
    for(let j=0;j<9;j++){
      const a=j*tau/9+i*.35,q=r[i]*1.02,c=spine[i],y=c[1]+.3
      s.loft('seg'+i,[[c[0]+sin(a)*q*.86,y+.04,c[2]+cos(a)*q*.86],[c[0]+sin(a)*q*1.13,y-.06,c[2]+cos(a)*q*1.13],[c[0]+sin(a)*q*1.3,y-.24,c[2]+cos(a)*q*1.3]],
        [[.17,.05],[.15,.04],[.01,.008]],[crust,salt,0xffffff],{side:[cos(a),0,-sin(a)],sides:6,rings:6,gloss:.7})
    }
  }
  const top=spine[7]
  s.bone('head','seg6',top)
  s.blob('head',[0,top[1]+.02,top[2]+.02],[.35,.2,.35],deep,{k:.08})
  s.orb('head',[0,top[1]+.17,top[2]+.02],[.2,.06,.2],cyan,1.1)
  // Fünf Kieferblätter öffnen sich wie eine Blüte.
  for(let i=0;i<5;i++){
    const a=i*tau/5,n='jaw'+i,b:V3=[sin(a)*.24,top[1]+.1,top[2]+cos(a)*.24]
    s.bone(n,'head',b)
    const q=(r:number,y:number):V3=>[sin(a)*r,top[1]+y,top[2]+cos(a)*r]
    s.loft(n,[q(.26,.06),q(.36,.28),q(.3,.56),q(.1,.8)],[[.2,.06],[.21,.065],[.13,.05],[.006,.006]],[deep,blush,salt,0xffffff],{side:[cos(a),0,-sin(a)],sides:8,rings:12,gloss:.6})
    for(let j=0;j<5;j++) s.loft(n,[q(.28-j*.012,.2+j*.095),q(.14-j*.01,.24+j*.095)],[.035,.002],[cyan,0xffffff],{sides:5,glow:[.9,.2]})
  }
  // Salzhügel über dem eingegrabenen Tier.
  s.bone('mound',null,[0,0,0])
  for(let i=0;i<17;i++){
    const a=i*2.4,r=Math.sqrt(i/17)*.78,h=.5*(1-r*.75)
    s.loft('mound',[[sin(a)*r,-.2,cos(a)*r],[sin(a)*r*1.15,h*.6,cos(a)*r*1.15],[sin(a)*r*1.4,h,cos(a)*r*1.4]],[.17,.1,.006],[crust,salt,0xffffff],{sides:5,rings:4,gloss:.8})
  }
  s.tint=(x,y,z,c)=>{c.multiplyScalar(.75+.45*cloud(x*9,y*9,z*9));if(sin(y*44)>.4) c.multiplyScalar(.82)}
  return s.build({cell:.055,soft:.1,sharp:24})
}
const dig=(f:Foe,x=f.position.x,z=f.position.z,n=2)=>{
  const y=f.field.surface(x,z)+.1
  for(let i=0;i<n;i++){const a=Math.random()*tau;f.field.motes.emit(i%2?'dust':'shard',x+sin(a)*.6,y,z+cos(a)*.6,sin(a)*1.6,2+Math.random()*2.4,cos(a)*1.6,i%2?0xe9dcc4:0xffffff,1,.13,.6)}
}
export const bohrer:Kind={
  id:'bohrer',wade:2,name:'Salzbohrer',role:'Grabender',biome:2,hp:250,poise:92,radius:.62,height,walk:2.4,run:5.4,turn:4,sight:20,
  ring:[5,9],give:.05,sturdy:true,pitch:75,rim:0x8ff0ff,size:[.9,1.15],
  bits:{kind:'shard',colors:[0xffffff,0xf2efe6,0x8ff0ff],gain:1.3},
  // Oben kann er sich nicht bewegen, unten nicht getroffen werden.
  rooted:f=>!f.buried,
  think(f,dt) {
    if(f.buried){
      if((f.mode==='stalk' || f.mode==='roam' || f.mode==='home' || f.mode==='windup') && Math.hypot(f.vel.x,f.vel.z)>.5 && Math.random()<dt*34) dig(f)
      return
    }
    if((f.mode==='roam' || f.mode==='home') && f.time>.6) f.bury(true)
    if(f.mode==='stalk' && !f.plan && (f.up+=dt)>(f.dist<4.5?3.4:1)) {f.bury(true);f.dust(14,4);f.cry('rise')}
  },
  strikes:[
    {id:'durchbruch',near:0,far:13,windup:1.15,hold:.6,recover:1.1,damage:19,push:8,aim:'spot',contact:.2,lock:.72,unblockable:true,cool:1.5,tall:2.6,area:{form:'circle',reach:1.9},when:f=>f.buried,
      run(f,k,dt) {
        if(k>=0) return
        // Unter der Markierung hindurchkriechen; der Boden bebt immer stärker.
        const pull=1-Math.exp(-dt*(3+8*(k+1)))
        f.position.x+=(f.spot.x-f.position.x)*pull;f.position.z+=(f.spot.z-f.position.z)*pull
        if(Math.random()<.25+(k+1)*.7) dig(f,f.spot.x,f.spot.z,2)
      },
      start(f) {f.bury(false);f.up=0},
      fire(f) {
        f.cry('impact');f.dust(24,6)
        for(let i=0;i<22;i++){const a=i*2.4;f.field.motes.emit('shard',f.position.x+sin(a)*.7,f.position.y+.3,f.position.z+cos(a)*.7,sin(a)*4,5+Math.random()*5,cos(a)*4,0xffffff,1.2,.17,.9)}
      }},
    {id:'schnapp',near:0,far:3.6,windup:.68,hold:.34,recover:.95,damage:15,push:6,contact:.42,cool:.8,weight:2,area:{form:'cone',reach:3.5,spread:.55},when:f=>!f.buried,next:'schnapp2',chance:.5},
    {id:'schnapp2',near:0,far:4,windup:.5,hold:.34,recover:1.1,damage:15,push:6,contact:.42,chained:true,area:{form:'cone',reach:3.5,spread:.55}},
    {id:'salzregen',near:3,far:12,windup:.95,hold:.4,recover:.9,damage:0,push:3,contact:.2,lock:.8,cool:3,area:{form:'cone',reach:8,spread:.42},when:f=>!f.buried,fire(f) {
      for(const a of [-.34,-.17,0,.17,.34]){
        f.point(p,'head',0,.3,.2)
        const flat=Math.max(3,f.dist)
        f.field.shots.fire(f,{from:p,velocity:new T.Vector3(sin(f.yaw+a)*15,(f.field.player.y+.9-p.y)/flat*15,cos(f.yaw+a)*15),radius:.13,life:1.1,damage:8,color:0xbff4ff})
      }
      f.cry('shot')
    }}
  ],
  model:borerModel,
  animate(f,rig):Animator {
    let depth=1,mound=1
    const own=Math.random()*9
    return {
      reset() {depth=1;mound=1},
      pose(dt,t,s) {
        const {coil,snap,follow}=s,bite=s.act==='schnapp'||s.act==='schnapp2',rain=s.act==='salzregen',burst=s.act==='durchbruch',u=t+own
        depth=damp(depth,f.buried||s.dead?1:0,f.buried?5.5:s.dead?1.6:17,dt)
        mound=damp(mound,f.buried?1:.001,f.buried?6:12,dt)
        rig.move('body',0,-depth*3.5,0)
        const m=rig.bone('mound'),shake=burst?coil*.14:0
        m.scale.setScalar(Math.max(.001,mound*(1+.1*sin(u*9)+.35*(burst?coil:0))))
        rig.turn('mound',shake*sin(u*43),u*.7%tau*0,shake*cos(u*37))
        for(let i=0;i<7;i++){
          const w=sin(u*1.8-i*.6),up=i/6
          rig.turn('seg'+i,(.07+.05*s.alert)*w+(bite?-.17*coil+.25*snap:rain?-.14*coil+.1*snap:0)*(.4+up)+(burst?.06*sin(u*20-i)*(1-follow):0)+s.stun*.16*(i>2?1:.2)-s.hurt*.1,
            .06*sin(u*1.1-i*.5),.06*cos(u*1.5-i*.7)+s.stun*.1*sin(u*3-i*.4)+s.dead*.12)
        }
        rig.turn('head',s.alert*.34+(bite?-.2*coil+.5*snap:rain?.2*coil:burst?-.35*s.alert:0)+s.stun*.4,(1-s.alert)*.5*sin(u*.6))
        // Kiefer: geschlossen, weit geöffnet beim Ausholen, zuschnappend im Schlag.
        const open=.12+.07*sin(u*2.2)*s.alert+(bite?.95*coil*(1-snap)-.05*snap:rain?.8*coil+.6*snap*(1-follow):burst?.9*snap*(1-follow):0)+s.stun*.6+s.hurt*.35
        for(let i=0;i<5;i++){
          const a=i*tau/5
          rig.turn('jaw'+i,cos(a)*open,0,-sin(a)*open)
        }
      }
    }
  }
}

import * as T from 'three/webgpu'
import { mix, smooth } from '../../geometry'
import { cloud, Sculpt, type V3 } from '../sculpt'
import { Gait, Tail, type LegSpec, type Rig } from '../rig'
import type { Animator, Foe, Kind, Signal } from '../foe'

const {sin,cos,PI}=Math

/** Vierbeiner: gemeinsame Schrittfolge und Körperschwung, die Angriffe malt jede Art selbst. */
export function quadruped(f:Foe,rig:Rig,specs:LegSpec[],o:{stride:number,lift:number,bound:number,crouch:number,lie:number,tail:string[],sway:number},
  attack:(r:Rig,s:Signal,t:number,dt:number)=>void):Animator {
  const gait=new Gait(rig,specs,{stride:o.stride,lift:o.lift,swing:.42}),tail=new Tail(rig,o.tail)
  let turn=0
  return {
    reset() {gait.reset()},
    pose(dt,t,s) {
      const run=smooth(s.pace,.35,1),walk=Math.min(1,s.pace*2.4),a=gait.phase*PI*2,breath=sin(t*(1.7+s.alert*1.6)+f.scale*40)
      turn=T.MathUtils.damp(turn,T.MathUtils.clamp(s.spin*.14,-.5,.5),8,dt)
      const low=s.alert*(1-run)*.07+s.rest*o.lie+s.stun*.16+s.dead*.3
      rig.move('body',0,breath*.012-low*(1+s.rest*0)+run*o.bound*sin(a+.6)-o.crouch*s.coil,-.12*s.coil)
      rig.turn('body',run*.13*sin(a+2.2)+s.stun*.12,turn*.35,walk*(1-run)*.045*sin(a)+turn*.22*run+s.stun*.2*sin(t*3.4)+s.dead*1.1)
      rig.turn('chest',-run*.16*sin(a+1.4)-s.alert*.05+.02*breath,turn*.6,-walk*.05*sin(a))
      rig.turn('neck',-run*.12*sin(a+2.4)+s.alert*.16+s.rest*.75+s.stun*.5+s.dead*.4,turn*.8+s.rest*.5,0)
      rig.turn('head',-s.alert*.1+.03*breath+s.rest*.2+s.stun*.25-s.hurt*.6,turn*.7+(1-s.alert)*.34*sin(t*.7+f.scale*30)*(1-s.rest)+s.stun*.3*sin(t*5)+s.hurt*.3,s.stun*.35*sin(t*4.1))
      rig.turn('jaw',.05+.05*breath*s.alert+s.stun*.4+s.hurt*.5+s.dead*.4)
      attack(rig,s,t,dt)
      tail.update(dt,t,-.1-run*.14+s.rest*.1+s.stun*.25,0,s.spin,o.sway*(1-s.rest*.8)*(1+s.alert*.4),1.9+s.alert*1.5)
    },
    limbs(dt,_t,s) {
      gait.air=T.MathUtils.damp(gait.air,s.dead?.65:Math.min(1,f.alt*2.6),16,dt)
      gait.update(dt,f.position,f.yaw,f.vel.x,f.vel.z,s.spin,f.scale,f.field.floor)
    }
  }
}

function leg(s:Sculpt,side:number,front:boolean,hip:V3,knee:V3,ankle:V3,toe:V3,r:[number,number,number,number],fur:number,dark:number,look={k:.1}) {
  const n=(front?'f':'h')+(side<0?'L':'R')
  s.bone(n+'1',front?'chest':'body',hip);s.bone(n+'2',n+'1',knee);s.bone(n+'3',n+'2',ankle)
  s.limb(n+'1',hip,knee,r[0],r[1],fur,look)
  s.limb(n+'2',knee,ankle,r[1],r[2],fur,{k:.05,c2:dark})
  s.limb(n+'3',ankle,[toe[0],toe[1]+r[3]*.8,toe[2]],r[2],r[3]*.8,dark,{k:.04})
  s.blob(n+'3',[toe[0],toe[1]+r[3]*.62,toe[2]+r[3]*.75],[r[3],r[3]*.62,r[3]*1.35],dark,{k:.05})
  return n
}
const legSpec=(n:string,phase:number,toe:V3,bend:V3):LegSpec=>({hip:n+'1',knee:n+'2',ankle:n+'3',phase,toe,bend})

// ---------------------------------------------------------------- Moospirscher

function stalkerModel() {
  const s=new Sculpt(),moss=0x35522a,light=0x8fae4e,bark=0x4b3425,bone=0xeadfc2,glow=0x9dff1e
  s.bone('body',null,[0,.78,-.1]);s.bone('chest','body',[0,.8,.22]);s.bone('neck','chest',[0,.9,.46]);s.bone('head','neck',[0,1.1,.68]);s.bone('jaw','head',[0,1.06,.76])
  s.limb('body',[0,.8,-.44],[0,.75,-.02],.175,.145,moss,{k:.12})
  s.blob('chest',[0,.76,.27],[.17,.225,.27],light,{c2:moss,k:.12})
  s.limb('neck',[0,.84,.42],[0,1.06,.65],.14,.105,moss,{k:.12})
  s.blob('head',[0,1.13,.75],[.15,.12,.15],bone,{k:.06,gloss:.3})
  s.limb('head',[0,1.095,.83],[0,1.05,1.0],.078,.042,bone,{k:.06,gloss:.3})
  s.blob('head',[0,1.062,1.035],[.03,.02,.02],0x1a1210,{k:.02,gloss:.9})
  s.limb('jaw',[0,1.02,.8],[0,.995,.95],.045,.026,bark,{k:.02})
  s.paint([0,1.25,.84],[.022,.09,.1],0xb23c22)
  for(const a of [-1,1]){
    s.carve([a*.09,1.15,.862],[.052,.026,.05],0x140d06,{turn:[0,a*.55,a*.55]})
    s.orb('head',[a*.088,1.15,.858],[.036,.013,.022],glow,1.3,.8,[0,a*.55,a*.55])
    s.paint([a*.115,1.075,.86],[.05,.014,.07],0xb23c22,{turn:[.1,a*.6,a*.25]})
    s.paint([a*.11,1.215,.82],[.05,.016,.07],0xb23c22,{turn:[.1,a*.6,a*.7]})
    s.loft('head',[[a*.08,1.2,.68],[a*.2,1.4,.56],[a*.24,1.6,.6]],[.032,.024,.004],[bark,0x8a6a45])
    s.loft('head',[[a*.17,1.35,.585],[a*.32,1.45,.6],[a*.36,1.55,.68]],[.02,.015,.003],[bark,0x9d7c52])
    s.bone(a<0?'earL':'earR','head',[a*.1,1.2,.68])
    s.loft(a<0?'earL':'earR',[[a*.1,1.19,.68],[a*.17,1.31,.62],[a*.18,1.45,.54]],[[.05,.02],[.06,.018],[.004,.004]],[moss,light],{side:[a,.4,.5]})
    leg(s,a,true,[a*.15,.73,.36],[a*.165,.43,.28],[a*.165,.13,.36],[a*.165,0,.38],[.085,.05,.034,.055],moss,bark)
    leg(s,a,false,[a*.14,.74,-.4],[a*.18,.47,-.26],[a*.165,.25,-.54],[a*.165,0,-.48],[.12,.062,.034,.055],moss,bark)
    for(let i=0;i<3;i++) for(const z of [.46,-.4]) s.loft((z>0?'f':'h')+(a<0?'L3':'R3'),[[a*(.165+(i-1)*.035),.035,z],[a*(.165+(i-1)*.04),.03,z+.06],[a*(.165+(i-1)*.04),.004,z+.1]],[.011,.009,.001],[0xd9caa2],{sides:5})
  }
  const tail:V3[]=[[0,.82,-.56],[0,.84,-.74],[0,.82,-.93],[0,.86,-1.1],[0,.96,-1.25]]
  for(let i=0;i<4;i++){
    s.bone('tail'+i,i?'tail'+(i-1):'body',tail[i])
    s.limb('tail'+i,tail[i],tail[i+1],[.06,.09,.1,.07][i],[.09,.1,.07,.02][i],moss,{c2:i===3?0xd0a83c:light,k:.05})
  }
  s.tint=(x,y,z,c)=>{
    const n=cloud(x*9,y*9,z*9)
    if(y<.9 || z<.6) c.multiplyScalar(.75+n*.55)
    // Rindenstreifen quer über den Rücken.
    if(y>.72 && z<.45) c.multiplyScalar(1-.45*smooth(sin(z*27+cloud(x*6,y*6,z*6)*3),.35,.8))
  }
  s.grow({count:170,seed:11,style:'leaf',flow:[0,-.25,-1],lift:.42,length:.17,width:.12,bend:.2,
    colors:[0x5f9a35,0x94c24c,0x3d6f2e,0xc9a13b,0x7eb04a],where:(_,y,z,_a,ny)=>y>.76 && z>.1 && z<.72?.5+ny*.4:0})
  s.grow({count:150,seed:12,style:'leaf',flow:[0,.1,-1],lift:.35,length:.15,width:.085,bend:.25,
    colors:[0x4e8632,0x86b545,0xd8ac45,0xa9c95b],where:(_,y,z)=>z<-.62?.9:y>.85 && z<.1?.45:0})
  s.grow({count:220,seed:13,style:'fur',flow:[0,-.5,-1],lift:.3,length:.085,width:.02,colors:[0x55753a,0x93ad58,0x3c5a2c],
    where:(_,y,z)=>y>.5 && y<.9 && z<.6?.8:0})
  return s.build({cell:.03,soft:.04})
}
export const pirscher:Kind={
  id:'pirscher',name:'Moospirscher',role:'Anspringer',biome:0,hp:125,poise:46,radius:.48,height:1.15,walk:1.5,run:7.6,turn:7,sight:17,
  ring:[4.6,7.5],give:.85,lean:.9,evade:.16,sleeps:true,pitch:310,rim:0xbfff7a,size:[1.12,1.3],
  bits:{kind:'leaf',colors:[0x8fc548,0x4f8a34,0xd6a83e],gain:1.15},
  strikes:[
    {id:'sprung',near:3.6,far:7.6,windup:.78,hold:.46,recover:.85,damage:12,push:6,aim:'spot',leap:1.5,contact:.92,lock:.55,weight:1.6,cool:2.4,
      area:{form:'circle',reach:1.25},fire:f=>f.dust(10,3.4)},
    {id:'biss',near:0,far:2.3,windup:.5,hold:.26,recover:.55,damage:9,push:3,dash:1.1,contact:.45,cool:1.2,area:{form:'cone',reach:2.1,spread:.62},next:'kralle',chance:.55},
    {id:'kralle',near:0,far:2.8,windup:.42,hold:.3,recover:.8,damage:10,push:5,dash:1.5,contact:.45,chained:true,area:{form:'cone',reach:2.3,spread:1.05}}
  ],
  model:stalkerModel,
  animate(f,rig) {
    const specs=[-1,1].flatMap(a=>{
      const n=a<0?'L':'R'
      return [legSpec('f'+n,a<0?0:.14,[a*.165,0,.38],[0,0,-1]),legSpec('h'+n,a<0?.5:.64,[a*.165,0,-.48],[0,0,1])]
    })
    return quadruped(f,rig,specs,{stride:2.3,lift:.2,bound:.1,crouch:.24,lie:.46,tail:['tail0','tail1','tail2','tail3'],sway:.22},(r,s,t)=>{
      const {coil,snap,follow}=s,leap=s.act==='sprung',claw=s.act==='kralle'
      r.turn('body',leap?-.12*coil+.1*snap*(1-follow)+.34*follow:.1*coil-.06*snap,claw?.5*coil-.65*snap:0,claw?.25*coil-.3*snap:0)
      r.turn('chest',leap?.34*coil-.42*snap*(1-follow):.15*coil)
      r.turn('neck',leap?-.5*coil+.15*snap:-.55*coil+.75*snap)
      r.turn('head',leap?.25*coil:.35*coil-.4*snap)
      r.turn('jaw',coil*.35+(leap?.6:.75)*coil*(1-snap))
      for(const n of ['L','R']){
        const flick=Math.exp(-30*sin(t*1.3+(n==='L'?0:1))**2)
        r.turn('ear'+n,s.alert*-.25-.55*coil+.3*flick,0,(n==='L'?1:-1)*(.15*s.alert+.2*flick))
      }
      r.turn('tail0',.45*coil-.2*snap)
    })
  }
}

// ---------------------------------------------------------------- Reifwolf

function wolfModel() {
  const s=new Sculpt(),coat=0x8ea3bd,dark=0x3d4c6c,snow=0xf1f7ff,ice=0x9fe4ff
  s.bone('body',null,[0,.86,-.12]);s.bone('chest','body',[0,.9,.24]);s.bone('neck','chest',[0,1.0,.52]);s.bone('head','neck',[0,1.14,.82]);s.bone('jaw','head',[0,1.07,.9])
  s.limb('body',[0,.89,-.5],[0,.83,-.04],.165,.15,coat,{k:.14})
  s.blob('chest',[0,.84,.3],[.2,.28,.31],snow,{c2:dark,k:.14})
  s.limb('neck',[0,.95,.44],[0,1.15,.74],.23,.165,coat,{k:.14})
  s.blob('head',[0,1.2,.84],[.165,.14,.16],coat,{c2:dark,k:.07})
  s.limb('head',[0,1.165,.94],[0,1.135,1.13],.088,.056,coat,{c2:snow,k:.05})
  s.blob('head',[0,1.175,1.175],[.034,.026,.028],0x11131f,{k:.015,gloss:.9})
  s.limb('jaw',[0,1.075,.92],[0,1.065,1.1],.058,.034,snow,{k:.02})
  s.paint([0,1.31,.9],[.03,.1,.14],ice,{glow:.7,turn:[.5,0,0]})
  for(const a of [-1,1]){
    s.blob('head',[a*.125,1.13,.8],[.075,.1,.1],snow,{k:.06})
    s.carve([a*.095,1.225,.955],[.052,.024,.05],0x0c1020,{turn:[0,a*.6,a*.55]})
    s.orb('head',[a*.093,1.224,.951],[.036,.013,.022],0x35c8ff,1.3,.8,[0,a*.6,a*.55])
    s.grow({count:34,seed:a>0?24:25,style:'fur',flow:[a*.6,-.6,-.7],lift:.3,length:.19,width:.032,colors:[0xf6fbff,0xb9c9de],where:(x,y,z)=>x*a>.07 && y<1.2 && y>1 && z>.68 && z<.9?1:0})
    const ear=a<0?'earL':'earR'
    s.bone(ear,'head',[a*.1,1.3,.78])
    s.loft(ear,[[a*.1,1.28,.78],[a*.14,1.43,.76],[a*.15,1.56,.71]],[[.07,.03],[.058,.022],[.004,.004]],[dark,0x24304d],{side:[a,.2,.4]})
    leg(s,a,true,[a*.16,.82,.4],[a*.175,.48,.3],[a*.175,.15,.38],[a*.175,0,.41],[.1,.06,.04,.062],coat,snow)
    leg(s,a,false,[a*.15,.84,-.46],[a*.19,.53,-.3],[a*.175,.29,-.62],[a*.175,0,-.55],[.135,.07,.038,.06],coat,snow)
    for(let i=0;i<2;i++) s.loft('head',[[a*.036,1.115,1.12-i*.08],[a*.038,1.045,1.13-i*.08]],[.011,.001],[0xffffff],{sides:5,gloss:.9})
  }
  const tail:V3[]=[[0,.92,-.64],[0,.86,-.82],[0,.76,-1],[0,.68,-1.16],[0,.66,-1.33]]
  for(let i=0;i<4;i++){
    s.bone('tail'+i,i?'tail'+(i-1):'body',tail[i])
    s.limb('tail'+i,tail[i],tail[i+1],[.06,.1,.12,.08][i],[.1,.12,.08,.02][i],coat,{c2:i>1?snow:dark,k:.06})
  }
  s.tint=(x,y,z,c)=>{c.multiplyScalar(.78+.45*cloud(x*11,y*11,z*11))}
  s.grow({count:620,seed:21,style:'fur',flow:[0,-.55,-1],lift:.32,length:.17,width:.034,colors:[0xb9c9de,0x6a7c9c,0xe9f3ff,0x51638a],
    where:(_,y,z)=>y>.62 && z<.82 && z>-.62?(z>.2?.95:.6):0})
  s.grow({count:150,seed:22,style:'fur',flow:[0,-.2,-1],lift:.4,length:.15,width:.03,colors:[0xe9f3ff,0x9fb2cf],where:(_,_y,z)=>z<-.7?1:0})
  // Eiskamm vom Nacken bis zur Hüfte.
  s.grow({count:26,seed:23,style:'shard',flow:[0,.55,-1],lift:.75,length:.34,width:.05,bend:0,glow:.35,gloss:1,colors:[0x62c4f2,0xa6e4ff,0x3d93d8],
    where:(x,y,z,_a,ny)=>Math.abs(x)<.07 && y>.95 && ny>.5 && z<.62 && z>-.5?1:0})
  return s.build({cell:.032,soft:.045})
}
export const wolf:Kind={
  id:'wolf',name:'Reifwolf',role:'Rudeltier',biome:3,hp:105,poise:40,radius:.5,height:1.25,walk:1.7,run:8.4,turn:7,sight:21,
  ring:[4.2,6.8],give:.8,lean:.9,evade:.1,sleeps:true,pitch:190,rim:0xa8e8ff,size:[1.1,1.28],
  bits:{kind:'shard',colors:[0xbdefff,0xf4fbff,0x7cc4f2],gain:1.5},
  strikes:[
    {id:'biss',near:0,far:2.5,windup:.46,hold:.26,recover:.6,damage:8,push:3,dash:1.3,contact:.45,cool:1.1,area:{form:'cone',reach:2.2,spread:.6},weight:1.2,next:'nachsetzen',chance:.4},
    {id:'nachsetzen',near:0,far:3,windup:.38,hold:.26,recover:.75,damage:8,push:4,dash:1.6,contact:.45,chained:true,area:{form:'cone',reach:2.3,spread:.6}},
    {id:'hatz',near:3.4,far:8,windup:.66,hold:.5,recover:.8,damage:11,push:6,dash:6.4,sweep:true,contact:.9,lock:.6,cool:3,tall:1.1,weight:1.5,area:{form:'line',reach:6.8,width:.75}}
  ],
  model:wolfModel,
  animate(f,rig) {
    const specs=[-1,1].flatMap(a=>{
      const n=a<0?'L':'R'
      return [legSpec('f'+n,a<0?0:.16,[a*.175,0,.41],[0,0,-1]),legSpec('h'+n,a<0?.5:.66,[a*.175,0,-.55],[0,0,1])]
    })
    let howl=0
    return quadruped(f,rig,specs,{stride:2.6,lift:.22,bound:.11,crouch:.2,lie:.54,tail:['tail0','tail1','tail2','tail3'],sway:.14},(r,s,t,dt)=>{
      const {coil,snap,follow}=s,rush=s.act==='hatz'
      howl=T.MathUtils.damp(howl,Number(f.mode==='notice'),7,dt)
      r.turn('neck',-.75*howl+(rush?.32*coil-.2*snap:-.4*coil+.62*snap),rush?0:.35*coil-.3*snap)
      r.turn('head',-.45*howl+(rush?-.3*coil+.1*snap:.3*coil-.35*snap),0,rush?0:.3*coil-.5*snap)
      r.turn('jaw',.5*howl+.18*s.alert+.7*coil*(1-snap)+(rush?.5*(1-follow)*snap:0))
      r.turn('chest',.22*coil-.25*snap*(1-follow))
      r.turn('body',rush?.05*coil-.1*snap*(1-follow)+.15*follow:.08*coil)
      for(const n of ['L','R']) r.turn('ear'+n,-.4*s.alert-.5*coil+.5*howl*-1+.2*Math.exp(-30*sin(t*1.1+(n==='L'?0:2))**2))
      r.turn('tail0',.3*s.alert+.35*howl-.2*coil)
    })
  }
}

// ---------------------------------------------------------------- Donnerwidder

function ramModel() {
  const s=new Sculpt(),wool=0x4c4a73,dark=0x1f1c35,hoof=0x2a2438,horn=0xb7a68a,volt=0xb9a4ff
  s.bone('body',null,[0,1.12,-.15]);s.bone('chest','body',[0,1.16,.3]);s.bone('neck','chest',[0,1.26,.62]);s.bone('head','neck',[0,1.36,.95]);s.bone('jaw','head',[0,1.2,1.05])
  s.blob('body',[0,1.14,-.34],[.4,.42,.46],wool,{c2:dark,k:.2})
  s.blob('chest',[0,1.18,.3],[.45,.52,.48],wool,{c2:dark,k:.2})
  s.limb('neck',[0,1.24,.55],[0,1.35,.9],.34,.22,wool,{k:.18})
  s.blob('head',[0,1.38,1.0],[.185,.19,.22],dark,{k:.08})
  s.limb('head',[0,1.33,1.1],[0,1.15,1.36],.15,.1,dark,{c2:0x5d566f,k:.08})
  s.limb('jaw',[0,1.17,1.1],[0,1.06,1.29],.07,.05,dark,{k:.03})
  s.blob('head',[0,1.5,1.08],[.17,.1,.15],horn,{k:.05,gloss:.4})
  for(const a of [-1,1]){
    s.carve([a*.145,1.37,1.14],[.04,.026,.05],0x05040c,{turn:[0,a*.8,a*.3]})
    s.orb('head',[a*.142,1.37,1.145],[.04,.018,.03],0x8f5cff,1.4,.8,[0,a*.8,a*.5])
    // Gewundene Hörner, in den Rillen sitzt Strom.
    const coil:V3[]=[],core:V3[]=[]
    for(let i=0;i<=11;i++){
      const w=i/11,t=w*5.7-.5,r=mix(.27,.15,w),x=.1+.36*smooth(w,0,.34)+w*.2
      coil.push([a*x,1.36+cos(t)*r,.98-sin(t)*r*1.05])
      core.push([a*(x+.06+.05*w),1.36+cos(t)*(r+.05),.98-sin(t)*(r+.05)*1.05])
    }
    s.loft('head',coil,[.13,.125,.115,.1,.08,.055,.006],[horn,0x8c7a62,0x6b5a4a],{sides:9,rings:44,gloss:.5})
    s.loft('head',core,[.012,.02,.02,.018,.014,.004],[0x8f6bff,0xb79cff],{sides:5,rings:40,glow:1.2})
    s.loft('head',[[a*.17,1.42,.98],[a*.33,1.38,.95],[a*.42,1.28,.94]],[[.05,.02],[.07,.02],[.005,.005]],[dark,wool],{side:[0,.3,1]})
    leg(s,a,true,[a*.25,1.02,.42],[a*.26,.6,.34],[a*.26,.2,.4],[a*.26,0,.43],[.16,.085,.055,.085],dark,hoof)
    leg(s,a,false,[a*.24,1.05,-.48],[a*.28,.65,-.34],[a*.26,.34,-.62],[a*.26,0,-.56],[.2,.1,.055,.085],dark,hoof)
  }
  const tail:V3[]=[[0,1.2,-.78],[0,1.12,-.92],[0,.98,-1.02]]
  for(let i=0;i<2;i++){s.bone('tail'+i,i?'tail0':'body',tail[i]);s.limb('tail'+i,tail[i],tail[i+1],.09,.06,wool,{k:.08})}
  s.rough=(x,y,z)=>y>.75 && z<.82?.055*(cloud(x*7,y*7,z*7)-.4):0
  s.tint=(x,y,z,c)=>{
    if(y>.7 && z<.95) {
      c.multiplyScalar(.55+.95*cloud(x*7,y*7,z*7))
      c.lerp(new T.Color(0x8f86c4),.35*smooth(cloud(x*4+3,y*4,z*4),.5,.8))
    }
  }
  s.grow({count:640,seed:31,style:'fur',flow:[0,-1,-.5],lift:.34,length:.2,width:.036,bend:.35,colors:[0x6b668f,0x3a355c,0x8e86b8,0x2a2545],
    where:(_,y,z)=>y>.72 && z<.9?.85:0})
  s.grow({count:20,seed:32,style:'shard',flow:[0,.5,-1],lift:.8,length:.42,width:.06,bend:0,glow:.5,gloss:1,colors:[0x8467ee,0xa98fff,0x5a43c4],
    where:(x,y,z,_a,ny)=>Math.abs(x)<.12 && y>1.45 && ny>.6 && z<.6?1:0})
  return s.build({cell:.043,soft:.06})
}
export const widder:Kind={
  id:'widder',name:'Donnerwidder',role:'Sturmläufer',biome:8,hp:290,poise:110,radius:.78,height:1.75,walk:1.5,run:6.2,turn:3.6,sight:20,
  ring:[6,10],give:.35,sturdy:true,lean:.9,crash:true,pitch:95,rim:0xb39cff,size:[.96,1.12],
  bits:{kind:'shard',colors:[0xc3b2ff,0x7a6bd6,0xf1ecff],gain:1.6},
  strikes:[
    {id:'ansturm',near:5,far:13,windup:1.05,hold:1.05,recover:1.2,damage:20,push:11,dash:12.5,sweep:true,contact:.94,lock:.68,unblockable:true,cool:3.2,tall:1.5,weight:2,
      area:{form:'line',reach:13,width:1},run(f,k) {
        if(k>0 && Math.random()<.5) f.dust(2,2)
        if(Math.random()<.3) {
          const p=f.point(new T.Vector3(),'head',0,.5,0)
          f.field.motes.burst('light',p,2,4,0xc9b6ff,4,.05,.22)
        }
      }},
    {id:'kopfstoss',near:0,far:3,windup:.62,hold:.32,recover:.8,damage:14,push:8,dash:1.6,contact:.5,cool:1.6,area:{form:'cone',reach:2.8,spread:.65}},
    {id:'stampfen',near:0,far:4,windup:.9,hold:.4,recover:.95,damage:13,push:6,contact:.3,tall:.7,cool:4.5,firm:true,area:{form:'circle',reach:4.1},fire(f) {
      f.cry('impact');f.dust(20,6)
      const p=f.position.clone();p.y+=.3
      f.field.motes.burst('light',p,26,8,0xbfa8ff,3.4,.07,.45)
    }}
  ],
  model:ramModel,
  animate(f,rig) {
    const specs=[-1,1].flatMap(a=>{
      const n=a<0?'L':'R'
      return [legSpec('f'+n,a<0?0:.5,[a*.26,0,.43],[0,0,-1]),legSpec('h'+n,a<0?.55:.05,[a*.26,0,-.56],[0,0,1])]
    })
    return quadruped(f,rig,specs,{stride:2.5,lift:.22,bound:.08,crouch:.06,lie:.6,tail:['tail0','tail1'],sway:.2},(r,s,t)=>{
      const {coil,snap,follow}=s,rush=s.act==='ansturm',stomp=s.act==='stampfen'
      r.turn('neck',rush?.62*coil+.72*snap*(1-follow*.4):stomp?-.35*coil+.5*snap:-.55*coil+.85*snap)
      r.turn('head',rush?.3*coil+.35*snap+.06*sin(t*21)*coil:stomp?.1*coil:.5*coil-.15*snap)
      r.turn('body',rush?.06*coil:stomp?-.42*coil+.16*snap:.05*coil-.05*snap)
      r.move('body',0,stomp?.34*coil-.22*snap:0,rush?-.22*coil:0)
      r.turn('jaw',.25*coil)
      r.turn('chest',stomp?-.12*coil:0)
      if(rush) r.turn('fR1',-.6*coil*Math.max(0,sin(t*9)))
    })
  }
}

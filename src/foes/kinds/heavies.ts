import * as T from 'three/webgpu'
import { smooth } from '../../geometry'
import { cloud, Sculpt, type V3 } from '../sculpt'
import { Gait, Hand } from '../rig'
import type { Animator, Kind } from '../foe'

const {sin,cos,PI}=Math,damp=T.MathUtils.damp

// ---------------------------------------------------------------- Wurzelbrocken

function bruteModel() {
  const s=new Sculpt(),bark=0x4a3628,dark=0x241912,moss=0x5d8a36,stone=0x7d8078,amber=0xffa21f
  s.bone('body',null,[0,1.05,0]);s.bone('chest','body',[0,1.5,.05]);s.bone('head','chest',[0,1.95,.48])
  s.blob('body',[0,1.08,0],[.46,.4,.38],bark,{k:.2})
  s.blob('chest',[0,1.68,.02],[.74,.56,.52],bark,{c2:0x5b4a33,k:.25})
  s.blob('chest',[0,2.02,-.2],[.62,.36,.42],moss,{k:.2})
  s.blob('head',[0,1.86,.52],[.24,.27,.2],bark,{k:.1})
  s.limb('head',[0,1.98,.62],[0,1.97,.68],.2,.12,dark,{k:.06})
  // Glühender Kern hinter Rippen aus Wurzeln.
  s.carve([0,1.4,.48],[.2,.24,.2],0x140b06,{k:.05})
  s.orb('chest',[0,1.4,.4],[.13,.17,.1],amber,1.1)
  for(const x of [-.13,0,.13]) s.loft('chest',[[x*1.5,1.72,.5],[x,1.42,.6],[x*1.4,1.1,.42]],[.045,.032,.04],[bark,dark],{gloss:.1})
  for(const a of [-1,1]){
    const n=a<0?'L':'R'
    s.carve([a*.1,1.92,.7],[.055,.03,.06],0x0c0603,{turn:[0,a*.3,a*.4]})
    s.orb('head',[a*.1,1.92,.685],[.042,.018,.02],amber,1.4,.8,[0,a*.3,a*.4])
    s.loft('head',[[a*.12,2.08,.55],[a*.34,2.36,.5],[a*.3,2.68,.4],[a*.42,2.92,.42]],[.06,.05,.035,.006],[bark,0x6e5438],{gloss:.1})
    s.loft('head',[[a*.31,2.4,.49],[a*.55,2.52,.52],[a*.62,2.7,.5]],[.034,.026,.004],[bark,0x6e5438],{gloss:.1})
    s.bone('arm'+n,'chest',[a*.72,1.86,.04]);s.bone('fore'+n,'arm'+n,[a*.98,1.22,.06]);s.bone('fist'+n,'fore'+n,[a*1.0,.58,.24])
    s.blob('arm'+n,[a*.76,1.9,.02],[.3,.28,.3],bark,{c2:moss,k:.16})
    s.limb('arm'+n,[a*.78,1.82,.04],[a*.98,1.24,.06],.2,.17,bark,{k:.1})
    s.limb('fore'+n,[a*.98,1.2,.06],[a*1.0,.66,.22],.19,.27,bark,{c2:dark,k:.1})
    s.blob('fist'+n,[a*1.0,.46,.26],[.32,.3,.34],stone,{c2:0x9aa08e,k:.08,gloss:.3})
    for(let i=0;i<3;i++) s.blob('fist'+n,[a*(.86+i*.14),.36,.5],[.085,.12,.1],stone,{k:.04,gloss:.3})
    s.bone('leg'+n,'body',[a*.28,.92,0]);s.bone('shin'+n,'leg'+n,[a*.34,.5,.08]);s.bone('foot'+n,'shin'+n,[a*.34,.16,0])
    s.limb('leg'+n,[a*.28,.9,0],[a*.34,.5,.08],.23,.18,bark,{k:.12})
    s.limb('shin'+n,[a*.34,.48,.08],[a*.34,.16,0],.17,.19,dark,{k:.08})
    s.blob('foot'+n,[a*.35,.1,.08],[.22,.11,.27],dark,{k:.08})
    for(let i=0;i<4;i++) s.loft('foot'+n,[[a*(.24+i*.075),.08,.26],[a*(.22+i*.09),.05,.4],[a*(.2+i*.1),.005,.52]],[.045,.03,.004],[dark,bark],{gloss:.1,sides:5})
  }
  // Rindenfurchen laufen senkrecht.
  s.rough=(x,y,z)=>.042*(cloud(x*13,y*2.6,z*13)-.5)+.03*(cloud(x*5,y*5,z*5)-.5)
  s.tint=(x,y,z,c,ny)=>{
    const groove=cloud(x*13,y*2.6,z*13)
    c.multiplyScalar(.45+groove*1.1)
    if(ny>.15 && y>1.2) c.lerp(new T.Color(0x6f9a38),smooth(ny+cloud(x*4,y*4,z*4)*.7,.75,1.2)*.85)
  }
  s.grow({count:430,seed:41,style:'fur',flow:[0,-1,-.3],lift:.45,length:.2,width:.03,bend:.5,colors:[0x86b544,0x5d8f34,0xb3cf62],
    where:(_,y,_z,_a,ny)=>y>1.7 && ny>.25?.9:y>1.5 && ny>.5?.6:0})
  s.grow({count:60,seed:42,style:'leaf',flow:[0,.5,-.6],lift:.6,length:.2,width:.15,colors:[0x7fb541,0xc7d964,0x4f8a34],where:(_,y,z,_a,ny)=>y>2.02 && ny>.4 && z<.35?1:0})
  for(const [x,y,z,h] of [[.3,2.22,-.22,.2],[.42,2.14,-.1,.14],[.22,2.26,-.35,.13],[-.45,2.1,-.28,.17],[-.36,2.17,-.16,.11]]){
    s.loft('chest',[[x,y-.08,z],[x*1.04,y+h,z-.02]],[.032,.024],[0xe8dcc0],{gloss:.2})
    s.loft('chest',[[x*1.04,y+h-.02,z-.02],[x*1.04,y+h+.03,z-.02],[x*1.04,y+h+.09,z-.02]],[.13*h/.17,.1*h/.17,.01],[0xd9532c,0xff8a4c],{sides:10,gloss:.5})
  }
  return s.build({cell:.052,soft:.08,sharp:26})
}
export const brocken:Kind={
  id:'brocken',name:'Wurzelbrocken',role:'Brocken',biome:0,hp:420,poise:165,radius:.85,height:2.4,walk:1.1,run:2.9,turn:2.6,sight:15,
  ring:[3.4,6],give:.12,sturdy:true,sleeps:true,pitch:62,rim:0xffb24a,size:[.95,1.15],
  bits:{kind:'leaf',colors:[0x7fb541,0x5c4029,0xffa21f],gain:1.2},
  strikes:[
    {id:'hammer',near:0,far:3.8,windup:1.1,hold:.42,recover:1.25,damage:24,push:10,contact:.42,lock:.6,cool:2,tall:1.6,weight:1.4,
      area:{form:'circle',reach:2.3,ahead:2},fire(f) {
        const x=f.position.x+sin(f.yaw)*2,z=f.position.z+cos(f.yaw)*2,p=new T.Vector3(x,f.field.floor(x,z)+.2,z)
        f.cry('impact');f.dust(22,6,x,z)
        f.field.motes.burst('shard',p,14,7,0x6b5a45,1,.12,.8)
      }},
    {id:'schwinger',near:0,far:3.4,windup:.82,hold:.4,recover:.9,damage:17,push:9,contact:.4,cool:1.6,area:{form:'cone',reach:3.5,spread:1.25},next:'rueckhand',chance:.5},
    {id:'rueckhand',near:0,far:3.8,windup:.6,hold:.4,recover:1.1,damage:17,push:9,contact:.4,chained:true,area:{form:'cone',reach:3.5,spread:1.25}},
    {id:'wurzeln',near:3.2,far:11,windup:1.25,hold:.5,recover:1,damage:18,push:4,aim:'spot',contact:.15,lock:.62,unblockable:true,tall:.9,cool:5.5,firm:true,
      area:{form:'circle',reach:1.9},fire(f) {
        const {x,z}=f.spot,y=f.field.floor(x,z)+.1
        f.cry('impact')
        for(let i=0;i<26;i++){
          const a=i*2.4,r=Math.sqrt(i/26)*1.7
          f.field.motes.emit('shard',x+sin(a)*r,y,z+cos(a)*r,sin(a)*1.2,7+Math.random()*4,cos(a)*1.2,i%3?0x5c4029:0x86b544,1.1,.2,.8)
        }
      }}
  ],
  model:bruteModel,
  animate(f,rig):Animator {
    const gait=new Gait(rig,[-1,1].map(a=>{const n=a<0?'L':'R';return {hip:'leg'+n,knee:'shin'+n,ankle:'foot'+n,bend:[a*.25,0,1] as V3,phase:a<0?0:.5}}),{stride:1.9,lift:.26,swing:.38,pitch:.3})
    return {
      reset() {gait.reset()},
      pose(_dt,t,s) {
        const a=gait.phase*PI*2,w=Math.min(1,s.pace*2.2),{coil,snap,follow}=s,breath=sin(t*1.3)
        const slam=s.act==='hammer',swing=s.act==='schwinger'?1:s.act==='rueckhand'?-1:0,root=s.act==='wurzeln'
        const sleep=s.rest
        rig.move('body',w*.07*sin(a),w*.06*Math.abs(cos(a))-.04+breath*.015-sleep*.42-s.stun*.2-s.dead*.45+(slam?.12*coil-.3*snap:root?.1*coil-.34*snap:0),0)
        rig.turn('body',(slam?-.18*coil+.3*snap:root?-.1*coil+.28*snap:0)+sleep*.15,swing*(.45*coil-.5*snap),w*.07*sin(a))
        rig.turn('chest',.1+breath*.025+sleep*.45+s.stun*.42+s.hurt*-.12+s.dead*.7+(slam?-.35*coil+.6*snap:root?-.3*coil+.55*snap:.1*coil),w*-.14*sin(a)+swing*(.55*coil-.85*snap),s.stun*.14*sin(t*2.6))
        rig.turn('head',-.1+s.alert*-.08+sleep*.35+s.stun*.3+(slam?.3*coil-.35*snap:0),(1-s.alert)*.4*sin(t*.5)-swing*(.5*coil-.6*snap),s.stun*.2*sin(t*3.2))
        for(const q of [-1,1]){
          const n=q<0?'L':'R',lead=swing===q*-1 || (swing===0),gaitSwing=w*.34*sin(a+(q<0?PI:0))
          if(slam||root) {
            rig.turn('arm'+n,-2.75*coil-(root?1.1:1.15)*snap+gaitSwing*(1-coil-snap),0,q*(-.25*coil+(root?.2:-.22)*snap))
            rig.turn('fore'+n,-.7*coil+.05*snap)
            rig.turn('fist'+n,.3*snap)
          } else if(swing) {
            // Der führende Arm holt weit aus, der andere hält dagegen.
            const k=lead?1:.3
            rig.turn('arm'+n,-1.15*(coil+snap)*k,swing*(-1.15*coil+1.25*snap)*k,q*(.75*coil+.35*snap)*k)
            rig.turn('fore'+n,-.35*coil*k)
          } else {
            rig.turn('arm'+n,gaitSwing-.12*s.alert+sleep*-.5+s.stun*-.2,0,q*(.08+.04*breath+s.hurt*.35+s.dead*.5))
            rig.turn('fore'+n,-.16-.2*s.alert-.2*w-sleep*.5)
          }
          rig.turn('arm'+n,follow*.1)
        }
      },
      limbs(dt,_t,s) {
        gait.air=damp(gait.air,s.dead*.5,10,dt)
        gait.update(dt,f.position,f.yaw,f.vel.x,f.vel.z,s.spin,f.scale,f.field.floor)
      }
    }
  }
}

// ---------------------------------------------------------------- Korallenkrebs

function crabModel() {
  const s=new Sculpt(),shell=0xc7423f,deep=0x6b1a35,sand=0xf4cfa4,teal=0x3fd6c6
  s.bone('body',null,[0,.82,0])
  s.blob('body',[0,.86,-.05],[.98,.36,.7],shell,{k:.15,gloss:.6})
  s.blob('body',[0,.72,.05],[.86,.24,.62],sand,{k:.12})
  s.blob('body',[0,1.08,-.2],[.62,.28,.46],shell,{c2:0xe86a52,k:.18,gloss:.6})
  for(const a of [-1,1]){
    for(let i=0;i<4;i++) s.loft('body',[[a*(.78+i*.06),.98-i*.02,.32-i*.24],[a*(1.0+i*.05),1.1,.36-i*.3],[a*(1.14+i*.04),1.2,.4-i*.36]],[.07,.05,.004],[shell,sand],{gloss:.6})
    s.bone(a<0?'eyeL':'eyeR','body',[a*.22,.98,.55])
    const e=a<0?'eyeL':'eyeR'
    s.loft(e,[[a*.22,.92,.52],[a*.26,1.15,.64],[a*.28,1.34,.66]],[.05,.034,.04],[shell,deep])
    s.orb(e,[a*.28,1.4,.67],[.07,.075,.07],0x0f0d1a,0,1)
    s.orb(e,[a*.285,1.4,.725],[.034,.05,.022],teal,1.4)
  }
  s.carve([0,.78,.66],[.2,.06,.14],0x2a0a18,{k:.04})
  for(let i=-2;i<=2;i++) s.loft('body',[[i*.06,.76,.6],[i*.07,.66,.7],[i*.05,.58,.68]],[.028,.022,.003],[sand,shell],{sides:5})
  // Große Schere links, kleine rechts: beides über Arme mit Ziel geführt.
  for(const [n,a,g] of [['L',-1,1],['R',1,.52]] as const){
    const sh:V3=[a*.72,.84,.42],el:V3=[a*1.22,.8,.72],wr:V3=[a*1.06,.78,1.2]
    s.bone('arm'+n,'body',sh);s.bone('fore'+n,'arm'+n,el);s.bone('claw'+n,'fore'+n,wr);s.bone('thumb'+n,'claw'+n,[wr[0]-a*.16*g,wr[1]+.04,wr[2]+.34*g])
    s.limb('arm'+n,sh,el,.15*(.6+g*.5),.14*(.6+g*.5),deep,{c2:shell,k:.07,gloss:.5})
    s.limb('fore'+n,el,wr,.14*(.6+g*.5),.17*(.5+g*.5),shell,{k:.06,gloss:.5})
    const c=(x:number,y:number,z:number):V3=>[wr[0]+x*g*a,wr[1]+y*g,wr[2]+z*g]
    s.blob('claw'+n,c(.06,.04,.3),[.3*g,.36*g,.4*g],shell,{c2:0xe86a52,k:.07*g,gloss:.7})
    s.limb('claw'+n,c(.16,.0,.55),c(.02,.02,1.12),.19*g,.045*g,shell,{c2:sand,k:.1*g,gloss:.7})
    s.limb('thumb'+n,c(-.2,.0,.42),c(-.12,.02,.98),.12*g,.03*g,deep,{c2:sand,k:.02,gloss:.7})
    for(let i=0;i<4;i++) s.loft('claw'+n,[c(.06-i*.02,.02,.62+i*.12),c(-.03-i*.015,.02,.64+i*.12)],[.045*g,.004],[sand],{sides:5})
    for(let i=0;i<4;i++) s.loft('claw'+n,[c(.1,.32-i*.03,.05+i*.16),c(.13,.5-i*.05,.02+i*.18)],[.07*g,.004],[shell,sand],{sides:6,gloss:.6})
    for(let i=0;i<3;i++){
      const z=.16-i*.34,m=n+i
      s.bone('hip'+m,'body',[a*.74,.74,z]);s.bone('knee'+m,'hip'+m,[a*1.3,.98,z*1.35]);s.bone('tip'+m,'knee'+m,[a*1.58,.2,z*1.6])
      s.limb('hip'+m,[a*.74,.74,z],[a*1.3,.98,z*1.35],.1,.075,deep,{c2:shell,k:.05,gloss:.5})
      s.limb('knee'+m,[a*1.3,.98,z*1.35],[a*1.58,.2,z*1.6],.078,.04,shell,{c2:sand,k:.04,gloss:.5})
      s.loft('tip'+m,[[a*1.58,.26,z*1.6],[a*1.62,.1,z*1.62],[a*1.63,0,z*1.62]],[.045,.028,.003],[sand,deep])
    }
  }
  // Korallengarten auf dem Rücken.
  const reef:[number,number,number,number,number][]=[[-.4,1.1,-.25,.5,0xff7a8c],[.05,1.28,-.35,.66,0xff9a5c],[.45,1.12,-.2,.46,0xf2c14e],[.2,1.2,-.02,.3,0xff5f8f],[-.18,1.24,-.05,.34,0x52dccb],[-.62,1.0,-.1,.28,0xffb07a],[.68,1.0,-.35,.32,0x52dccb]]
  for(const [x,y,z,h,c] of reef) for(let i=0;i<5;i++){
    const a=i*1.26+x*9,r=h*.42
    s.loft('body',[[x,y-.12,z],[x+sin(a)*r*.5,y+h*.45,z+cos(a)*r*.5],[x+sin(a+.4)*r,y+h*(.8+.3*sin(i*7)),z+cos(a+.4)*r]],[.055,.046,.042,.036,.006],[deep,c,c],{sides:6,glow:[0,.1,.35],gloss:.3})
  }
  s.rough=(x,y,z)=>y>.85?.022*(cloud(x*9,y*9,z*9)-.5):0
  s.tint=(x,y,z,c)=>{
    c.multiplyScalar(.7+.5*cloud(x*8,y*8,z*8))
    const spot=cloud(x*5.5+9,y*5.5,z*5.5)
    if(y>.86) c.lerp(new T.Color(0xffd9a8),smooth(spot,.68,.76)*.75)
  }
  return s.build({cell:.045,soft:.045,sharp:40})
}
const crabHand=new T.Vector3()
export const krebs:Kind={
  id:'krebs',wade:2,name:'Korallenkrebs',role:'Panzer',biome:7,hp:320,poise:125,radius:.95,height:1.5,walk:1.5,run:3.8,turn:2.9,sight:15,
  ring:[3.2,5.6],give:.16,sturdy:true,lean:.8,pitch:120,rim:0xff9a8c,size:[.9,1.1],
  bits:{kind:'shard',colors:[0xff7a8c,0xf4cfa4,0x52dccb],gain:1.35},
  // Von vorn hält der Panzer, von hinten und der Seite liegt er offen.
  guard(f,blow) {
    const a=Math.atan2(blow.from.x-f.position.x,blow.from.z-f.position.z)-f.yaw
    const front=Math.abs(Math.atan2(sin(a),cos(a)))<1.05
    return front && f.mode!=='recover' && !blow.finisher?.42:1
  },
  strikes:[
    {id:'zange',near:0,far:3.5,windup:.72,hold:.36,recover:.95,damage:17,push:7,dash:1,contact:.5,cool:1.5,area:{form:'cone',reach:3.2,spread:.6},next:'hieb',chance:.45},
    {id:'hieb',near:0,far:3.6,windup:.5,hold:.34,recover:1,damage:13,push:8,contact:.45,chained:true,area:{form:'cone',reach:3.1,spread:1.2}},
    {id:'ambossschlag',near:0,far:3.8,windup:1.05,hold:.4,recover:1.3,damage:22,push:9,contact:.4,lock:.55,cool:3.2,firm:true,area:{form:'circle',reach:1.75,ahead:2.1},fire(f) {
      const x=f.position.x+sin(f.yaw)*2.1,z=f.position.z+cos(f.yaw)*2.1
      f.cry('impact');f.dust(18,5.5,x,z)
    }},
    {id:'seitlauf',near:4,far:10,windup:.85,hold:.85,recover:.9,damage:15,push:9,dash:8,sweep:true,contact:.94,lock:.6,unblockable:true,cool:4.5,tall:1.2,area:{form:'line',reach:8.6,width:1.35},run(f,k) {if(k>0 && Math.random()<.4) f.dust(2,2)}}
  ],
  model:crabModel,
  animate(f,rig):Animator {
    const legs=['L','R'].flatMap(n=>[0,1,2].map(i=>({hip:'hip'+n+i,knee:'knee'+n+i,ankle:'tip'+n+i,bend:[n==='L'?-.35:.35,1,0] as V3,phase:((i+(n==='L'?0:1))%2)*.5+i*.06,
      toe:[(n==='L'?-1:1)*1.63,0,(.16-i*.34)*1.62] as V3})))
    const gait=new Gait(rig,legs,{stride:1.15,lift:.2,swing:.42,pitch:0})
    const big=new Hand(rig,'armL','foreL','clawL',[-.7,.6,-.2]),small=new Hand(rig,'armR','foreR','clawR',[.7,.6,-.2])
    let roll=0
    return {
      reset() {gait.reset();big.reset();small.reset()},
      pose(dt,t,s) {
        const a=gait.phase*PI*4,w=Math.min(1,s.pace*2.2),{coil,snap,follow}=s,rush=s.act==='seitlauf',slam=s.act==='ambossschlag',chop=s.act==='hieb'
        roll=damp(roll,rush?coil+snap*(1-follow):0,10,dt)
        rig.move('body',0,w*.035*sin(a)-s.stun*.3-s.dead*.4+.02*sin(t*1.8)+(slam?.16*coil-.2*snap:-.1*coil)-roll*.1,0)
        rig.turn('body',(slam?-.3*coil+.22*snap:.05*coil)+s.stun*.1+s.dead*.3,chop?.5*coil-.55*snap:0,w*.04*sin(a*.5)+s.stun*.14*sin(t*3)+roll*.12)
        for(const n of ['L','R']) {
          rig.turn('eye'+n,.14*sin(t*1.7+(n==='L'?0:2))+s.stun*.6+s.hurt*-.9+.35*coil,.2*sin(t*1.1+(n==='L'?1:0)),(n==='L'?-1:1)*(.05+s.stun*.5))
          rig.turn('thumb'+n,0,(n==='L'?-1:1)*(-.12-.1*sin(t*2.3+(n==='L'?0:1.4))*s.alert-.65*coil+.14*snap))
        }
        // Scheren in Modellkoordinaten: Deckung, Ausholen, Zustoßen.
        const up=s.alert*.16-s.stun*.5
        crabHand.set(-.86+.1*sin(t*1.4),.82+up+.04*sin(t*1.9),1.08)
        let dx=.42,dy=-.12,dz=1
        if(s.act==='zange'){crabHand.x+=-.1*coil+.55*snap;crabHand.y+=.12*coil+.1*snap;crabHand.z+=-.62*coil+.85*snap;dx=.42-.4*snap}
        if(chop){crabHand.x+=-.75*coil+1.5*snap;crabHand.y+=.1*coil+.1*snap;crabHand.z+=-.5*coil+.5*snap;dx=-.5*coil+1.1*snap;dz=.9}
        if(slam){crabHand.x+=.2*coil+.6*snap;crabHand.y+=1.25*coil-.2*snap;crabHand.z+=-.55*coil+.75*snap;dx=.15;dy=.75*coil-.5*snap}
        if(rush){crabHand.x+=.3*roll;crabHand.y+=.1*roll;dx=.9*roll+.4}
        big.aim(crabHand,dx,dy,dz)
        crabHand.set(.9+.08*sin(t*1.7+1),.74+up*.6,.98)
        if(!slam){crabHand.x-=.3*coil*Number(!rush);crabHand.z+=.1*coil-.12*snap}
        small.aim(crabHand,-.4,-.08,1)
      },
      limbs(dt,_t,s) {
        gait.air=damp(gait.air,s.dead*.7,10,dt)
        gait.update(dt,f.position,f.yaw,f.vel.x,f.vel.z,s.spin,f.scale,f.field.floor)
        const rate=f.mode==='strike'?34:11
        big.update(dt,rate,f.scale);small.update(dt,rate,f.scale)
      }
    }
  }
}

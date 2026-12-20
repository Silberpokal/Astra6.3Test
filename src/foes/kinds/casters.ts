import * as T from 'three/webgpu'
import { clamp, mix, smooth, tau } from '../../geometry'
import { cloud, Sculpt, type V3 } from '../sculpt'
import { Gait, Tail } from '../rig'
import type { Animator, Foe, Kind } from '../foe'
import { quadruped } from './beasts'

const {sin,cos,PI}=Math,damp=T.MathUtils.damp
const from=new T.Vector3()

/** Wurf, der nach `time` Sekunden genau auf (x,z) landet. */
function lob(f:Foe,bone:string,at:V3,x:number,z:number,time:number,o:{radius:number,blast:number,damage:number,color:number}) {
  f.point(from,bone,...at)
  const g=15,y=f.field.floor(x,z)
  f.field.shots.fire(f,{from,velocity:new T.Vector3((x-from.x)/time,(y-from.y)/time+g*time/2,(z-from.z)/time),gravity:g,life:time+.4,...o})
}

// ---------------------------------------------------------------- Glutspucker

function spitterModel() {
  const s=new Sculpt(),ash=0x3a3036,basalt=0x1c1719,belly=0x8a4a35,lava=0xff5a14
  s.bone('body',null,[0,.5,-.22]);s.bone('chest','body',[0,.52,.24]);s.bone('neck','chest',[0,.58,.56]);s.bone('head','neck',[0,.68,.84]);s.bone('jaw','head',[0,.58,.86]);s.bone('sac','neck',[0,.46,.7])
  s.limb('body',[0,.5,-.5],[0,.5,-.02],.23,.27,ash,{k:.14})
  s.blob('chest',[0,.52,.27],[.3,.24,.32],belly,{c2:ash,k:.14})
  s.limb('neck',[0,.55,.5],[0,.66,.82],.2,.17,ash,{k:.12})
  s.blob('head',[0,.72,.92],[.22,.12,.22],ash,{k:.08})
  s.limb('head',[0,.69,1.0],[0,.66,1.26],.16,.11,ash,{k:.08})
  s.blob('jaw',[0,.555,1.0],[.17,.05,.24],belly,{k:.03})
  s.limb('jaw',[0,.555,1.05],[0,.56,1.24],.1,.07,belly,{k:.04})
  // Kehlsack: im Ruhezustand matt, vor dem Wurf weiß glühend.
  s.blob('sac',[0,.43,.74],[.19,.17,.23],0xe8551e,{c2:0x7a2a1a,k:.07,glow:.5,gloss:.5})
  s.carve([0,.615,1.14],[.12,.02,.2],0x5a0f06,{k:.02,glow:.6})
  for(const a of [-1,1]){
    s.blob('head',[a*.14,.81,.94],[.07,.06,.08],ash,{k:.05})
    s.carve([a*.175,.82,.98],[.03,.026,.04],0x0a0504,{turn:[0,a*.7,a*.3]})
    s.orb('head',[a*.175,.82,.975],[.026,.02,.026],0xffa41a,1.5)
    s.loft('head',[[a*.13,.86,.86],[a*.2,.98,.72],[a*.22,1.08,.56]],[.045,.032,.004],[basalt,0x5a4b4b],{gloss:.4})
    s.loft('head',[[a*.2,.76,.84],[a*.32,.8,.72],[a*.38,.86,.6]],[.038,.026,.004],[basalt,0x5a4b4b],{gloss:.4})
    for(const [n,front,z] of [['f',true,.36],['h',false,-.46]] as const){
      const q=n+(a<0?'L':'R')
      s.bone(q+'1',front?'chest':'body',[a*.22,.46,z]);s.bone(q+'2',q+'1',[a*.52,.5,z+(front?.06:-.02)]);s.bone(q+'3',q+'2',[a*.58,.13,z+.1])
      s.limb(q+'1',[a*.2,.46,z],[a*.52,.5,z+(front?.06:-.02)],.12,.09,ash,{k:.08})
      s.limb(q+'2',[a*.52,.5,z+(front?.06:-.02)],[a*.58,.14,z+.1],.09,.065,ash,{c2:basalt,k:.05})
      s.blob(q+'3',[a*.6,.05,z+.16],[.1,.05,.12],basalt,{k:.05})
      for(let i=0;i<4;i++) s.loft(q+'3',[[a*(.54+i*.045),.05,z+.22],[a*(.52+i*.06),.045,z+.31],[a*(.51+i*.07),.005,z+.38]],[.024,.018,.002],[basalt,0xc9a98a],{sides:5})
    }
  }
  const tail:V3[]=[[0,.5,-.62],[0,.42,-.9],[0,.32,-1.2],[0,.26,-1.48],[0,.28,-1.75]]
  for(let i=0;i<4;i++){
    s.bone('tail'+i,i?'tail'+(i-1):'body',tail[i])
    s.limb('tail'+i,tail[i],tail[i+1],[.21,.16,.11,.07][i],[.16,.11,.07,.02][i],ash,{k:.08})
  }
  s.rough=(x,y,z)=>.018*(cloud(x*16,y*16,z*16)-.5)
  s.tint=(x,y,z,c,ny)=>{
    c.multiplyScalar(.65+.6*cloud(x*10,y*10,z*10))
    const crack=Math.abs(cloud(x*7+4,y*7,z*7)-.5)+Math.abs(cloud(x*15,y*15,z*15)-.5)*.35
    if(ny>-.2 && y>.3) c.lerp(new T.Color(lava),(1-smooth(crack,.02,.075))*.95)
  }
  // Basaltplatten in Reihen auf dem Rücken.
  for(let i=0;i<9;i++) for(const a of [-1,0,1]){
    const z=.5-i*.2,w=1-Math.abs(i-3)*.09,y=.73-Math.max(0,i-4)*.075-Math.abs(a)*.06,bone=z>.1?'chest':z>-.6?'body':z>-.9?'tail0':z>-1.2?'tail1':'tail2'
    s.loft(bone,[[a*.15*w,y-.05,z+.04],[a*.19*w,y+.06,z-.02],[a*.2*w,y+(a?.13:.22)*w,z-.12]],[[.085*w,.05],[.065*w,.032],[.004,.004]],[basalt,0x45393c,lava],{side:[1,0,0],sides:5,rings:5,gloss:.35,glow:[0,0,.9]})
  }
  return s.build({cell:.036,soft:.045,sharp:40})
}
export const spucker:Kind={
  id:'spucker',name:'Glutspucker',role:'Fernkämpfer',biome:1,hp:160,poise:60,radius:.62,height:1.1,walk:1.3,run:4.4,turn:4,sight:24,
  ring:[7.5,12],give:.5,ranged:true,lean:.95,sleeps:true,pitch:130,rim:0xff7a2e,size:[1.08,1.32],
  bits:{kind:'shard',colors:[0xff6a1e,0x3a3036,0xffc04a],gain:1.8},
  strikes:[
    {id:'glut',near:4.5,far:17,windup:1,hold:.9,recover:.55,damage:0,push:5,aim:'spot',contact:.99,lock:.78,cool:1.5,weight:2,area:{form:'circle',reach:1.7},start(f) {
      lob(f,'head',[0,-.05,.45],f.spot.x,f.spot.z,.88,{radius:.24,blast:1.7,damage:13,color:0xff7a24})
      f.cry('shot')
    }},
    {id:'regen',near:5,far:17,windup:1.3,hold:1.15,recover:.8,damage:0,push:5,aim:'spot',contact:.99,lock:.7,cool:6,area:{form:'circle',reach:3.2},start(f) {
      const turn=Math.random()*tau
      for(let i=0;i<5;i++){
        const a=turn+i*tau/4,r=i===4?0:2
        lob(f,'head',[0,-.05,.45],f.spot.x+sin(a)*r,f.spot.z+cos(a)*r,1.02+i*.03,{radius:.2,blast:1.35,damage:9,color:0xff7a24})
      }
      f.cry('shot')
    }},
    {id:'odem',near:0,far:4,windup:.85,hold:.75,recover:1,damage:14,push:6,contact:.28,unblockable:true,cool:2.6,weight:2.4,area:{form:'cone',reach:4.4,spread:.5},run(f,k) {
      if(k<0) return
      for(let i=0;i<3;i++){
        f.point(from,'jaw',0,.04,.4)
        const a=f.yaw+(Math.random()-.5)*.8,v=8+Math.random()*4
        f.field.motes.emit('light',from.x,from.y,from.z,sin(a)*v,(Math.random()-.4)*2,cos(a)*v,Math.random()<.4?0xffd05a:0xff5a14,2.8,.16,.5)
      }
    }}
  ],
  model:spitterModel,
  animate(f,rig) {
    const specs=[-1,1].flatMap(a=>{
      const n=a<0?'L':'R'
      return [['f',.36,a<0?0:.5],['h',-.46,a<0?.5:0]].map(([k,z,phase])=>({hip:`${k}${n}1`,knee:`${k}${n}2`,ankle:`${k}${n}3`,bend:[a*.4,1,0] as V3,phase:phase as number,toe:[a*.6,0,(z as number)+.16] as V3}))
    })
    return quadruped(f,rig,specs,{stride:1.25,lift:.14,bound:.03,crouch:.06,lie:.2,tail:['tail0','tail1','tail2','tail3'],sway:.3},(r,s,t)=>{
      const {coil,snap,follow}=s,breath=s.act==='odem',pump=coil*.16*sin(t*19)
      rig.bone('sac').scale.setScalar(1+.14*sin(t*2)*s.alert+coil*.75-snap*.2+pump)
      r.turn('chest',-.22*coil+.12*snap)
      r.turn('neck',breath?-.4*coil+.28*snap:-.62*coil+.5*snap*(1-follow))
      r.turn('head',breath?.1*coil-.1*snap:-.25*coil+.1*snap,breath?.34*sin(t*9)*snap*(1-follow):0)
      r.turn('jaw',breath?.15*coil+.72*snap*(1-follow*.6):.12*coil+.85*snap*(1-follow))
      r.move('body',0,.02*coil,-.12*coil+.1*snap)
    })
  }
}

// ---------------------------------------------------------------- Laternenkröte

function toadModel() {
  const s=new Sculpt(),skin=0x3f6a4f,dark=0x1e3a33,belly=0xd9d6a0,glow=0x8dffb2
  s.bone('body',null,[0,.62,-.1]);s.bone('chest','body',[0,.66,.25]);s.bone('head','chest',[0,.84,.44]);s.bone('jaw','head',[0,.72,.5]);s.bone('sac','jaw',[0,.6,.62])
  s.blob('body',[0,.64,-.14],[.54,.46,.52],skin,{k:.2})
  s.blob('chest',[0,.6,.22],[.5,.42,.4],belly,{c2:skin,k:.2})
  s.blob('head',[0,.9,.48],[.44,.22,.36],skin,{k:.12})
  s.blob('jaw',[0,.7,.52],[.42,.13,.35],belly,{k:.03})
  s.blob('sac',[0,.6,.6],[.3,.16,.22],belly,{c2:0xb9c98a,k:.08})
  s.carve([0,.782,.74],[.38,.014,.2],0x2a0f18,{k:.015})
  for(const a of [-1,1]){
    const n=a<0?'L':'R'
    s.blob('head',[a*.27,1.07,.5],[.135,.13,.135],skin,{k:.06})
    s.orb('head',[a*.315,1.1,.585],[.108,.108,.095],0xf2c53a,.5,1)
    s.orb('head',[a*.345,1.1,.668],[.06,.022,.02],0x120a08,0,1,[0,a*.35,0])
    s.bone('f'+n+'1','chest',[a*.4,.5,.34]);s.bone('f'+n+'2','f'+n+'1',[a*.58,.36,.42]);s.bone('f'+n+'3','f'+n+'2',[a*.52,.1,.6])
    s.limb('f'+n+'1',[a*.38,.5,.32],[a*.58,.36,.42],.13,.1,skin,{k:.1})
    s.limb('f'+n+'2',[a*.58,.36,.42],[a*.52,.12,.6],.095,.07,skin,{c2:dark,k:.05})
    s.blob('f'+n+'3',[a*.52,.045,.68],[.11,.04,.13],dark,{k:.05})
    s.bone('h'+n+'1','body',[a*.42,.5,-.36]);s.bone('h'+n+'2','h'+n+'1',[a*.78,.66,.02]);s.bone('h'+n+'3','h'+n+'2',[a*.7,.13,-.4])
    s.limb('h'+n+'1',[a*.4,.5,-.36],[a*.78,.64,.02],.23,.16,skin,{k:.12})
    s.limb('h'+n+'2',[a*.78,.64,.02],[a*.7,.15,-.4],.14,.08,skin,{c2:dark,k:.07})
    s.blob('h'+n+'3',[a*.72,.05,-.16],[.12,.045,.3],dark,{k:.05})
    for(let i=0;i<3;i++){
      s.loft('f'+n+'3',[[a*(.48+i*.04),.04,.74],[a*(.45+i*.07),.02,.9]],[.03,.02],[dark,glow],{glow:[0,.3],sides:6})
      s.loft('h'+n+'3',[[a*(.67+i*.05),.04,.06],[a*(.64+i*.085),.02,.28]],[.036,.024],[dark,glow],{glow:[0,.3],sides:6})
    }
  }
  // Angel mit Laterne über der Stirn.
  const rod:V3[]=[[0,1.08,.36],[0,1.42,.22],[0,1.78,.34],[0,1.92,.68],[0,1.86,.98]]
  for(let i=0;i<4;i++) s.bone('rod'+i,i?'rod'+(i-1):'head',rod[i])
  s.loft(['rod0','rod1','rod2','rod3'],rod,[.06,.045,.034,.026,.02],[skin,dark,0x2a5a48],{sides:8,rings:18})
  s.bone('lamp','rod3',[0,1.86,1])
  s.loft('lamp',[[0,1.87,1],[0,1.79,1]],[.006],[dark],{sides:4})
  for(const y of [1.79,1.4]) s.loft('lamp',[[0,y+.035,1],[0,y,1],[0,y-.035,1]],[.05,.12,.07],[0x1a1512,0xc79a3f],{sides:8,gloss:.7,rings:6})
  s.orb('lamp',[0,1.6,1],[.1,.14,.1],glow,1.4)
  for(let i=0;i<6;i++){const a=i*tau/6;s.loft('lamp',[[sin(a)*.1,1.78,1+cos(a)*.1],[sin(a)*.17,1.6,1+cos(a)*.17],[sin(a)*.1,1.41,1+cos(a)*.1]],[.01],[0xc79a3f],{sides:4,gloss:.8})}
  s.loft('lamp',[[0,1.38,1],[.01,1.26,1.01],[-.01,1.12,1]],[[.03,.006],[.035,.006],[.02,.003]],[0xd23a3a,0x8f1f2a],{side:[1,0,0]})
  // Zunge: liegt im Maul und schnellt durch Strecken nach vorn.
  s.bone('tongue','jaw',[0,.765,.62])
  s.loft('tongue',[[0,.765,.6],[0,.765,.8],[0,.765,1.0],[0,.765,1.1]],[[.05,.02],[.036,.018],[.05,.024],[.07,.03]],[0xb23a5a,0xff7f9d],{side:[1,0,0],gloss:1})
  s.rough=(x,y,z)=>y>.5 && z<.75 && !(y>.96 && z>.3)?.034*smooth(cloud(x*9,y*9,z*9),.55,.8):0
  s.tint=(x,y,z,c)=>{
    const wart=smooth(cloud(x*9,y*9,z*9),.58,.78)
    if(y>.55 && z<.78){c.multiplyScalar(.7+.5*cloud(x*5,y*5,z*5));c.lerp(new T.Color(0x9fe0a0),wart*.65)}
  }
  s.grow({count:34,seed:61,style:'leaf',flow:[0,.3,-1],lift:.4,length:.3,width:.22,bend:.1,colors:[0x4f8a4a,0x2f6a48,0x86b25a],where:(_,y,z,_a,ny)=>ny>.55 && y>.95 && z<.15?1:0})
  for(const [x,z,h] of [[-.18,-.3,.2],[.2,-.4,.26],[.02,-.22,.15]]){
    s.loft('body',[[x,1.02,z],[x*1.1,1.12+h,z]],[.02,.015],[0xd9e8d0])
    s.loft('body',[[x*1.1,1.1+h,z],[x*1.1,1.15+h,z],[x*1.1,1.21+h,z]],[.08,.06,.006],[0x3ac88a,glow],{sides:9,glow:[.3,.9]})
  }
  return s.build({cell:.042,soft:.06,sharp:36})
}
export const kroete:Kind={
  id:'kroete',wade:2,name:'Laternenkröte',role:'Unterstützer',biome:6,hp:225,poise:80,radius:.72,height:1.35,walk:1.2,run:4.2,turn:3.6,sight:17,
  ring:[6.5,10.5],give:.35,lean:.8,sleeps:true,pitch:88,rim:0x8dffb2,size:[1,1.25],
  bits:{kind:'light',colors:[0x8dffb2,0xd8ffb0],gain:2.2},
  strikes:[
    {id:'segen',near:0,far:99,windup:1.5,hold:.5,recover:.8,damage:0,push:0,contact:.2,support:true,cool:8,area:{form:'circle',reach:0},
      when:f=>f.field.foes.some(o=>o!==f && o.alive && o.hp<o.max*.7 && o.position.distanceTo(f.position)<14),
      run(f,k) {
        if(k>0 || Math.random()>.5) return
        f.point(from,'lamp',0,-.25,0)
        const a=Math.random()*tau
        f.field.motes.emit('light',from.x+sin(a)*1.2,from.y+(Math.random()-.5),from.z+cos(a)*1.2,-sin(a)*2.6,0,-cos(a)*2.6,0x8dffb2,2.6,.06,.5)
      },
      fire(f) {
        f.cry('heal')
        for(const o of f.field.foes) if(o!==f && o.alive && o.position.distanceTo(f.position)<14){
          o.hp=Math.min(o.max,o.hp+o.max*.35);o.charm=6
          for(let i=0;i<14;i++){const a=i*tau/14;f.field.motes.emit('light',o.position.x+sin(a)*o.radius,o.position.y+.2,o.position.z+cos(a)*o.radius,0,1.8+Math.random(),0,0x8dffb2,2.6,.07,.8)}
        }
      }},
    {id:'zunge',near:0,far:5,windup:.62,hold:.34,recover:.8,damage:11,push:-7,contact:.34,lock:.62,cool:2,weight:2,area:{form:'line',reach:5.2,width:.42}},
    {id:'bauch',near:3,far:8,windup:.95,hold:.75,recover:1.2,damage:18,push:8,aim:'spot',leap:2.6,contact:.94,lock:.6,unblockable:true,cool:5,area:{form:'circle',reach:2.1},fire(f) {f.cry('impact');f.dust(22,6)}},
    {id:'irrlicht',near:5,far:15,windup:.9,hold:.4,recover:.7,damage:0,push:3,contact:.2,lock:.8,cool:3.4,weight:1.4,area:{form:'cone',reach:3,spread:.5},fire(f) {
      for(const a of [-.55,.55]){
        f.point(from,'lamp',0,-.2,.1)
        f.field.shots.fire(f,{from,velocity:new T.Vector3(sin(f.yaw+a)*6.5,1.2,cos(f.yaw+a)*6.5),radius:.2,life:3.2,damage:8,color:0x8dffb2,homing:2.2})
      }
      f.cry('shot')
    }}
  ],
  model:toadModel,
  animate(f,rig):Animator {
    const gait=new Gait(rig,['L','R'].flatMap(n=>{
      const a=n==='L'?-1:1
      return [{hip:`f${n}1`,knee:`f${n}2`,ankle:`f${n}3`,bend:[a*.8,.4,-.6] as V3,phase:.06,toe:[a*.52,0,.68] as V3},
        {hip:`h${n}1`,knee:`h${n}2`,ankle:`h${n}3`,bend:[a*.7,.9,.6] as V3,phase:0,toe:[a*.72,0,-.16] as V3}]
    }),{stride:2.1,lift:.34,swing:.5,pitch:.2}),rod=new Tail(rig,['rod0','rod1','rod2','rod3'],.8)
    let tongue=0
    return {
      reset() {gait.reset();tongue=0},
      pose(dt,t,s) {
        const {coil,snap,follow}=s,hop=Math.max(0,sin(gait.phase*PI*2))*Math.min(1,s.pace*2.5)
        const leap=s.act==='bauch',lick=s.act==='zunge',bless=s.act==='segen',croak=Math.max(0,sin(t*1.1+f.scale*30))**6*(1-s.alert*.6)
        rig.move('body',0,hop*.3+.02*sin(t*1.8)-s.rest*.16-s.stun*.14-s.dead*.25-(leap?.2*coil:0),lick?-.16*coil+.14*snap:0)
        rig.turn('body',-.22*hop+(leap?-.1*coil+.2*follow:lick?-.12*coil+.16*snap:0)+s.dead*.2,0,s.stun*.12*sin(t*3.2)+s.dead*.5)
        rig.turn('chest',.03*sin(t*1.8)+(bless?-.3*(coil+snap):0)-s.hurt*.3)
        rig.turn('head',-.05*s.alert+(lick?-.2*coil+.1*snap:0)+(bless?-.25*coil:0)+s.stun*.25+s.rest*.12,(1-s.alert)*.2*sin(t*.5),s.stun*.2*sin(t*4))
        rig.turn('jaw',(lick||s.act==='irrlicht'?.12*coil+.5*snap*(1-follow):0)+s.hurt*.3+s.stun*.25+(bless?.2*snap:0))
        rig.bone('sac').scale.setScalar(1+.07*sin(t*2.4)+croak*.6+(bless||s.act==='irrlicht'?.7*coil:0))
        tongue=lick && f.mode==='strike'?snap*(1-smooth(follow,.3,1)):damp(tongue,0,22,dt)
        rig.bone('tongue').scale.set(1+tongue*.3,1+tongue*.3,Math.max(.02,tongue*9.4))
        rod.update(dt,t,-.04+(bless?-.14*coil+.24*snap:0)+.12*hop+s.stun*.2,0,s.spin,.07,1.7)
        rig.turn('lamp',.3*sin(t*1.9)-.3*hop,0,.2*sin(t*1.3))
      },
      limbs(dt,_t,s) {
        gait.air=damp(gait.air,s.dead?.6:Math.min(1,f.alt*2),16,dt)
        gait.update(dt,f.position,f.yaw,f.vel.x,f.vel.z,s.spin,f.scale,f.field.floor)
      }
    }
  }
}

// ---------------------------------------------------------------- Sternmanta

function mantaModel() {
  const s=new Sculpt(),deep=0x2a1c55,rose=0xff8fd0,milk=0xf6e6ff,star=0xffd9f4
  s.bone('body',null,[0,.35,0]);s.bone('head','body',[0,.35,.42])
  s.blob('body',[0,.35,.02],[.36,.16,.62],milk,{c2:deep,k:.12,gloss:.6})
  s.blob('head',[0,.36,.52],[.27,.12,.26],milk,{c2:deep,k:.1,gloss:.6})
  s.carve([0,.33,.77],[.17,.045,.1],0x140a2a,{k:.03})
  for(const a of [-1,1]){
    const n=a<0?'L':'R'
    s.orb('head',[a*.25,.37,.6],[.03,.036,.045],rose,1.5)
    s.bone('horn'+n,'head',[a*.17,.34,.72])
    s.loft('horn'+n,[[a*.16,.34,.68],[a*.21,.31,.88],[a*.15,.27,1.04]],[[.06,.02],[.07,.016],[.015,.006]],[deep,rose],{side:[0,1,0],glow:[0,.5]})
    s.bone('wing0'+n,'body',[a*.26,.36,0]);s.bone('wing1'+n,'wing0'+n,[a*.72,.37,-.02]);s.bone('wing2'+n,'wing1'+n,[a*1.18,.36,-.12])
    // Breite Schwinge in zwei Lagen, oben Nachthimmel, unten Perlmutt.
    for(const top of [1,0]){
      const rows=Array.from({length:9},(_,j)=>{
        const v=j/8
        return Array.from({length:17},(_,i):V3=>{
          const u=i/16,x=.18+u*1.62,front=.58*(1-u)**.75+.02-u*.2,back=-.62*(1-u)**.9-.16-.34*u+.1*sin(u*PI*3)*(1-u)
          const z=mix(front,back,v),thick=.085*(1-u)**1.4*sin(PI*clamp(v,.02,.98))
          return [a*x,.35+(top?thick:-thick*.7)+.03*sin(u*4),z]
        })
      })
      s.sheet(rows,u=>{
        const f=u*3.1-.35
        return f<0?[['body',-f*2.6],['wing0'+n,1+f]]:f<1?[['wing0'+n,1-smooth(f,0,1)],['wing1'+n,smooth(f,0,1)]]:[['wing1'+n,1-smooth(f,1,2)],['wing2'+n,smooth(f,1,2)]]
      },(u,v)=>{
        const rim=v<.07||v>.93||u>.94
        if(!top) return rim?rose:milk
        const sparkle=cloud(u*31,v*17,a*9)
        return rim?rose:sparkle>.84?star:new T.Color(deep).lerp(new T.Color(0x6a3fb0),smooth(cloud(u*5,v*4,3),.4,.75))
      },{gloss:.7,glow:(u,v)=>top?(v<.07||v>.93||u>.94?.75:cloud(u*31,v*17,a*9)>.84?1.1:.04):(v<.07||v>.93?.4:.05)})
    }
    s.loft('body',[[a*.1,.46,-.3],[a*.13,.6,-.48],[a*.12,.66,-.66]],[[.05,.012],[.06,.01],[.004,.004]],[deep,rose],{side:[0,.4,1],glow:[0,.4]})
  }
  const tail:V3[]=[[0,.35,-.55],[0,.36,-.95],[0,.36,-1.35],[0,.36,-1.75],[0,.38,-2.15]]
  for(let i=0;i<4;i++) s.bone('tail'+i,i?'tail'+(i-1):'body',tail[i])
  s.loft(['tail0','tail1','tail2','tail3'],tail,[.09,.04,.028,.02,.014],[deep,0x6a3fb0,rose],{glow:[0,.2,.8],rings:22})
  for(let i=0;i<5;i++){const a=i*tau/5;s.loft('tail3',[[0,.38,-2.12],[sin(a)*.09,.38+cos(a)*.09,-2.2],[sin(a)*.2,.38+cos(a)*.2,-2.16]],[.03,.026,.002],[rose,star],{sides:5,glow:1.2})}
  s.tint=(x,y,z,c,ny)=>{if(ny>.2 && cloud(x*26,y*26,z*26)>.8) c.set(star)}
  return s.build({cell:.034,soft:.07,sharp:40})
}
export const manta:Kind={
  id:'manta',name:'Sternmanta',role:'Flieger',biome:4,hp:125,poise:42,radius:.75,height:.95,walk:2.6,run:7,turn:3.8,sight:25,
  ring:[6,10],give:.7,hover:1.9,pitch:260,rim:0xff9fe0,size:[.9,1.2],
  bits:{kind:'light',colors:[0xff9fe0,0xffe3f6,0x9a7bff],gain:2.2},
  strikes:[
    {id:'sturz',near:4.5,far:12,windup:1,hold:.8,recover:1.35,damage:14,push:7,dash:11.5,sweep:true,contact:.93,lock:.66,cool:2.4,weight:2,tall:1.5,area:{form:'line',reach:12,width:.95},run(f,k) {
      // Steigt auf, kippt ab und streicht knapp über dem Boden entlang.
      if(k<0) f.hover=mix(f.hover,3.1,.05)
      else f.hover=k<.75?mix(3.1,.25,smooth(k,0,.42)):mix(.25,.7,smooth(k,.75,1))
      if(k>0 && Math.random()<.8) f.field.motes.emit('light',f.position.x,f.position.y+.4,f.position.z,0,.5,0,0xff9fe0,2.4,.09,.6)
    }},
    {id:'sterne',near:5,far:16,windup:1.05,hold:.5,recover:.8,damage:0,push:3,contact:.2,lock:.85,cool:3,weight:1.3,area:{form:'cone',reach:3.4,spread:.7},fire(f) {
      for(const a of [-.7,0,.7]){
        f.point(from,'head',0,-.05,.4)
        f.field.shots.fire(f,{from,velocity:new T.Vector3(sin(f.yaw+a)*9,1.4-Math.abs(a)*1.5,cos(f.yaw+a)*9),radius:.16,life:2.2,damage:8,color:0xff9fe0,homing:2.6})
      }
      f.cry('shot')
    }}
  ],
  model:mantaModel,
  animate(f,rig):Animator {
    const tail=new Tail(rig,['tail0','tail1','tail2','tail3'],1.2)
    let beat=Math.random()*9,bank=0,power=.6
    return {
      pose(dt,t,s) {
        const {coil,snap,follow}=s,dive=s.act==='sturz'
        power=damp(power,s.stun>.4?1.4:dive?1.2*coil+.1*snap+.5:.55+s.pace*.5+coil*.5,5,dt)
        beat+=dt*(2.3+power*2.6)
        bank=damp(bank,clamp(-s.spin*.3,-.75,.75),4,dt)
        const flap=sin(beat)
        rig.move('body',0,-.12*flap*power-s.stun*.1,-.2*coil)
        rig.turn('body',(dive?-.55*coil+.75*snap*(1-follow)-.3*follow*snap:-.28*coil+.2*snap)+.07*cos(beat)*power+s.pace*.1-s.hurt*.5+s.dead*.6,0,bank+s.stun*.4*sin(t*5)+s.dead*1.4)
        rig.turn('head',(dive?.3*coil-.25*snap:0)+s.stun*.3,.2*sin(t*.8)*(1-s.alert))
        for(const a of [-1,1]){
          const n=a<0?'L':'R',fold=dive?.75*snap*(1-follow):0
          for(let i=0;i<3;i++) rig.turn(`wing${i}${n}`,.12*cos(beat-i*.8)*power,a*fold*.28,a*(([.34,.36,.5][i])*sin(beat-i*.85)*power*(1-fold)+(dive?.3*coil:.18*coil)-fold*.12-s.stun*.25-s.dead*.4))
          rig.turn('horn'+n,.2*sin(t*2+a),a*(.1+.35*coil),0)
        }
        tail.update(dt,t,.05*sin(beat-1)+s.pace*-.06+.2*coil-.2*snap,0,s.spin,.16,2.2)
      }
    }
  }
}

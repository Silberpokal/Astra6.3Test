import * as T from 'three/webgpu'
import { smooth, tau } from '../../geometry'
import { Sculpt, type V3 } from '../sculpt'
import { Hand, Tail, type Rig } from '../rig'
import type { Animator, Kind, Signal } from '../foe'

const {sin,cos}=Math,damp=T.MathUtils.damp
const ink=0x181226,night=0x2c2248,pale=0xe9e2d6,violet=0xb44dff
const p=new T.Vector3(),d=new T.Vector3()

/** Haltung der Waffe: Griff und Klingenrichtung in Modellkoordinaten. */
export type Hold={at:V3,dir:V3}
/** Zwischen Deckung, Ausholen und Schlag überblenden. */
export function wield(hand:Hand,s:Signal,guard:Hold,coil:Hold,snap:Hold,sway:V3=[0,0,0],up:V3=[0,1,0]) {
  const c=s.coil,n=Math.min(1-c,s.snap),g=1-c-n
  p.set(0,0,0);d.set(0,0,0)
  for(const [h,w] of [[guard,g],[coil,c],[snap,n]] as const){
    p.x+=h.at[0]*w;p.y+=h.at[1]*w;p.z+=h.at[2]*w
    d.x+=h.dir[0]*w;d.y+=h.dir[1]*w;d.z+=h.dir[2]*w
  }
  p.x+=sway[0];p.y+=sway[1];p.z+=sway[2]
  hand.aim(p,d.x,d.y,d.z,...up)
}

/** Ausgefranster Umhang: oben Stoff, unten Rauch. */
function cloak(s:Sculpt,bones:string[],rings:{y:number,r:number,z:number}[],jag:number,color:(u:number,v:number)=>number,open=0) {
  const w=30,rows=rings.flatMap((g,j)=>{
    const next=rings[j+1]
    const steps=next?3:1
    return Array.from({length:steps},(_,k)=>{
      const t=k/steps,y=next?g.y+(next.y-g.y)*t:g.y,r=next?g.r+(next.r-g.r)*t:g.r,z=next?g.z+(next.z-g.z)*t:g.z,v=(j+t)/(rings.length-1)
      return Array.from({length:w+1},(_,i):V3=>{
        const a=open+i/w*(tau-open*2),fold=1+.13*v*sin(a*9+v*2)+.06*v*sin(a*17)
        const tip=v**3*jag*(.5+.5*sin(a*7+1.3)+.35*sin(a*13))
        return [sin(a)*r*fold,y-tip,cos(a)*r*fold+z]
      })
    })
  })
  s.sheet(rows,(_u,v)=>{
    const f=v*(bones.length-1),i=Math.min(bones.length-2,Math.floor(f)),t=smooth(f-i,0,1)
    return [[bones[i],1-t],[bones[i+1],t]]
  },color,{fray:(_,v)=>smooth(v,.42,1.02)*.98,gloss:.12})
}

function mask(s:Sculpt,y:number,z:number,r:number,eye:{w:number,h:number,tilt:number,gap:number},stroke:number) {
  s.blob('head',[0,y,z],[r*.82,r*1.08,r*.5],pale,{k:.015,gloss:.75})
  s.limb('head',[0,y+r*.1,z+r*.42],[0,y-r*.35,z+r*.58],r*.16,r*.1,pale,{k:.05,gloss:.75})
  for(const a of [-1,1]){
    s.carve([a*eye.gap,y+r*.12,z+r*.48],[eye.w,eye.h,r*.3],0x0a0612,{turn:[0,a*.35,a*eye.tilt],k:.012})
    s.orb('head',[a*eye.gap,y+r*.12,z+r*.36],[eye.w*.78,eye.h*.62,r*.1],violet,1.5,.8,[0,a*.35,a*eye.tilt])
  }
  s.paint([0,y+r*.72,z+r*.3],[r*.07,r*.42,r*.4],stroke)
}

// ---------------------------------------------------------------- Schattenklinge

function bladeModel() {
  const s=new Sculpt()
  s.bone('body',null,[0,1,0]);s.bone('chest','body',[0,1.3,0]);s.bone('head','chest',[0,1.62,.03])
  s.bone('hem0','body',[0,.86,0]);s.bone('hem1','hem0',[0,.56,-.03]);s.bone('hem2','hem1',[0,.3,-.06])
  s.limb('body',[0,.92,0],[0,1.22,0],.115,.13,ink,{k:.1})
  s.blob('chest',[0,1.38,0],[.215,.17,.135],ink,{c2:night,k:.1})
  s.limb('chest',[0,1.42,0],[0,1.6,.02],.09,.06,ink,{k:.08})
  s.blob('head',[0,1.72,0],[.135,.155,.145],ink,{k:.05})
  mask(s,1.71,.085,.155,{w:.05,h:.017,tilt:.42,gap:.058},0x7a1fc4)
  for(const a of [-1,1]) s.loft('head',[[a*.085,1.82,.05],[a*.15,1.96,.02],[a*.155,2.12,-.05]],[[.05,.02],[.035,.014],[.003,.003]],[ink,night],{side:[a,0,.3]})
  // Haar und Schal wehen nach.
  const hair:V3[]=[[0,1.8,-.1],[0,1.72,-.3],[0,1.55,-.5],[0,1.32,-.66]]
  for(let i=0;i<3;i++) s.bone('hair'+i,i?'hair'+(i-1):'head',hair[i])
  for(let k=0;k<7;k++){const x=(k-3)*.035;s.loft(['hair0','hair1','hair2'],hair.map(([,y,z],i):V3=>[x*(1+i*.9),y+.03*cos(k*2.1)*i,z-.03*sin(k*1.7)*i]),[[.04,.018],[.05,.016],[.035,.01],[.002,.002]],[ink,night,0x43306c],{fray:.75,side:[1,0,0]})}
  s.loft('chest',[[-.16,1.5,.07],[0,1.45,.15],[.16,1.5,.07],[.1,1.56,-.1],[-.1,1.56,-.1],[-.16,1.5,.06]],[[.06,.04]],[0x5b1f9a],{side:[0,1,0],rings:24})
  for(const a of [-1,1]){
    const n=a<0?'L':'R'
    s.bone('arm'+n,'chest',[a*.22,1.46,0]);s.bone('fore'+n,'arm'+n,[a*.3,1.2,.02]);s.bone('hand'+n,'fore'+n,[a*.32,.95,.1])
    s.blob('arm'+n,[a*.24,1.46,0],[.1,.085,.105],night,{k:.05,gloss:.4})
    s.limb('arm'+n,[a*.22,1.46,0],[a*.3,1.2,.02],.065,.052,ink,{k:.05})
    s.limb('fore'+n,[a*.3,1.2,.02],[a*.32,.98,.09],.052,.042,ink,{k:.04})
    s.blob('hand'+n,[a*.32,.95,.11],[.042,.045,.055],0x3a2d5c,{k:.03})
    // Weiter Ärmel, am Saum zerfasert.
    const ring=(t:number,r:number):V3[]=>Array.from({length:13},(_,i)=>{const b=i/12*tau;return [a*(.29+t*.04)+sin(b)*r,1.26-t*.26+cos(b)*r*.3-(t>.8?Math.max(0,-cos(b))*.16:0),.02+t*.07+cos(b)*r]})
    s.sheet([ring(0,.065),ring(.35,.085),ring(.7,.12),ring(1,.15)],()=>[['fore'+n,1]],(_u,v)=>v>.6?night:ink,{fray:(_,v)=>smooth(v,.5,1.1)*.8})
  }
  cloak(s,['body','hem0','hem1','hem2'],[{y:1.12,r:.15,z:0},{y:.82,r:.24,z:-.02},{y:.48,r:.36,z:-.07},{y:.12,r:.5,z:-.13}],.16,(u,v)=>u*30%6<1 && v>.1?0x4a2f86:v<.5?ink:night)
  // Klinge: dunkler Stahl, violett glimmende Schneide.
  const hx=.32,hy=.95,hz=.1
  s.loft('handR',[[hx,hy,hz-.17],[hx,hy,hz+.1]],[.018,.02],[0x3b1f66,0x1a1030],{sides:6})
  s.loft('handR',[[hx,hy,hz+.1],[hx,hy,hz+.125]],[[.055,.06]],[0xc9a24a],{sides:8,gloss:.9})
  const steel:V3[]=[[hx,hy,hz+.12],[hx,hy+.005,hz+.5],[hx,hy+.035,hz+.9],[hx,hy+.1,hz+1.24]]
  s.loft('handR',steel,[[.034,.009],[.032,.008],[.028,.007],[.002,.002]],[0x1a1526,0x35284f],{side:[0,1,0],sides:6,rings:14,gloss:1})
  s.loft('handR',steel.map(([x,y,z]):V3=>[x,y-.033,z]),[[.008,.006],[.01,.006],[.009,.005],[.001,.001]],[violet,0xd79aff],{side:[0,1,0],sides:5,rings:14,glow:1.5})
  return s.build({cell:.026,soft:.04,sharp:46})
}

/** Gleitender Körper mit Umhang: gemeinsam für Klinge und Schütze. */
function glide(rig:Rig,loose:number) {
  const hem=new Tail(rig,['hem0','hem1','hem2'],loose),hair=new Tail(rig,['hair0','hair1','hair2'],loose)
  let lean=0,side=0
  return (dt:number,t:number,s:Signal,vx:number,vz:number)=>{
    lean=damp(lean,vz*.055,7,dt);side=damp(side,vx*.05,7,dt)
    const breath=sin(t*1.9)
    rig.move('body',0,.05*sin(t*1.5)-s.stun*.28-s.dead*.35,0)
    rig.turn('body',lean+s.stun*.25+s.dead*.5-s.hurt*.25,0,-side+s.stun*.15*sin(t*3))
    rig.turn('chest',.05+breath*.02+s.stun*.45-s.hurt*.3,0,0)
    rig.turn('head',-lean*.8+s.stun*.4-s.hurt*.3+s.dead*-.5,(1-s.alert)*.5*sin(t*.6),.12*sin(t*.8)*(1-s.alert)+s.stun*.25*sin(t*4))
    hem.update(dt,t,.08+lean*1.1,0,s.spin,.1,2.6)
    hair.update(dt,t,-.12-lean*.7,0,s.spin,.16,2.2)
  }
}
const local=(yaw:number,x:number,z:number):[number,number]=>[x*cos(yaw)-z*sin(yaw),x*sin(yaw)+z*cos(yaw)]

export const klinge:Kind={
  id:'klinge',name:'Schattenklinge',role:'Duellant',biome:-1,hp:190,poise:76,radius:.42,height:1.95,walk:1.7,run:6.4,turn:7,sight:18,
  ring:[3.6,5.6],give:.65,evade:.3,blink:true,pitch:150,rim:0xb04dff,
  bits:{kind:'leaf',colors:[0x8f3fe0,0x2c1d4a,0xd9a4ff],gain:1.5},
  // Deckt sich gegen leichte Schläge von vorn und setzt sofort nach. Schwere Treffer brechen die Deckung.
  guard(f,blow) {
    if(f.mode!=='stalk' || blow.poise>=20 || Math.random()<.4) return 1
    const a=Math.atan2(blow.from.x-f.position.x,blow.from.z-f.position.z)-f.yaw
    return cos(a)>.4?.1:1
  },
  strikes:[
    {id:'schnitt',near:0,far:2.9,windup:.62,hold:.26,recover:.62,damage:12,push:4,dash:1.2,contact:.45,cool:1,weight:1.5,area:{form:'cone',reach:2.6,spread:.85},next:'rueck',chance:.65},
    {id:'rueck',near:0,far:3.2,windup:.4,hold:.26,recover:.85,damage:12,push:5,dash:1.1,contact:.45,chained:true,area:{form:'cone',reach:2.6,spread:.95}},
    {id:'stich',near:3.2,far:7.6,windup:.78,hold:.34,recover:.9,damage:15,push:6,dash:6.6,sweep:true,contact:.92,lock:.62,cool:2.8,weight:1.6,area:{form:'line',reach:7.2,width:.6}},
    {id:'sichel',near:0,far:2.8,windup:1,hold:.34,recover:1,damage:17,push:7,contact:.45,unblockable:true,cool:5,area:{form:'circle',reach:2.8},fire(f) {
      for(let i=0;i<16;i++){const a=i/16*tau;f.field.motes.emit('light',f.position.x+sin(a)*1.2,f.position.y+.9,f.position.z+cos(a)*1.2,cos(a)*6,0,-sin(a)*6,violet,2.6,.08,.3)}
    }}
  ],
  model:bladeModel,
  animate(f,rig):Animator {
    const flow=glide(rig,1.2),sword=new Hand(rig,'armR','foreR','handR',[.8,-.3,-.6]),free=new Hand(rig,'armL','foreL','handL',[-.8,-.3,-.6])
    const guard:Hold={at:[.24,1.06,.42],dir:[-.2,.62,.72]},ease:Hold={at:[.4,.86,.08],dir:[.12,-.55,.7]}
    const moves:Record<string,[Hold,Hold]>={
      schnitt:[{at:[.42,1.68,-.1],dir:[.25,.85,-.55]},{at:[-.28,.86,.62],dir:[-.75,-.3,.6]}],
      rueck:[{at:[-.42,1.02,.18],dir:[-.85,.05,-.45]},{at:[.5,1.36,.5],dir:[.85,.3,.45]}],
      stich:[{at:[.3,1.3,-.34],dir:[-.04,.04,1]},{at:[.06,1.28,.68],dir:[0,-.03,1]}],
      sichel:[{at:[-.46,1.16,-.02],dir:[-.95,.1,-.35]},{at:[.56,1.1,.16],dir:[.95,0,-.2]}]
    }
    return {
      reset() {sword.reset();free.reset()},
      pose(dt,t,s) {
        const [vx,vz]=local(f.yaw,f.vel.x,f.vel.z),{coil,snap}=s
        flow(dt,t,s,vx,vz)
        const turn={schnitt:[.65,-.75],rueck:[-.7,.7],stich:[.75,-.55],sichel:[-1.35,1.5]}[s.act]??[0,0]
        rig.turn('body',s.act==='stich'?-.1*coil+.28*snap:.12*coil,(turn[0]*coil+turn[1]*snap)*.55)
        rig.turn('chest',.1*snap-.12*coil,turn[0]*coil*.6+turn[1]*snap*.6)
        rig.turn('head',0,-(turn[0]*coil+turn[1]*snap)*.8)
        rig.move('body',0,-.12*coil-.05*snap,0)
        const a=s.alert*(1-s.stun),idle:Hold={at:[0,1,2].map(i=>ease.at[i]+(guard.at[i]-ease.at[i])*a) as V3,dir:[0,1,2].map(i=>ease.dir[i]+(guard.dir[i]-ease.dir[i])*a) as V3}
        const [c,n]=moves[s.act]??[idle,idle]
        wield(sword,s,idle,c,n,[.015*sin(t*1.9),.02*sin(t*1.6)-.2*s.stun,0])
        const both=s.act==='schnitt' || s.act==='rueck'
        p.set(-.3-.12*coil,(1.02-.25*s.stun)+.1*coil-.1*snap,.22+(both?.12:-.18*snap)+.02*sin(t*1.7))
        free.aim(p,.25,.1,1)
      },
      limbs(dt) {const r=f.mode==='strike'?36:15;sword.update(dt,r,1);free.update(dt,r*.8,1)}
    }
  }
}

// ---------------------------------------------------------------- Schattenschütze

function archerModel() {
  const s=new Sculpt()
  s.bone('body',null,[0,1.05,0]);s.bone('chest','body',[0,1.38,0]);s.bone('head','chest',[0,1.74,.03])
  s.bone('hem0','body',[0,.9,0]);s.bone('hem1','hem0',[0,.58,-.03]);s.bone('hem2','hem1',[0,.3,-.06])
  s.limb('body',[0,.95,0],[0,1.3,0],.095,.1,ink,{k:.1})
  s.blob('chest',[0,1.46,0],[.185,.17,.115],ink,{c2:night,k:.1})
  s.limb('chest',[0,1.5,0],[0,1.72,.02],.075,.052,ink,{k:.07})
  s.blob('head',[0,1.82,0],[.115,.14,.125],ink,{k:.04})
  mask(s,1.8,.07,.14,{w:.072,h:.011,tilt:.05,gap:.044},0x3f2a78)
  // Breiter Reisehut verdeckt das halbe Gesicht.
  const brim=(r:number,y:number):V3[]=>Array.from({length:25},(_,i)=>{const a=i/24*tau;return [sin(a)*r,y+.012*sin(a*8),cos(a)*r+.02]})
  s.sheet([brim(.005,2.13),brim(.1,2.07),brim(.24,1.98),brim(.4,1.895),brim(.47,1.865)],()=>[['head',1]],(u,v)=>v>.92?0x6d35ad:Math.floor(u*24)%2?0x2c2248:0x1c1530,{gloss:.25})
  s.sheet([brim(.47,1.862),brim(.25,1.94),brim(.11,1.98)],()=>[['head',1]],()=>0x120c1f)
  for(const a of [-1,1]) s.loft('head',[[a*.4,1.87,.05],[a*.41,1.72,.04],[a*.4,1.55,.0]],[[.012,.004],[.016,.004],[.012,.003]],[violet,0x5b1f9a],{glow:[.8,.1],fray:.5})
  const hair:V3[]=[[0,1.62,-.06],[.02,1.6,-.36],[.04,1.5,-.68],[.02,1.36,-1.0]]
  for(let i=0;i<3;i++) s.bone('hair'+i,i?'hair'+(i-1):'chest',hair[i])
  for(const a of [-1,1]) s.loft(['hair0','hair1','hair2'],hair.map(([x,y,z],i):V3=>[x+a*(.07+i*.03),y-.03*a*i,z]),[[.085,.012],[.1,.01],[.095,.008],[.02,.004]],[0x5b1f9a,0x7d33c9,night],{side:[1,.35*a,0],fray:.7,rings:14})
  s.loft('chest',[[-.13,1.58,.06],[0,1.55,.13],[.13,1.58,.06],[.08,1.62,-.08],[-.08,1.62,-.08],[-.13,1.58,.05]],[[.06,.04]],[0x5b1f9a],{side:[0,1,0],rings:22})
  for(const a of [-1,1]){
    const n=a<0?'L':'R'
    s.bone('arm'+n,'chest',[a*.19,1.55,0]);s.bone('fore'+n,'arm'+n,[a*.27,1.26,.02]);s.bone('hand'+n,'fore'+n,[a*.29,.97,.1])
    s.limb('arm'+n,[a*.19,1.55,0],[a*.27,1.26,.02],.058,.045,ink,{k:.05})
    s.limb('fore'+n,[a*.27,1.26,.02],[a*.29,1,.09],.047,.038,n==='L'?0x43306c:ink,{k:.04})
    s.blob('hand'+n,[a*.29,.97,.11],[.038,.042,.05],0x3a2d5c,{k:.03})
  }
  // Der Bogen steht quer zur Schussrichtung: Arme nach oben und unten.
  const bx=-.29,by=.97,bz=.14
  s.loft('handL',[[bx,by+.98,bz-.2],[bx,by+.8,bz-.02],[bx,by+.4,bz+.08],[bx,by,bz+.02],[bx,by-.3,bz+.06],[bx,by-.52,bz-.02],[bx,by-.64,bz-.18]],[.006,.016,.021,.026,.021,.016,.006],[0x6d35ad,0x221836,0x221836,0x221836,0x6d35ad],{sides:7,rings:26,gloss:.7})
  s.loft('handL',[[bx,by+.97,bz-.19],[bx,by+.15,bz-.19],[bx,by-.63,bz-.17]],[.0035],[violet],{sides:4,glow:1.2})
  s.bone('arrow','handL',[bx,by+.05,bz])
  s.loft('arrow',[[bx+.02,by+.05,bz-.28],[bx+.02,by+.05,bz+.55]],[.009,.009],[0xd79aff,violet],{sides:5,glow:1.6})
  s.loft('arrow',[[bx+.02,by+.05,bz+.53],[bx+.02,by+.05,bz+.6],[bx+.02,by+.05,bz+.74]],[.012,.034,.002],[violet,0xf0dcff],{sides:6,glow:1.8})
  s.loft('chest',[[.1,1.22,-.13],[-.16,1.72,-.2]],[.055,.062],[0x2c2248,0x43306c])
  for(let i=0;i<4;i++) s.loft('chest',[[-.15+i*.022,1.7,-.2],[-.2+i*.03,1.9,-.22-i*.01]],[.008,.02],[violet],{glow:.9,sides:4})
  cloak(s,['body','hem0','hem1','hem2'],[{y:1.18,r:.12,z:0},{y:.86,r:.19,z:-.02},{y:.48,r:.27,z:-.06},{y:.1,r:.36,z:-.12}],.2,(u,v)=>u*30%5<1 && v>.1?0x3a2a70:v<.5?ink:night)
  return s.build({cell:.026,soft:.04,sharp:46})
}
const muzzle=new T.Vector3(),aim=new T.Vector3()
function loose(f:Parameters<NonNullable<Kind['strikes'][number]['fire']>>[0],spread:number,speed:number,damage:number) {
  f.point(muzzle,'arrow',0,0,.5)
  aim.copy(f.field.player).addScaledVector(f.field.velocity,.12);aim.y+=1
  const flat=Math.hypot(aim.x-muzzle.x,aim.z-muzzle.z)
  const angle=f.yaw+spread
  f.field.shots.fire(f,{from:muzzle,velocity:new T.Vector3(sin(angle)*speed,(aim.y-muzzle.y)/Math.max(2,flat)*speed,cos(angle)*speed),radius:.17,life:1.5,damage,color:violet})
  f.cry('shot')
}
export const schuetze:Kind={
  id:'schuetze',name:'Schattenschütze',role:'Fernkämpfer',biome:-1,hp:115,poise:44,radius:.4,height:2,walk:1.8,run:5.6,turn:7,sight:24,
  ring:[8.5,13],give:.75,evade:.3,blink:true,ranged:true,pitch:210,rim:0x9a5cff,
  bits:{kind:'leaf',colors:[0x8f3fe0,0x2c1d4a,0xb9a4ff],gain:1.5},
  strikes:[
    {id:'pfeil',near:4.5,far:19,windup:.95,hold:.3,recover:.7,damage:0,push:3,contact:.12,lock:.8,cool:1.6,weight:2,area:{form:'line',reach:15,width:.22},fire:f=>loose(f,0,24,12)},
    {id:'faecher',near:3.5,far:12,windup:1.15,hold:.34,recover:.95,damage:0,push:3,contact:.12,lock:.7,cool:5,area:{form:'cone',reach:11,spread:.36},fire:f=>{for(const a of [-.26,0,.26]) loose(f,a,19,9)}},
    {id:'stoss',near:0,far:2.9,windup:.5,hold:.24,recover:.45,damage:8,push:9,contact:.4,cool:2.4,area:{form:'cone',reach:2.5,spread:1},weight:3}
  ],
  // Wer ihm zu nahe kommt, sieht ihn verblassen und weiter hinten wieder auftauchen.
  think(f) {if(f.mode==='stalk' && !f.plan && f.dist<5 && !f.cooldowns.has('weg')){f.cooldowns.set('weg',3.4);f.retreat(5.5,(Math.random()-.5)*1.5)}},
  model:archerModel,
  animate(f,rig):Animator {
    const flow=glide(rig,1),bow=new Hand(rig,'armL','foreL','handL',[-.5,-.6,-.4]),draw=new Hand(rig,'armR','foreR','handR',[.9,.1,-.6])
    let nock=0
    return {
      reset() {bow.reset();draw.reset()},
      pose(dt,t,s) {
        const [vx,vz]=local(f.yaw,f.vel.x,f.vel.z),shoot=s.act==='pfeil'||s.act==='faecher',c=shoot?s.coil:0,n=shoot?s.snap:0
        flow(dt,t,s,vx,vz)
        const up=Math.max(c,n),shove=s.act==='stoss'
        rig.turn('body',0,.75*up+(shove?.5*s.coil-.5*s.snap:0))
        rig.turn('chest',-.06*c,.35*up)
        rig.turn('head',.1*up,-1.0*up)
        nock=damp(nock,shoot && s.coil>.15 && s.snap<.2?1:0,s.snap>.2?60:12,dt)
        rig.bone('arrow').scale.setScalar(Math.max(.001,nock))
        const fan=s.act==='faecher'?.45*c:0
        p.set(-.36+.3*up,.92+.48*up-.2*s.stun+.02*sin(t*1.6),.28+.36*up)
        if(shove) p.set(-.1+.1*s.snap,1.2,.2-.2*s.coil+.6*s.snap)
        bow.aim(p,.1*(1-up),-.35*(1-up)*(1-s.alert*.6),1,fan-(1-up)*.5,1,0)
        // Die Zughand geht an die Sehne, zieht zum Kinn und öffnet sich.
        p.set(.3-.16*c+.12*n,.98+.44*up,.16-.1*c*smooth(c,.2,1)-.34*n*0-.16*n)
        draw.aim(p,-.2*up,0,1)
      },
      limbs(dt) {const r=f.mode==='strike'?30:13;bow.update(dt,r,1);draw.update(dt,r,1)}
    }
  }
}

// ---------------------------------------------------------------- Schattenfetzen

function ragModel() {
  const s=new Sculpt()
  s.bone('body',null,[0,.52,0]);s.bone('head','body',[0,.56,.06])
  s.bone('hem0','body',[0,.42,-.03]);s.bone('hem1','hem0',[0,.24,-.1]);s.bone('hem2','hem1',[0,.08,-.18])
  s.blob('body',[0,.54,-.04],[.25,.26,.23],ink,{c2:night,k:.1})
  s.blob('head',[0,.57,.13],[.215,.225,.11],pale,{k:.015,gloss:.7})
  // Schief geschnittene Maske: ein großes, ein kleines Auge, gezackter Mund.
  for(const [x,y,w,h,q] of [[-.085,.63,.062,.052,.35],[.09,.62,.046,.034,-.3]]){
    s.carve([x,y,.24],[w,h,.07],0x0a0612,{k:.012,turn:[0,0,q]})
    s.orb('head',[x,y,.2],[w*.5,h*.5,.025],violet,1.6)
  }
  for(let i=0;i<6;i++) s.carve([-.1+i*.04,.485+(i%2)*.022,.235],[.026,.018,.06],0x0a0612,{k:.008,turn:[0,0,i%2?.5:-.5]})
  s.paint([-.085,.75,.2],[.02,.09,.08],0x7a1fc4)
  for(const a of [-1,1]){
    const n=a<0?'L':'R'
    s.loft('head',[[a*.12,.73,.06],[a*.2,.86,.02],[a*.17,1.0,-.06]],[[.06,.03],[.04,.02],[.003,.003]],[ink,night],{side:[a,0,.4]})
    s.bone('arm'+n,'body',[a*.2,.52,.04]);s.bone('claw'+n,'arm'+n,[a*.38,.44,.14])
    s.loft(['arm'+n,'claw'+n],[[a*.17,.53,.03],[a*.3,.5,.06],[a*.38,.44,.14]],[.05,.035,.04],[ink,0x3a2d5c])
    for(let i=0;i<3;i++) s.loft('claw'+n,[[a*(.36+i*.025),.44,.15],[a*(.36+i*.045),.42,.24],[a*(.34+i*.05),.36,.31]],[.018,.013,.001],[0x3a2d5c,0xcbb6ff],{sides:5,glow:[0,.4]})
  }
  cloak(s,['body','hem0','hem1','hem2'],[{y:.66,r:.215,z:-.05},{y:.46,r:.28,z:-.07},{y:.26,r:.27,z:-.14},{y:.04,r:.2,z:-.24}],.14,(u,v)=>u*30%7<1?0x4a2f86:v<.4?ink:night)
  return s.build({cell:.024,soft:.035,sharp:50})
}
export const fetzen:Kind={
  id:'fetzen',name:'Schattenfetzen',role:'Schwarm',biome:-1,hp:48,poise:16,radius:.32,height:.95,walk:1.9,run:6,turn:8,sight:17,
  ring:[2.9,5.4],give:1,hover:.3,evade:.08,pitch:420,rim:0xb04dff,size:[1,1.35],
  bits:{kind:'leaf',colors:[0x8f3fe0,0x2c1d4a],gain:1.5},
  strikes:[
    {id:'huschen',near:2,far:5.4,windup:.7,hold:.36,recover:.75,damage:7,push:3,dash:4.4,sweep:true,contact:.92,lock:.6,cool:1.6,weight:1.5,area:{form:'line',reach:4.8,width:.5}},
    {id:'kratzen',near:0,far:1.9,windup:.55,hold:.24,recover:.6,damage:6,push:2,dash:.6,contact:.45,cool:1,area:{form:'cone',reach:1.8,spread:.75}}
  ],
  model:ragModel,
  animate(f,rig):Animator {
    const hem=new Tail(rig,['hem0','hem1','hem2'],1.6)
    let lean=0,side=0
    const own=Math.random()*9
    return {
      pose(dt,t,s) {
        const [vx,vz]=local(f.yaw,f.vel.x,f.vel.z),{coil,snap}=s,u=t+own
        lean=damp(lean,vz*.085,7,dt);side=damp(side,vx*.09,7,dt)
        const dive=s.act==='huschen'
        rig.move('body',.05*sin(u*2.3),.07*sin(u*3.4)+(dive?.18*coil-.12*snap:.08*coil)-s.stun*.2,-.14*coil+.1*snap)
        rig.turn('body',lean+(dive?-.5*coil+.7*snap:-.3*coil+.35*snap)-s.hurt*.6+s.stun*.4+s.dead*-.9,.12*sin(u*1.3)+(dive?0:.5*coil-.6*snap),-side+.1*sin(u*2.1)+s.stun*.4*sin(u*6))
        rig.turn('head',-lean*.5+.1*sin(u*2.7)-s.hurt*.3,(1-s.alert)*.5*sin(u*.9),.22*sin(u*1.4)+.3*coil)
        for(const a of [-1,1]){
          const n=a<0?'L':'R',lead=dive || a>0
          rig.turn('arm'+n,-.35-.25*sin(u*3+a)-(lead?1.5*coil+.35*snap:0),a*(.15-(lead?.5*snap:0)),a*(.25+.2*sin(u*2.6+a)+.3*coil)+s.hurt*a*.6)
          rig.turn('claw'+n,-.3-.5*coil+.6*snap)
        }
        hem.update(dt,t,.12+lean*1.2+snap*.3,0,s.spin,.22,4.2)
      }
    }
  }
}

import { mix, tau } from '../geometry'
import { limbs, roots, spikes } from './habits'
import { grove, polar, ramp, v, type Sprout, type V } from './kit'
import { blade, blossom, burst, dabs, lance, mass, oval, spray } from './leaves'

// Biom 8, Donnerhochland: alles wächst mit dem Sturm, das Gestein trägt Ladung.
const bark=ramp(0x2c2428,0x6a5450,0xb0927c),grey=ramp(0x34343c,0x7a7880,0xc8c4c0)
const slate=ramp(0x242838,0x545c74,0xa0a8bc),needles=ramp(0x10282c,0x2a5a4c,0x6a9a60,0xd0e08c)
// Der Sturm kommt aus Westen: Kronen zeigen nach Osten.
const lee=(a:number)=>.5+.62*Math.cos(a)

/** Glas, das der Blitz in den Sand gebrannt hat. */
function strike(b:Sprout,from:V,dir:V,r:number,l:number,n:number) {
  const path=b.grow(from,dir,l,{steps:4,wander:1.2,lift:.35}),end=path[path.length-1]
  b.tube(path,r,r*.5,{tone:t=>ramp(0x2a2a70,0x6a6ae8,0xc8c0ff,0xffffff)((3-n+t)/4),sides:n>1?5:4,kind:1,glow:.34,keep:n>1,grain:[1,.4]})
  if(!n) return
  for(let i=0;i<2;i++) strike(b,i?end:b.at(path,.55),b.heading(path,1).add(polar(b.rng()*tau,.8,.1)),r*.58,l*b.span(.62,.85),n-1)
}

export const thunder=grove({
  look:{cover:0x66774a,ember:0xa08cff},
  leaves:{
    pine:mass(burst,52,62,.5),
    tuft:mass(burst,30,84,.35),
    scale:mass(blade(oval),210,23,.9),
    rhodo:mass(blossom([[222,160,255],[255,176,236],[190,140,255]],'#5a2a90'),44,62,1.4),
    leaf:mass(blade(oval),86,44),
    rowan:spray(blade(lance),30,{pairs:11,twigs:4,angle:.95}),
    heath:spray(blade(oval),13,{pairs:20,twigs:6,angle:.7,wood:'#5a4a50'}),
    moss:dabs(170,12)
  },
  species:t=>[
    {name:'Windkiefer',radius:.42,height:3.2,tall:7.6,sway:.26,share:1.6,scale:[.65,1.4],slope:1.4,grow(b){
      const wood={tone:ramp(0x3a2420,0x86523c,0xd08a5c),sides:9,lobes:4,depth:.14,flare:.9,twist:.5,grain:[2,.5] as const,cover:.24,keep:true}
      const trunk=b.grow(v(-.5,-.4,0),v(.5,1,.1),6.4,{steps:9,wander:.5,lift:.12})
      b.tube(trunk,.44,.1,wood)
      roots(b,5,1.7,.17,wood,.3)
      limbs(b,trunk,.44,.12,{wood,count:13,from:.36,to:1,pitch:[1.5,1.05],length:[4.1,3],lift:.06,wander:.55,twigs:2,puff:[.95,1.1],flat:.3,thick:.5,sides:4,steps:4,bias:lee})
      b.foliage({tiles:[t.pine,t.tuft],tone:needles,cards:480,standing:.3,flat:.26,shade:.28,distant:80})
    }},
    {name:'Blitzholz',radius:.6,height:4,tall:8.4,sway:.08,share:1,scale:[.6,1.35],slope:1.4,grow(b){
      const wood={tone:ramp(0x15131c,0x3c3644,0x8a8494),sides:9,lobes:4,depth:.2,flare:.9,twist:.4,grain:[3,.3] as const,glow:-1.9,keep:true}
      // Der Stamm ist bis fast zum Boden gespalten, beide Hälften klaffen auseinander.
      const foot=b.grow(v(0,-.4,0),v(0,1,0),1.5,{steps:3,wander:.1})
      b.tube(foot,.62,.5,wood)
      const top=foot[foot.length-1].clone().add(v(0,-.25,0))
      for(const [a,h,tilt] of [[.4,5.4,.26],[3.5,3.9,.46]]){
        const half=b.grow(top.clone().add(polar(a,.18)),polar(a,tilt,1),h,{steps:7,wander:.3,lift:.1})
        b.tube(half,.34,.13,{...wood,flare:0,jag:.9})
        limbs(b,half,.34,.13,{wood,count:4,from:.4,to:.95,pitch:[1.2,.7],length:[2.1,1.3],lift:.2,wander:1.5,twigs:2,thick:.5,steps:4,sides:4,
          ends:path=>spikes(b,path,3,.34,.03,{tone:wood.tone,grain:[1,.5]},(i,d)=>d.clone().add(polar(i*2.4,1)))})
      }
      roots(b,6,1.8,.2,wood,.34)
    }},
    {name:'Drehwacholder',radius:.5,height:2.6,tall:5.6,sway:.14,share:1,scale:[.65,1.4],slope:1.4,grow(b){
      const wood={tone:ramp(0x4a3834,0xa08474,0xe8d0b4),sides:11,lobes:5,depth:.28,flare:.9,twist:2.2,grain:[4,.3] as const,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.4,1,-.2),4,{steps:9,wander:.7,lift:.3,swirl:1})
      b.tube(trunk,.5,.12,wood)
      limbs(b,trunk,.5,.14,{wood,count:8,from:.36,to:1,pitch:[1.25,.4],length:[2.2,1.7],lift:.4,wander:1.1,twigs:2,puff:[.78,.92],flat:.62,thick:.55,sides:5,steps:5,bias:a=>.75+.35*Math.cos(a)})
      b.foliage({tiles:[t.scale],tone:ramp(0x14323a,0x3a6e70,0x86b0a0,0xe4f0cc),cards:430,standing:.3,flat:.5,shade:.3})
    }},
    {name:'Sturmeberesche',radius:.28,height:3,tall:6.8,sway:.5,share:.9,scale:[.65,1.3],slope:1.2,grow(b){
      const wood={tone:grey,sides:8,lobes:3,depth:.1,flare:.7,grain:[1,.9] as const,cover:.2,keep:true}
      const trunk=b.grow(v(-.3,-.3,0),v(.36,1,.12),5.6,{steps:8,wander:.35,lift:.15})
      b.tube(trunk,.26,.05,wood)
      limbs(b,trunk,.26,.06,{wood,count:11,from:.34,to:1,pitch:[1.2,.5],length:[2.4,1.5],lift:.15,wander:.6,twigs:2,puff:[.68,.72],flat:.7,thick:.6,sides:4,steps:4,bias:a=>.72+.4*Math.cos(a),ends(path,r,q,i){
        if(b.far || i%2) return
        const p=path[path.length-1]
        for(let j=0;j<7;j++){
          const c=p.clone().add(polar(j*2.4,.1*Math.sqrt(j/3),-.16-.05*(j%3)))
          b.lathe(c,v(0,1,0),[[.01,-.05,.2],[.055,0,.6],[.01,.05,1]],{tone:ramp(0xa01414,0xf03a24,0xffa070),sides:5,glow:.1})
        }
      }})
      b.foliage({tiles:[t.rowan],tone:ramp(0x2a3a20,0x7a7a30,0xe08a3a,0xffd48a),cards:360,standing:.55,flat:.9,size:1.05,loose:.5,shade:.44,distant:70})
    }},
    {name:'Donnerrhododendron',radius:0,height:2,tall:2.8,sway:.12,share:1,scale:[.6,1.5],slope:1.4,grow(b){
      const wood={tone:bark,sides:5,grain:[1,.6] as const,cover:.2}
      for(let i=0;i<9;i++){
        const a=i*2.4,q=Math.sqrt(i/9),path=b.grow(polar(a,.1,-.1),polar(a,.3+q,1),mix(2.1,1.5,q),{steps:4,wander:.6,lift:.4})
        b.tube(path,.085,.02,wood)
        b.puff(path[path.length-1],v(.66,.5,.66).multiplyScalar(b.span(.85,1.15)))
      }
      b.foliage({tiles:[t.rhodo,t.leaf,t.rhodo],tone:ramp(0x2a2a4a,0x8058b0,0xd89af0,0xfff0ff),cards:330,standing:.2,flat:.6,shade:.34,distant:44})
    }},
    {name:'Granitnadel',radius:1.3,height:6,share:.9,scale:[.45,1.5],slope:1.8,grow(b){
      const stone={tone:slate,rough:.07,cuts:15,cover:.44,grain:.46}
      b.rock(v(0,2.9,0),v(1.2,4.5,1),{...stone,detail:7})
      b.rock(v(-1.2,1.3,.4),v(.8,2.3,.75),{...stone,detail:4})
      b.rock(v(1.05,.6,.8),v(.75,1.2,.7),{...stone,detail:3})
      b.rock(v(.4,.15,-1.2),v(.8,.5,.6),{...stone,detail:2})
    }},
    {name:'Donnerstein',radius:.9,height:3.4,share:.7,scale:[.55,1.4],slope:1.4,grow(b){
      for(const [x,z,h,lean] of [[0,0,4.4,.12],[1.5,.7,2.6,-.16],[-1.2,1,1.9,.2]]) b.prism(v(x,-.4,z),v(lean,1,lean*.5),h,h*.21,
        {tone:slate,sides:5,tip:.12,taper:.86,kind:0,glow:-1.7,skew:.1,cover:.36})
      for(let i=0;i<6;i++) if(!b.far) b.puff(polar(i*1.1,1.1+.3*Math.sin(i*4),.06),b.span(.3,.44))
      b.foliage({tiles:[t.heath,t.moss],tone:ramp(0x3a2a4a,0x80508a,0xd890c0,0xffe0e8),cards:60,standing:.6,flat:.5,distant:1})
    }},
    {name:'Blitzglas',radius:.55,height:2.6,share:.8,scale:[.5,1.5],slope:1.6,crystal:true,grow(b){
      for(let i=0;i<3;i++) strike(b,polar(i*2.1,.12,-.25),polar(i*2.1,.36,1),.17,1.5,3)
      b.rock(v(0,-.12,0),v(1.05,.4,.95),{tone:slate,detail:3,glow:-1.2,grain:.6})
    }}
  ]
})

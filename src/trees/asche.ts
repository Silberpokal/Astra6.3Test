import { mix, tau } from '../geometry'
import { crest, limbs, roots, shards } from './habits'
import { grove, polar, ramp, v } from './kit'
import { blade, flame, frond, lance, mass, spray } from './leaves'

// Biom 1, Aschengrat: verkohltes Holz, Glut in den Rissen, schwarzes Glas.
const coal=ramp(0x0f0c0e,0x2a2022,0x54433f),blaze=ramp(0x5a0e0a,0xc02a0c,0xff7a14,0xffd65a)
const ash=ramp(0x2c2430,0x655462,0xb09c9c,0xf0dcc6),basalt=ramp(0x17151c,0x3a3640,0x716871)

export const cinder=grove({
  look:{cover:0x8a7f80,ember:0xff5a14},
  leaves:{
    flame:mass(blade(flame),96,46,.7),
    tongue:spray(blade(flame),50,{pairs:7,twigs:2,angle:.6}),
    ash:mass(blade(lance),170,42,.7),
    sword:frond({pairs:24,width:92,broad:.075,tip:.85}),
    thorn:spray(blade(lance),34,{pairs:10,twigs:3,angle:.95,wood:'#2a1c1c'})
  },
  species:t=>[
    {name:'Glutbaum',radius:.6,height:3.4,tall:9.5,sway:.26,share:1.5,scale:[.65,1.35],slope:1.1,grow(b){
      const wood={tone:coal,sides:10,lobes:4,depth:.2,flare:1,twist:.7,grain:[2,.26] as const,glow:-2.4,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(-.3,1,.15),5.6,{steps:8,wander:.55,lift:.5,swirl:1.4})
      b.tube(trunk,.62,.16,wood)
      roots(b,6,2.1,.2,wood,.36)
      limbs(b,trunk,.62,.2,{wood:{...wood,glow:-1.7},count:8,from:.42,to:1,pitch:[1.25,.4],length:[4,3.6],lift:.6,wander:1,twigs:3,puff:[.95,1.15],flat:.6,thick:.62})
      b.foliage({tiles:[t.flame,t.tongue,t.flame],tone:blaze,cards:420,standing:.36,flat:.5,glow:.34,loose:.2,shade:.4})
    }},
    {name:'Verkohlter Riese',radius:.7,height:7,tall:12,sway:.12,share:.8,scale:[.6,1.25],slope:1.2,grow(b){
      const wood={tone:coal,sides:11,lobes:6,depth:.16,flare:.9,twist:.35,grain:[3,.2] as const,glow:-1.5,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(.06,1,-.04),10.4,{steps:9,wander:.2,lift:.2})
      b.tube(trunk,.7,.26,{...wood,jag:1.5})
      roots(b,6,2.3,.22,wood,.4)
      const bare=(path:ReturnType<typeof b.grow>)=>{
        for(let j=0;j<3;j++){
          const u=.35+j*.25,twig=b.grow(b.at(path,u),b.heading(path,u).add(polar(b.rng()*tau,.8,.35)),b.span(.7,1.5),{steps:3,wander:.8,lift:.4})
          b.tube(twig,.05,.008,{...wood,sides:3,lobes:0,depth:0,flare:0,keep:false,glow:-2.6})
        }
      }
      limbs(b,trunk,.7,.3,{wood,count:9,from:.3,to:.94,pitch:[1.3,.75],length:[3.6,2],lift:.35,wander:1,twigs:1,thick:.42,ends:bare})
    }},
    {name:'Ascheneibe',radius:.5,height:3,tall:7.4,sway:.3,share:1,scale:[.7,1.35],slope:1,grow(b){
      const wood={tone:ramp(0x2a2226,0x5c4a4c,0x9c8880),sides:9,lobes:5,depth:.24,flare:.9,twist:1.1,grain:[3,.3] as const,cover:.4,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.35,1,.2),4.2,{steps:7,wander:.4,lift:.6})
      b.tube(trunk,.52,.18,wood)
      limbs(b,trunk,.52,.2,{wood,count:9,from:.5,to:1,pitch:[1.45,.85],length:[3.6,2.9],lift:.25,wander:.55,twigs:3,puff:[1.05,1.3],flat:.34,thick:.6})
      b.foliage({tiles:[t.ash],tone:ash,cards:520,standing:.28,flat:.3,shade:.3})
    }},
    {name:'Fackelpalme',radius:.42,height:3.4,tall:6,sway:.34,share:1,scale:[.6,1.3],slope:1.1,grow(b){
      const trunk=b.grow(v(0,-.3,0),v(-.14,1,.06),4,{steps:9,wander:.14,lift:.3})
      b.tube(trunk,.36,.24,{tone:ramp(0x1c1214,0x4a2c28,0x8a4a34),sides:9,lobes:9,depth:.14,flare:.7,twist:1,grain:[3,.9],glow:-1.3,keep:true,
        bulge:q=>1+.24*Math.sin(Math.min(1,q*1.1)*Math.PI)+.05*Math.sin(q*70)})
      const top=trunk[trunk.length-1]
      crest(b,top,24,2.5,{tile:t.sword,tone:blaze,width:.3,rise:[1.45,.05],droop:.95,steps:4,glow:.3,distant:10,dark:.45})
      crest(b,top.clone().add(v(0,-.15,0)),9,1.7,{tile:t.sword,tone:ramp(0x1f1416,0x4e3430,0x8a6a5a),width:.3,rise:[-.5,-1.1],droop:.5,steps:2,distant:3})
    }},
    {name:'Feuerdorn',radius:0,height:1.6,tall:2.4,sway:.12,share:.9,scale:[.6,1.5],slope:1.4,grow(b){
      const wood={tone:coal,sides:5,grain:[1,.5] as const,glow:-1.8}
      for(let i=0;i<9;i++){
        const a=i*2.4,path=b.grow(polar(a,.12,-.1),polar(a,.8,1),b.span(1.5,2.3),{steps:4,wander:.9,lift:.15})
        b.tube(path,.07,.015,wood)
        for(const u of [.55,.8,1]) b.puff(b.at(path,u),v(.46,.36,.46).multiplyScalar(b.span(.8,1.2)))
      }
      b.foliage({tiles:[t.thorn,t.tongue],tone:ramp(0x3a0f14,0x9a1c18,0xe8541c,0xffc256),cards:250,standing:.5,flat:.8,glow:.16,loose:.3,distant:36})
    }},
    {name:'Basaltorgel',radius:1.7,height:3.6,share:.9,scale:[.5,1.4],slope:1.5,grow(b){
      for(let i=0;i<24;i++){
        const ring=Math.sqrt(i/24),a=i*2.4,h=mix(4.6,.7,ring**1.3)*b.span(.8,1.18)
        if(b.far && i%2) continue
        b.prism(polar(a,ring*1.75,-.4),polar(a,.05*ring,1),h,b.far?.6:.43,{tone:basalt,sides:6,tip:0,taper:.98,flat:true,kind:0,skew:.02,glow:i%3?-.5:-1.9,cover:.34})
      }
    }},
    {name:'Obsidiandorn',radius:.8,height:2.6,share:.7,scale:[.5,1.5],slope:1.5,crystal:true,grow(b){
      shards(b,15,{height:4.4,radius:.46,spread:1.05,lean:.75,tone:ramp(0x120b14,0x241420,0x5c2230,0xff5a2a),sides:5,tip:.62,taper:.6,glow:.22,skew:.25})
      b.rock(v(0,-.12,0),v(1.35,.5,1.2),{tone:basalt,detail:3,glow:-1.4,grain:.5})
    }},
    {name:'Schlackefels',radius:1.25,height:1.7,share:.8,scale:[.45,1.6],slope:1.5,grow(b){
      const stone={tone:ramp(0x140f13,0x332a30,0x6b5c60),rough:.2,cuts:8,glow:-2,cover:.26,grain:.42}
      b.rock(v(0,.6,0),v(1.45,1.5,1.3),{...stone,detail:6})
      b.rock(v(1.3,.15,-.5),v(.8,.7,.75),{...stone,detail:3})
      b.rock(v(-.9,.1,1.1),v(.55,.5,.6),{...stone,detail:2})
    }}
  ]
})

import { mix, tau } from '../geometry'
import { drape, limbs, roots, shards } from './habits'
import { grove, polar, ramp, v } from './kit'
import { blade, blossom, dabs, lance, mass, oval, spray, strands } from './leaves'

// Biom 4, Sternensteppe: violettes Holz, Laub, das den Himmel nachleuchtet.
const bark=ramp(0x1e1630,0x4a3762,0x9a82b4),silver=ramp(0x5c5c78,0xb8b8d4,0xf4f0ff)
const dusk=ramp(0x24104a,0x6a34a4,0xd070d8,0xffc8ee),tide=ramp(0x2a1a6a,0x5a5ad8,0x6ad0f0,0xd8fff4)
const night=ramp(0x15111f,0x342c4a,0x6f6590)

export const astral=grove({
  look:{cover:0x7a58b8,ember:0x9a7aff},
  leaves:{
    willow:strands(blade(lance),27,{count:5,pairs:16,spread:.72,angle:.4}),
    star:mass(blossom([[255,214,250],[214,200,255],[255,236,196]],'#7a3ac0','#fff6c0',true),46,60,1.4),
    leaf:mass(blade(oval),150,33,.9),
    twig:spray(blade(oval),34,{pairs:9,twigs:3,wood:'#4a3762'}),
    dust:dabs(90,10),
    wisp:spray(blade(lance),44,{pairs:9,twigs:3,angle:.6,wood:'#b0b0cc'})
  },
  species:t=>[
    {name:'Sternenweide',radius:.6,height:4,tall:10,sway:.42,share:1.4,scale:[.65,1.3],slope:.9,grow(b){
      const wood={tone:bark,sides:10,lobes:5,depth:.18,flare:1,twist:.6,grain:[3,.22] as const,cover:.34,glow:-.35,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(.2,1,-.12),6.6,{steps:8,wander:.4,lift:.45})
      b.tube(trunk,.62,.16,wood)
      roots(b,6,2.2,.2,wood,.34)
      const tips:ReturnType<typeof v>[]=[]
      limbs(b,trunk,.62,.18,{wood,count:10,from:.5,to:1,pitch:[.95,.3],length:[4.2,3],lift:-.75,wander:.4,twigs:2,puff:[.78,.95],flat:.6,thick:.5,steps:5,
        ends:path=>{for(const u of [.6,.82,1]) tips.push(b.at(path,u))}})
      b.foliage({tiles:[t.leaf,t.twig],tone:dusk,cards:150,standing:.3,flat:.5,glow:.1,distant:26})
      tips.forEach((p,i)=>{
        if(b.far && i%4) return
        const l=Math.min(p.y-.5,b.span(2.6,5.2)*(p.y/8))
        drape(b,p,l,b.far?2:1.15,{tile:t.willow,tone:i%3?dusk:tide,glow:.75,steps:b.far?2:3,cross:i%2===0,drift:polar(Math.atan2(p.z,p.x),.5)})
      })
    }},
    {name:'Spiralbaum',radius:.5,height:3.6,tall:8,sway:.3,share:1,scale:[.65,1.35],slope:1,grow(b){
      const wood={tone:silver,sides:8,lobes:3,depth:.16,flare:.8,twist:2.4,grain:[2,.3] as const,cover:.2,glow:-.5,keep:true}
      const trunk=Array.from({length:19},(_,i)=>{
        const q=i/18,a=q*tau*1.6,r=.85*Math.sin(q*Math.PI)**.7*(1-.3*q)
        return v(Math.cos(a)*r-.1,-.4+q*7.2,Math.sin(a)*r)
      })
      b.tube(trunk,.42,.09,wood)
      limbs(b,trunk,.42,.1,{wood,count:9,from:.42,to:1,pitch:[1.3,.5],length:[2.3,1.6],lift:.55,wander:.4,twigs:2,puff:[.8,1],flat:.6,thick:.6,steps:4})
      b.foliage({tiles:[t.star,t.star,t.leaf],tone:ramp(0x4a2a80,0xb070d8,0xf6c4ee,0xffffff),cards:430,standing:.24,flat:.5,glow:.22,shade:.42})
    }},
    {name:'Mondschirm',radius:.48,height:4.4,tall:9.5,sway:.32,share:1.1,scale:[.65,1.4],slope:.9,grow(b){
      const wood={tone:bark,sides:9,lobes:4,depth:.14,flare:.9,twist:.3,grain:[2,.2] as const,cover:.3,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(-.22,1,.14),5.6,{steps:6,wander:.3,lift:.4})
      b.tube(trunk,.5,.18,wood)
      limbs(b,trunk,.5,.22,{wood,count:9,from:.62,to:1,pitch:[.95,.72],length:[4.8,5.2],lift:.18,wander:.3,twigs:3,puff:[1.25,1.5],flat:.24,thick:.55,sides:4})
      b.foliage({tiles:[t.leaf],tone:tide,cards:560,standing:.16,flat:.2,glow:.16,shade:.24,distant:70})
    }},
    {name:'Sternkugeln',radius:0,height:3,tall:4.2,sway:.6,share:.9,scale:[.6,1.5],slope:1.2,grow(b){
      for(let i=0;i<7;i++){
        const a=i*2.4,h=mix(4,1.8,i/7)*b.span(.9,1.1),r=.06+.5*Math.sqrt(i/7),stem=b.grow(polar(a,r,-.1),polar(a,.16,1),h,{steps:5,wander:.12,lift:.1})
        b.tube(stem,.045,.024,{tone:ramp(0x2a3a5a,0x5a7a9a,0x9ad0c8),sides:4,keep:true})
        const top=stem[stem.length-1],q=mix(.5,.3,i/7)
        b.puff(top,v(q,q,q))
        for(let j=0;j<3;j++) b.strip(b.grow(polar(a,r,0),polar(a+j*2.1,1,.9),b.span(.7,1.2),{steps:3,wander:.1,lift:-.9}),()=>.34,
          {tile:t.wisp,tone:k=>ramp(0x2a2a5a,0x5a6ab0,0xa0d8e0)(.3+.5*k),loose:.4})
      }
      b.foliage({tiles:[t.star],tone:ramp(0x8a40c8,0xe080e0,0xffd8f4,0xffffff),cards:170,standing:.3,flat:1,glow:.5,shade:.6,distant:30,size:.62})
    }},
    {name:'Lampenbaum',radius:.42,height:3.6,tall:8.4,sway:.2,share:.8,scale:[.65,1.3],slope:1.1,grow(b){
      const wood={tone:silver,sides:8,lobes:5,depth:.2,flare:.8,twist:.9,grain:[3,.3] as const,cover:.14,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.16,1,.1),6.2,{steps:8,wander:.45,lift:.4})
      b.tube(trunk,.42,.08,wood)
      roots(b,5,1.5,.14,wood,.28)
      let n=0
      limbs(b,trunk,.42,.1,{wood,count:10,from:.36,to:1,pitch:[1.15,.4],length:[3.1,1.9],lift:.2,wander:.95,twigs:2,thick:.55,steps:4,sides:4,ends(path){
        if(b.far && n++%3) return
        const p=path[path.length-1],l=b.span(.35,1),s=b.span(.13,.21)*(b.far?1.6:1)
        if(!b.far) b.tube([p,p.clone().add(v(0,-l,0))],.012,.012,{tone:silver,sides:3})
        b.lathe(p.clone().add(v(0,-l-s*2.4,0)),v(0,1,0),[[.01,0,1],[s*.8,s*.7,1],[s,s*1.4,.8],[s*.6,s*2.1,.5],[.01,s*2.5,.2]],
          {tone:ramp(0x6a4ab8,0xffb0f0,0xfff4d0),sides:7,glow:1.5})
      }})
    }},
    {name:'Himmelskristall',radius:1,height:3.2,share:.9,scale:[.5,1.6],slope:1.6,crystal:true,grow(b){
      shards(b,15,{height:4.8,radius:.52,spread:1.15,lean:.7,tone:ramp(0x3a1a8a,0x7a4ae0,0xc890ff,0xffe0fa),sides:6,tip:.26,taper:.88,glow:.42})
      b.rock(v(0,-.1,0),v(1.5,.6,1.35),{tone:night,detail:3,glow:-.6,grain:.5})
    }},
    {name:'Meteorstein',radius:1.35,height:2.1,share:.8,scale:[.45,1.6],slope:1.5,grow(b){
      const stone={tone:night,rough:.24,cuts:6,glow:-1.5,grain:.44}
      b.rock(v(0,.75,0),v(1.5,1.6,1.4),{...stone,detail:6})
      b.rock(v(1.45,.15,.6),v(.6,.6,.55),{...stone,detail:3})
      b.rock(v(-1.3,.05,-.8),v(.45,.4,.5),{...stone,detail:2})
    }}
  ]
})

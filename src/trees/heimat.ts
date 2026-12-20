import { conifer, limbs, roots } from './habits'
import { grove, ramp, v, type Ramp, type Sprout } from './kit'
import { blade, blossom, bough, maple, mass, spray } from './leaves'

// Startplatz am Windpass: blühende Kirschen, Ahorne in sechs Herbsttönen, schlanke Zedern.
const cherryBark=ramp(0x3c2733,0x7a4c54,0xb98a84),mapleBark=ramp(0x36241f,0x74503c,0xb58e6a),cedarBark=ramp(0x4c342c,0x8a5f48,0xc4967a)
const petals=ramp(0xa84c78,0xee8fb2,0xffc6d8,0xfff4f2)

/** Grundtöne der Ahorne; `garden` gibt den fallenden Blättern dieselbe Farbe. */
export const autumn=[0xe3260a,0xab1404,0xff7a08,0xe34106,0xffab08,0x9db439] as const
const shades:Ramp[]=[
  ramp(0x5c0c0a,0xd0280e,0xff6a2a,0xffc07a),ramp(0x42060c,0xa41a12,0xe4402a,0xff9a6a),ramp(0x70220a,0xe8680c,0xffa032,0xffe29a),
  ramp(0x5e1408,0xdc4410,0xff8030,0xffd08a),ramp(0x7a3c08,0xe8960e,0xffc83c,0xfff2a4),ramp(0x32420e,0x84a02c,0xc8cc4c,0xfff0a0)
]

export const home=grove({
  look:{cover:0x5f7f34},
  leaves:{
    flower:mass(blossom([[255,232,240],[255,212,226],[255,246,244]],'#d4527c'),56,54,1.4),
    twig:spray(blossom([[255,228,238],[255,208,224]],'#d4527c'),34,{pairs:8,twigs:3,wood:'#5a3a44'}),
    maple:mass(blade(maple),92,46,1),
    maples:spray(blade(maple),50,{pairs:7,twigs:3}),
    sprig:bough({twigs:8,needle:20,width:84,angle:.72,thick:2.7}),
    bough:bough({twigs:11,needle:13,width:112})
  },
  species:t=>{
    const cherry=(name:string,lean:number)=>({name,radius:.43,height:3.2,tall:7,sway:.3,share:1,scale:[1,1] as const,slope:1,grow(b:Sprout){
      const wood={tone:cherryBark,sides:9,lobes:4,depth:.15,flare:1,twist:.5,grain:[2,.34] as const,cover:.16,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(lean,1,-lean*.6),4.1,{steps:7,wander:.5,lift:.5})
      b.tube(trunk,.42,.13,wood)
      roots(b,5,1.5,.17,wood,.28)
      limbs(b,trunk,.42,.17,{wood,count:9,from:.44,to:1,pitch:[1.25,.4],length:[3.3,2.6],lift:.42,wander:.6,twigs:3,puff:[1.05,1.22],flat:.6,thick:.6,sides:5})
      b.foliage({tiles:[t.flower,t.flower,t.twig],tone:petals,cards:600,standing:.3,flat:.5,loose:.18,shade:.52})
    }})
    const acer=(tone:Ramp,i:number)=>({name:`Ahorn ${i+1}`,radius:.31,height:2.4,tall:7,sway:.38,share:1,scale:[1,1] as const,slope:1,grow(b:Sprout){
      const wood={tone:mapleBark,sides:8,lobes:4,depth:.14,flare:.9,twist:.35,grain:[2,.3] as const,cover:.2,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(i%2?.2:-.16,1,i%3?-.12:.16),4.5,{steps:7,wander:.42,lift:.4})
      b.tube(trunk,.33,.09,wood)
      limbs(b,trunk,.33,.13,{wood,count:9,from:.4,to:1,pitch:[1.25,.35],length:[3.3,2.5],lift:.42,wander:.55,twigs:3,puff:[1,1.2],flat:.56,thick:.62,sides:4})
      b.foliage({tiles:[t.maple,t.maple,t.maples],tone,cards:540,standing:.3,flat:.45,loose:.16})
    }})
    const cedar=(name:string,wide:number,tone:Ramp)=>({name,radius:.19,height:3.3,tall:6.6,sway:.2,share:1,scale:[1,1] as const,slope:1.2,grow(b:Sprout){
      conifer(b,{height:6.6,start:.7,layers:14,per:7,radius:q=>wide*(1-q)**.75*(.84+.26*Math.sin(q*17))+.22,thick:.19,
        wood:{tone:cedarBark,lobes:5,depth:.1,flare:.8,grain:[2,.24],cover:.28},tiles:[t.sprig,t.bough],tone,rise:.36,droop:.76,width:1.12,fold:.48,steps:2})
    }})
    return [cherry('Kirsche',.24),cherry('Alte Kirsche',-.34),
      cedar('Zeder',1.5,ramp(0x0a2a2a,0x1d5a48,0x4c9464,0xb4d68a)),cedar('Breite Zeder',1.85,ramp(0x10301f,0x2c6a3c,0x6ea455,0xd2e08a)),
      ...shades.map(acer)]
  }
})

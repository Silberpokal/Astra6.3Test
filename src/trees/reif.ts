import { mix, tau } from '../geometry'
import { conifer, limbs, roots, shards, spikes } from './habits'
import { grove, polar, ramp, up, v } from './kit'
import { blade, bough, burst, dabs, lance, mass, spray } from './leaves'

// Biom 3, Reifgebirge: Schneelast, klares Eis, Reif auf jedem Zweig.
const bark=ramp(0x2a2630,0x5c4c50,0xa08e8a),fir=ramp(0x0b2630,0x1f4c52,0x7aa8ac,0xf2fbff,0xffffff)
const ice=ramp(0x3f7fc4,0x86c4ec,0xd6f2ff,0xffffff),frost=ramp(0x5a7ab0,0xa6c8ea,0xe6f4ff,0xffffff)
const granite=ramp(0x2c3646,0x5e6c80,0xa2aebc)

export const rime=grove({
  look:{cover:0xeaf4ff},
  leaves:{
    fir:bough({twigs:11,needle:15,width:110,thick:2.5}),
    heavy:bough({twigs:8,needle:21,width:92,angle:.8,thick:3.4}),
    frost:spray(blade(lance),25,{pairs:11,twigs:4,angle:.72,wood:'#cfe0f0'}),
    pine:mass(burst,40,66,.5),
    snow:dabs(150,19)
  },
  species:t=>[
    {name:'Schneetanne',radius:.5,height:6,tall:15,sway:.26,share:1.6,scale:[.55,1.25],slope:1.3,grow(b){
      conifer(b,{height:15,start:1.3,layers:17,per:9,radius:q=>3.5*(1-q)**.88*(.9+.16*Math.sin(q*23))+.34,thick:.42,
        wood:{tone:bark,lobes:5,depth:.12,flare:.7,grain:[2,.2],cover:.5},tiles:[t.fir],tone:fir,rise:.18,droop:.46,width:.98,fold:.36,steps:3,light:[.04,1]})
    }},
    {name:'Eisfichte',radius:.36,height:5,tall:11,sway:.3,share:1.2,scale:[.6,1.35],slope:1.4,grow(b){
      conifer(b,{height:11,start:.7,layers:19,per:7,radius:q=>1.35*(1-q*.82)*(.84+.26*Math.sin(q*31))+.1,thick:.26,
        wood:{tone:bark,flare:.6,grain:[2,.2],cover:.5},tiles:[t.heavy],tone:ramp(0x2a4c74,0x7ea6cc,0xe0f0fc,0xffffff),
        rise:.12,droop:1.05,width:1.2,fold:.6,steps:2,light:[.1,1]})
    }},
    {name:'Frostbirke',radius:.24,height:4,tall:9,sway:.36,share:1,scale:[.7,1.3],slope:1.1,grow(b){
      const wood={tone:ramp(0x4a4c58,0xd8dce4,0xffffff),sides:7,lobes:4,flare:.5,grain:[1,1.2] as const,cover:.45,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.1,1,.06),8,{steps:9,wander:.2,lift:.25})
      b.tube(trunk,.23,.04,wood)
      limbs(b,trunk,.23,.04,{wood,count:13,from:.28,to:.98,pitch:[1,.4],length:[3,1.5],lift:.15,wander:.6,twigs:2,puff:[.85,.6],flat:.9,thick:.55,sides:4,steps:4})
      b.foliage({tiles:[t.frost],tone:frost,cards:470,standing:.6,flat:1,size:1.25,loose:.3,shade:.62})
    }},
    {name:'Krummholzkiefer',radius:.45,height:1.8,tall:3.6,sway:.14,share:1,scale:[.7,1.5],slope:1.5,grow(b){
      const wood={tone:bark,sides:8,lobes:4,depth:.18,flare:.7,twist:.8,grain:[2,.36] as const,cover:.56,keep:true}
      const trunk=b.grow(v(0,-.25,0),v(.9,.8,.25),3.3,{steps:7,wander:.7,lift:.35})
      b.tube(trunk,.34,.1,wood)
      limbs(b,trunk,.34,.1,{wood,count:8,from:.3,to:1,pitch:[1.35,.7],length:[1.9,1.4],lift:.25,wander:.9,twigs:2,puff:[.72,.78],flat:.46,thick:.6,steps:4})
      b.foliage({tiles:[t.pine,t.pine,t.snow],tone:ramp(0x123038,0x2c5c56,0x8fb8b4,0xffffff),cards:420,standing:.25,flat:.34,shade:.3})
    }},
    {name:'Eiswächter',radius:.42,height:3.4,tall:8,sway:.08,share:.7,scale:[.65,1.3],slope:1.2,grow(b){
      const wood={tone:ramp(0x3a4252,0x7c8ca4,0xc8dcec),sides:9,lobes:5,depth:.2,flare:.9,twist:.6,grain:[2,.28] as const,cover:.6,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(-.2,1,.1),6.6,{steps:8,wander:.45,lift:.35})
      b.tube(trunk,.45,.08,wood)
      roots(b,5,1.5,.15,wood,.3)
      limbs(b,trunk,.45,.1,{wood,count:9,from:.32,to:.98,pitch:[1.35,.6],length:[3,1.7],lift:.15,wander:.8,twigs:2,thick:.5,steps:4,sides:4,
        ends:path=>spikes(b,path,5,.62,.05,{tone:ice,glow:.1,grain:[1,.5]},()=>v(0,-1,0))})
    }},
    {name:'Eisdorne',radius:1.05,height:3.4,share:1.1,scale:[.5,1.6],slope:1.7,crystal:true,grow(b){
      shards(b,17,{height:5.2,radius:.5,spread:1.2,lean:.72,tone:ice,sides:6,tip:.5,taper:.7,glow:.14,cover:.16,skew:.2})
      b.rock(v(0,-.15,0),v(1.6,.55,1.45),{tone:granite,detail:3,cover:.8,grain:.5})
    }},
    {name:'Schneefels',radius:1.35,height:2,share:1,scale:[.45,1.7],slope:1.7,grow(b){
      const stone={tone:granite,rough:.07,cuts:12,cover:.82,grain:.5}
      b.rock(v(0,.65,0),v(1.5,1.55,1.3),{...stone,detail:6})
      b.rock(v(-1.35,.2,.5),v(.8,.85,.75),{...stone,detail:3})
      b.rock(v(.9,.05,1.15),v(.6,.5,.65),{...stone,detail:2})
    }},
    {name:'Windharsch',radius:.9,height:2.4,share:.5,scale:[.5,1.5],slope:1.6,crystal:true,grow(b){
      // Vom Wind gekrümmte Eiswelle mit scharfen Zähnen.
      for(let i=0;i<9;i++){
        const a=(i/8-.5)*2.1,h=mix(1.1,3.1,Math.sin((i+.6)/9.4*Math.PI))*b.span(.85,1.12)
        const base=v(Math.sin(a)*1.5,-.2,Math.cos(a)*1.1-1.1),d=v(Math.sin(a)*.2,1,-.25)
        const path=[0,.3,.6,.85,1].map(q=>base.clone().addScaledVector(d,h*q).add(v(0,-h*.16*q**3,h*.62*q**2.4)))
        b.tube(path,.36,.01,{tone:ice,sides:5,kind:1,glow:.12,taper:1.1,grain:[1,.2],cover:.14,keep:i%2===0})
      }
      b.rock(v(0,-.2,-.2),v(1.7,.5,1),{tone:ice,detail:3,cover:.9,grain:.5})
    }}
  ]
})
void tau
void up

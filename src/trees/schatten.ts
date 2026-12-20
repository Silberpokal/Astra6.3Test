import { mix, tau } from '../geometry'
import { drape, limbs, roots, shards, spikes } from './habits'
import { grove, polar, ramp, v } from './kit'
import { blade, blossom, heart, lance, maple, mass, oval, spray, strands } from './leaves'

// Biom 9, Schattenblüte: schwarzes Holz, Blüten als einziges Licht.
const ink=ramp(0x0e0a14,0x2a2034,0x64546e),bloom=ramp(0x3a0a4a,0xa0289a,0xff6ac8,0xffd8f0)
const dusk=ramp(0x1c0c3a,0x5a2a98,0xb070e8,0xf0d0ff),stone=ramp(0x16121e,0x3a3248,0x7a6e8c)

export const shade=grove({
  look:{cover:0x4c3070,ember:0xff48d8},
  leaves:{
    cherry:mass(blossom([[255,170,232],[238,150,255],[255,205,240]],'#8a1a78','#ffd8a0'),54,56,1.4),
    cherries:spray(blossom([[255,170,232],[238,150,255]],'#8a1a78','#ffd8a0'),34,{pairs:8,twigs:3,wood:'#2a2034'}),
    weeping:strands(blossom([[255,180,235],[240,160,255]],'#8a1a78','#ffd8a0'),27,{count:4,pairs:10,spread:.7,angle:.9}),
    wisteria:strands(blade(heart),21,{count:4,pairs:19,spread:.66,angle:.95}),
    maple:mass(blade(maple),96,44,1),
    maples:spray(blade(maple),46,{pairs:7,twigs:3,wood:'#2a2034'}),
    leaf:mass(blade(oval),110,38),
    petal:mass(blade(lance),26,108,.2)
  },
  species:t=>[
    {name:'Schattenkirsche',radius:.5,height:3,tall:8,sway:.34,share:1.5,scale:[.65,1.35],slope:1,grow(b){
      const wood={tone:ink,sides:9,lobes:4,depth:.18,flare:1,twist:.6,grain:[2,.3] as const,cover:.26,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(.46,1,.2),4.6,{steps:8,wander:.75,lift:.5})
      b.tube(trunk,.5,.13,wood)
      roots(b,6,1.8,.18,wood,.34)
      limbs(b,trunk,.5,.2,{wood,count:9,from:.42,to:1,pitch:[1.25,.4],length:[3.7,3.1],lift:.35,wander:.9,twigs:3,puff:[1.02,1.3],flat:.56,thick:.64,sides:5,steps:5})
      b.foliage({tiles:[t.cherry,t.cherry,t.cherries],tone:bloom,cards:560,standing:.26,flat:.46,glow:.16,shade:.28})
    }},
    {name:'Trauerkirsche',radius:.44,height:3.4,tall:8.4,sway:.4,share:1,scale:[.65,1.25],slope:1,grow(b){
      const wood={tone:ink,sides:9,lobes:4,depth:.16,flare:.9,twist:.4,grain:[2,.3] as const,cover:.2,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(-.2,1,.1),5.8,{steps:7,wander:.4,lift:.5}),tips:ReturnType<typeof v>[]=[]
      b.tube(trunk,.46,.14,wood)
      limbs(b,trunk,.46,.16,{wood,count:11,from:.56,to:1,pitch:[.8,.3],length:[3.5,2.8],lift:-1.5,wander:.3,twigs:1,puff:[.6,.8],flat:.7,thick:.5,sides:4,steps:5,
        ends:path=>{for(const u of [.5,.75,1]) tips.push(b.at(path,u))}})
      b.foliage({tiles:[t.cherry],tone:bloom,cards:150,standing:.24,flat:.6,glow:.16,distant:26})
      tips.forEach((p,i)=>{
        if(b.far && i%3) return
        drape(b,p,Math.max(.8,p.y*b.span(.42,.78)),b.far?1.9:1.05,{tile:t.weeping,tone:bloom,glow:.3,steps:b.far?1:3,cross:i%2===0,drift:polar(Math.atan2(p.z,p.x),.35)})
      })
    }},
    {name:'Nachtglyzinie',radius:.6,height:2.8,tall:6.4,sway:.28,share:1,scale:[.65,1.3],slope:.9,grow(b){
      const wood={tone:ramp(0x1c1620,0x4c3e54,0x948298),sides:10,lobes:3,depth:.34,flare:.7,twist:2.6,grain:[3,.36] as const,cover:.24,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(.3,1,-.1),4,{steps:9,wander:.6,lift:.4,swirl:2})
      b.tube(trunk,.5,.18,wood)
      b.tube(trunk.map((p,i)=>p.clone().add(polar(i*1.3,.42-.03*i))),.14,.07,{...wood,sides:5,lobes:0,depth:0,keep:false})
      const tips:ReturnType<typeof v>[]=[]
      limbs(b,trunk,.5,.2,{wood,count:9,from:.66,to:1,pitch:[1.4,1.05],length:[3.8,3.2],lift:-.05,wander:.6,twigs:2,puff:[.85,1],flat:.34,thick:.5,sides:4,steps:4,
        ends:path=>{for(const u of [.45,.72,.96]) tips.push(b.at(path,u))}})
      b.foliage({tiles:[t.leaf],tone:ramp(0x1a1a3a,0x3c4a6a,0x7a9a88,0xd0e8b8),cards:230,standing:.22,flat:.3,distant:34})
      tips.forEach((p,i)=>{
        if(b.far && i%4) return
        drape(b,p,b.span(1,2.3),b.far?1.5:.72,{tile:t.wisteria,tone:i%4?dusk:bloom,glow:.42,steps:b.far?1:2,cross:!b.far})
      })
    }},
    {name:'Schwarzahorn',radius:.44,height:3.6,tall:9,sway:.4,share:1,scale:[.65,1.3],slope:1.1,grow(b){
      const wood={tone:ink,sides:9,lobes:5,depth:.12,flare:.9,twist:.2,grain:[3,.24] as const,cover:.2,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(-.16,1,.14),6.2,{steps:7,wander:.36,lift:.4})
      b.tube(trunk,.44,.08,wood)
      limbs(b,trunk,.44,.14,{wood,count:11,from:.36,to:1,pitch:[1.3,.5],length:[3.7,2.4],lift:.2,wander:.5,twigs:3,puff:[1,1.1],flat:.4,thick:.6,sides:4,steps:4})
      b.foliage({tiles:[t.maple,t.maple,t.maples],tone:ramp(0x1c0816,0x5c1034,0xc02454,0xff8a7a),cards:590,standing:.26,flat:.34,shade:.26})
    }},
    {name:'Dornenbogen',radius:.5,height:2.6,tall:4.4,sway:.06,share:.9,scale:[.6,1.5],slope:1.4,grow(b){
      const wood={tone:ramp(0x120c18,0x34203c,0x8a4a78),sides:7,lobes:3,depth:.16,twist:1.4,grain:[2,.4] as const,glow:-.9,keep:true}
      for(const [a,l,h,r] of [[.3,4.4,3.9,.3],[2.6,2.9,2.6,.22],[4.5,2.1,3.2,.2]]){
        const path=Array.from({length:11},(_,i)=>{
          const q=i/10
          return polar(a+Math.sin(q*3)*.35,.1+l*q*(1-.22*q),-.4+h*Math.sin(q*2.75)*1.04)
        })
        b.tube(path,r,.03,wood)
        spikes(b,path,12,.52,.055,{tone:ramp(0x2a1830,0xa0488a,0xffc0e8),grain:[1,.5]},(i,d)=>polar(i*2.4,1,.55).addScaledVector(d,.3))
        for(const u of [.5,.72,.94]) b.puff(b.at(path,u),b.span(.26,.4))
      }
      b.foliage({tiles:[t.cherry],tone:bloom,cards:60,standing:.2,flat:1,glow:.4,size:.6,distant:14})
    }},
    {name:'Nachtlotus',radius:.35,height:1.6,tall:3,sway:.1,share:.8,scale:[.5,1.6],slope:1.1,grow(b){
      // Riesige Einzelblüte: drei Kränze gewölbter Blätter um ein leuchtendes Herz.
      for(const [x,z,s] of [[0,0,1],[1.5,.6,.56],[-.9,1.15,.42]]){
        const h=1.35*s,stem=b.grow(v(x,-.1,z),v(.08,1,.05),h,{steps:3,wander:.2}),top=stem[stem.length-1]
        b.tube(stem,.1*s,.08*s,{tone:ramp(0x1c2a2e,0x3c5a58,0x7a9a7c),sides:6,keep:true})
        for(let ring=0;ring<3;ring++){
          const n=b.far?4:7-ring,rise=.35+ring*.42,l=(1.15-.2*ring)*s
          for(let i=0;i<n;i++){
            const a=(i+ring*.5)/n*tau,d=polar(a,Math.cos(rise),Math.sin(rise)),path=[0,.3,.62,.86,1].map(q=>top.clone().addScaledVector(d,l*q).add(v(0,l*(.55*q*q-.2*q),0)))
            const side=polar(a+Math.PI/2,1),base:number[][]=[]
            path.forEach((p,j)=>{
              const w=l*[.12,.3,.34,.2,.015][j],tone=ramp(0x4a1070,0xb02ab0,0xff7ad8,0xffe0f6)([.06,.3,.56,.8,1][j]-.06*ring)
              const row=[-1,0,1].map(e=>{
                const q=p.clone().addScaledVector(side,e*w).add(v(0,e?w*.42:0,0))
                return b.vertex(q,d.clone().multiplyScalar(-.4).add(v(0,1,0)).addScaledVector(side,-e*.5).normalize(),tone.clone().multiplyScalar(e?1:.86),e*.5+.5,j*.2,b.flex(q),0,.26+.1*ring,0)
              })
              if(j) for(const e of [0,1]) b.face(base[j-1][e],base[j-1][e+1],row[e],row[e],base[j-1][e+1],row[e+1])
              base.push(row)
            })
          }
        }
        b.lathe(top,v(0,1,0),[[.02,0,0],[.14*s,.1*s,.4],[.17*s,.3*s,.8],[.1*s,.38*s,1],[.01,.36*s,.9]],{tone:ramp(0xffa040,0xfff0a0,0xffffff),sides:8,glow:1.3})
      }
    }},
    {name:'Nachtkristall',radius:.95,height:3,share:.8,scale:[.5,1.6],slope:1.6,crystal:true,grow(b){
      shards(b,14,{height:4.6,radius:.4,spread:1.1,lean:.95,tone:ramp(0x14081e,0x3a1058,0xa02ac0,0xff9af0),sides:5,tip:.5,taper:.72,glow:.4,skew:.24})
      b.rock(v(0,-.1,0),v(1.35,.5,1.2),{tone:stone,detail:3,glow:-.8,grain:.5})
    }},
    {name:'Schattenfels',radius:1.25,height:2,share:.8,scale:[.45,1.5],slope:1.5,grow(b){
      const rock={tone:stone,rough:.08,cuts:12,cover:.5,grain:.5}
      b.rock(v(0,.7,0),v(1.4,1.6,1.2),{...rock,detail:6})
      b.rock(v(1.3,.15,.6),v(.7,.65,.7),{...rock,detail:3})
      b.rock(v(-1,.1,.95),v(.55,.5,.6),{...rock,detail:2})
      for(const [a,r,y,s] of [[2.1,1.2,.5,.4],[2.6,1.35,.18,.34],[.5,1.7,.1,.3],[4.9,1.3,.1,.36]]) b.puff(polar(a,r,y),s)
      b.foliage({tiles:[t.cherry,t.leaf],tone:bloom,cards:70,standing:.3,flat:.6,glow:.22,size:.6,distant:10})
    }}
  ]
})
void mix

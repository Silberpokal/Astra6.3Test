import { mix, tau } from '../geometry'
import { limbs, roots } from './habits'
import { grove, polar, ramp, v } from './kit'
import { blade, coin, ears, fan, heart, lance, maple, mass, oak, oval, spray } from './leaves'

// Biom 5, Sonnenweiden: reifes Korn, warmes Holz, goldenes Laub.
const bark=ramp(0x34231c,0x6e4e38,0xb48c64),pale=ramp(0x6a5c4c,0xb8a488,0xf0e2c4)
const gold=ramp(0x6a2a0c,0xd0701a,0xffb52a,0xfff09a),straw=ramp(0x7a5218,0xc8922c,0xf4cc60,0xfff2b4)

export const harvest=grove({
  look:{cover:0xa08a34},
  leaves:{
    maple:mass(blade(maple),92,46,1),
    maples:spray(blade(maple),50,{pairs:7,twigs:3}),
    fan:mass(blade(fan),86,42,1),
    oak:mass(blade(oak),108,46),
    oaks:spray(blade(oak),50,{pairs:7,twigs:3}),
    coin:spray(coin,24,{pairs:11,twigs:4,angle:.8}),
    ears:ears(15),
    broad:mass(blade(heart),40,66,.8),
    petal:mass(blade(oval),70,52,.35)
  },
  species:t=>[
    {name:'Goldahorn',radius:.46,height:3.6,tall:9.5,sway:.42,share:1.4,scale:[.65,1.35],slope:1,grow(b){
      const wood={tone:bark,sides:9,lobes:4,depth:.14,flare:.9,twist:.3,grain:[2,.24] as const,cover:.2,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.2,1,-.12),5.8,{steps:7,wander:.4,lift:.4})
      b.tube(trunk,.46,.1,wood)
      limbs(b,trunk,.46,.18,{wood,count:10,from:.4,to:1,pitch:[1.2,.35],length:[4,3.2],lift:.45,wander:.55,twigs:3,puff:[1.15,1.35],flat:.58,thick:.62,sides:4})
      b.foliage({tiles:[t.maple,t.maple,t.maples],tone:gold,cards:610,standing:.3,flat:.45,loose:.14})
    }},
    {name:'Ginkgo',radius:.4,height:4,tall:12,sway:.36,share:1,scale:[.65,1.25],slope:1,grow(b){
      const wood={tone:pale,sides:8,lobes:5,depth:.12,flare:.7,grain:[3,.2] as const,cover:.12,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.03,1,.04),11,{steps:9,wander:.14,lift:.3})
      b.tube(trunk,.4,.05,wood)
      limbs(b,trunk,.4,.05,{wood,count:16,from:.24,to:.98,pitch:[1,.4],length:[3.5,1.2],lift:.55,wander:.4,twigs:1,puff:[.92,.66],flat:.8,thick:.5,sides:4,steps:4})
      b.foliage({tiles:[t.fan],tone:ramp(0x8a6210,0xe0ae1c,0xffe04a,0xfffac0),cards:600,standing:.36,flat:.7,loose:.2,shade:.44})
    }},
    {name:'Alte Eiche',radius:.95,height:3.4,tall:11,sway:.26,share:1,scale:[.7,1.35],slope:.9,grow(b){
      const wood={tone:ramp(0x2c241c,0x5c4c38,0xa08a64),sides:11,lobes:6,depth:.16,flare:1,twist:.3,grain:[3,.26] as const,cover:.36,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(-.1,1,.08),5.4,{steps:6,wander:.24,lift:.3})
      b.tube(trunk,.98,.2,{...wood,taper:1.2})
      roots(b,7,2.2,.28,wood,.4)
      limbs(b,trunk,.98,.42,{wood,count:9,from:.42,to:.95,pitch:[1.42,.35],length:[5.6,4.2],lift:.42,wander:.95,twigs:3,puff:[1.4,1.8],flat:.62,thick:.55,sides:5,steps:5})
      b.foliage({tiles:[t.oak,t.oak,t.oaks],tone:ramp(0x2e2a0e,0x7a7420,0xd0b03a,0xfff0a0),cards:660,standing:.3,flat:.46,distant:72})
    }},
    {name:'Goldpappel',radius:.3,height:5,tall:15,sway:.6,share:.9,scale:[.6,1.15],slope:1,grow(b){
      const wood={tone:pale,sides:7,lobes:4,depth:.08,flare:.6,grain:[2,.2] as const,cover:.1,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(-.02,1,.03),14,{steps:10,wander:.06,lift:.3})
      b.tube(trunk,.3,.03,wood)
      limbs(b,trunk,.3,.04,{wood,count:24,from:.14,to:.97,pitch:[.5,.3],length:[2.5,1.1],lift:.45,wander:.2,twigs:0,puff:[.68,.46],flat:1.5,thick:.45,sides:3,steps:3})
      b.foliage({tiles:[t.coin],tone:ramp(0x5a5a14,0xb8a024,0xffd84a,0xfff6b4),cards:560,standing:.6,flat:1,size:1.15,loose:.5,shade:.42,distant:80})
    }},
    {name:'Kakibaum',radius:.34,height:2.6,tall:6,sway:.24,share:.8,scale:[.7,1.35],slope:1,grow(b){
      const wood={tone:ramp(0x2c2422,0x64524a,0xa8927c),sides:8,lobes:4,depth:.16,flare:.8,twist:.6,grain:[2,.4] as const,cover:.24,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.3,1,.16),3.8,{steps:7,wander:.55,lift:.4})
      b.tube(trunk,.34,.08,wood)
      limbs(b,trunk,.34,.1,{wood,count:9,from:.4,to:1,pitch:[1.25,.4],length:[2.6,2],lift:.3,wander:.95,twigs:2,puff:[.52,.6],flat:.7,thick:.6,steps:4,sides:4,ends(path,r,q,i){
        if(b.far && i%3) return
        for(let j=0;j<2;j++){
          const p=b.at(path,.72+.26*j).add(v(b.span(-.14,.14),-.22,b.span(-.14,.14))),s=b.span(.12,.16)*(b.far?1.6:1)
          b.lathe(p,v(0,1,0),[[.01,-s*.8,.2],[s*.8,-s*.55,.35],[s*1.05,0,.6],[s*.8,s*.5,.8],[.01,s*.6,1]],{tone:ramp(0xc43c0c,0xff7a16,0xffb04a),sides:7,glow:.12})
        }
      }})
      b.foliage({tiles:[t.broad],tone:ramp(0x5a2410,0xb85a1c,0xe8a03a,0xffe08a),cards:190,standing:.4,flat:.8,size:.85,distant:38})
    }},
    {name:'Garben',radius:.75,height:1.7,tall:2.2,sway:.12,share:.9,scale:[.75,1.3],slope:.8,grow(b){
      for(const [x,z,s,lean] of [[0,0,1,.04],[1.25,.5,.86,-.1],[.35,-1.2,.92,.08]]){
        const foot=v(x,-.05,z),mid=v(x+lean,.92*s,z),n=b.far?5:15
        b.lathe(foot,v(lean,1,0),[[.46*s,0,.1],[.36*s,.45*s,.3],[.23*s,.9*s,.5],[.34*s,1.2*s,.6]],{tone:straw,sides:11,lobes:11,depth:.07,grain:[5,.3],dark:.5})
        b.lathe(mid.clone().add(v(0,-.08*s,0)),v(lean,1,0),[[.25*s,0,.1],[.285*s,.05*s,.5],[.285*s,.11*s,.6],[.25*s,.16*s,.2]],{tone:ramp(0x7a3a1c,0xb86a34,0xe0a060),sides:10,grain:[6,2]})
        for(let i=0;i<n;i++){
          const a=i*2.4,q=Math.sqrt((i+.5)/n),from=mid.clone().add(polar(a,.1*s,0))
          b.strip([0,.35,.7,1].map(k=>from.clone().add(polar(a,q*.62*s*k**1.5,1.14*s*k*(1-.3*q*k)))),()=>(b.far?1.15:.7)*s,
            {tile:t.ears,tone:k=>straw(.15+.7*k+b.span(-.08,.08)).multiplyScalar(mix(.6,1,k)),loose:1.2,round:mid},polar(a+Math.PI/2,1))
        }
      }
    }},
    {name:'Sonnenblumen',radius:0,height:2.6,tall:3.2,sway:.34,share:.8,scale:[.75,1.25],slope:.9,grow(b){
      const green=ramp(0x2c4416,0x5c8428,0xa8c84a)
      for(let i=0;i<7;i++){
        const a=i*2.4,h=mix(3.1,1.7,i/7)*b.span(.92,1.08),r=.12+.66*Math.sqrt(i/7)
        const stem=b.grow(polar(a,r,-.1),polar(a,.08,1),h,{steps:5,wander:.14,lift:.1}),top=stem[stem.length-1]
        b.tube(stem,.045,.03,{tone:green,sides:4,keep:true})
        for(let j=0;j<(b.far?1:4);j++){
          const p=b.at(stem,.25+j*.18),d=polar(a+j*2.4,1,.35),l=b.span(.5,.7)
          b.strip([0,.5,1].map(k=>p.clone().addScaledVector(d,l*k).add(v(0,-l*.6*k*k,0))),()=>l*.9,{tile:t.broad,tone:k=>green(.35+.5*k),fold:.2,loose:.4})
        }
        // Blütenkopf neigt sich zur Sonne im Norden.
        const face=v(-.35+b.span(-.3,.3),.5,-1).normalize(),s=b.span(.26,.34)
        const x=face.clone().cross(v(0,1,0)).normalize(),y=x.clone().cross(face)
        for(let j=0;j<(b.far?6:17);j++){
          const c=j/(b.far?6:17)*tau,d=x.clone().multiplyScalar(Math.cos(c)).addScaledVector(y,Math.sin(c))
          const p0=top.clone().addScaledVector(d,s*.55),p1=top.clone().addScaledVector(d,s*1.5).addScaledVector(face,s*(j%2?.22:-.02))
          const w=d.clone().cross(face).multiplyScalar(s*(b.far?.6:.23)),m=p0.clone().lerp(p1,.45),tint=ramp(0xd87a0a,0xffb81c,0xffe860),k=b.flex(top)
          const u=[[p0,.1],[m.clone().add(w),.5],[p1,1],[m.clone().sub(w),.45]] as const
          const ids=u.map(([p,q])=>b.vertex(p,face,tint(q),.3,q,k,0,.1,0))
          b.face(ids[0],ids[1],ids[2],ids[0],ids[2],ids[3])
        }
        b.lathe(top.clone().addScaledVector(face,-s*.1),face,[[s*.2,-s*.2,.1],[s*.66,0,.3],[s*.62,s*.16,.5],[s*.3,s*.24,.9],[.01,s*.2,.6]],{tone:ramp(0x2c4416,0x3a1c0c,0x7a4418),sides:9,grain:[7,5]})
      }
    }},
    {name:'Feldstein',radius:1.05,height:1.5,share:.7,scale:[.45,1.6],slope:1.4,grow(b){
      const stone={tone:ramp(0x5a4a3c,0x9a866c,0xe0cca4),rough:.08,cuts:12,cover:.36,grain:.5}
      b.rock(v(0,.4,0),v(1.25,1.1,1.05),{...stone,detail:6})
      b.rock(v(.2,1.45,.1),v(.62,.34,.55),{...stone,detail:3,cover:.3})
      b.rock(v(1.15,.1,.55),v(.6,.5,.55),{...stone,detail:3})
      for(let i=0;i<9;i++){
        const a=i*.72+.3,p=polar(a,1.25+.15*Math.sin(i*3),-.05)
        if(b.far && i%3) continue
        b.strip([0,.5,1].map(k=>p.clone().add(polar(a,.3*k*k,.85*k))),()=>.55,{tile:t.ears,tone:k=>straw(.2+.65*k),loose:1},polar(a+1.57,1))
      }
    }}
  ]
})
void lance

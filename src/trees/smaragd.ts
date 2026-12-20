import { mix, tau } from '../geometry'
import { conifer, crest, drape, limbs, roots } from './habits'
import { grove, polar, ramp, up, v } from './kit'
import { beard, blade, bough, frond, heart, lance, mass, oval, spray } from './leaves'

// Biom 0, Smaragdwald: feucht, alt, vermoost.
const cedarBark=ramp(0x5c4036,0x9a6c52,0xcf9f7c),grey=ramp(0x57534a,0x928872,0xcabfa2)
const pine=ramp(0x0b2a28,0x1f5a41,0x5f9a4e,0xb9d77a),broad=ramp(0x0c2f26,0x2a7040,0x6fae45,0xd4e27a)
const fern=ramp(0x14442f,0x3f8a3f,0x9bcb54,0xe2f08a),lichen=ramp(0x4b6a4a,0x8fae72,0xd3dfaa)

export const emerald=grove({
  look:{cover:0x4f7a2a},
  leaves:{
    bough:bough({twigs:11,needle:13,width:112}),
    oval:spray(blade(oval),42,{pairs:8,twigs:3}),
    crown:mass(blade(oval),150,37),
    heart:mass(blade(heart),105,38,.9),
    fern:frond({pairs:15,width:116,lobes:9,tip:.55}),
    beard:beard(),
    bamboo:spray(blade(lance),62,{pairs:7,twigs:2,angle:.6,droop:.5}),
    sprig:bough({twigs:8,needle:20,width:84,angle:.72,thick:2.7})
  },
  species:t=>[
    {name:'Riesenzeder',radius:1.15,height:9,tall:25,sway:.55,share:1.5,scale:[.72,1.25],slope:1.1,grow(b){
      const wood={tone:cedarBark,sides:11,lobes:7,depth:.13,flare:.95,twist:.12,grain:[3,.09] as const,cover:.42,keep:true}
      const trunk=b.grow(v(0,-.5,0),v(.03,1,.02),25,{steps:10,wander:.07,lift:.3})
      b.tube(trunk,1.05,.09,wood)
      limbs(b,trunk,1.05,.09,{wood:{...wood,cover:.5},count:20,from:.26,to:.97,pitch:[1.5,.95],length:[6.6,1.5],lift:-.12,wander:.34,
        twigs:0,thick:.34,steps:3,sides:4,ends(path,r,q){
          const n=b.far?2:q>.8?4:6
          for(let j=0;j<n;j++){
            const u=b.far?mix(.45,.9,j):mix(.3,1,j/(n-1)),end=u>.99,side=j%2?1:-1
            const d=b.heading(path,u).setY(0).normalize().applyAxisAngle(up,end?0:side*1.02)
            const from=b.at(path,u),l=mix(3.5,2,q)*(end?1:mix(1.15,.85,u))*(b.far?1.5:1)
            const way=[0,.33,.67,1].map(k=>from.clone().addScaledVector(d,l*k).add(v(0,l*(.1*k-.36*k*k),0)))
            b.strip(way,k=>l*(b.far?1.15:.94)*mix(.7,1,Math.sin(k*2.7+.2)),{tile:t.bough,fold:.34,loose:.3,
              round:v(0,from.y-2.6,0),tone:(k,e)=>pine(.12+.5*k+.2*u+.12*q+(e?0:.08)).multiplyScalar(mix(.42,1,k)*mix(.6,1,u))})
          }
          if(!b.far && q<.6) drape(b,b.at(path,.55),b.span(1,2.3),.8,{tile:t.beard,tone:lichen,steps:2})
        }})
      b.puff(trunk[trunk.length-1],v(.8,1.3,.8))
      b.foliage({tiles:[t.sprig],tone:pine,cards:16,distant:3,flat:1})
    }},
    {name:'Kampferbaum',radius:.72,height:4,tall:12.5,sway:.42,share:1.35,scale:[.7,1.3],slope:.9,grow(b){
      const wood={tone:grey,sides:10,lobes:5,depth:.16,flare:1.15,twist:.3,grain:[2,.2] as const,cover:.46,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(.22,1,.1),6.4,{steps:7,wander:.34,lift:.4})
      b.tube(trunk,.74,.1,{...wood,taper:1.25})
      roots(b,6,2.5,.24,wood,.34)
      limbs(b,trunk,.74,.34,{wood,count:9,from:.42,to:.95,pitch:[1.3,.42],length:[6.2,5.4],lift:.5,wander:.62,twigs:3,puff:[1.55,2],flat:.6,thick:.66,sides:5,steps:4})
      b.foliage({tiles:[t.crown,t.oval,t.crown],tone:broad,cards:720,standing:.3,flat:.42,loose:.12,distant:74})
    }},
    {name:'Baumfarn',radius:.28,height:3.4,tall:6,sway:.42,share:1.1,scale:[.65,1.35],slope:1,grow(b){
      const trunk=b.grow(v(0,-.3,0),v(.16,1,.08),4.1,{steps:8,wander:.16,lift:.4})
      b.tube(trunk,.3,.2,{tone:ramp(0x4a362a,0x7c5a40,0xb48a5c),sides:8,lobes:9,depth:.16,flare:.6,twist:1.3,grain:[3,1.1],cover:.3,keep:true})
      const top=trunk[trunk.length-1]
      crest(b,top,19,3.1,{tile:t.fern,tone:fern,width:.42,rise:[1.25,-.1],droop:1.35,steps:6,distant:10})
      crest(b,top.clone().add(v(0,-.22,0)),6,1.9,{tile:t.fern,tone:ramp(0x3d2a18,0x8a6430,0xc59a4e),width:.36,rise:[-.5,-1],droop:.7,steps:3,distant:3})
      for(let i=0;i<3;i++){
        const a=i*2.1+.4,curl=Array.from({length:8},(_,j)=>{
          const q=j/7,w=q*q*6.4
          return top.clone().add(polar(a,.12+.3*q-.16*q*Math.cos(w),.75*Math.min(1,q*1.7)+.15*Math.sin(w)))
        })
        b.tube(curl,.045,.018,{tone:fern,sides:4})
      }
    }},
    {name:'Schlanke Sugi',radius:.4,height:6,tall:14,sway:.4,share:1.2,scale:[.62,1.3],slope:1.2,grow(b){
      conifer(b,{height:14,start:2.1,layers:19,per:8,radius:q=>2.45*(1-q)**.72*(.82+.3*Math.sin(q*19))+.4,thick:.36,
        wood:{tone:cedarBark,lobes:5,depth:.1,flare:.8,grain:[2,.12],cover:.3},tiles:[t.sprig,t.bough],
        tone:ramp(0x092426,0x18504a,0x3f8a63,0xa5cf86),rise:.42,droop:.8,width:1.12,fold:.5,steps:2})
    }},
    {name:'Lichtbirke',radius:.2,height:5,tall:9.5,sway:.6,share:.75,scale:[.7,1.25],slope:.9,grow(b){
      const wood={tone:ramp(0x3d3b38,0xd8d2c0,0xfffaea),sides:7,grain:[1,1.3] as const,flare:.5,lobes:4,cover:.16,keep:true}
      for(const [x,z,h,lean] of [[0,0,9,.12],[.42,.2,7.4,-.3]]){
        const trunk=b.grow(v(x,-.3,z),v(lean,1,lean*.4),h,{steps:8,wander:.14,lift:.25})
        b.tube(trunk,.17,.035,wood)
        limbs(b,trunk,.17,.035,{wood,count:8,from:.36,to:.98,pitch:[.9,.5],length:[2.3,1.1],lift:-.35,wander:.5,twigs:1,puff:[.72,.6],flat:.95})
      }
      b.foliage({tiles:[t.heart],tone:ramp(0x24502a,0x6fa038,0xc6d94e,0xfff3a0),cards:330,standing:.45,flat:.9,size:1.05,loose:.5,shade:.5,distant:80})
    }},
    {name:'Bambushain',radius:.75,height:5,tall:9.5,sway:.85,share:.85,scale:[.7,1.2],slope:.9,grow(b){
      const leafage=ramp(0x1d4d2c,0x5f9d3c,0xc6dc6a)
      for(let i=0;i<11;i++){
        const a=i*2.4,r=.12+Math.sqrt(i/11)*.95,h=b.span(6.4,9.6)
        const cane=b.grow(polar(a,r,-.2),polar(a,.13,1),h,{steps:9,wander:.05,lift:-.16})
        b.tube(cane,.062,.02,{tone:i%4===2?ramp(0x6f6a26,0xb9a63e,0xeedb82):ramp(0x234a2a,0x5d8f3a,0xb3cf6a),sides:4,grain:[1,.8],
          bulge:q=>1+.2*Math.max(0,Math.cos(q*tau*11))**8,keep:i%3===0})
        for(let j=0;j<5;j++){
          const q=mix(.45,1,j/4),p=b.at(cane,q),d=polar(a+j*2.4+b.rng(),1,b.span(-.1,.35)),l=b.span(.9,1.5)
          if(b.far && (i+j)%2) continue
          b.strip([0,.5,1].map(k=>p.clone().addScaledVector(d,l*k).add(v(0,-l*.42*k*k,0))),()=>l*(b.far?1.5:.95),{tile:t.bamboo,loose:.9,lean:.5,
            round:v(0,p.y-.8,0),tone:k=>leafage(.2+.55*k+.25*q)},polar(a+j,1,.4))
        }
      }
    }},
    {name:'Moosiger Baumstumpf',radius:.72,height:2.4,tall:4,sway:.12,share:.6,scale:[.7,1.35],slope:1.1,grow(b){
      const wood={tone:grey,sides:13,lobes:6,depth:.2,flare:1.1,twist:.16,grain:[3,.22] as const,cover:.62,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(.1,1,0),3.1,{steps:6,wander:.2})
      b.tube(trunk,.72,.5,{...wood,jag:.85})
      const top=trunk[trunk.length-1]
      roots(b,7,2,.22,wood,.42)
      for(let i=0;i<7;i++){
        const y=.6+i*.33,a=.5+i*.75+b.span(-.3,.3),r=b.span(.26,.44)
        b.lathe(polar(a,.6-.03*i,y),v(Math.cos(a)*.12,1,Math.sin(a)*.12),[[.02,-.1,0],[r*.7,-.05,.2],[r,.02,.95],[r*.8,.07,.6],[.02,.12,.35]],
          {tone:ramp(0xfff0cf,0xb5622c,0x8a3c22,0xf3c98c),sides:9,wobble:.2})
      }
      crest(b,top.clone().add(v(0,-.1,0)),7,1,{tile:t.fern,tone:fern,width:.44,rise:[1.2,.2],steps:4,distant:5})
      for(let i=0;i<3;i++) crest(b,polar(i*2.2,1.05,.06),6,.95,{tile:t.fern,tone:fern,width:.46,rise:[1.1,.35],steps:4,distant:2})
    }},
    {name:'Farnfels',radius:1.35,height:1.9,share:.75,scale:[.45,1.5],slope:1.3,sway:.1,grow(b){
      const stone={tone:ramp(0x26343a,0x566667,0x9ba193),cover:.62,rough:.07,cuts:11,grain:.5}
      b.rock(v(0,.55,0),v(1.5,1.35,1.25),{...stone,detail:6})
      b.rock(v(1.25,.12,.75),v(.75,.6,.8),{...stone,detail:3})
      b.rock(v(-1.1,.05,.9),v(.6,.45,.5),{...stone,detail:2})
      for(const [a,r,y,n,l] of [[.4,.35,1.72,8,.95],[2.4,1.35,.1,7,1],[4.3,1.4,.08,7,.85],[5.6,1.9,.05,5,.7]]) crest(b,polar(a,r,y),n,l,
        {tile:t.fern,tone:fern,width:.44,rise:[1.25,.3],steps:4,distant:4})
    }}
  ]
})

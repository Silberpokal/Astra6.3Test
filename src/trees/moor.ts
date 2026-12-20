import { mix, tau } from '../geometry'
import { crest, drape, limbs, roots, toadstool } from './habits'
import { grove, polar, ramp, v, type Sprout, type V, type Wood } from './kit'
import { beard, blade, bough, frond, heart, lance, mass, oval, spray } from './leaves'

// Biom 6, Nebelmoor: Stelzwurzeln, Bärte, kaltes Pilzlicht.
const bark=ramp(0x4c524a,0x828a78,0xbcbc9c),wet=ramp(0x5e483e,0x967862,0xcab090)
const leafage=ramp(0x1c463a,0x35704a,0x6f9c4e,0xc8d474),lichen=ramp(0x3a5048,0x7c9478,0xc4d0a4)
const ghost=ramp(0x0c4a50,0x22a08c,0x84f0c0,0xe8ffe0)

/** Wurzel, die vom Stamm im Bogen ins Wasser greift. */
function stilt(b:Sprout,from:V,a:number,reach:number,thick:number,wood:Wood) {
  const path=Array.from({length:6},(_,j)=>{
    const q=j/5
    return v(from.x,0,from.z).add(polar(a+Math.sin(q*3)*.16,reach*(1-(1-q)**1.8),from.y*(1-q**2.3)-.3*q))
  })
  b.tube(path,thick,thick*.5,{...wood,sides:5,lobes:0,depth:0,flare:0,keep:false})
}

export const marsh=grove({
  look:{cover:0x52703a,ember:0x6affc0},
  leaves:{
    leaf:mass(blade(oval),140,36),
    twig:spray(blade(oval),42,{pairs:8,twigs:3}),
    feather:bough({twigs:12,needle:11,width:100,angle:.9,thick:1.7}),
    beard:beard(120),
    roots:beard(34,3.6),
    fern:frond({pairs:15,width:112,lobes:9,tip:.55}),
    horse:bough({twigs:6,needle:40,width:60,angle:.6,thick:1.9}),
    round:mass(blade(heart),70,48,.9),
    reed:spray(blade(lance),88,{pairs:5,twigs:1,angle:.36})
  },
  species:t=>[
    {name:'Mangrove',radius:.62,height:3.4,tall:8,sway:.3,share:1.5,scale:[.65,1.3],slope:.9,grow(b){
      const wood={tone:wet,sides:9,lobes:4,depth:.14,twist:.4,grain:[2,.3] as const,cover:.34,keep:true}
      const trunk=b.grow(v(0,1.5,0),v(.16,1,.12),3.8,{steps:6,wander:.5,lift:.4})
      b.tube(trunk,.36,.09,wood)
      for(let i=0;i<11;i++) stilt(b,b.at(trunk,.02+.02*(i%5)).add(v(0,.35-.1*(i%4),0)),i/11*tau+b.span(-.2,.2),b.span(1.3,2.4),b.span(.1,.16),wood)
      limbs(b,trunk,.36,.14,{wood,count:9,from:.34,to:1,pitch:[1.3,.4],length:[3.3,2.8],lift:.35,wander:.8,twigs:2,puff:[1.1,1.3],flat:.5,thick:.66,sides:4,steps:4})
      b.foliage({tiles:[t.leaf,t.twig,t.leaf],tone:leafage,cards:520,standing:.3,flat:.36,distant:80})
    }},
    {name:'Sumpfzypresse',radius:.85,height:7,tall:16,sway:.4,share:1.2,scale:[.6,1.15],slope:1,grow(b){
      const wood={tone:bark,sides:12,lobes:8,depth:.16,flare:1.7,twist:.1,grain:[4,.14] as const,cover:.36,keep:true}
      const trunk=b.grow(v(0,-.5,0),v(.04,1,-.03),15.4,{steps:10,wander:.1,lift:.3})
      b.tube(trunk,.62,.07,wood)
      for(let i=0;i<7;i++){
        const a=i*2.4,r=1.6+.9*(i%3)*.5,h=b.span(.5,1.15)
        if(!b.far) b.lathe(polar(a,r,-.2),v(0,1,0),[[.2,0,0],[.15,h*.5,.4],[.11,h*.9,.8],[.01,h,1]],{tone:bark,sides:6,wobble:.2,cover:.5})
      }
      limbs(b,trunk,.62,.08,{wood,count:18,from:.34,to:.98,pitch:[1.5,1.1],length:[4.4,1.5],lift:-.1,wander:.5,twigs:0,thick:.34,sides:4,steps:3,ends(path,r,q,i){
        const n=b.far?1:q>.75?3:4
        for(let j=0;j<n;j++){
          const u=b.far?.6:mix(.34,1,j/(n-1)),side=j%2?1:-1,d=b.heading(path,u).setY(0).normalize().applyAxisAngle(v(0,1,0),u>.98?0:side*.95)
          const from=b.at(path,u),l=mix(2.5,1.5,q)*(b.far?1.9:1)
          b.strip([0,.5,1].map(k=>from.clone().addScaledVector(d,l*k).add(v(0,-.3*l*k*k,0))),()=>l*(b.far?1.2:.95),{tile:t.feather,fold:.3,loose:.4,round:v(0,from.y-2,0),
            tone:k=>ramp(0x16302a,0x3f6a44,0x8fa658,0xd8d488)(.16+.5*k+.2*q).multiplyScalar(mix(.5,1,k))})
        }
        if(i%2===0 || !b.far) drape(b,b.at(path,.5+.3*b.rng()),b.span(1.5,3.2),b.far?1.6:.95,{tile:t.beard,tone:lichen,steps:2})
      }})
    }},
    {name:'Vorhangfeige',radius:.9,height:3.6,tall:9,sway:.22,share:.9,scale:[.65,1.25],slope:.8,grow(b){
      const wood={tone:ramp(0x574e44,0x948670,0xcabca0),sides:10,lobes:5,depth:.24,flare:.8,twist:.5,grain:[3,.26] as const,cover:.4,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(.05,1,.1),4.8,{steps:6,wander:.3,lift:.3})
      b.tube(trunk,.78,.2,{...wood,taper:1.1})
      // Zwei Begleitstämme verschmelzen oben mit dem Hauptstamm.
      for(const [a,r] of [[.8,1],[3.4,1.2]]) b.tube([polar(a,r,-.3),polar(a+.2,r*.85,1.2),polar(a+.1,r*.5,2.6),b.at(trunk,.82)],.26,.2,{...wood,sides:6,flare:.5,keep:false})
      roots(b,7,2.2,.2,wood,.3)
      limbs(b,trunk,.78,.32,{wood,count:9,from:.55,to:1,pitch:[1.45,.7],length:[4.7,3.4],lift:.2,wander:.6,twigs:2,puff:[1.3,1.6],flat:.46,thick:.55,sides:4,steps:4,ends(path,r,q,i){
        if(b.far && i%2) return
        for(const u of [.45,.72]){
          const p=b.at(path,u)
          drape(b,p,p.y*b.span(.55,.95),b.far?1.5:.85,{tile:t.roots,tone:ramp(0x3a302a,0x8a7660,0xc8b894),steps:2})
        }
      }})
      b.foliage({tiles:[t.round,t.leaf],tone:leafage,cards:520,standing:.26,flat:.34,distant:72})
    }},
    {name:'Geisterstumpf',radius:.72,height:2.8,tall:5,sway:.06,share:.8,scale:[.65,1.35],slope:1,grow(b){
      const wood={tone:bark,sides:12,lobes:6,depth:.24,flare:1.2,twist:.5,grain:[3,.26] as const,cover:.55,keep:true}
      const trunk=b.grow(v(0,-.4,0),v(-.16,1,.1),4,{steps:7,wander:.26,lift:.2})
      b.tube(trunk,.72,.42,{...wood,jag:1.3})
      roots(b,7,2.2,.22,wood,.36)
      for(const [u,a] of [[.55,.6],[.72,3.3]]) b.tube(b.grow(b.at(trunk,u),polar(a,1,.5),1.8,{steps:4,wander:1,lift:.5}),.17,.02,{...wood,sides:5,lobes:0,flare:0})
      for(let i=0;i<14;i++){
        const u=.1+.06*i,a=i*2.4+1,p=b.at(trunk,u).add(polar(a,.62-.2*u)),s=b.span(.16,.32)*(1-.3*u)
        if(b.far && i%3) continue
        toadstool(b,p,s*1.1,s,{cap:ghost,stem:ramp(0x8ac8b0,0xd8fff0),glow:.95,lean:polar(a,.9),dome:.5,sides:8})
      }
      for(let i=0;i<3;i++) crest(b,polar(i*2.3+.6,1.05,.02),6,.9,{tile:t.fern,tone:leafage,width:.44,rise:[1.1,.3],steps:4,distant:2})
    }},
    {name:'Riesenpilze',radius:.36,height:3,tall:4.2,sway:.06,share:.9,scale:[.5,1.5],slope:1.1,grow(b){
      const cap=ramp(0xe8fff0,0x2a8a94,0x1c4a78,0x4ad0b8),stem=ramp(0x6a8a80,0xb8d8c4,0xf0fff0)
      toadstool(b,v(0,-.15,0),3.6,1.5,{cap,stem,glow:.5,lean:v(.1,0,.06),dome:.5,sides:18})
      toadstool(b,v(1.25,-.1,.5),2.1,.86,{cap,stem,glow:.55,lean:v(.22,0,.12),dome:.64,sides:14})
      toadstool(b,v(-.8,-.1,.95),1.4,.6,{cap,stem,glow:.6,lean:v(-.2,0,.2),dome:.75,sides:12})
      toadstool(b,v(.35,-.1,-1.1),.85,.4,{cap,stem,glow:.7,lean:v(.1,0,-.3),dome:.85,sides:10})
      toadstool(b,v(-.5,-.1,-.6),.5,.24,{cap,stem,glow:.8,lean:v(-.2,0,-.1),dome:.9,sides:8})
    }},
    {name:'Riesenschachtelhalm',radius:0,height:4,tall:5.6,sway:.5,share:.9,scale:[.55,1.3],slope:1,grow(b){
      const green=ramp(0x14382c,0x3a7a4c,0x8ab868,0xe0e8a0)
      for(let i=0;i<9;i++){
        const a=i*2.4,h=mix(5.6,2.6,i/9)*b.span(.9,1.1),stem=b.grow(polar(a,.14+.75*Math.sqrt(i/9),-.15),polar(a,.1,1),h,{steps:8,wander:.05,lift:.1})
        b.tube(stem,.07,.02,{tone:green,sides:5,grain:[3,.9],bulge:q=>1+.3*Math.max(0,Math.cos(q*tau*9))**6,keep:i<4})
        const rings=b.far?4:Math.round(7*h/5.6)+2
        for(let j=0;j<rings;j++){
          const q=mix(.24,.95,j/(rings-1)),p=b.at(stem,q),s=mix(.62,.26,q)*(b.far?1.3:1)
          if(b.far && i>5) continue
          for(let k=0;k<(b.far?1:3);k++) b.strip([p,p.clone().add(v(0,s*1.1,0))],()=>s*2.2,{tile:t.horse,tone:e=>green(.2+.5*e+.25*q),loose:.3},polar(a+j+k*tau/6,1))
        }
      }
    }},
    {name:'Moorfels',radius:1.3,height:1.6,share:.8,scale:[.45,1.5],slope:1.3,sway:.1,grow(b){
      const stone={tone:ramp(0x1c2628,0x46544f,0x8a9a84),rough:.09,cuts:10,cover:.72,grain:.5}
      b.rock(v(0,.45,0),v(1.5,1.15,1.2),{...stone,detail:6})
      b.rock(v(-1.3,.1,.6),v(.7,.55,.75),{...stone,detail:3})
      for(let i=0;i<7;i++){
        const a=1+i*.5,s=b.span(.12,.26)
        if(!b.far || i%3===0) toadstool(b,polar(a,1.35+.1*Math.sin(i*5),-.03),s*2,s,{cap:ghost,stem:ramp(0x8ac8b0,0xd8fff0),glow:.9,lean:polar(a,.3),sides:8})
      }
      for(const [a,r] of [[4.2,1.4],[5.4,1.5]]) for(let i=0;i<4;i++) b.strip([0,.5,1].map(k=>polar(a+i*.08,r,-.05).add(polar(a+i*1.6,.35*k*k,1.5*k))),()=>.5,
        {tile:t.reed,tone:k=>leafage(.25+.6*k),loose:1},polar(a+i,1))
    }}
  ]
})

import { mix, tau } from '../geometry'
import { crest, limbs } from './habits'
import { grove, polar, ramp, v, type Ramp, type Sprout, type V } from './kit'
import { blade, dabs, frond, lattice, mass, oval, spray } from './leaves'

// Biom 7, Korallenschlucht: ein trockener Meeresgrund zwischen roten Wänden.
const red=ramp(0x5a0f2a,0xc02c4a,0xff6a62,0xffc8a0),violet=ramp(0x3a1458,0x8a3ab0,0xe080d8,0xffe0f0)
const sand=ramp(0x6a2c28,0xb8604a,0xe89a70,0xffd8a4),sun=ramp(0x8a3a10,0xe8841c,0xffc84a,0xfff6c0)

/** Verzweigte Geweihkoralle mit hellen Spitzen. */
function antler(b:Sprout,from:V,dir:V,r:number,l:number,n:number,tone:Ramp) {
  const path=b.grow(from,dir,l,{steps:3,wander:.4,lift:.35}),end=path[path.length-1]
  b.tube(path,r,r*(n?.78:.5),{tone:t=>tone((3-n+t)/4),sides:n>1?6:5,grain:[2,1.6],glow:n?0:.2,keep:n>1,cap:!n})
  if(!n || b.far && n<2) return
  const a=b.rng()*tau,k=n>1?3:2
  for(let i=0;i<k;i++) antler(b,end,b.heading(path,1).add(polar(a+i/k*tau,b.span(.55,.85),.1)),r*.74,l*b.span(.68,.88),n-1,tone)
}

export const reef=grove({
  look:{cover:0xd88a78},
  leaves:{
    fan:lattice(),
    polyp:dabs(230,12,.28),
    palm:frond({pairs:26,width:112,broad:.085,tip:.66}),
    bush:mass(blade(oval),96,40),
    feather:spray(blade(oval),17,{pairs:20,twigs:6,angle:1,wood:'#c8788a'})
  },
  species:t=>[
    {name:'Fächerkoralle',radius:.42,height:3,tall:5,sway:.22,share:1.3,scale:[.5,1.5],slope:1.4,grow(b){
      for(const [x,z,a,s,tone] of [[0,0,.2,4.6,red],[.75,.55,1.05,3,violet],[-.8,.4,-.65,2.3,red]] as const){
        const side=polar(a,1),lean=polar(a+Math.PI/2,1)
        b.tube([v(x,-.2,z),v(x,.16*s,z)],.07*s*.6,.045*s*.6,{tone,sides:6,flare:1.2,keep:true})
        // Leicht gewölbter Fächer: drei Bahnen nebeneinander wären teurer, die Krümmung läuft in der Höhe.
        b.strip([0,.3,.6,.85,1].map(k=>v(x,.05*s+k*s,z).addScaledVector(lean,.2*s*Math.sin(k*2.2))),()=>s*1.06,
          {tile:t.fan,tone:(k,e)=>tone(.16+.74*k+(e?.06:0)),fold:.16,loose:.8,sides:1,lean:.8,glow:.1},side)
      }
      b.rock(v(0,-.15,0),v(1,.42,.8),{tone:sand,detail:3,grain:.6})
    }},
    {name:'Tischkoralle',radius:.5,height:2.4,share:1,scale:[.5,1.6],slope:1.1,grow(b){
      const tone=ramp(0x3a2a5c,0x7a4a98,0xd880b8,0xffe4d0)
      b.lathe(v(0,-.2,0),v(.04,1,.02),[[.72,0,.1],[.42,.5,.2],[.3,1.2,.3],[.36,1.9,.35],[.2,2.5,.4],[.16,3,.4]],{tone,sides:10,lobes:5,depth:.12,grain:[3,.8]})
      for(const [y,r,x,z] of [[1.15,1.25,.35,.2],[1.95,1.75,-.2,-.15],[2.75,1.3,.2,.1],[3.15,.75,-.1,.05]])
        b.lathe(v(x,y-.2,z),v(.05*x,1,.08*z),[[.2,-.28,.15],[r*.6,-.08,.3],[r*.94,.02,.55],[r,.09,1],[r*.9,.12,.92],[r*.5,.08,.7],[.05,.1,.62]],
          {tone,sides:19,wobble:.24,lobes:13,depth:.035,grain:[8,2.4],glow:q=>q>.35 && q<.7?.16:0})
    }},
    {name:'Röhrenkoralle',radius:.8,height:2.6,share:1,scale:[.5,1.6],slope:1.3,grow(b){
      for(let i=0;i<17;i++){
        const q=Math.sqrt(i/17),a=i*2.4,h=mix(3.3,.8,q)*b.span(.8,1.15),r=b.span(.17,.28)*(1-.2*q),tone=i%5===2?sun:violet
        if(b.far && i%2) continue
        b.lathe(polar(a,.95*q,-.2),polar(a,.34*q,1),[[r*.8,0,0],[r*.84,h*.4,.35],[r,h*.8,.7],[r*1.16,h*.97,.95],[r*1.06,h,1],[r*.8,h*.95,.5],[r*.6,h*.68,0]],
          {tone,sides:8,wobble:.16,lobes:6,depth:.05,grain:[3,.8],dark:.5,glow:t=>t>.45 && t<.75?.22:0})
      }
    }},
    {name:'Hirnkoralle',radius:1.15,height:1.7,share:.8,scale:[.4,1.5],slope:1.4,grow(b){
      b.rock(v(0,.55,0),v(1.35,1.3,1.3),{tone:ramp(0x6a2438,0xd06a50,0xffb870,0xfff0b8),detail:b.far?1:9,cuts:0,rough:.02,folds:.14,grain:1.2})
      b.rock(v(1.3,.12,.65),v(.62,.58,.6),{tone:ramp(0x3a1458,0x9a4ab0,0xf0a0d0),detail:5,cuts:0,rough:.02,folds:.16,grain:1.6})
    }},
    {name:'Geweihkoralle',radius:.5,height:2.6,share:1,scale:[.5,1.5],slope:1.3,grow(b){
      const tone=ramp(0x8a2a18,0xe8622c,0xffa860,0xfffbe8)
      for(let i=0;i<4;i++) antler(b,polar(i/4*tau+.3,.14,-.2),polar(i/4*tau+.3,.62,1),.19,1.05,3,tone)
    }},
    {name:'Schluchtpalme',radius:.28,height:5,tall:9,sway:.7,share:1.1,scale:[.65,1.25],slope:1,grow(b){
      const trunk=b.grow(v(0,-.3,0),v(.55,1,.2),7.8,{steps:11,wander:.1,lift:.62})
      b.tube(trunk,.28,.15,{tone:ramp(0x4a2c26,0x946048,0xe0b080),sides:8,flare:.7,grain:[2,1.3],cover:0,keep:true,bulge:q=>1+.07*Math.cos(q*tau*17)})
      const top=trunk[trunk.length-1]
      crest(b,top,17,3.5,{tile:t.palm,tone:ramp(0x16484a,0x2f8a6a,0x9ad06a,0xf4f4a0),width:.36,rise:[1.15,-.25],droop:1.5,steps:6,fold:.5,distant:9})
      crest(b,top.clone().add(v(0,-.2,0)),5,2.1,{tile:t.palm,tone:ramp(0x5a3420,0xb07a40,0xe8c078),width:.32,rise:[-.7,-1.1],droop:.6,steps:3,distant:2})
      if(!b.far) for(let i=0;i<5;i++) b.rock(top.clone().add(polar(i*1.3,.24,-.28)),v(.15,.18,.15),{tone:ramp(0x4a2a14,0x8a5a2c,0xd09a50),detail:1,cuts:0,rough:.04,grain:2})
    }},
    {name:'Federkoralle',radius:.42,height:2.8,tall:5.4,sway:.4,share:1.1,scale:[.55,1.4],slope:1.2,grow(b){
      const wood={tone:ramp(0xa04a6a,0xf09aa8,0xffe0d8),sides:9,lobes:5,depth:.08,flare:.9,grain:[2,.8] as const,glow:.06,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(-.14,1,.1),3.7,{steps:7,wander:.3,lift:.35})
      b.tube(trunk,.4,.12,wood)
      limbs(b,trunk,.4,.16,{wood,count:10,from:.28,to:1,pitch:[1.25,.4],length:[1.9,1.5],lift:.85,wander:.4,twigs:2,puff:[.52,.62],flat:.9,thick:.6,sides:5,steps:4})
      b.foliage({tiles:[t.polyp,t.polyp,t.feather],tone:ramp(0x7a1858,0xd83a8a,0xff8aa8,0xfff0d0),cards:440,standing:.36,flat:.9,glow:.12,shade:.46,size:.95,distant:70})
    }},
    {name:'Schluchtsäule',radius:1.15,height:5,share:.8,scale:[.5,1.5],slope:1.6,grow(b){
      const stone={tone:ramp(0x5a1e24,0xa8443a,0xe08a5c,0xffd09a),strata:.24,rough:.09,cuts:7,grain:.5}
      b.rock(v(0,2.5,0),v(1.15,3.8,1),{...stone,detail:7})
      b.rock(v(1.35,.9,.5),v(.75,1.7,.7),{...stone,detail:4})
      b.rock(v(-1,.35,1),v(.8,.8,.7),{...stone,detail:3})
      if(!b.far) for(let i=0;i<5;i++) b.puff(polar(i*1.5+.5,1.35,.18),b.span(.24,.42))
      b.foliage({tiles:[t.bush],tone:ramp(0x5a2a3a,0xb0506a,0xff9a90,0xffe0b8),cards:40,flat:.8,distant:1})
    }}
  ]
})

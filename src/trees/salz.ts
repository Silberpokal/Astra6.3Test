import { mix, noise, tau } from '../geometry'
import { drape, limbs, roots, shards } from './habits'
import { grove, polar, ramp, v, type Sprout, type V } from './kit'
import { beard, blade, blossom, burst, dabs, lance, mass, oval, spray } from './leaves'

// Biom 2, Salzmeer: gebleichtes Holz, geschichtete Türme, Würfelkristalle.
const salt=ramp(0xb08a7a,0xe8c8b4,0xfff2e2,0xffffff),bleached=ramp(0x8a7a70,0xd8c8b8,0xfff8ee)
const jade=ramp(0x0e3a44,0x1f7a78,0x6cc4a4,0xe0f4c0)

function tower(b:Sprout,at:V,h:number,r:number,tilt:V,sides:number) {
  const rows:[number,number,number][]=[],n=15,shift=b.rng()*50
  for(let i=0;i<=n;i++){
    const t=i/n,layer=noise(i*.9+shift,3.1),shelf=i%3===0?1.2:.84
    rows.push([r*mix(1.25,.5,t**.8)*shelf*(.8+.4*layer),h*t,.15+.75*noise(i*1.7+shift,9)])
  }
  rows.push([r*.9,h*1.03,1],[r*.78,h*1.12,1],[r*.3,h*1.19,.9],[.01,h*1.2,.9])
  b.lathe(at,tilt,rows,{tone:salt,sides,wobble:.42,grain:[2,.7],cover:.3,dark:.6})
}

export const saline=grove({
  look:{cover:0xfff4e6},
  leaves:{
    needle:mass(burst,46,62,.5),
    plume:spray(blade(lance),17,{pairs:19,twigs:5,angle:.5,droop:.5,wood:'#8a5a58'}),
    rose:mass(blossom([[255,150,176],[255,190,200],[255,112,140]],'#b3304e'),42,62,1.4),
    green:mass(blade(oval),100,36),
    crust:beard(90,3.2),
    dab:dabs(230,13)
  },
  species:t=>[
    {name:'Salzturm',radius:1.15,height:5,share:1.2,scale:[.55,1.5],slope:1.4,grow(b){
      tower(b,v(0,-.3,0),5.6,1.15,v(.05,1,.03),15)
      tower(b,v(1.6,-.3,.7),3.1,.75,v(.12,1,-.04),11)
      tower(b,v(-1.2,-.3,1.1),1.7,.6,v(-.1,1,.1),10)
    }},
    {name:'Halitwürfel',radius:1.15,height:2.1,share:.9,scale:[.45,1.5],slope:1.4,crystal:true,grow(b){
      const tone=ramp(0xd88fa6,0xf6c6cc,0xfff0ea,0xffffff)
      for(let i=0;i<17;i++){
        const q=Math.sqrt(i/17),a=i*2.4,s=mix(1.15,.32,q)*b.span(.75,1.2)
        if(b.far && i>9) continue
        b.prism(polar(a,1.35*q,-.25+b.span(0,.45)*(1-q)),v(b.span(-.4,.4),1,b.span(-.4,.4)),s*1.5,s*.78,{tone,sides:4,tip:0,taper:1,flat:true,skew:0,glow:.1})
      }
    }},
    {name:'Salzbaum',radius:.45,height:3,tall:7.5,sway:.14,share:1,scale:[.65,1.35],slope:1,grow(b){
      const wood={tone:bleached,sides:9,lobes:5,depth:.2,flare:1,twist:.9,grain:[3,.24] as const,cover:.5,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.3,1,-.2),4.8,{steps:8,wander:.55,lift:.45})
      b.tube(trunk,.46,.15,wood)
      roots(b,5,1.9,.16,wood,.3)
      limbs(b,trunk,.46,.18,{wood,count:8,from:.4,to:1,pitch:[1.2,.4],length:[3.2,2.7],lift:.3,wander:1,twigs:3,thick:.6,ends(path){
        if(b.rng()<.82) drape(b,b.at(path,.94),b.span(.5,1.35),.62,{tile:t.crust,tone:ramp(0xd8b8ae,0xfff0e6,0xffffff),steps:2,cross:true})
        b.puff(path[path.length-1],.34)
      }})
      b.foliage({tiles:[t.dab],tone:ramp(0xe2b8b0,0xfff1e6,0xffffff),cards:130,standing:.2,flat:.9,distant:34,size:.8})
    }},
    {name:'Drachenbaum',radius:.5,height:3.6,tall:7.4,sway:.2,share:1.1,scale:[.65,1.35],slope:1,grow(b){
      const wood={tone:ramp(0x5a4440,0x9a7c6c,0xdcc0a4),sides:10,lobes:4,depth:.09,flare:.55,grain:[2,.5] as const,cover:.2,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(.05,1,.03),3.6,{steps:5,wander:.12,lift:.2})
      b.tube(trunk,.5,.4,wood)
      // Zweiteilige Gabeln öffnen sich zu einem gleichmäßigen Schirm.
      const fork=(from:V,dir:V,r:number,l:number,n:number)=>{
        const path=b.grow(from,dir,l,{steps:2,wander:.12,lift:.12}),end=path[path.length-1]
        b.tube(path,r,r*.72,{...wood,sides:n>2?6:4,lobes:0,depth:0,flare:0,keep:n>3})
        if(!n){b.puff(end.clone().add(v(0,.22,0)),v(.82,.42,.82));return}
        const a=b.rng()*tau
        for(let i=0;i<2;i++) fork(end,b.heading(path,1).add(polar(a+i*Math.PI,.62,.04)),r*.7,l*.83,n-1)
      }
      for(let i=0;i<3;i++) fork(trunk[trunk.length-1].clone().add(v(0,-.12,0)),polar(i/3*tau+.4,.72,1),.26,1.3,3)
      b.foliage({tiles:[t.needle],tone:jade,cards:470,standing:.34,flat:.3,shade:.26})
    }},
    {name:'Tamariske',radius:.3,height:2.4,tall:5,sway:.5,share:1.2,scale:[.65,1.4],slope:1,grow(b){
      const wood={tone:ramp(0x5a3c3c,0x9a6e62,0xd8a890),sides:6,flare:.6,lobes:3,depth:.12,twist:.6,grain:[2,.4] as const,cover:.2}
      for(let i=0;i<5;i++){
        const a=i/5*tau+.4,trunk=b.grow(polar(a,.16,-.2),polar(a,.55,1),b.span(2.3,3.3),{steps:6,wander:.6,lift:.35})
        b.tube(trunk,.16,.05,{...wood,keep:i<3})
        limbs(b,trunk,.16,.05,{wood,count:4,from:.45,to:1,pitch:[1,.5],length:[1.5,1.3],lift:-.2,wander:.6,twigs:1,puff:[.62,.74],flat:.85,sides:3,steps:3})
      }
      b.foliage({tiles:[t.plume],tone:ramp(0x6a3a5c,0xc4627c,0xff9fa4,0xffe6d4),cards:470,standing:.75,flat:1.1,size:1.35,loose:.8,shade:.45,distant:70})
    }},
    {name:'Flaschenbaum',radius:.75,height:2.6,tall:4.6,sway:.14,share:.8,scale:[.6,1.4],slope:1.1,grow(b){
      const wood={tone:ramp(0x8a6658,0xc49a80,0xf2d4b4),sides:12,lobes:5,depth:.07,flare:.3,grain:[2,.6] as const,cover:.22,keep:true}
      const trunk=b.grow(v(0,-.3,0),v(-.08,1,.05),2.9,{steps:9,wander:.1,lift:.2})
      b.tube(trunk,.72,.34,{...wood,bulge:q=>1+.42*Math.sin(Math.min(1,q*1.25)*Math.PI)**1.3})
      limbs(b,trunk,.72,.34,{wood,count:7,from:.82,to:1,pitch:[1.2,.3],length:[1.5,1.6],lift:.75,wander:.5,twigs:1,puff:[.5,.62],flat:.7,thick:.5,steps:4})
      b.foliage({tiles:[t.rose,t.rose,t.green],tone:ramp(0x6a4048,0xd08a8c,0xffd6cc,0xffffff),cards:230,standing:.2,flat:.8,distant:40,shade:.5})
    }},
    {name:'Salznadeln',radius:1,height:4,share:.8,scale:[.5,1.6],slope:1.6,grow(b){
      const stone={tone:salt,strata:.2,rough:.1,cuts:9,cover:.42,grain:.5}
      b.rock(v(0,2,0),v(.95,3.1,.72),{...stone,detail:6})
      b.rock(v(1.15,.8,.35),v(.6,1.6,.5),{...stone,detail:4})
      b.rock(v(-.95,.3,-.4),v(.7,.8,.6),{...stone,detail:3})
    }},
    {name:'Rosensalz',radius:.7,height:1.4,share:.6,scale:[.5,1.6],slope:1.5,crystal:true,grow(b){
      shards(b,19,{height:2.5,radius:.3,spread:.95,lean:1,tone:ramp(0xc05a7a,0xf08a9a,0xffc8c0,0xfff4ec),sides:4,tip:.35,taper:.9,glow:.2})
    }}
  ]
})

import type { Hamlet } from '../hamlets'
import { tau, type Point } from '../geometry'
import { boat, crag, crystal, field, haystack, paving, pond, ring, sign, walk } from './commons'
import type { Kit } from './kit'
import { blend, flame, lamp, masonry, metal, paper, plaster, planks, rock, rune, shell, straw, tile, wood } from './stuff'
import { arch, banner, barrel, basket, bench, brazier, bronze, canopy, canvas, cart, cord, crate, deck, facade, fence, fire, flight, gold, granite, house, ink, iron, jar, lacquer, lantern, logs, look, noren, oak, pale, pennants, pillar, pine, pot, railing, roof, rubble, sack, sides, steps, stoneLantern, table, well } from './timber'

// Ährenwind, Mondweberei, Reifklang, Teeblüte und Funkenhall. Jedes Dorf mit eigener Bauweise.
export type Town=(kit:Kit,site:Hamlet)=>Generator<void>

/* ---------- Ährenwind: steile Strohdächer, Segelmühle, Felder bis an die Häuser ---------- */

export const mill:Town=function*(kit) {
  const thatch=straw(0xd9a24a),dark=straw(0xa97430)
  const clay=[plaster(0xf0d7a6),plaster(0xe7bf86),plaster(0xf4e6cb)]
  paving(kit,1.2,8,masonry(0xc9a878),masonry(0xa8734a))
  yield
  const angles=[-58,-112,62,118,24]
  for(const [i,deg] of angles.entries()){
    ring(kit,[deg],18+(i%2)*3.4,()=>{
      const barn=i===3,w=kit.between(6,7.4),d=kit.between(5,5.8),k=look({wall:barn?planks(0x9c3f28):clay[i%3],post:oak,sill:wood(0x6b4326),
        roof:kit.vary(thatch,.08),ridge:dark,door:wood(0x8a4b25),stone:masonry(0xa39078),glow:paper(0xffc56a)})
      const {top,y}=house(kit,{w,d,h:2.7,front:barn?'bdddb':i%2?'wdwp':'pwdw',back:'ppp',side:barn?'bbb':i%2?'pw':'wp',look:k,roof:'none'})
      const peak=roof(kit,top,{kind:'gable',w,d,h:d*.92,over:.85,lift:.08,sag:.16,thick:.46,roof:k.roof,ridge:dark,trim:oak,gable:barn?k.wall:clay[(i+1)%3],crown:false})
      // Überkreuzte Reiter halten das Stroh am First.
      for(let j=-3;j<=3;j++) for(const s of sides) kit.trim.beam([j*w/7,peak+.2,s*.1],[j*w/7+.1*s,peak-1.15,-s*.9],.1,.1,wood(0x8f6a41))
      for(let j=0;j<3;j++) for(let m=0;m<5;m++) kit.trim.lump(w/2+.32,y+1.6+m*.16-j*.02,-1+j*.5,.05,.12,.05,kit.vary(straw(0xf0b93e)),m)
      if(i%2===0){
        sack(kit,w*.36,y,d/2+.2)
        sack(kit,w*.36+.5,kit.ground(w*.4,d/2+.8),d/2+.8,.9)
      }else basket(kit,-w*.3,y,d/2+.3,1.1,[rock(0xd9682e),rock(0xe0a63a),rock(0x86a544)])
      kit.resident(i%2?'sweep':'carry',i%2?12:13,-w*.2,y+.08,d/2+.16,0)
    })
    yield
  }
  // Segelmühle mit begehbarer Galerie
  kit.plant(0,-20,0,()=>{
    const body=plaster(0xf5e3c0)
    kit.hull.lathe(0,-1,0,[[4.1,0],[3.9,1.9],[3.95,2]],masonry(0xa89680),16)
    kit.hull.lathe(0,1,0,[[3.7,0],[3.1,4],[2.75,8],[2.5,10.4]],body,16)
    for(const h of [3.9,10.2]) kit.hull.lathe(0,h,0,[[3.35-h*.07,0],[3.5-h*.07,.04],[3.5-h*.07,.3],[3.35-h*.07,.34]],oak,16)
    kit.post(0,5,0,3.3,12)
    for(let i=0;i<8;i++){
      const a=(i+.5)*tau/8
      kit.at(Math.sin(a)*2.96,6.6,Math.cos(a)*2.96,a,()=>{
        kit.glow.box(0,0,0,.62,1.2,.12,paper(0xffb95a))
        for(const s of sides) kit.trim.box(s*.36,0,.03,.12,1.4,.16,oak)
        for(const s of sides) kit.trim.box(0,s*.66,.03,.9,.12,.2,oak)
      },-.09)
    }
    // Galerie: Dielenring auf Streben
    kit.firm(()=>kit.hull.sheet((u,v)=>{const a=u*tau,r=3.2+v*1.9;return [Math.sin(a)*r,4.4,Math.cos(a)*r]},32,1,planks(0xa86f3e),{up:true}))
    kit.hull.sheet((u,v)=>{const a=u*tau;return [Math.sin(a)*5.1,4.2+v*.2,Math.cos(a)*5.1]},32,1,oak)
    for(let i=0;i<16;i++){
      const a=(i+.5)*tau/16,x=Math.sin(a),z=Math.cos(a)
      if(i%2) kit.hull.beam([x*3.3,2.6,z*3.3],[x*4.9,4.25,z*4.9],.14,.16,oak)
      const b=a+tau/16
      if(i===15||i===0) continue
      railing(kit,[x*4.98,4.4,z*4.98],[Math.sin(b)*4.98,4.4,Math.cos(b)*4.98],wood(0x8e4c28),.9)
    }
    flight(kit,[2.1,4.4,4.6],[7,kit.ground(7,9.4)+.02,9.4],1.5,wood(0xa5703f),oak)
    kit.hull.box(0,2.1,3.7,1.9,2.6,.4,lacquer)
    kit.hull.box(0,3.5,3.7,2.3,.24,.6,oak)
    canopy(kit,0,11.3,0,{r:3.7,h:3.2,n:12,roof:tile(0xa5482a),ridge:wood(0x5f2c1c),trim:oak,lift:.12})
    kit.hull.rod([0,9.2,2],[0,9.2,4.5],.28,.24,ink,10)
  })
  kit.part(0,kit.ground(0,-20)+9.2,-15.4,shape=>{
    for(let i=0;i<4;i++){
      const a=i*tau/4,at=(r:number,w:number,d=0):Point=>[Math.sin(a)*r+Math.cos(a)*w,Math.cos(a)*r-Math.sin(a)*w,d]
      shape.rod(at(0,0),at(7.1,0),.17,.1,oak,8)
      for(let j=0;j<7;j++) shape.beam(at(1.5+j*.9,-.12,.05),at(1.5+j*.9,1.5,.05),.05,.07,pale)
      shape.beam(at(1.5,1.5,.05),at(6.9,1.5,.05),.07,.07,pale)
      shape.sheet((u,v)=>{const p=at(1.5+u*5.4,.05+v*1.42);return [p[0],p[1],-.05-.28*Math.sin(Math.PI*v)]},6,4,(u)=>u>.8?plaster(0xd4532a):plaster(0xfff0cf))
    }
    shape.lathe(0,0,0,[[0,-.5],[.5,-.5],[.5,.2],[0,.3]],gold,12)
  },(m,t)=>{m.rotation.z=-.5*t+.16*Math.sin(t*.8)})
  yield
  field(kit,-11,-13.5,9,6,-.5,straw(0xcf9a35),straw(0xffd262))
  field(kit,12,-13,9,6,.5,straw(0xcf9a35),straw(0xffdb78))
  yield
  field(kit,-2,27,20,6,0,straw(0xc08c2d),straw(0xffcf55),1.05,.56)
  fence(kit,[[-13,22.6],[-6,23],[-2.4,23.2]],oak)
  fence(kit,[[2.4,23.2],[7,23],[13,22.4]],oak)
  yield
  for(const [x,z,s] of [[-9.5,9.6,.9],[-12.2,8.2,1.15],[10.6,-7,.8],[22,-6,1.2]]) haystack(kit,x,z,s)
  // Garbenhocken
  for(const [x,z] of [[8.6,16.8],[10.4,17.6],[-8.4,17.4]]) kit.plant(x,z,0,()=>{
    for(let i=0;i<6;i++){
      const a=i*tau/6
      kit.trim.tube([[Math.sin(a)*.42,0,Math.cos(a)*.42],[Math.sin(a)*.12,.75,Math.cos(a)*.12],[Math.sin(a)*.34,1.25,Math.cos(a)*.34]],t=>.13-.1*Math.abs(t-.55)+.08*t,kit.vary(straw(0xe8b84c)),7)
    }
  })
  cart(kit,7.4,6.4,2.2,oak,()=>{for(let i=0;i<7;i++) sack(kit,-.35+(i%3)*.35,.82+(i>4?.4:0),-.6+(i%4)*.42,.85)})
  table(kit,3.1,kit.ground(3.1,-4.9),-4.9,2.4,1,.85,oak)
  for(const [i,x] of [2.3,3,3.7].entries()){
    const y=kit.ground(3.1,-4.9)+.85
    kit.trim.lathe(x,y,-4.9,[[.14,0],[.26,.16],[.22,.18],[.1,.08]],i===1?granite:pine,12)
    if(i!==1) kit.trim.lump(x,y+.14,-4.9,.18,.08,.18,plaster(0xfff4dc))
  }
  kit.resident('pound',13,3.1,null,-5.75,0)
  kit.resident('host',12,-2.5,null,-2.6,0)
  kit.resident('courier',4,2,null,5,0,5,1.6)
  kit.resident('child',6,-5.6,null,4,0,1.7,1.4)
  kit.resident('child',32,6.8,null,1,0,1.3,1.5)
  kit.resident('reap',12,-11,null,-9.6,2)
  kit.resident('reap',13,9.4,null,20.8,.3)
  well(kit,-7,-3.5,look({roof:straw(0xc9923c),ridge:dark,post:oak,stone:masonry(0xa39078)}))
  pennants(kit,[-8,kit.ground(-8,6)+4.4,9],[8,kit.ground(8,6)+4.4,9],.9,[plaster(0xd8542b),plaster(0xffe2a2),plaster(0xe8a432)])
  for(const x of [-8,8]) pillar(kit,x,9,kit.ground(x,9)+4.5,.1,oak,null)
  sign(kit,4.6,11.4,Math.PI,wood(0xd9a24a),k=>{for(let i=-2;i<=2;i++) k.trim.tube([[0,-.28,0],[i*.06,0,.02],[i*.12,.26,.03]],t=>.02+.02*t,gold,5)})
  // Vogelscheuche
  kit.plant(-12.5,25.6,.4,()=>{
    kit.trim.rod([0,-.2,0],[0,2.1,0],.05,.05,oak,6)
    kit.trim.rod([-.8,1.5,0],[.8,1.55,0],.04,.04,oak,6)
    kit.trim.lump(0,2.1,0,.2,.24,.2,straw(0xe6c177))
    kit.trim.lathe(0,2.2,0,[[.46,0],[.14,.16],[.08,.36],[0,.4]],straw(0xb8812f),10)
    for(const s of sides) banner(kit,s*.5,1.52,.02,.66,.9,wood(0x35678a),plaster(0xe8a432))
  })
}

/* ---------- Mondweberei: weiße Turmhäuser im Salz, Segeltuch über den Gassen ---------- */

export const silk:Town=function*(kit) {
  const salt=plaster(0xfbf1e2),indigo=tile(0x3b3f7a),night=tile(0x262a55),rose=wood(0xb8496b)
  const dyes=[plaster(0xd95580),plaster(0x3f58a8),plaster(0xf2b04a),plaster(0x3d9aa0),plaster(0x8a4fa8),plaster(0xfaf0e0)]
  paving(kit,1.2,9,masonry(0xe6d6c0),masonry(0x8f7fa8))
  yield
  const tops:Point[]=[]
  for(const [i,deg] of [-38,-82,-128,38,84,130].entries()) {
    ring(kit,[deg],15+(i%3)*2.6,()=>{
      const w=kit.between(4.2,5.2),d=kit.between(4,4.6),floors=i%3===1?3:2
      const k=look({wall:salt,post:wood(0x4d3550),sill:rose,roof:indigo,ridge:night,door:wood(0x5a4a96),stone:masonry(0xd8cbb8),glow:paper(0xffd6a0)})
      let y=0,s=1
      for(let f=0;f<floors;f++){
        if(f===0) y=house(kit,{w,d,h:3,front:'wdw',back:'pp',side:'wp',look:k,roof:'none'}).top
        else{
          s=1-.1*f
          kit.at(0,y,0,0,()=>{
            kit.hull.box(0,.04,0,w*s+.9,.16,d*s+.9,rose)
            for(const [yaw,a,b] of [[0,w,d],[Math.PI,w,d],[1.5708,d,w],[-1.5708,d,w]] as const)
              kit.at(Math.sin(yaw)*b*s/2,.1,Math.cos(yaw)*b*s/2,yaw,()=>facade(kit,a*s,2.5,f===floors-1?'lrl':'wpw',k))
            kit.solid(0,1.3,0,w*s+.2,2.6,d*s+.2)
            for(const q of sides) kit.trim.box(0,.55,q*(d*s/2+.4),w*s+.9,.08,.08,rose)
            for(let q=0;q<7;q++) for(const b of sides) kit.trim.box((q/6-.5)*(w*s+.8),.32,b*(d*s/2+.4),.06,.5,.06,rose)
          })
          y+=2.6
        }
      }
      roof(kit,y,{kind:'hip',w:w*s,d:d*s,h:2.5+kit.rng()*.7,over:1,lift:.5,roof:indigo,ridge:night,trim:rose})
      noren(kit,0,2.95,d/2+.34,1.7,.85,dyes[i%5])
      for(const q of sides) lantern(kit,q*1.5,3.1,d/2+.7,.72,lamp(i%2?0xff9ab8:0xffc56a))
      const p=kit.place(0,y-.4,d*s/2+.9)
      tops.push([p.x-kit.x,p.y-kit.y,p.z-kit.z])
      jar(kit,-w*.36,.35,d/2+.4,1,shell(0x5a6fb0))
      pot(kit,w*.4,.35,d/2+.35,1,rock(0x6f9a7c),shell(0xff9fbb),plaster(0xf2e2cf))
    })
    yield
  }
  // Breite Stoffbahnen zwischen den Dächern
  for(const [i,[a,b]] of ([[0,3],[1,4],[2,5]] as const).entries()) {
    const p=tops[a],q=tops[b],y=Math.min(p[1],q[1])-.4
    const c=dyes[i],o=dyes[i+1]
    canvas(kit,[p[0],y,p[2]-1],[q[0],y,q[2]-1],[q[0],y-.3,q[2]+1.1],[p[0],y-.3,p[2]+1.1],i===1?2.2:1.5,(u)=>Math.floor(u*8)%3===1?o:c,.5)
  }
  yield
  // Mondtor
  kit.plant(0,-17,0,()=>{
    arch(kit,0,4.2,0,4.6,.8,1,-.36,.36,masonry(0xf0e2cf),18)
    for(const s of sides){
      kit.hull.box(s*3.5,.2,0,1.6,1.8,1.7,masonry(0xd8c8b4))
      kit.solid(s*3.5,.3,0,1.6,1.8,1.7)
      kit.hull.sheet((u,v)=>{
        const a=-2.3+u*3.7,w=.9*Math.sin(Math.PI*u),r=3.35-v*w
        return [s*(Math.cos(a)*r+.5),4.5+Math.sin(a)*r,s*.28+.05*Math.sin(Math.PI*v)]
      },22,3,s<0?metal(0xe9c06a):metal(0xcbd2ee))
      for(let i=0;i<3;i++) banner(kit,s*(3.1-i*.62),6.9-i*-.16,.4,.52,4.4-i*.9,dyes[(i*2+(s>0?1:0))%5],gold)
    }
    for(let i=-3;i<=3;i++) lantern(kit,i*.85,8.1-Math.abs(i)*.24,.7,i?.6:1.1,lamp(i%2?0xffb0c8:0xffd08a))
  })
  kit.part(0,kit.ground(0,-17)+6.1,-17,shape=>{
    for(let i=0;i<7;i++){
      const a=i*tau/7,x=Math.sin(a)*1.2,z=Math.cos(a)*1.2,h=.7+i*.22
      shape.rod([0,0,0],[x,0,z],.03,.02,gold,5)
      shape.rod([x,0,z],[x,-h,z],.012,.012,ink,4)
      shape.lathe(x,-h-.4,z,[[0,0],[.18,.12],[.12,.3],[.03,.42]],shell(i%2?0xff9fbb:0xe8dcff),10,true)
    }
  },(m,t)=>{m.rotation.y=t*.4})
  yield
  // Trockengestelle und Färbebottiche
  for(const [j,[x,z,yaw]] of [[-9,8.6,.5],[-12,12.4,.5],[9.4,9,-.5],[12.6,12.6,-.5]].entries()) kit.plant(x,z,yaw,()=>{
    for(const s of sides) for(const q of sides) kit.hull.beam([s*2.4,0,q*.7],[s*2.4,3.4,0],.1,.1,pale)
    kit.hull.rod([-2.8,3.35,0],[2.8,3.35,0],.07,.07,pale,8)
    for(let i=0;i<4;i++) banner(kit,-1.8+i*1.2,3.3,0,1.04,2.7,dyes[(i+j)%6],dyes[(i+j+3)%6])
    for(const s of sides) kit.post(s*2.4,1.6,0,.2,3.2)
  })
  yield
  for(const [i,[x,z]] of [[6.6,-6.4],[8.8,-5.2],[8,-8.2]].entries()) kit.plant(x,z,0,()=>{
    kit.hull.lathe(0,-.1,0,[[.8,0],[.98,.5],[.95,1],[.85,1],[.84,.8]],wood(0x8a5a3c),16)
    for(const h of [.2,.75]) kit.hull.lathe(0,h,0,[[.96,0],[1,.02],[1,.1],[.96,.12]],iron,16)
    kit.hull.lathe(0,.82,0,[[0,0],[.86,0]],shell([0xc23a68,0x2f4a9c,0xe09a2c][i]),16)
    kit.trim.rod([.2,.7,0],[.75,2,.3],.035,.03,pale,6)
    kit.post(0,.45,0,.9,1)
  })
  // Webstuhl unter kleinem Dach
  kit.plant(-4.6,-6.4,.6,()=>{
    for(const a of sides) for(const b of sides) kit.hull.box(a*1.5,1.35,b*1,.14,2.8,.14,rose)
    kit.at(0,2.7,0,0,()=>roof(kit,0,{kind:'gable',w:3,d:2,h:.9,over:.45,lift:.2,roof:indigo,ridge:night,trim:rose,fine:false,crown:false}))
    for(const s of sides) kit.trim.box(s*.9,.8,0,.1,1.6,1.3,pale)
    for(const y of [.8,1.5]) kit.trim.rod([-.95,y,y>1?-.5:.5],[.95,y,y>1?-.5:.5],.06,.06,pine,8)
    kit.cloth.sheet((u,v)=>[-.8+1.6*u,1.5-.7*v,-.5+v],12,6,(u,v)=>({...(v>.55?dyes[0]:dyes[5]),s:0,...(Math.floor(u*12)%4===0&&v>.5?{r:.9,g:.6,b:.1}:{})}))
    for(const a of sides) kit.post(a*1.3,.8,0,.3,1.6)
  })
  kit.resident('weave',14,-5.15,null,-7.15,.6)
  kit.resident('stir',15,6.2,null,-4.9,2.6)
  kit.resident('host',14,-2.5,null,-2.6,0)
  kit.resident('carry',15,2,null,5.4,0,5.4,1.7)
  kit.resident('courier',3,-1,null,-9.8,0,3.6,1)
  kit.resident('child',6,-5.6,null,3.4,0,1.5,1.4)
  kit.resident('child',32,6.4,null,2,0,1.5,1.2)
  kit.resident('hang',15,-8.4,null,9.9,.5+Math.PI)
  kit.resident('sweep',14,6,null,14.4,3)
  // Salzkristalle am Rand
  for(let i=0;i<14;i++){
    const a=i*tau/14+.2,r=kit.between(24,31),x=Math.sin(a)*r,z=Math.cos(a)*r,y=kit.ground(x,z)
    for(let j=0;j<3;j++) crystal(kit,x+kit.between(-.6,.6),y,z+kit.between(-.6,.6),kit.between(.8,2.4),kit.between(.2,.42),kit.vary(shell(0xfdeee4),.06),kit.between(-.4,.4),j*2.1,false)
  }
  // Trockengefallene Salzkähne am Dorfrand
  for(const [x,z,yaw] of [[-20,21,.9],[18.5,22,-.6]]) kit.plant(x,z,yaw,()=>kit.at(0,.1,0,0,()=>boat(kit,5.4,wood(0x6a4a8c),rose),0,.14))
}

/* ---------- Reifklang: Blockhütten unter Schneedächern, Glockenturm ---------- */

export const bell:Town=function*(kit) {
  const log=wood(0x7a4a2e),snowtile=tile(0x8fb4c9),ice=shell(0xbfe8ff),blue=wood(0x2d5a86)
  paving(kit,1.2,7.4,masonry(0x93a0ae),masonry(0x5d7f9c))
  yield
  for(const [i,deg] of [-48,-96,-140,50,98,20].entries()) {
    ring(kit,[deg],16+(i%2)*4,()=>{
      const w=kit.between(5,6),d=kit.between(5.4,6.4),{low,high}=kit.span(w,d),y=high+.4
      kit.hull.box(0,(low-.5+y)/2,0,w+.8,y-low+.5,d+.8,masonry(0x707a88),.97)
      kit.solid(0,(low-.5+y)/2,0,w+.8,y-low+.5,d+.8)
      // Blockbohlen mit überstehenden Köpfen
      for(let j=0;j<7;j++){
        const h=y+.17+j*.33
        for(const s of sides){
          kit.hull.rod([-w/2-.28,h,s*d/2],[w/2+.28,h,s*d/2],.175,.175,kit.vary(log,.24),8)
          kit.hull.rod([s*w/2,h+.16,-d/2-.28],[s*w/2,h+.16,d/2+.28],.175,.175,kit.vary(log,.24),8)
        }
      }
      kit.solid(0,y+1.2,0,w+.3,2.5,d+.3)
      kit.hull.box(0,y+1.05,d/2+.12,1.3,2.1,.3,i%2?blue:lacquer)
      kit.hull.box(0,y+2.2,d/2+.16,1.7,.22,.44,ink)
      for(const s of sides) {
        kit.glow.box(s*w*.32,y+1.4,d/2+.14,.84,.9,.14,paper(0xffb45a))
        kit.trim.box(s*w*.32,y+.92,d/2+.24,1.04,.1,.3,log)
        for(const q of sides) kit.trim.box(s*w*.32+q*.62,y+1.4,d/2+.2,.34,.98,.06,i%2?blue:lacquer)
      }
      // Dach bis fast auf den Boden
      roof(kit,y+2.4,{kind:'gable',w:d,d:w,h:w*.98,over:1.15,lift:.1,sag:.12,thick:.26,roof:snowtile,ridge:tile(0x6f93ab),trim:log,gable:planks(0x8f5a38),crown:false,fine:false})
      steps(kit,0,d/2+.4,1.5,y,masonry(0x707a88))
      for(let j=0;j<12;j++) {
        const x=w/2+.95,h=.2+kit.rng()*.55
        for(const s of sides) kit.trim.rod([s*x,y+1.2,-d/2+j*d/11],[s*x,y+1.2-h,-d/2+j*d/11],.05,.002,ice,5)
      }
      kit.hull.box(w*.24,y+w*.8+1.6,-d*.2,.7,2.6,.7,masonry(0x6b6f7a))
      if(i%2===0) logs(kit,w/2+1.3,0,0,5,1.5,log)
    })
    yield
  }
  // Glockenturm, drei gestaffelte Dächer
  kit.plant(0,-18,0,()=>{
    const {low}=kit.span(8,8)
    kit.hull.box(0,(low-.5+1)/2,0,7.6,1.5-low,7.6,masonry(0x7d8794),.94)
    kit.solid(0,(low-.5+1)/2,0,7.4,1.5-low,7.4)
    steps(kit,0,3.62,2.6,1,masonry(0x8a94a0))
    for(const a of sides) for(const b of sides){
      kit.hull.rod([a*2.7,.9,b*2.7],[a*2.1,10.6,b*2.1],.3,.22,blue,10)
      kit.post(a*2.4,5.4,b*2.4,.34,10)
      kit.trim.beam([a*2.62,2.4,b*2.62],[-a*2.42,5.6,b*2.42],.14,.16,log)
      kit.trim.beam([a*2.62,2.4,b*2.62],[a*2.42,5.6,-b*2.42],.14,.16,log)
      lantern(kit,a*3.4,6.1,b*3.4,.9)
    }
    for(const y of [2.2,5.8,8.6]) for(const s of sides) {
      const r=2.72-y*.06
      kit.hull.box(0,y,s*r,r*2+.5,.26,.26,log)
      kit.hull.box(s*r,y,0,.26,.26,r*2+.5,log)
    }
    for(const [y,r,h] of [[6.1,5,1.7],[8.9,4.2,1.7],[10.7,3.7,3.9]]) canopy(kit,0,y,0,{r,h,n:4,turn:.5,roof:snowtile,ridge:blue,trim:log,top:y>10?.06:.5,finial:y>10,lift:.5})
    kit.hull.box(0,9.1,0,4.6,.4,.5,ink)
  })
  kit.part(0,kit.ground(0,-18)+8.8,-18,shape=>{
    shape.rod([0,-.5,0],[0,.2,0],.16,.16,iron,8)
    shape.lathe(0,-3.4,0,[[1.62,0],[1.5,.22],[1.28,.7],[1.12,1.7],[.92,2.4],[.5,2.85],[0,3]],metal(0x9a7a3c),20,true)
    for(const [h,r] of [[-3.42,1.66],[-2.5,1.3],[-1.6,1.12]]) shape.lathe(0,h,0,[[r-.06,0],[r,.03],[r,.16],[r-.06,.19]],gold,20)
    for(let i=0;i<4;i++) shape.lump(Math.sin(i*tau/4)*1.2,-2,Math.cos(i*tau/4)*1.2,.16,.16,.16,gold)
    shape.rod([0,-1,0],[0,-3.7,0],.08,.1,log,8)
    shape.orb(0,-3.8,0,.28,iron)
  },(m,t)=>{m.rotation.z=.2*Math.sin(t*1.6)})
  yield
  // Gebetsfahnen vom Turm zu Masten am Platzrand
  const high=kit.ground(0,-18)+10.4,flags=[plaster(0x3f86c9),plaster(0xf7f3ea),plaster(0xd2453a),plaster(0x4ea06a),plaster(0xf0b93c)]
  for(const [x,z] of [[-12,2],[12,2],[-9,12],[9,12]]) {
    const y=kit.ground(x,z)
    pillar(kit,x,z,y+4.4,.12,blue)
    pennants(kit,[x,y+4.3,z],[Math.sign(x)*1.8,high,-15.4],2.2,flags,.42)
  }
  yield
  // Eislaternen, Schlitten, gefrorener Brunnen
  for(let i=0;i<9;i++){
    const a=i*tau/9+.35,x=Math.sin(a)*9.4,z=Math.cos(a)*9.4,y=kit.ground(x,z)
    kit.hull.lathe(x,y-.1,z,[[.34,0],[.36,.3],[.26,.75],[.22,.75],[.2,.3]],ice,9)
    kit.glow.lump(x,y+.42,z,.14,.24,.14,flame(0xffb45a))
  }
  kit.plant(6.2,-6.2,.5,()=>{
    for(const s of sides) kit.hull.tube([[s*.42,.12,-1.1],[s*.42,.1,.8],[s*.42,.3,1.25],[s*.42,.62,1.2]],.05,blue,6)
    kit.hull.box(0,.4,-.1,1.05,.08,1.9,planks(0xa06a40))
    for(const z of [-.8,.1,.8]) for(const s of sides) kit.trim.box(s*.42,.26,z,.06,.3,.06,log)
    for(let i=0;i<4;i++) kit.trim.rod([-.34+i*.22,.55,-.85],[-.34+i*.22,.55,.6],.1,.1,kit.vary(log),8)
    kit.solid(0,.35,0,1.1,.8,2.2)
  })
  kit.plant(-6.6,-5.6,0,()=>{
    kit.hull.lathe(0,-.2,0,[[1.5,0],[1.5,.8],[1.2,.82],[1.2,.5]],masonry(0x8793a2),14)
    kit.hull.lathe(0,.5,0,[[0,.14],[1.2,0]],ice,14)
    for(let i=0;i<9;i++) crystal(kit,Math.sin(i*2.4)*i*.1,.5,Math.cos(i*2.4)*i*.1,2.2-i*.17,.2,kit.vary(ice,.08),.07*i,i*2.4,false)
    kit.post(0,.4,0,1.45,1.2)
  })
  bench(kit,-3.9,7.8,2.2,2.7,pine,wood(0x8a3340))
  bench(kit,4.4,7.6,2.2,-2.7,pine,wood(0x2f5f8a))
  brazier(kit,0,8.8,1.2)
  kit.resident('bell',17,-3.6,null,-12.8,Math.PI)
  kit.resident('host',16,-2.5,null,-2.6,0)
  kit.resident('chop',17,11.4,null,-5.4,2.2)
  kit.resident('sweep',16,4.8,null,-8.8,2)
  kit.resident('warm',16,-1,null,9.9,2.6)
  kit.resident('warm',17,1.2,null,9.8,-2.7)
  kit.resident('courier',4,2,null,4.6,0,5,1.4)
  kit.resident('child',33,-5.8,null,2,0,1.6,1.3)
  kit.resident('child',32,6.6,null,1.2,0,1.4,1.5)
}

/* ---------- Teeblüte: Holzhäuser mit Veranda, Terrassen, Teehaus über dem Teich ---------- */

export const tea:Town=function*(kit) {
  const moss=tile(0x3f6f52),deep=tile(0x234a3a),cedar=wood(0x7c4a2c),leafy=rock(0x4c8a3c)
  paving(kit,1.2,7.6,masonry(0xa59c86),masonry(0x6d8a5c))
  yield
  for(const [i,deg] of [-62,-108,66,112,28].entries()) {
    ring(kit,[deg],17+(i%2)*3,()=>{
      const w=kit.between(6,7.6),d=kit.between(4.4,5.2)
      const k=look({wall:plaster(i%2?0xe9dcbc:0xf2e9d2),post:cedar,sill:cedar,roof:kit.vary(moss,.1),ridge:deep,door:wood(0x4f6a44),glow:paper(0xffe0a0),stone:rock(0x7a7c72)})
      const {y}=house(kit,{w,d,h:2.8,front:i%2?'lwdw':'wdwl',back:'ppp',side:'pw',look:k,roof:'irimoya',rise:2.7,over:1.5,lift:.45,base:.6})
      // Umlaufende Veranda
      deck(kit,0,y-.04,d/2+.85,w+1.4,1.5,planks(0xa87246),cedar,false)
      for(const s of [-1,-.33,.33,1]) {
        kit.hull.box(s*(w/2+.5),y+1.2,d/2+1.42,.13,2.4,.13,cedar)
        kit.solid(s*(w/2+.5),y+1.2,d/2+1.42,.16,2.4,.16)
      }
      if(i%2===0) steps(kit,0,d/2+1.62,1.5,y-.04,rock(0x86857c))
      else steps(kit,-w*.25,d/2+1.62,1.5,y-.04,rock(0x86857c))
      lantern(kit,w*.4,y+2.5,d/2+1.2,.8,lamp(0xffd27a))
      for(let j=0;j<3;j++) kit.trim.lathe(-w*.32+j*.6,y,d/2+1,[[.25,0],[.27,.05],[.24,.04],[0,.04]],pale,12)
      pot(kit,w*.28,y,d/2+.5,.9,leafy,shell(0xffb6c2))
    })
    yield
  }
  // Teeterrassen hinter den Häusern
  for(const s of sides) for(let r=0;r<5;r++){
    const x0=s*(9.5+r*.2),z0=15+r*2.1
    for(let j=0;j<8;j++){
      const x=x0+s*j*1.32,z=z0+Math.sin(j*.6+r)*.5,y=kit.ground(x,z)
      kit.hull.boulder(x,y+.32,z,.82,.52,.6,kit.vary(leafy,.2),j,.35)
      for(let m=0;m<3;m++) kit.trim.lump(x+kit.between(-.5,.5),y+.8,z+kit.between(-.35,.35),.07,.05,.07,kit.chance(.3)?shell(0xfff1f4):rock(0xa9d65a))
    }
    kit.trim.beam([x0-s*.8,kit.ground(x0,z0+1)+.1,z0+1.02],[x0+s*10,kit.ground(x0+s*10,z0+1)+.1,z0+1.02],.16,.3,cedar)
  }
  yield
  // Teehaus auf Pfählen im Teich, Mondbrücke dorthin
  const pz=-19
  pond(kit,0,pz,8.4)
  kit.plant(0,pz,0,()=>{
    const y=1.5
    kit.firm(()=>kit.hull.lathe(0,y-.28,0,[[5,0],[5,.28],[0,.28]],planks(0xb07a4c),8))
    for(let i=0;i<8;i++){
      const a=(i+.5)*tau/8,x=Math.sin(a)*4.5,z=Math.cos(a)*4.5
      kit.hull.rod([x*.94,-.6,z*.94],[x*.94,y,z*.94],.2,.18,rock(0x77776e),8)
      kit.hull.rod([x,y,z],[x,y+3.4,z],.16,.14,lacquer,10)
      kit.post(x,y+1.7,z,.17,3.4)
      const b=a+tau/8,q:Point=[Math.sin(b)*4.5,y,Math.cos(b)*4.5]
      kit.hull.beam([x,y+3.3,z],[q[0],y+3.3,q[2]],.2,.26,cedar)
      if(i!==7) railing(kit,[x,y,z],q,lacquer,.75)
      lantern(kit,x*1.16,y+3.1,z*1.16,.7,lamp(0xffd27a))
    }
    canopy(kit,0,y+3.4,0,{r:6.3,h:2.3,n:8,turn:.5,roof:moss,ridge:deep,trim:cedar,top:.42,finial:false,lift:.5})
    for(let i=0;i<8;i++) {const a=(i+.5)*tau/8;kit.hull.rod([Math.sin(a)*2.3,y+5.2,Math.cos(a)*2.3],[Math.sin(a)*2.3,y+6.8,Math.cos(a)*2.3],.1,.1,lacquer,8)}
    canopy(kit,0,y+6.6,0,{r:3.7,h:2.2,n:8,turn:.5,roof:moss,ridge:deep,trim:cedar,lift:.4})
    table(kit,0,y,0,1.3,1.3,.42,cedar)
    kit.trim.lathe(0,y+.42,0,[[.14,0],[.24,.1],[.2,.28],[.06,.34],[.05,.42]],bronze,14,true)
    for(let i=0;i<4;i++) kit.trim.lathe(Math.sin(i*1.57)*.42,y+.42,Math.cos(i*1.57)*.42,[[.04,0],[.08,.09],[.07,.08]],shell(0xbfe0d0),9)
    for(let i=0;i<4;i++) kit.trim.box(Math.sin(i*1.57)*1.4,y+.04,Math.cos(i*1.57)*1.4,.7,.1,.7,wood(i%2?0x9c3550:0x3a6b58))
  })
  kit.plant(0,pz+8.1,0,()=>kit.at(0,0,0,0,()=>{
    // Vom Ufer hinauf auf die Plattform (1,5 m)
    const n=12,top=(t:number)=>1.5*t+.7*Math.sin(Math.PI*t),w=2.1,l=4.7
    kit.firm(()=>kit.hull.sheet((u,v)=>[(u*2-1)*w/2,top(v)+.02,l/2+.9-v*l],1,n,planks(0xb5533a),{up:true,turn:true}))
    for(const s of sides){
      kit.hull.sheet((u,v)=>[s*w/2,top(v)+.02-u*.34,l/2+.9-v*l],1,n,lacquer)
      kit.hull.tube(Array.from({length:n+1},(_,i):Point=>[s*w/2,top(i/n)+.86,l/2+.9-i/n*l]),.06,lacquer,7)
      for(let i=0;i<=n;i+=3) kit.hull.box(s*w/2,top(i/n)+.42,l/2+.9-i/n*l,.12,.96,.12,lacquer)
      for(let i=0;i<n;i+=2) kit.solid(s*w/2,top((i+1)/n)+.4,l/2+.9-(i+1)/n*l,.12,1,l/n*2)
    }
  }))
  yield
  // Großer Kessel am Platz
  kit.plant(6.4,-6,0,()=>{
    for(let i=0;i<3;i++){const a=i*tau/3;kit.hull.rod([Math.sin(a)*1.4,-.2,Math.cos(a)*1.4],[0,3.4,0],.08,.06,cedar,8)}
    kit.trim.rod([0,3.3,0],[0,2.2,0],.025,.025,iron,5)
    kit.hull.lathe(0,.9,0,[[.5,0],[.85,.3],[.9,.7],[.6,1.05],[.62,1.1],[.2,1.22],[0,1.36]],iron,18,true)
    kit.hull.tube([[.8,1.5,0],[1.15,1.7,0],[1.25,2,0]],t=>.13*(1-t*.5),iron,8)
    kit.trim.tube(Array.from({length:9},(_,i):Point=>[Math.cos(i*Math.PI/8)*.62,1.9+Math.sin(i*Math.PI/8)*.55,0]),.04,bronze,6)
    for(let i=0;i<6;i++) kit.trim.rod([Math.sin(i)*.6,.06,Math.cos(i)*.6],[Math.sin(i+2.6)*.3,.22,Math.cos(i+2.6)*.3],.09,.08,ink,6)
    fire(kit,0,.1,0,.8)
    kit.post(0,1,0,1.1,2.2)
  })
  table(kit,3.1,kit.ground(3.1,-4.7),-4.7,2.3,.9,.82,cedar)
  for(let i=0;i<4;i++) basket(kit,2.2+i*.6,kit.ground(3.1,-4.7)+.82,-4.7,.62,[rock(0x6fa544),rock(0x9ccf55)])
  for(const [x,z,yaw] of [[-6.6,-6.8,.6],[-8.8,-5,.6]]) kit.plant(x,z,yaw,()=>{
    for(let j=0;j<4;j++){
      kit.trim.box(0,.3+j*.45,0,1.5,.06,1.1,pale)
      kit.trim.box(0,.35+j*.45,0,1.36,.04,.96,rock(j%2?0x5c7f35:0x7a9440))
    }
    for(const a of sides) for(const b of sides) kit.hull.box(a*.74,.95,b*.54,.08,2,.08,cedar)
    kit.solid(0,.9,0,1.5,1.9,1.1)
  })
  // Wasserrad speist eine Rinne
  kit.part(-13.5,kit.ground(-13.5,-13)+1.9,-13,shape=>{
    for(const s of sides) shape.tube(Array.from({length:25},(_,i):Point=>[Math.sin(i*tau/24)*2,Math.cos(i*tau/24)*2,s*.4]),.09,cedar,6)
    for(let i=0;i<12;i++){
      const a=i*tau/12,x=Math.sin(a),y=Math.cos(a)
      shape.beam([x*.2,y*.2,0],[x*2,y*2,0],.09,.09,cedar)
      shape.quad([x*1.5,y*1.5,-.42],[x*1.5,y*1.5,.42],[x*2.15,y*2.15,.42],[x*2.15,y*2.15,-.42],planks(0x9a6a42))
    }
    shape.rod([0,0,-1],[0,0,1],.14,.14,iron,8)
  },(m,t)=>{m.rotation.z=-t*.7})
  kit.plant(-13.5,-13,0,()=>{
    for(const s of sides) kit.hull.box(0,.8,s*1,.4,2.4,.3,cedar)
    kit.hull.box(0,.02,0,3.6,.4,1.1,shell(0x3f7f86))
    for(let i=0;i<4;i++) kit.hull.beam([1.6+i*2,3.3-i*.3,0],[3.6+i*2,3-i*.3,0],.5,.1,pale)
    for(let i=0;i<3;i++) kit.hull.box(3.4+i*2,1.4-i*.15,0,.12,3-i*.3,.12,cedar)
    kit.solid(0,1.4,0,3,3.4,1.2)
  })
  kit.resident('stir',19,7.4,null,-4.6,Math.PI+.5)
  kit.resident('host',18,-2.5,null,-2.6,0)
  kit.resident('pluck',19,12.2,null,16,.2)
  kit.resident('pluck',18,-13.6,null,18.2,Math.PI)
  kit.resident('pluck',19,-11,null,22.3,.2)
  kit.resident('sweep',18,-5.1,null,-9.3,0)
  kit.resident('carry',19,2,null,5.2,0,4.8,1.5)
  kit.resident('child',6,-5.6,null,2,0,1.5,1.3)
  kit.resident('child',33,6.4,null,1.5,0,1.4,1.4)
  kit.resident('sit',18,.95,kit.ground(0,pz)+1.5,pz+1,Math.PI+.7)
  walk(kit,[0,-7.4],[0,-10],2,masonry(0xa59c86),0)
  for(const [x,z] of [[-2.2,-8.6],[2.2,-8.6],[-4.5,9],[4.5,9]]) stoneLantern(kit,x,z,.9)
}

/* ---------- Funkenhall: Höhlenhäuser in Schlacke, Große Esse, Glutrinnen ---------- */

export const forge:Town=function*(kit) {
  const basalt=rock(0x4b4149),slag=rock(0x6a3f36),black=masonry(0x4a4248),copper=metal(0xa85c34),ember=flame(0xff6a1c)
  paving(kit,1.2,8.6,masonry(0x5f5458),masonry(0x8f4a32))
  yield
  for(const [i,deg] of [-46,-84,-124,48,88,128].entries()) {
    ring(kit,[deg],18.5+(i%2)*2.6,()=>{
      const w=kit.between(5,6.4),h=kit.between(3.2,3.8)
      crag(kit,0,-3.4,w+6,h*2+2.4,6.4,i%2?basalt:blend(basalt,slag,.45),5)
      const k=look({post:iron,wall:masonry(0x6b5a58),sill:copper,door:metal(0x5c4038),glow:paper(0xff8a36),stone:black})
      kit.at(0,0,0,0,()=>{
        facade(kit,w,h,i%2?'rdr':'ldl',k)
        kit.solid(0,h/2,-.2,w,h,.6)
        // Gehauener Bogen über der Tür
        arch(kit,0,2.3,.3,1.35,.34,.4,-.25,.25,masonry(0x7c6560),9)
        kit.hull.box(0,h+.1,.2,w+.9,.36,1.1,black)
        kit.hull.box(0,h+.34,.1,w+.4,.2,.8,copper)
        for(const s of sides) {
          kit.hull.boulder(s*(w/2+.7),.9,-.1,1,1.9,1,basalt,i+s,.5)
          kit.post(s*(w/2+.7),.9,-.1,.9,3)
          brazier(kit,s*1.75,1.1,.72,copper)
        }
        // Schornstein mit Glutmund
        const x=kit.between(-1.4,1.4),t=h+3.4+kit.rng()*1.8
        kit.hull.lathe(x,h-.6,-2.2,[[.72,0],[.6,t-h],[.74,t-h+.1],[.74,t-h+.5],[.5,t-h+.5]],black,12)
        kit.glow.lathe(x,t-.2,-2.2,[[.5,0],[0,.04]],ember,12)
      })
      if(i%2) {
        // Schwertständer vor der Tür
        kit.at(w*.42,0,1.9,-.3,()=>{
          for(const y of [.5,1.2]) kit.trim.box(0,y,0,1.5,.08,.1,iron)
          for(const s of sides) kit.hull.box(s*.75,.7,0,.1,1.5,.1,iron)
          for(let j=0;j<5;j++) kit.trim.beam([-.5+j*.25,.1,.1],[-.5+j*.25,1.5+j%2*.2,.02],.06,.015,metal(0xb9c0cc))
        })
      }else crate(kit,-w*.4,0,1.8,.8,wood(0x5c3a30),.3)
    })
    yield
  }
  // Große Esse
  kit.plant(0,-21,0,()=>{
    const {low}=kit.span(13,11)
    kit.hull.lathe(0,low-.5,0,[[6.4,0],[6,1.6-low],[5.2,3.4-low],[4.2,6-low],[3.2,9.4-low],[2.7,12.6-low],[3,12.8-low],[3,13.6-low],[2.2,13.6-low]],masonry(0x54474b),12)
    for(const [y,r] of [[1.2,6.08],[3.1,5.4],[5.8,4.35],[9.2,3.35]]) kit.hull.lathe(0,y,0,[[r-.1,0],[r+.1,.04],[r+.02,.34],[r-.14,.38]],copper,12)
    kit.glow.lathe(0,13,0,[[2.2,0],[0,.1]],ember,12)
    kit.post(0,4,0,4.9,9);kit.post(0,10,0,2.9,7)
    // Glühender Rachen
    arch(kit,0,1.9,5.5,1.9,.6,1.4,-.28,.28,masonry(0x7c4a3c),11)
    kit.glow.sheet((u,v)=>{const a=(u-.5)*Math.PI;return [Math.sin(a)*1.6*v,1.9+Math.cos(a)*1.6*v,5.3]},14,3,(_,v)=>rune(v<.5?0xffdc7a:0xff7a22),{flip:true})
    kit.glow.box(0,.95,5.3,3.2,1.9,.05,rune(0xff7a22))
    fire(kit,-.7,.1,5.9,1.5);fire(kit,.7,.1,5.9,1.3);fire(kit,0,.1,5.7,1.9)
    for(const s of sides) {
      kit.hull.rod([s*4.6,.3,3.4],[s*5.2,7.4,1.6],.34,.3,copper,12)
      kit.hull.tube([[s*5.2,7.2,1.6],[s*5,8.4,1.4],[s*3.2,8.8,.8]],.3,copper,10)
      for(const y of [1.6,4,6.4]) kit.trim.lathe(s*(4.6+y*.085),y,3.4-y*.25,[[.32,0],[.42,.03],[.42,.2],[.32,.23]],iron,12)
    }
  })
  // Fallhammer schlägt auf den Riesenamboss
  kit.plant(8.6,-12.6,-.5,()=>{
    kit.hull.box(0,.4,0,2.6,1.2,2,black,.86)
    kit.hull.box(0,1.15,0,1,.5,.8,iron)
    kit.hull.box(0,1.6,0,2.4,.5,1,iron,.94)
    kit.hull.rod([1.1,1.62,0],[2.1,1.75,0],.24,.03,iron,10)
    kit.glow.box(-.1,1.9,0,.9,.14,.2,rune(0xff9a3a))
    kit.solid(0,.9,0,2.6,1.9,2)
    for(const s of sides) {
      kit.hull.box(-2.2,2.4,s*.8,.5,5,.34,wood(0x5a3a30))
      kit.solid(-2.2,2.4,s*.8,.5,5,.34)
    }
    kit.hull.box(-2.2,4.7,0,.7,.4,2.4,copper)
    kit.part(-2.2,3.5,0,shape=>{
      shape.beam([-1.6,0,0],[2.5,0,0],.34,.4,wood(0x6b4436))
      shape.box(2.3,-.5,0,.8,1.3,.8,iron)
      for(const y of [-.95,.05]) shape.box(2.3,y,0,.9,.16,.9,copper)
      shape.rod([0,0,-1],[0,0,1],.16,.16,iron,10)
    },(m,t)=>{const p=(t*.62)%1;m.rotation.z=p<.8?.5*Math.sin(p/.8*Math.PI/2):.5*(1-((p-.8)/.2)**2)})
  })
  yield
  // Glutrinnen vom Ofen zum Platz, mit Eisenstegen
  for(const s of sides){
    const line=Array.from({length:17},(_,i)=>{const t=i/16;return {x:s*(2+t*9+Math.sin(t*5)*1.1),z:-14.4+t*15}})
    for(let i=0;i<16;i++){
      const a=line[i],b=line[i+1],ya=kit.ground(a.x,a.z),yb=kit.ground(b.x,b.z)
      kit.glow.quad([a.x-.42,ya+.07,a.z],[a.x+.42,ya+.07,a.z],[b.x+.42,yb+.07,b.z],[b.x-.42,yb+.07,b.z],rune(i%3?0xff6a1c:0xffa63a))
      for(const q of sides) kit.hull.boulder(a.x+q*.66,ya+.02,a.z,.36,.26,.5,kit.vary(basalt),i,.6)
    }
    kit.glow.lathe(line[16].x,kit.ground(line[16].x,line[16].z)+.08,line[16].z,[[1.3,0],[0,.03]],rune(0xff7a22),12)
    for(let i=0;i<12;i++){
      const a=i*tau/12,x=line[16].x+Math.sin(a)*1.5,z=line[16].z+Math.cos(a)*1.5
      kit.hull.boulder(x,kit.ground(x,z)+.1,z,.4,.34,.4,kit.vary(basalt),i,.6)
    }
  }
  // Ren-Kollegen: offene Schmiedeplätze
  kit.plant(-6.2,-7.2,.5,()=>{
    for(const a of sides) for(const b of sides) kit.hull.box(a*1.7,1.5,b*1.3,.18,3.2,.18,iron)
    kit.at(0,3,0,0,()=>roof(kit,0,{kind:'hip',w:3.6,d:2.8,h:1.1,over:.6,lift:.15,roof:tile(0x8a4630),ridge:iron,trim:copper,fine:false,crown:false}))
    kit.hull.box(0,.5,-.6,1.8,1.1,1.1,black)
    kit.glow.box(0,1.08,-.6,1.4,.08,.8,rune(0xff7a22))
    fire(kit,0,1.1,-.6,.6)
    kit.hull.box(.1,.4,.8,.5,.8,.4,ink)
    kit.trim.box(.1,.9,.8,.9,.2,.34,iron)
    barrel(kit,-1.3,0,.9,1)
    kit.solid(0,.5,-.6,1.8,1.2,1.1)
    kit.solid(.1,.5,.8,.8,1,.4)
  })
  kit.resident('smith',20,-6.6,null,-5.9,2.2)
  kit.resident('smith',21,6.4,null,-11.2,2)
  kit.resident('host',21,-2.5,null,-2.6,0)
  kit.resident('carry',20,1.6,null,5.4,0,5.4,1.6)
  kit.resident('vendor',21,6.2,null,-3.2,-1.2)
  kit.resident('sweep',20,-4.4,null,8.4,2)
  kit.resident('child',6,-5.6,null,3,0,1.4,1.4)
  kit.resident('child',32,4.2,null,1.8,0,1.3,1.2)
  table(kit,6.9,kit.ground(6.9,-2.6),-2.6,1,2.2,.85,wood(0x5c3a30))
  for(let i=0;i<5;i++) kit.trim.beam([6.6,kit.ground(6.9,-2.6)+.9,-3.4+i*.4],[7.3,kit.ground(6.9,-2.6)+.92,-3.3+i*.4],.07,.03,i%2?copper:metal(0xb9c0cc))
  // Erzhaufen, Loren und Ketten
  for(const [x,z] of [[-9,9.6],[10.5,10.4]]) kit.plant(x,z,.4,()=>{
    for(let i=0;i<12;i++) {
      const a=i*2.4,r=Math.sqrt(i)*.36
      kit.hull.boulder(Math.sin(a)*r,.25+(i<4?.4:0),Math.cos(a)*r,.45,.36,.42,kit.vary(i%4?basalt:slag),a,.7)
      if(i%4===1) crystal(kit,Math.sin(a)*r,.5,Math.cos(a)*r,.5,.09,rune(0xff8a3a),.4,a)
    }
    kit.post(0,.4,0,1,1)
  })
  cart(kit,8.2,5.4,-.8,wood(0x5c3a30),()=>{for(let i=0;i<9;i++) kit.trim.boulder(-.4+(i%3)*.4,.95+(i>5?.25:0),-.7+Math.floor(i/3)*.6,.26,.22,.26,kit.vary(basalt),i,.7)})
  for(const x of [-10,10]) pillar(kit,x,13,kit.ground(x,13)+5,.2,iron,black)
  const chain=cord(kit,[-10,kit.ground(-10,13)+4.8,13],[10,kit.ground(10,13)+4.8,13],1.6,.05,iron,24)
  for(let i=2;i<24;i+=4) {
    const [x,y,z]=chain[i]
    kit.trim.lathe(x,y-.8,z,[[.1,0],[.26,.12],[.24,.4],[.1,.5]],copper,10)
    kit.glow.lathe(x,y-.66,z,[[.265,0],[.25,.2]],lamp(0xff8a3a),10)
    kit.trim.rod([x,y-.3,z],[x,y,z],.02,.02,iron,4)
  }
  rubble(kit,0,20,9,16,basalt,.8)
  for(let i=0;i<10;i++){
    const a=i*tau/10+.2,r=kit.between(28,33),x=Math.sin(a)*r,z=Math.cos(a)*r
    crystal(kit,x,kit.ground(x,z),z,kit.between(1.4,3.4),kit.between(.3,.55),rock(0x54383c),kit.between(-.35,.35),a,false)
  }
}

import { tau, type Point } from '../geometry'
import { boat, branch, bulb, column, crystal, field, moonBridge, paving, pond, ring, sign, walk } from './commons'
import { lerp, type Kit, type Layer } from './kit'
import { blend, lamp, masonry, metal, paper, plaster, planks, rock, rune, shade, shell, straw, tile, wood, type Dye } from './stuff'
import { banner, barrel, basket, bench, brazier, bronze, canopy, canvas, cord, cream, deck, facade, fence, fire, flight, garland, gold, granite, house, ink, iron, jar, lacquer, lantern, logs, look, noren, oak, pale, pennants, pillar, pine, pot, railing, roof, rope, rubble, sides, steps, stoneLantern, table } from './timber'
import type { Town } from './towns-east'

// Siebenstern, Lichterschilf, Perlengrund, Sturmhorst und Tausendlicht.

/** Stern mit n Zacken in der xy-Ebene, Blick nach +z. */
export function star(layer:Layer,x:number,y:number,z:number,r:number,c:Dye,n=7,inner=.42) {
  for(let i=0;i<n;i++){
    const a=i*tau/n,w=tau/n/2,at=(b:number,s:number):Point=>[x+Math.sin(b)*r*s,y+Math.cos(b)*r*s,z]
    layer.quad([x,y,z+.02],at(a-w,inner),at(a,1),at(a+w,inner),c)
  }
}
/** Ring in der xy-Ebene. */
const hoop=(layer:Layer,r:number,w:number,c:Dye,n=36,tilt=0,seg=7)=>layer.tube(Array.from({length:n+1},(_,i):Point=>{
  const a=i*tau/n,y=Math.cos(a)*r
  return [Math.sin(a)*r,y*Math.cos(tilt),y*Math.sin(tilt)]
}),w,c,seg)

/* ---------- Siebenstern: Filzjurten und Sternwarte ---------- */

function yurt(kit:Kit,r:number,felt:Dye,band:Dye,deep:Dye,i:number) {
  const {low}=kit.span(r*2+1,r*2+1),y=.34
  kit.hull.lathe(0,low-.3,0,[[r+.75,0],[r+.62,y+.3-low],[0,y+.301-low]],masonry(0x7a6a88),20)
  kit.post(0,(low-.3+y)/2,0,r+.66,y+.3-low)
  kit.at(0,y,0,0,()=>{
    kit.hull.lathe(0,0,0,[[r+.04,0],[r+.09,.5],[r+.05,2.05]],felt,26,true)
    kit.hull.lathe(0,.02,0,[[r+.1,0],[r+.14,.06],[r+.14,.3],[r+.1,.36]],band,26)
    kit.hull.lathe(0,1.62,0,[[r+.07,0],[r+.11,.02],[r+.11,.4],[r+.07,.42]],deep,26)
    kit.firm(()=>kit.hull.lathe(0,0,0,[[r+.42,1.92],[r*.82,2.66],[r*.5,3.26],[.62,3.74]],felt,26,true))
    kit.hull.lathe(0,0,0,[[r+.4,1.78],[r+.45,1.84],[r+.42,1.95]],deep,26)
    kit.hull.lathe(0,3.6,0,[[.74,0],[.76,.1],[.7,.34],[.56,.36]],oak,16)
    kit.glow.lathe(0,3.82,0,[[.58,0],[0,.05]],lamp(0xffb765),16)
    for(let j=0;j<4;j++) kit.trim.tube(Array.from({length:9},(_,k):Point=>{
      const a=k*Math.PI/8
      return [Math.cos(a)*.64*Math.cos(j*.785),3.9+Math.sin(a)*.34,Math.cos(a)*.64*Math.sin(j*.785)]
    }),.035,oak,5)
    // Gurte über dem Dach und aufgenähte Sterne
    for(let j=0;j<14;j++){
      const a=(j+.5)*tau/14,s=Math.sin(a),c=Math.cos(a)
      kit.trim.tube([[s*(r+.46),1.94,c*(r+.46)],[s*r*.83,2.7,c*r*.83],[s*r*.51,3.3,c*r*.51],[s*.7,3.76,c*.7]],.035,j%2?rope:band,5)
      kit.trim.rod([s*(r+.44),1.9,c*(r+.44)],[s*(r+.7),-.1,c*(r+.7)],.02,.02,rope,4)
      if(j%2===0) kit.at(s*r*.7,2.98,c*r*.7,a,()=>star(kit.trim,0,0,0,.36,gold),-.98)
      if(Math.cos(a)<.72) kit.at(s*(r+.13),1.06,c*(r+.13),a,()=>star(kit.trim,0,0,0,.3,j%3?gold:band))
    }
    kit.at(0,0,r-.02,0,()=>{
      kit.hull.box(0,1.02,.1,1.28,2.04,.3,i%2?deep:band)
      kit.hull.box(0,2.1,.16,1.72,.2,.56,oak)
      for(const s of sides) kit.hull.box(s*.74,1.02,.16,.17,2.08,.42,oak)
      star(kit.trim,0,1.28,.27,.34,gold)
      kit.glow.box(0,1.28,.255,.3,.3,.01,lamp(0xffc98a))
    })
    kit.post(0,1.1,0,r+.12,2.2)
  })
  kit.at(0,0,0,0,()=>steps(kit,0,r+.6,1.5,y,masonry(0x8a7a96)))
  lantern(kit,r*.62,2.2,r*.92,.72,lamp(0xd9a8ff))
}

export const stars:Town=function*(kit) {
  const felt=[plaster(0xefe3d2),plaster(0xdcc6e0),plaster(0xf4d9c4)],bands=[plaster(0xb83a5e),plaster(0x4a3d8f),plaster(0x2d7d86)]
  const violet=masonry(0x8d7ba3),night=plaster(0x2c2a5c)
  paving(kit,1.2,9,masonry(0x9a8bab),masonry(0x5c4c86))
  // Das Siebengestirn liegt als Leuchtspur im Platz.
  const seven:[number,number][]=[[-5.6,6.6],[-3.2,4.4],[-.4,4.9],[1.8,2.9],[5.8,2.4],[6.6,-1.4],[3.2,-1.8]]
  for(const [i,[x,z]] of seven.entries()){
    const y=kit.ground(x,z)+.13,n=seven[[1,2,3,4,5,6,3][i]]
    kit.glow.lathe(x,y,z,[[.34,0],[0,.05]],rune(0xe6b8ff),7)
    const run=Math.hypot(n[0]-x,n[1]-z),k=Math.ceil(run/.9)
    for(let j=0;j<k;j++) {
      const p=[x+(n[0]-x)*(j+.2)/k,z+(n[1]-z)*(j+.2)/k],q=[x+(n[0]-x)*(j+.8)/k,z+(n[1]-z)*(j+.8)/k]
      kit.glow.beam([p[0],kit.ground(p[0],p[1])+.1,p[1]],[q[0],kit.ground(q[0],q[1])+.1,q[1]],.06,.05,rune(0xa98aff))
    }
  }
  yield
  for(const [i,deg] of [-52,-92,-134,52,94,136,24].entries()) {
    ring(kit,[deg],16.5+(i%2)*3.4,()=>{
      const r=kit.between(2.5,3.2)
      yurt(kit,r,felt[i%3],bands[i%3],night,i)
      // Teppich und Kissen vor der Tür
      kit.trim.box(r*.2,.06,r+3,1.5,.03,2.2,{...bands[(i+1)%3],s:4})
      kit.trim.box(r*.2,.08,r+3,1.1,.03,1.8,{...felt[2],s:4})
      kit.trim.box(r*.2,.1,r+3,.6,.03,1.2,{...night,s:4})
      kit.resident(i%3===0?'sweep':'sit',i%2?22:23,r*.2,i%3===0?null:kit.ground(r*.2,r+3)+.1,r+3.1,.3)
    })
    yield
  }
  // Sternwarte: Rundterrasse in zwei Stufen, Säulenkranz, drehende Armillarsphäre
  const oz=-20
  kit.plant(0,oz,0,()=>{
    const {low}=kit.span(15,15),a1=1.5,a2=2.6
    kit.hull.lathe(0,low-.5,0,[[8,0],[7.6,a1+.5-low],[0,a1+.501-low]],violet,28)
    kit.post(0,(low-.5+a1)/2,0,7.62,a1+.5-low)
    kit.hull.lathe(0,a1-.3,0,[[7.75,0],[7.9,.04],[7.9,.28],[7.6,.31]],masonry(0xb9a6c9),28)
    kit.hull.lathe(0,a1,0,[[4.9,0],[4.7,a2-a1],[0,a2-a1+.001]],masonry(0xa796bd),24)
    kit.post(0,(a1+a2)/2,0,4.72,a2-a1)
    kit.glow.lathe(0,a1+.02,0,[[6.9,0],[6.7,.01]],rune(0x9f86ff),28)
    steps(kit,0,7.55,3,a1,masonry(0xb9a6c9))
    kit.at(0,0,0,0,()=>{
      for(let i=0;i<5;i++) kit.hull.box(0,a2-.11-i*.22,4.75+i*.34,2.2,.22,.36,kit.vary(masonry(0xb9a6c9),.08))
      kit.ramp([-1.1,a2,4.6],[1.1,a2,4.6],[1.1,a1,6.4],[-1.1,a1,6.4])
    })
    // Sieben Stelen, jede trägt einen Stern
    for(let i=0;i<7;i++){
      const a=(i-3)*.72+Math.PI,x=Math.sin(a)*6.3,z=Math.cos(a)*6.3,h=3.4+1.6*Math.sin((i+.5)*Math.PI/7)
      kit.at(x,a1,z,a+Math.PI,()=>{
        kit.hull.box(0,h/2,0,1.15,h,.62,rock(0x6a5c86),.72)
        kit.hull.box(0,.2,0,1.6,.5,1.05,violet)
        kit.at(0,h*.72,.27,0,()=>star(kit.glow,0,0,0,.36,rune(0xf2c2ff)),-.06)
        for(let j=0;j<4;j++) kit.glow.box(Math.sin(j*2+i)*.14,h*.22+j*.36,.31-j*.014,.07,.2,.02,rune(0x9f86ff))
        kit.solid(0,h/2,0,1.15,h,.62)
      })
    }
    // Pfeiler der Sphäre
    kit.hull.lathe(0,a2,0,[[1.5,0],[1.4,.3],[.75,.5],[.55,1.1],[.9,1.5],[.5,1.6]],violet,16)
    kit.post(0,a2+.8,0,1,1.7)
    for(let i=0;i<4;i++){
      const a=i*tau/4+.785
      kit.hull.tube([[Math.sin(a)*1.3,a2+.2,Math.cos(a)*1.3],[Math.sin(a)*3,a2+1.8,Math.cos(a)*3],[Math.sin(a)*3.36,a2+4.1,Math.cos(a)*3.36]],t=>.2-.08*t,bronze,10)
      kit.trim.orb(Math.sin(a)*3.36,a2+4.2,Math.cos(a)*3.36,.24,gold)
      kit.post(Math.sin(a)*2.9,a2+2,Math.cos(a)*2.9,.24,4)
    }
    hoopFlat(kit,0,a2+4.1,0,3.4,.16,gold)
    // Fernrohr
    kit.at(-5.6,a1,3.2,.5,()=>{
      for(let i=0;i<3;i++) kit.hull.rod([Math.sin(i*2.1)*.7,0,Math.cos(i*2.1)*.7],[0,1.5,0],.06,.05,oak,6)
      kit.trim.orb(0,1.52,0,.17,gold)
      kit.at(0,1.62,0,Math.PI,()=>{
        kit.hull.rod([0,0,-1],[0,0,.4],.12,.15,bronze,12)
        kit.hull.rod([0,0,.4],[0,0,1.5],.18,.2,bronze,14)
        for(const z of [-.96,.4,1.45]) kit.trim.rod([0,0,z],[0,0,z+.1],.23,.23,gold,14)
        kit.glow.rod([0,0,1.52],[0,0,1.56],.17,.17,lamp(0x9fc4ff),12)
      },-.7)
      kit.post(0,.8,0,.5,1.6)
      kit.resident('gaze',22,0,0,1.15,Math.PI)
    })
  })
  const top=kit.ground(0,oz)+6.7
  kit.part(0,top,oz,s=>{hoop(s,3,.1,gold,40,.4);hoop(s,3,.1,gold,40,-1.17);star(s,0,3.1,0,.4,gold)},(m,t)=>{m.rotation.y=t*.35})
  kit.part(0,top,oz,s=>{
    hoop(s,2.45,.08,bronze,36,1.1)
    for(let i=0;i<7;i++) s.orb(Math.sin(i*tau/7)*2.45,Math.cos(i*tau/7)*2.45*Math.cos(1.1),Math.cos(i*tau/7)*2.45*Math.sin(1.1),.17,i%2?gold:shell(0xd9a8ff))
  },(m,t)=>{m.rotation.set(.2*Math.sin(t*.3),-t*.6,0)})
  kit.part(0,top,oz,s=>{hoop(s,1.85,.07,gold,32,.2);s.orb(1.85,0,0,.26,shell(0x6fb6e8))},(m,t)=>{m.rotation.set(0,t*.9,.5)})
  kit.part(0,top,oz,s=>{
    s.orb(0,0,0,.86,rune(0xffd9a0))
    for(let i=0;i<7;i++) {const a=i*tau/7;s.rod([0,0,0],[Math.sin(a)*1.4,Math.cos(a)*1.4,0],.18,0,rune(0xffe9c4),5)}
  },(m,t)=>{m.rotation.set(0,t*.5,t*.2)},true)
  yield
  // Teppichknüpferei, Kochstelle, Sternbanner
  kit.plant(5.6,-6.4,-.5,()=>{
    for(const s of sides){kit.hull.box(s*1.2,1.3,0,.14,2.7,.16,oak);kit.post(s*1.2,1.3,0,.14,2.6)}
    for(const y of [.35,2.45]) kit.hull.rod([-1.4,y,0],[1.4,y,0],.09,.09,pine,8)
    kit.cloth.sheet((u,v)=>[-1.05+u*2.1,2.4-v*2,.1],14,14,(u,v)=>{
      const a=Math.abs(u-.5)*2,b=Math.abs(v-.5)*2,k=Math.floor((a+b)*4)%3
      return {...(a>.86||b>.86?night:k===0?bands[0]:k===1?felt[2]:bands[1]),s:0}
    })
  })
  kit.resident('weave',22,5.1,null,-5.5,Math.PI-.5)
  kit.plant(-5.8,-6,0,()=>{
    for(let i=0;i<9;i++) kit.hull.boulder(Math.sin(i*tau/9)*.8,.1,Math.cos(i*tau/9)*.8,.26,.22,.24,kit.vary(rock(0x7a6a88)),i,.5)
    fire(kit,0,.05,0,1)
    for(const s of sides) kit.hull.beam([s*1.1,0,0],[s*.2,2.1,0],.08,.08,oak)
    kit.trim.rod([0,2,0],[0,1.3,0],.02,.02,iron,4)
    kit.trim.lathe(0,.72,0,[[.1,0],[.36,.14],[.4,.4],[.32,.56],[.36,.6]],iron,14,true)
    kit.post(0,.4,0,.7,.9)
  })
  kit.resident('stir',23,-4.6,null,-5.6,-1.9)
  for(const [i,[x,z]] of [[-9,11],[9,11],[-10,-9],[10,-9]].entries()) {
    const y=kit.ground(x,z)
    pillar(kit,x,z,y+5,.11,oak)
    kit.trim.beam([x-.7,y+4.8,z],[x+.7,y+4.8,z],.08,.1,oak)
    banner(kit,x,y+4.7,z+.06,1.1,3.2,i%2?night:bands[1],gold)
    kit.at(x,y+3.6,z+.12,0,()=>star(kit.trim,0,0,0,.4,gold))
  }
  pennants(kit,[-9,kit.ground(-9,11)+4.6,11],[9,kit.ground(9,11)+4.6,11],1.1,[bands[0],felt[0],bands[1],gold,bands[2]],.36)
  kit.resident('host',22,-2.5,null,-2.6,0)
  kit.resident('carry',23,2,null,5.4,0,5,1.5)
  kit.resident('child',32,-5.8,null,2,0,1.4,1.5)
  kit.resident('child',33,8.4,null,4,0,1.4,1.2)
  kit.resident('gaze',23,2.2,kit.ground(0,oz)+2.6,oz+3.4,2.6)
  for(let i=0;i<16;i++){
    const a=i*tau/16+.12,r=kit.between(25,33),x=Math.sin(a)*r,z=Math.cos(a)*r
    crystal(kit,x,kit.ground(x,z),z,kit.between(1,3),kit.between(.2,.42),kit.vary(shell(i%3?0x9a6fd0:0xf0a6d8),.1),kit.between(-.3,.3),a,false)
  }
}
function hoopFlat(kit:Kit,x:number,y:number,z:number,r:number,w:number,c:Dye) {
  kit.hull.tube(Array.from({length:41},(_,i):Point=>[x+Math.sin(i*tau/40)*r,y,z+Math.cos(i*tau/40)*r]),w,c,8)
}

/* ---------- Lichterschilf: Pfahlbauten über dem Moor ---------- */

export const reed:Town=function*(kit) {
  const thatch=straw(0xa58a4a),old=straw(0x6f6a3c),grey=planks(0x8d7a62),leg=wood(0x5d4a3a),teal=wood(0x2f6b62)
  const glim=lamp(0xc9f27a),warm=lamp(0xffc46a),y=1.35
  for(const [x,z,r] of [[0,-20,9.4],[-19,4,6.4],[18.5,-3,6],[12,18.6,5.6],[-12.5,19,5.2]]) pond(kit,x,z,r,shell(0x2f5f58),rock(0x5c9448),shell(0xffe3f0))
  yield
  // Ringsteg
  const n=26,R=13
  for(let i=0;i<n;i++){
    const a=i*tau/n
    if(Math.abs(a-Math.PI)<.1) continue
    kit.at(Math.sin(a)*R,0,Math.cos(a)*R,a,()=>{
      deck(kit,0,y+(i%2)*.012,0,tau*R/n+.5,2.1,kit.vary(grey,.12),i%2?leg:null,false)
      if(i%2) kit.hull.box(0,y-.32,0,.2,.2,2.2,leg)
    })
    if(i%3===0) kit.at(Math.sin(a)*(R-1),0,Math.cos(a)*(R-1),a,()=>{
      // Gebogene Stange mit Glühkürbis
      kit.hull.tube([[0,-.3,0],[.1,y+1.2,0],[0,y+2.4,-.3],[0,y+2.6,-.9]],t=>.07-.03*t,leg,6)
      kit.glow.lathe(0,y+1.72,-.9,[[0,0],[.24,.08],[.28,.26],[.14,.44],[.13,.6],[.05,.74]],glim,12,true)
      kit.trim.rod([0,y+2.44,-.9],[0,y+2.6,-.9],.02,.02,ink,4)
    })
  }
  kit.at(0,0,-R,0,()=>deck(kit,0,y,0,4,2.3,grey,leg,false))
  yield
  // Rampen zum Dorfanger
  for(const deg of [0,90,-90]) {
    const a=deg*Math.PI/180,s=Math.sin(a),c=Math.cos(a),r0=R-1
    flight(kit,[s*r0,y,c*r0],[s*(r0-4.2),kit.ground(s*(r0-4.2),c*(r0-4.2))+.02,c*(r0-4.2)],1.7,grey)
  }
  flight(kit,[0,y,-R+1.1],[0,kit.ground(0,-R+5)+.02,-R+5],1.9,grey)
  for(const [i,deg] of [-58,-104,-146,58,104,146,24].entries()) {
    const a=deg*Math.PI/180
    kit.at(Math.sin(a)*18.4,0,Math.cos(a)*18.4,a+Math.PI,()=>{
      const w=kit.between(4.4,5.4),d=4.2,k=look({post:leg,wall:i%3===1?grey:plaster(0xbfae88),sill:teal,door:teal,glow:paper(0xf4d27c),stone:grey})
      deck(kit,0,y,.4,w+2,d+3,grey,leg,false)
      kit.at(0,y,-.4,0,()=>{
        for(const [yaw,span,depth,bays] of [[0,w,d,i%2?'ldw':'wdl'],[Math.PI,w,d,'bb'],[1.5708,d,w,'bl'],[-1.5708,d,w,'lb']] as const)
          kit.at(Math.sin(yaw)*depth/2,0,Math.cos(yaw)*depth/2,yaw,()=>facade(kit,span,2.35,bays,k))
        kit.solid(0,1.2,0,w+.2,2.4,d+.2)
        const peak=roof(kit,2.35,{kind:'irimoya',w,d,h:3.2,over:1.05,lift:.12,sag:.28,thick:.5,roof:kit.vary(thatch,.12),ridge:old,trim:leg,gable:grey,fine:false,crown:false})
        for(let j=-2;j<=2;j++) for(const s of sides) kit.trim.beam([j*.5,peak+.1,s*.08],[j*.5+.1*s,peak-.8,-s*.7],.09,.09,leg)
        // Moospolster im Stroh
        for(let j=0;j<9;j++) {const u=kit.between(-.5,.5)*w,s=kit.pick(sides);kit.trim.boulder(u,kit.between(2.5,3.3),s*kit.between(2.1,2.6),.4,.14,.3,kit.vary(rock(0x6f9c40)),j,.5)}
        noren(kit,0,2.15,d/2+.3,1.5,.7,i%2?plaster(0x2f7a70):plaster(0xd9a03c))
        for(const s of sides) lantern(kit,s*w*.42,2.2,d/2+.75,.66,i%2?warm:glim)
      })
      for(const s of sides) railing(kit,[s*(w/2+.95),y,-d/2+.2],[s*(w/2+.95),y,d/2+1.5],leg,.8)
      jar(kit,w*.4,y,2.1,.9,shell(0x4f8a80))
      basket(kit,-w*.42,y,2.2,.9,[rock(0x8a9c4a),rock(0xd08a4a)])
      if(i%3===0) kit.resident('weave',24,-w*.2,y,2.4,0)
      if(i%3===1) kit.resident('sweep',25,w*.2,y,2.3,0)
    })
    yield
  }
  // Großes Senknetz am Teich
  kit.plant(0,-16.2,0,()=>{
    deck(kit,0,y,0,5,4.6,grey,leg)
    for(const s of sides){
      kit.hull.beam([s*2,y-.2,.8],[s*.5,y+4.2,-.8],.26,.26,leg)
      kit.hull.beam([s*2,y-.2,-2],[s*.5,y+4.2,-.8],.22,.22,leg)
      kit.solid(s*1.6,y+1,-.6,.5,2,2.6)
      railing(kit,[s*2.4,y,2.2],[s*2.4,y,-2.2],leg,.8)
    }
    kit.hull.rod([-1.1,y+4.2,-.8],[1.1,y+4.2,-.8],.17,.17,iron,10)
    for(const s of sides) lantern(kit,s*2.4,y+3.1,2.2,.9,glim)
  })
  kit.part(0,kit.ground(0,-16.2)+y+4.2,-17,s=>{
    const apex:Point=[0,2.6,-5.2]
    s.tube([[0,-1.1,5],[0,.2,1],[0,1.5,-2.4],apex],t=>.2-.06*t,leg,8)
    for(const a of sides) s.tube([[a*.7,0,0],[a*.35,1.3,-2.6],apex],.1,leg,6)
    for(const a of sides) s.rod([a*.9,-1,4.6],[a*-.1,-.9,4.9],.05,.05,rope,5)
    for(let i=0;i<3;i++) s.boulder((i-1)*.62,-2,4.9,.34,.42,.34,granite,i,.4)
    for(let i=0;i<3;i++) s.rod([(i-1)*.62,-1.7,4.9],[0,-1.05,4.95],.03,.03,rope,4)
    // Vier geschwungene Arme und das Netz
    const c=(u:number,v:number):Point=>[(u-.5)*7.6,-1.9-1.5*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),-5.2+(v-.5)*7.2]
    for(const u of [0,1]) for(const v of [0,1]) {
      const p=c(u,v)
      s.tube([apex,[p[0]*.52,2.3,-5.2+(p[2]+5.2)*.52],[p[0]*.9,.4,-5.2+(p[2]+5.2)*.9],p],t=>.11-.05*t,pine,7)
    }
    for(let i=0;i<=12;i++){
      const r=i===0||i===12?.05:.018
      s.tube(Array.from({length:9},(_,j)=>c(i/12,j/8)),r,rope,4)
      s.tube(Array.from({length:9},(_,j)=>c(j/8,i/12)),r,rope,4)
    }
    for(let i=0;i<7;i++) s.lump(Math.sin(i*2)*1.1,-3.05+i%3*.1,-5.2+Math.cos(i*2.6)*1,.34,.1,.13,shell(i%2?0xd98f4a:0xbfd0d4),i)
  },(m,t)=>{m.rotation.x=.15+.22*Math.sin(t*.42)})
  yield
  for(const [x,z,yaw,l] of [[-5.2,-21.5,.8,5],[5.8,-23.2,-.5,4.4],[-19.6,5.6,.3,4.6],[12.6,19.4,1.2,4.4]] as const) kit.at(x,kit.ground(x,z)-.06,z,yaw,()=>{
    boat(kit,l,wood(0x6b5138),teal)
    kit.trim.rod([.3,.3,-l*.4],[.9,.75,l*.5],.03,.03,pale,5)
  })
  // Fischgestelle und Reusen
  for(const [x,z,yaw] of [[6.8,-5.6,.4],[8.6,-4,.4],[-7.4,5.4,-.4]]) kit.plant(x,z,yaw,()=>{
    for(const s of sides) for(const q of sides) kit.hull.beam([s*1.3,0,q*.5],[s*1.3,2.1,0],.08,.08,leg)
    for(const h of [1.2,2]) kit.hull.rod([-1.6,h,0],[1.6,h,0],.04,.04,leg,6)
    for(let i=0;i<9;i++) for(const h of [1.14,1.94]) {
      kit.trim.lump(-1.2+i*.3,h-.28,0,.06,.24,.1,kit.vary(shell(0xc9a27a),.25),i*.3)
      kit.trim.tri([-1.2+i*.3,h-.5,0],[-1.26+i*.3,h-.64,.06],[-1.14+i*.3,h-.64,-.06],shell(0xa9825c))
    }
    kit.solid(0,1,0,2.8,2,.5)
  })
  for(let i=0;i<4;i++) kit.plant(-7.2+i*.9,-5.8+(i%2)*.7,i,()=>kit.at(0,.3,0,0,()=>{
    kit.trim.lathe(0,-.5,0,[[.1,0],[.3,.1],[.32,.7],[.16,1]],straw(0x9a7a44),10)
    for(let j=0;j<4;j++) kit.trim.lathe(0,-.42+j*.24,0,[[.31,0],[.34,.03],[.31,.06]],leg,10)
  },i%2?1.4:0))
  yield
  for(const [x,z,w,d,r] of [[-9,25.5,9,4,0],[9.4,26,9,4,0],[-27,-6,4,10,0],[27,6,4,10,0],[0,-31,16,3.4,0]]) {
    field(kit,x,z,w,d,r,rock(0x7a9448),straw(0xb98a4a),1.7,.62)
    yield
  }
  for(let i=0;i<14;i++){
    const a=i*2.4,r=kit.between(16,30)
    bulb(kit,Math.sin(a)*r,Math.cos(a)*r,kit.between(.6,1.5),kit.between(.16,.34),i%2?glim:lamp(0x8affd0),leg)
  }
  walk(kit,[0,3],[0,7.6],1.8,grey,0)
  bench(kit,-4.4,-4.6,2,.8,grey,plaster(0x2f7a70))
  sign(kit,3.6,6.4,Math.PI,teal,k=>{for(let i=-2;i<=2;i++) k.trim.tube([[i*.09,-.3,0],[i*.1,.1,.02],[i*.14,.3,.03]],.016,straw(0xe0c070),5)})
  kit.resident('host',24,-2.5,null,-2.6,0)
  kit.resident('fish',25,1.1,kit.ground(0,-16.2)+y,-17.7,Math.PI)
  kit.resident('pull',24,-.7,kit.ground(0,-16.2)+y,-14.8,Math.PI)
  kit.resident('hang',25,6.4,null,-4.5,Math.PI+.4)
  kit.resident('carry',24,2,null,3.6,0,4.6,1.4)
  kit.resident('child',6,-5.4,null,1.6,0,1.5,1.3)
  kit.resident('child',33,5.8,null,1.2,0,1.3,1.5)
  kit.resident('sit',25,-19.6,kit.ground(-19.6,5.6)+.3,5.6,.3)
}

/* ---------- Perlengrund: Schneckentürme, Seeigelhäuser, Riesenmuschel ---------- */

/** Turmschnecke als Haus: Spiralröhre, die sich nach oben verjüngt. */
function conch(kit:Kit,r:number,h:number,a:Dye,b:Dye,turns=4.6) {
  const s=(t:number)=>(1-t)**.92,path=(t:number):Point=>{
    const k=t*turns*tau+Math.PI*.1,w=r*.56*s(t)
    return [Math.sin(k)*w,h*(1-s(t)**1.15)+r*.42*s(t)-.1,Math.cos(k)*w]
  }
  kit.firm(()=>kit.hull.sheet((u,v)=>{
    const p=path(u),k=u*turns*tau+Math.PI*.1,w=r*.56*s(u)+.02,q=v*tau,lump=1+.07*Math.max(0,Math.sin(u*turns*28))*(1-u)
    const out=Math.cos(q)*w*lump,up=Math.sin(q)*w*1.06
    return [p[0]+Math.sin(k)*out,p[1]+up,p[2]+Math.cos(k)*out]
  },Math.round(turns*20),10,(u,v)=>blend(a,b,.5+.5*Math.sin(u*turns*14+v*tau))))
  kit.hull.lathe(0,h-.5,0,[[.26,0],[.1,.5],[0,1.4]],b,10,true)
}
/** Kammmuschel: Fächer mit Rippen, Scharnier am Nullpunkt, öffnet nach +z. */
function scallop(layer:Layer,r:number,dome:number,c:Dye,d:Dye,ribs=11,wide=1.25) {
  layer.sheet((u,v)=>{
    const a=(u-.5)*2*wide,rib=Math.abs(Math.sin((u*ribs)*Math.PI)),R=r*v*(1-.1*Math.abs(u-.5)*2)*(1+.035*rib*v)
    return [Math.sin(a)*R,dome*Math.sin(Math.PI*Math.min(1,v*.94+.04))*(1-.3*(2*u-1)**2)+rib*.16*v*r*.16,Math.cos(a)*R]
  },ribs*4,10,(u,v)=>blend(c,d,.5+.5*Math.sin(v*16)*(.4+.6*v)))
  for(const s of sides) layer.quad([0,.1,-.1*r],[s*r*.34,.12,-.06*r],[s*r*.3,.14,.18*r],[0,.1,.1*r],c)
}
export { scallop, conch }

export const coral:Town=function*(kit) {
  const sand=masonry(0xe9c9a8),rose=shell(0xff8f9a),peach=shell(0xffc9a0),milk=shell(0xfff0e0),teal=shell(0x3fb0ae),plum=shell(0x9a5b9c)
  const corals=[shell(0xf2545f),shell(0xff9a4a),shell(0xd04a9c),shell(0xffd06a)],pearl=lamp(0xffe9f0)
  paving(kit,1.2,8.4,sand,masonry(0xd98f86))
  yield
  for(const [i,deg] of [-46,-90,-134,46,90,134,22].entries()) {
    ring(kit,[deg],16.5+(i%2)*3.6,()=>{
      const kind=i%3,[a,b]=[[milk,rose],[peach,plum],[milk,teal]][i%3]
      const {low}=kit.span(6,6),r=kit.between(2.8,3.4)
      kit.hull.lathe(0,low-.4,0,[[r+.8,0],[r+.6,.7-low],[0,.701-low]],sand,20)
      kit.post(0,(low-.1)/2,0,r+.62,.7-low)
      const door=(z:number,c:Dye)=>{
        kit.at(0,.3,z,0,()=>{
          kit.hull.sheet((u,v)=>{const q=(u-.5)*Math.PI*1.16,w=1.02+v*.34;return [Math.sin(q)*w,.95+Math.cos(q)*w*1.25,v*.6]},16,2,(_,v)=>v>.4?c:milk)
          kit.glow.sheet((u,v)=>{const q=(u-.5)*Math.PI*1.1;return [Math.sin(q)*.98*v,.95+Math.cos(q)*1.2*v,.08]},14,2,lamp(0xffc98a))
          kit.hull.box(0,.75,.12,1.5,1.5,.08,wood(0x3f8a8a))
          kit.trim.box(0,.75,.18,.06,1.5,.04,gold)
          for(const s of sides) kit.trim.lump(s*.16,.8,.2,.05,.08,.05,pearl.s===0?gold:gold)
        })
        steps(kit,0,z+.5,1.7,.3,sand)
      }
      if(kind===0){
        conch(kit,r+.5,7+kit.rng()*2,a,b)
        kit.post(0,1.7,0,r*.94,3.4)
        door(r*.96,b)
      }else if(kind===1){
        // Seeigel: gerippte Kuppel mit Perlenreihen
        kit.firm(()=>kit.hull.sheet((u,v)=>{
          const q=u*tau,e=v*Math.PI*.5,w=r*Math.cos(e*.98)*(1+.05*Math.abs(Math.sin(q*5)))
          return [Math.sin(q)*w,.3+Math.sin(e)*r*1.16,Math.cos(q)*w]
        },40,9,(u)=>blend(a,b,.5+.5*Math.cos(u*tau*10))))
        for(let m=0;m<10;m++) for(let j=1;j<8;j++){
          const q=(m+.5)*tau/10,e=j/8*Math.PI*.5,w=r*Math.cos(e)*1.04
          kit.trim.lump(Math.sin(q)*w,.3+Math.sin(e)*r*1.18,Math.cos(q)*w,.13*(1-j*.07),.13*(1-j*.07),.13*(1-j*.07),milk)
        }
        kit.hull.lathe(0,r*1.16+.2,0,[[.6,0],[.66,.2],[.4,.32]],b,12)
        kit.glow.orb(0,r*1.16+.62,0,.36,pearl)
        kit.post(0,1.5,0,r*.96,3)
        for(const s of sides) kit.at(Math.sin(s*.95)*r*.97,1.7,Math.cos(s*.95)*r*.97,s*.95,()=>{
          kit.glow.lathe(0,0,0,[[0,0],[.46,0]],lamp(0xffc98a),14)
          kit.trim.tube(Array.from({length:15},(_,j):Point=>[Math.sin(j*tau/14)*.48,0,Math.cos(j*tau/14)*.48]),.08,milk,6)
        },Math.PI/2)
        door(r*.95,b)
      }else{
        // Runde Hütte unter einer Kammmuschel
        kit.hull.lathe(0,.28,0,[[r*.84,0],[r*.8,2.5]],plaster(0xffe9d2),20)
        kit.post(0,1.5,0,r*.86,2.6)
        kit.at(0,3.1,-r*1.1,0,()=>kit.firm(()=>scallop(kit.hull,r*2.5,1.5,a,b)),-.1)
        for(const s of sides) for(const z of [r*.5,-r*.2]) kit.hull.rod([s*r*.98,.2,z],[s*r*1.04,3.6,z],.1,.08,shell(0xe8d2bc),8)
        for(const s of sides) kit.at(Math.sin(s*.9)*r*.84,1.7,Math.cos(s*.9)*r*.84,s*.9,()=>{
          kit.glow.box(0,0,0,.8,.9,.06,paper(0xffc98a))
          for(const q of sides) {kit.trim.box(q*.45,0,.02,.1,1.1,.12,milk);kit.trim.box(0,q*.5,.02,1,.1,.12,milk)}
        })
        door(r*.8,b)
      }
      jar(kit,1.5,.3,r+.3,1,teal)
      for(const s of sides) lantern(kit,s*1.6,2.7,r*1.05+.3,.6,pearl)
      for(let j=0;j<3;j++){
        const q=1.9+j*1.3,x=Math.sin(q)*(r+1.4),z=Math.cos(q)*(r+1.4)
        branch(kit,[x,kit.ground(x,z)-.1,z],[0,1,0],kit.between(.8,1.5),.14,1,()=>corals[(i+j)%4],.8,.35,p=>kit.trim.lump(...p,.09,.09,.09,milk))
      }
    })
    yield
  }
  // Riesenmuschel mit Perle in einem Gezeitenbecken
  pond(kit,0,-19.4,8.6,shell(0x3aa7b0),null)
  kit.plant(0,-19.4,0,()=>{
    for(let i=0;i<11;i++) {const a=i*tau/11;kit.hull.boulder(Math.sin(a)*3,.3,Math.cos(a)*3,1.2,.8,1.1,kit.vary(rock(0xc98f7a)),a,.5);kit.post(Math.sin(a)*2.6,.3,Math.cos(a)*2.6,1,1.2)}
    kit.at(0,1.5,-3.4,0,()=>{
      kit.at(0,0,0,0,()=>scallop(kit.hull,7.4,1.6,milk,rose,13),0,Math.PI)
      scallop(kit.hull,6.9,-1.2,shell(0xffdbe4),milk,13)
    })
    kit.post(0,.9,0,3.4,1.5)
    kit.glow.orb(0,2.5,.2,1.36,pearl)
    kit.post(0,2.5,.2,1.3,2.6)
    for(let i=0;i<5;i++) kit.glow.orb(Math.sin(i*1.9)*2.3,1.45,Math.cos(i*1.9)*1.6+.4,.2+.06*(i%3),pearl)
    for(let i=0;i<7;i++) {
      const a=(i-3)*.75+Math.PI,x=Math.sin(a)*6.4,z=Math.cos(a)*6.4
      branch(kit,[x,-.2,z],[Math.sin(a)*.2,1,Math.cos(a)*.2],kit.between(1.8,2.8),.3,2,()=>corals[i%4],.75,.3)
      kit.post(x,1,z,.45,2.6)
    }
  })
  kit.part(0,kit.ground(0,-19.4)+1.55,-22.8,s=>scallop(s,7.4,1.9,milk,rose,13),(m,t)=>{m.rotation.x=-.62-.24*Math.sin(t*.5)})
  yield
  // Tor aus Walrippen
  for(let i=0;i<5;i++) kit.plant(0,11+i*2.5,0,()=>{
    const h=4.9-Math.abs(i-1.6)*.42
    for(const s of sides){
      kit.hull.tube([[s*3,-.5,0],[s*3.6,h*.42,.1],[s*2.7,h*.86,.2],[s*.3,h*1.1,.25]],t=>.28-.16*t,kit.vary(milk,.08),9)
      kit.post(s*3.3,1.1,0,.3,3)
    }
    kit.hull.boulder(0,h*1.1+.12,.25,.5,.4,.8,kit.vary(milk,.08),0,.3)
    if(i%2===0) lantern(kit,0,h*1.1-.2,.25,1.1,pearl)
  })
  walk(kit,[0,9],[0,23],2.4,sand,0)
  // Perlensortiertisch, Netze, Muschelhaufen
  table(kit,3.1,kit.ground(3.1,-5),-5,2.3,1,.85,wood(0x3f8a8a))
  for(let i=0;i<3;i++){
    const x=2.3+i*.8,y=kit.ground(3.1,-5)+.85
    kit.at(x,y+.04,-5.3,0,()=>scallop(kit.trim,.55,.1,[rose,peach,teal][i],milk,7))
    for(let j=0;j<5;j++) kit.glow.lump(x+Math.sin(j*2)*.1,y+.14,-5.05+Math.cos(j*2)*.1,.045,.045,.045,pearl)
  }
  kit.resident('sort',26,3.1,null,-6,0)
  kit.plant(-8.4,-5.6,.7,()=>{
    for(const s of sides){kit.hull.rod([s*2,-.2,0],[s*2.1,3,0],.09,.07,pale,7);kit.post(s*2,1.4,0,.12,2.8)}
    const at=(u:number,v:number):Point=>[(u-.5)*4.1,2.9-v*2-.7*u*(1-u)*4*(1-v*.6),.16*Math.sin(u*7+v*3)]
    for(let i=0;i<=16;i++) kit.trim.tube(Array.from({length:7},(_,j)=>at(i/16,j/6)),.014,teal,4)
    for(let i=0;i<=8;i++) kit.trim.tube(Array.from({length:13},(_,j)=>at(j/12,i/8)),i?.014:.03,i?teal:rope,4)
    for(let i=0;i<6;i++) kit.trim.orb((i-2.5)*.7,.8,.12,.12,peach)
  })
  kit.resident('hang',27,-7.6,null,-4.6,.7+Math.PI)
  kit.plant(7.6,-5.8,0,()=>{
    for(let i=0;i<14;i++) kit.at(Math.sin(i*2.4)*Math.sqrt(i)*.3,.12+(i<5?.2:0),Math.cos(i*2.4)*Math.sqrt(i)*.3,i*1.7,()=>scallop(kit.trim,.5,.16,[rose,peach,milk,teal][i%4],milk,7),kit.between(-.6,.2))
    kit.post(0,.3,0,1,.8)
  })
  for(const [x,z,r] of [[-13.6,-10.4,2.4],[13,12.4,2.6],[-21,16,3]]) {
    pond(kit,x,z,r,shell(0x3aa7b0),null)
    for(let j=0;j<3;j++) kit.trim.lathe(x+Math.sin(j*2)*r*.5,kit.ground(x,z)+.05,z+Math.cos(j*2)*r*.5,[[.2,0],[.08,.07],[0,.08]],corals[j],5)
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12+.3,r=kit.between(25,32),x=Math.sin(a)*r,z=Math.cos(a)*r
    if(Math.abs(x)<4&&z>0) continue
    branch(kit,[x,kit.ground(x,z)-.2,z],[kit.between(-.2,.2),1,kit.between(-.2,.2)],kit.between(1.5,2.9),.26,2,()=>corals[i%4],.8,.3)
    kit.post(x,kit.ground(x,z)+.9,z,.4,2)
    if(i%4===3) yield
  }
  kit.resident('host',26,-2.5,null,-2.6,0)
  kit.resident('sweep',27,-5.6,null,8,0)
  kit.resident('carry',26,2,null,5,0,4.6,1.5)
  kit.resident('child',6,-5.8,null,1.8,0,1.5,1.3)
  kit.resident('child',32,6.2,null,1.4,0,1.4,1.4)
  kit.resident('gaze',27,3.4,null,-11.4,Math.PI+.3)
  kit.resident('courier',4,0,null,13.5,0,1.5,4.6)
}

/* ---------- Sturmhorst: Grassodenhäuser hinter Windschilden, Sturmfänger ---------- */

/** Kleines Windrad auf einem Mast. */
function whirl(kit:Kit,x:number,z:number,h:number,r:number,c:Dye,d:Dye,speed:number) {
  const y=kit.ground(x,z)
  kit.hull.rod([x,y-.3,z],[x,y+h,z],.1,.07,oak,8)
  kit.post(x,y+h/2,z,.12,h)
  kit.hull.rod([x,y+h,z-.7],[x,y+h,z+.3],.06,.06,iron,6)
  kit.trim.tri([x,y+h+.32,z-1.3],[x,y+h-.32,z-1.3],[x,y+h,z-.5],c)
  kit.part(x,y+h,z+.36,s=>{
    for(let i=0;i<6;i++){
      const a=i*tau/6,u=(q:number,w:number,e:number):Point=>[Math.sin(a)*q+Math.cos(a)*w,Math.cos(a)*q-Math.sin(a)*w,e]
      s.sheet((p,v)=>u(.14*r+r*.86*v,(p-.12)*r*.46*(.4+v*.6),-.24*r*p*(1-.4*v)),2,3,i%2?c:d)
      s.rod([0,0,0],u(r,0,0),.02,.015,iron,4)
    }
    s.lump(0,0,.04,.1*r,.1*r,.12,gold)
  },(m,t)=>{m.rotation.z=-t*speed})
}

export const storm:Town=function*(kit) {
  const turf=rock(0x7c9248),dry=rock(0xa9a45a),slate=masonry(0x6c7088),drift=wood(0x8a7a72),navy=plaster(0x34427e),sky=plaster(0x9fb4e8),sail=plaster(0xf0ead8)
  const spark=lamp(0xbfb0ff)
  paving(kit,1.2,8.2,slate,masonry(0x8a84b4))
  yield
  for(const [i,deg] of [-54,-100,-142,54,100,142].entries()) {
    ring(kit,[deg],17+(i%2)*3,()=>{
      const w=kit.between(5.4,6.4),d=6.4,{low,high}=kit.span(w,d),y=Math.max(0,high)+.12
      kit.hull.box(0,(low-.5+y)/2,0,w+2.2,y-low+.5,d+1,slate,.94)
      kit.solid(0,(low-.5+y)/2,0,w+2,y-low+.5,d+.9)
      const k=look({wall:planks(0x7a6658),post:drift,sill:i%2?wood(0x3d4f96):wood(0x8a3550),door:i%2?wood(0x3d4f96):wood(0x8a3550),glow:paper(0xffc77a),stone:slate})
      kit.at(0,y,d/2-.3,0,()=>facade(kit,w*.86,2.3,'bdb',k))
      // Steinwangen und Grasdach bis fast auf den Boden
      for(const s of sides){
        kit.hull.box(s*(w/2+.5),y+.6,0,1.2,1.3,d-.2,slate,.8)
        kit.solid(s*(w/2+.5),y+.6,0,1.2,1.3,d-.2)
      }
      kit.solid(0,y+1.1,-.2,w-.2,2.2,d-.6)
      const h=3.5
      kit.firm(()=>kit.hull.sheet((u,v)=>{
        const a=u*2-1,arc=Math.cos(a*1.32),x=a*(w/2+1.35)
        return [x,y+.75+h*(arc-.25)/.75*(1+.04*Math.sin(v*9+i))+.08*Math.sin(u*31+v*23),(.5-v)*(d+1.5)]
      },18,10,(u,v)=>kit.vary(Math.sin(u*9+v*7)>.3?dry:turf,.16)))
      for(const s of sides) kit.hull.sheet((u,v)=>{
        const a=u*2-1,arc=Math.cos(a*1.32),x=a*(w/2+1.35)
        return [x*(1-.02*v),y+.75+h*(arc-.25)/.75-v*.34,s*(d/2+.75)]
      },18,1,shade(turf,.6))
      for(let j=0;j<60;j++){
        const a=kit.between(-.9,.9),v=kit.rng(),arc=Math.cos(a*1.32),x=a*(w/2+1.35),top=y+.72+h*(arc-.25)/.75,z=(.5-v)*(d+1.2),q=kit.rng()*6
        kit.cloth.tri([x-.07*Math.cos(q),top,z-.07*Math.sin(q)],[x+.07*Math.cos(q),top,z+.07*Math.sin(q)],[x+.06,top+kit.between(.3,.6),z],{...kit.vary(j%5?rock(0x9aa855):rock(0xd9c46a)),s:1.4})
      }
      // Giebel mit gekreuzten Drachenköpfen
      kit.hull.sheet((u,v)=>{const a=(u*2-1)*.86,arc=Math.cos(a*1.32);return [a*(w/2+1.35),y+.6+(h*(arc-.25)/.75+.1)*v,d/2-.1]},12,2,planks(0x8a7566))
      for(const s of sides) {
        kit.hull.tube([[s*(w/2+1.5),y+.4,d/2+.8],[s*w*.34,y+2.95,d/2+.85],[0,y+h+.95,d/2+.85],[-s*.75,y+h+1.75,d/2+.9],[-s*1.25,y+h+1.75,d/2+1.1]],t=>.17-.07*t,k.sill,8)
        kit.trim.orb(-s*1.25,y+h+1.8,d/2+1.14,.12,gold)
      }
      kit.glow.lathe(0,0,0,[],spark)
      kit.at(0,y+2.95,d/2-.02,0,()=>{
        kit.glow.lathe(0,0,0,[[0,0],[.42,0]],paper(0xffc77a),16)
        kit.trim.tube(Array.from({length:17},(_,j):Point=>[Math.sin(j*tau/16)*.44,0,Math.cos(j*tau/16)*.44]),.06,k.sill,6)
      },Math.PI/2)
      // Windschild: gebogene Bohlenwand auf der Wetterseite
      const t=-1.5
      kit.hull.sheet((u,v)=>{const a=t+(u-.5)*1.9,R=w/2+3-v*v*1.1;return [Math.sin(a)*R,-.3+v*4.5,Math.cos(a)*R]},14,6,planks(0x9a8a80),{turn:true})
      for(let j=0;j<6;j++){
        const a=t+(j/5-.5)*1.9,at=(v:number,o:number):Point=>{const R=w/2+3-v*v*1.1+o;return [Math.sin(a)*R,-.3+v*4.5,Math.cos(a)*R]}
        kit.hull.tube([at(0,.1),at(.35,.1),at(.7,.1),at(1.04,.08)],.11,drift,7)
        kit.hull.beam(at(.6,.1),[at(0,1.7)[0],-.4,at(0,1.7)[2]],.12,.14,drift)
      }
      for(let j=0;j<5;j++){const a=t+((j+.5)/5-.5)*1.9,R=w/2+2.8;kit.at(Math.sin(a)*R,1.9,Math.cos(a)*R,a,()=>kit.solid(0,0,0,R*.4,4.4,.5))}
      banner(kit,w*.33,y+2,d/2+.12,.55,1.4,i%2?navy:plaster(0x8a3550),gold)
      if(i%2===0) logs(kit,w/2+2.2,1,0,4,1.4,drift)
    })
    yield
  }
  // Sturmfänger
  const mz=-20,base=kit.ground(0,mz)
  kit.plant(0,mz,0,()=>{
    const {low}=kit.span(11,11)
    kit.hull.lathe(0,low-.5,0,[[5.6,0],[5.2,1.4-low],[0,1.401-low]],slate,18)
    kit.post(0,(low+.4)/2,0,5.2,1-low)
    steps(kit,0,5,2.4,.9,slate)
    kit.hull.lathe(0,.9,0,[[3.1,0],[2.6,2.4],[1.5,4.4],[.9,5]],slate,14)
    kit.post(0,2.4,0,2.8,3);kit.post(0,9.5,0,.5,14)
    kit.hull.rod([0,5,0],[0,17.5,0],.42,.24,iron,12)
    for(const h of [5,9.6,14.2,17.2]) kit.hull.lathe(0,h,0,[[.4,0],[.66,.06],[.66,.34],[.4,.4]],gold,14)
    // Blitzfänger
    for(let i=0;i<5;i++){const a=i*tau/5;kit.hull.tube([[0,17.3,0],[Math.sin(a)*.9,18,Math.cos(a)*.9],[Math.sin(a)*1.15,19.6,Math.cos(a)*1.15]],t=>.09*(1-t*.8),gold,6)}
    kit.hull.rod([0,17.4,0],[0,21,0],.1,.02,gold,8)
    kit.glow.orb(0,18.5,0,.42,rune(0xc9bcff))
    // Leidener Flaschen am Sockel
    for(let i=0;i<6;i++){
      const a=i*tau/6+.52,x=Math.sin(a)*3.9,z=Math.cos(a)*3.9
      kit.hull.lathe(x,.88,z,[[.5,0],[.54,.16],[.5,.2]],gold,12)
      kit.glow.lathe(x,1.06,z,[[.42,0],[.46,.3],[.42,1],[.2,1.3]],rune(0x8f86ff),12,true)
      kit.hull.lathe(x,2.28,z,[[.24,0],[.26,.2],[.08,.3],[.07,.7]],gold,10)
      kit.trim.orb(x,3.06,z,.15,gold)
      kit.trim.tube([[x,3,z],[x*.7,3.7,z*.7],[x*.24,5,z*.24]],.035,iron,5)
      kit.post(x,1.6,z,.5,1.6)
    }
    kit.hull.box(0,1.95,2.75,1.5,2.2,.5,wood(0x3d4f96))
    kit.hull.box(0,3.15,2.72,1.9,.26,.7,gold)
    star(kit.trim,0,2.2,3.02,.4,gold,4,.3)
  })
  kit.part(0,base+5.6,mz,s=>{
    for(const k of [0,1,2]) s.sheet((u,v)=>{
      const a=v*tau*1.35+k*tau/3,R=.36+u*(2.5-v*.9)
      return [Math.sin(a)*R,v*10.6,Math.cos(a)*R]
    },4,44,(u,v)=>u>.8?gold:k===0?sail:k===1?navy:blend(sky,sail,v*.4))
    for(const h of [.1,3.6,7.1,10.5]) for(let i=0;i<3;i++){const a=h/10.6*tau*1.35+i*tau/3,R=2.8-h*.085;s.rod([0,h,0],[Math.sin(a)*R,h,Math.cos(a)*R],.05,.04,iron,6)}
  },(m,t)=>{m.rotation.y=t*.8+.3*Math.sin(t*.5)})
  for(let i=0;i<6;i++){
    const a=i*tau/6+.26,x=Math.sin(a)*11,z=mz+Math.cos(a)*11,y=kit.ground(x,z)
    kit.trim.tube([[Math.sin(a)*.4,base+15,mz+Math.cos(a)*.4],lerp([Math.sin(a)*.4,base+14.2,mz],[x,y+.4,z],.5),[x,y+.5,z]],.045,rope,5)
    kit.hull.boulder(x,y+.2,z,.7,.7,.7,kit.vary(slate),a,.4)
    kit.post(x,y+.3,z,.6,1)
  }
  yield
  for(const [x,z,h,r,s] of [[-9.6,10.4,4.6,1.3,2.4],[9.8,11.4,5.4,1.5,2],[-10.4,-8.4,5,1.4,2.8],[12.6,-12,6.2,1.7,1.7],[-23,-20,7,2,1.4],[25,12,6.4,1.8,1.6],[-25,15,6,1.7,1.8]] as const) whirl(kit,x,z,h,r,navy,sail,s)
  // Drachen an langen Leinen
  for(const [i,[x,z]] of [[-7,15.5],[7.6,17],[-15,-13]].entries()){
    const y=kit.ground(x,z),c=[plaster(0xd8456a),navy,plaster(0xe8a83a)][i],dx=6+i*2,up=13+i*3
    kit.hull.rod([x,y-.2,z],[x,y+1,z],.14,.12,drift,8)
    kit.trim.lathe(x,y+.7,z,[[.16,0],[.24,.04],[.24,.2],[.16,.24]],rope,10)
    kit.trim.tube(Array.from({length:9},(_,j):Point=>{const t=j/8;return [x+dx*t,y+.85+up*t**1.35,z-4*t]}),.014,rope,3)
    kit.part(x+dx,y+.85+up,z-4,s=>{
      s.quad([0,1.5,0],[-1.1,.3,.18],[0,-1.6,0],[0,.3,-.1],c)
      s.quad([0,1.5,0],[0,.3,-.1],[0,-1.6,0],[1.1,.3,.18],sail)
      s.rod([0,1.5,-.06],[0,-1.6,-.06],.03,.03,drift,5)
      s.rod([-1.1,.3,.14],[1.1,.3,.14],.03,.03,drift,5)
      s.sheet((u,v)=>[(u-.5)*.16+.3*Math.sin(v*9),-1.6-v*3.4,.3*Math.cos(v*7)],1,16,(_,v)=>Math.floor(v*8)%2?gold:c)
    },(m,t)=>{m.rotation.set(.5+.12*Math.sin(t*1.1+i),.4*Math.sin(t*.5+i),.34*Math.sin(t*.8+i*2))})
  }
  yield
  // Segelmacherplatz mit Tau und Haspel
  kit.plant(6.8,-6.2,-.6,()=>{
    for(const s of sides){kit.hull.box(s*.9,.7,0,.18,1.5,.7,drift);kit.solid(s*.9,.7,0,.2,1.5,.7)}
    kit.hull.rod([-1.3,1.1,0],[1.3,1.1,0],.09,.09,iron,8)
    kit.hull.rod([-.75,1.1,0],[.75,1.1,0],.42,.42,rope,14)
    for(const s of sides) kit.hull.rod([s*.75,1.1,0],[s*.84,1.1,0],.62,.62,drift,14)
    for(let i=0;i<4;i++) kit.trim.rod([1.2,1.1,0],[1.2,1.1+Math.cos(i*1.57)*.6,Math.sin(i*1.57)*.6],.035,.035,drift,5)
  })
  kit.resident('pull',28,5.4,null,-5.2,2.3)
  kit.resident('host',29,-2.5,null,-2.6,0)
  kit.resident('gaze',28,2.4,kit.ground(0,mz)+.9,mz+4.6,.4)
  kit.resident('chop',29,-11.6,null,-5.4,-2)
  kit.resident('carry',28,2,null,5.2,0,4.8,1.5)
  kit.resident('child',6,-5.6,null,2.2,0,1.7,1.5)
  kit.resident('child',33,6.4,null,2.4,0,1.5,1.5)
  kit.resident('hang',29,-6.8,null,14.2,0)
  for(const x of [-6.6,-4.2]) pillar(kit,x,13,kit.ground(x,13)+2.5,.08,drift)
  for(let i=0;i<3;i++) banner(kit,-6.1+i*.72,kit.ground(-5.4,13)+2.3,13,.6,1.5,[sail,navy,sky][i],[navy,gold,sail][i])
  brazier(kit,4.2,-4,1)
  fence(kit,[[-26,6],[-27,0],[-26,-6]],drift)
  rubble(kit,0,0,32,18,rock(0x7a7c92),.8)
  for(let i=0;i<5;i++){const a=i*1.3-2.2;column(kit,Math.sin(a)*29,Math.cos(a)*29,.42,kit.between(2.4,4),slate,false)}
}

/* ---------- Tausendlicht: Laternentürme in ewiger Dämmerung ---------- */

/** Schwarzes Torii mit goldenen Beschlägen. */
export function torii(kit:Kit,w:number,h:number,c:Dye,cap:Dye=ink) {
  const y=Math.min(kit.ground(-w/2,0),kit.ground(w/2,0))
  for(const s of sides){
    kit.hull.rod([s*(w/2+h*.035),y-.4,0],[s*w/2,y+h,0],h*.052,h*.042,c,14)
    kit.hull.lathe(s*(w/2+h*.03),y-.3,0,[[h*.09,0],[h*.085,.6],[h*.06,.8]],cap,12)
    kit.trim.lathe(s*w/2,y+h*.7,0,[[h*.047,0],[h*.056,.03],[h*.056,.2],[h*.047,.23]],gold,12)
    kit.post(s*w/2,y+h/2,0,h*.05,h+.4)
  }
  kit.hull.box(0,y+h*.79,0,w*1.16,h*.065,h*.06,c)
  kit.hull.box(0,y+h*.89,0,h*.07,h*.15,h*.05,c)
  for(const [lift,thick,depth,d] of [[0,.07,.09,c],[.07,.06,.12,cap]] as const) kit.hull.sheet((u,v)=>{
    const a=u*2-1,q=v*tau,bend=h*.075*a*a*Math.abs(a)
    return [a*w*.73,y+h+h*lift+h*thick*.5+bend+Math.sin(q)*h*thick*.55,Math.cos(q)*h*depth*.6]
  },14,4,d)
  for(const s of sides) kit.hull.box(s*w*.73,y+h*1.145,0,.08,h*.14,h*.14,gold)
  kit.solid(0,y+h*1.04,0,w*1.46,h*.16,h*.12)
  kit.solid(0,y+h*.79,0,w*1.16,h*.065,h*.06)
}

export const lanterns:Town=function*(kit) {
  const dark=wood(0x3a2a44),wine=wood(0x7a2342),roofing=[tile(0x3d2a5e),tile(0x2a3560),tile(0x5c2750)],night=tile(0x1c1a34)
  const lights=[lamp(0xff9a4a),lamp(0xff6a8a),lamp(0xffc85a),lamp(0xc080ff),lamp(0x7fd0ff)],slab=masonry(0x5a4c68)
  paving(kit,1.2,9,slab,masonry(0x8a4a7a))
  yield
  const tops:Point[]=[]
  for(const [i,deg] of [-34,-68,-102,-138,34,68,102,138].entries()) {
    ring(kit,[deg],16+(i%2)*3.2,()=>{
      const w=kit.between(3.5,4.3),d=kit.between(3.4,4),floors=2+(i*7%3),k=look({wall:i%2?planks(0x4b3856):plaster(0xc9a7b4),post:dark,sill:wine,roof:roofing[i%3],ridge:night,door:wine,glow:paper([0xffa65a,0xffc46a,0xff8a7a][i%3]),stone:slab})
      let y=house(kit,{w,d,h:2.8,front:'wdw',back:'pl',side:'lw',look:k,roof:'none'}).top,s=1
      for(let f=1;f<=floors;f++){
        // Zwischendach, dann das nächste, schmalere Geschoss
        roof(kit,y,{kind:'hip',w:w*s,d:d*s,h:f===floors?2.4:.95,over:.85,lift:.5,roof:k.roof,ridge:night,trim:wine,fine:f===floors,crown:f===floors})
        for(const a of sides) for(const b of sides) lantern(kit,a*(w*s/2+.7),y-.12,b*(d*s/2+.7),.58,lights[(i+f)%5])
        if(f===floors) break
        s*=.86
        kit.at(0,y+.42,0,0,()=>{
          for(const [yaw,a,b] of [[0,w,d],[Math.PI,w,d],[1.5708,d,w],[-1.5708,d,w]] as const) kit.at(Math.sin(yaw)*b*s/2,0,Math.cos(yaw)*b*s/2,yaw,()=>facade(kit,a*s,2.2,f%2?'lwl':'wl',k))
          kit.solid(0,1.1,0,w*s,2.2,d*s)
        })
        y+=2.62
      }
      const p=kit.place(0,y-.2,d*s/2+.9)
      tops.push([p.x-kit.x,p.y-kit.y,p.z-kit.z])
      noren(kit,0,2.75,d/2+.34,1.5,.8,[plaster(0x8a2a5c),plaster(0x3a3f8a),plaster(0xd98a3a)][i%3])
      if(i%2) pot(kit,w*.4,.36,d/2+.3,.9,rock(0x4a6a6a),shell(0xff8ad0))
      else barrel(kit,-w*.42,.36,d/2+.3,.8,wine)
      // Senkrechtes Leuchtschild
      kit.trim.box(w/2+.3,3.1,d/2+.2,.1,2.3,.6,dark)
      kit.glow.box(w/2+.3,3.1,d/2+.2,.14,2,.44,paper([0xff8a5a,0xffd27a,0xd08aff][i%3]))
    })
    yield
  }
  for(const [i,[a,b]] of [[0,4],[1,5],[2,6],[3,7],[0,1],[4,5],[1,2],[5,6]].entries()) {
    const p=tops[a],q=tops[b],y=Math.min(p[1],q[1])
    garland(kit,[p[0],y,p[2]],[q[0],y+.2,q[2]],i<4?1.5:.8,i<4?11:5,i<4?.82:.62,lights)
  }
  yield
  // Laternenturm, fünf offene Geschosse
  const tz=-20,foot=kit.ground(0,tz)
  kit.plant(0,tz,0,()=>{
    const {low}=kit.span(10,10)
    kit.hull.lathe(0,low-.5,0,[[5.6,0],[5.3,1.5-low],[0,1.501-low]],slab,8)
    kit.post(0,(low+.5)/2,0,4.9,1-low)
    steps(kit,0,4.86,2.6,1,slab)
    for(let f=0;f<5;f++){
      const r=3.4-f*.42,y=1+f*3.1,h=2.5
      for(let i=0;i<8;i++){
        const a=(i+.5)*tau/8,b=a+tau/8,x=Math.sin(a)*r,z=Math.cos(a)*r
        kit.hull.rod([x,y,z],[x,y+h,z],.17-.015*f,.15-.015*f,wine,10)
        if(!f) kit.post(x,y+h/2,z,.17,h)
        kit.hull.beam([x,y+h-.1,z],[Math.sin(b)*r,y+h-.1,Math.cos(b)*r],.16,.22,dark)
        if(f&&i%1===0) {
          kit.hull.beam([x,y+.75,z],[Math.sin(b)*r,y+.75,Math.cos(b)*r],.08,.08,wine)
          const m=lerp([x,y+1.5,z],[Math.sin(b)*r,y+1.5,Math.cos(b)*r],.5)
          kit.at(m[0]*.96,m[1],m[2]*.96,(a+b)/2,()=>kit.glow.box(0,.1,0,r*.5,1.5,.06,paper([0xffb25a,0xff8a6a,0xffd27a,0xd89aff,0x9fd0ff][f])))
        }
        lantern(kit,Math.sin(a)*(r+1.1),y+h-.05,Math.cos(a)*(r+1.1),.8-.05*f,lights[(i+f)%5])
      }
      if(f) kit.post(0,y+h/2,0,r,h+.7)
      canopy(kit,0,y+h,0,{r:r+1.6,h:f===4?3.2:1,n:8,turn:.5,roof:roofing[f%2],ridge:night,trim:wine,top:f===4?.07:.62,finial:f===4,lift:.55,fine:f<2})
    }
    kit.hull.lathe(0,1,0,[[.5,0],[.42,.4],[.3,2.4]],dark,10)
    kit.glow.orb(0,17.8,0,.5,rune(0xffd9ff))
  })
  // Karussell unten im Turm
  kit.part(0,foot+3.1,tz,s=>{
    for(let i=0;i<8;i++){
      const a=i*tau/8,x=Math.sin(a)*2.1,z=Math.cos(a)*2.1,h=-.5-(i%2)*.42
      s.lathe(x,h-.8,z,[[.16,0],[.3,.12],[.35,.34],[.3,.6],[.16,.72]],lights[i%5],12,true)
    }
  },(m,t)=>{m.rotation.y=t*.5},true)
  kit.part(0,foot+3.1,tz,s=>{
    hoop(s,2.1,.06,gold,32,Math.PI/2)
    for(let i=0;i<8;i++){const a=i*tau/8,x=Math.sin(a)*2.1,z=Math.cos(a)*2.1;s.rod([0,.1,0],[x,0,z],.035,.03,gold,5);s.rod([x,0,z],[x,-.6-(i%2)*.42,z],.016,.016,ink,4)}
  },(m,t)=>{m.rotation.y=t*.5})
  yield
  // Steigende Himmelslaternen
  kit.part(0,foot+6,-6,s=>{
    for(let i=0;i<16;i++){
      const a=i*2.4,r=5+(i%5)*3.4,y=(i*3.7)%15,q=.7+(i%3)*.18
      s.lathe(Math.sin(a)*r,y,Math.cos(a)*r,[[.26*q,0],[.5*q,.5*q],[.46*q,.95*q],[.2*q,1.2*q],[0,1.25*q]],lights[i%3],10,true)
    }
  },(m,t)=>{m.position.y=1.1*Math.sin(t*.35);m.rotation.y=t*.03},true)
  // Dunkler Teich mit Mondbrücke, Torii-Reihe am Eingang
  pond(kit,-9.6,-11.6,4.2,shell(0x2a2450),rock(0x4a5a7a),shell(0xffb0f0))
  kit.plant(-9.6,-11.6,.7,()=>moonBridge(kit,9.4,1.9,1.5,wine,dark))
  for(let i=0;i<4;i++) kit.plant(0,11.5+i*3,0,()=>{
    torii(kit,4.4-i*.16,4.8-i*.14,i%2?wine:dark,ink)
    for(const s of sides) lantern(kit,s*1.4,kit.ground(0,0)+3.6-i*.1,0,.86,lights[(i+(s>0?1:0))%5])
  })
  walk(kit,[0,9],[0,22.5],2.2,slab,0)
  for(const [x,z] of [[-3.4,10],[3.4,10],[-5.4,-9.6],[5.4,-9.6],[9.4,3.4],[-9.4,3.4]]) stoneLantern(kit,x,z,1.05,slab,lights[2])
  for(let i=0;i<22;i++){
    const a=i*2.4+.4,r=kit.between(20,33),x=Math.sin(a)*r,z=Math.cos(a)*r
    if(Math.abs(x)<3.4&&z>0) continue
    bulb(kit,x,z,kit.between(.5,2.2),kit.between(.2,.6),lights[3+i%2],plaster(0x8a7aa8))
  }
  yield
  // Laternenmacher mit Ständer, Wahrsagerstand
  kit.plant(5.8,-5.4,-.5,()=>{
    table(kit,0,0,0,2.4,1,.82,wine)
    for(const s of sides) {kit.hull.box(s*1.2,1.5,-.4,.12,3,.12,dark);kit.post(s*1.2,1.5,-.4,.12,3)}
    canvas(kit,[-1.5,2.9,-.8],[1.5,2.9,-.8],[1.6,2.4,1.1],[-1.6,2.4,1.1],.12,(u)=>Math.floor(u*6)%2?plaster(0x8a2a5c):plaster(0xe8b45a))
    for(let i=0;i<5;i++) lantern(kit,-1+i*.5,2.5,.85,.5+.1*(i%2),lights[i])
    kit.glow.lathe(.5,.84,.1,[[.1,0],[.24,.1],[.28,.3],[.22,.5],[.1,.56]],lights[1],12,true)
    for(let i=0;i<4;i++) kit.trim.rod([-.8+i*.22,.86,-.2],[-.7+i*.22,.86,.3],.018,.018,pale,4)
  })
  kit.resident('paint',30,6.2,null,-6.2,-.5)
  for(const [x,z,yaw] of [[-5.8,-5.8,.5]]) kit.plant(x,z,yaw,()=>{
    table(kit,0,0,0,1.5,1,.7,dark)
    kit.trim.box(0,.72,0,1.6,.03,1.1,plaster(0x4a2a7a))
    kit.glow.orb(0,.98,0,.22,rune(0xd9a8ff))
    kit.trim.lathe(0,.74,0,[[.2,0],[.16,.1]],gold,12)
    for(const s of sides) kit.trim.lump(s*.5,.82,.1,.05,.1,.05,cream)
    for(const s of sides) kit.trim.box(0,.1,s*1.2,.8,.16,.7,s<0?wine:plaster(0x3a3f8a))
  })
  kit.resident('sit',31,-6.4,null,-6.9,.5)
  kit.resident('host',30,-2.5,null,-2.6,0)
  kit.resident('hang',31,3.8,null,8.6,Math.PI)
  kit.resident('pray',30,0,kit.ground(0,tz)+1,tz+3.9,Math.PI)
  kit.resident('sweep',31,-6.6,null,7.4,1)
  kit.resident('carry',30,2,null,5,0,4.6,1.3)
  kit.resident('courier',3,0,null,16,0,.9,5)
  kit.resident('child',32,-5.8,null,1.8,0,1.5,1.4)
  kit.resident('child',33,6.6,null,.4,0,1.4,1.5)
  cord(kit,[-4,kit.ground(-4,9.4)+3,9.4],[4,kit.ground(4,9.4)+3,9.4],.5,.02,ink)
}

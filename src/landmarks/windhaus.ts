import type * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import { dojoSite } from '../contracts'
import { noise, smooth, tau, type Point } from '../geometry'
import { ground } from '../terrain'
import { Kit, type Built } from './kit'
import { as, blend, flame, home, indoors, masonry, paper, plaster, planks, rock, shade, stuff, surface, tile, wood } from './stuff'
import { banner, bench, bronze, cream, facade, gold, granite, ink, iron, jar, lacquer, lantern, look, noren, pale, pillar, pot, roof, rope, sides, steps, stoneLantern } from './timber'

// Windhaus: Soras Trainingshaus. Alle Maße in Weltkoordinaten, damit andere Module darin aufstellen können.
const {x:cx,z:cz}=dojoSite
export const windhausPlan={
  /** Höhe des Holzbodens über dem Hof. */
  rise:.5,
  gate:{x:cx,z:cz-12.4,width:3.4},
  court:{x0:cx-7,x1:cx+7,z0:cz-11.5,z1:cz-4},
  steps:{x0:cx-2.8,x1:cx+2.8,z0:cz-4,z1:cz-2.8},
  veranda:{x0:cx-7,x1:cx+7,z0:cz-2.8,z1:cz-1},
  hall:{x0:cx-6.4,x1:cx+6.4,z0:cz-.8,z1:cz+8.6,beams:4.4},
  door:{x0:cx-3.2,x1:cx+3.2,z:cz-.9,height:3.2},
  mat:{x0:cx-4,x1:cx+4,z0:cz+1,z1:cz+7},
  /** Freie Wandflächen neben dem Altar, Blick nach Norden. */
  boards:[{x:cx-3.9,z:cz+8.45,width:3.6},{x:cx+3.9,z:cz+8.45,width:3.6}],
  /** Freie Streifen neben Hof und Halle, bleiben ohne Bauten. */
  east:{x0:cx+8,x1:cx+13,z0:cz-12,z1:cz+12},
  west:{x0:cx-13,x1:cx-8,z0:cz-12,z1:cz+12}
} as const
export const hallFloor=()=>ground(cx,cz)+windhausPlan.rise

const slate=tile(0x35596a),ridge=tile(0x1c2f3c),honey=planks(0xb87a44),beam=wood(0x4a2c24),red=wood(0x9f2f20)
const screen=paper(0xfff0d2),sand=plaster(0xd9c19a),flag=masonry(0x8d8a8c)
const style=look({post:beam,wall:cream,sill:beam,roof:slate,ridge,door:red,glow:screen})

/** Drei Windspiralen, das Zeichen des Hauses. In der xy-Ebene, Blick nach +z. */
function windMark(kit:Kit,x:number,y:number,z:number,s:number,c=ink) {
  for(let k=0;k<3;k++){
    const line:Point[]=[]
    for(let i=0;i<=16;i++){
      const t=i/16,a=k*tau/3+t*4.4,r=s*(.06+t*.5)
      line.push([x+Math.sin(a)*r,y+Math.cos(a)*r,z])
    }
    kit.trim.tube(line,t=>s*(.015+.06*Math.sin(Math.PI*Math.min(1,t*1.1))),c,6)
  }
}

function weaponWall(kit:Kit) {
  // Westwand von innen: Übungswaffen aus Holz auf Haken.
  kit.at(-6.28,.5,4,Math.PI/2,()=>{
    kit.hull.box(0,1.75,.04,6.2,2.5,.08,as(shade(beam,1.5),surface.planks))
    for(const y of [.46,3.04]) kit.hull.box(0,y,.08,6.4,.12,.14,beam)
    for(const x of [-3.15,3.15]) kit.hull.box(x,1.75,.08,.14,2.7,.14,beam)
    const blade=(y:number,length:number,curve:number,w:number,c=pale)=>{
      const line=Array.from({length:9},(_,i):Point=>{
        const t=i/8
        return [-2+length*(t-.5),y+curve*4*t*(1-t),.2]
      })
      kit.trim.tube(line,t=>w*(t<.24?1.1:1-t*.35),c,6)
      kit.trim.lathe(-2-length*.26,y+curve*.75,.2,[[0,-.02],[.09,-.02],[.09,.02],[0,.02]],iron,10)
      for(const s of sides) kit.trim.beam([-2+s*length*.3,y-.06,.08],[-2+s*length*.3,y-.03,.28],.05,.05,beam)
    }
    blade(2.72,1.7,.1,.034)
    blade(2.36,1.5,.09,.032,wood(0x6b3a26))
    blade(2,1.28,.07,.032)
    blade(1.6,.82,.05,.03,wood(0x8a4b2c))
    blade(1.3,.82,-.05,.03,wood(0x8a4b2c))
    // Stäbe und Speere stehen im Ständer.
    kit.trim.box(.35,1,.24,1.9,.08,.16,beam)
    kit.trim.box(.35,2.3,.24,1.9,.08,.16,beam)
    for(const [i,top] of [2.86,2.98,2.7,2.92,2.8].entries()){
      const x=-.35+i*.36
      kit.trim.rod([x,.5,.26],[x,top,.24],.027,.025,i%2?wood(0x6b3a26):pale,7)
      if(i===1) kit.trim.lathe(x,top-.05,.24,[[.05,0],[.075,.1],[0,.36]],iron,6)
      if(i===3) kit.trim.lump(x,top,.24,.09,.14,.09,lacquer)
      if(i===4) for(const s of sides) kit.trim.tube([[x,top-.2,.24],[x+s*.12,top-.06,.24],[x+s*.1,top+.12,.24]],.02,iron,5)
    }
    // Bogen, Ketten und zwei Fächer.
    kit.trim.tube(Array.from({length:13},(_,i):Point=>{const t=i/12;return [1.72+.34*Math.sin(Math.PI*t)-.1*Math.sin(tau*2*t),.62+t*2.2,.2]}),t=>.024*(1.2-Math.abs(t-.5)),wood(0x3c2019),6)
    kit.trim.tube([[1.72,.64,.2],[1.72,2.8,.2]],.005,pale,4)
    for(let i=0;i<9;i++) kit.trim.lump(2.35+Math.sin(i*.8)*.1,2.75-i*.12,.18,.035,.06,.025,iron,i)
    for(const y of [1.1,1.95]) for(let i=-3;i<=3;i++){
      const a=i*.24,b=a+.24,r=.44
      kit.trim.tri([2.6,y-.2,.16],[2.6+Math.sin(b)*r,y-.2+Math.cos(b)*r,.2],[2.6+Math.sin(a)*r,y-.2+Math.cos(a)*r,.16],i%2?lacquer:cream)
    }
  })
}

function altar(kit:Kit) {
  // Nische in der Südwand mit Windrolle, Kerzen und altem Bonsai.
  kit.at(0,.5,8.5,Math.PI,()=>{
    for(const s of sides) kit.hull.box(s*1.5,2.1,.1,.2,4.2,.34,wood(0x6e3a26))
    kit.hull.box(0,3.5,.1,3.2,.2,.34,wood(0x6e3a26))
    kit.hull.box(0,3.9,.05,2.8,.6,.1,cream)
    kit.hull.box(0,.2,.5,3.1,.4,1.2,as(beam,surface.planks))
    kit.hull.box(0,.42,.5,3.2,.06,1.3,red)
    kit.solid(0,.2,.5,3.1,.44,1.2)
    kit.hull.box(0,2,.02,2.8,3,.06,plaster(0xb9a27c))
    kit.hull.box(0,2.15,.07,1.06,2.1,.02,plaster(0xfbf2dc))
    for(const s of sides) kit.hull.box(s*.56,2.15,.075,.07,2.1,.03,lacquer)
    for(const y of [1.06,3.24]) kit.trim.rod([-.68,y,.1],[.68,y,.1],.045,.045,ink,8)
    windMark(kit,0,2.3,.11,.72)
    kit.trim.box(.3,1.35,.085,.16,.16,.02,lacquer)
    pot(kit,-1,.45,.5,.95,rock(0x3f6b3c))
    kit.trim.lathe(0,.45,.6,[[.16,0],[.2,.05],[.14,.12],[.22,.26],[.18,.28]],bronze,12)
    kit.trim.rod([0,.68,.6],[.02,1,.6],.008,.006,rope,4)
    kit.glow.lump(.02,1.01,.6,.015,.02,.015,flame(0xff8a3a))
    for(const x of [.75,1.1]){
      kit.trim.rod([x,.45,.55],[x,.75+x*.1,.55],.035,.03,plaster(0xf7e6c8),8)
      kit.glow.lump(x,.83+x*.1,.55,.026,.07,.026,flame(0xffb24a))
    }
  })
}

function hall(kit:Kit) {
  const w=13,d=9.6,mid=3.9,top=5.02
  // Boden: breite, blank gelaufene Dielen. Darstellung und Kollision haben dieselben Maße.
  kit.hull.box(0,.44,mid,w,.12,d,honey)
  kit.hull.box(0,.43,-1.85,14,.14,1.9,shade(honey,.84))
  kit.solid(0,.1,2.95,14,.8,11.7)
  for(let i=0;i<4;i++) for(let j=0;j<6;j++){
    const x=-3+i*2,z=1.5+j,along=(i+j)%2===0
    kit.hull.box(x,.505,z,1.97,.03,.97,kit.vary(wood(along?0xc3b46f:0xb5a866),.08))
    for(const s of sides) kit.trim.box(x,.512,z+s*.46,1.97,.03,.05,wood(0x2d4a3c))
  }
  // Wände. Nordseite offen, dort laufen die Schiebetüren hintereinander.
  for(const s of sides) {
    kit.at(s*4.86,.5,-.9,Math.PI,()=>facade(kit,3.28,4.5,'ww',style))
    kit.solid(s*4.86,2.7,-.9,3.4,4.5,.26)
    for(const [k,z] of [[0,-.72],[1,-.6]]) {
      const x=s*(3.9+k*.3)
      kit.glow.box(x,2.4,z,1.5,2.6,.04,screen)
      kit.hull.box(x,.86,z,1.56,.6,.06,red)
      for(const e of sides) kit.trim.box(x+e*.76,2.1,z,.07,3.2,.07,beam)
    }
  }
  kit.hull.box(0,4.28,-.9,6.6,1.16,.14,cream)
  kit.hull.box(0,3.76,-.9,6.9,.26,.34,beam)
  kit.hull.box(0,4.88,-.9,13.2,.28,.34,beam)
  kit.solid(0,4.35,-.9,6.6,1.3,.3)
  kit.at(0,.5,8.7,0,()=>facade(kit,w,4.5,'ppbppbpp',{...style,wall:cream}))
  kit.hull.box(0,1.06,8.58,w,1.1,.06,as(shade(beam,1.7),surface.planks))
  kit.solid(0,2.7,8.7,w,4.5,.26)
  kit.at(-6.5,.5,mid,-Math.PI/2,()=>facade(kit,d,4.5,'ppppp',style))
  kit.solid(-6.5,2.7,mid,.26,4.5,d)
  kit.at(6.5,.5,mid,Math.PI/2,()=>facade(kit,d,4.5,'wwwww',style))
  kit.solid(6.5,2.7,mid,.26,4.5,d)
  // Sichtbares Dachwerk: gebogene Binder, Streben, Pfetten.
  for(const z of [1.2,3.9,6.6]){
    kit.hull.tube(Array.from({length:11},(_,i):Point=>{const t=i/10;return [-6.4+12.8*t,4.86+.34*Math.sin(Math.PI*t),z]}),t=>.17+.07*Math.sin(Math.PI*t),beam,9)
    for(const x of [-2.6,0,2.6]){
      const h=z!==3.9?(x?5.6:6):x?6.5:7.7
      kit.hull.rod([x,5,z],[x,h,z],.11,.1,beam,8)
      kit.trim.box(x,5.16,z,.42,.2,.36,shade(beam,1.3))
    }
    if(z===3.9) kit.hull.beam([-3.1,6.4,z],[3.1,6.4,z],.16,.22,beam)
    for(const s of sides) kit.trim.beam([s*6.3,4.4,z],[s*5.4,4.95,z],.14,.16,beam)
  }
  for(const s of sides) kit.hull.box(0,6.55,mid+s*1.9,12.6,.18,.16,beam)
  for(const x of [-3.2,3.2]) for(const z of [2.5,5.3]) {
    kit.trim.rod([x,5.1,z],[x,4.62,z],.012,.012,ink,4)
    lantern(kit,x,4.64,z,.95)
  }
  weaponWall(kit)
  altar(kit)
  // Trommel am Westende der Veranda.
  kit.at(-6,.5,-1.9,Math.PI/4+Math.PI/2,()=>{
    for(const s of sides) kit.trim.tube([[s*.5,0,-.3],[s*.42,.5,0],[s*.5,0,.3]],.06,red,7)
    kit.at(0,1.02,0,0,()=>{
      kit.hull.lathe(0,-.46,0,[[.46,0],[.6,.22],[.64,.46],[.6,.7],[.46,.92]],wood(0x7a2c1e),20,true)
      for(const h of [-.46,.46]) kit.hull.lathe(0,h,0,h<0?[[.46,0],[0,-.005]]:[[.46,0],[0,.005]],plaster(0xf2e0bd),20)
      for(const h of [-.4,.4]) for(let i=0;i<18;i++) kit.trim.lump(Math.sin(i*tau/18)*.5,h,Math.cos(i*tau/18)*.5,.022,.022,.022,gold)
    },Math.PI/2)
    kit.post(0,.7,0,.55,1.4)
  })
  // Teeplatz am Ostende.
  kit.at(6.1,.5,-1.9,0,()=>{
    kit.trim.box(0,.17,0,.7,.06,.62,as(red,surface.planks))
    for(const s of sides) kit.trim.box(s*.28,.08,0,.06,.16,.5,red)
    kit.trim.lathe(.04,.2,.05,[[.07,0],[.13,.07],[.1,.17],[0,.2]],iron,12,true)
    for(const x of [-.22,.24]) kit.trim.lathe(x,.2,-.16,[[.03,0],[.05,.07],[.04,.06]],plaster(0x9fc7b4),8)
    for(const z of [-.62,.66]) kit.trim.box(0,.04,z,.5,.08,.46,wood(0x35527a))
  })
  return top
}

function outside(kit:Kit,top:number) {
  const floor=kit.ground.bind(kit)
  kit.at(0,0,3.9,0,()=>roof(kit,top,{kind:'irimoya',w:13.2,d:9.8,h:3.7,over:1.5,lift:.62,roof:slate,ridge,trim:beam,gable:cream}))
  // Geschwungener Vorgiebel über der Treppe, läuft in das große Dach hinein.
  const crest=(x:number)=>3.98+1.35*Math.exp(-((x/1.35)**2))+.16*Math.abs(x/3.6)**3
  kit.firm(()=>kit.hull.sheet((u,v)=>[(u*2-1)*3.9,crest((u*2-1)*3.9),-4.75+v*3.6],20,4,slate,{up:true,turn:true}))
  kit.hull.sheet((u,v)=>[(u*2-1)*3.85,crest((u*2-1)*3.85)-.18,-4.7+v*3.5],20,2,as(shade(beam,1.6),surface.planks),{flip:true})
  for(const [z,r,c] of [[-4.76,.12,beam],[-4.8,.06,gold]] as const)
    kit.hull.tube(Array.from({length:25},(_,i):Point=>{const x=-3.95+7.9*i/24;return [x,crest(x)-(r>.1?.1:.02),z]}),r,c,7)
  for(let i=0;i<9;i++) kit.trim.lump(Math.sin(i*tau/9)*.2,4.82+Math.cos(i*tau/9)*.2,-4.84,.08,.08,.04,gold)
  kit.hull.beam([-3.6,3.86,-3.95],[3.6,3.86,-3.95],.24,.32,beam)
  kit.trim.box(0,4.2,-4,1.7,.62,.1,ink)
  kit.trim.box(0,4.2,-4.05,1.56,.48,.04,wood(0xd9b36a))
  kit.at(0,4.2,-4.1,Math.PI,()=>windMark(kit,0,0,0,.36))
  for(const s of sides){
    pillar(kit,s*3.3,-3.95,3.9,.17,red)
    lantern(kit,s*2.5,3.66,-3.95,1.15)
    pillar(kit,s*6.75,-2.62,4.55,.14,red)
    kit.trim.beam([s*3.3,4.3,-2.62],[s*7.1,4.3,-2.62],.16,.22,beam)
    banner(kit,s*5.05,4.1,-2.75,.82,2.5,wood(0x2a5d74),cream)
  }
  kit.at(0,0,-2.8,Math.PI,()=>steps(kit,0,0,5.6,.5,granite,.4))
  // Hof: festgetretener Sand, Plattenweg vom Tor zur Treppe.
  kit.hull.sheet((u,v)=>{
    const x=(u*2-1)*7.3,z=-12.2+v*9.3
    return [x,floor(x,z)+.035,z]
  },16,10,(u,v)=>blend(sand,shade(sand,.78),smooth(noise(u*9+3,v*7),.3,.8)),{up:true})
  for(let i=0;i<15;i++){
    const z=-12.6+i*.6,x=.34*Math.sin(i*1.9),k=kit.between(1.1,1.7)
    kit.at(x,floor(x,z)+.04,z,kit.between(-.14,.14),()=>kit.hull.box(0,0,0,k,.07,.52,kit.vary(flag,.18)))
  }
  // Mauer mit Ziegelkrone. Seitentore öffnen zu den freien Streifen.
  const wall=(a:[number,number],b:[number,number])=>{
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(length/2.2)),yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,l=length/n
      kit.at(x,floor(x,z),z,yaw,()=>{
        kit.hull.box(0,.1,0,.46,.9,l,granite)
        kit.hull.box(0,1.12,0,.3,1.2,l,cream)
        kit.hull.box(0,1.72,0,.4,.12,l,beam)
        for(const s of sides) kit.hull.sheet((u,v)=>[s*(.5-.5*v),1.74+.3*v,(u-.5)*(l+.02)],2,2,slate,{up:true,along:2})
        kit.hull.tube([[0,2.07,-l/2],[0,2.07,l/2]],.085,ridge,7)
        kit.solid(0,.85,0,.36,2.4,l)
      })
    }
    for(const [x,z] of [a,b]) kit.at(x,floor(x,z),z,0,()=>{
      kit.hull.box(0,.95,0,.36,2.2,.36,beam)
      kit.hull.box(0,2.14,0,.62,.12,.62,ridge)
      kit.trim.lump(0,2.3,0,.13,.16,.13,ridge)
      kit.solid(0,.95,0,.36,2.4,.36)
    })
  }
  for(const s of sides){
    wall([s*2.4,-12.4],[s*7.5,-12.4])
    wall([s*7.5,-12.4],[s*7.5,-8.9])
    wall([s*7.5,-6.1],[s*7.5,-2.9])
  }
  // Tor
  kit.at(0,floor(0,-12.4),-12.4,0,()=>{
    for(const s of sides){
      kit.hull.box(s*1.95,1.7,0,.34,3.8,.34,red)
      kit.hull.box(s*1.95,1.5,.95,.22,3.2,.22,red)
      kit.hull.lathe(s*1.95,-.3,0,[[.36,0],[.34,.42],[.26,.5]],granite,10)
      kit.solid(s*1.95,1.7,.4,.36,3.8,1.4)
      for(const y of [.9,2.6]) kit.hull.box(s*1.95,y,.5,.14,.18,1.1,beam)
      // Flügel stehen nach innen offen.
      kit.hull.box(s*1.72,1.36,.98,.09,2.6,1.5,as(shade(red,.86),surface.planks))
      for(const y of [.5,1.36,2.2]) kit.trim.box(s*1.66,y,.98,.05,.12,1.5,iron)
      for(let i=0;i<4;i++) for(const y of [.5,2.2]) kit.trim.lump(s*1.62,y,.45+i*.34,.035,.05,.05,gold)
      lantern(kit,s*1.5,2.85,-.6,.9)
    }
    kit.hull.box(0,3.42,0,5.2,.34,.4,red)
    kit.hull.box(0,2.92,0,4.2,.24,.24,beam)
    kit.trim.box(0,3.18,-.24,1.3,.5,.08,wood(0xd9b36a))
    kit.at(0,3.18,-.3,Math.PI,()=>windMark(kit,0,0,0,.3))
    kit.solid(0,3.35,0,5.2,.7,.5)
    kit.at(0,0,0,0,()=>roof(kit,3.62,{kind:'gable',w:4.5,d:1.9,h:1.05,over:.7,lift:.3,roof:slate,ridge,trim:beam,gable:red}))
    kit.hull.box(0,.02,0,3.6,.12,.6,granite)
  })
  noren(kit,0,3.54,-.74,6.2,.5,wood(0x2a5d74),7)
  // Nur die beiden vorderen Hofecken sind bepflanzt.
  stoneLantern(kit,-2.9,-11.5,.92)
  stoneLantern(kit,2.9,-11.5,.92)
  kit.plant(-6.35,-11.25,0,()=>{
    const bark=wood(0x5d3b2c)
    const trunk:Point[]=[[0,-.3,0],[.1,.5,.1],[-.22,1.1,.16],[.16,1.8,0],[.02,2.5,-.06],[.2,3.1,.04]]
    kit.hull.tube(trunk,t=>.19*(1-t*.72),bark,8)
    for(const [i,a,r] of [[2,-2.3,.7],[3,.9,.86],[4,-1.1,.62],[4,2.4,.6],[5,.2,.05]]) {
      const [x,y,z]=trunk[i],u=x+Math.sin(a)*r,v=z+Math.cos(a)*r
      kit.hull.tube([[x,y,z],[(x+u)/2,y+.14,(z+v)/2],[u,y+.1,v]],t=>.07*(1-t*.5),bark,6)
      for(let j=0;j<3;j++) kit.hull.boulder(u+Math.sin(a+j*2.1)*.28,y+.24+(j?0:.1),v+Math.cos(a+j*2.1)*.28,.44,.2,.42,kit.vary(rock(0x2f5d39),.16),j,.75)
    }
    kit.post(0,1,0,.22,2.4)
    for(let i=0;i<4;i++) kit.trim.boulder(Math.sin(i*1.7)*.5,0,Math.cos(i*1.7)*.5,.28,.2,.24,kit.vary(rock(0x6f7178)),i)
  })
  kit.plant(6.4,-11.35,0,()=>{
    kit.hull.boulder(0,.2,0,.62,.5,.55,rock(0x6b6d74),1,.35)
    kit.hull.lathe(0,.52,0,[[.4,0],[.42,.16],[.34,.16],[.3,.06],[0,.05]],granite,14)
    kit.hull.lathe(0,.62,0,[[0,0],[.33,0]],plaster(0x3f7f8f),14)
    kit.trim.rod([.55,0,.2],[.5,1.15,.16],.05,.05,wood(0x7f9a4c),8)
    kit.trim.rod([.56,1.05,.18],[.06,.86,.03],.035,.03,wood(0x8fae58),8)
    kit.trim.rod([-.3,.72,-.3],[.2,.72,.36],.014,.014,pale,5)
    kit.trim.lathe(.24,.68,.4,[[.06,0],[.07,.1]],pale,8)
    kit.post(0,.4,0,.55,.9)
  })
  bench(kit,-5.2,-12.95,1.7,Math.PI,pale,lacquer)
  jar(kit,6.9,.5,-2.45,.8,iron)
}

export function windhaus(scene:T.Scene,world:R.World|null,land=ground):Built {
  const inner=new Kit(cx,cz,land,71),outer=new Kit(cx,cz,land,72)
  const top=hall(inner)
  outside(outer,top)
  const parts=[inner.raise(scene,world,stuff(indoors),{far:420,near:95}),outer.raise(scene,world,stuff(home),{far:560,near:130})]
  return {people:[],update(t,d){for(const p of parts) p.update(t,d)},dispose(){for(const p of parts) p.dispose()}}
}

import * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import { speakers, type Cinema } from '../cinema'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { walk } from '../landmarks/commons'
import { Kit } from '../landmarks/kit'
import { as, blend, home, masonry, paper, planks, rock, shade, shell, stuff, surface, tile, wood } from '../landmarks/stuff'
import { banner, bench, cream, crate, facade, gold, jar, lantern, look, noren, pennants, pot, roof, sides, steps, stoneLantern } from '../landmarks/timber'
import { ground } from '../terrain'
import { Body, type Act } from './body'
import type { Pixels } from './pixels'
import { shopSite } from './site'
import { dims, px, type Troupe } from './skin'
import type { Rotors } from './swarm'
import type { Talk } from './touch'

// Meister Terras Laden im Blütenpass. Vorn offen wie ein Marktstand: links die Auslage in Stufen, rechts die Theke.
// Verkauft wird noch nichts. Wenn es so weit ist, beginnt der Verkauf in `chat`, und `wares` nennt, wer im Regal sitzt.

const {x:sx,z:sz,yaw,w,d}=shopSite,tall=3.05
const clay=wood(0xcf6c4b),dark=wood(0x4a2620),black=wood(0x120b0b),wine=wood(0x8f2c22)
const style=look({post:dark,wall:cream,sill:wood(0x7a4029),roof:tile(0x9c452e),ridge:tile(0x4b2620),stone:masonry(0x8b847f),door:wine,glow:paper(0xffdca0)})

/** Wer in der Auslage sitzt: Platz auf den Stufen und was er dort treibt. */
const wares:{x:number,y:number,z:number,act:Act|null,scale:number,rotor?:boolean}[]=[
  {x:-2.35,y:.5,z:1.62,act:'sitzen',scale:.4},{x:-1.35,y:.5,z:1.62,act:null,scale:.42},
  {x:-2.45,y:.92,z:1,act:'schlafen',scale:.38},{x:-1.25,y:.92,z:1,act:'wippen',scale:.36},
  {x:-1.85,y:1.34,z:.38,act:null,scale:.4,rotor:true}
]

/** Clawds Umriss aus Klötzen, `u` ist ein Pixel. Unterkante der Beine bei y 0. */
function emblem(kit:Kit,u:number,deep=1.5,c=clay) {
  const q=(x:number,y:number,w:number,h:number,z:number,d:number,dye=c)=>kit.hull.box(x*u,(y+h/2)*u,z*u,w*u,h*u,d*u,dye)
  q(0,1,6,4,0,deep)
  for(const s of sides) {
    q(s*3.5,2.4,1,1,0,deep*.8)
    for(const x of [2.7,1.2]) q(s*x,0,.6,1.05,0,deep*.7)
    q(s*1.75,3,.55,1.05,deep/2,.12,black)
  }
}

function building() {
  const kit=new Kit(sx,sz,ground,816)
  let level=0
  kit.plant(0,0,yaw,()=>{
    const {low,high}=kit.span(w+.8,d+.8),y=level=Math.max(0,high)+.2
    kit.hull.box(0,(low-.6+y)/2,0,w+.7,y-low+.6,d+.7,style.stone,.97)
    kit.hull.box(0,y-.04,0,w+.8,.1,d+.8,shade(style.stone,1.15))
    kit.solid(0,(low-.6+y)/2,0,w+.8,y-low+.62,d+.8)
    steps(kit,0,d/2+.4,2.6,y,style.stone)
    kit.at(0,y,0,0,()=>{
      kit.hull.box(0,.025,0,w,.05,d,planks(0xb0713f))
      kit.at(0,0,-d/2+.1,Math.PI,()=>facade(kit,w,tall,'pwrwp',style))
      kit.solid(0,tall/2,-d/2+.1,w,tall,.24)
      for(const s of sides) {
        kit.at(s*(w/2-.1),0,0,s*Math.PI/2,()=>facade(kit,d-.2,tall,'pwp',style))
        kit.solid(s*(w/2-.1),tall/2,0,.24,tall,d)
      }
      kit.at(0,0,d/2-.1,0,()=>facade(kit,w,tall,'ooo',style))
      roof(kit,tall,{kind:'irimoya',w:w+.1,d:d+.1,h:1.9,over:.95,lift:.42,roof:style.roof,ridge:style.ridge,trim:style.sill,gable:cream})

      // Auslage: drei Stufen mit rotem Tuch und Kissen.
      for(const [z,h] of [[1.62,.42],[1,.84],[.38,1.26]]) {
        kit.hull.box(-1.85,h/2,z,2.1,h,.62,as(wine,surface.planks))
        kit.hull.box(-1.85,h+.012,z,2.16,.04,.66,shade(wine,1.25))
        kit.trim.box(-1.85,h-.03,z+.335,2.16,.07,.02,wood(0xd9a860))
      }
      kit.solid(-1.85,.6,1,2.15,1.3,1.9)
      wares.forEach((o,i)=>kit.trim.lump(o.x,o.y-.04,o.z,.27,.055,.24,shell([0x3f7f8a,0xe8b04a,0x7a5a9a,0x4f8a58,0xd9566a][i])))
      // Theke mit Platte und eingelegtem Wappen.
      kit.hull.box(1.72,.44,.75,2.05,.88,.56,as(shade(dark,1.7),surface.planks))
      kit.hull.box(1.72,.91,.75,2.2,.07,.7,planks(0xc98a52))
      kit.solid(1.72,.47,.75,2.15,.95,.66)
      kit.at(1.72,.22,1.045,0,()=>emblem(kit,.085,.5))
      crate(kit,1.72,.05,-.12,.74,wood(0xc99a68))
      jar(kit,2.5,.95,.78,.42,shell(0x3f7f8a))
      pot(kit,.86,.95,.72,.34,rock(0x4f8a48),shell(0xffb3c4))
      // Rückwand: Regale mit Kram, den Clawds mögen.
      for(const h of [1.0,1.62]) {
        kit.hull.box(.6,h,-1.92,4.3,.05,.42,planks(0x8a5534))
        for(const x of [-1.4,.6,2.6]) kit.trim.box(x,h-.12,-1.95,.05,.2,.3,dark)
        for(let i=0;i<9;i++) {
          const x=-1.3+i*.47,tone=[0xd97757,0x3f7f8a,0xe8b04a,0xf0dfc0,0x7a5a9a][(i*2+Math.round(h*3))%5]
          if((i+Math.round(h*2))%3===0) jar(kit,x,h+.025,-1.92,.34,shell(tone))
          else if(i%3===1) kit.at(x,h+.025,-1.92,kit.between(-.3,.3),()=>emblem(kit,.042,3.4,wood(tone)))
          else {const s=kit.between(.17,.26);kit.at(x,h+.025+s/2,-1.92,kit.between(-.3,.3),()=>{kit.trim.box(0,0,0,s,s,s,kit.vary(wood(tone)));kit.trim.box(0,0,0,s*1.04,s*.16,s*1.04,cream)})}
        }
      }
      lantern(kit,-.2,tall-.1,.2,.7);lantern(kit,1.8,tall-.1,-.7,.62)

      // Schauseite: kurzer Vorhang, Laternen, Fahnen und oben das große Wappen.
      noren(kit,0,tall-.28,d/2+.12,w-.5,.52,wood(0xc7603f),7)
      for(const s of sides) {
        lantern(kit,s*2.55,tall-.05,d/2+.62,.95)
        banner(kit,s*(w/2+.42),tall-.2,d/2+.2,.62,2.05,wood(0xc7603f),cream)
      }
      kit.at(0,tall+.42,d/2+.98,0,()=>{
        kit.hull.box(0,-.06,-.1,2.5,.12,.34,dark)
        emblem(kit,.25,1.6)
        for(const s of sides) kit.trim.beam([s*.9,.1,-.1],[s*.9,.35,-1],.07,.07,dark)
      })
    })
    // Hof: Plattenweg zum Windhausweg, Bank, Blumen und ein Wimpelband.
    walk(kit,[0,d/2+1.1],[0,6.6],1.5,blend(masonry(0xa39a90),masonry(0xd97757),.12),.3)
    bench(kit,-2.5,d/2+1.5,1.5,0,wood(0xc99a68),wine)
    for(const s of sides) {
      stoneLantern(kit,s*2.5,5.7,.66)
      kit.post(s*3.35,1.8,5.4,.08,4)
      kit.plant(s*3.35,5.4,0,()=>{kit.hull.rod([0,-.3,0],[0,3.9,0],.06,.045,dark,8);kit.trim.lump(0,3.95,0,.09,.09,.09,gold)})
    }
    pot(kit,2.3,kit.ground(2.3,d/2+1),d/2+1,.95,rock(0x3f7a45),shell(0xff9db4),shell(0xb8553a))
    pot(kit,3,kit.ground(3,d/2+1.4),d/2+1.4,.7,rock(0x4f8a48),shell(0xffd27a),shell(0x3f7f8a))
    pennants(kit,[-3.35,kit.ground(-3.35,5.4)+3.85,5.4],[3.35,kit.ground(3.35,5.4)+3.85,5.4],.35,[clay,cream,wood(0x3f7f8a),wood(0xe8b04a)],.3)
  })
  return {kit,level}
}

/** Meister Terras Kleidung: Schürze, Stirnband und runde Brille. Sitzt auf dem Körper und staucht sich mit. */
function clothes() {
  const g=new T.Group(),cloth=new T.MeshLambertNodeMaterial({color:0x2c4a66}),white=new T.MeshLambertNodeMaterial({color:0xf3e6cf}),brass=new T.MeshPhongNodeMaterial({color:0xd8a24a,specular:0xffe0a0,shininess:60})
  const add=(geometry:T.BufferGeometry,m:T.Material,x:number,y:number,z:number)=>{const mesh=new T.Mesh(geometry,m);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);return mesh}
  const e=.012
  add(new RoundedBoxGeometry(3.9*px,1.35*px,.02,2,.008),cloth,0,.62*px,dims.d/2+e)
  add(new RoundedBoxGeometry(dims.w+2*e,.2*px,dims.d+2*e,2,.008),white,0,1.28*px,0)
  add(new RoundedBoxGeometry(1.1*px,.55*px,.012,2,.004),white,0,.62*px,dims.d/2+e+.012)
  add(new RoundedBoxGeometry(dims.w+2.4*e,.42*px,dims.d+2.4*e,2,.012),white,0,3.62*px,0)
  add(new RoundedBoxGeometry(.6*px,.5*px,.05,2,.012),cloth,1.2*px,3.62*px,dims.d/2+2*e)
  for(const s of sides) add(new T.TorusGeometry(.68*px,.0085,8,28),brass,s*1.75*px,2.46*px,dims.d/2+.022)
  add(new T.CylinderGeometry(.006,.006,2.16*px,6).rotateZ(Math.PI/2),brass,0,2.55*px,dims.d/2+.022)
  g.matrixAutoUpdate=false
  return g
}

const lines=[
  ['Du schon wieder! Das freut die Kleinen. Mich auch.','Es dauert nicht mehr lange, dann geht es hier richtig los.'],
  ['Der Oben auf dem Regal übt das Fliegen. Bisher übt er vor allem das Landen.','Bald ist es so weit. Komm ruhig wieder vorbei!'],
  ['Streichle ruhig die Clawds draußen im Dorf. Wer nett zu ihnen ist, den vergessen sie nicht.','Und der Laden? Bald, versprochen.']
]

export function shop(scene:T.Scene,world:R.World,pixels:Pixels,cinema:()=>Cinema) {
  const {kit,level}=building(),built=kit.raise(scene,world,stuff(home),{far:420,near:95})
  const base=kit.y+level,c=Math.cos(yaw),s=Math.sin(yaw)
  const spot=(x:number,z:number)=>({x:sx+x*c+z*s,z:sz-x*s+z*c})
  const stand=(x:number,y:number,z:number,scale:number,seed:number)=>{
    const p=spot(x,z),b=new Body({ground:()=>base+y,free:()=>true},pixels)
    b.seed=seed;b.scale=scale;b.tone=.95+seed*.1;b.put(p.x,base+y,p.z,yaw);b.presence=1
    return b
  }
  const small=wares.map((o,i)=>{const b=stand(o.x,o.y,o.z,o.scale,(i*.37+.1)%1);b.do(o.act);return {b,o,next:3+i*2.3}})
  const master=stand(1.72,.79,-.12,1.12,.42),dress=clothes()
  scene.add(dress)
  speakers.terra={name:'Meister Terra',tone:'#ff9f7a',pitch:285}
  let visits=0,seen=false,angle=0,power=0,test=6
  function chat() {
    const first=!visits,extra=lines[(visits++-1+lines.length)%lines.length]
    cinema().play(function*(c) {
      master.do('winken',1.4);master.feel('freude',4);master.say('hallo')
      if(first) {
        yield* c.say('terra','Willkommen, willkommen! Ich bin Meister Terra, und das hier wird der erste Clawd-Laden im ganzen Tal.',{still:true})
        yield* c.say('nami','Die in der Auslage … der eine hat mir gerade gewinkt.',{still:true})
        master.feel('stolz',6);master.say('stolz')
        yield* c.say('terra','Das üben sie den ganzen Tag. Winken, stillsitzen, nicht vom Regal fallen. Zwei von dreien klappen schon.',{still:true})
        master.feel('ruhig');master.do('nicken')
        yield* c.say('terra','Bald geht es los! Bis dahin schau sie dir an, solange du magst.',{still:true})
      } else for(const text of extra) yield* c.say('terra',text,{still:true})
      master.do('jubeln',1.4);master.feel('freude',3)
    })
  }
  const front=spot(1.3,2.1),talks:Talk[]=[{x:front.x,z:front.z,reach:2,text:'Mit Meister Terra sprechen',use:chat}]
  const face=new T.Vector3()
  return {talks,
    update(dt:number,t:number,hero:T.Vector3,crew:Troupe,props:Rotors) {
      const far=Math.hypot(hero.x-sx,hero.z-sz)
      built.update(t,far)
      dress.visible=far<70
      if(far>70) return
      face.set(hero.x,hero.y+1.3,hero.z)
      const near=far<7.5
      // Kundschaft! Einer nach dem anderen meldet sich.
      if(near && !seen) {master.do('winken',1.6);master.feel('freude',3);master.say('hallo');small.forEach((k,i)=>{k.next=.4+i*.35})}
      seen=near || far<11 && seen
      for(const k of small) {
        k.b.look=near?face:null
        if((k.next-=dt)<0) {
          k.next=5+Math.random()*9
          if(k.o.act==='schlafen') {if(near && Math.random()<.4) {k.b.do('strecken',2);k.b.say('gaehn',.4)} else k.b.do('schlafen')}
          else if(near) {
            const u=Math.random()
            if(u<.4) {k.b.do('winken',1.3);k.b.say('hallo',.35)} else if(u<.6) {k.b.leap(.2);k.b.feel('freude',2)} else if(u<.75) {k.b.do('tanzen',3.6);k.b.show('note',1)} else {k.b.feel('neugier',2);k.b.do(k.o.act)}
          } else k.b.do(k.o.act ?? (Math.random()<.5?'umsehen':'kratzen'),k.o.act?Infinity:2.4)
        }
        k.b.update(dt,t);crew.add(k.b)
        if(k.o.rotor) {
          // Probelauf: Der Rotor dreht hoch, er hebt ab, und das war es auch schon wieder.
          if((test-=dt)<0) {test=9+Math.random()*8;k.b.leap(.5,0,0);k.b.feel('stolz',2.5)}
          power+=((k.b.grounded?0:30)-power)*(1-Math.exp(-dt*(k.b.grounded?1.2:9)));angle+=power*dt
          props.add(k.b,angle,power)
        }
      }
      master.look=near?face:null
      if(!master.act && Math.random()<dt*.12) master.do(Math.random()<.5?'umsehen':'nicken',2.2)
      master.update(dt,t);crew.add(master)
      dress.matrix.copy(master.matrix);dress.matrixWorldNeedsUpdate=true
    }}
}

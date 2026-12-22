import type { Vector3 } from 'three/webgpu'
import { biome, sanctuary, waterAt } from '../biomes'
import { dojoSite } from '../contracts'
import { clamp, mix, noise, random, tau } from '../geometry'
import { hamlets } from '../hamlets'
import { blocked } from '../streaming'
import { avenue, cottages, floor, goldfield } from '../terrain'
import { Beast, damp, turnTo, type Kind, type Mood } from './kinds'
import { roster } from './roster'

// Jede Weltzelle hat höchstens eine Gruppe. Art, Ort und Größe hängen nur an der Zelle, also stehen beim
// Wiederkommen dieselben Tiere an derselben Stelle. Dazu kommen die festen Gruppen der Dörfer.
const cell=58,sight=104,near=46,forget=130
/** Höchstens so viele Tiere zugleich. */
export const most=matchMedia('(pointer:coarse)').matches?16:26

/** Laute und Tritte gehen an den Klang; er hängt sich hier ein. */
export type Call='alarm'|'idle'|'pet'|'pain'
export const ears={call:(_c:Creature,_what:Call):void=>{},step:(_c:Creature):void=>{}}

/** Kein wildes Tier im Blütenpass, am Windhaus, in Dörfern und Arenen. */
export function wild(x:number,z:number) {
  if(Math.max(Math.abs(x),Math.abs(z))<206 || Math.hypot(x-dojoSite.x,z-dojoSite.z)<60) return false
  if(sanctuary(x,z,56)>=0) return false
  for(const h of hamlets) if((x-h.x)**2+(z-h.z)**2<(h.radius+14)**2) return false
  return true
}
// Der Wasserstand hängt nur am Biom: je 4-m-Feld einmal bestimmen.
const tides=new Map<number,number>()
export function water(x:number,z:number) {
  const i=Math.round(x/4),j=Math.round(z/4),key=i*65536+j
  let level=tides.get(key)
  if(level===undefined) {
    if(tides.size>4000) tides.clear()
    tides.set(key,level=waterAt(i*4,j*4))
  }
  return level
}
/** Weiden und Höfe: am Rand der Dörfer, im Goldfeld des Passes abseits von Straße, Ahorn und Hütten. */
function tended(kind:Kind,x:number,z:number) {
  const yard=kind.tame==='yard'
  if(Math.max(Math.abs(x),Math.abs(z))<190) {
    const room=yard?10:4.6
    for(const [a,b] of cottages) if((x-a)**2+(z-b)**2<room*room) return false
    // Unter diesem Rauschwert pflanzt garden.ts keinen Ahorn.
    return !yard || (goldfield(x,z)>.5 && Math.abs(x-avenue(z))>14 && !(z<-6 && z>-75 && Math.abs(x-avenue(z))<33)
      && noise(x*.045,z*.045)<.47)
  }
  for(const h of hamlets) {
    const d=Math.hypot(x-h.x,z-h.z)
    if(d<h.radius+44) return yard?d>h.radius+4:d<11
  }
  return false
}
/** Darf ein Tier dieser Art hier stehen? */
function open(kind:Kind,x:number,z:number) {
  const y=floor(x,z)
  return y>.2 && water(x,z)<y-.04 && !blocked(x,z,kind.radius) && (kind.tame?tended(kind,x,z):wild(x,z))
    && Math.abs(floor(x+1.2,z)-floor(x-1.2,z))<2.4*kind.ways.slope && Math.abs(floor(x,z+1.2)-floor(x,z-1.2))<2.4*kind.ways.slope
}

// Manche Arten schauen auch nebenan vorbei, damit kein Biom nur eine kennt.
const visits:Record<number,readonly string[]>={2:['Seeotter'],4:['Fuchs','Hase'],6:['Mooshirsch','Dachs'],7:['Feldmaus'],8:['Steinbock'],9:['Dachs','Moosschwein']}
const rosters=Array.from({length:10},(_,b)=>{
  const own=roster.filter(k=>k.biome===b)
  return [...own,...own,...roster.filter(k=>visits[b]?.includes(k.name))]
})

type Group={x:number,z:number,kind:Kind,count:number,seed:number,live:boolean,
  /** Kleineres Streifgebiet als üblich. */
  range?:number}
function found(i:number,j:number):Group|null {
  const rng=random(Math.imul(i,49979687)^Math.imul(j,67867979)^90217)
  rng();rng()
  if(rng()<.14) return null
  for(let t=0;t<9;t++) {
    const x=(i+.1+rng()*.8)*cell,z=(j+.1+rng()*.8)*cell
    if(!wild(x,z)) continue
    const list=rosters[biome(x,z)]
    if(!list.length) return null
    const kind=list[Math.floor(rng()*list.length)],y=floor(x,z)
    if(y<.4 || water(x,z)>y-.1) continue
    const [a,b]=kind.ways.herd
    return {x,z,kind,count:a+Math.floor(rng()*(b-a+1)),seed:rng(),live:false}
  }
  return null
}

/** Die festen Gruppen der Menschen: Katzen und Hühner im Ort, Weiden davor. */
function farms() {
  const of=(name:string)=>roster.find(k=>k.name===name)!,list:Group[]=[]
  const cats=['Rotkater','Mondkatze','Glückskatze'].map(of),hen=of('Goldhuhn')
  const stock=['Wolkenschaf','Zottelrind','Dorfziege','Fleckenschwein'].map(of)
  function add(kind:Kind,x:number,z:number,seed:number,range=kind.ways.range) {
    const [a,b]=kind.ways.herd
    list.push({x,z,kind,count:a+Math.floor(((seed*7.13)%1)*(b-a+1)),seed,live:false,range})
  }
  add(cats[0],-5,32,.31,3);add(cats[2],11,33,.77,3);add(hen,7,46,.52,3.2)
  const rng=random(4711)
  function meadow(kind:Kind,spot:()=>[number,number]) {
    for(let i=0;i<90;i++) {
      const [x,z]=spot()
      if(!open(kind,x,z) || list.some(g=>Math.hypot(g.x-x,g.z-z)<24)) continue
      add(kind,x,z,rng())
      return
    }
  }
  for(const kind of stock) meadow(kind,()=>[40+rng()*105,-118+rng()*190])
  for(const [i,h] of hamlets.entries()) {
    add(cats[i%3],h.x-4,h.z+5.2,.2+i*.07,3.4);add(hen,h.x+4,h.z+2.4,.13+i*.08,3.4)
    for(const k of [i,i+1+i%2]) meadow(stock[k%4],()=>{
      const a=rng()*tau,r=h.radius+11+rng()*17
      return [h.x+Math.sin(a)*r,h.z+Math.cos(a)*r]
    })
  }
  return list
}

const moods=['graze','rest','sit','roam','play','watch','drink','show'] as const
/** Ein Tier mit dem, was es gerade vorhat. */
export class Creature {
  readonly beast:Beast
  group!:Group
  mood:Mood='graze'
  left=0
  /** Ziel, auf das es zugeht; Tempo 0 = stehen. */
  tx=0;tz=0;pace=0
  panic=0;warned=-1
  /** Gestreichelt: erschrickt kaum noch. */
  trust=0
  /** Eine Begegnung führt das Tier; sein eigener Kopf ruht. */
  held=false
  /** Kehle in der Welt, solange es gehalten wird (fauna.ts). */
  readonly throat=[0,0,0]
  /** Sekunden, seit es tot liegt; 0 = lebt. */
  dead=0
  private heading=0
  private probe=0
  private patience=0
  private tread=0
  private talk=9
  /** Letzter Ort, an dem es sicher stand. */
  private gx=0;private gz=0
  leaving=false
  distance=99
  constructor(readonly kind:Kind) {this.beast=new Beast(kind)}
  wake(group:Group,i:number) {
    const {beast:b,kind}=this,rng=random(Math.floor(group.seed*1e6)+i*7919)
    rng()
    this.group=group
    b.seed=rng()
    b.scale=kind.size[0]+(kind.size[1]-kind.size[0])*rng()
    // Jungtiere: das letzte Tier einer größeren Gruppe ist kleiner und verspielter.
    if(i>1 && i===group.count-1) b.scale*=.68
    b.tone=.9+rng()*.2
    b.glow=1
    let x=group.x,z=group.z
    for(let t=0;t<14;t++) {
      const a=i*2.4+t*1.7+group.seed*9,r=kind.ways.space*Math.sqrt(i+.15)*(.8+t*.12)
      x=group.x+Math.sin(a)*r;z=group.z+Math.cos(a)*r
      if(open(kind,x,z)) break
    }
    b.settle(x,z,rng()*tau)
    this.heading=b.yaw;this.gx=x;this.gz=z
    this.panic=0;this.warned=-1;this.leaving=false;this.pace=0;this.patience=0
    this.trust=this.dead=0;this.held=false
    this.talk=2+rng()*16
    this.tread=b.feet?.steps??0
    this.probe=rng()*.2
    this.choose(rng())
    this.left*=rng()
  }
  private choose(u:number) {
    const {mood}=this.kind.ways,total=moods.reduce((sum,m)=>sum+(mood[m]??0),0)
    let at=u*total
    this.mood='graze'
    for(const m of moods) if((at-=mood[m]??0)<0) {this.mood=m;break}
    this.left={graze:9,rest:22,sit:11,roam:14,play:6,watch:5,drink:8,show:6}[this.mood]*(.7+Math.random()*.7)
    this.pace=0
    if(this.mood==='roam' || this.mood==='play') this.stroll(this.mood==='play'?6:this.kind.ways.range*.6)
  }
  /** Neues Ziel im Streifgebiet der Gruppe. */
  private stroll(far:number) {
    const {group:g,beast:b,kind}=this,w=kind.ways
    for(let i=0;i<6;i++) {
      const a=Math.random()*tau,r=far*(.35+.65*Math.random()),x=b.x+Math.sin(a)*r,z=b.z+Math.cos(a)*r
      if(Math.hypot(x-g.x,z-g.z)>(g.range??w.range) || !open(kind,x,z)) continue
      this.tx=x;this.tz=z
      // Größere Tiere traben weite Strecken manchmal.
      const brisk=r>5 && kind.radius>.3 && b.seed+Math.random()>1.25
      const trot=Math.min(Math.sqrt(1.15*9.81*kind.shape.length*b.scale),w.run*.6)
      this.pace=this.mood==='play'?w.run*.4:brisk?trot:w.walk
      return
    }
  }
  /** Fluchtweg: weg von der Spielfigur, notfalls schräg. */
  private flee(from:Vector3) {
    const {beast:b}=this,away=Math.atan2(b.x-from.x,b.z-from.z)
    for(const turn of [0,.5,-.5,1,-1,1.6,-1.6]) {
      const a=away+turn+(Math.random()-.5)*.4,x=b.x+Math.sin(a)*16,z=b.z+Math.cos(a)*16
      if(!open(this.kind,x,z)) continue
      this.tx=x;this.tz=z
      return
    }
    this.tx=b.x+Math.sin(away)*9;this.tz=b.z+Math.cos(away)*9
  }
  update(dt:number,t:number,hero:Vector3,speed:number,still:number,herd:readonly Creature[]) {
    const {beast:b,kind,group:g}=this,w=kind.ways
    const dx=hero.x-b.x,dz=hero.z-b.z,d=this.distance=Math.hypot(dx,dz),high=hero.y-b.y>14
    b.presence=clamp(b.presence+(this.leaving?-dt*1.4:dt*.9),0,1)
    if(this.held || this.dead) {this.still(dt,t);return}
    if((this.talk-=dt)<0) {
      this.talk=9+Math.random()*22
      if(d<45 && b.sleep<.3) ears.call(this,'idle')
    }
    // Scheu: Rennen erschreckt weit, Gehen kaum. Neugierige lassen Gehende ganz nah heran.
    // Wer flieht, reißt die Gruppe kurz darauf mit.
    const calmly=this.trust?.1:mix(b.seed<w.curious?.14:.5,1,clamp((speed-5.6)/2,0,1))
    const scare=high?0:w.fear*(.35+.13*Math.min(speed,10))*calmly
    if(this.warned>=0 && (this.warned-=dt)<0) this.panic=Math.max(this.panic,2.2)
    if(w.fear && d<scare && speed>1.2 && this.panic<1.4) {
      const fresh=this.panic<=0
      this.panic=2.4+Math.random()*1.6
      this.flee(hero)
      if(fresh) {
        ears.call(this,'alarm')
        for(const o of herd) if(o!==this && !o.held && !o.dead && o.group===g && o.panic<=0 && o.warned<0) o.warned=.12+Math.random()*.45
      }
    }
    const near=!high && d<w.fear*1.7+3
    if(this.panic>0) {
      this.panic-=dt
      if(this.pace<w.run*.5 && this.panic>1.3) this.flee(hero)
      // Ausklingen: aus dem Galopp über den Trab in den Schritt.
      this.pace=mix(w.walk*1.3,w.run*(d<w.fear*1.5?1:.72),clamp(this.panic/1.3,0,1))
      if(Math.hypot(this.tx-b.x,this.tz-b.z)<2.5) {if(d<w.fear*2.4 && this.panic>1.3) this.flee(hero);else this.panic=Math.min(this.panic,.4)}
      if(this.panic<=0) {this.mood='watch';this.left=2.5+Math.random()*2;this.pace=0}
    } else {
      this.left-=dt
      if(this.left<0) this.choose(Math.random())
      // Steht die Figur lange still, kommt eine neugierige Art von selbst bis auf ein paar Schritte heran.
      if(still>3.5 && near && (b.seed<w.curious || this.trust) && d>2.2+kind.radius*1.5 && !high) {
        this.mood='roam';this.left=3
        this.pace=w.walk*.8
        const k=(2+kind.radius*1.5)/d
        this.tx=hero.x-dx*k;this.tz=hero.z-dz*k
      } else if(near && speed>2 && this.mood!=='watch' && b.seed>.25) {this.mood='watch';this.left=1.5+Math.random()*2;this.pace=0}
      if(this.pace && Math.hypot(this.tx-b.x,this.tz-b.z)<.6+kind.radius*.6) {
        this.pace=0
        if(this.mood==='play') this.stroll(6)
      }
      // Grasen heißt auch: alle paar Bissen zwei Schritte weiter.
      if(this.mood==='graze' && !this.pace && Math.random()<dt*.16) {this.stroll(3);this.pace=w.walk*.55}
    }
    // Lenken: sieben Richtungen, die erste freie gewinnt. Nur ein paar Mal je Sekunde.
    if((this.probe-=dt)<0 && this.pace) {
      this.probe=.14+Math.random()*.08
      const want=Math.atan2(this.tx-b.x,this.tz-b.z),ahead=kind.radius+.9+b.speed*.42
      let clear=false
      if(open(kind,b.x,b.z)) {this.gx=b.x;this.gz=b.z} else {this.tx=this.gx;this.tz=this.gz}
      for(const turn of [0,.45,-.45,.95,-.95,1.6,-1.6]) {
        const a=want+turn
        if(!open(kind,b.x+Math.sin(a)*ahead,b.z+Math.cos(a)*ahead)) continue
        this.heading=a;clear=true
        break
      }
      this.patience=clear?0:this.patience+1
      if(this.patience>3) {this.patience=0;this.pace=0;if(this.panic>0) this.flee(hero);else this.left=0}
      if(!clear) this.heading=want+Math.PI
    }
    // Abstand halten, auch zur Spielfigur.
    let sx=0,sz=0
    for(const o of herd) {
      if(o===this) continue
      const ox=b.x-o.beast.x,oz=b.z-o.beast.z,room=(kind.radius+o.kind.radius)*1.15,l=ox*ox+oz*oz
      if(l>room*room || l<1e-6) continue
      const r=Math.sqrt(l),k=(room-r)/r
      sx+=ox*k;sz+=oz*k
    }
    if(!high && d<kind.radius+.55 && d>.01) {const k=(kind.radius+.55-d)/d*3;sx-=dx*k;sz-=dz*k}
    const go=this.pace?1:0,off=turnTo(b.yaw,this.heading)
    const lying=Number(this.mood==='rest' && this.panic<=0),fine=1-Math.max(b.lie,b.sit)
    // Erst aufstehen und zur Hälfte hindrehen, dann losgehen; vor dem Ziel langsamer werden.
    const reach=this.panic>0?99:Math.hypot(this.tx-b.x,this.tz-b.z)
    const goal=go*Math.min(this.pace,reach*.9+.25)*(Math.abs(off)>1.1?.35:1)*(fine>.7?1:0)
    b.speed=damp(b.speed,goal,this.panic>0?4.2:1.9,dt)
    const rate=clamp(off*(this.panic>0?5:2.6),-1,1)*(this.panic>0?4.2:1.9)*(go || b.speed>.15?1:0)*fine
    b.spin=damp(b.spin,rate,8,dt)
    b.yaw+=b.spin*dt
    b.vx=Math.sin(b.yaw)*b.speed;b.vz=Math.cos(b.yaw)*b.speed
    b.x+=b.vx*dt+sx*Math.min(1,dt*4);b.z+=b.vz*dt+sz*Math.min(1,dt*4)
    // Haltung
    const calm=this.panic<=0,m=calm?this.mood:'roam',rest=!this.pace && b.speed<.25
    b.graze=damp(b.graze,Number((m==='graze' || m==='drink') && b.speed<w.walk*.7),2.4,dt)
    b.lie=damp(b.lie,lying && rest?1:0,calm?1.6:7,dt)
    b.sit=damp(b.sit,Number(m==='sit' && rest),calm?2:8,dt)
    b.sleep=damp(b.sleep,Number(lying && b.lie>.9 && !near && this.left>4 && this.left<17),1,dt)
    b.play=damp(b.play,Number(m==='play'),3,dt)
    b.show=damp(b.show,Number(m==='show' && rest),1.8,dt)
    b.fear=damp(b.fear,calm?0:1,6,dt)
    b.alert=damp(b.alert,m==='watch' || !calm?1:near && b.sleep<.3?.55:0,4,dt)
    b.joy=damp(b.joy,0,2,dt);b.grip=damp(b.grip,0,4,dt);b.fight=damp(b.fight,0,4,dt)
    // Blick zur Spielfigur, sonst schweifend.
    const see=near && b.sleep<.3 && calm,face=see?turnTo(b.yaw,Math.atan2(dx,dz)):.5*Math.sin(t*.37+b.seed*50)*Math.sin(t*.19+b.seed*20)
    b.lookYaw=damp(b.lookYaw,Math.abs(face)>2.2?0:clamp(face,-1.15,1.15),see?5:2,dt)
    b.lookPitch=damp(b.lookPitch,see?clamp(-Math.atan2(hero.y+1.2-b.y-kind.radius*1.6,Math.max(1,d)),-.5,.4):0,4,dt)
    this.feet(dt,t)
  }
  private feet(dt:number,t:number) {
    const b=this.beast,f=b.feet
    if(f) {
      f.walk(dt,b.x,b.z,b.yaw,b.scale,b.vx,b.vz,b.spin,b.lie,b.sit)
      b.y=f.height
      if(f.steps!==this.tread) {
        this.tread=f.steps
        if(this.distance<30 && !this.dead) ears.step(this)
      }
    }
    b.trail(dt,t)
  }
  /** Gehalten oder tot: Die Begegnung setzt die Haltung, hier folgen nur Füße und Schwanz. */
  private still(dt:number,t:number) {
    const b=this.beast
    this.pace=0
    b.speed=damp(b.speed,0,9,dt);b.spin=damp(b.spin,0,9,dt)
    b.vx=b.vz=0
    for(const k of ['graze','play','show','sleep','alert'] as const) b[k]=damp(b[k],0,3.5,dt)
    if(b.grip>.1 || this.dead) {b.lie=damp(b.lie,0,6,dt);b.sit=damp(b.sit,0,6,dt)}
    this.feet(dt,t)
    if(this.dead && (this.dead+=dt)>150) this.leaving=true
  }
  /** Wer daneben steht und es sieht, flieht. */
  startle(herd:readonly Creature[],reach=22) {
    for(const o of herd) {
      if(o===this || o.dead || o.held || Math.hypot(o.beast.x-this.beast.x,o.beast.z-this.beast.z)>reach) continue
      o.warned=.1+Math.random()*.5
      o.trust=0
    }
  }
  /** Zurück in die Freiheit nach einer Begegnung. */
  release() {
    this.held=false
    this.panic=0;this.warned=-1
    this.mood='watch';this.left=3+Math.random()*3;this.pace=0
    this.heading=this.beast.yaw
  }
}

/** Welche Gruppen gerade leben. */
export function herds(ready:(kind:Kind)=>boolean) {
  const map=new Map<string,Group|null>(),live:Creature[]=[],spare=new Map<string,Creature[]>(),homes=farms()
  let next=0,arrived=0,lastX=NaN,lastZ=NaN
  const at=(i:number,j:number)=>{
    const key=`${i}:${j}`
    let g=map.get(key)
    if(g===undefined) {
      if(map.size>600) for(const [k,v] of map) if(!v?.live) map.delete(k)
      map.set(key,g=found(i,j))
    }
    return g
  }
  function enter(g:Group) {
    g.live=true
    for(let i=0;i<g.count;i++) {
      const c=spare.get(g.kind.name)?.pop()??new Creature(g.kind)
      c.wake(g,i)
      live.push(c)
    }
  }
  /** Freie Tiere zurück in den Vorrat; ihre Gruppe darf danach neu entstehen. */
  function sweep() {
    for(let i=live.length-1;i>=0;i--) {
      const c=live[i]
      if(!c.leaving || c.held || c.beast.presence>0) continue
      live.splice(i,1)
      const store=spare.get(c.kind.name)
      if(store) store.push(c);else spare.set(c.kind.name,[c])
      if(!live.some(o=>o.group===c.group)) c.group.live=false
    }
  }
  return {live,at,homes,
    update(t:number,p:Vector3,quiet:boolean) {
      sweep()
      if(quiet) {for(const c of live) c.leaving=true;return}
      if(t<next && t>next-1) return
      next=t+.35
      // Nach einem Windpfad darf die Umgebung auch nah schon bevölkert sein.
      if(!(Math.hypot(p.x-lastX,p.z-lastZ)<60)) arrived=t
      lastX=p.x;lastZ=p.z
      for(const c of live) {
        const d=Math.hypot(c.beast.x-p.x,c.beast.z-p.z)
        if(d<=forget || Math.hypot(c.group.x-p.x,c.group.z-p.z)<=sight) continue
        c.leaving=true
        // Wer so weit weg ist, muss nicht erst verblassen.
        if(d>forget*1.4) c.beast.presence=0
      }
      const near2=[...homes]
      const i=Math.floor(p.x/cell),j=Math.floor(p.z/cell)
      for(let v=j-2;v<=j+2;v++) for(let u=i-2;u<=i+2;u++) {
        const g=at(u,v)
        if(g) near2.push(g)
      }
      let best:Group|null=null,least=sight
      for(const g of near2) {
        // Eine leer geschlachtete Gruppe kommt nicht wieder.
        if(g.live || !g.count) continue
        const d=Math.hypot(g.x-p.x,g.z-p.z)
        if(d>sight+50) continue
        const shaped=ready(g.kind)
        if(!shaped || d>=least || (d<near && t-arrived>6)) continue
        if(live.length+g.count>most) continue
        least=d;best=g
      }
      if(best) enter(best)
    }}
}

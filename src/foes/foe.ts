import * as T from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import { emit, type Blow, type Defence, type Target } from '../contracts'
import type { Combat } from '../combat'
import { clamp, smooth, tau } from '../geometry'
import { Rig, type Ground } from './rig'
import type { Growing, Model } from './sculpt'
import { gauge, inside, type Area, type Marker, type Signs } from './signs'
import type { MoteKind, Motes } from './motes'
import type { Shots } from './shots'
import type { Cry, Voices } from './voice'

export type Strike={
  id:string
  /** Abstand zu Nami (Mitte zu Mitte), in dem der Angriff beginnen darf. */
  near:number,far:number
  /** Ausholen, Schlag, Öffnung danach: alles in Sekunden. */
  windup:number,hold:number,recover:number
  damage:number,push:number,area:Area,unblockable?:boolean
  /** Zeitpunkt des Treffers innerhalb von `hold`, 0..1. */
  contact?:number
  /** Anteil des Ausholens, bis zu dem die Richtung noch nachgeführt wird. */
  lock?:number
  /** `spot`: die Fläche liegt unter Nami statt vor dem Gegner. */
  aim?:'front'|'spot'
  /** Meter nach vorn während des Schlags; bei `spot` springt er auf die Stelle. */
  dash?:number,leap?:number
  /** Trifft den ganzen Weg über mit dem Körper. */
  sweep?:boolean
  /** Höhe in Metern, unter der Nami getroffen wird: darüber springt man hinweg. */
  tall?:number
  next?:string,chance?:number,weight?:number,cool?:number
  /** Nur als Folge eines anderen Angriffs. */
  chained?:boolean
  /** Lässt sich beim Ausholen nicht durch leichte Treffer stören. */
  firm?:boolean
  /** Kein Angriff auf Nami: braucht keinen Platz unter den zwei Angreifern. */
  support?:boolean
  when?:(f:Foe)=>boolean
  begin?:(f:Foe)=>void
  /** Beim Übergang vom Ausholen in den Schlag. */
  start?:(f:Foe)=>void
  /** Im Moment des Treffers, auch wenn niemand getroffen wird. */
  fire?:(f:Foe)=>void
  run?:(f:Foe,k:number,dt:number)=>void
}
export type Signal={
  /** Ausholen, Schlag, Nachschwingen: je 0..1. */
  coil:number,snap:number,follow:number
  act:string
  /** Tempo 0..1, Wachsamkeit, Schlaf, Zucken, Taumeln, Tod. */
  pace:number,alert:number,rest:number,hurt:number,stun:number,dead:number,spin:number
}
export type Animator={pose(dt:number,t:number,s:Signal):void,limbs?(dt:number,t:number,s:Signal):void,reset?():void}
export type Kind={
  id:string,name:string,role:string,biome:number
  hp:number,poise:number,radius:number,height:number
  walk:number,run:number,turn:number,sight:number
  /** Abstand beim Umkreisen. */
  ring:[number,number]
  /** Anteil des Rückstoßes, der ankommt. */
  give:number
  /** Zuckt nicht bei jedem Treffer. */
  sturdy?:boolean
  ranged?:boolean
  hover?:number
  /** So tief geht er ins Wasser, in Metern. */
  wade?:number
  /** Neigt sich mit dem Hang. */
  lean?:number
  /** Weicht Schlägen aus, Wahrscheinlichkeit je Schlag. */
  evade?:number
  /** Schatten: verblasst beim Ausweichen. */
  blink?:boolean
  sleeps?:boolean
  pitch:number,rim:number,size?:[number,number]
  bits:{kind:MoteKind,colors:number[],gain:number}
  guard?:(f:Foe,blow:Blow)=>number
  /** Ruf an die Gruppe und Besonderheiten je Bild. */
  think?:(f:Foe,dt:number)=>void
  crash?:boolean
  /** Steht fest und kann nur drehen. */
  rooted?:(f:Foe)=>boolean
  strikes:Strike[]
  model():Growing
  animate(f:Foe,rig:Rig):Animator
}
export type Mode='rise'|'roam'|'notice'|'stalk'|'windup'|'strike'|'recover'|'hop'|'flinch'|'stagger'|'home'|'dead'|'leave'|'off'

export type Field={
  scene:T.Scene,world:R.World,battle:Combat,floor:Ground
  /** Wasserstand oder -Infinity; `surface` ist das Höhere von Boden und Wasser. */
  water:Ground,surface:Ground
  signs:Signs,motes:Motes,shots:Shots,voices:Voices
  player:T.Vector3,velocity:T.Vector3
  /** Namis Höhe über dem Boden. */
  height:number
  foes:Foe[]
  /** Dialog, Szene, Training: niemand greift an. */
  still:boolean
  time:number
  claim(f:Foe):boolean
  release(f:Foe):void
  wound(damage:number,from:T.Vector3,push:number,unblockable:boolean):Defence
}

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const damp=T.MathUtils.damp
const v=new T.Vector3(),q=new T.Vector3()
const ray=new R.Ray({x:0,y:0,z:0},{x:0,y:0,z:1})

export class Foe implements Target {
  readonly name:string
  readonly position=new T.Vector3()
  readonly rig:Rig
  readonly signal:Signal={coil:0,snap:0,follow:0,act:'',pace:0,alert:0,rest:0,hurt:0,stun:0,dead:0,spin:0}
  private readonly animator:Animator
  private readonly bar
  mode:Mode='off'
  /** Sekunden im aktuellen Zustand und Anteil davon. */
  time=0
  k=0
  hp=1
  /** Volles Leben und Schadensfaktor: wachsen mit der Gegend. */
  max=1
  might=1
  poise=1
  yaw=0
  scale=1
  readonly vel=new T.Vector3()
  readonly push=new T.Vector3()
  readonly home=new T.Vector3()
  readonly spot=new T.Vector3()
  /** Höhe über dem Boden durch Sprung oder Wurf. */
  alt=0
  vy=0
  hover=0
  act:Strike|null=null
  plan:Strike|null=null
  cool=0
  orbit=1
  dist=99
  bearing=0
  /** Vom Boden verschluckt: nicht zu treffen. */
  buried=false
  /** Sekunden über der Erde. */
  up=0
  staged=false
  charm=0
  readonly cooldowns=new Map<string,number>()
  gone:(()=>void)|null=null
  private marker:Marker|null=null
  private span=1
  private freeze=0
  private calm=0
  private chain=0
  private shown=0
  private alarm=-1
  private resolved=false
  private warned=false
  private thrown=false
  private wall=0
  private readonly normal=new T.Vector3()
  private readonly way=new T.Vector3()
  private readonly start=new T.Vector3()
  private readonly wobble={x:0,z:0,vx:0,vz:0}
  private frame=Math.floor(Math.random()*3)
  private want={x:0,z:0,face:NaN}
  private watched=''

  constructor(readonly kind:Kind,model:Model,readonly field:Field) {
    this.name=kind.name
    this.rig=new Rig(model,kind.rim)
    this.animator=kind.animate(this,this.rig)
    this.bar=gauge(field.scene)
    this.bar.sprite.scale.set(clamp(kind.height*.62,.85,1.7),.13,1)
    this.rig.root.visible=false
    field.scene.add(this.rig.root)
  }
  get gaugeSprite() {return this.bar.sprite}
  /** Endgültig entfernen. */
  retire() {this.field.scene.remove(this.rig.root,this.bar.sprite);this.rig.mesh.skeleton.dispose()}
  get radius() {return this.kind.radius*this.scale}
  get height() {return this.kind.height*this.scale}
  get alive() {return this.mode!=='dead' && this.mode!=='off' && this.mode!=='leave'}
  get broken() {return this.mode==='stagger'}
  get engaged() {return this.alive && this.mode!=='roam' && this.mode!=='home' && this.mode!=='rise'}
  get attacking() {return this.mode==='windup' || this.mode==='strike'}

  wake(x:number,z:number,yaw:number,staged:boolean,asleep=false,tier=1) {
    const {kind,field}=this,[a,b]=kind.size??[.94,1.08]
    this.scale=a+(b-a)*Math.random()
    this.hp=this.max=Math.round(kind.hp*tier);this.might=1+(tier-1)*.5;this.poise=kind.poise;this.yaw=yaw;this.staged=staged
    this.position.set(x,field.floor(x,z),z);this.home.copy(this.position);this.way.copy(this.position)
    for(const p of [this.vel,this.push]) p.setScalar(0)
    this.up=this.alt=this.vy=this.cool=this.freeze=this.shown=this.chain=this.charm=0
    this.hover=kind.hover??0
    this.buried=false;this.alarm=-1;this.act=this.plan=null;this.orbit=Math.random()<.5?1:-1
    this.cooldowns.clear()
    this.rig.reset();this.animator.reset?.()
    this.rig.look.fade=1
    Object.assign(this.signal,{coil:0,snap:0,follow:0,act:'',pace:0,alert:staged?1:0,rest:asleep?1:0,hurt:0,stun:0,dead:0,spin:0})
    Object.assign(this.wobble,{x:0,z:0,vx:0,vz:0})
    this.calm=asleep?99:Math.random()*3
    this.rig.root.visible=true
    this.enter('rise',staged?1:.7)
    if(staged) field.voices('rise',kind.pitch,this.position.distanceTo(field.player))
    field.battle.targets.add(this)
  }
  private enter(mode:Mode,span:number) {this.mode=mode;this.time=this.k=0;this.span=span}
  private quit() {
    this.marker?.drop();this.marker=null
    if(this.act || this.plan) this.field.release(this)
    this.act=this.plan=null
  }
  /** Ein- oder auftauchen: eingegraben ist er kein Ziel. */
  bury(on:boolean) {
    if(!this.alive || this.buried===on) return
    this.buried=on
    if(on) this.field.battle.targets.delete(this);else this.field.battle.targets.add(this)
  }
  /** Ohne Sieg verschwinden. */
  leave() {
    if(!this.alive) return
    this.quit();this.field.battle.targets.delete(this);this.enter('leave',.6)
  }
  private off() {
    this.enter('off',1)
    this.rig.root.visible=this.bar.sprite.visible=false
    const gone=this.gone
    this.gone=null;gone?.()
  }
  cry(c:Cry) {this.field.voices(c,this.kind.pitch/this.scale,this.dist)}
  bits(count:number,speed:number,size=.1,span=1,lean?:T.Vector3) {
    const {kind,colors,gain}=this.kind.bits
    q.copy(this.position);q.y+=this.height*.5
    for(const c of colors) this.field.motes.burst(kind,q,Math.ceil(count/colors.length),speed,c,gain,size,span,lean)
  }
  /** Weltpunkt eines Knochens, versetzt in Modellkoordinaten. */
  point(out:T.Vector3,bone:string,x=0,y=0,z=0) {return out.set(x,y,z).applyMatrix4(this.rig.bone(bone).matrixWorld)}
  dust(count=8,speed=2.6,x=this.position.x,z=this.position.z) {
    const y=this.field.surface(x,z)+.1
    this.field.motes.burst('dust',{x,y,z},count,speed,0xb7a78c,.9,.12,.7)
  }

  notice(delay=0) {
    if(this.mode==='roam' || this.mode==='home') this.alarm=this.alarm<0?delay:Math.min(this.alarm,delay)
  }

  hit(blow:Blow) {
    if(!this.alive || this.buried) return
    const {kind,field}=this,open=this.broken
    v.subVectors(this.position,blow.from).setY(0)
    if(v.lengthSq()<.001) v.set(-Math.sin(this.yaw),0,-Math.cos(this.yaw))
    v.normalize()
    const guard=open?1:kind.guard?.(this,blow)??1,blocked=guard<.5
    const damage=blow.damage*guard*(open && !blow.finisher?1.35:1)*(this.charm>0?.5:1)
    const heavy=blow.poise>=20 || blow.finisher
    this.hp-=damage
    if(!open) this.poise-=blow.poise*(blocked?1.15:1)
    this.shown=4
    this.calm=0
    this.freeze=heavy?.075:.035
    this.rig.look.flash=blocked?.35:heavy?1:.75
    const tip=(heavy?7:3.6)*(.35+kind.give)
    this.wobble.vx+=v.x*tip;this.wobble.vz+=v.z*tip
    this.push.addScaledVector(v,blow.push*kind.give*(blocked?.25:1))
    // Splitter fliegen vom Schlag weg.
    q.copy(this.position);q.y+=this.height*.55;q.addScaledVector(v,-this.radius*.7)
    if(blocked){
      this.cry('clang')
      field.motes.burst('light',q,10,5,0xffe2a0,3,.055,.3)
    } else {
      this.cry('hurt')
      const [first]=kind.bits.colors
      field.motes.burst(kind.bits.kind==='leaf'?'leaf':'shard',q,heavy?9:5,heavy?5.5:3.6,first,kind.bits.gain,.085,.6,v.clone().multiplyScalar(2.5))
    }
    for(const f of field.foes) if(f!==this && f.alive && f.position.distanceTo(this.position)<16) f.notice(.15+Math.random()*.5)
    if(this.hp<=0){this.die(blow);return}
    if(blow.lift && kind.give>=.6 && guard===1){
      this.vy=blow.lift>0?Math.max(this.vy,blow.lift*Math.min(1,kind.give)):Math.min(this.vy,blow.lift)
      this.thrown=true
    }
    if(!open && this.poise<=0){this.stagger(2.8);return}
    if(blocked && kind.evade) this.cool=0
    if(open || blocked) return
    // Kurz vor dem Schlag hält nur noch ein schwerer Treffer auf: ausweichen oder parieren lohnt sich.
    const set=this.mode==='windup' && this.k>.58 && !heavy
    const tough=kind.sturdy || set || (this.act?.firm && this.attacking) || this.mode==='rise' || this.mode==='strike'
    if(!tough || this.thrown){
      this.quit()
      this.chain++
      // Nach vielen Treffern in Folge befreit sich auch ein leichter Gegner.
      if(this.chain>((kind.evade??0)>=.3?3:6) && !this.thrown){this.chain=0;this.retreat(4.5);this.cool=.1;return}
      this.enter('flinch',this.thrown?.6:heavy?.46:.3)
    }
  }
  /** Parade oder zurückgeworfenes Geschoss. */
  reel(seconds:number) {
    if(!this.alive) return
    this.quit()
    this.enter('flinch',seconds)
    this.signal.hurt=1
  }
  reflected(damage:number,from:T.Vector3) {
    this.hit({damage,poise:40,from,push:6,weapon:-1,finisher:false})
  }
  stagger(seconds:number) {
    this.quit()
    this.poise=0
    this.cry('break')
    this.enter('stagger',seconds)
    q.copy(this.position);q.y+=this.height*.7
    this.field.motes.burst('light',q,16,5.2,0xffd27a,3.2,.075,.6)
  }
  private die(blow:Blow) {
    this.quit()
    this.field.battle.targets.delete(this)
    this.cry('down')
    const heavy=blow.finisher || blow.push>6
    this.push.multiplyScalar(.5).addScaledVector(v,(heavy?6.5:3)*(.35+this.kind.give))
    this.vy=(heavy?4.6:2.2)*(.3+this.kind.give)
    this.thrown=true
    this.rig.look.flash=1
    this.freeze=.09
    this.enter('dead',1.75)
    this.bits(18,4.2,.11,1.3)
    emit('foe:down',{kind:this.kind.id,x:this.position.x,y:this.position.y,z:this.position.z})
  }
  /** Satz vom Gegner weg oder zur Seite. */
  retreat(metres:number,side=0) {
    this.quit()
    const a=this.bearing+Math.PI+side
    this.start.set(Math.sin(a),0,Math.cos(a)).multiplyScalar(metres)
    this.enter('hop',.42)
  }
  begin(s:Strike) {
    this.act=s;this.plan=null
    this.resolved=this.warned=false
    this.spot.copy(this.field.player)
    this.cooldowns.set(s.id,(s.cool??1.5)*(.8+Math.random()*.5))
    this.enter('windup',s.windup)
    if(!s.support) this.marker=this.field.signs.open(!!s.unblockable)
    this.lay()
    this.cry('windup')
    s.begin?.(this)
  }
  private lay() {
    const s=this.act!
    if(s.aim==='spot') this.marker?.place(this.spot.x,this.spot.z,this.yaw,s.area)
    else this.marker?.place(this.position.x,this.position.z,this.yaw,s.area)
  }
  private contact(s:Strike) {
    this.resolved=true
    this.marker?.burst()
    this.marker=null
    s.fire?.(this)
    if(s.support || s.sweep || !s.damage || !s.area.reach) return
    const p=this.field.player,spot=s.aim==='spot',x=spot?this.spot.x:this.start.x,z=spot?this.spot.z:this.start.z
    const ground=spot?this.field.floor(x,z):this.position.y-this.alt-this.hover
    if(inside(s.area,x,z,this.yaw,p.x,p.z) && p.y-ground<(s.tall??1.5) && p.y-ground>-2.2) this.land(s)
  }
  private land(s:Strike) {
    const result=this.field.wound(s.damage*this.might,this.position,s.push,!!s.unblockable)
    if(result==='parry'){
      const broke=this.poise<=0
      this.push.set(this.position.x-this.field.player.x,0,this.position.z-this.field.player.z).setLength(5*(.3+this.kind.give))
      q.copy(this.position).lerp(this.field.player,.5);q.y+=1.1
      this.field.motes.burst('light',q,18,6.5,0xd8fff2,3.4,.06,.4)
      if(!broke && this.alive && this.mode!=='stagger') {
        this.poise-=this.kind.poise*.25
        if(this.poise<=0) this.stagger(2.8)
        else this.reel(1.25)
      }
    }
    return result
  }

  private choose():Strike|null {
    const list=this.kind.strikes.filter(s=>!s.chained && !this.cooldowns.has(s.id) && (s.when?.(this)??true))
    if(!list.length) return null
    // Wer schon passend steht, wird bevorzugt: weniger Anlauf, dichterer Kampf.
    const value=(s:Strike)=>(s.weight??1)*(this.dist>=s.near && this.dist<=s.far?2.4:1)
    let pick=Math.random()*list.reduce((a,s)=>a+value(s),0)
    for(const s of list) if((pick-=value(s))<=0) return s
    return list[0]
  }
  private go(x:number,z:number,speed:number) {
    const l=Math.hypot(x,z)
    if(l<.001) {this.want.x=this.want.z=0;return}
    this.want.x=x/l*speed;this.want.z=z/l*speed
  }

  private think(dt:number) {
    const {kind,field,position:p,want}=this,{player}=field
    const dx=player.x-p.x,dz=player.z-p.z
    this.dist=Math.hypot(dx,dz);this.bearing=Math.atan2(dx,dz)
    want.x=want.z=0;want.face=NaN
    const away=this.dist>34 || Math.hypot(p.x-this.home.x,p.z-this.home.z)>42 || field.height>9
    for(const [id,left] of this.cooldowns) if(left>dt) this.cooldowns.set(id,left-dt);else this.cooldowns.delete(id)
    if(this.mode!=='stagger' && this.calm>2.4) this.poise=Math.min(kind.poise,this.poise+dt*kind.poise*.3)
    this.cool-=dt
    if(field.still && this.alive && this.mode!=='rise'){
      if(this.attacking || this.plan) {this.quit();this.enter('stalk',1)}
      if(this.mode==='stalk' || this.mode==='recover' || this.mode==='notice') want.face=this.bearing
      return
    }
    switch(this.mode){
      case 'rise':
        if(this.staged) want.face=this.bearing
        if(this.k>=1){this.enter(this.staged?'stalk':'roam',1);this.cool=.5+Math.random()*1.4}
        break
      case 'roam': {
        if(this.alarm>=0 && (this.alarm-=dt)<0 || this.sees()){
          this.alarm=-1
          this.enter('notice',.55+Math.random()*.25)
          this.cry('notice')
          q.copy(p);q.y+=this.height+.25
          field.motes.burst('light',q,6,1.6,this.kind.rim,3,.07,.5)
          for(const f of field.foes) if(f!==this && f.alive && f.home.distanceTo(this.home)<9) f.notice(.2+Math.random()*.6)
          break
        }
        if(this.signal.rest>.5) break
        this.calm-=dt
        if(this.calm<0){
          const a=Math.random()*tau,r=1.5+Math.random()*5.5
          this.way.set(this.home.x+Math.sin(a)*r,0,this.home.z+Math.cos(a)*r)
          this.calm=3.5+Math.random()*6
        }
        const x=this.way.x-p.x,z=this.way.z-p.z
        if(Math.hypot(x,z)>.6 && !this.wall) this.go(x,z,kind.walk)
        break
      }
      case 'notice':
        want.face=this.bearing
        if(this.k>=1){this.enter('stalk',1);this.cool=.25+Math.random()*1.1}
        break
      case 'home': {
        const x=this.home.x-p.x,z=this.home.z-p.z
        this.hp=Math.min(this.max,this.hp+dt*this.max*.2)
        if(Math.hypot(x,z)<2 || this.time>12) {this.enter('roam',1);this.calm=1}
        else this.go(x,z,kind.run*.7)
        if(this.time>2.5 && this.sees()) this.notice(0)
        if(this.alarm>=0 && (this.alarm-=dt)<0){this.alarm=-1;this.enter('stalk',1)}
        break
      }
      case 'stalk':
        if(away && !this.staged){this.quit();this.enter('home',1);break}
        this.calm+=dt
        this.stalk(dt)
        break
      case 'windup': {
        const s=this.act!,lock=s.lock??.5
        if(this.k<lock){
          want.face=this.bearing
          if(s.aim==='spot') this.spot.lerp(player,1-Math.exp(-dt*11))
        } else want.face=this.yaw
        if(this.marker){
          this.marker.set(this.k)
          if(this.k<lock && this.frame%3===0) this.lay()
        }
        if(!this.warned && this.span-this.time<.44 && !s.support){
          this.warned=true
          if(!s.sweep || s.area.reach) this.lay()
          const warn=(field.battle as unknown as {warn?:(at:T.Vector3,seconds:number,heavy?:boolean)=>void}).warn
          q.copy(p);q.y+=this.height*.8;q.x+=Math.sin(this.yaw)*this.radius;q.z+=Math.cos(this.yaw)*this.radius
          if(warn) warn(q,this.span-this.time,s.unblockable)
          else field.motes.burst('light',q,7,2.2,s.unblockable?0xff3826:0xfff4d6,4,.09,.28)
        }
        s.run?.(this,this.k-1,dt)
        if(this.k>=1){
          this.start.copy(p)
          this.cry('swing')
          this.enter('strike',s.hold)
          if(s.leap && s.leap>0) this.dust(6)
          s.start?.(this)
        }
        break
      }
      case 'strike': {
        const s=this.act!,at=s.contact??.3
        s.run?.(this,this.k,dt)
        if(!this.resolved && s.sweep && this.k<.96){
          const reach=this.radius+.5,ground=p.y-this.hover
          if(this.dist<reach && Math.abs(player.y-ground)<(s.tall??this.height)){
            this.resolved=true
            if(this.land(s)==='parry') break
          }
        }
        if(this.k>=at && (!this.resolved || (s.sweep && this.marker))) {
          const done=this.resolved
          this.contact(s)
          if(s.sweep) this.resolved=done
        }
        if(this.mode!=='strike') break
        if(this.k>=1){
          const next=s.next && Math.random()<(s.chance??1)?kind.strikes.find(o=>o.id===s.next):undefined
          this.marker?.drop();this.marker=null
          if(next && this.dist<next.far+2.5) this.begin(next)
          else this.enter('recover',s.recover)
        }
        break
      }
      case 'recover':
        if(this.k>=1){
          this.quit()
          this.act=null
          this.cool=.9+Math.random()*1.8
          if(kind.give>.5 && this.dist<3.4 && Math.random()<.5) this.retreat(2.6+Math.random()*2,(Math.random()-.5)*1.4)
          else this.enter('stalk',1)
        } else if(this.k>.55) want.face=this.bearing
        break
      case 'hop':
        want.face=this.bearing
        if(this.k>=1) this.enter('stalk',1)
        break
      case 'flinch':
        if(this.k>=1 && this.alt<=.02){this.thrown=false;this.enter('stalk',1);this.cool=Math.max(this.cool,.25)}
        break
      case 'stagger':
        if(this.k>=1){this.poise=kind.poise;this.chain=0;this.thrown=false;this.enter('stalk',1);this.cool=.5}
        break
    }
    kind.think?.(this,dt)
  }
  private sees() {
    const {field,kind}=this
    if(field.still || field.height>7) return false
    const front=Math.abs(wrap(this.bearing-this.yaw))<1.25
    const loud=Math.hypot(field.velocity.x,field.velocity.z)>6?1.25:1
    const reach=kind.sight*(this.signal.rest>.5?.42:front?1:.55)*loud
    return this.dist<reach && Math.abs(field.player.y-this.position.y)<8
  }
  private stalk(dt:number) {
    const {kind,field,want,position:p}=this,[low,high]=kind.ring
    want.face=this.bearing
    if(this.time>2.2+Math.random()*3){this.time=0;if(Math.random()<.45) this.orbit*=-1}
    const fight=field.battle.state
    // Auf den Beginn von Namis Schlag reagieren, nicht auf jeden Moment darin.
    const move=fight.move as string
    if(kind.evade && move!==this.watched){
      if((move==='light' || move==='heavy' || move==='air') && this.dist<4.2 && Math.random()<kind.evade){
        this.retreat(3.4,(Math.random()<.5?-1:1)*(.7+Math.random()*.6))
        this.watched=move
        return
      }
    }
    this.watched=move
    const help=kind.strikes.find(s=>s.support && !this.cooldowns.has(s.id) && s.when?.(this))
    if(help && !this.plan){this.begin(help);return}
    if(!this.plan && this.cool<=0 && field.height<3.2+(kind.hover??0)){
      const s=this.choose()
      if(s && field.claim(this)){this.plan=s;this.time=0}
      else this.cool=.2+Math.random()*.3
    }
    const s=this.plan,c=Math.cos(this.bearing),n=Math.sin(this.bearing)
    if(s){
      const facing=Math.abs(wrap(this.bearing-this.yaw))<.42
      // Nicht die Steilwand hinauf schlagen.
      const level=Math.abs(field.player.y-p.y+this.hover)<1.5+this.dist*.42
      if(this.dist>=s.near && this.dist<=s.far && facing && level){this.begin(s);return}
      if(this.time>3.6){this.plan=null;field.release(this);this.cool=.6;return}
      if(this.dist>s.far) this.go(n,c,kind.run)
      else if(this.dist<s.near) this.go(-n+c*this.orbit*.4,-c-n*this.orbit*.4,kind.run*.8)
      return
    }
    // Kreisen: Abstand halten, langsam seitlich laufen, gelegentlich stehen und lauern.
    const gap=this.dist<low?-1:this.dist>high?1:0
    const far=this.dist>high+5
    const side=Math.sin(field.time*.7+this.home.x*3+this.scale*40)>-.35?1:0
    const speed=far?kind.run:gap?kind.run*.62:kind.walk*1.25
    if(gap || side) this.go(n*gap*1.5+c*this.orbit*side,c*gap*1.5-n*this.orbit*side,speed)
  }

  private obstacles(dt:number) {
    const {position:p,vel,field}=this
    this.wall=Math.max(0,this.wall-dt)
    const mx=vel.x+this.push.x,mz=vel.z+this.push.z,speed=Math.hypot(mx,mz)
    if(this.buried || speed<.3) return
    if(this.frame%2===0){
      const x=mx/speed,z=mz/speed,ahead=this.radius+.35+speed*.07
      const y=field.floor(p.x,p.z),rise=field.floor(p.x+x*ahead,p.z+z*ahead)
      const deep=this.kind.hover?0:field.water(p.x+x*ahead,p.z+z*ahead)-rise
      const steep=this.kind.hover?2.4:.9
      if(rise-y>ahead*steep || (y-rise>ahead*1.5 && !this.kind.hover) || (rise<-.1 && y>=-.1 && !this.kind.hover) || (deep>(this.kind.wade??.45) && deep>field.water(p.x,p.z)-y+.02)){
        this.normal.set(-x,0,-z);this.wall=.12
      } else if(!this.kind.hover || this.hover<1){
        ray.origin.x=p.x;ray.origin.y=y+.75;ray.origin.z=p.z
        ray.dir.x=x;ray.dir.y=(rise-y)/ahead;ray.dir.z=z
        const hit=field.world.castRayAndGetNormal(ray,ahead,true,R.QueryFilterFlags.EXCLUDE_KINEMATIC)
        if(hit && Math.abs(hit.normal.y)<.55){this.normal.set(hit.normal.x,0,hit.normal.z).normalize();this.wall=.12}
      }
    }
    if(!this.wall) return
    const n=this.normal
    for(const m of [vel,this.push]){
      const into=m.x*n.x+m.z*n.z
      if(into<0){m.x-=n.x*into;m.z-=n.z*into}
    }
    if(this.mode==='strike' && this.kind.crash && this.act?.sweep && this.k>.12){
      this.dust(14,4)
      this.cry('impact')
      this.stagger(2.2)
    } else if(this.mode==='stalk') this.orbit=Math.sign(Math.cos(this.bearing)*n.x-Math.sin(this.bearing)*n.z)||this.orbit
  }

  private move(dt:number) {
    const {position:p,vel,want,kind,field}=this,s=this.act
    let response=this.mode==='recover'?5:9
    if(this.mode==='strike' && s && (s.dash || s.leap)){
      const spot=s.aim==='spot',at=spot?s.contact??.3:1,u=clamp(this.k/at,0,1)
      if(spot){
        // Auf die markierte Stelle springen und genau zum Einschlag landen.
        const left=Math.max(.02,(at-this.k)*this.span)
        if(this.k<at){vel.x=(this.spot.x-p.x)/left;vel.z=(this.spot.z-p.z)/left}else vel.set(0,0,0)
      } else {
        const speed=s.dash!/this.span*(1.5-u)
        vel.x=Math.sin(this.yaw)*speed;vel.z=Math.cos(this.yaw)*speed
      }
      if(s.leap) this.alt=Math.sin(Math.PI*u)*s.leap
      response=0
    } else if(this.mode==='hop'){
      const speed=(1-this.k)*2/this.span
      vel.x=this.start.x*speed;vel.z=this.start.z*speed
      this.alt=Math.sin(Math.PI*this.k)*.55
      response=0
    }
    if(this.thrown || this.vy){
      this.vy-=(this.vy<0?17:21)*dt
      this.alt+=this.vy*dt
      if(this.alt<=0){
        if(this.vy<-5) this.dust(9)
        this.alt=this.vy=0
        if(this.mode!=='flinch') this.thrown=false
      }
    } else if(!s?.leap && this.mode!=='hop') this.alt=Math.max(0,this.alt-dt*6)
    if(kind.rooted?.(this)){
      vel.x=damp(vel.x,0,14,dt);vel.z=damp(vel.z,0,14,dt)
      this.push.multiplyScalar(.5)
    } else if(response){
      vel.x=damp(vel.x,want.x,response,dt);vel.z=damp(vel.z,want.z,response,dt)
    }
    // Einander Platz lassen, Nami nicht durchdringen.
    if(this.alive){
      for(const f of field.foes) if(f!==this && f.alive && !f.buried){
        const x=p.x-f.position.x,z=p.z-f.position.z,d=Math.hypot(x,z),r=this.radius+f.radius+.45
        if(d<r && d>.01){const w=(r-d)*dt*5/d;p.x+=x*w;p.z+=z*w}
      }
      const gap=this.radius+.32-this.dist
      if(gap>0 && !this.buried && !(this.mode==='strike' && s?.sweep) && Math.abs(field.player.y-p.y)<this.height){
        p.x-=Math.sin(this.bearing)*gap*Math.min(1,dt*14);p.z-=Math.cos(this.bearing)*gap*Math.min(1,dt*14)
      }
    }
    this.obstacles(dt)
    p.x+=(vel.x+this.push.x)*dt;p.z+=(vel.z+this.push.z)*dt
    this.push.multiplyScalar(Math.exp(-dt*(this.alt>.1?1.6:5.2)))
    const low=kind.hover && (this.mode==='stagger' || this.mode==='dead')?.25:kind.hover??0
    if(this.mode!=='strike' && this.mode!=='windup') this.hover=damp(this.hover,low,this.mode==='stagger'?5:2.2,dt)
    p.y=(kind.hover?field.surface:field.floor)(p.x,p.z)+this.alt+this.hover
    // Blickrichtung: Gegner anschauen oder in Laufrichtung.
    let goal=this.want.face
    if(Number.isNaN(goal)) goal=Math.hypot(vel.x,vel.z)>.35 && this.alive && this.mode!=='flinch'?Math.atan2(vel.x,vel.z):this.yaw
    const turn=wrap(goal-this.yaw),limit=kind.turn*(this.mode==='windup'?.8:1)*dt
    const step=clamp(turn*(1-Math.exp(-dt*9)),-limit,limit)
    this.yaw=wrap(this.yaw+step)
    this.signal.spin=damp(this.signal.spin,dt>0?step/dt:0,10,dt)
  }

  private show(dt:number,t:number) {
    const {rig,signal:s,kind,wobble:w,field}=this,{look,root}=rig
    const span=this.span,act=this.act
    s.act=act?.id??s.act
    if(this.mode==='windup'){s.coil=smooth(this.k,0,.72);s.snap=damp(s.snap,0,14,dt);s.follow=damp(s.follow,0,9,dt)}
    else if(this.mode==='strike'){
      const at=act?.contact??.3
      s.coil=1-smooth(this.k,0,at*.8);s.snap=smooth(this.k,at*.2,at);s.follow=smooth(this.k,at,1)
    } else {
      s.coil=damp(s.coil,0,10,dt)
      s.snap=this.mode==='recover'?1-smooth(this.k,.35,1):damp(s.snap,0,9,dt)
      s.follow=this.mode==='recover'?1-smooth(this.k,.5,1):damp(s.follow,0,7,dt)
      if(s.snap<.02 && s.coil<.02) s.act=''
    }
    s.pace=damp(s.pace,clamp(Math.hypot(this.vel.x,this.vel.z)/kind.run,0,1.3),9,dt)
    s.alert=damp(s.alert,Number(this.engaged || this.staged),5,dt)
    if(this.mode!=='roam' && this.mode!=='rise') s.rest=damp(s.rest,0,6,dt)
    s.hurt=damp(s.hurt,Number(this.mode==='flinch' && this.k<.7),this.mode==='flinch'?22:9,dt)
    s.stun=damp(s.stun,Number(this.mode==='stagger' && this.k<.86),7,dt)
    s.dead=this.mode==='dead'?smooth(this.time,0,.5):0
    // Der Körper kippt vom Schlag weg und federt zurück.
    for(const a of ['x','z'] as const){
      const speed=`v${a}` as const
      w[speed]+=(-w[a]*150-w[speed]*13)*Math.min(dt,.033)
      w[a]=clamp(w[a]+w[speed]*Math.min(dt,.033),-.55,.55)
    }
    look.flash=Math.max(0,look.flash-dt*7)
    look.heat=damp(look.heat,this.mode==='windup'?smooth(this.k,.15,1):0,14,dt)
    look.crack=damp(look.crack,Number(this.mode==='stagger'),8,dt)
    if(this.mode==='rise') look.fade=1-smooth(this.k,0,.9)
    else if(this.mode==='leave') look.fade=smooth(this.k,0,1)
    else if(this.mode==='dead') look.fade=smooth(this.time,.32,span-.1)
    else look.fade=damp(look.fade,kind.blink && this.mode==='hop'?.62*Math.sin(Math.PI*this.k):0,20,dt)
    const c=Math.cos(this.yaw),n=Math.sin(this.yaw)
    const lean=kind.lean??0,f=field.floor,p=this.position,r=Math.max(.4,this.radius)
    let pitch=0,roll=0
    if(lean && this.hover<.6 && this.alt<.5){
      pitch=-Math.atan((f(p.x+n*r,p.z+c*r)-f(p.x-n*r,p.z-c*r))/(2*r))*lean
      roll=Math.atan((f(p.x+c*r,p.z-n*r)-f(p.x-c*r,p.z+n*r))/(2*r))*lean
    }
    root.position.copy(p)
    if(this.freeze>0){root.position.x+=Math.sin(t*190)*.025;root.position.z+=Math.cos(t*170)*.025}
    root.rotation.y=this.yaw
    root.rotation.x=damp(root.rotation.x,pitch,9,dt);root.rotation.z=damp(root.rotation.z,roll,9,dt)
    root.scale.setScalar(this.scale)
    const a=this.animator
    a.pose(dt,t,s)
    // Gemeinsame Reaktion auf Treffer, für jede Gestalt gleich.
    const fx=w.x*n+w.z*c,fz=w.x*c-w.z*n
    const base=rig.model.bones[0].name
    rig.turn(base,fx*.8,0,-fz*.8)
    rig.settle(dt,this.mode==='strike'?38:this.mode==='flinch'?24:13)
    root.updateMatrixWorld(true)
    a.limbs?.(dt,t,s)
    const {sprite,state}=this.bar
    this.shown=Math.max(0,this.shown-dt)
    const visible=this.alive && !this.buried && (this.shown>0 || this.broken || (this.attacking && this.dist<16)) && !field.still
    state.show=damp(state.show,Number(visible),9,dt)
    state.hp=clamp(this.hp/this.max,0,1)
    state.lag=Math.max(state.hp,damp(state.lag,state.hp,this.shown>3.4?0:4,dt))
    state.poise=damp(state.poise,this.broken?1-this.k:clamp(this.poise/kind.poise,0,1),14,dt)
    sprite.visible=state.show>.03
    sprite.position.set(p.x,p.y+this.height+.38,p.z)
  }

  update(dt:number,t:number) {
    if(this.mode==='off') return
    this.frame++
    this.charm=Math.max(0,this.charm-dt)
    if(this.freeze>0) this.freeze-=dt
    else {
      this.time+=dt
      this.k=clamp(this.time/this.span,0,1)
      this.think(dt)
      // `think` darf den Zustand wechseln, Bewegung folgt dem neuen.
      this.move(dt)
      if(this.mode==='dead'){
        if(Math.random()<dt*46) this.shed()
        if(this.k>=1) {this.off();return}
      }
      if(this.mode==='leave' && this.k>=1){this.off();return}
    }
    this.show(dt,t)
  }
  /** Ein Punkt der Oberfläche löst sich als Blatt oder Licht. */
  private shed() {
    const {points}=this.rig.model,i=Math.floor(Math.random()*points.length/4)*4,bone=points[i+3],at=this.rig.model.bones[bone].at
    v.set(points[i]-at[0],points[i+1]-at[1],points[i+2]-at[2]).applyMatrix4(this.rig.bones[bone].matrixWorld)
    const {kind,colors,gain}=this.kind.bits
    this.field.motes.emit(kind,v.x,v.y,v.z,(Math.random()-.5)*1.4,1+Math.random()*1.8,(Math.random()-.5)*1.4,colors[Math.floor(Math.random()*colors.length)],gain,.1,1.5)
    this.field.motes.emit('light',v.x,v.y,v.z,0,1.6,0,this.kind.rim,2.6,.05,1)
  }
}

import * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import type { Campaign } from '../campaign'
import type { Combat } from '../combat'
import { stage, type PoseName, type Shot } from '../contracts'
import { clamp, mix, smooth } from '../geometry'
import type { Hero } from '../player'
import { figure, type Figure } from '../story/cast'
import type { Sparks } from '../bosses/shared-sparks'
import type { Marks } from './marks'
import { tones, type Action, type Panel } from './panel'
import type { Sound } from './sound'

/** Ablauf als Generator: `yield` wartet ein Bild und liefert dt. Abbruch läuft durch jedes `finally`. */
export type Script<Result=void>=Generator<void,Result,number>
export type Grade=0|1|2
export type Tally={hits:number,perfect:number,total:number,ratio:number}
export type Beat={at:number,key:Action,
  /** Station: welches Gerät, welche Seite. */
  tag:number}

export function* wait(seconds:number,each?:(k:number,dt:number)=>void):Script {
  for(let t=0;t<seconds;) {
    const dt=yield
    t+=dt
    each?.(Math.min(1,t/seconds),dt)
  }
}
export const ease=(k:number)=>smooth(k,0,1)
const up=new T.Vector3(0,1,0)

/** Kamera der Einstellung: harte Schnitte und Fahrten, dazu leichtes Atmen und ein Ruck bei Treffern. */
function camera() {
  const from={eye:new T.Vector3(),look:new T.Vector3(),fov:40},to={eye:new T.Vector3(),look:new T.Vector3(),fov:40}
  const now={eye:new T.Vector3(),look:new T.Vector3(),fov:40}
  let span=0,age=0,kick=0,time=0,shot:Shot|null=null,live=false
  const side=new T.Vector3()
  function open(blend:number) {
    shot={eye:new T.Vector3().copy(now.eye),look:new T.Vector3().copy(now.look),fov:now.fov,blend}
    stage.shot=shot
    live=true
  }
  return {
    now,
    /** Neue Einstellung. `blend` > 0 nur beim Einstieg aus dem Spiel. */
    cut(eye:T.Vector3,look:T.Vector3,fov=38,blend=0) {
      now.eye.copy(eye);now.look.copy(look);now.fov=fov
      to.eye.copy(eye);to.look.copy(look);to.fov=fov
      span=0
      open(blend)
    },
    /** Fahrt von der jetzigen Einstellung aus. */
    move(eye:T.Vector3,look:T.Vector3,fov=38,seconds=1.4) {
      from.eye.copy(now.eye);from.look.copy(now.look);from.fov=now.fov
      to.eye.copy(eye);to.look.copy(look);to.fov=fov
      span=seconds;age=0
      if(!live) open(.9)
    },
    jolt(n:number) {kick=Math.max(kick,n)},
    release() {live=false;shot=null;stage.shot=null},
    update(dt:number) {
      if(!live || !shot) return
      time+=dt
      if(span) {
        age=Math.min(span,age+dt)
        const k=ease(age/span)
        now.eye.lerpVectors(from.eye,to.eye,k);now.look.lerpVectors(from.look,to.look,k)
        now.fov=mix(from.fov,to.fov,k)
        if(age>=span) span=0
      }
      kick*=Math.exp(-dt*9)
      side.subVectors(now.look,now.eye).cross(up).normalize()
      const a=.018*Math.sin(time*.7)+kick*Math.sin(time*61),b=.013*Math.sin(time*.93+1)+kick*Math.cos(time*53)
      shot.eye.copy(now.eye).addScaledVector(side,a)
      shot.eye.y+=b
      shot.look.copy(now.look).addScaledVector(side,-a*.4)
      shot.fov=now.fov
    }
  }
}

/** Nami im Training: Ort, Blick und Pose. Eine Aktion läuft kurz durch, danach kehrt sie in die Ruhe zurück. */
function performer(hero:Hero) {
  const pose={name:'balance' as PoseName,beat:.5,weight:0}
  const rest={name:'' as PoseName|'',beat:0}
  let act:{name:PoseName,from:number,to:number,span:number,age:number,hold:number}|null=null
  let strength=0
  const turn=hero as unknown as {face?:(yaw:number,instant?:boolean)=>void,facing?:number}
  return {
    position:hero.position,
    strain:0,
    put(p:T.Vector3) {hero.position.copy(p)},
    face(yaw:number,instant=false) {turn.face?.(yaw,instant)},
    toward(p:{x:number,z:number},instant=false) {turn.face?.(Math.atan2(p.x-hero.position.x,hero.position.z-p.z),instant)},
    get yaw() {return turn.facing??0},
    /** Ruhepose; '' = frei stehen. */
    rest(name:PoseName|'',beat=0) {rest.name=name;rest.beat=beat},
    play(name:PoseName,from:number,to:number,span:number,hold=0) {act={name,from,to,span,age:0,hold}},
    get acting() {return !!act},
    stop() {act=null;rest.name='';strength=0;if(stage.pose===pose) stage.pose=null},
    update(dt:number) {
      let name=rest.name,beat=rest.beat
      if(act) {
        act.age+=dt
        const k=Math.min(1,act.age/act.span)
        name=act.name
        beat=mix(act.from,act.to,k)
        if(act.age>=act.span+act.hold) act=null
      }
      strength=T.MathUtils.damp(strength,name?1:0,name?16:7,dt)
      if(!name && strength<.02) {if(stage.pose===pose) stage.pose=null;return}
      if(name) {pose.name=name;pose.beat=beat}
      pose.weight=strength
      stage.pose=pose
    }
  }
}

export type Wish={key:Action|'',in:number,hold:boolean,axis:number}
export type Kit=ReturnType<typeof kit>
export function kit(parts:{scene:T.Scene,world:R.World,battle:Combat,hero:Hero,story:Campaign,sparks:Sparks,marks:Marks,sound:Sound,panel:Panel}) {
  const {hero,marks,sound,panel,sparks}=parts
  const cam=camera(),nami=performer(hero)
  const teachers=new Map<'sora'|'akane',Figure>()
  let teacher:Figure|null=null
  /** Was gerade gedrückt werden müsste. Nur für die automatische Prüfung in lab/dojo.ts. */
  const wish:Wish={key:'',in:9,hold:false,axis:0}
  const head=new T.Vector3()
  let sweat=0
  return {
    ...parts,cam,nami,wish,time:0,stick:0,
    root:new T.Group(),
    /** Eigene Zeit der Geräte, damit ein perfekter Schnitt kurz stehen bleibt. */
    pace:1,
    /** true = die Prüfung hält die Zeit selbst an. */
    bound:false,
    /** Läuft nach den Figuren, um ihre Arme zu führen. */
    late:null as (()=>void)|null,
    get teacher() {return teacher},
    /** Lehrerin holen und hinstellen. */
    bring(name:'sora'|'akane',p:T.Vector3,look:{x:number,z:number}) {
      if(teacher && teacher.name!==name) teacher.root.visible=false
      let f=teachers.get(name)
      if(!f) {
        f=figure(name)
        f.root.name=`Windhaus ${name}`
        teachers.set(name,f)
        this.root.add(f.root)
      }
      teacher=f
      f.root.visible=true
      f.level=p.y
      f.place(p.x,p.z,Math.atan2(look.x-p.x,p.z-look.z))
      f.rest()
      return f
    },
    dismiss() {
      for(const f of teachers.values()) {f.root.visible=false;f.speaking=false;f.gaze=null}
      teacher=null
    },
    say(text:string,speaker=teacher?.name==='akane'?'Akane':'Sora',seconds?:number) {
      panel.say(text,speaker,seconds)
      if(teacher && speaker!=='Nami') {teacher.speaking=true;hush=Math.min(2.4,.7+text.length*.03)}
    },
    /** Anstrengung 0..1 wird als Schweiß sichtbar. */
    effort(k:number) {nami.strain=Math.max(nami.strain,k)},
    update(dt:number,t:number) {
      this.time=t
      if(hush>0 && (hush-=dt)<=0 && teacher) teacher.speaking=false
      nami.update(dt)
      teacher?.update(dt,t)
      this.late?.()
      if(!this.bound) this.pace=Math.min(1,this.pace+dt*6)
      cam.update(dt)
      nami.strain=Math.max(0,nami.strain-dt*.22)
      sweat-=dt*(nami.strain*9)
      if(sweat<0 && nami.strain>.2) {
        sweat+=1
        head.copy(hero.position)
        sparks.burst('shard',head.x,head.y+1.5,head.z,1,{color:0xbfe9ff,blend:0xffffff,shine:1.3,speed:.9,up:.9,radius:.2,rim:false,size:.05,life:.6,gravity:7,drag:.4})
      }
      marks.flush()
    }
  }
}
let hush=0

export type ChartOptions={
  /** Sekunden, in denen sich der Ring zusammenzieht. */
  lead?:number
  /** Halbes Trefferfenster und perfektes Fenster in Sekunden. */
  window?:number,perfect?:number
  /** Trefferstelle in der Welt und Ringgröße in Metern. */
  where(beat:Beat,i:number,out:T.Vector3):T.Vector3
  size?:number
  /** Gerät bewegen. `time` läuft ab 0, `next` ist der nächste offene Schlag. */
  frame?(time:number,dt:number,next:number):void
  judge(beat:Beat,i:number,grade:Grade,pressed:boolean):void
  /** Tasten, die hier dasselbe bedeuten. */
  alias?:Partial<Record<Action,Action>>
  /** Abbrechen, sobald true. */
  stop?():boolean
  silent?:boolean
  /** Diese Tasten gehören nicht zum Takt. */
  ignore?:readonly Action[]
}
/** Taktspiel: Jeder Schlag hat Zeitpunkt und Taste. Falsche Taste im Fenster zählt als Fehler. */
export function* chart(k:Kit,beats:readonly Beat[],o:ChartOptions):Script<Tally> {
  const {lead=.85,window=.16,perfect=.06,size=.62,alias={}}=o
  const done=beats.map(()=>false),p=new T.Vector3()
  const tally:Tally={hits:0,perfect:0,total:beats.length,ratio:0}
  const last=beats.length?beats[beats.length-1].at:0
  let next=0,flash=0,grade=0 as Grade
  const spot=new T.Vector3()
  function settle(i:number,g:Grade,pressed:boolean) {
    done[i]=true
    if(g) {tally.hits++;if(g===2) tally.perfect++}
    if(!o.silent) k.panel.bead(i,g===2?'best':g?'on':'bad')
    flash=1;grade=g
    o.where(beats[i],i,spot)
    o.judge(beats[i],i,g,pressed)
    while(next<beats.length && done[next]) next++
  }
  if(!o.silent) k.panel.beads(beats.length)
  k.panel.clear()
  for(let time=0;time<last+window+.35;) {
    const dt=(yield)*k.pace
    time+=dt
    for(let a=k.panel.take();a;a=k.panel.take()) {
      if(o.ignore?.includes(a)) continue
      const key=alias[a]??a
      let best=-1
      for(let i=next;i<beats.length && beats[i].at-time<window;i++)
        if(!done[i] && Math.abs(beats[i].at-time)<=window && (best<0 || Math.abs(beats[i].at-time)<Math.abs(beats[best].at-time))) best=i
      if(best<0) continue
      const off=Math.abs(beats[best].at-time)
      settle(best,beats[best].key!==key?0:off<=perfect?2:1,true)
    }
    for(let i=next;i<beats.length && beats[i].at+window<time;i++) if(!done[i]) settle(i,0,false)
    o.frame?.(time,dt,next)
    for(let i=next;i<beats.length && beats[i].at-time<lead;i++) {
      if(done[i]) continue
      const u=clamp((beats[i].at-time)/lead,0,1),tone=tones[beats[i].key]
      o.where(beats[i],i,p)
      const a=smooth(1-u,0,.25)
      k.marks.ring(p,size,.42,tone,a*.95,.05,.12)
      k.marks.ring(p,size,.42+.5*u,tone,a*(1-u*.35),.03)
    }
    if(flash>0) {
      flash=Math.max(0,flash-dt*3.4)
      k.marks.ring(spot,size*(1.5-flash*.4),.42+.4*(1-flash),grade===2?0xfff6cd:grade?0xffc354:0xc8424a,flash,.06,grade===2?.35*flash:0)
    }
    const wanted=beats[next]
    k.wish.key=wanted?wanted.key:''
    k.wish.in=wanted?(wanted.at-time)/Math.max(.05,k.pace):9
    k.wish.hold=false
    if(o.stop?.()) break
  }
  k.wish.key=''
  tally.ratio=beats.length?tally.hits/beats.length:0
  return tally
}

/** Halten und loslassen: Der eigene Ring soll im Band des Ziels bleiben. Grundlage für Last und Atem. */
export function holding(k:Kit,o:{rise:number,fall:number,inertia:number}) {
  let value=0,speed=0
  return {
    get value() {return value},
    set(v:number) {value=v;speed=0},
    step(dt:number,target:number) {
      const on=k.panel.anyHeld
      while(k.panel.take()) {/* Flanken braucht diese Steuerung nicht. */}
      speed=T.MathUtils.damp(speed,on?o.rise:-o.fall,o.inertia,dt)
      value=clamp(value+speed*dt,0,1)
      if((value===0 && speed<0) || (value===1 && speed>0)) speed=0
      k.wish.key='light';k.wish.hold=true
      k.wish.in=value+speed*.09<target?0:9
      return value
    }
  }
}

/** Gleichmäßiger Pfad, zum Beispiel für Sprünge zwischen zwei Punkten. */
export function arc(from:T.Vector3,to:T.Vector3,height:number,k:number,out:T.Vector3) {
  out.lerpVectors(from,to,k)
  out.y=mix(from.y,to.y,k)+height*4*k*(1-k)
  return out
}

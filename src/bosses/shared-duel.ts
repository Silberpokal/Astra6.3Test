import * as T from 'three/webgpu'
import { type Blow, type Shot, stage } from '../contracts'
import { clamp, mix, smooth, type Point } from '../geometry'
import type { BossContext } from './kit'

/** Ablauf als Generator: `const dt=yield` wartet ein Bild. */
export type Play=Generator<void,void,number>
export const ease={
  in:(u:number)=>u*u*u,out:(u:number)=>1-(1-u)**3,soft:(u:number)=>u*u*(3-2*u),
  back:(u:number)=>1+2.7*(u-1)**3+1.7*(u-1)**2,line:(u:number)=>u
}
export function* wait(seconds:number,each?:(u:number,dt:number)=>void):Play {
  for(let t=0;t<seconds;) {
    const dt=yield
    t+=dt
    each?.(Math.min(1,t/seconds),dt)
  }
}
export const angleTo=(a:{x:number,z:number},b:{x:number,z:number})=>Math.atan2(b.x-a.x,b.z-a.z)
export const turn=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))

/** Haltungen als Regler: jeder läuft für sich weich zu seinem Ziel, so überlappen sich Bewegungen. */
export function rein<K extends string>(start:Record<K,number>) {
  const v={...start},runs=new Map<K,{from:number,to:number,t:number,s:number,e:(u:number)=>number}>()
  return {v,
    to(goal:Partial<Record<K,number>>,seconds:number,e=ease.soft) {
      for(const key in goal) runs.set(key,{from:v[key],to:goal[key]!,t:0,s:Math.max(.001,seconds),e})
    },
    set(goal:Partial<Record<K,number>>) {for(const key in goal) {runs.delete(key);v[key]=goal[key]!}},
    /** Alles in die Ruhelage, außer den genannten Reglern. */
    rest(seconds:number,...keep:K[]) {
      for(const key in start) if(!keep.includes(key)) runs.set(key,{from:v[key],to:start[key],t:0,s:seconds,e:ease.soft})
    },
    update(dt:number) {
      for(const [key,r] of runs) {
        r.t+=dt
        v[key]=mix(r.from,r.to,r.e(Math.min(1,r.t/r.s)))
        if(r.t>=r.s) runs.delete(key)
      }
    }
  }
}

export type Cut={at:number,from:Point,to?:Point,look:Point,lookTo?:Point,fov?:number,fovTo?:number,blend?:number,ease?:(u:number)=>number}
/** Kamerafahrten relativ zu einem Punkt mit Drehung. Jeder Eintrag gilt bis zum nächsten. */
export function film(origin:{x:number,y:number,z:number}) {
  let current=-1,shot:Shot|null=null
  const place=(out:T.Vector3,a:Point,b:Point,u:number,yaw:number)=>{
    const x=mix(a[0],b[0],u),z=mix(a[2],b[2],u),s=Math.sin(yaw),c=Math.cos(yaw)
    return out.set(origin.x+x*c+z*s,origin.y+mix(a[1],b[1],u),origin.z-x*s+z*c)
  }
  return {
    play(t:number,cuts:readonly Cut[],end:number,yaw=0) {
      let i=cuts.length-1
      while(i>0 && cuts[i].at>t) i--
      const c=cuts[i],u=(c.ease??ease.soft)(clamp((t-c.at)/((cuts[i+1]?.at??end)-c.at),0,1))
      if(i!==current || !shot || stage.shot!==shot) {
        current=i
        shot={eye:new T.Vector3(),look:new T.Vector3(),fov:50,blend:c.blend??0}
      }
      place(shot.eye,c.from,c.to??c.from,u,yaw)
      place(shot.look,c.look,c.lookTo??c.look,u,yaw)
      shot.fov=mix(c.fov??46,c.fovTo??c.fov??46,u)
      stage.shot=shot
    },
    reset() {current=-1;shot=null}
  }
}

export type Move={name:string,run:()=>Play,
  /** Nur wählen, wenn Nami so weit weg ist (Meter). */
  near?:number,far?:number,weight?:number,
  /** Sekunden, bis derselbe Angriff wieder drankommt. */
  again?:number,
  /** Ab dieser Phase und höchstens bis zu dieser. */
  from?:number,until?:number}
export type Rules={
  max:number
  /** Haltungspunkte bis zum Bruch. */
  poise:number
  /** Lebensanteile, bei denen die nächste Phase beginnt. */
  gates:readonly number[]
  moves:readonly Move[]
  /** Pause zwischen zwei Angriffen je Phase. */
  pause:readonly number[]
  /** Laufen, Drehen, Lauern zwischen den Angriffen. */
  roam:(dt:number)=>void
  /** Taumeln nach gebrochener Haltung, läuft `stagger` Sekunden. */
  stagger:number
  broke:()=>void
  /** Aufstehen nach dem Taumeln. */
  rose:()=>void
  /** Bleibt liegen, bis Nami den Todesstoß setzt. */
  fell:()=>void
  /** Schaden anpassen, etwa durch Panzer. Gibt den Faktor zurück. */
  armor?:(blow:Blow)=>number
  /** Nach jedem Treffer, für Blitz und Funken. */
  struck?:(blow:Blow,damage:number)=>void
}

/** Leben, Haltung, Phasen und die Wahl der Angriffe. Der Boss liefert nur noch Gestalt und Abläufe. */
export function duel(c:BossContext,r:Rules) {
  const {view}=c
  Object.assign(view,{max:r.max,hp:r.max,poise:1,phase:1,phases:r.gates.length+1})
  let play:Play|null=null,primed=false,rest=1.1,last='',calm=0,broken=0,fallen=0,alive=true,queue:Move|null=null
  const ready=new Map<string,number>()
  let tell=0,told=0
  const gate=()=>view.max*(r.gates[view.phase-1]??0)

  function start(next:Play|null) {play=next;primed=false}
  function quit() {
    play?.return()
    play=null
    view.cast='';view.charge=0;told=0
  }
  function shatter(forever:boolean) {
    quit()
    c.hazards.clear()
    view.poise=0
    broken=r.stagger
    c.slow(.22,.55)
    stage.shake=Math.max(stage.shake,.5)
    if(forever) {fallen=14;r.fell()}
    else r.broke()
  }
  function hit(blow:Blow) {
    if(!alive) return
    if(fallen) {
      // Der letzte Schlag gehört Nami, gleich mit welcher Technik.
      alive=false
      view.hp=0
      c.slow(.12,.9)
      stage.shake=Math.max(stage.shake,.8)
      r.struck?.({...blow,finisher:true},1)
      return
    }
    const factor=(r.armor?.(blow)??1)*(broken>0 && !blow.finisher?1.25:1)
    const damage=Math.max(0,Math.round(blow.damage*factor)),floor=gate()
    calm=0
    view.hp=Math.max(floor,view.hp-damage)
    r.struck?.(blow,damage)
    if(view.hp<=floor) {
      if(view.phase<view.phases) {
        quit()
        broken=0
        view.poise=1
        view.phase++
        rest=.5
        return
      }
      view.hp=1
      shatter(true)
      return
    }
    if(broken>0) {
      // Todesstoß in die offene Haltung: großer Moment, danach steht er wieder auf.
      if(blow.finisher) {
        broken=Math.min(broken,.9)
        c.slow(.16,.6)
        stage.shake=Math.max(stage.shake,.7)
      }
      return
    }
    view.poise=Math.max(0,view.poise-blow.poise*Math.max(.2,factor)/r.poise)
    if(view.poise<=0) shatter(false)
  }
  function choose() {
    const d=Math.hypot(c.player.x-position.x,c.player.z-position.z)
    const open=r.moves.filter(m=>view.phase>=(m.from??1) && view.phase<=(m.until??9) && (ready.get(m.name)??0)<=0)
    const fit=open.filter(m=>d>=(m.near??0) && d<=(m.far??99) && m.name!==last)
    const list=fit.length?fit:open.filter(m=>m.name!==last)
    let pick=Math.random()*list.reduce((n,m)=>n+(m.weight??1),0)
    return list.find(m=>(pick-=m.weight??1)<=0)??list[0]??r.moves[0]
  }
  let position=c.arena as {x:number,z:number}
  return {
    hit,
    get alive(){return alive},
    get broken(){return broken>0 || fallen>0},
    get fallen(){return fallen>0},
    get busy(){return !!play},
    /** Woran Entfernungen gemessen werden. */
    stand(p:{x:number,z:number}) {position=p},
    /** Name und Balken über dem Angriff; läuft in `seconds` voll. */
    tell(name:string,seconds:number) {view.cast=name;view.charge=0;tell=seconds;told=seconds},
    /** Als Nächstes diesen Angriff, etwa nach einem Phasenwechsel. */
    next(name:string) {queue=r.moves.find(m=>m.name===name)??null;rest=Math.min(rest,.2)},
    /** Haltung von außen schwächen: fester Anteil 0..1. */
    shake(part:number) {
      if(broken>0 || fallen || !alive) return
      calm=0
      view.poise=Math.max(0,view.poise-part)
      if(view.poise<=0) shatter(false)
    },
    heal(n:number) {view.hp=Math.min(view.max*(r.gates[view.phase-2]??1),view.hp+n)},
    fight(dt:number) {
      for(const [name,s] of ready) ready.set(name,s-dt)
      if(told>0) {
        told-=dt
        view.charge=clamp(1-told/tell,0,1)
        if(told<=0) {view.cast='';view.charge=0}
      }
      if(fallen>0) {
        fallen-=dt
        // Niemand soll festhängen: Nach einer Weile sinkt er von selbst.
        if(fallen<=0) {alive=false;view.hp=0}
        return
      }
      if(broken>0) {
        broken-=dt
        if(broken>0) return
        view.poise=1
        rest=.7
        r.rose()
        return
      }
      calm+=dt
      if(calm>5) view.poise=Math.min(1,view.poise+dt*.05)
      if(play) {
        const done=primed?play.next(dt).done:play.next().done
        primed=true
        if(!done) return
        play=null
        rest=r.pause[view.phase-1]??r.pause[r.pause.length-1]
        return
      }
      r.roam(dt)
      rest-=dt
      if(rest>0) return
      const move=queue??choose()
      queue=null
      last=move.name
      ready.set(move.name,move.again??0)
      start(move.run())
    },
    quit
  }
}
export type Duel=ReturnType<typeof duel>

/** Füße, die am Boden bleiben, bis der Körper zu weit weg ist. Dann tritt einer nach dem anderen um. */
export function walker(homes:readonly {name:string,x:number,z:number,group:number}[],o:{stride:number,lift:number,time:number,
  land:(x:number,z:number,speed:number)=>void}) {
  const feet=homes.map(h=>({...h,at:new T.Vector3(),from:new T.Vector3(),goal:new T.Vector3(),u:1}))
  const want=new T.Vector3(),speed=new T.Vector3(),before=new T.Vector3()
  let fresh=true
  function home(f:{x:number,z:number},p:T.Vector3,yaw:number,out:T.Vector3) {
    const s=Math.sin(yaw),c=Math.cos(yaw)
    return out.set(p.x+f.x*c+f.z*s,p.y,p.z-f.x*s+f.z*c)
  }
  return {feet,
    reset() {fresh=true},
    update(p:T.Vector3,yaw:number,dt:number) {
      if(fresh) {
        fresh=false
        before.copy(p)
        for(const f of feet) {home(f,p,yaw,f.at);f.u=1}
      }
      if(dt>0) speed.copy(p).sub(before).divideScalar(dt)
      before.copy(p)
      const pace=Math.min(speed.length(),30),time=o.time/(1+pace*.05)
      const moving=feet.find(f=>f.u<1)?.group??-1
      let late=-1,most=o.stride*(pace>.3?.62:.34)
      for(const [i,f] of feet.entries()) {
        if(f.u<1) continue
        const d=home(f,p,yaw,want).distanceTo(f.at)
        if(d>most) {most=d;late=i}
      }
      if(late>=0 && (moving<0 || most>o.stride*1.5)) for(const f of feet) if(f.group===feet[late].group && f.u>=1) {f.u=0;f.from.copy(f.at)}
      for(const f of feet) {
        if(f.u>=1) continue
        f.u=Math.min(1,f.u+dt/time)
        // Vorausgreifen: Der Fuß landet dort, wo der Körper beim Auftreten sein wird.
        home(f,p,yaw,f.goal).addScaledVector(speed,time*(1-f.u)+time*.45)
        f.goal.y=p.y
        f.at.lerpVectors(f.from,f.goal,ease.soft(f.u))
        f.at.y=p.y+Math.sin(Math.PI*f.u)*o.lift*Math.min(1,.4+pace*.12)
        if(f.u>=1) {f.at.y=p.y;o.land(f.at.x,f.at.z,pace)}
      }
    }}
}

/** Nami nicht durch Beine und Leiber laufen lassen: sanft nach außen schieben. */
export function block(player:T.Vector3,x:number,z:number,radius:number,top=99) {
  const dx=player.x-x,dz=player.z-z,d=Math.hypot(dx,dz)
  if(d>=radius || player.y>top) return false
  const k=d>.01?radius/d:0
  player.x=x+(k?dx*k:radius)
  player.z=z+(k?dz*k:0)
  return true
}
export const pulse=(t:number,a:number,b:number,c:number,d:number)=>smooth(t,a,b)*(1-smooth(t,c,d))

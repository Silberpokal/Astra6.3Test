import { Vector3 } from 'three/webgpu'
import { abilities, arms, ranks, type Echo, type FieldKind, type Move, type ShotKind, type Strike, type Volley } from './arms'
import { guardians, has, maxLife, type Save } from './campaign'
import { emit, skill, stage, type Attack, type Blow, type Defence, type Target } from './contracts'
import { clamp } from './geometry'
import { sites } from './sites'
import { floor } from './terrain'

// Übergang: Der alte Bosskampf steht ganz unten in duel() und entfällt, sobald src/bosses ihn nicht mehr ruft.
type Pattern='roots'|'wave'|'dive'|'ember'|'tide'|'frost'|'stars'
export type Danger={x:number,z:number,angle:number,width:number,length:number,inner:number}
export function inside(area:Danger,p:Vector3) {
  const x=p.x-area.x,z=p.z-area.z
  if(area.length) {
    const c=Math.cos(area.angle),s=Math.sin(area.angle)
    return Math.abs(x*c-z*s)<area.width && Math.abs(x*s+z*c)<area.length
  }
  const d=Math.hypot(x,z)
  return d>=area.inner && d<=area.width
}

/** Was im Kampf sichtbar oder hörbar wird. resonance.ts zeichnet daraus Funken, Risse und Wind. */
export type FlashKind='swing'|'contact'|'hit'|'kill'|'break'|'parry'|'block'|'perfect'|'dodge'|'hurt'|'burst'|'shot'|
  'fizzle'|'warn'|'skill'|'land'|'breath'|'charged'|'step'|'swap'|'empty'
export type Flash={kind:FlashKind,x:number,y:number,z:number,angle:number,power:number,weapon:number,
  strike:Strike|null,field:FieldKind|null,id:number,damage:number}
export type Shot={on:boolean,kind:ShotKind,pos:Vector3,vel:Vector3,age:number,life:number,radius:number,pierce:boolean,
  homing:number,damage:number,poise:number,push:number,lift:number,weapon:number,target:Target|null,hits:Set<Target>}
export type Field={on:boolean,kind:FieldKind,x:number,y:number,z:number,angle:number,wait:number,radius:number,
  damage:number,poise:number,push:number,lift:number,weapon:number,follow:boolean}

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
/** Fenster in echten Kampfsekunden. */
const perfectTime=.18,parryTime=.2,windParryTime=.31,parryPose=.46,rollTime=.5,linkTime=.62
const stormStep=.15

export function combat(s:Save,sound:(tone:number,high?:boolean)=>void) {
  const targets=new Set<Target>()
  const foe=new Vector3(),here=new Vector3()
  const intent={grounded:true,flying:false,heavy:false,guard:false,dir:new Vector3(),yaw:0}
  const motion={steer:1,lunge:new Vector3(),lift:0,hang:1,fall:0,facing:null as number|null,haste:1}
  const cooldowns=new Array<number>(abilities.length).fill(0)
  const slots=[-1,-1,-1,-1]
  const drill:{moves:readonly Move[],hits:number}={moves:[],hits:0}
  const maxEnergy=()=>100+6*s.focus
  const state={
    index:-1,life:maxLife(s),energy:maxEnergy(),maxEnergy:maxEnergy(),
    move:'' as Move|'',progress:0,strike:null as Strike|null,combo:0,finisher:false,execution:false,load:0,skill:-1,link:0,
    hurt:0,guard:false,riposte:0,boost:0,heart:0,petals:0,thread:0,
    streak:0,streakTime:0,rank:0,tense:0,notice:'',noticeTime:0,damage:0,flash:0,cooldown:0,
    result:'' as ''|'victory'|'defeat'|'retreat',
    // Nur alter Bosskampf:
    hp:0,pattern:'roots' as Pattern,cast:'',charge:0,burst:0,facing:0,phase:1,stun:0,outside:0,farewell:0
  }
  let target:Target|null=null,aim=0,time=0
  let timer=0,duration=1,fired=0,times:number[]=[]
  let dash=0,dashTime=0,dashFrom=0,hops=0,held=0,loaded=false,falling=false,peak=0
  let grace=0,shield=0,deck=0
  const shove=new Vector3(),stride=new Vector3(),last=new Vector3(),probe=new Vector3(),path=new Vector3()
  let buffer:{move:Move,slot:number,at:number}|null=null
  const struck=new Set<Target>(),route:Target[]=[]
  let routeIndex=0,petalWait=0

  // ------------------------------------------------------------------ Melder, Klang, Zeitlupe

  const watchers=new Set<(flash:Flash)=>void>()
  const note:Flash={kind:'swing',x:0,y:0,z:0,angle:0,power:1,weapon:0,strike:null,field:null,id:-1,damage:0}
  function tell(kind:FlashKind,at:{x:number,y:number,z:number},power=1,more:Partial<Flash>={}) {
    if(!watchers.size) return
    note.kind=kind;note.x=at.x;note.y=at.y;note.z=at.z;note.power=power
    note.angle=aim;note.weapon=s.weapon;note.strike=state.strike;note.field=null;note.id=-1;note.damage=0
    Object.assign(note,more)
    for(const watcher of watchers) watcher(note)
  }
  const tones:{at:number,hz:number,high:boolean}[]=[]
  /** Kleine Figur aus Tönen; `every` Sekunden Abstand in echter Zeit. */
  function chord(hz:readonly number[],high=true,every=0) {
    hz.forEach((tone,i)=>{
      if(!i || !every) sound(tone,high)
      else if(tones.length<24) tones.push({at:clockNow+i*every,hz:tone,high})
    })
  }
  function call(text:string,seconds=1) {state.notice=text;state.noticeTime=seconds}

  // Zeitlupe läuft in echter Zeit, denn die Spielzeit steht während der Trefferpause fast still.
  const slows:{value:number,left:number}[]=[]
  let mine=1,clockNow=0,before=0
  /** Echte Sekunden. Testseiten dürfen die Uhr ersetzen. */
  const timing={now:()=>performance.now()/1000}
  function slow(value:number,seconds:number) {
    if(slows.length<8) slows.push({value,left:seconds})
  }
  const shake=(metres:number)=>{stage.shake=Math.max(stage.shake,metres)}
  /** Sekunden ohne Laufwunsch. */
  let rested=0
  /** Läuft je Bild. `facing` ist Namis sichtbare Blickrichtung: Ohne Ziel und ohne Eingabe schlägt sie dorthin. */
  function frame(facing?:number) {
    if(facing!==undefined && !state.move && rested>.2) aim=facing
    const now=timing.now(),real=before?clamp(now-before,0,.1):0
    if(real<=0 && before) return
    before=now
    clockNow+=real
    for(let i=tones.length-1;i>=0;i--) if(tones[i].at<=clockNow) {sound(tones[i].hz,tones[i].high);tones.splice(i,1)}
    state.thread=Math.max(0,state.thread-real)
    let wanted=state.thread>0?.35:1
    for(let i=slows.length-1;i>=0;i--) {
      slows[i].left-=real
      if(slows[i].left<=0) slows.splice(i,1)
      else wanted=Math.min(wanted,slows[i].value)
    }
    // Hat eine Szene oder ein Boss die Zeit selbst gestellt, bleibt deren Wert stehen.
    if(wanted===mine && wanted===1) return
    if(stage.slow===mine || stage.slow===1) stage.slow=wanted
    mine=wanted
  }

  // ------------------------------------------------------------------ Werte aus dem Training

  const knows=(id:number)=>has(s.skills,id) || (id<3 && s.training>id)
  const mighty=()=>(1+.06*s.power)*(1+.035*state.rank)*(state.heart>0?1.5:1)
  function spend(cost:number) {
    if(state.energy<cost) {
      call('Zu wenig Kraft',.7)
      sound(92)
      tell('empty',here)
      return false
    }
    state.energy-=cost
    return true
  }
  const gain=(n:number)=>{state.energy=Math.min(state.maxEnergy,state.energy+n*(state.heart>0?2:1))}
  const heal=(n:number)=>{if(state.life>0) state.life=Math.min(maxLife(s),state.life+n)}
  // Das Feld `slots` im Spielstand ist freiwillig (je 4 Bit: Nummer + 1).
  const store=s as Save & {slots?:number}
  function equip(slot:number,id:number) {
    if(slot<0 || slot>3 || (id>=0 && (!abilities[id]?.active || !knows(id)))) return false
    const old=slots.indexOf(id)
    if(id>=0 && old>=0) slots[old]=slots[slot]
    slots[slot]=id
    if(typeof store.slots==='number') store.slots=slots.reduce((mask,n,i)=>mask|(n+1)<<(4*i),0)
    return true
  }
  let learned=-1
  function refreshSlots() {
    if(learned===s.skills) return
    learned=s.skills
    if(typeof store.slots==='number' && store.slots>0) for(let i=0;i<4;i++) {
      const id=(store.slots>>(4*i)&15)-1
      slots[i]=id>=0 && abilities[id]?.active && knows(id)?id:-1
    }
    for(const a of abilities) if(a.active && knows(a.id) && !slots.includes(a.id)) {
      const free=slots.indexOf(-1)
      if(free>=0) slots[free]=a.id
    }
    for(let i=0;i<4;i++) if(slots[i]>=0 && !knows(slots[i])) slots[i]=-1
  }

  // ------------------------------------------------------------------ Zielhilfe

  const gap=(t:Target)=>Math.hypot(t.position.x-here.x,t.position.z-here.z)-t.radius
  const bearing=(x:number,z:number)=>Math.atan2(x-here.x,here.z-z)
  const reachable=(t:Target,height=2.4)=>t.position.y<here.y+height && t.position.y+t.height>here.y-1.1
  const broken=(t:Target)=>t.broken ?? (!!stage.boss && stage.boss.max>0 && stage.boss.poise<=0 && stage.boss.name===t.name)
  function wish() {
    if(intent.dir.lengthSq()>.09) return Math.atan2(intent.dir.x,-intent.dir.z)
    return aim
  }
  /** Das sinnvollste Ziel: nah, in gewünschter Richtung, am liebsten das bisherige. */
  function pick(range:number) {
    const pushed=intent.dir.lengthSq()>.09,want=pushed?wish():intent.yaw
    let best:Target|null=null,score=Infinity
    for(const t of targets) {
      if(!t.alive) continue
      const d=Math.max(0,gap(t))
      if(d>range || Math.abs(t.position.y-here.y)>Math.max(7,range*.6)+t.height) continue
      const off=Math.abs(wrap(bearing(t.position.x,t.position.z)-want))
      if(off>1.9 && pushed && d>1.6) continue
      const value=d/range+off*(pushed?.62:.3)-(t===target?.2:0)-(broken(t)?.25:0)
      if(value<score) {score=value;best=t}
    }
    return best
  }
  function face(t:Target|null) {
    aim=t?bearing(t.position.x,t.position.z):wish()
    motion.facing=aim
  }

  // ------------------------------------------------------------------ Treffer austeilen

  let batch=0
  function land(t:Target,damage:number,poise:number,push:number,o:{finisher?:boolean,lift?:number,weapon?:number,from?:Vector3,quiet?:boolean}={}) {
    const was=broken(t),from=new Vector3().copy(o.from??here)
    const blow:Blow={damage:Math.max(1,Math.round(damage)),poise:Math.round(poise),from,push,
      weapon:o.weapon??s.weapon,finisher:!!o.finisher,lift:o.lift??0}
    t.hit(blow)
    const angle=Math.atan2(t.position.x-from.x,from.z-t.position.z)
    probe.set(t.position.x-Math.sin(angle)*t.radius*.7,
      clamp(here.y+1.15,t.position.y+.2,t.position.y+Math.max(.3,t.height*.8)),t.position.z+Math.cos(angle)*t.radius*.7)
    state.damage=blow.damage
    // Die Zahl steht in der Welt (resonance.ts); das Feld der Anzeige bleibt dem alten Bosskampf.
    if(state.index>=0 && !stage.boss) state.flash=.34
    state.tense=4
    tell('hit',probe,clamp(blow.damage/26,.45,3.4),{angle,damage:blow.damage,weapon:blow.weapon,id:o.finisher?1:0})
    if(!t.alive) {
      gain(8)
      tell('kill',probe,1.6,{angle})
      slow(.16,.14)
      shake(.16)
      chord([131,196,262],true,.05)
    } else if(!was && broken(t)) {
      call('Haltung gebrochen',1.3)
      tell('break',probe,2,{angle})
      slow(.22,.3)
      shake(.2)
      chord([880,660,440],true,.06)
    }
    if(o.quiet) return
    state.streak++
    state.streakTime=2.8+.35*state.rank
    while(state.rank<ranks.length-1 && state.streak>=ranks[state.rank+1].from) {
      state.rank++
      call(ranks[state.rank].name,.9)
      chord([392,494,587,784].slice(0,state.rank+1),true,.06)
    }
    if(batch++<3) gain(poise>=20?5:3)
  }
  function strength() {
    const n=mighty()*(state.boost>0?1.6:1)*(state.riposte>0?1.5:1)*(state.execution?2.4:1)*
      (state.finisher && has(s.mastery,s.weapon)?1.2:1)*(1+.5*state.load)
    return n
  }
  function within(st:Strike,t:Target,reach:number) {
    if(!reachable(t,st.motion==='rise' || st.form==='ring'?3.4:st.motion==='slam'?3:2.5)) return false
    const x=t.position.x-here.x,z=t.position.z-here.z,d=Math.hypot(x,z)
    const along=x*Math.sin(aim)-z*Math.cos(aim),across=x*Math.cos(aim)+z*Math.sin(aim)
    switch(st.form) {
      case 'ring': return d-t.radius<=reach
      case 'arc': return d-t.radius<=reach && (d<t.radius+.7 ||
        Math.abs(Math.atan2(across,along))<st.spread+Math.asin(Math.min(1,t.radius/d)))
      case 'line': return Math.abs(across)<st.spread+t.radius && along>-t.radius-.2 && along-t.radius<reach
      case 'burst': return Math.hypot(along-st.reach,across)<st.spread+t.radius
      default: return false
    }
  }
  function contact(st:Strike,k:number,final:boolean) {
    const arm=arms[s.weapon],force=strength(),drop=falling?1+Math.min(1,Math.max(0,peak-here.y)/9):1
    const ranged=1+.12*Math.min(1,state.load)
    let count=0
    batch=0
    for(const t of [...targets]) {
      if(!t.alive || !within(st,t,st.reach*ranged)) continue
      count++
      land(t,arm.power*st.power*force*drop,st.poise*(state.riposte>0?1.6:1)*(1+.5*state.load)*(state.execution?.4:1),st.push,
        {finisher:state.finisher||state.execution,lift:state.move==='air' && st.lift>=0?Math.max(5.2,st.lift):st.lift})
    }
    tell('contact',here,(st.power>=1.6?1.5:1)*drop*(count?1.15:1),{strike:st,id:k,damage:count})
    if(st.form==='burst' || st.motion==='slam') shake(st.poise>=40?.26:.1)
    if(count) {
      const weight=clamp(st.poise/40,.3,1.4)
      slow(.05,(state.execution?.16:.035+.05*weight)*(st.more?.55:1))
      shake(.045+.1*weight)
      sound(arm.tone*(state.finisher?.5:.75),true)
      if(st.poise>=30) sound(58,true)
      if(st.lift>=8 && intent.grounded) motion.lift=9.2
    }
    if(st.volley && !k) fire(st.volley,arm.power*force,st.poise*.6,st.push,st.lift)
    if(st.echo && final) echo(st.echo,arm.power*force,st)
    if(state.finisher && final) bonus()
    if(final) {state.boost=state.riposte=0;falling=false}
  }
  function bonus() {
    if(s.weapon===0) gain(40)
    if(s.weapon===1) heal(12)
    if(s.weapon===3) cooldowns[skill.call]=0
  }

  const shots:Shot[]=Array.from({length:44},()=>({on:false,kind:'arrow' as ShotKind,pos:new Vector3(),vel:new Vector3(),age:0,life:1,
    radius:.5,pierce:false,homing:0,damage:0,poise:0,push:0,lift:0,weapon:0,target:null,hits:new Set<Target>()}))
  function fire(v:Volley,power:number,poise:number,push:number,lift:number,from=here,angle=aim) {
    const goal=target?.alive?target:null
    for(let i=0;i<v.count;i++) {
      const shot=shots.find(item=>!item.on)
      if(!shot) return
      const full=v.fan*v.count>5.5,a=angle+(full?i*v.fan:(i-(v.count-1)/2)*v.fan)
      shot.on=true
      shot.kind=v.kind;shot.age=0;shot.life=v.life;shot.radius=v.radius;shot.pierce=!!v.pierce;shot.homing=full?0:v.homing??0
      shot.damage=power*v.power;shot.poise=poise;shot.push=push;shot.lift=lift;shot.weapon=s.weapon
      shot.target=goal;shot.hits.clear()
      // Auf Höhe der Hände, dort liegen Pfeil, Klinge und Fächer.
      shot.pos.set(from.x+Math.sin(a)*.7,from.y+1,from.z-Math.cos(a)*.7)
      shot.vel.set(Math.sin(a),0,-Math.cos(a))
      if(goal && !full) {
        const rise=goal.position.y+goal.height*.5-shot.pos.y,run=Math.max(1.5,Math.hypot(goal.position.x-from.x,goal.position.z-from.z))
        shot.vel.y=clamp(rise/run,-1.1,1.1)
      } else if(!intent.grounded) shot.vel.y=-.25
      shot.vel.normalize().multiplyScalar(v.speed)
      tell('shot',shot.pos,v.radius,{angle:a,weapon:s.weapon,id:v.count})
    }
  }
  function flyShots(dt:number) {
    for(const shot of shots) {
      if(!shot.on) continue
      shot.age+=dt
      if(shot.age>shot.life) {shot.on=false;continue}
      if(shot.homing && shot.target?.alive && !shot.hits.has(shot.target)) {
        const goal=shot.target,speed=shot.vel.length()
        path.set(goal.position.x,goal.position.y+goal.height*.5,goal.position.z).sub(shot.pos).normalize()
        shot.vel.addScaledVector(path,speed*dt*shot.homing*9).setLength(speed)
      }
      shot.pos.addScaledVector(shot.vel,dt)
      for(const t of [...targets]) {
        if(!t.alive || shot.hits.has(t)) continue
        const y=clamp(shot.pos.y,t.position.y,t.position.y+t.height)
        if(Math.hypot(shot.pos.x-t.position.x,shot.pos.y-y,shot.pos.z-t.position.z)>t.radius+shot.radius) continue
        shot.hits.add(t)
        batch=0
        path.copy(shot.pos).addScaledVector(shot.vel,-.05)
        land(t,shot.damage,shot.poise,shot.push,{lift:shot.lift,weapon:shot.weapon,from:path})
        if(shot.kind==='ember') burn(t,shot.damage*.28)
        if(shot.kind==='arrow' || shot.kind==='star') {slow(.08,.03);sound(shot.kind==='star'?196:330,true)}
        if(!shot.pierce) {shot.on=false;break}
      }
      if(shot.on && shot.pos.y<floor(shot.pos.x,shot.pos.z)+.04 && !deck) {
        tell('fizzle',shot.pos,shot.radius,{weapon:shot.weapon})
        shot.on=false
      }
    }
  }

  const fields:Field[]=Array.from({length:44},()=>({on:false,kind:'quake' as FieldKind,x:0,y:0,z:0,angle:0,wait:0,radius:1,damage:0,
    poise:0,push:0,lift:0,weapon:0,follow:false}))
  const ground=(x:number,z:number)=>deck || floor(x,z)
  function field(kind:FieldKind,x:number,z:number,wait:number,radius:number,damage:number,poise:number,push:number,o:{lift?:number,follow?:boolean,angle?:number}={}) {
    const f=fields.find(item=>!item.on)
    if(!f) return
    f.on=true
    f.kind=kind;f.x=x;f.z=z;f.y=ground(x,z);f.wait=wait;f.radius=radius;f.damage=damage;f.poise=poise;f.push=push
    f.lift=o.lift??0;f.follow=!!o.follow;f.angle=o.angle??aim;f.weapon=s.weapon
  }
  function echo(e:Echo,power:number,st:Strike) {
    const goal=target?.alive?target:null
    for(let i=0;i<e.count;i++) {
      let x=here.x,z=here.z
      if(e.kind==='star') {
        const a=i*2.4,r=i?1+.42*i:0
        x=(goal?goal.position.x:here.x+Math.sin(aim)*9)+Math.cos(a)*r
        z=(goal?goal.position.z:here.z-Math.cos(aim)*9)+Math.sin(a)*r
      } else if(e.step) {
        const d=(st.form==='burst'?st.reach:1.6)+e.step*(i+(e.step>0?.6:0))
        x+=Math.sin(aim)*d;z-=Math.cos(aim)*d
      } else if(st.form==='burst') {x+=Math.sin(aim)*st.reach;z-=Math.cos(aim)*st.reach}
      const lift={geyser:7,fire:2,star:0,shadow:0,thunder:0,mist:1,petal:0,quake:4,ghost:3}[e.kind]
      field(e.kind,x,z,e.delay+e.every*i,e.radius,power*e.power,st.poise*.3,e.kind==='mist'?-7:e.kind==='shadow'?1:st.push*.5,
        {lift,angle:aim+(e.kind==='shadow'?i*1.9:0)})
    }
  }
  function runFields(dt:number) {
    for(const f of fields) {
      if(!f.on) continue
      if(f.follow) {f.x=here.x;f.z=here.z;f.y=ground(f.x,f.z)}
      f.wait-=dt
      if(f.wait>0) continue
      f.on=false
      path.set(f.x,f.y,f.z)
      let count=0
      batch=0
      for(const t of [...targets]) {
        if(!t.alive || Math.hypot(t.position.x-f.x,t.position.z-f.z)>f.radius+t.radius) continue
        if(t.position.y>f.y+4.5 || t.position.y+t.height<f.y-1.5) continue
        count++
        land(t,f.damage,f.poise,f.push,{lift:f.lift,weapon:f.weapon,from:path})
        if(f.kind==='fire') burn(t,f.damage*.25)
        if(f.kind==='petal') heal(2)
      }
      tell('burst',path,f.radius,{field:f.kind,angle:f.angle,weapon:f.weapon,damage:count})
      if(f.kind==='quake' || f.kind==='thunder' || f.kind==='geyser') shake(f.kind==='quake'?.24:.1)
      if(f.kind==='quake') sound(48+f.radius*2,true)
      else if(f.kind==='thunder') chord([92,740],true)
      else if(f.kind==='star') sound(784+f.radius*60+Math.random()*200)
      else if(f.kind==='shadow') sound(110)
      if(count) slow(.12,.03)
    }
  }

  const burns:{t:Target|null,left:number,next:number,damage:number}[]=Array.from({length:16},()=>({t:null,left:0,next:0,damage:0}))
  function burn(t:Target,damage:number) {
    const b=burns.find(item=>item.t===t) ?? burns.find(item=>!item.t)
    if(!b) return
    b.t=t;b.left=3;b.damage=Math.max(1,damage)
    if(b.next<=0) b.next=.5
  }
  function runBurns(dt:number) {
    for(const b of burns) {
      if(!b.t) continue
      b.left-=dt;b.next-=dt
      if(!b.t.alive || b.left<=0 || !targets.has(b.t)) {b.t=null;b.next=0;continue}
      if(b.next>0) continue
      b.next=.5
      land(b.t,b.damage,0,0,{quiet:true,weapon:5,from:b.t.position})
    }
  }

  // ------------------------------------------------------------------ Bewegungen beginnen

  function clear() {
    state.move='';state.strike=null;state.finisher=state.execution=state.guard=false
    state.skill=-1;state.load=state.progress=0
    falling=loaded=false
    held=timer=dash=dashTime=dashFrom=0
    motion.fall=0
  }
  function breakChain() {
    clear()
    buffer=null
    state.combo=state.link=0
    practice()
  }
  function practice(moves:readonly Move[]=[]) {drill.moves=moves;drill.hits=0}

  function enter(move:Move,seconds:number) {
    clear()
    state.move=move
    duration=seconds
    fired=0
    times=[]
    state.tense=Math.max(state.tense,2.5)
  }
  function perform(move:Move,st:Strike) {
    const arm=arms[s.weapon],ranged=st.form==='none' || !!st.volley
    target=pick(ranged?Math.max(16,arm.reach):st.reach+3.4)
    enter(move,st.time)
    state.strike=st
    times=[st.contact,...(st.more??[])]
    struck.clear()
    face(target)
    // Der Schritt endet vor dem Ziel; fehlt ein kleines Stück, reicht er bis dorthin.
    const room=target?gap(target)-.75:Infinity
    dash=st.lunge<=0?st.lunge:target?clamp(room,0,Math.max(st.lunge,Math.min(st.lunge+2.4,room-st.reach*.55))):st.lunge
    dashTime=st.contact*st.time
    sound(arm.tone*(1.5+.16*state.combo)*(st.power>=1.9?.7:1))
    tell('swing',here,st.power,{strike:st})
  }
  const chained=()=>state.link>0 && state.combo>0
  function launch(move:Move,slot:number):boolean {
    const arm=arms[s.weapon],air=!intent.grounded
    if(move==='light' && air) move='air'
    if(move==='heavy' && air) move='plunge'
    switch(move) {
      case 'light': {
        const n=chained()?state.combo%arm.chain.length:0
        state.combo=n+1
        perform('light',arm.chain[n])
        state.link=duration+linkTime
        return true
      }
      case 'heavy': {
        const victim=pick(6.5)
        if(victim && broken(victim)) {
          perform('heavy',arm.final)
          target=victim
          face(victim)
          dash=Math.max(0,gap(victim)-.8)
          state.execution=state.finisher=true
          state.combo=0
          shield=duration
          slow(.3,.22)
          shake(.1)
          call('Todesstoß',1.2)
          chord([220,330,440,660],true,.05)
          return true
        }
        const n=chained()?state.combo:0,full=n>=arm.chain.length
        const st=!n?arm.heavy:full?arm.final:arm.branch[n-1]??arm.heavy
        perform('heavy',st)
        state.finisher=full
        if(full) {call(st.name,1.1);sound(arm.tone*3,true)}
        state.combo=0
        state.link=0
        return true
      }
      case 'air': {
        if(hops>=arm.air.length*(knows(skill.airCombo)?2:1)) return false
        perform('air',arm.air[hops%arm.air.length])
        hops++
        motion.lift=2.4
        return true
      }
      case 'plunge':
        perform('plunge',arm.plunge)
        falling=true
        peak=here.y
        motion.lift=3.4
        return true
      case 'roll': {
        const cost=Math.min(10,state.energy),tired=cost<10
        state.energy-=cost
        const a=intent.dir.lengthSq()>.04?wish():target?.alive?bearing(target.position.x,target.position.z)+Math.PI:aim+Math.PI
        enter('roll',rollTime)
        aim=a
        motion.facing=intent.dir.lengthSq()>.04?a:wrap(a+Math.PI)
        dash=tired?3.4:4.9
        dashTime=rollTime*.86
        sound(tired?150:190)
        tell('dodge',here,1,{angle:a})
        return true
      }
      case 'parry':
        target=pick(9)
        enter('parry',parryPose)
        face(target)
        sound(520)
        return true
      case 'call':
        if(!knows(skill.call) || cooldowns[skill.call]>0) return false
        enter('call',abilities[skill.call].time)
        target=pick(19)
        face(target)
        cooldowns[skill.call]=abilities[skill.call].cooldown*(1-.03*s.focus)
        state.skill=skill.call
        times=[.5]
        chord([330,494,660],true,.07)
        tell('skill',here,1,{id:skill.call})
        return true
      case 'skill': {
        const id=slots[slot]??-1
        if(id<0 || !knows(id)) return false
        if(cooldowns[id]>0) {call(`${abilities[id].name} · ${Math.ceil(cooldowns[id])} s`,.7);return false}
        if(!spend(abilities[id].cost)) return false
        return cast(id)
      }
    }
  }

  function cast(id:number) {
    const a=abilities[id]
    enter('skill',a.time)
    state.skill=id
    cooldowns[id]=a.cooldown*(1-.03*s.focus)
    target=pick(id===skill.stormstep?15:id===skill.lance?13:7)
    face(target)
    struck.clear()
    call(a.name,1.1)
    switch(id) {
      case skill.airCombo:
        times=[.14,.28,.42,.56,.7]
        motion.lift=9.6
        hops=0
        chord([262,330,392,523,659],false,.08)
        break
      case skill.lance:
        times=[.34,.72]
        shield=a.time*.85
        chord([196,294,440,880],true,.07)
        break
      case skill.petals: times=[.42];chord([523,659,784,988],true,.07);break
      case skill.quake: times=[.5];motion.lift=intent.grounded?5.5:2;chord([98,82,65],true,.1);break
      case skill.thread: times=[.4];chord([988,784,659,523,392],true,.06);break
      case skill.heart: times=[.48];shield=a.time+.6;slow(.4,.4);chord([262,330,392,523,659,784],true,.08);break
      case skill.stormstep: {
        route.length=0
        routeIndex=0
        for(const t of [...targets].filter(t=>t.alive && gap(t)<15).sort((x,y)=>gap(x)-gap(y)).slice(0,5)) route.push(t)
        const hopsTotal=route.length===1?3:route.length===2?4:Math.max(1,route.length)
        duration=.16+hopsTotal*stormStep+.12
        times=Array.from({length:hopsTotal},(_,i)=>(.16+i*stormStep)/duration)
        shield=duration
        chord([440,587],true,.05)
        break
      }
    }
    tell('skill',here,1,{id})
    return true
  }
  const scale=()=>mighty()*(1+.05*s.focus)
  function around(radius:number,damage:number,poise:number,push:number,lift=0) {
    batch=0
    let count=0
    for(const t of [...targets]) if(t.alive && gap(t)<radius && reachable(t,4.5)) {count++;land(t,damage,poise,push,{lift})}
    return count
  }
  /** Drachenlanze: jedes Ziel, an dem Nami vorbeirast, genau einmal. */
  function pierce() {
    for(const t of [...targets]) {
      if(!t.alive || struck.has(t) || gap(t)>1.7 || !reachable(t,3.4)) continue
      struck.add(t)
      batch=0
      land(t,48*scale(),46,4,{lift:5})
      slow(.1,.05)
      shake(.12)
      sound(220,true)
    }
  }
  function unleash(id:number,k:number) {
    const force=scale()
    switch(id) {
      case skill.call: {
        if(target?.alive) face(target)
        batch=0
        for(const t of [...targets]) {
          if(!t.alive) continue
          const x=t.position.x-here.x,z=t.position.z-here.z
          const along=x*Math.sin(aim)-z*Math.cos(aim),across=x*Math.cos(aim)+z*Math.sin(aim)
          if(along>-.5 && along-t.radius<19 && Math.abs(across)<1.7+t.radius && Math.abs(t.position.y-here.y)<9+t.height)
            land(t,34*force,26,6)
        }
        if(knows(skill.breath)) heal(18)
        shake(.14)
        chord([165,82],true)
        break
      }
      case skill.airCombo:
        around(4.6,11*force,9,-2.5,k<4?5.5:-13)
        if(k===4) {shake(.18);sound(98,true)}
        break
      case skill.lance:
        if(!k) {dash=12;dashTime=.27;dashFrom=timer;shake(.1);sound(660,true);tell('step',here,1,{id})}
        else fire({kind:'gale',count:1,fan:0,speed:30,radius:1.8,life:.42,pierce:true,power:1},26*force,24,9,0)
        break
      case skill.petals: state.petals=5;petalWait=0;tell('burst',here,5.4,{field:'petal'});break
      case skill.quake:
        for(let i=0;i<3;i++) field('quake',here.x,here.z,i*.24,4.2+i*3.3,30*force,44,7,{lift:6})
        if(!intent.grounded) motion.fall=30
        break
      case skill.thread: state.thread=4.5;shake(.06);tell('burst',here,6,{field:'mist',id});break
      case skill.heart:
        around(13,92*force,120,15,8)
        heal(40)
        state.heart=9
        state.energy=state.maxEnergy
        tell('burst',here,13,{field:'star',id})
        slow(.12,.35)
        shake(.5)
        chord([65,131,523,784,1047],true)
        break
      case skill.stormstep: {
        let t:Target|undefined
        for(let i=0;i<route.length && !t;i++) {
          const next=route[(routeIndex+i)%route.length]
          if(next.alive) {t=next;routeIndex+=i+1}
        }
        tell('step',here,1,{id})
        if(t) {
          target=t
          face(t)
          // Hindurch und ein Stück dahinter; der Treffer fällt beim Durchqueren.
          dash=Math.hypot(t.position.x-here.x,t.position.z-here.z)+t.radius+1.2
          batch=0
          land(t,24*force,18,1,{finisher:k===times.length-1})
        } else dash=8
        dashTime=stormStep*.8
        timer=Math.max(timer,0)
        dashFrom=timer
        sound(587+k*88,true)
        shake(.07)
        break
      }
    }
  }
  // ------------------------------------------------------------------ Eingabe

  const scene=()=>stage.mode==='title' || stage.mode==='dialogue' || stage.mode==='cinematic'
  const finalTime=()=>times.length?times[times.length-1]:.5
  function open(move:Move) {
    const k=state.progress,done=fired>=times.length
    switch(state.move) {
      case '': return true
      case 'roll': return k>(move==='roll'?.72:.56)
      case 'parry': return move==='roll' || (!state.guard && k>.6)
      case 'skill':case 'call':
        if(state.skill===skill.stormstep || state.skill===skill.heart) return done && k>.86
        return done && k>finalTime()+(1-finalTime())*(move==='roll'?.15:.45)
      case 'plunge': return done && k>.8
      default: {
        if(state.execution) return done && k>.8
        if(move==='roll') return !state.finisher || done || k<.2
        if(move==='parry') return done || k<finalTime()-.16
        if(move==='skill' || move==='call') return done
        return done && k>finalTime()+(1-finalTime())*.34
      }
    }
  }
  function use(move:Move,slot=0):boolean {
    if(state.result || intent.flying || scene() || stage.paused) return false
    if(open(move)) {
      buffer=null
      return launch(move,slot)
    }
    buffer={move,slot,at:time}
    return true
  }
  /** Sprung: darf der laufende Schlag abgebrochen werden? */
  function cancel() {
    if(!state.move) return true
    if(state.execution || state.move==='plunge' || state.move==='skill') return false
    if(state.move==='roll'?state.progress<.5:state.move!=='parry' && fired<times.length) return false
    clear()
    buffer=null
    return true
  }
  function swap(step=1) {
    if(state.move && state.move!=='roll' && fired<times.length) return s.weapon
    let id=s.weapon
    do id=(id+step+arms.length)%arms.length; while(!has(s.owned,id))
    if(id===s.weapon) return id
    s.weapon=id
    if(state.combo) state.link=Math.max(state.link,.8)
    call(arms[id].name,.9)
    chord([arms[id].tone*2,arms[id].tone*3],false,.06)
    tell('swap',here,1,{weapon:id})
    return id
  }
  function warn(at:Vector3,seconds:number,unblockable=false) {
    sound(unblockable?233:1175,!unblockable)
    tell('warn',at,seconds,{id:unblockable?1:0})
  }

  // ------------------------------------------------------------------ Nami wird getroffen

  function wound(attack:Attack):Defence {
    if(state.result || scene() || state.execution || shield>0) return 'immune'
    const t=Math.atan2(attack.from.x-here.x,here.z-attack.from.z)
    if(state.move==='roll' && state.progress<.72) {
      if(timer<perfectTime && grace<=0) perfect()
      grace=Math.max(grace,.12)
      return 'dodge'
    }
    if(grace>0) return 'immune'
    if(state.move==='parry' && !attack.unblockable) {
      if(timer<=(knows(skill.parry)?windParryTime:parryTime)) {parried(attack,t);return 'parry'}
      const cost=attack.damage*.7
      motion.facing=aim=t
      if(state.energy>=cost) {
        state.energy-=cost
        state.life=Math.max(1,state.life-Math.round(attack.damage*.2))
        state.hurt=.14
        grace=.25
        shove.set(here.x-attack.from.x,0,here.z-attack.from.z).normalize().multiplyScalar((attack.push??5)*.45)
        tell('block',here,1,{angle:t})
        sound(147,true)
        shake(.07)
        return 'hit'
      }
      call('Deckung gebrochen',1)
    }
    const armoured=state.move==='heavy' && (s.weapon===2 || s.weapon===9) && !attack.unblockable
    const damage=Math.round(attack.damage*(armoured?.7:1)*(state.heart>0?.7:1))
    state.life=Math.max(stage.mode==='training'?1:0,state.life-damage)
    state.hurt=.42
    state.tense=4
    state.streak=Math.floor(state.streak/2)
    while(state.rank>0 && state.streak<ranks[state.rank].from) state.rank--
    grace=.55
    shake(clamp(damage*.011,.08,.34))
    slow(.12,.06)
    sound(73,true)
    tell('hurt',here,clamp(damage/18,.6,2.4),{angle:t,damage})
    // Rufe und Fähigkeiten brechen nur unter unblockbaren Angriffen ab, sonst wäre die Kraft umsonst ausgegeben.
    const steady=armoured || (state.move==='skill' || state.move==='call') && !attack.unblockable && state.life>0
    if(!steady) {
      breakChain()
      path.set(here.x-attack.from.x,0,here.z-attack.from.z)
      if(path.lengthSq()<.01) path.set(Math.sin(aim+Math.PI),0,-Math.cos(aim+Math.PI))
      shove.copy(path.normalize()).multiplyScalar((attack.push??5)*1.15)
      motion.facing=t
    }
    if(state.life>0) return 'hit'
    if(knows(skill.breath) && cooldowns[skill.breath]<=0) {
      state.life=Math.round(maxLife(s)*.35)
      cooldowns[skill.breath]=abilities[skill.breath].cooldown*(1-.03*s.focus)
      shield=1.6
      around(5,8,60,12,4)
      slow(.2,.5)
      call('Zweiter Atem',1.6)
      chord([392,523,659,784,1047],true,.08)
      tell('breath',here,2)
      return 'hit'
    }
    state.result='defeat'
    chord([294,247,196,147],true,.16)
    emit('player:down',{})
    return 'hit'
  }
  function perfect() {
    call('Perfekt',1)
    gain(22)
    grace=.35
    slow(.24,.5)
    chord([784,988,1319],true,.05)
    tell('perfect',here,1)
    if(!knows(skill.afterimage)) return
    state.boost=3
    gain(14)
    field('ghost',here.x,here.z,.42,4.2,26*scale(),30,6,{lift:4})
  }
  function parried(attack:Attack,t:number) {
    clear()
    aim=t
    motion.facing=t
    state.riposte=1.5
    grace=.4
    gain(18)
    call('Parade',.9)
    slow(.14,.2)
    shake(.12)
    chord([1319,1760,880],true,.04)
    tell('parry',here,1,{angle:t})
    let near:Target|null=null,best=7
    for(const item of targets) {
      const d=Math.hypot(item.position.x-attack.from.x,item.position.z-attack.from.z)-item.radius
      if(item.alive && d<best && gap(item)<7) {best=d;near=item}
    }
    if(near) {
      target=near
      batch=0
      land(near,6*mighty(),38,2)
    }
    if(knows(skill.parry)) {
      fire({kind:'gale',count:1,fan:0,speed:34,radius:1.5,life:.7,pierce:true,homing:.4,power:1},30*scale(),34,9,2)
      gain(10)
    }
  }

  // ------------------------------------------------------------------ Schritt

  function strikeStep(dt:number) {
    const st=state.strike!
    // Aufladen: Die Waffe bleibt am höchsten Punkt stehen, solange die Taste gehalten wird.
    if(state.move==='heavy' && st===arms[s.weapon].heavy && !loaded && !state.execution) {
      const top=Math.max(.08,st.contact-.22)
      if(timer/duration>=top) {
        if(intent.heavy && held<2.1) {
          timer=top*duration
          held+=dt
          const full=state.load<1
          state.load=Math.min(1,state.load+dt/.78)
          if(full && state.load>=1) {
            chord([arms[s.weapon].tone*4,arms[s.weapon].tone*6],true,.05)
            shake(.05)
            tell('charged',here,1)
          }
          dash=0
          if(target?.alive) face(target)
          else if(intent.dir.lengthSq()>.09) {aim=wish();motion.facing=aim}
          state.progress=top
          return
        }
        loaded=true
        if(state.load>=1) {
          const big=arms[s.weapon].charged
          perform('heavy',big)
          loaded=true
          state.load=.001
          timer=Math.max(0,big.contact-.2)*big.time
          dashFrom=timer
          dashTime=big.contact*big.time-timer
          call(big.name,1.1)
          sound(arms[s.weapon].tone*.5,true)
        } else if(held>0) {
          dashFrom=timer
          dashTime=Math.max(.05,st.contact*duration-timer)
          dash=st.lunge
        }
        held=0
      }
    }
    if(state.move==='plunge' && falling) {
      const top=Math.max(.1,state.strike!.contact-.1)*duration
      peak=Math.max(peak,here.y)
      if(timer>=top && !intent.grounded && held<3) {
        held+=dt
        timer=top
        motion.fall=31
      } else if(timer>=top) motion.fall=0
    }
    // Bis zum Treffer folgt der Blick dem Ziel.
    if(target?.alive && fired<times.length && state.move!=='plunge') {
      const turn=wrap(bearing(target.position.x,target.position.z)-aim)
      aim+=clamp(turn,-dt*9,dt*9)
      motion.facing=aim
    }
  }
  function tick(step:number,p:Vector3) {
    // Nur der eigene Wunsch dreht den Schlag. Ein Rückstoß oder Versetzen bewegt Nami auch, dreht sie aber nicht um.
    rested=intent.dir.lengthSq()>.09?0:rested+step
    stride.subVectors(p,last)
    last.copy(p)
    here.copy(p)
    const speed=Math.hypot(stride.x,stride.z)/Math.max(step,.001)
    if(!state.move && !rested) aim=wish()
    frame()
    const scaled=state.thread>0 && stage.slow<.5?step*2.4:step
    const dt=scaled*(state.heart>0?1.15:1)
    time+=scaled
    state.maxEnergy=maxEnergy()
    refreshSlots()
    if(intent.grounded) {
      hops=state.move==='air'?hops:0
      const level=p.y-floor(p.x,p.z)
      deck=level>.35 && speed<30?p.y:0
    }
    for(let i=0;i<cooldowns.length;i++) cooldowns[i]=Math.max(0,cooldowns[i]-scaled)
    for(const name of ['boost','hurt','flash','link','riposte','streakTime','noticeTime','tense','heart'] as const)
      state[name]=Math.max(0,state[name]-scaled)
    grace=Math.max(0,grace-step)
    shield=Math.max(0,shield-scaled)
    state.cooldown=cooldowns[skill.call]
    if(!state.noticeTime) state.notice=''
    if(!state.streakTime) state.streak=state.rank=0
    if(!state.link) {if(!state.move) state.combo=0;drill.hits=0}

    motion.lunge.set(0,0,0)
    motion.hang=1
    motion.fall=0
    motion.steer=1
    motion.haste=state.thread>0 && stage.slow<.5?2.2:state.heart>0?1.2:1
    if(!state.move) motion.facing=null

    if(state.move && !state.result) {
      timer+=dt
      if(state.strike) strikeStep(dt)
      if(state.move==='parry') {
        const window=knows(skill.parry)?windParryTime:parryTime
        state.guard=intent.guard && timer>window
        if(state.guard) {
          timer=Math.min(timer,duration*.55)
          if(timer<=window) timer=window+.001
          if(target?.alive) face(target)
        }
      }
      state.progress=Math.min(1,timer/duration)
      while(fired<times.length && state.progress>=times[fired] && state.move) {
        const k=fired++
        if(state.move==='light' || state.move==='heavy') train()
        if(state.strike) contact(state.strike,k,fired===times.length)
        else if(state.skill>=0) unleash(state.skill,k)
      }
      drive()
      if(state.skill===skill.lance && fired===1) pierce()
      if(timer>=duration) {
        const done=state.move
        clear()
        if(done==='roll' || done==='parry') motion.facing=null
      }
    } else if(!state.result) gain(scaled*5)
    if(!state.result) gain(scaled*(8+.8*s.focus))
    if(buffer && !state.result) {
      if(time-buffer.at>.5) buffer=null
      else if(open(buffer.move)) {
        const next=buffer
        buffer=null
        launch(next.move,next.slot)
      }
    }
    if(shove.lengthSq()>.02) {
      motion.lunge.add(shove)
      shove.multiplyScalar(Math.exp(-step*7))
    } else shove.set(0,0,0)

    if(state.petals>0) {
      state.petals=Math.max(0,state.petals-scaled)
      petalWait-=scaled
      if(petalWait<=0) {petalWait=.42;field('petal',here.x,here.z,0,5.6,10*scale(),5,1)}
    }
    flyShots(step)
    runFields(step)
    runBurns(step)

    if(old.active) {
      if(state.result==='victory') state.farewell=Math.min(1,state.farewell+step/1.15)
      else if(!state.result) old.step(step,p)
      return
    }
    state.index=stage.boss?.index??-1
    if(target && (!target.alive || !targets.has(target) || gap(target)>28)) target=null
    if(!target && (state.tense>0 || state.index>=0)) target=pick(state.index>=0?30:12)
    if(target) foe.copy(target.position)
  }
  function train() {
    if(!drill.moves.length) return
    if(drill.moves[drill.hits]!==state.move) drill.hits=0
    if(drill.moves[drill.hits]===state.move) drill.hits++
  }
  /** Schritt, Rolle und Stoß als Geschwindigkeit; die Fläche unter dem Sinus ist genau `dash`. */
  function drive() {
    const move=state.move
    if(!move) return
    const t=timer-dashFrom
    if(dash && dashTime>0 && t>=0 && t<dashTime) {
      const v=dash/dashTime*Math.PI*.5*Math.sin(Math.PI*clamp(t/dashTime,0,1))
      motion.lunge.set(Math.sin(aim)*v,0,-Math.cos(aim)*v)
    }
    const done=fired>=times.length
    if(move==='roll') motion.steer=0
    else if(move==='parry') motion.steer=state.guard?.34:.12
    else if(move==='skill' || move==='call') motion.steer=state.skill===skill.call?.35:state.skill===skill.airCombo?.6:0
    else motion.steer=held>0?.3:done?.45:.14
    if(move==='air') motion.hang=done?.5:.06
    if(move==='plunge' && falling) {
      motion.steer=.25
      if(timer/duration>=Math.max(.1,state.strike!.contact-.1) && !intent.grounded) motion.fall=31
    }
    if(move==='skill') motion.hang=state.skill===skill.airCombo?.32:state.skill===skill.quake && !done?.5:state.skill===skill.heart?.15:
      state.skill===skill.lance || state.skill===skill.stormstep?0:1
    if(move==='roll' && !intent.grounded) motion.hang=.25
  }

  function reset() {
    breakChain()
    old.stop()
    state.index=-1
    state.result=state.cast=''
    state.charge=state.burst=state.hurt=state.flash=state.stun=state.boost=state.riposte=state.heart=state.petals=state.thread=0
    state.streak=state.streakTime=state.rank=state.tense=state.noticeTime=state.outside=state.farewell=0
    state.notice=''
    state.life=maxLife(s)
    state.maxEnergy=maxEnergy()
    state.energy=state.maxEnergy
    state.phase=1
    cooldowns.fill(0)
    for(const shot of shots) shot.on=false
    for(const f of fields) f.on=false
    for(const b of burns) b.t=null
    slows.length=0
    shove.set(0,0,0)
    grace=shield=deck=0
    target=null
    danger.length=0
    learned=-1
    refreshSlots()
  }
  const danger:Danger[]=[]
  const old=duel()

  // ------------------------------------------------------------------ Alter Bosskampf (entfällt)

  function duel() {
    const patterns:Pattern[][]=[
      ['roots','wave','roots'],['dive','ember','ember'],['tide','wave','tide'],
      ['frost','frost','wave'],['stars','tide','dive','wave','stars','ember']
    ]
    const enraged:Pattern[][]=[
      ['wave','roots','wave'],['ember','dive','dive'],['roots','tide','wave','tide'],
      ['frost','frost','stars'],['stars','dive','tide','roots','stars','wave']
    ]
    const spells={
      roots:{name:'Wurzelbruch',delay:1.23},wave:{name:'Schallwelle',delay:1.07},dive:{name:'Glutsturz',delay:.96},
      ember:{name:'Funkenregen',delay:.96},tide:{name:'Flut · ins Auge!',delay:1.55},frost:{name:'Eisspur',delay:.87},
      stars:{name:'Sternenkreuz',delay:1.12}
    }
    const origin=new Vector3(),end=new Vector3()
    let active=false,index=0,sequence=0,rest=0,windup=1,resolved=false
    const body:Target={
      get name(){return guardians[index].name},position:foe,radius:1.2,height:3.6,
      get alive(){return active && state.hp>0},
      hit(blow) {
        state.hp=Math.max(0,state.hp-blow.damage)
        if(!state.hp) {
          state.result='victory'
          state.cast=''
          state.charge=state.burst=0
          danger.length=0
          chord([988],true)
        } else if(blow.poise>=40 && state.cast && state.charge<.7 && !state.stun) {
          state.stun=4
          state.cast=''
          state.charge=0
          danger.length=0
          rest=1.34
        }
      }
    }
    function begin(i:number,y:number) {
      reset()
      active=true
      index=state.index=i
      state.hp=guardians[i].hp
      foe.set(sites[i].x,y,sites[i].z)
      state.facing=0
      sequence=0
      rest=1.6
      targets.add(body)
      target=body
    }
    function stop() {active=false;targets.delete(body)}
    function keep(point:Vector3) {
      const site=sites[index],dx=point.x-site.x,dz=point.z-site.z,radius=Math.hypot(dx,dz)
      if(radius<=18) return
      point.x=site.x+dx*18/radius
      point.z=site.z+dz*18/radius
    }
    function prepare(p:Vector3) {
      const hard=state.phase===2,list=(hard?enraged:patterns)[index%5]
      const pattern=state.pattern=list[sequence++%list.length],next=spells[pattern]
      state.cast=next.name
      windup=next.delay*(hard?.81:1)
      state.charge=0
      resolved=false
      origin.copy(foe)
      danger.length=0
      const ring=(x:number,z:number,width:number,inner=0)=>{danger.push({x,z,width,inner,angle:0,length:0})}
      switch(pattern) {
        case 'roots': ring(foe.x,foe.z,hard?6:4.7);if(hard) ring(p.x,p.z,2);break
        case 'wave': ring(foe.x,foe.z,2.5,1);break
        case 'tide': {
          const offset=hard?4.5:0
          ring(foe.x+offset*Math.sin(state.facing),foe.z+offset*Math.cos(state.facing),48,hard?3.5:5)
          break
        }
        case 'ember':
          ring(p.x,p.z,hard?3.7:2.9)
          for(let j=0;j<(hard?4:2);j++) ring(p.x+Math.cos(j*1.57)*6,p.z+Math.sin(j*1.57)*6,2.5)
          break
        case 'stars':
          for(let j=0;j<(hard?3:2);j++) danger.push({x:p.x,z:p.z,angle:state.facing+j*Math.PI/(hard?3:2),width:1.35,length:30,inner:0})
          break
        case 'dive':case 'frost': {
          const angle=state.facing
          end.set(p.x+Math.sin(angle)*5,foe.y,p.z+Math.cos(angle)*5)
          keep(end)
          danger.push({x:(end.x+foe.x)/2,z:(end.z+foe.z)/2,angle:Math.atan2(end.x-foe.x,end.z-foe.z),
            width:pattern==='dive'?2.5:1.85,length:foe.distanceTo(end)/2+1,inner:0})
          break
        }
      }
      sound(220+index*30)
    }
    function step(dt:number,p:Vector3) {
      const i=index,site=sites[i]
      state.stun=Math.max(0,state.stun-dt)
      state.outside=Math.hypot(p.x-site.x,p.z-site.z)>24?state.outside+dt:0
      if(state.outside>=2) {state.result='retreat';return}
      if(state.phase===1 && state.hp<=guardians[i].hp/2) {
        state.phase=2
        sequence=0
        sound(110,true)
      }
      if(!state.cast && !state.burst) {
        const dx=p.x-foe.x,dz=p.z-foe.z,d=Math.hypot(dx,dz)
        if(d>.01) state.facing=Math.atan2(dx,dz)
        if(d>1.9) {
          const way=Math.min(d-1.9,dt*(i===3?6:3.6))
          foe.x+=dx/d*way;foe.z+=dz/d*way
          keep(foe)
        }
        rest-=dt
        if(rest<=0) prepare(p)
        return
      }
      const pattern=state.pattern,wave=pattern==='wave',rush=pattern==='dive'||pattern==='frost'
      if(state.cast) {
        state.charge=Math.min(1,state.charge+dt/windup)
        if(state.charge<1) return
        state.cast=''
        state.charge=0
        state.burst=1
        sound(64,true)
      }
      if(wave) {
        danger[0].inner=1+24*(1-state.burst)
        danger[0].width=danger[0].inner+1.5
      }
      if(rush) foe.lerpVectors(origin,end,Math.min(1,1-state.burst+dt/.27))
      const touch=rush?foe.distanceTo(p)<danger[0].width:danger.some(area=>inside(area,p))
      if(!resolved && touch) {
        resolved=true
        wound({damage:16+i*3+4*(state.phase-1),from:foe})
      }
      state.burst=Math.max(0,state.burst-dt/(wave?1.65:rush?.27:.18))
      if(!state.burst) {
        danger.length=0
        rest=(pattern==='frost' && sequence%3===1?.24:1.55)*(state.phase===2?.74:1)
      }
    }
    return {begin,stop,step,get active(){return active}}
  }

  refreshSlots()
  return {targets,wound,heal,state,foe,danger,drill,practice,breakChain,reset,use,tick,
    begin:old.begin,intent,motion,cancel,swap,knows,slots,equip,cooldowns,warn,shots,fields,frame,timing,
    get target(){return target},get aim(){return aim},
    watch(watcher:(flash:Flash)=>void) {watchers.add(watcher);return ()=>{watchers.delete(watcher)}}}
}
export type Combat=ReturnType<typeof combat>

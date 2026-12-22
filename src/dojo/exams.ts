import * as T from 'three/webgpu'
import { skillNames, type PoseName } from '../contracts'
import { clamp, mix, smooth, tau } from '../geometry'
import { figure, recall, type Figure } from '../story/cast'
import type { boards } from './boards'
import type { Court, Riser } from './court'
import { spinPlan, type Dummy } from './dummy'
import type { Garden } from './garden'
import { arc, chart, wait, type Grade, type Kit, type Script } from './kit'
import type { Lane } from './lane'
import { place, type Spot } from './layout'
import { calm } from './materials'
import type { Action, Hint } from './panel'
import type { strikingPost } from './post'
import type { liftingStones } from './stones'

// Die zehn Prüfungen. Jede läuft gleich ab und sieht anders aus: ein Satz, ein Scheitern, die Tage danach,
// drei bis fünf Eingaben, das Gelingen. Wer danebenliegt, versucht dieselbe Eingabe sofort noch einmal;
// ab dem dritten Fehlschlag werden alle Fenster weiter, bis es jeder schafft.

export type Devices={post:ReturnType<typeof strikingPost>,dummy:Dummy,stones:ReturnType<typeof liftingStones>,water:Garden,
  lane:Lane,yard:Court,wall:ReturnType<typeof boards>}
type Tap={
  where(out:T.Vector3):void
  /** Läuft jedes Bild; `time` zählt bis `lead`, dem richtigen Augenblick. */
  frame?(time:number,dt:number):void
  size?:number,window?:number}
type Hold={span:number,low:number,high:number,size?:number,where(out:T.Vector3):void,frame?(value:number,dt:number):void}
type Day={title:string,line:string,color:number,shade:number,span:number,
  eye:T.Vector3,look:T.Vector3,to:T.Vector3,after?:T.Vector3,fov?:number,start?():void,each?(u:number,dt:number):void}
const dawn=0xffd2b0,rain=0x9fb4cc,dusk=0xff9a6a,night=0x5b6fb8
const every:Action[]=['light','heavy','parry','dodge','jump','left','right']

export function exams(k:Kit,d:Devices) {
  const {nami,cam,panel,sound,sparks,marks}=k,{post,dummy,stones,water,lane,yard,wall}=d
  const tmp=new T.Vector3(),spot=new T.Vector3(),breeze=new T.Vector3()
  let misses=0,before=k.hero.momo.mood,flipped=false,glowing=false,storm=0,ghost:Figure|null=null,age=-1
  /** 1 = normal; nach drei Fehlschlägen wächst jedes Fenster. */
  const ease=()=>misses<3?1:Math.min(3.2,1+.45*(misses-2))
  const at=(where:Spot,x=0,y=0,z=0)=>place(where,x,y,z)

  // ---------- Bausteine
  /** Szene: schwarze Balken, keine Tasten. */
  function film() {panel.film(true);panel.hints();panel.beads(0);k.wish.key='';k.wish.hold=false}
  function play(n:number,...hints:Hint[]) {panel.film(false);panel.hints(...hints);panel.beads(n);panel.clear()}
  function* line(text:string,seconds=1.4+text.length*.048,speaker?:string):Script {k.say(text,speaker,seconds+.3);yield* wait(seconds)}
  function* go(to:T.Vector3,seconds:number,height=0,each?:(u:number)=>void):Script {
    const from=nami.position.clone(),end=to.clone()
    yield* wait(seconds,u=>{nami.put(arc(from,end,height,height?u:smooth(u,0,1),tmp));each?.(u)})
    nami.put(end)
  }
  function* fadeIn(seconds=.35):Script {yield* wait(seconds,u=>panel.fade(1-u))}
  /** „Die Tage danach“: kurze Einstellungen mit eigenem Licht. Endet im Dunkeln, danach ruft die Prüfung `fadeIn`. */
  function* days(list:Day[]):Script {
    for(const day of list) {
      yield* wait(.25,u=>panel.fade(u))
      nami.stop()
      panel.day(day.color,day.shade)
      day.start?.()
      cam.cut(day.eye,day.look,day.fov??38)
      cam.move(day.to,day.after??day.look,(day.fov??38)-3,day.span+1.1)
      panel.say(day.line,day.title,day.span+.5)
      yield* wait(.25,u=>{panel.fade(1-u);day.each?.(0,0)})
      yield* wait(day.span+.5,day.each)
    }
    yield* wait(.25,u=>panel.fade(u))
    panel.day(0xffffff,0);panel.hush()
    nami.stop()
  }
  /** Was jetzt zu tun ist, mit Zeit zum Lesen, bevor der erste Ring erscheint. */
  function* rule(text:string):Script {k.say(text,undefined,4.6);yield* wait(1.5+text.length*.02)}
  /** Dieselbe Eingabe, bis sie sitzt. */
  function* until(words:readonly string[],attempt:()=>Script<boolean>):Script {
    for(let i=0;!(yield* attempt());i++) {
      misses++
      sound.miss()
      k.say(misses===3?'Langsamer. Wir haben Zeit.':words[i%words.length])
      yield* wait(.65)
    }
  }
  /** Ein Tastendruck, wenn sich der Ring schließt. Zu frühes Drücken schadet nicht. */
  function* tap(key:Action,lead:number,o:Tap):Script<Grade> {
    let result:Grade=0,settled=false
    const e=ease()
    // Wer oft danebenlag, darf jede Taste nehmen.
    const alias=e>1.8?Object.fromEntries(every.map(a=>[a,key])):undefined
    yield* chart(k,[{at:lead,key,tag:0}],{lead:Math.max(.5,lead*.9),window:Math.min(lead*.8,(o.window??.2)*e),perfect:.07*e,size:o.size??.6,silent:true,alias,
      where:(_,__,out)=>{o.where(out);return out},
      frame:(time,dt)=>o.frame?.(time,dt),
      judge(_,__,grade) {result=grade;settled=true},
      stop:()=>settled})
    return result
  }
  /** Halten, bis der eigene Ring das helle Band füllt, dann loslassen. Kurzes Antippen zählt nicht. */
  function* gather(key:Action,o:Hold):Script<boolean> {
    const mid=(o.low+o.high)/2,half=(o.high-o.low)/2*Math.min(2,ease()),size=o.size??1
    let value=0,on=false
    panel.clear()
    for(;;) {
      const dt=yield
      while(panel.take()) on=true
      if(on && panel.anyHeld) value+=dt/o.span
      else if(on && value>.14) {k.wish.key='';return Math.abs(value-mid)<=half+.01}
      else {on=false;value=0}
      if(value>=1) {k.wish.key='';return false}
      const good=Math.abs(value-mid)<=half
      o.frame?.(value,dt)
      o.where(tmp)
      marks.ring(tmp,size,mid,0xfff1cf,.55,Math.max(.05,half*.9))
      marks.ring(tmp,size,Math.max(.05,value),good?0x8ff5d0:value>mid?0xff5a48:0xffc354,on?1:.45+.3*Math.sin(k.time*5),.045,good?.16:.03)
      k.wish.key=key;k.wish.hold=true;k.wish.in=value<mid?0:9
    }
  }
  /** Zurückgelassenes Bild von Nami, das kurz stehen bleibt und zerstiebt. */
  function leave(p:T.Vector3,yaw:number) {
    if(!ghost) {
      ghost=figure('lauferin',true)
      ghost.root.name='Windhaus Nachbild'
      k.root.add(ghost.root)
    }
    ghost.level=p.y
    ghost.place(p.x,p.z,yaw)
    ghost.pose='guard'
    ghost.root.visible=true
    age=0
  }
  function hideGhost() {
    if(age<0) return
    age=-1
    ghost!.root.visible=false
    recall.strength.value=1
  }
  function streak(n=2,tone=0x9fe8ff) {
    const p=nami.position
    sparks.burst('glow',p.x,p.y+.9,p.z,n,{color:tone,blend:0xffffff,speed:.7,size:.3,life:.42,radius:.3})
    sparks.burst('leaf',p.x,p.y+.7,p.z,1,{color:0xffb7cf,speed:1.2,size:.1,life:1,gravity:1})
  }
  const petal=(x:number,y:number,z:number,n:number,speed=1)=>
    sparks.burst('leaf',x,y,z,n,{color:0xff9edb,blend:0xffe3f1,speed,size:.11,life:1.3,gravity:.6,up:.4,radius:.25})
  function hurt(power=.5) {
    nami.play('fall',.03,.36,.3,.18)
    sound.thud(power);cam.jolt(.05)
  }
  const master=(where:T.Vector3,look:{x:number,z:number})=>k.bring('sora',where,look)
  const glad=()=>{if(k.teacher) k.teacher.mood='smile'}

  // ---------- 1 · Nachbild: im letzten Augenblick ausweichen
  function* afterimage():Script {
    const stand=at('ring',0,0,1.1),far=at('ring',0,0,-1.9),sora=master(far,stand),chest=at('ring',0,1.15,1.05)
    let raised=0,cut=0
    yard.bokken(sora,true)
    k.late=()=>yard.arm(sora,raised,cut)
    const step=(z:number)=>sora.place(stand.x,stand.z+z,Math.PI)
    nami.put(stand);nami.face(0,true)
    cam.cut(at('ring',4,1.5,-.9),at('ring',0,1.1,-.4),42,.9)
    cam.move(at('ring',3.8,1.4,.3),at('ring',0,1.05,-.3),40,7)
    yield* line('Früh ausweichen kann jeder. Weich spät aus.')
    // Sora macht es vor: Der Schlag trifft nur noch ihr Bild.
    nami.play('swing',.1,.46,.45);yield* wait(.45)
    nami.play('swing',.46,.95,.35);sound.whoosh(1)
    leave(far,Math.PI)
    yield* wait(.14,u=>sora.place(far.x+1.5*u,far.z,Math.PI))
    yield* wait(.9)
    yield* wait(.3,u=>sora.place(far.x+1.5*(1-u),far.z,Math.PI))
    // Scheitern: Nami springt, bevor das Schwert überhaupt fällt.
    yield* wait(.45,u=>{raised=u})
    sound.whoosh(.6)
    yield* go(at('ring',-1.35,0,1.2),.3)
    yield* wait(.5)
    sora.place(at('ring',-.75).x,at('ring',0,0,-.5).z,Math.PI*1.14)
    yield* wait(.14,u=>{cut=u})
    sound.wood(.8);hurt()
    yield* line('Zu früh. Ich hatte noch Zeit zum Nachdenken.',2.2)
    raised=cut=0
    yield* days([
      {title:'Am zweiten Tag',line:'Die Puppe ist geduldig. Leider.',color:dawn,shade:.5,span:2.4,eye:at('dummy',-2.6,1.5,-2.4),look:at('dummy',.1,1.1,-.5),to:at('dummy',-2.1,1.35,-2.6),
        start() {sora.root.visible=false;nami.put(dummy.stand);nami.face(Math.PI,true);nami.rest('squat',.1);dummy.whirl(7)},
        each(u) {if(u>.3 && u<.34 && !nami.acting) {nami.play('squat',.12,.5,.14,.3);sound.whoosh(.7)}if(u>.72 && u<.76 && !nami.acting) {sound.wood(.7);hurt(.4)}}},
      {title:'Am sechsten Abend',line:'Stehen bleiben. Noch. Noch.',color:night,shade:.62,span:2.8,eye:at('ring',2.6,.8,2.4),look:at('ring',-.2,1.1,-.4),to:at('ring',2,.9,2.7),
        start() {sora.root.visible=true;step(-1.5);nami.put(stand);nami.face(0,true);nami.rest('squat',.08);raised=1},
        each(u) {cut=smooth(u,.55,.6);const x=1.25*smooth(u,.53,.6);nami.position.x=stand.x-x;if(u>.55 && age<0 && u<.6) {leave(stand,0);sound.whoosh(1)}}}
    ])
    // Prüfung: vier Schläge mit verschiedenem Tempo.
    raised=cut=0
    step(-2.4);nami.put(stand);nami.face(0,true)
    cam.cut(at('ring',4,1.7,1.3),at('ring',0,1,-.4),44)
    play(5,['dodge','Ausweichen'])
    yield* fadeIn()
    yield* rule('Erst wenn der Ring sich schließt.')
    let side=-1
    for(let i=0;i<5;i++) {
      const lead=[1.6,1.35,1.85,1.15,1][i]
      yield* until(['Zu lange gewartet. Fast richtig.','Schau auf die Klinge, nicht auf mich.','Noch mal. Ich werde nicht müde.'],function*() {
        yield* wait(.4,u=>{nami.position.lerp(stand,u);raised*=1-u;cut*=1-u;step(mix(sora.position.z-stand.z,-2.3,u))})
        nami.rest('squat',.07)
        const grade=yield* tap('dodge',lead,{size:.7,where:out=>out.copy(chest),frame(time) {
          // Der dritte Schlag ist verzögert: Das Schwert hängt länger oben.
          raised=smooth(time,.1,i===2?lead*.4:lead*.75);step(mix(-2.3,-1.35,smooth(time,lead*.45,lead)));cut=smooth(time,lead-.05,lead+.12)
        }})
        nami.rest('')
        if(!grade) {yield* wait(.1,u=>{cut=u});sound.wood(.8);hurt();return false}
        leave(stand,0)
        sound.whoosh(1)
        yield* wait(.17,u=>{nami.position.set(stand.x+side*1.5*u,stand.y,stand.z+.25*u);cut=Math.max(cut,u);streak(1)})
        sparks.burst('glow',stand.x,stand.y+1.1,stand.z,grade*8,{color:0x66cdff,speed:2.4,size:.3,life:.5})
        sound.chime(i+grade)
        panel.bead(i,grade===2?'best':'on')
        side=-side
        if(i===2) k.say('Die war gemein. Und du warst nicht da.')
        yield* wait(.55)
        return true
      })
    }
    film();glad()
    yield* wait(.4,u=>{nami.position.lerp(stand,u);raised*=1-u;cut*=1-u})
    cam.move(at('ring',2,1.5,1.7),at('ring',0,1.25,-1),32,3)
    yield* line('Ich habe dich genau getroffen. Nur warst du schon weg.',2.7)
  }

  // ---------- 2 · Zweiter Atem: weiteratmen, wenn das Wasser schlägt
  function* breath():Script {
    const shore=at('pool',-2.9,0,1.6)
    master(shore,water.seat)
    nami.put(water.seat);nami.face(0,true);nami.rest('meditate',0)
    cam.cut(at('pool',-1.7,1.5,-.9),at('pool',0,1.2,4),40,.9)
    cam.move(at('pool',-.9,1.3,.1),at('pool',0,1.25,4),35,8)
    for(const inward of [true,false]) {
      sound.breath(inward)
      yield* wait(1.3,u=>{spot.copy(water.seat);spot.y+=.78;marks.ring(spot,1.05,inward?.2+.6*u:.8-.6*u,0x8ff5d0,.8,.04,.05);nami.rest('meditate',inward?u:1-u)})
    }
    yield* line('Der erste Atem gehört dir. Der zweite kommt, wenn der erste weg ist.')
    // Scheitern: das Wasser drückt sie vom Stein.
    yield* wait(.8,u=>{nami.rest('meditate',u*.6)})
    water.splash(water.seat,1.6);cam.jolt(.1);sound.thud(.8)
    nami.play('fall',0,1,.7,1.4)
    yield* go(at('pool',.5,.08,1.9),.55,.35)
    water.splash(nami.position,1.5)
    yield* line('Kalt. Sehr kalt.',1.6,'Nami')
    yield* line('Das war der erste. Bleib sitzen für den zweiten.',2)
    yield* days([
      {title:'Am dritten Morgen',line:'Das Wasser schläft nie aus.',color:rain,shade:.55,span:2.5,eye:at('pool',2,1.1,1.6),look:at('pool',0,1.2,4),to:at('pool',1.4,1.3,1.2),
        start() {nami.put(water.seat);nami.face(0,true);nami.rest('meditate',0)},each(u,dt) {nami.rest('meditate',.5-.5*Math.cos(u*tau*1.5));if(Math.random()<dt*3) water.splash(water.seat,.5)}},
      {title:'In der achten Nacht',line:'Sechs Laternen. Eine für jeden Tag ohne Fluchen. Fast.',color:night,shade:.6,span:3.2,eye:at('pool',-1.3,.9,-3.4),look:at('pool',0,1,2.6),to:at('pool',-.5,1.3,-3.8),
        start() {nami.put(water.seat);nami.face(0,true)},each(u) {nami.rest('meditate',.4+.3*Math.sin(u*tau));water.lanterns.forEach((l,i)=>{l.lit=smooth(u*6,i,i+1)})}}
    ])
    for(const l of water.lanterns) l.lit=.1
    cam.cut(at('pool',-1.1,1.35,-.2),at('pool',0,1.25,4),38)
    cam.move(at('pool',.9,1.15,.6),at('pool',0,1.2,4),34,24)
    play(8,['light','Halten'])
    yield* fadeIn()
    yield* rule('Halten heißt einatmen. Stockt es, lass los und fang neu an.')
    glowing=true
    yield* until(['Kalt, ich weiß. Noch einmal.','Jag ihn nicht. Er kommt.'],
      ()=>water.breathe({span:11/ease(),tolerance:Math.min(.4,.2*ease()),unrest:.12,breaks:2,limit:38}))
    glowing=false
    for(const l of water.lanterns) l.lit=1
    film();glad()
    sound.gong()
    nami.rest('meditate',1)
    sparks.ring(water.seat.x,water.seat.z,2.6,0xffc354,1.8,water.seat.y+.1)
    cam.move(at('pool',-.5,1.25,1.7),at('pool',0,1.35,4),30,2.6)
    yield* line('Da war er. Merk dir, wo er gewohnt hat.',2.6)
  }

  // ---------- 3 · Doppelsprung: in der Luft noch einmal
  function* doubleJump():Script {
    const course:Riser[]=[[-4.3,1.5,.5],[-1.5,-.7,1.35],[1.6,.9,2.2],[4.4,-1.1,2.95]]
    const perch=at('ring',2.9,1.9,2.6)
    yard.raise([...course,[2.9,2.6,1.9]],1.12)
    const sora=master(at('ring',-.4,0,2.8),perch)
    const tops=course.map(([x,z,h])=>at('ring',x,h,z))
    nami.put(at('ring',-5.3,0,2.3));nami.toward(tops[0],true)
    cam.cut(at('ring',-3,1.9,3.3),at('ring',-2.7,1.1,-.6),46,.9)
    yield* line('Oben hört jeder Sprung auf. Glaub ihm das nicht.')
    // Sora geht nach oben wie andere über eine Schwelle und bleibt dort stehen.
    const low=at('ring',-.4,0,2.8),half=at('ring',1.2,1.35,2.7)
    cam.move(at('ring',-3.4,1.9,2.2),at('ring',1.2,1.6,2.4),46,1)
    const rise=(from:T.Vector3,to:T.Vector3,h:number)=>(u:number)=>{arc(from,to,h,u,tmp);sora.level=tmp.y;sora.place(tmp.x,tmp.z,Math.PI/2)}
    sound.whoosh(.6);yield* wait(.45,rise(low,half,.3))
    sound.whoosh(1);sparks.ring(half.x,half.z,1.1,0xff9be4,2,half.y);yield* wait(.5,rise(half,perch,.7))
    sound.wood(.4);sora.face(-Math.PI/2)
    yield* wait(.5)
    cam.move(at('ring',-3,1.9,3.3),at('ring',-2.7,1.1,-.6),46,.6)
    yield* go(tops[0],.5,.9);sound.wood(.6)
    nami.toward(tops[1])
    yield* wait(.45)
    // Scheitern: ein ehrlicher Sprung, einen halben Meter zu kurz.
    const wallAt=tops[1].clone();wallAt.x-=.62;wallAt.z+=.42;wallAt.y-=.75
    sound.whoosh(.7)
    yield* go(wallAt,.62,1)
    sound.wood(1.1);cam.jolt(.06);nami.play('fall',.05,.5,.5,1.2)
    yield* go(at('ring',-2.3,0,.1),.4)
    sound.thud(.7)
    yield* line('Der Pfosten ist gewachsen.',1.5,'Nami')
    yield* line('Du hast oben aufgehört. Genau da fängt es an.',2.1)
    yield* days([
      {title:'Am zweiten Tag',line:'Beine. Immer zuerst die Beine.',color:dawn,shade:.5,span:2.3,eye:at('stones',-3.6,1.1,-2.4),look:at('stones',-1.2,.8,-.6),to:at('stones',-3.3,.9,-1.2),
        start() {nami.put(at('stones',-1.2,0,-.6));nami.face(-Math.PI/2,true)},each(u) {nami.rest('squat',.5-.5*Math.cos(u*tau*2.5));k.effort(.5)}},
      {title:'Am siebten Tag',line:'Neunzehnmal nass. Beim zwanzigsten nicht.',color:dusk,shade:.5,span:2.9,eye:at('pool',-1.3,1.9,-6),look:at('pool',.2,1.9,-1.6),to:at('pool',-1.6,1.7,-5.4),after:at('pool',.1,2.2,-.6),
        start() {nami.put(water.pile(1));nami.toward(water.pile(3),true);nami.rest('squat',.2);sound.whoosh(.7)},
        each(u) {
          const a=smooth(u,.15,.45),b=smooth(u,.45,.8),mid=spot.lerpVectors(water.pile(1),water.pile(3),.5)
          mid.y+=.9
          if(u<.45) nami.put(arc(water.pile(1),mid,.35,a,tmp));else nami.put(arc(mid,water.pile(3),.8,b,tmp))
          nami.rest(u>.82?'balance':'squat',u>.82?.5:.14)
        }}
    ])
    nami.put(tops[0]);nami.toward(tops[1],true)
    cam.cut(at('ring',-6,2.1,2.6),at('ring',-2.4,1.6,-.1),50)
    play(3,['jump','Springen'])
    yield* fadeIn()
    yield* rule('Einmal ab. Und oben, wenn der Ring sich schließt, noch einmal.')
    for(let i=0;i<3;i++) {
      const a=tops[i],b=tops[i+1],mid=a.clone().lerp(b,.5)
      mid.y=a.y+1.15
      cam.move(at('ring',course[i][0]*.7-3,course[i][2]+1.6,2.5),mid.clone().lerp(b,.4),50,1)
      yield* until(['Zu spät. Da warst du schon wieder unten.','Oben. Nicht auf dem Weg nach unten.','Der Sand ist weich. Noch mal.'],function*() {
        nami.put(a);nami.toward(b);nami.rest('squat',.16)
        while(!(yield* tap('jump',.8,{window:.6,size:.55,where:out=>{out.copy(a);out.y+=.5}}))) yield
        sound.whoosh(.8);nami.rest('squat',.06)
        sparks.burst('dust',a.x,a.y+.05,a.z,6,{color:0xe4cfa4,speed:1.2,size:.3,life:.6,radius:.3})
        const top=.62
        const grade=yield* tap('jump',top,{window:.21,size:.75,where:out=>{out.copy(nami.position);out.y+=.35},frame(time) {
          const u=time/top
          nami.position.lerpVectors(a,mid,Math.min(1.25,u))
          nami.position.y=a.y+1.15*(1-(1-u)**2)
        }})
        if(!grade) {
          const down=at('ring',b.x-at('ring').x-.75,0,b.z-at('ring').z+.55)
          nami.play('fall',.05,.55,.5,.5)
          yield* go(down,.45)
          sound.thud(.6);cam.jolt(.04)
          sparks.burst('dust',down.x,down.y+.1,down.z,12,{color:0xe4cfa4,speed:1.6,size:.4,life:.8,radius:.3,rim:true})
          return false
        }
        // Der zweite Sprung: ein Ring aus Wind unter den Füßen.
        sound.whoosh(1.2);sound.chime(i*2+grade)
        sparks.ring(nami.position.x,nami.position.z,1.3,0xff9be4,2,nami.position.y+.05)
        petal(nami.position.x,nami.position.y,nami.position.z,14,2)
        nami.rest('cheer',.3)
        yield* go(b,.62,1.05,()=>streak(1,0xff9be4))
        nami.rest('squat',.3)
        sound.wood(.7);panel.bead(i,grade===2?'best':'on')
        yield* wait(.4)
        return true
      })
    }
    film();glad()
    sound.gong();nami.rest('');nami.play('cheer',0,2,1.7)
    cam.move(at('ring',1.3,3.7,1.6),at('ring',4.4,3.8,-1.1),38,2.4)
    yield* line('Von hier oben sieht man das Dorf. Komm trotzdem wieder runter.',3)
    yard.lower()
  }

  // ---------- 4 · Windparade: im Takt der Puppe zurückgeben
  function* parry():Script {
    const sora=master(dummy.stand,at('dummy'))
    nami.put(at('dummy',1.4,0,-2));nami.toward(at('dummy'),true)
    dummy.whirl(8)
    cam.cut(at('dummy',-2.8,1.6,-2.2),at('dummy',.2,1.15,-.4),38,.9)
    yield* line('Aufhalten ist die halbe Arbeit. Gib den Schwung zurück.')
    // Vormachen: ein Finger, und die Puppe dreht rückwärts.
    sora.pose='reach';dummy.whirl(-13)
    sound.parry(1);sound.wood(.9);cam.jolt(.03)
    sparks.ring(dummy.contact.x,dummy.contact.z,1.4,0xbffff0,2,dummy.contact.y)
    yield* wait(1.3)
    master(at('dummy',1.8,0,.8),dummy.stand)
    yield* go(dummy.stand,.5)
    nami.face(Math.PI);nami.rest('block',0)
    yield* wait(.4)
    dummy.whirl(11);sound.whoosh(.9)
    yield* wait(.55)
    sound.wood(1.1);dummy.bump()
    yield* go(at('dummy',-.2,0,-2.1),.35,.15)
    yield* line('Sie hat angefangen.',1.4,'Nami')
    yield* days([
      {title:'Am vierten Tag',line:'Arme wie Brei. Sie nennt es Fortschritt.',color:rain,shade:.5,span:2.4,eye:at('dummy',2.5,1.2,-2.4),look:at('dummy',0,1.2,-.7),to:at('dummy',2.2,1.4,-2.6),
        start() {nami.put(dummy.stand);nami.face(Math.PI,true);dummy.whirl(5)},
        each(u) {if(!nami.acting) {nami.play('block',u%.5>.25?.5:0,u%.5>.25?.75:.25,.2,.25);sound.wood(.6)}}},
      {title:'Am zehnten Abend',line:'Nicht gegen den Arm. Mit ihm.',color:dusk,shade:.52,span:2.7,eye:lane.point(.2,-2.3,1.1),look:lane.point(.42,.2,1.3),to:lane.point(.3,-2.4,1.3),
        start() {nami.put(lane.point(.36));nami.face(Math.PI,true);nami.rest('block',0);lane.drop(3,1);lane.drop(5,1.9)},
        each(u) {
          if(u>.36 && u<.42 && lane.poles[3].state==='fall') {nami.play('block',.5,.75,.1,.3);lane.slice(3,1);sound.parry(1)}
          if(u>.7 && u<.76 && lane.poles[5].state==='fall') {nami.play('block',.5,.75,.1,.3);lane.slice(5,2);sound.parry(1)}
        }}
    ])
    nami.put(dummy.stand);nami.face(Math.PI,true);nami.rest('block',0)
    cam.cut(at('dummy',-2.5,1.55,-2.5),at('dummy',.1,1.12,-.5),36)
    play(5,['parry','Parade'])
    yield* fadeIn()
    yield* rule('Hör auf den Takt. Pariere, wenn der Ring sich schließt.')
    for(const round of [0,1]) yield* until(['Sie war schneller. Heute noch.','Der Arm kommt immer von links. Außer von rechts.'],function*() {
      const e=ease(),gap=(round?.98:1.25)+.18*(e-1),n=round?5:3
      panel.beads(n)
      if(round) k.say('Und jetzt meint sie es ernst.')
      const plan=spinPlan(Array.from({length:n},()=>'parry' as const),[gap,gap*(round?.8:1),gap*1.1],false,31+misses+round)
      let hits=0
      yield* dummy.run(plan,{window:Math.min(.42,.19*e),perfect:.075*e,lead:.85,size:.55,judge(_,i,grade) {
        if(!grade) return
        hits++
        cam.jolt(.03)
        // Windklinge: Der Schwung läuft als heller Bogen von Nami weg durch die Halle.
        for(let j=0;j<5;j++) sparks.burst('shard',dummy.contact.x+(j-2)*.16,dummy.contact.y,dummy.contact.z,3,{color:0xbffff0,blend:0xffffff,shine:2,speed:.6,dir:breeze.set((j-2)*1.5,.4,7),size:.16,life:.5,gravity:0})
        sparks.ring(dummy.contact.x,dummy.contact.z,.9+.25*i,0xbffff0,1.6,dummy.contact.y)
      }})
      return hits>=n-(e>1.6?n-1:e>1?2:1)
    })
    film();glad()
    nami.play('block',.5,.75,.15,1.4)
    sound.parry(1);sound.gong()
    dummy.whirl(-16)
    for(let i=0;i<3;i++) sparks.ring(dummy.contact.x,dummy.contact.z,1.4+i*.8,0xbffff0,1.8,dummy.contact.y-.3*i)
    cam.move(at('dummy',-1.8,1.5,-2.8),at('dummy',.3,1.3,0),31,2.6)
    yield* line('Jetzt dreht sie sich von dir weg. Das hat sie noch nie getan.',3)
  }

  // ---------- 5 · Luftwirbel: links, rechts, hoch
  function* whirlwind():Script {
    const foot=water.pile(2),{gale}=water
    let spin=0,yaw=0
    const turn=(dt:number)=>{yaw+=spin*dt;nami.face(yaw,true);spin*=Math.exp(-dt*.75)}
    master(at('pool',-2.75,0,-2.2),foot)
    for(const l of water.lanterns) l.lit=.8
    nami.put(foot);nami.face(0,true);nami.rest('balance',.5)
    cam.cut(at('pool',-1.9,2,-6.2),at('pool',-.5,1.7,-1.2),44,.9)
    yield* line('Dreh dich nicht im Wind. Lass ihn sich um dich drehen.')
    // Sora hebt nur die Hand; die Laternen verstehen sie.
    k.teacher!.pose='reach'
    gale.turn=2.2;gale.lift=.8;sound.whoosh(1)
    yield* wait(1.9,(_,dt)=>{if(Math.random()<dt*18) petal(foot.x,foot.y+.5,foot.z,1,2)})
    gale.lift=0;k.teacher!.rest()
    yield* wait(.7)
    spin=13;sound.whoosh(1)
    yield* wait(1.3,(u,dt)=>{turn(dt);nami.rest('balance',.5+.4*Math.sin(u*13)*u);if(Math.random()<dt*20) streak(1)})
    yield* water.fall(2)
    yield* line('Der Wind war gut. Du warst im Weg.',2)
    yield* days([
      {title:'Am dritten Tag',line:'Alles dreht sich. Auch das Frühstück.',color:dawn,shade:.5,span:2.5,eye:at('ring',-3,1.3,2.5),look:at('ring',0,1,0),to:at('ring',-2.4,1.7,2.9),
        start() {nami.put(at('ring'));spin=9},each(u,dt) {turn(dt);nami.rest(u>.75?'fall':'balance',u>.75?smooth(u,.75,.95):.5+.2*Math.sin(u*20))}},
      {title:'In der neunten Nacht',line:'Die Laternen fangen an, zuzuhören.',color:night,shade:.6,span:2.9,eye:at('pool',2.2,1.5,-4.6),look:at('pool',-.3,1.7,-1.2),to:at('pool',1.6,2.3,-5),
        start() {nami.put(foot);yaw=0;spin=4;nami.rest('balance',.5);gale.turn=1.4},each(u,dt) {turn(dt);gale.lift=.35*smooth(u,.1,.8)}}
    ])
    gale.lift=0;spin=0
    nami.put(foot);nami.face(0,true);nami.rest('balance',.5)
    for(const l of water.lanterns) l.lit=1
    cam.cut(at('pool',-1.2,2.3,-6.3),at('pool',-.5,1.9,-1.2),46)
    play(3,['left','Links'],['right','Rechts'],['jump','Hoch'])
    yield* fadeIn()
    yield* rule('Links, rechts, links. Und wenn er trägt: hoch.')
    for(let round=0;round<3;round++) {
      yield* until(['Er ist dir ausgegangen. Fang ihn neu an.','Links holt ihn, rechts hält ihn.'],function*() {
        const e=ease(),n=2+round,gap=(.72-.06*round)*Math.min(1.35,e)
        let power=0,flew=false,good=0
        spin=0
        for(let i=0;i<=n;i++) {
          const last=i===n,key:Action=last?'jump':i%2?'right':'left'
          const grade=yield* tap(key,i?last?gap*1.35:gap:1,{window:last?.24:.21,size:last?.85:.6,
            where:out=>{out.copy(foot);out.y+=last?1.1:.9;if(!last) out.x+=(i%2?-1:1)*-.55},
            frame(_,dt) {turn(dt);gale.turn=1+power*4;gale.lift=T.MathUtils.damp(gale.lift,power*.45,4,dt);nami.rest('balance',.5+.12*Math.sin(yaw))}})
          if(grade) {
            good++
            power=Math.min(1,power+1/n);spin+=5
            sound.whoosh(.5+power*.6)
            if(!last) {sparks.ring(foot.x,foot.z,1+power,0x9fe8ff,1.5,foot.y+.2);streak(4)}
            else flew=true
          }
        }
        if(!flew || good<(e>1?2:n)) {gale.lift=0;nami.rest('balance',.8);yield* wait(.4);return false}
        // Es trägt: Nami und alle Laternen steigen.
        gale.lift=1;sound.cut(.6);sound.chime(round*3)
        nami.rest('cheer',.3)
        const start=nami.position.clone(),over=foot.clone();over.y+=1.7+.45*round
        spin=11
        yield* wait(1.25,(u,dt)=>{turn(dt);nami.put(tmp.lerpVectors(start,over,smooth(u,0,.45)*(1-smooth(u,.62,1))));if(Math.random()<dt*24) petal(foot.x,foot.y+.6+u*2,foot.z,2,2.4)})
        gale.lift=0;sound.wood(.6)
        nami.put(foot);nami.rest('balance',.5)
        panel.bead(round,'best')
        yield* wait(.4,(_,dt)=>turn(dt))
        return true
      })
    }
    film();glad()
    nami.face(0);sound.gong()
    cam.move(at('pool',-1,2,-4.7),at('pool',-.6,2,-1.4),33,2.6)
    yield* line('Eine Laterne hängt im Baum. Die holst du morgen.',2.7)
  }

  // ---------- 6 · Drachenlanze: Akane und Momo in der Bambusbahn
  function* lance():Script {
    const momo=k.hero.momo,start=lane.point(-.02),poleAt=(i:number)=>start.z+lane.poles[i].z+5.4
    lane.regrow()
    const elder=k.bring('akane',lane.point(.02,2.2),lane.point(.3))
    nami.put(start);nami.face(Math.PI,true)
    cam.cut(lane.point(-.27,-1.3,1.9),lane.point(.3,.1,1.05),46,.9)
    yield* line('Du wirfst ihn nicht. Er trägt dich nicht.')
    // Akane zeigt nur die Bahn entlang. Der Wind läuft los.
    elder.pose='point';sound.whoosh(1.1);momo.mood='joy'
    for(let i=0;i<4;i++) lane.drop(i,.1+.1*i)
    let felled=0
    yield* wait(.75,u=>{
      lane.point(u,0,1.1,spot)
      sparks.burst('shard',spot.x,spot.y,spot.z,4,{color:0x53ffcb,blend:0xffffff,shine:2,speed:1,dir:breeze.set(0,.1,8),size:.14,life:.4,gravity:0})
      while(felled<4 && poleAt(felled)<spot.z) lane.slice(felled++,1)
    })
    while(felled<4) lane.slice(felled++,1)
    yield* wait(.5)
    elder.rest()
    yield* line('Ihr lauft dieselbe Linie.')
    lane.regrow()
    yield* wait(1.2)
    // Scheitern: allein losgerannt. Momo hält sich die Ohren.
    momo.mood='fear'
    lane.drop(2,.75);lane.drop(3,.95)
    sound.whoosh(.8)
    yield* go(lane.point(.17),.7)
    lane.crash(2);lane.crash(3);hurt(.8);nami.play('fall',0,1,.6,1.1)
    yield* go(lane.point(.05),.4,.25)
    yield* line('Du hast jemanden vergessen. Er ist klein und grün.',2.4)
    yield* days([
      {title:'Am zweiten Abend',line:'Sie sitzen da und tun nichts. Akane nennt es üben.',color:dusk,shade:.48,span:2.9,eye:at('ring',-2.3,.9,-2.3),look:at('ring',-.3,.8,0),to:at('ring',-1.8,1,-2.5),
        start() {lane.regrow();momo.mood='calm';nami.put(at('ring'));nami.face(-.4,true);nami.rest('sit',0);k.bring('akane',at('ring',1.7,0,.7),at('ring')).pose='seiza'}},
      {title:'Am elften Tag',line:'Er atmet ein. Sie auch.',color:dawn,shade:.48,span:2.6,eye:lane.point(.5,-1.2,1.1),look:lane.point(.1,.1,1.2),to:lane.point(.62,-1,1.2),
        start() {momo.mood='joy';k.bring('akane',lane.point(.02,2.2),lane.point(.3));nami.put(start);nami.face(Math.PI,true);nami.rest('swing',.3)},
        each(u) {if(u>.45) {nami.put(tmp.copy(start).lerp(lane.point(.42),smooth(u,.45,.8)));if(u<.8) streak(1,0x53ffcb)}}}
    ])
    lane.regrow()
    nami.put(start)
    play(3,['light','Halten'])
    cam.cut(lane.point(-.25,-1.25,1.85),lane.point(.3,.05,1.15),46)
    yield* fadeIn()
    yield* rule('Halten, bis ihr beide im hellen Ring seid. Dann los.')
    for(let round=0;round<3;round++) {
      const many=[4,9,14][round],goal=lane.point([.36,.7,1.04][round])
      yield* until(['Zu früh für ihn. Warte auf Momo.','Er hat geniest. Zählt nicht.','Schau nicht zu ihm. Er ist da.'],function*() {
        nami.put(start);nami.face(Math.PI,true);nami.rest('swing',0)
        cam.move(lane.point(-.25,-1.25,1.85),lane.point(.3,.05,1.15),46,.5)
        momo.mood='calm'
        const good=yield* gather('light',{span:1.75-.2*round,low:.62,high:.84,size:1.15,where:out=>{out.copy(start);out.y+=1.1},frame(v,dt) {
          nami.rest('swing',.42*v);k.effort(v*.4)
          if(Math.random()<dt*30*v) sparks.burst('glow',start.x+(Math.random()-.5)*1.6,start.y+.4+Math.random()*1.5,start.z+(Math.random()-.5),1,{color:0x53ffcb,speed:.4,size:.24,life:.5})
        }})
        if(!good) {momo.mood='sad';nami.play('swing',.46,.9,.35);sound.whoosh(.4);yield* go(lane.point(.06),.35);return false}
        momo.mood='roar'
        const time=.42+.17*round,length=goal.z-start.z
        for(let i=0;i<many;i++) lane.drop(i,.05+time*clamp((poleAt(i)-start.z)/length,0,1))
        yield* wait(.05)
        sound.whoosh(1.3);sound.drum(1.2);cam.jolt(.05)
        cam.move(lane.point([.02,.28,.6][round],-1.1,1.5),lane.point([.5,.85,1.15][round],.1,1.1),52,time)
        let done=0
        nami.rest('swing',.55)
        yield* wait(time,u=>{
          nami.position.lerpVectors(start,goal,u)
          streak(3,0x53ffcb)
          sparks.burst('shard',nami.position.x,nami.position.y+1.1,nami.position.z,4,{color:0x53ffcb,blend:0xffffff,shine:2,speed:1.4,dir:breeze.set(0,.2,7),size:.13,life:.4,gravity:0})
          while(done<many && poleAt(done)<nami.position.z+.7) lane.slice(done++,1.4)
        })
        while(done<many) lane.slice(done++,1.4)
        nami.put(goal);nami.rest('swing',.99)
        sparks.ring(goal.x,goal.z,2,0x53ffcb,2)
        sound.chime(round*3);panel.bead(round,'best')
        momo.mood='joy'
        yield* wait(1)
        lane.regrow()
        return true
      })
    }
    film();glad()
    const akane=k.bring('akane',lane.point(.8,.5),nami.position)
    akane.mood='smile'
    nami.toward(akane.position,true);nami.rest('')
    cam.cut(lane.point(.78,-1.35,1.5),lane.point(.95,.15,1.2),38)
    yield* line('So bist du als Kind gerannt. Nur ohne Drachen.',2.6)
    yield* line('Den habe ich gefunden.',1.4,'Nami')
  }

  // ---------- 7 · Blütensturm: der Kreis streift fünf Bündel
  function* blossoms():Script {
    const n=5,angle=(i:number)=>-Math.PI/2+i*tau/n,far=2.35
    const ring:Riser[]=Array.from({length:n},(_,i)=>[far*Math.cos(angle(i)),far*Math.sin(angle(i)),.55] as const)
    const middle=at('ring')
    yard.raise(ring,.9);yard.bundles(true)
    master(at('ring',-4.4,0,1.9),middle)
    nami.put(middle);nami.face(0,true)
    cam.cut(at('ring',-3.9,2.7,2.9),at('ring',.2,.8,-.2),44,.9)
    yield* line('Schneid nicht die Blüten. Schneid mit ihnen.')
    // Ein Wink von Sora: Eine Blüte streift das nächste Bündel, und es fällt.
    k.teacher!.pose='point'
    const nearest=yard.top(3)
    yield* wait(.8,u=>petal(mix(k.teacher!.position.x,nearest.x,u),nearest.y+.9-.3*u,mix(k.teacher!.position.z,nearest.z,u),1,.2))
    yard.cut(3);sound.cut(1)
    yield* wait(.9)
    k.teacher!.rest()
    for(let i=0;i<3;i++) {
      nami.face(i*2.2);nami.play('swing',.4,.85,.3);sound.whoosh(.6)
      petal(middle.x,middle.y+1.4,middle.z,18,1.6)
      yield* wait(.36)
    }
    nami.play('mourn',0,.4,.5,.7)
    yield* line('Hatschi.',1.2,'Nami')
    yield* line('Kein einziger Halm. Dafür duftest du.',1.9)
    yield* days([
      {title:'Am vierten Tag',line:'Blüten fegen. Auch das ist Schwertkunst, sagt sie.',color:dawn,shade:.45,span:2.6,eye:at('post',2.6,1.4,-2.6),look:at('post',0,.9,-1),to:at('post',2.2,1.2,-2.9),
        start() {nami.put(at('post',0,0,-.92));nami.face(Math.PI,true)},each(u) {if(!nami.acting) {nami.play('swing',.3,.9,.6);sound.whoosh(.4);petal(nami.position.x,nami.position.y+.3,nami.position.z+.5,8);if(u>.5) post.strike(.4,1)}}},
      {title:'Am zwölften Abend',line:'Sie fallen nicht mehr. Sie warten.',color:dusk,shade:.5,span:2.8,eye:at('ring',-2.4,.8,2.4),look:at('ring',0,1.2,0),to:at('ring',-1.3,1.2,2.9),
        start() {nami.put(middle);nami.face(0,true);nami.rest('meditate',0);storm=.01},each(u) {storm=.35*u}}
    ])
    storm=0
    yard.bundles(true)
    nami.put(middle);nami.face(0,true);nami.rest('swing',.2)
    cam.cut(at('ring',-3.7,3.5,1.7),at('ring',.2,.5,-.1),56)
    play(n,['light','Schneiden'])
    yield* fadeIn()
    yield* rule('Der Ring kreist. Schneide, wenn er ein Bündel berührt.')
    // Kein Verlieren: Der Kreis läuft weiter, bis alle fünf Bündel gefallen sind. Danach einmal andersherum.
    for(const way of [1,-1]) {
      const cut=new Array<boolean>(n).fill(false)
      let a=-Math.PI/2-1.6*way,hits=0,passed=-1
      panel.clear()
      while(hits<n) {
        const dt=yield
        const speed=((way>0?1.35:1.6)+.18*hits)/Math.min(1.5,ease()),reach=.24*ease()
        a+=speed*dt*way
        let near=-1,gap=9,ahead=9
        for(let i=0;i<n;i++) if(!cut[i]) {
          const off=Math.atan2(Math.sin(angle(i)-a),Math.cos(angle(i)-a))
          if(Math.abs(off)<Math.abs(gap)) {gap=off;near=i}
          ahead=Math.min(ahead,off*way>-.02?off*way:off*way+tau)
          spot.copy(yard.top(i,tmp));spot.y+=.5
          marks.ring(spot,.7,.6,0xffe3f1,.4,.035)
        }
        const touching=Math.abs(gap)<reach
        spot.set(middle.x+far*Math.cos(a),middle.y+1.05,middle.z+far*Math.sin(a))
        marks.ring(spot,.55,.55,touching?0x8ff5d0:0xff9edb,1,.07,touching?.45:.14)
        if(Math.random()<dt*26) petal(spot.x,spot.y,spot.z,1,.3)
        k.wish.key='light';k.wish.hold=false;k.wish.in=ahead/speed
        if(touching) passed=near
        else if(passed>=0) {if(!cut[passed]) {misses++;if(misses===3) k.say('Ich lasse ihn langsamer laufen.')}passed=-1}
        let pressed=false
        while(panel.take()) pressed=true
        if(!pressed) continue
        nami.face(Math.atan2(Math.cos(a),-Math.sin(a)));nami.play('swing',.46,.85,.24)
        if(!touching) {sound.whoosh(.5);continue}
        cut[near]=true;passed=-1
        yard.cut(near);sound.cut(1);sound.chime(hits);cam.jolt(.02)
        petal(yard.top(near,tmp).x,tmp.y+.6,tmp.z,26,2.6)
        panel.bead(hits,Math.abs(gap)<reach*.4?'best':'on')
        hits++;storm=hits/n*.8
        k.effort(.3)
      }
      if(way>0) {
        k.wish.key='';storm=.3
        k.say('Und jetzt gegen den Wind.')
        yield* wait(1.1)
        yard.bundles(true);panel.beads(n)
        yield* wait(.5)
      }
    }
    k.wish.key=''
    film();glad()
    yield* wait(.5)
    storm=1
    nami.rest('');nami.play('cheer',0,2,1.8);sound.gong();sound.whoosh(1.3)
    sparks.ring(middle.x,middle.z,3.6,0xff9edb,2.2,middle.y+.9)
    cam.move(at('ring',-2.3,1.7,3),at('ring',0,1.3,0),36,2.8)
    yield* line('Zehn Schnitte, und keine Blüte ist kaputt. Du fegst trotzdem.')
    storm=0
    yard.lower()
  }

  // ---------- 8 · Erdenbrecher: anklopfen, bis fünf Steine springen
  function* quake():Script {
    const stand=at('stones',-2.1,0,-.2),row=at('stones',0,.5,0)
    master(at('stones',-1.3,0,-3),row)
    nami.put(stand);nami.face(Math.PI/2,true)
    cam.cut(at('stones',-2.6,1.8,3.4),at('stones',-1.2,.85,-.4),50,.9)
    yield* line('Der Boden ist kein Gegner. Klopf an.')
    // Sora tippt mit dem Fuß auf. Alle fünf Steine stehen stramm.
    const foot=k.teacher!.position
    sound.thud(.9);cam.jolt(.05)
    sparks.ring(foot.x,foot.z,4.5,0xffa53d,2,foot.y+.08)
    for(let i=4;i>=0;i--) {stones.bounce(i,i+1,3);yield* wait(.08)}
    yield* wait(1.2)
    function* slam(height:number):Script {
      nami.rest('squat',.05)
      yield* wait(.18,u=>{nami.position.y=mix(stand.y+height,stand.y,u*u)})
      nami.put(stand);nami.rest('squat',.5)
    }
    function wave(power:number) {
      sound.thud(1.2*power);sound.drum(1.2*power);cam.jolt(.06+.05*power)
      sparks.ring(stand.x,stand.z,2+3*power,0xffa53d,2,stand.y+.08)
      sparks.burst('dust',stand.x,stand.y+.1,stand.z,18,{color:0xe0c79c,speed:3.4*power,size:.5,life:.9,radius:.5,rim:true})
      sparks.burst('shard',stand.x,stand.y+.1,stand.z,14,{color:0xffa53d,blend:0xffe3a6,speed:2.6,up:2.4,size:.08,life:.6})
    }
    // Scheitern: viel Lärm, ein Stein nickt höflich.
    yield* wait(.5,u=>{nami.position.y=stand.y+1.3*Math.sin(u*Math.PI/2)})
    yield* slam(1.3)
    sound.thud(.5);stones.bounce(0,1,.7)
    yield* wait(.5)
    nami.play('fall',0,.3,.3,.7)
    yield* line('Au.',1,'Nami')
    yield* line('Einer hat genickt. Aus Mitleid.',1.8)
    yield* days([
      {title:'Am fünften Tag',line:'Hundert Kniebeugen. Der Stein zählt mit.',color:rain,shade:.5,span:2.5,eye:at('stones',-4,1.1,2.7),look:at('stones',-1.6,.8,-.2),to:at('stones',-3.6,1.3,2.9),
        start() {nami.put(stand);nami.face(Math.PI/2,true)},each(u) {nami.rest('squat',.5-.5*Math.cos(u*tau*3));k.effort(.7)}},
      {title:'In der dreizehnten Nacht',line:'Erst zuhören. Dann klopfen.',color:night,shade:.58,span:2.8,eye:at('stones',-3.4,.6,1.8),look:at('stones',-1.8,.6,-.1),to:at('stones',-2.9,.5,1.6),
        start() {nami.put(stand);nami.face(Math.PI/2,true);nami.rest('kneel',0)},each(u) {if(u>.7 && u<.73) {stones.bounce(2,4,1.1);sound.thud(.4)}}}
    ])
    nami.put(stand);nami.face(Math.PI/2,true)
    cam.cut(at('stones',-2.4,1.9,3.5),at('stones',-1.1,.95,-.4),50)
    play(4,['heavy','Halten'])
    yield* fadeIn()
    yield* rule('Halten zieht dich hoch. Im hellen Ring lässt du los.')
    for(let round=0;round<4;round++) {
      yield* until(['Du bist gefallen. Du solltest klopfen.','Zu hoch gewollt. Noch mal.','Fast. Der dritte Stein hat gezuckt.'],function*() {
        let height=0
        const good=yield* gather('heavy',{span:1.9-.2*round,low:.6,high:.82,size:1.2,where:out=>{out.copy(nami.position);out.y+=.9},frame(v,dt) {
          height=v*(1.5+.25*round)
          nami.position.y=stand.y+height;nami.rest('cheer',.3)
          if(Math.random()<dt*20*v) sparks.burst('glow',stand.x,stand.y+.1,stand.z,1,{color:0xffa53d,speed:.8,up:1.6,size:.24,life:.5,radius:.7})
        }})
        yield* slam(height)
        if(!good) {sound.thud(.4);stones.bounce(0,1,.5);nami.play('fall',0,.25,.3,.3);yield* wait(.4);return false}
        wave(.6+.15*round);sound.chime(round*2)
        panel.bead(round,'best')
        // Die Welle erreicht die Steine nacheinander.
        const n=round+2
        for(let i=0;i<n;i++) {stones.bounce(i,i+1,2.4+.55*round);yield* wait(.09)}
        yield* wait(.75)
        nami.rest('')
        return true
      })
    }
    film();glad()
    sound.gong();nami.rest('')
    cam.move(at('stones',-3.9,1.6,2.6),at('stones',-1.4,1,-.3),36,2.6)
    yield* line('Alle fünf. Im Dorf fallen jetzt die Teller aus dem Regal.',3)
  }

  // ---------- 9 · Zeitfaden: warten, bis er glüht
  function* thread():Script {
    const stand=at('post',0,0,-.92),from=at('post',-.18,1.2,-1),knot=at('post',0,1.32,-.3),drop=new T.Vector3()
    /** Faden als Punktreihe, dazu das fallende Blatt. */
    function draw(tone:number,alpha:number,hang:number,shiver=0) {
      for(let i=0;i<14;i++) {
        const u=i/13
        tmp.lerpVectors(from,knot,u);tmp.y+=1.15*u+.05*Math.sin(u*9+k.time*(3+shiver*30))*(1-u)*(.3+shiver)
        marks.ring(tmp,.05+.02*alpha,.5,tone,alpha,.4,.9)
      }
      drop.copy(knot);drop.y+=hang;drop.x+=.12*Math.sin(hang*6)
      marks.ring(drop,.13,.62,0x9fe06a,.95,.1,.9)
    }
    master(at('post',1.5,0,.5),stand)
    nami.put(stand);nami.face(Math.PI,true)
    cam.cut(at('post',-2.6,1.55,-2.4),at('post',0,1.3,-.5),38,.9)
    yield* wait(.01)
    k.say('Jeder Augenblick hängt an einem Faden. Zieh, wenn er glüht.')
    yield* wait(2.6,u=>draw(0x7f9fc8,.45,1.15-.3*u))
    // Sora zieht, ohne hinzusehen.
    k.teacher!.pose='reach';sound.chime(4)
    yield* wait(.8,()=>draw(0xffe27a,1,.85,.4))
    k.teacher!.rest()
    sparks.burst('glow',knot.x,knot.y+.85,knot.z,12,{color:0xffe27a,speed:1.4,size:.25,life:.6})
    yield* wait(.8)
    // Scheitern: drei hastige Schläge, das Blatt landet auf ihrem Kopf.
    let hand=1
    yield* wait(1.35,u=>{
      draw(0x7f9fc8,.4*(1-u),.85-.75*u,u)
      if(!nami.acting && u<.85) {hand=-hand;nami.play('punch',hand>0?.12:.62,hand>0?.48:.98,.3);sound.whoosh(.5)}
    })
    yield* line('Es ist nur ein Blatt!',1.4,'Nami')
    yield* line('Und du bist nur eine Minute zu früh.',1.9)
    yield* days([
      {title:'Am ersten Tag',line:'Sitzen. Schauen. Nichts tun.',color:dawn,shade:.5,span:2,eye:at('post',-2.3,.9,-2.5),look:at('post',0,.8,-.8),to:at('post',-2.1,.9,-2.4),
        start() {nami.put(stand);nami.face(Math.PI,true);nami.rest('sit',0)}},
      {title:'Am achten Tag',line:'Sitzen. Schauen. Immer noch nichts tun.',color:dusk,shade:.5,span:2,eye:at('post',-2.1,.9,-2.4),look:at('post',0,.8,-.8),to:at('post',-1.9,.9,-2.3),
        start() {nami.rest('sit',0)}},
      {title:'In der vierzehnten Nacht',line:'Da. Ganz leise.',color:night,shade:.6,span:2.3,eye:at('post',-1.9,.9,-2.3),look:at('post',0,.9,-.8),to:at('post',-1.5,1,-2.1),
        start() {nami.rest('meditate',0)},each(u) {draw(mix(0,1,u)>.7?0xffe27a:0x7f9fc8,.3+.7*smooth(u,.55,.8),1)}}
    ])
    nami.put(stand);nami.face(Math.PI,true);nami.rest('punch',0)
    cam.cut(at('post',-2.3,1.5,-2.3),at('post',0,1.35,-.5),37)
    play(4,['light','Ziehen'])
    yield* fadeIn()
    yield* rule('Warte. Erst wenn der ganze Faden golden glüht.')
    for(let round=0;round<4;round++) {
      yield* until(['Blau ist nicht golden.','Er war noch kalt. Warte länger.','Vorbei. Der nächste kommt.'],function*() {
        const e=ease(),glow=1.3+Math.random()*(1+.35*round),window=(.72-.07*round)*e,false_=round && e===1?glow*.45:-9
        nami.rest('punch',0)
        panel.clear()
        for(let time=0;;) {
          time+=yield
          const hot=time>=glow,flick=Math.abs(time-false_)<.16
          draw(hot?0xffe27a:flick?0x66cdff:0x7f9fc8,hot?1:flick?.85:.4,1.15-.35*time/glow,hot?.5:flick?1:0)
          if(hot) marks.ring(knot,.85,.75,0xffe27a,.9,.05,.14)
          k.wish.key='light';k.wish.hold=false;k.wish.in=hot?0:Math.max(.2,glow-time)
          let pressed=false
          while(panel.take()) pressed=true
          // Ganz zu Beginn ist ein Druck nur ein Rest vom letzten Versuch.
          if(pressed && !hot && time>.35) {k.wish.key='';sound.rim();nami.play('punch',.12,.48,.25);return false}
          if(hot && !pressed && time>glow+window) {k.wish.key='';return false}
          if(hot && pressed) break
        }
        k.wish.key=''
        sound.learned()
        // Die Zeit hängt: das Blatt steht, der Pfosten auch, nur Nami geht.
        k.bound=true;k.pace=.12
        panel.day(0xffe9b0,.35)
        sparks.ring(knot.x,knot.z,1.6,0xffe27a,2,knot.y)
        nami.play('punch',0,.25,.55,.2)
        yield* wait(.55,()=>draw(0xffe27a,1,.8))
        post.strike(1.5,1)
        yield* wait(.5,u=>draw(0xffe27a,1-u,.8-.1*u))
        k.bound=false;k.pace=1
        panel.day(0xffffff,0)
        sparks.burst('leaf',drop.x,drop.y,drop.z,8,{color:0x9fe06a,speed:1.8,size:.11,life:1.2,gravity:1})
        panel.bead(round,'best')
        yield* wait(.35)
        return true
      })
    }
    film();glad()
    nami.rest('');sound.gong()
    cam.move(at('post',-1.7,1.45,-1.9),at('post',0,1.35,-.8),32,2.6)
    yield* line('Das hat einen Atemzug gedauert. Für dich waren es wohl vier.',2.9)
  }

  // ---------- 10 · Sturmschritt: fünf Orte im ganzen Haus
  function* stormstep():Script {
    type Stop={key:Action,word:string,from:T.Vector3,stand:T.Vector3,aim:T.Vector3,eye:T.Vector3,look:T.Vector3,hit():void}
    const swing=(pose:PoseName,a:number,b:number)=>nami.play(pose,a,b,.26,.1)
    const stops:Stop[]=[
      {key:'light',word:'Faust',from:at('post',1.3,0,-3.3),stand:at('post',0,0,-.92),aim:at('post',0,1.2,-.25),eye:at('post',-2.9,1.55,-2.5),look:at('post',.2,1,-.9),
        hit() {swing('punch',.12,.48);post.strike(1.6,1)}},
      {key:'parry',word:'Parade',from:at('dummy',1.9,0,-2.9),stand:dummy.stand.clone(),aim:dummy.contact.clone(),eye:at('dummy',-2.9,1.6,-2.2),look:at('dummy',.3,1.05,-.9),
        hit() {swing('block',.5,.75);dummy.whirl(15);sound.parry(1);sound.wood(1)}},
      {key:'heavy',word:'Wucht',from:at('stones',-2,0,-3.2),stand:at('stones',-1.3,0,-.4),aim:at('stones',-.3,.8,-.4),eye:at('stones',-1.5,1.7,3.4),look:at('stones',-1,.9,-.9),
        hit() {swing('kick',.1,.46);stones.bounce(0,5,3);sound.drum(1.2)}},
      {key:'dodge',word:'Durch',from:lane.point(0),stand:lane.point(.5),aim:lane.point(.5,0,1.2),eye:lane.point(-.2,-1.25,1.9),look:lane.point(.4,.1,1),
        hit() {swing('swing',.46,.85);for(let i=1;i<9;i++) lane.slice(i,1.2)}},
      {key:'jump',word:'Sprung',from:at('ring',-2.5,0,.7),stand:at('ring'),aim:at('ring',0,1.3,0),eye:at('ring',1.3,1.6,3.3),look:at('ring',-1,1.1,0),
        hit() {nami.play('cheer',0,1,.6);sparks.ring(at('ring').x,at('ring').z,3,0x9a8bff,2.2)}}
    ]
    const tint=0x9a8bff
    function* dart(s:Stop,seconds:number):Script {
      leave(s.from,Math.atan2(s.stand.x-s.from.x,s.from.z-s.stand.z))
      nami.rest('swing',.55);sound.whoosh(1.1)
      yield* go(s.stand,seconds,s.key==='jump'?.8:0,()=>streak(2,tint))
      sparks.burst('glow',s.aim.x,s.aim.y,s.aim.z,14,{color:tint,blend:0xffffff,speed:3,size:.3,life:.4})
      cam.jolt(.04)
      nami.rest('')
      s.hit()
    }
    const sora=master(at('ring',0,0,-1.6),at('ring',0,0,1))
    nami.put(at('ring',0,0,1));nami.face(0,true)
    cam.cut(at('ring',3.9,1.7,1.9),at('ring',-.1,1.1,-.1),44,.9)
    yield* line('Fünf Ziele, ein Atemzug. Frag deine Füße nicht.')
    // Vormachen: Sora ist weg und steht hinter Nami.
    leave(at('ring',0,0,-1.6),Math.PI);sound.whoosh(1.2)
    sora.place(at('ring').x-.4,at('ring',0,0,2.4).z,0)
    sparks.burst('glow',sora.position.x,sora.position.y+1,sora.position.z,14,{color:tint,speed:2,size:.3,life:.5})
    yield* wait(.7)
    nami.face(Math.PI)
    yield* line('Hier hinten.',1.1)
    // Scheitern: Nami ist schnell, der Pfosten auch.
    nami.put(stops[0].from);nami.toward(stops[0].stand,true)
    cam.cut(stops[0].eye,stops[0].look,40)
    yield* wait(.3)
    sound.whoosh(1)
    yield* go(at('post',0,0,-.4),.22)
    post.strike(1.8,0);hurt(1);nami.play('fall',0,1,.5,1.1)
    yield* go(at('post',-.3,0,-1.9),.35,.2)
    yield* line('Gefunden.',1.1,'Nami')
    yield* line('Schnell bist du. Jetzt noch rechtzeitig.',1.9)
    yield* days([
      {title:'Am dritten Tag',line:'Nur ankommen. Ohne Beule.',color:rain,shade:.5,span:2.3,eye:lane.point(.75,-1.3,1.2),look:lane.point(.2,.1,1),to:lane.point(.8,-1.1,1.3),
        start() {nami.put(lane.point(0));nami.face(Math.PI,true);nami.rest('squat',.2)},
        each(u) {nami.put(tmp.copy(lane.point(0)).lerp(lane.point(.6),smooth(u,.4,.55)));if(u>.4 && u<.55) streak(1,tint)}},
      {title:'In der zwölften Nacht',line:'Die Füße antworten nicht mehr. Sie sind schon da.',color:night,shade:.58,span:2.8,eye:at('ring',4.4,2.2,2.2),look:at('ring',0,.8,-.4),to:at('ring',4,2.6,2.4),
        start() {sora.place(at('ring').x,at('ring',0,0,-.2).z,Math.PI*.75);sora.pose='seiza';nami.rest('squat',.2)},
        each(u) {const i=Math.min(4,Math.floor(u*5)),a=i*tau*2/5;nami.position.set(at('ring').x+2.3*Math.sin(a),at('ring').y,at('ring').z-.2+2.3*Math.cos(a));if(u*5%1<.12) streak(3,tint)}}
    ])
    sora.root.visible=false
    play(5,[stops[0].key,stops[0].word])
    nami.put(stops[0].from);nami.toward(stops[0].stand,true)
    cam.cut(stops[0].eye,stops[0].look,40)
    yield* fadeIn()
    yield* rule('Die Farbe sagt dir die Taste. Drück, wenn der Ring sich schließt.')
    for(const [i,s] of stops.entries()) {
      nami.rest('');nami.put(s.from);nami.toward(s.stand,true)
      cam.cut(s.eye,s.look,40)
      // Nur die Taste zeigen, die jetzt zählt.
      panel.hints([s.key,s.word])
      yield* until(['Falscher Fuß. Gleicher Ort, noch mal.','Zu spät. Das Ziel wartet nicht.','Atmen. Dann los.'],function*() {
        nami.put(s.from);nami.toward(s.stand);nami.rest('squat',.16)
        const grade=yield* tap(s.key,1.5-.09*i,{size:.8,window:.23,where:out=>out.copy(s.aim)})
        if(!grade) {nami.play('fall',0,.3,.3,.3);yield* wait(.3);return false}
        yield* dart(s,.16)
        panel.bead(i,grade===2?'best':'on');sound.chime(i)
        yield* wait(.62)
        return true
      })
    }
    // Gelingen: alles noch einmal, ohne Pause dazwischen.
    film()
    lane.regrow()
    yield* wait(.5)
    for(const s of stops) {
      nami.put(s.from);nami.toward(s.stand,true)
      cam.cut(s.eye,s.look,44)
      yield* dart(s,.11)
      yield* wait(.17)
    }
    const end=k.bring('sora',at('ring',1.3,0,-.9),at('ring'))
    end.mood='smile'
    nami.toward(end.position)
    sound.gong()
    cam.cut(at('ring',2.9,1.5,1.7),at('ring',.4,1.15,-.4),38)
    yield* line('Der Tee ist noch nicht einmal gezogen.',2.3)
  }

  const lessons:readonly (null|(()=>Script))[]=[null,afterimage,breath,doubleJump,parry,whirlwind,lance,blossoms,quake,thread,stormstep]

  /** Das Namensbrett an der Südwand dreht sich um. */
  function* plaque(id:number):Script {
    const board=wall.at[1]
    k.late=null
    cam.cut(board.clone().add(spot.set(-.9,-.15,-2.9)),board,36)
    cam.move(board.clone().add(spot.set(-.2,.02,-2.2)),board,32,1.8)
    panel.hush()
    flipped=true
    wall.right(id,0)
    yield* wait(.45)
    let shown=0
    yield* wait(.5,u=>{const s=Math.ceil(u*8);if(s!==shown) {shown=s;wall.right(id,s/8)}})
    sound.wood(1);sound.learned()
    sparks.burst('glow',board.x,board.y,board.z-.2,16,{color:0xffd27a,speed:1.6,size:.22,life:.7})
    panel.say(skillNames[id],'Gelernt',1.9)
    yield* wait(1.7)
    flipped=false
  }

  return {
    knows:(id:number)=>!!lessons[id],
    *run(id:number):Script<boolean> {
      const lesson=lessons[id]
      if(!lesson) return false
      misses=0
      before=k.hero.momo.mood
      film()
      yield* lesson()
      yield* plaque(id)
      return true
    },
    /** Räumt auch nach einem Abbruch mitten in der Szene auf. */
    reset() {
      hideGhost()
      glowing=false;storm=0
      yard.lower()
      if(k.teacher) {yard.bokken(k.teacher,false);k.teacher.rest()}
      k.hero.momo.mood=before
      if(flipped) {flipped=false;wall.right()}
    },
    update(dt:number,t:number) {
      if(age>=0 && ghost) {
        age+=dt
        ghost.update(dt,t)
        recall.strength.value=Math.max(0,1-age/.95)
        if(age>.95) {
          const p=ghost.root.position
          petal(p.x,p.y+1,p.z,10,2)
          hideGhost()
        }
      }
      if(glowing) water.lanterns.forEach((l,i)=>{l.lit=.1+.9*smooth(calm.value*6,i,i+1)})
      if(storm>0) {
        const p=k.hero.position
        for(let left=dt*70*storm;left>0;left--) if(Math.random()<left) {
          const a=Math.random()*tau,r=.8+Math.random()*1.9
          breeze.set(-Math.sin(a)*4.4,.5,Math.cos(a)*4.4)
          sparks.burst('leaf',p.x+Math.cos(a)*r,p.y+.4+Math.random()*1.5,p.z+Math.sin(a)*r,1,{color:0xff9edb,blend:0xffe3f1,speed:.4,dir:breeze,size:.12,life:.8,gravity:.2,drag:.8})
        }
      }
    }
  }
}

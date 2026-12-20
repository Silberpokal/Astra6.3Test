import type * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import { sparks as makeSparks } from './bosses/shared-sparks'
import { count, type Campaign } from './campaign'
import type { Combat } from './combat'
import { dojoSite, emit, on, stage } from './contracts'
import { boards } from './dojo/boards'
import { court } from './dojo/court'
import { turningDummy } from './dojo/dummy'
import { exams } from './dojo/exams'
import { garden } from './dojo/garden'
import { kit, type Script, wait } from './dojo/kit'
import { bambooLane } from './dojo/lane'
import { place } from './dojo/layout'
import { marks as makeMarks } from './dojo/marks'
import { wear } from './dojo/materials'
import { panel as makePanel } from './dojo/panel'
import { strikingPost } from './dojo/post'
import { sound as makeSound } from './dojo/sound'
import type { Stat, Station } from './dojo/station'
import { liftingStones } from './dojo/stones'
import type { Hero } from './player'
import { tale } from './story/shared'

// Windhaus. Jede Übung ist ein Gerät im Raum: hingehen, E, üben. Jede Prüfung zeigt erst das Scheitern,
// dann die Tage danach, dann das Gelingen. Abläufe sind Generatoren; ein Abbruch räumt über `finally` auf.

const near=90,asleep=120
/** Was Sora beim Zusehen sagt. Höchstens zwei kurze Sätze. */
const remarks:Record<string,{start:string[],won:string[],lost:string[]}>={
  post:{start:['Der Pfosten hat Zeit. Hör auf seinen Takt.','Nicht fester. Genauer.'],won:['Hörst du? Er antwortet.','Die Hand weiß es jetzt.'],lost:['Du warst schneller als dein Atem.','Morgen tut es weh. Übermorgen nicht mehr.']},
  dummy:{start:['Blau hältst du auf. Unter Grün tauchst du weg.','Schau auf den Arm, nicht auf das Gesicht.'],won:['Sie hat dich kaum noch berührt.','Gut. Sie ist nachtragend, ich weiß.'],lost:['Sie gewinnt immer gegen Ungeduld.','Der Arm kommt wieder. Er kommt immer wieder.']},
  stones:{start:['Nicht reißen. Der Stein soll es gar nicht merken.','Atme aus, wenn er oben ist.'],won:['Er liegt leichter als gestern. Er hat sich nicht verändert.','Dein Rücken sagt danke.'],lost:['Er rennt dir nicht weg. Das ist das Gute an Steinen.','Zu viel auf einmal. Setz ab, setz neu an.']},
  balance:{start:['Such nicht den Halt. Such die Mitte.','Fällst du, wirst du nass. Mehr passiert nicht.'],won:['Trocken. Das schaffen nicht viele.','Du hast aufgehört zu kämpfen. Das war es.'],lost:['Das Wasser ist im Herbst kälter. Sei froh.','Du hast gegen den Wind gedrückt. Lehn dich an ihn.']},
  breath:{start:['Einatmen mit dem Kreis. Ausatmen mit dem Kreis.','Lass das Wasser reden. Du hörst nur zu.'],won:['Für einen Moment war es ganz still, oder?','Das Wasser ist dir ausgewichen.'],lost:['Du hast den Atem gejagt. Er kommt von allein.','Kalt, ich weiß. Noch einmal.']},
  lane:{start:['Geh weiter, während du schneidest. Immer weiter.','Das Eisen schneidest du nicht. Da gehst du zurück.'],won:['Der Bambus wächst nach. Danke, dass du gefragt hast.','Sauber. Kein Splitter zu viel.'],lost:['Eine Stange ist nur gefährlich, wenn du stehen bleibst.','Du hast auf die Klinge geschaut. Schau auf die Stange.']},
  leap:{start:[],won:['Und nicht einmal nach unten gesehen.','So läuft der Wind über Dächer.'],lost:['Die Pfosten stehen morgen auch noch.']},
  spar:{start:[],won:['Das war meine beste Deckung. Verrat sie keinem.','Fünf. Gut. Jetzt hilf mir hoch.'],lost:['Fünf für mich. Tee?','Du kämpfst gegen mich. Kämpf mit mir.']}
}
/** Wo Sora steht, während Nami übt. */
const watch:Record<string,()=>T.Vector3>={
  post:()=>place('post',-1.5,0,.7),dummy:()=>place('dummy',1.75,0,.9),stones:()=>place('stones',-2.4,0,.3),
  balance:()=>place('pool',-2.75,0,-2.2),breath:()=>place('pool',-2.9,0,1.6),lane:()=>place('lane',2.1,0,-5.6)
}
const gain:Record<Stat,string>={power:'Kraft',vigor:'Ausdauer',focus:'Sinn'}
const pick=(list:readonly string[])=>list[Math.floor(Math.random()*list.length)]

function build(scene:T.Scene,world:R.World,battle:Combat,hero:Hero,story:Campaign) {
  const sparks=makeSparks(scene,900,8),marks=makeMarks(scene),sound=makeSound(),panel=makePanel()
  sparks.show(true)
  sparks.ground(place('ring').y)
  const k=kit({scene,world,battle,hero,story,sparks,marks,sound,panel})
  k.root.name='Windhaus Training'
  scene.add(k.root)
  const post=strikingPost(k),dummy=turningDummy(k),stones=liftingStones(k),water=garden(k),lane=bambooLane(k),yard=court(k),wall=boards(k)
  const stations:readonly Station[]=[post,dummy,stones,water.balance,water.breath,lane,yard.leap,yard.spar]
  const devices={post,dummy,stones,water,lane,yard,wall}
  return {k,stations,devices,lessons:exams(k,devices)}
}
export type House=ReturnType<typeof build>

export function dojo(scene:T.Scene,world:R.World,battle:Combat,hero:Hero,story:Campaign) {
  let house:House|null=null,script:Script|null=null,station:Station|null=null,awake=false
  let request=-1,here:Station|null=null,rested=0
  on('ask:training',({id})=>{request=id})

  const limit=()=>Math.min(10,2+count(story.state.won))
  function finish() {
    const ending=script
    script=null
    ending?.return()
  }
  function stop() {if(script) {house!.k.sound.rim();finish()}}

  /** Alles, was jede Übung am Ende zurückgibt, auch mitten im Schlag. */
  function tidy(k:House['k'],at:T.Vector3|null) {
    k.pace=1;k.bound=false;k.late=null;k.wish.key='';k.wish.hold=false;k.wish.axis=0
    k.nami.stop();k.cam.release();k.dismiss();k.panel.free();k.panel.quiet()
    if(at) k.nami.put(at)
    if(stage.mode==='training') stage.mode='free'
    battle.heal(999)
    rested=.5
  }
  /** Kamera auf die Tafel, die neue Kerbe wird geschlagen. */
  function* notch(stat:Stat):Script {
    const {k,devices:{wall}}=house!,row=wall.stats.findIndex(([name])=>name===stat),at=wall.at[0]
    k.cam.cut(at.clone().add({x:.9,y:-.15,z:-2.7} as T.Vector3),at,34)
    k.cam.move(at.clone().add({x:.25,y:.05,z:-1.9} as T.Vector3),at.clone().add({x:-.15,y:.42-.55*row,z:0} as T.Vector3),30,1.6)
    wall.left(row,0)
    yield* wait(.55)
    for(let i=1;i<=3;i++) {
      wall.left(row,i/3)
      k.sound.wood(.9);k.cam.jolt(.014)
      const x=at.x+1.42-(420+(story.state[stat]-1)*58)/1024*2.84,y=at.y+.89-(118+row*196)/640*1.78
      k.sparks.burst('shard',x,y,at.z-.08,9,{color:0xe0b070,blend:0x8a5a38,shine:1,speed:1.5,up:.4,size:.045,life:.7,gravity:7})
      yield* wait(.2)
    }
    k.sound.chime(story.state[stat])
    yield* wait(1.25)
  }
  function* practise(s:Station):Script {
    const {k}=house!,state=story.state,level=state[s.stat],words=remarks[s.id]
    let won=false
    try {
      station=s
      k.sound.open()
      if(!s.free) {
        stage.mode='training'
        k.panel.grab(stop)
        const at=watch[s.id]()
        k.bring('sora',at,s.reach.spot)
      }
      if(words.start.length) k.say(words.start[Math.min(level,words.start.length-1)] ?? pick(words.start))
      won=yield* s.train(Math.min(9,level))
      if(won && level<limit()) {
        state[s.stat]=level+1
        story.save()
        wear.value=house!.devices.wall.worn
        if(s.free) {stage.mode='training';k.panel.grab(stop)}
        else k.nami.rest('cheer',0)
        k.say(pick(words.won))
        yield* wait(s.free?.5:1.5)
        k.nami.rest('')
        yield* notch(s.stat)
      } else {
        k.say(won?(level>=10?'Mehr kann dir das Haus nicht geben.':'Für heute reicht es. Den Rest lernst du draußen.'):pick(words.lost))
        if(!s.free) {k.nami.rest('');yield* wait(1.7)}
      }
    } finally {
      s.reset()
      station=null
      house!.devices.wall.sync()
      tidy(k,s.free?null:s.reach.spot)
      if(won) k.nami.face(Math.PI)
    }
  }
  function* lesson(id:number):Script {
    const {k,lessons,devices,stations}=house!,home=place('ring',0,0,-1.2)
    let learned=false
    try {
      stage.mode='training'
      k.sound.open()
      k.panel.grab(stop)
      learned=yield* lessons.run(id)
    } finally {
      for(const s of stations) s.reset()
      lessons.reset()
      tidy(k,home)
      k.nami.face(0,true)
      // Erst jetzt melden: Die Geschichte darf sofort ihre Szene beginnen.
      if(learned) emit('skill:learned',{id})
      devices.wall.sync()
      wear.value=devices.wall.worn
    }
  }
  function begin(next:Script) {
    finish()
    house!.k.panel.quiet()
    script=next
    advance(0)
  }
  function advance(dt:number) {
    const current=script
    if(!current) return
    try {if(current.next(dt).done && script===current) script=null}
    catch(e) {
      // Ein Fehler in einer Übung darf Nami nicht im Training festhalten.
      console.error('Windhaus',e)
      if(script===current) script=null
      tidy(house!.k,null)
    }
  }

  // E gehört dem Windhaus nur an einer Station und während einer freien Übung.
  const commands=hero.input.commands
  let mine:typeof commands.action|null=null
  function listen() {
    if(commands.action===mine) return
    const game=commands.action
    mine=code=>{
      if(script && station?.free && stage.mode==='free' && (code==='KeyE' || code==='Escape')) {stop();return}
      if(script && stage.mode==='training') return
      if(!script && here && code==='KeyE' && stage.mode==='free') {begin(practise(here));return}
      game(code)
    }
    commands.action=mine
  }
  function offer(k:House['k']) {
    here=null
    if(stage.mode==='free' && !script && rested<=0 && !tale.prompt && !tale.filming && !stage.boss && !hero.flying) {
      const p=hero.position
      let best=1
      for(const s of house!.stations) {
        const d=Math.hypot(p.x-s.reach.spot.x,p.z-s.reach.spot.z)/s.reach.radius
        if(d<best && Math.abs(p.y-s.reach.spot.y)<1.3) {best=d;here=s}
      }
    }
    if(!here) {if(!script) k.panel.quiet();return}
    const s=here,full=story.state[s.stat]>=limit()
    k.panel.prompt(s.name,`${s.detail} · ${full?`${gain[s.stat]} ist ausgeschöpft`:gain[s.stat]}`,()=>begin(practise(s)))
  }

  return {
    get house(){return house},
    get busy(){return !!script},
    get station(){return station},
    stop,
    /** Für die Prüfung im Labor: Station oder Prüfung direkt beginnen. */
    start(what:string|number) {
      if(!house) return false
      const s=typeof what==='string'?house.stations.find(s=>s.id===what):null
      if(typeof what==='string' && !s) return false
      if(s) {hero.position.copy(s.reach.spot);begin(practise(s))} else begin(lesson(what as number))
      return true
    },
    update(dt:number,t:number) {
      const p=hero.position,far=Math.hypot(p.x-dojoSite.x,p.z-dojoSite.z)
      if(!house && (far<near || request>=0)) {
        house=build(scene,world,battle,hero,story)
        wear.value=house.devices.wall.worn
      }
      if(!house) return
      const {k}=house
      listen()
      if(request>=0 && !script) {
        const id=request
        request=-1
        if(far>60) hero.warp(dojoSite.x,dojoSite.z-9)
        if(house.lessons.knows(id)) begin(lesson(id))
      }
      const on=far<asleep || !!script
      if(on!==awake) {awake=on;k.root.visible=on;k.sparks.show(on)}
      if(!on) {here=null;return}
      rested=Math.max(0,rested-dt)
      k.stick=k.panel.poll()
      k.panel.tick(dt)
      advance(dt)
      // Stirbt Nami oder übernimmt die Geschichte, endet die Übung von selbst.
      if(script && station?.free && (battle.state.result || stage.mode==='cinematic' || stage.mode==='dialogue' || stage.mode==='boss')) finish()
      const slow=dt*(k.bound?1:k.pace)
      for(const s of house.stations) s.update(s.free?dt:slow,t)
      house.lessons.update(dt,t)
      // In der freien Übung steht sonst Soras Doppelgängerin vor dem Haus.
      if(k.teacher) {const twin=scene.getObjectByName(`Figur ${k.teacher.name}`);if(twin) twin.visible=false}
      k.update(dt,t)
      offer(k)
    }
  }
}

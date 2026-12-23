import * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import { abilities } from './arms'
import type { Campaign } from './campaign'
import { count, has } from './campaign'
import { sound, type Track } from './chimes'
import { bark, cinema, hush, type Scene } from './cinema'
import type { Combat } from './combat'
import { acts, emit, on, regions, skill, stage, type Target } from './contracts'
import type { foes } from './foes'
import { hamlets, inHamlet } from './hamlets'
import type { Hero } from './player'
import { biome } from './biomes'
import { shaders } from './gentle'
import { locals } from './story/folk'
import { marks } from './story/marks'
import { scenes } from './story/scenes'
import { hint, tale, type Goal } from './story/shared'
import { floor } from './terrain'
import { breeze } from './weather'

/*
 * Handlung. `Save.scene` zählt Stationen; jede weiß, was gerade zu tun ist und wann es weitergeht. Jede Station
 * lässt sich nach dem Neuladen von vorn betreten. Innerhalb eines Akts ist die Reihenfolge der Hüter frei.
 */
type Station={
  /** Index in `acts`. */
  act:number
  line:()=>string
  goals:()=>Goal[]
  /** Beim Betreten, auch nach dem Laden. */
  enter?:()=>void
  /** Jedes Bild im freien Spiel. */
  update?:(dt:number)=>void
}
/** Welche Fähigkeit die Antwort auf einen Hüter ist (notes/geschichte.md). */
const answer:Partial<Record<number,number>>={5:skill.doubleJump,6:skill.afterimage,1:skill.airCombo,7:skill.quake,2:skill.breath,8:skill.parry,
  3:skill.stormstep,9:skill.thread,4:skill.lance}
/** Was ein befreiter Hüter gibt: eine Waffe oder Vertrauen (mehr Leben). */
const gift:Partial<Record<number,number>>={6:7,1:5,7:6,8:2,3:8,9:9}
const trust=[5,2]
const hex=(i:number)=>regions[i].color
const el=(id:string)=>document.getElementById(id)!

export function storyline(scene:T.Scene,camera:T.PerspectiveCamera,hero:Hero,story:Campaign,battle:Combat,
  enemies:ReturnType<typeof foes>,world:R.World) {
  const params=new URLSearchParams(location.search),practice=params.has('alles')
  const s=story.state,p=hero.position,c=cinema(scene,camera,hero,world),signs=marks(scene)
  const film=scenes({hero,story,marks:signs})
  const seen=(i:number)=>has(s.met,i),won=(i:number)=>has(s.won,i)
  const near=(x:number,z:number)=>Math.hypot(p.x-x,p.z-z)

  // ---------- Hüter
  /** Beim ersten Betreten beginnt es von selbst, danach auf Zuruf. */
  let armed=true,rematch=-1
  function challenge(i:number) {
    const go=()=>{emit('ask:boss',{index:i})}
    if(practice || seen(i)) {go();return}
    c.play(film.before[i],()=>{
      s.met|=1<<i
      story.save()
      go()
    })
  }
  function arena(open:readonly number[]) {
    if(stage.mode!=='free' || c.playing || stage.boss) return
    for(const i of open) {
      const r=regions[i],d=near(r.x,r.z)
      if(d>90) continue
      const need=answer[i]
      if(need!==undefined && !has(s.skills,need) && !practice) {
        if(d<42) warnOff(i,abilities[need].name)
        continue
      }
      if(hero.flying) {
        if(d<46) once(`land${i}`,()=>{hint('[F] landen','Momo antippen, um zu landen')})
        continue
      }
      if(d>=30) {armed=true;continue}
      if(!hero.grounded) continue
      if(armed && !seen(i) && !practice && d<25) {armed=false;challenge(i);return}
      if(d<30) offer(won(i)?`${name(i)} noch einmal gegenübertreten`:`${name(i)} herausfordern`,()=>{rematch=won(i)?i:-1;challenge(i)})
    }
  }
  const name=(i:number)=>regions[i].boss.split(',')[0]
  const told=new Map<string,number>()
  let clock=0
  /** Höchstens alle 40 Sekunden derselbe Hinweis. */
  function once(key:string,run:()=>void,pause=40) {
    if((told.get(key)??-99)+pause>clock) return
    told.set(key,clock)
    run()
  }
  function warnOff(i:number,missing:string) {
    once(`need${i}`,()=>{
      hero.momo.mood='fear'
      bark('momo','(Momo stellt sich quer.)')
      bark('nami',`Er hat recht. Ohne ${missing} komme ich da nicht wieder raus. Erst ins Windhaus.`)
      setTimeout(()=>{if(hero.momo.mood==='fear') hero.momo.mood='calm'},4000)
    })
  }
  on('boss:end',({index,result})=>{
    down=false
    if(practice && result!=='defeat') return
    if(result==='retreat') {bark('nami','Nicht so. Kurz Luft holen.');return}
    if(result==='defeat') {
      c.play(film.again(index),()=>{battle.reset();battle.heal(999)})
      return
    }
    if(rematch===index) {
      rematch=-1
      battle.heal(999)
      bark('nami','Immer noch in Form. Beide.')
      return
    }
    story.win(index)
    const w=gift[index]
    if(w!==undefined) story.gain(w)
    if(trust.includes(index)) s.heart++
    if(index===0) hero.wings=true
    story.save()
    battle.heal(999)
    if(index===4) {c.play(film.ending,()=>{c.play(film.epilog,()=>{advance()})});return}
    c.play(film.after[index],()=>{
      battle.heal(999)
      if(index===0) hint('[F] auf Momo steigen  ·  [Shift] losrasen  ·  [J] Rolle','Momo antippen, um aufzusteigen')
      const second=index===1 || index===7
      if(second && won(1) && won(7)) {c.play(film.collapse,()=>{finishAct()});return}
      if([2,3,8].includes(index) && [2,3,8].every(won)) {c.play(film.truth,()=>{finishAct()});return}
      finishAct()
    })
  })
  // Die Befreiten helfen im letzten Kampf.
  const cheers:Record<number,[string,string][]>={
    2:[['oru','Meine Wurzeln halten seine Ringe. Schlag zu, kleine Botin.'],['tarou','Ein letztes Feld. Ich mähe mit.']],
    3:[['raiden','Lang. Kurz, kurz. Jetzt!'],['vael','Lauf. Ich laufe vor dir her.'],['silu','Die Flut trägt dich.']],
    4:[['akane','Nami! Es ist kein Schwertkampf. Hör ihm zu!'],['nami','Momo. Zusammen. Bis zum Schluss.']]
  }
  on('boss:phase',({index,phase})=>{
    if(index!==4 || practice) return
    for(const [who,text] of cheers[phase]??[]) bark(who,text)
    battle.heal(45)
    sound.bell(880,.7,2)
    if(phase===4 && !has(s.skills,skill.heart)) {
      story.learn(skill.heart)
      hint('Herz des Windes gelernt','Herz des Windes gelernt')
    }
  })
  on('skill:learned',({id})=>{
    if(practice) return
    story.learn(id)
    const {name:title,active}=abilities[id]
    c.show('Gelernt',title,3.2,`#${abilities[id].color.toString(16).padStart(6,'0')}`)
    sound.shard()
    const words:Partial<Record<number,string>>={
      [skill.doubleJump]:'Der Boden gehört Tarou. Die Luft gehört dir.',[skill.afterimage]:'Lass sie glauben, sie hätte dich.',
      [skill.airCombo]:'Yara mag die Höhe. Jetzt magst du sie auch.',[skill.quake]:'Das hört Kaida bis ans Meer.',
      [skill.breath]:'Atmen kannst du seit neunzehn Jahren. Jetzt kannst du es richtig.',[skill.parry]:'Gib ihm seinen Hammer zurück.',
      [skill.stormstep]:'Jetzt wird er sich nach dir umdrehen.',[skill.petals]:'Einmal alle. Bitte.',[skill.thread]:'Wenn der Faden glüht, ist sie schon da.',
      [skill.lance]:'Meine Mutter hätte gesagt: zu wild. Mach es genau so.'}
    if(words[id]) bark(id===skill.lance?'akane':'sora',words[id]!)
    if(active) setTimeout(()=>hint(`${title} liegt auf [${1+Math.max(0,battle.slots.indexOf(id))}]`,`${title} liegt bei deinen Knöpfen`),3600)
  })

  // ---------- Niederlage draußen
  let down=false
  on('player:down',()=>{if(!c.playing) down=true})
  function revive() {
    down=false
    const raid=station().act===0 && s.scene===1
    c.play(function*(c) {
      yield* c.wait(.7)
      yield* c.fade(1,.8)
      c.place(raid?0:s.x,raid?41:s.z,0)
      battle.reset()
      battle.heal(999)
      yield* c.wait(.5)
      c.nami.pose('kneel')
      c.close('nami',1.9,.5,-.2,40)
      yield* c.fade(0,.9)
      yield* c.say('nami',raid?'Nicht hier. Nicht heute.':'Aua. Notiz an mich: vorher schauen, wie viele es sind.',{still:true,auto:true})
      c.nami.pose(null)
    },()=>{if(raid) enter()})
  }

  // ---------- Angebote auf E
  let prompt:{text:string,use:()=>void}|null=null
  function offer(text:string,use:()=>void) {prompt??={text,use}}

  // ---------- Windhaus
  const gate={x:34.4,z:61.4}
  /** Reihenfolge, in der Sora lehrt, was im laufenden Akt fehlt. */
  function lessons():number[] {
    const need=(stations[s.scene]?.act===2?[skill.petals as number]:[]).concat(open().map(i=>answer[i]).filter((x):x is number=>x!==undefined))
    return [...new Set(need)].filter(id=>!has(s.skills,id))
  }
  function teach() {
    if(practice || !lessons().length || near(gate.x,gate.z)>5.5 || hero.flying) return
    const id=lessons()[0]
    offer(`${id===skill.lance?'Akane':'Sora'}: ${abilities[id].name} lernen`,()=>{
      hush()
      emit('ask:training',{id})
    })
  }
  const house=():Goal=>({x:36,z:62.4,name:`Windhaus  ·  ${abilities[lessons()[0]].name}`,color:0xa7d8ff})

  // ---------- Stationen
  const hunt=(act:number):number[]=>acts[act].bosses.filter(i=>!won(i))
  const open=():number[]=>{const now=stations[s.scene];return now?hunt(now.act):[]}
  const quarry=(i:number):Goal=>({x:regions[i].x,z:regions[i].z,name:`${name(i)}  ·  ${regions[i].arena}`,color:hex(i)})
  /** Hüter, denen Nami schon gewachsen ist, sonst das Windhaus. */
  function trail():Goal[] {
    const list=open().filter(i=>answer[i]===undefined || has(s.skills,answer[i]!)).map(quarry)
    if(lessons().length) list.unshift(house())
    return list
  }
  const words=(act:number,text:string)=>()=>lessons().length?`Übe im Windhaus: ${abilities[lessons()[0]].name}`:
    `${text}${acts[act].bosses.length>1?`  ·  ${hunt(act).map(name).join(', ')}`:''}`
  let wave=0,foe:Target[]=[],lull=0
  const visit=(x:number,z:number,r:number,play:()=>Scene,done?:()=>void)=>()=>{
    if(near(x,z)<r && !hero.flying && hero.grounded && stage.mode==='free' && battle.state.tense<=0) c.play(play(),()=>{done?.();advance()})
  }
  const at=(x:number,z:number,name:string,color:number)=>():Goal[]=>[{x,z,name,color}]
  const stations:Station[]=[
    {act:0,line:()=>'',goals:()=>[],enter(){c.play(film.prolog,()=>{advance()})}},
    {act:0,line:()=>'Beschütze das Fest',goals:()=>[],
      enter(){
        wave=0;foe=[];lull=1.2
        hero.momo.mood='weak'
        hint('[J] schlagen  ·  [C] ausweichen  ·  [Leertaste] springen','Schlagen und Ausweichen liegen rechts')
      },
      update(dt) {
        if(foe.some(f=>f.alive)) return
        if((lull-=dt)>0) return
        wave++
        lull=1.1
        if(wave===1) foe=enemies.spawn('fetzen',1,31,4)
        else if(wave===2) {foe=enemies.spawn('fetzen',-2,33,5);bark('nami','Noch mehr. Natürlich.')}
        else if(wave===3) {
          c.play(film.dragonCall,()=>{
            story.learn(skill.call)
            battle.heal(60)
            battle.state.energy=battle.state.maxEnergy
            hint('[Q] Drachenruf','Drachenruf antippen')
            foe=[...enemies.spawn('klinge',2,30,1),...enemies.spawn('fetzen',-3,33,3)]
          })
        } else if(wave===4) {foe=enemies.spawn('schuetze',4,27,2);hint('[X] im letzten Moment: Parade','Parade im letzten Moment')}
        else c.play(film.afterRaid,()=>{story.gain(1);battle.heal(999);advance()})
      }},
    {act:0,line:()=>'Finde Oru im Smaragdwald',goals:()=>open().map(quarry),enter(){hero.momo.mood='weak'}},
    {act:1,line:()=>'Jemand am Windhaus kannte deine Mutter',goals:at(36,60,'Windhaus',0xa7d8ff),
      update:visit(35.5,60,9,()=>film.windhaus,()=>{story.gain(3)})},
    {act:1,line:words(1,'Befreie die Hüter'),goals:trail},
    {act:2,line:()=>'Sprich mit Sora über das Herz',goals:at(36,60,'Sora',0xa7d8ff),update:visit(35.5,60,9,()=>film.third)},
    {act:2,line:words(2,'Befreie die Hüter'),goals:trail},
    {act:3,line:()=>'Sora verschweigt etwas',goals:at(36,60,'Sora',0xa7d8ff),update:visit(35.5,60,9,()=>film.fourth)},
    {act:3,line:words(3,'Befreie die Hüter'),goals:trail},
    {act:4,line:()=>'Stell Sora zur Rede',goals:at(36,60,'Sora',0xa7d8ff),update:visit(35.5,60,9,()=>film.fifth)},
    {act:4,line:words(4,'Finde Kagerou'),goals:trail},
    {act:5,line:()=>'Geht nach Hause',goals:at(4,42,'Blütenpass',0xffdfa0),update:visit(4,42,11,()=>film.sixth,()=>{story.gain(4)})},
    {act:5,line:words(5,'Hol die Splitter von Iri zurück'),goals:trail},
    {act:5,line:()=>'',goals:()=>[]}
  ]
  const last=stations.length-1
  const station=()=>stations[Math.min(s.scene,last)]
  function enter() {
    s.scene=Math.min(s.scene,last)
    armed=true
    people()
    station().enter?.()
  }
  function advance() {
    s.scene=Math.min(last,s.scene+1)
    story.save()
    enter()
  }
  function finishAct() {
    if(hunt(station().act).length===0) {advance();return}
    people()
    armed=true
  }

  // ---------- Wer wo lebt
  const homes=new Map(locals.map(l=>[l,{x:hamlets[l.hamlet].x+l.dx,z:hamlets[l.hamlet].z+l.dz}]))
  function people() {
    if(practice) return
    if(s.scene>=1) {
      c.settle('yuna',-1.6,37.6,Math.PI-.35)
      c.settle('ren',6.9,42.2,-1.3)
    }
    if(s.scene>=3) c.settle('sora',gate.x,gate.z,.35)
    if(s.scene>=last) c.settle('akane',1.6,43.2,.4)
    else if(s.scene===last-1) c.settle('akane',37.6,61.2,-.35)
  }
  const chatter:Record<string,(()=>[string,string][])>={
    yuna:()=>s.scene<3?[['yuna','Der Smaragdwald liegt im Westen. Folge dem Licht. Und iss etwas.']]:
      s.scene>=last?[['yuna','Heute hat jemand einen Brief ohne Adresse abgegeben. „An den Wind.“ Ich habe ihn aus dem Fenster geworfen.']]:
      count(s.won)<5?[['yuna','Ich habe dir nicht alles gesagt. Ich dachte, das schützt dich.'],['nami','Und?'],['yuna','Es hat mich geschützt.']]:
      [['yuna','Als Akane klein war, ist sie auch immer zu spät gekommen. Aber sie ist gekommen.']],
    ren:()=>s.scene>=last?[['ren','Drei Schwänze. Drei. Ich sage es nur.']]:count(s.owned)>5?
      [['ren','Wie viele Waffen trägst du da eigentlich?'],['nami',`${count(s.owned)}.`],['ren','Ich zähle nicht. Ich staune.']]:
      [['ren','Wenn was stumpf wird, komm vorbei. Wenn was abbricht, auch. Wenn du abbrichst, bitte nicht.']],
    sora:()=>s.scene>=last?[['sora','Tee? Akane hat ihn gekocht. Du musst ihn nicht trinken.']]:
      [['sora','Drinnen steht der Pfosten, daneben die Steine. Beides wird nicht leichter. Du schon.'],
        ['sora','Kraft, Ausdauer, Sinn. Mit jedem befreiten Hüter kann dir das Haus mehr beibringen.']],
    akane:()=>s.scene>=last?[['akane','Ich lerne gerade, morgens liegen zu bleiben. Es ist schwerer als alles davor.']]:
      [['akane','Iri ist nicht böse. Es glaubt nur, dass ein ganzes Herz besser ist als zehn freie Stücke.']]
  }
  function talk(who:string,lines:[string,string][]) {
    c.play(function*(c) {
      const f=c.company.get(who)
      if(f) {f.face(p);c.nami.face(f.position)}
      for(const [speaker,text] of lines) yield* c.say(speaker,text)
    })
  }
  function neighbours() {
    if(hero.flying || battle.state.tense>0) return
    for(const [who,lines] of Object.entries(chatter)) {
      const f=c.company.get(who)
      if(f && f.position.distanceTo(p)<2.9) {offer(`Mit ${who[0].toUpperCase()+who.slice(1)} reden`,()=>talk(who,lines()));return}
    }
    for(const [l,place] of homes) if(near(place.x,place.z)<3) {
      offer(`Mit ${l.name[0].toUpperCase()+l.name.slice(1)} reden`,()=>talk(l.name,won(l.boss)?l.after:l.before))
      return
    }
  }
  let round=0
  /** Bewohner der Dörfer entstehen erst, wenn man sie sehen kann. Je Durchgang höchstens einer. */
  function villagers() {
    if(clock<round || c.playing || shaders.pending>6) return
    round=clock+.6
    for(const [l,place] of homes) {
      const d=near(place.x,place.z),here=c.company.has(l.name)
      if(!here && d<85) {c.settle(l.name,place.x,place.z,Math.PI);return}
      if(here && d>190) c.leave(l.name)
    }
  }

  // ---------- Reisen auf dem Wind
  tale.ride=region=>{
    const r=region<0?null:regions[region]
    c.play(function*(c) {
      sound.gust(3,1,800)
      hero.momo.mood='joy'
      yield* c.fade(1,.7,'#e8fff8')
      if(r) c.place(r.x,r.z+36,0)
      else c.place(0,46,0)
      c.wide(r?[r.x,8,r.z]:[2,5,0],8,2.6,52)
      yield* c.wait(.5)
      yield* c.fade(0,.9,'#e8fff8')
      yield* c.wait(.6)
    },()=>{armed=false})
  }

  // ---------- Titelbild
  const page=el('title'),shot={eye:new T.Vector3(),look:new T.Vector3(),fov:46,blend:0}
  let titled=false
  function title() {
    titled=true
    hush()
    stage.mode='title'
    hero.input.clear()
    page.hidden=false
    page.classList.remove('gone')
    el('begin').textContent=story.begun?'Weiterspielen':'Spiel beginnen'
    el('again').hidden=!story.begun
    el('advice').textContent='Maus und Tastatur, Gamepad oder Finger. Am schönsten mit Ton.'
    stage.shot=shot
    sound.music('titel')
  }
  function leaveTitle() {
    titled=false
    page.classList.add('gone')
    setTimeout(()=>{if(!titled) page.hidden=true},900)
    stage.shot=null
    stage.mode='free'
    hero.warp(s.x,s.z)
    enter()
  }
  tale.title=()=>{story.save();location.reload()}
  tale.press=()=>c.press()
  el('begin').onclick=()=>{if(titled) leaveTitle()}
  let certain=false
  el('again').onclick=()=>{
    if(!certain) {certain=true;el('again').textContent='Wirklich alles von vorn?';return}
    // Auch alles neben der Handlung beginnt von vorn, deshalb einmal neu laden und den Titel überspringen.
    story.restart()
    try {sessionStorage.setItem('kazehana.gleich','1')} catch {/* dann eben mit Titelbild */}
    location.reload()
  }
  page.addEventListener('keydown',e=>e.stopPropagation())

  // ---------- Musik und Wind
  let track:Track='aus',kept=0
  function mood(dt:number) {
    const home=Math.max(Math.abs(p.x),Math.abs(p.z))<165
    if(!c.playing) {
      const here=practice || (home?won(0) || s.scene===0:won(biome(p.x,p.z)))
      tale.wind+=((here?1:.28)-tale.wind)*(1-Math.exp(-dt*.8))
      const danger=battle.state.tense>0
      kept=danger?5:Math.max(0,kept-dt)
      const want:Track=stage.mode==='title'?'titel':stage.mode==='boss'?(stage.boss?.index===4?'finale':'boss'):
        stage.mode==='training'?'dorf':danger || kept>0?'gefahr':home?(here?'dorf':'stille'):inHamlet(p.x,p.z)?'dorf':here?'weite':'stille'
      if(want!==track) {track=want;sound.music(want,want==='boss' && stage.boss?[1,1.12,.94,1.06,1,.89,.84,1.19,.79,1][stage.boss.index]:1)}
    } else track='aus'
    breeze.value=.22+.78*tale.wind
  }

  // ---------- Ablauf
  let rest=6,started=false
  if(practice) {
    // Übungsmodus: alles offen, jeder Hüter sofort erreichbar.
    hero.wings=true
    tale.act='Übungsmodus'
    tale.line='Karte öffnen und zu einem Hüter reisen'
    tale.paths=[-1,...regions.keys()]
  } else {
    hero.wings=won(0)
    if(s.x || s.z!==40) hero.warp(s.x,s.z)
  }
  function update(dt:number,t:number) {
    clock+=dt
    if(!started) {
      started=true
      if(!practice) {
        title()
        try {
          if(sessionStorage.getItem('kazehana.gleich')) {sessionStorage.removeItem('kazehana.gleich');leaveTitle()}
        } catch {/* gesperrter Speicher: Titelbild bleibt */}
      }
    }
    if(stage.mode==='title') {
      // Nami von hinten, vor ihr Tor, See und Burg im Gegenlicht.
      const a=t*.09
      shot.eye.set(-1.9+.7*Math.sin(a),floor(-2,45)+2.1+.22*Math.sin(a*.7),46.2+.4*Math.cos(a))
      shot.look.set(3.6+.5*Math.sin(a*.6),floor(0,40)+3.4,20)
    }
    c.update(dt,t)
    for(const f of c.company.values()) if(f.name==='sora') f.root.userData.hidden=stage.mode==='training' && !c.playing
    mood(dt)
    prompt=null
    if(stage.mode==='free' && !c.playing) {
      if(down && !stage.boss) {revive();return}
      const now=station()
      if(!practice) {
        now.update?.(dt)
        if(c.playing) return
        hero.wings=won(0)
        tale.act=s.scene>=last?'Freies Spiel':acts[now.act].name
        tale.line=s.scene>=last?'Der Weg ist frei':now.line()
        tale.goals=now.goals()
        tale.paths=won(0)?[-1,...regions.keys()].filter(i=>i<0 || won(i)):[]
        teach()
        neighbours()
        villagers()
        if((rest-=dt)<0 && hero.grounded && !hero.flying && battle.state.tense<=0 && s.scene>1) {
          rest=8
          if(!regions.some(r=>near(r.x,r.z)<60)) story.rest(p.x,p.z)
          else {
            const i=regions.findIndex(r=>near(r.x,r.z)<60)
            story.rest(regions[i].x,regions[i].z+46)
          }
        }
      }
      if(s.scene>1 || practice) arena(practice || s.scene>=last?regions.map((_,i)=>i):[...open(),...regions.keys()].filter((i,k,a)=>a.indexOf(i)===k && (won(i) || open().includes(i))))
    }
    tale.prompt=prompt
    signs.update(p,practice?[]:tale.goals,stage.mode==='free' && !c.playing,t)
  }
  return {update,cinema:c,film,stations,advance,enter,get station(){return s.scene},
    /** Für Prüfungen: Spielstand setzen und Station betreten. */
    jump(scene:number,wonMask=0,skills=0,owned=1) {
      Object.assign(s,{scene,won:wonMask,skills,owned:owned|1,met:0})
      hero.wings=won(0)
      enter()
    }}
}

import { arms, chapter, count, endings, finale, guardians, has, keys, lessons, letters, maxLife, type Campaign, type Move } from './campaign'
import { hamlets } from './hamlets'
import { sites } from './sites'
import { floor } from './terrain'
import { villagers } from './village'
import { biome, wildHeight } from './biomes'
import type { Combat } from './combat'
import type { flight } from './flight'
import type { player } from './player'

export const villageNames=['Yuna · Windpost','Ren · Schmiede','Sora · Training']
export const firstHamlet=villagers.length+sites.length
const messages={
  mill:'Bei Sonnenaufgang drehen die Flügel das erste Mal. Dann schicken wir einen Sack Mehl und einen Brief mit derselben Windpost los.',
  silk:'Für jeden Drachen, der heimfindet, weben wir einen goldenen Faden ein. Schau hin, Momo. Der letzte ist deiner.',
  bell:'Wenn der Weg im Schnee verschwindet, antworten unsere Glocken einander. Eine für jedes Haus, eine für Reisende.',
  tea:'Unsere feinsten Blätter pflücken wir erst, wenn die Drachen tief fliegen. Sie bringen den Duft der Wolken mit.'
}
const sequence=(moves:readonly Move[])=>moves.map(move=>keys[move]).join(' › ')
const voices=(n:number)=>n===1?'1 Stimme':`${n} Stimmen`
type Hero=Awaited<ReturnType<typeof player>>

function chart() {
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=280
  const ctx=sheet.getContext('2d')!
  const colors=['#336960','#964739','#c9a57a','#a6bdca','#775872','#9e9353']
  for(let j=0;j<280;j++) for(let i=0;i<280;i++){
    const x=(i-140)*22,z=(j-166)*22
    ctx.fillStyle=colors[biome(x,z)]
    ctx.fillRect(i,j,1,1)
    const shade=wildHeight(x,z)-wildHeight(x-15,z-15)
    ctx.fillStyle=shade>0?'#fff3cc':'#162634'
    ctx.globalAlpha=Math.min(.6,Math.abs(shade)/43)
    ctx.fillRect(i,j,1,1)
    ctx.globalAlpha=1
  }
  return sheet.toDataURL()
}

export function journal(story:Campaign,hero:Hero,battle:Combat,race:ReturnType<typeof flight>,notify:(text:string)=>void) {
  const panel=document.querySelector('dialog')!
  const pages=document.querySelector<HTMLElement>('#pages')!
  const s=story.state
  let pin=-1,mapImage='',rematch=false
  const {drill}=battle
  const close=()=>panel.close()
  document.querySelector<HTMLButtonElement>('#close')!.onclick=close
  panel.onkeydown=e=>{
    if(e.code==='KeyM') {e.stopPropagation();close()}
  }
  function page(by:string,title:string) {
    if(document.pointerLockElement) document.exitPointerLock()
    hero.input.clear()
    pages.replaceChildren()
    panel.scrollTop=0
    document.querySelector('#byline')!.textContent=by
    document.querySelector('#heading')!.textContent=title
    if(!panel.open) panel.showModal()
  }
  function text(content:string,tag='p') {
    const node=document.createElement(tag)
    node.textContent=content
    pages.append(node)
    return node
  }
  function option(name:string,fn:()=>void,enabled=true) {
    const button=document.createElement('button')
    button.textContent=name
    button.disabled=!enabled
    button.onclick=fn
    pages.append(button)
    return button
  }
  function balance() {
    text(`${s.coins} Münzen   ·   ${s.ore} Erz   ·   ${count(s.won)} / 5 Stimmen`,'strong')
  }
  function choose(id:number) {
    pin=id
    battle.practice()
    race.cancel()
    close()
  }
  function travel(i:number) {
    if(battle.state.index>=0) return
    const site=sites[i]
    hero.warp(site?.x??0,site?site.z+14:40)
    choose(-1)
  }
  function hamlet(i:number) {
    const place=hamlets[i]
    page(`Windpost  /  Außenstelle ${i+1}`,place.name)
    text(messages[place.kind])
    balance()
    if(!has(s.stamps,i)) option('Poststempel holen · +2 Erz · +15 Münzen',()=>{
      s.stamps|=1<<i
      s.ore+=2
      s.coins+=15
      story.save()
      choose(-1)
      notify(`${place.name} · Schnellreise freigeschaltet`)
    })
    else text(`Poststempel ${count(s.stamps)} / ${hamlets.length}  ·  Schnellreise aktiv`,'strong')
    option('Tee am Dorfplatz · Rasten und heilen',()=>{battle.reset();close();notify('Ausgeruht · Leben und Kraft erneuert')})
  }
  function post() {
    page('Yuna  /  Windpost','Der letzte Windbrief')
    const stage=chapter(s)
    text(s.ending?endings[s.ending-1]:letters[stage===0?0:stage-1])
    if(!s.letter) option('Brief annehmen   ·   Drei Glocken wecken',()=>{
      s.letter=true;story.save();choose(-1)
    })
    else if(!s.delivered) option(`Brief entziffern   ·   ${count(s.bells)} / 3 Glocken`,()=>{
      s.delivered=true;s.coins+=20;story.save();pin=-1;post()
    },s.bells===7)
    else if(stage===4 && !s.ending) {
      for(const [i,name] of ['Das Dorf zeichnen','Die ganze Welt zeichnen'].entries()) option(name,()=>{
        s.ending=i+1;story.save();pin=-1
        page('Epilog  /  Der letzte Windbrief',i?'Keine Ränder':'Post nach Hause')
        text(endings[i])
        option('Mit Momo weiterfliegen',close)
      })
      return
    } else if(s.owned===1) option('Zu Ren · Erste Waffe schmieden',()=>choose(1))
    else if(!s.training) option('Zu Sora · Drachenruf lernen',()=>choose(2))
    text('Dorfladen','h3')
    balance()
    option(`Pflaumentee  ·  +45 Leben  ·  ${s.tea}/5  —  10 Münzen`,()=>{
      s.coins-=10;s.tea++;story.save();post()
    },s.tea<5 && s.coins>=10)
    option(`Herzband  ·  +20 max. Leben  ·  ${s.heart}/3  —  45 Münzen`,()=>{
      s.coins-=45;s.heart++;battle.state.life=maxLife(s);story.save();post()
    },s.heart<3 && s.coins>=45)
    option('Rasten und heilen',()=>{battle.reset();close();notify('Ausgeruht · Leben und Kraft erneuert')})
  }
  function equip(i:number) {
    battle.breakChain()
    s.weapon=i
    story.save()
    choose(-1)
    notify(`${arms[i].name} ausgerüstet`)
  }
  function equipment(forge:boolean) {
    page(forge?'Ren  /  Schmiede':'Reisebuch  /  Ausrüstung',forge?'Klang im Erz':'Die vier Stile')
    text(!s.delivered?'Entziffere zuerst mit Yuna den Brief. Das Erz der Glocken trägt noch kein Lied.':
      forge?'Erz findest du bei den Hütern, in Soras Windstaffel und an den Poststellen der vier Dörfer.':
        'Ren schmiedet neue Formen. Bei Sora lernst du für jeden Stil einen eigenen Sternschluss.')
    balance()
    const grid=text('','div')
    grid.className='arsenal'
    for(const [i,w] of arms.entries()){
      const owned=has(s.owned,i)
      const card=document.createElement('section')
      card.className=`style-${i}${s.weapon===i?' equipped':''}`
      grid.append(card)
      const icon=document.importNode(document.querySelector(`#sigil-${i}`)!,true)
      icon.removeAttribute('id')
      card.append(icon,text(w.name,'h3'),text(w.style),text(`${w.power} Stärke · ${w.reach.toLocaleString('de')} m`,'small'))
      const skill=text(w.finish,'p')
      skill.className=has(s.mastery,i)?'mastered':'latent'
      card.append(skill)
      const lock=count(s.won)<w.seals
      const cost=`${w.ore} Erz + ${w.price} Münzen`
      const label=owned?(i===s.weapon?'Ausgerüstet':'Ausrüsten'):lock?`Ab ${voices(w.seals)} · ${cost}`:
        forge?`Schmieden · ${cost}`:`Bei Ren · ${cost}`
      card.append(option(label,()=>{
        if(!owned){s.coins-=w.price;s.ore-=w.ore;s.owned|=1<<i}
        equip(i)
      },owned?s.weapon!==i:forge && s.delivered && !lock && s.coins>=w.price && s.ore>=w.ore))
    }
    if(!forge) option('Ren · Schmiede markieren',()=>choose(1))
    option('Sora · Windschule markieren',()=>choose(2))
  }
  function startDrill(moves:readonly Move[]) {
    choose(-1)
    const sora=villagers[2]
    hero.warp(sora.x-2.05,sora.z+2.25)
    hero.input.view.yaw=.36
    hero.input.view.pitch=.27
    battle.practice(moves)
  }
  function school() {
    page('Sora  /  Windschule','Im Takt des Windes')
    text('Zeig die Folge hier auf dem Platz. Drücke die nächste Taste, sobald das Zeichen leuchtet. Eine Pause oder falsche Eingabe setzt die Folge zurück. Du zahlst erst bei Erfolg.')
    balance()
    for(const [i,l] of lessons.entries()){
      text(`${i+1}  /  ${l.name}`,'h3')
      text(l.info)
      const label=`${sequence(l.moves)}${l.cost?`  ·  ${voices(l.seals)} + ${l.cost} Münzen`:''}`
      option(i<s.training?'Erlernt':`${i===s.training?'Übung starten · ':''}${label}`,()=>startDrill(l.moves),
        s.training===i && count(s.won)>=l.seals && s.coins>=l.cost)
    }
    text(`Sternschluss  /  ${arms[s.weapon].name}`,'h3')
    text(`Nach dem Drachenruf: ${sequence(finale)} verstärkt den letzten Treffer. ${arms[s.weapon].finish}.`)
    option(has(s.mastery,s.weapon)?'Gemeistert':'Meisterprüfung starten',()=>startDrill(finale),!!s.training && !has(s.mastery,s.weapon))
    text('Windstaffel','h3')
    text(`Sieben Ringe in 55 Sekunden. Steige sofort mit Momo auf 125 m und folge dem goldenen Ring. +25 Münzen, +2 Erz.${s.best?` Rekord: ${s.best/10} s`:''}`)
    option('Staffel starten',()=>{choose(-1);race.start()})
  }
  function challenge(i:number) {
    const boss=guardians[i]
    page(sites[i].name,boss.name)
    const replay=has(s.won,i)
    if(replay) {
      text(boss.memory)
      if(!s.ending) return
    }
    text(boss.hint)
    if(!s.delivered) text('Yuna muss zuerst den Brief entziffern.')
    else if(i===4 && (s.won&15)!==15) text('Die vier anderen Stimmen fehlen noch.')
    else {
      text('Momo bleibt am Boden. Verlasse den goldenen Ring oder drücke R zum Rückzug.')
      option(replay?'Erinnerung durchleben · ohne Belohnung':'Hüter herausfordern',()=>{
        choose(-1)
        rematch=replay
        battle.begin(i,floor(sites[i].x,sites[i].z))
      })
    }
  }
  function outcome() {
    const {index,result}=battle.state
    if(result==='victory') {
      if(!has(s.won,index)) story.win(index)
      if(battle.state.farewell<1) return
      page(`${sites[index].name}  /  ${count(s.won)} von 5 Stimmen`,'Eine Erinnerung')
      text(guardians[index].memory)
      if(!rematch) text('+4 Erz   ·   +60 Münzen','strong')
      option(index===4?'Zurück zu Yuna':'Zur Windpost reisen',()=>travel(-1))
      option('Hier bleiben',close)
    } else if(result==='defeat') {
      page('Momo trägt dich aus dem Sturm','Der Wind dreht')
      text(guardians[index].hint)
      option('Erneut am Schrein starten',()=>travel(index))
      option('Heimkehren',()=>travel(-1))
    } else notify('Rückzug · Der Hüter wartet am Schrein')
    battle.reset()
    pin=-1
  }
  function book() {
    page('Kazehana  /  Reisebuch','Der letzte Windbrief')
    if(battle.state.index>=0) {
      text(guardians[battle.state.index].hint)
      option('Kampf fortsetzen',close)
      option('Zurück zur Windpost · Kampf aufgeben',()=>{battle.reset();travel(-1)})
    } else {
      const stage=chapter(s)
      text(s.ending?endings[s.ending-1]:['Hol bei Yuna den letzten Brief ab.','Wecke die Glocken an Brücke, Burghof und Ostturm. Kehre zu Yuna zurück.','Befreie die ersten vier Stimmen in beliebiger Reihenfolge.','Der Sternenfall ist offen.','Bring den Brief zu Yuna zurück.'][stage])
      balance()
      option(`Ausrüstung · ${arms[s.weapon].name}  /  ${count(s.owned)} von ${arms.length} Stilen`,()=>equipment(false))
      text(`${s.training} / ${lessons.length} Lektionen · ${count(s.mastery)} Sternschlüsse · ${count(s.stamps)} / ${hamlets.length} Poststempel`,'small')
      const map=text('','div')
      map.id='map'
      mapImage||=chart()
      map.style.backgroundImage=`url(${mapImage})`
      function marker(x:number,z:number,label:string) {
        const dot=document.createElement('span')
        dot.textContent=label
        dot.style.left=`${Math.max(4,Math.min(96,(x/22+140)/2.8))}%`
        dot.style.top=`${Math.max(5,Math.min(95,(z/22+166)/2.8))}%`
        map.append(dot)
      }
      marker(0,40,'⌂')
      sites.forEach((site,i)=>marker(site.x,site.z,has(s.won,i)?'✓':String(i+1)))
      hamlets.forEach((place,i)=>marker(place.x,place.z,String.fromCharCode(65+i)))
      marker(hero.position.x,hero.position.z,'◆')
      const x=Math.round(hero.position.x),z=Math.round(hero.position.z)
      text(`Norden ↑   ·   Du ◆   ·   ${x} Ost / ${-z} Nord   ·   ${Math.round(hero.position.y)} m hoch`,'small')
      option('Zur Windpost reisen  ·  R',()=>travel(-1))
      option('Automatisches Missionsziel',()=>choose(-1))
      for(const [i,name] of villageNames.entries()) option(`${name}  ·  markieren`,()=>choose(i))
      text('Hüter','h3')
      for(const [i,site] of sites.entries()){
        const done=has(s.won,i)
        option(`${i+1}   ${site.name}  ·  ${done?'✓ ':''}${guardians[i].name}  ›`,()=>choose(i+3))
        if(done) text(guardians[i].memory)
        if(has(s.visited,i)) option(`Schnellreise · ${site.name}`,()=>travel(i))
      }
      text('Dorfpost','h3')
      text('Hol dir am Dorfplatz mit E einen Poststempel für die Schnellreise, zwei Erz und 15 Münzen.')
      hamlets.forEach(({x,z,name},i)=>{
        option(`${String.fromCharCode(65+i)}   ${name}  ·  markieren`,()=>choose(firstHamlet+i))
        if(has(s.stamps,i)) option(`Schnellreise · ${name}`,()=>{hero.warp(x,z);choose(-1)})
      })
    }
    text('Steuerung','h3')
    text('WASD gehen · Maus ziehen / klicken zum Einfangen · Shift Tempo · E sprechen · F rufen / landen · Leertaste steigen · C sinken · V Vollbild · M Reisebuch')
    text('J / K oder linke / rechte Maustaste im Mausfang: schlagen / schwerer Angriff · Leertaste am Boden: Rolle · Q Drachenruf · H Tee. Kampfziel und Kamera rasten automatisch ein.')
  }
  function train(){
    if(!drill.moves.length) return
    const sora=villagers[2]
    if(hero.flying || Math.hypot(hero.position.x-sora.x,hero.position.z-sora.z)>14) {
      battle.practice()
      notify('Übung beendet · Kehre zu Sora zurück')
      return
    }
    if(drill.hits!==drill.moves.length) return
    if(drill.moves===finale){
      s.mastery|=1<<s.weapon
      notify(`Sternschluss gemeistert · ${arms[s.weapon].finish}`)
    } else {
      const lesson=lessons[s.training]
      s.coins-=lesson.cost
      s.training++
      notify(`${lesson.name} erlernt${s.training===1?'  ·  Q':''}`)
    }
    battle.practice()
    story.save()
  }
  return {book,post,forge:()=>equipment(true),school,hamlet,challenge,outcome,train,travel,
    get practice(){return drill.moves.length>0},get pin(){return pin},get paused(){return panel.open}}
}

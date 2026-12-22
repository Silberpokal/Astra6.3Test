import * as T from 'three/webgpu'
import type { Campaign } from '../campaign'
import { sound } from '../chimes'
import type { Cinema, Flow, Scene } from '../cinema'
import { regions } from '../contracts'
import type { Hero } from '../player'
import { floor } from '../terrain'
import type { Marks } from './marks'
import { tale } from './shared'

// Alle Szenen der Handlung. Folgen (Waffen, Fähigkeiten, Speichern) stehen nicht hier, sondern in story.ts.
// Ton: knapp, warm, ernst mit trockenem Humor. Höchstens zwei kurze Sätze je Zeile.

export type Stagehand={hero:Hero,story:Campaign,marks:Marks}
type P={x:number,z:number}
const {PI}=Math
const south=PI,at=(p:P,dx:number,dz:number):P=>({x:p.x+dx,z:p.z+dz})

export function scenes({hero,marks}:Stagehand) {
  const v=new T.Vector3()
  const wind=(c:Cinema,on:number,seconds=2)=>{const from=tale.wind;c.tween(seconds,k=>{tale.wind=from+(on-from)*k})}
  /** Der Splitter sinkt in Namis Hand. */
  function* receive(c:Cinema,from:P):Flow {
    const start=new T.Vector3(from.x,floor(from.x,from.z)+5.4,from.z),end=new T.Vector3()
    c.nami.face(from)
    c.anchor('splitter',marks.crystal.position)
    marks.shard(start)
    c.cut([hero.position.x+2.6,1.7,hero.position.z+2.8],[from.x,2.6,from.z],44)
    sound.shard()
    c.nami.pose('pull',.2)
    c.tween(3,k=>{
      end.copy(hero.position)
      end.y+=1.32
      end.x+=Math.sin(hero.facing)*.42;end.z-=Math.cos(hero.facing)*.42
      marks.shard(v.lerpVectors(start,end,k),1+.6*Math.sin(k*9))
    })
    yield* c.wait(3)
    c.close('nami',1.6,.5,-.05,36)
    c.nami.pose(null)
    yield* c.wait(1.1)
    marks.shard(null)
    c.anchor('splitter',null)
  }
  /** Erinnerung: Das Bild kippt ins Türkis, Gestalten aus Licht treten auf. */
  function* memory(c:Cinema,play:()=>Flow):Flow {
    yield* c.fade(1,.45,'#c8fff0')
    c.clear()
    c.mood(0x9fe8ff,.85,.1,.1)
    sound.music('trauer')
    sound.gust(3,.5,900)
    const flow=play()
    let step=flow.next(0)
    let shade=0
    while(!step.done) {
      if(shade===0) {shade=1;yield* c.fade(0,.8,'#c8fff0')}
      step=flow.next(yield)
    }
    yield* c.fade(1,.5,'#c8fff0')
    c.clear()
    for(const name of [...c.company.keys()]) if(name.endsWith('*')) c.leave(name)
    c.mood(0xffffff,0,0,.1)
    yield* c.fade(0,.8,'#c8fff0')
  }

  // =============================================================== Akt 1
  const prolog:Scene=function*(c) {
    c.black(1)
    tale.wind=1
    sound.music('dorf')
    c.place(0,41,0)
    const yuna=c.settle('yuna',-1.5,37.6,south-.35),ren=c.settle('ren',7,42.2,-1.3)
    c.cut([-26,15,72],[2,6,12],50)
    c.glide([-14,7,62],[2,4,10],8,46)
    yield* c.wait(.5)
    yield* c.fade(0,1.8)
    yield* c.title('Erster Akt','Der Tag ohne Wind',4)
    yield* c.say('yuna','Du bist zu spät, Nami.')
    yield* c.say('nami','Das Fest auch. Ich sehe noch keinen tanzen.')
    yield* c.say('yuna','Dann flieg eine Runde. Die Kinder warten nicht auf dich. Sie warten auf Momo.',{mood:'smile'})
    hero.momo.mood='joy'
    yield* c.say('momo','(Momo dreht sich einmal um sich selbst. Dann noch einmal, falls es jemand verpasst hat.)')
    ren.walk(2.2,38.6,2.6)
    yield* c.until(()=>!ren.walking,3)
    ren.face(hero.position)
    yield* c.say('ren','Gleich steigen die Drachen! Meiner hat zwei Schwänze. Falls einer fragt.',{pose:'hips',mood:'smile'})
    yield* c.say('nami','Es hat keiner gefragt.')
    yield* c.say('ren','Ich sage ja nur. Falls.')
    // Der Wind hört auf.
    sound.music('aus')
    wind(c,0,1.6)
    c.direct(false)
    c.cut([3.5,1.2,47],[1,4.5,0],44)
    c.glide([2.4,1.1,45],[1,7,-10],4.5,40)
    c.mood(0x8a93a8,.45,.35,3)
    yield* c.wait(3.4)
    c.close('nami',1.35,.3,0,32)
    yield* c.say('nami','Hört ihr das?',{still:true})
    c.close('ren',1.5,.4)
    yield* c.say('ren','Was denn?',{still:true,mood:'surprised',pose:'idle'})
    c.close('nami',1.2,-.2,0,30)
    yield* c.say('nami','Eben. Nichts.',{still:true})
    hero.momo.mood='weak'
    sound.music('stille')
    c.close('momo',2.2,.7,.5,40)
    c.shake(.05)
    yield* c.say('momo','(Momos Flügel sinken. Er fällt nicht. Er wird nur sehr schwer.)',{still:true})
    c.direct(true)
    c.nami.pose('kneel')
    yield* c.say('nami','Momo? He. Aufstehen. Das ist nicht witzig.')
    c.nami.pose(null)
    yield* c.say('yuna','Der Wind atmet nicht mehr. Siebzig Jahre, und nie hat er aufgehört.',{mood:'afraid',pose:'afraid'})
    // Kagerou auf dem Weg zur Brücke.
    const k=c.actor('kagerou',{x:4.2,z:25.4,yaw:south})
    c.direct(false)
    sound.gust(2.4,.5,240)
    c.nami.face(k.position)
    c.over('nami','kagerou',36)
    c.glide([k.position.x-1.4,1.5,k.position.z+3.4],[k.position.x,1.5,k.position.z],6,34)
    yield* c.say('kagerou','Sucht ihn nicht. Das Herz des Windes ist in zehn Stücke zerbrochen.',{still:true})
    c.close('nami',1.4,.3,0,34)
    yield* c.say('nami','Und woher weißt du das?',{still:true})
    c.close('kagerou',1.5,.25,-.05,30)
    yield* c.say('kagerou','Ich habe es zerbrochen.',{still:true})
    c.shake(.35)
    sound.thud(1,52)
    yield* c.fade(1,.1,'#1a0826')
    c.leave('kagerou')
    c.nami.face(0)
    yield* c.fade(0,.5,'#1a0826')
    c.direct(true)
    yield* c.say('ren','Äh. Nami? Mein Schatten hat sich gerade bewegt. Ich nicht.',{mood:'afraid',pose:'afraid'})
    yield* c.say('nami','Rein mit euch. Alle.')
    yuna.walk(-6,43,3);ren.walk(9,43,4)
    yield* c.wait(1)
  }
  const dragonCall:Scene=function*(c) {
    c.direct(false)
    sound.music('stille')
    c.wide([0,1,24],6,2.4,46)
    yield* c.wait(.8)
    c.close('nami',1.5,.3,0,34)
    yield* c.say('nami','Zu viele. Und sie stehen einfach wieder auf.',{still:true})
    hero.momo.mood='roar'
    c.close('momo',2.6,.5,.3,42)
    yield* c.say('momo','(Momo hebt den Kopf. In seiner Kehle wird es hell.)',{still:true})
    c.nami.pose('point')
    c.shake(.3)
    sound.roar(420,.8,1.8)
    c.mood(0x7fffd8,.7,0,.3)
    yield* c.wait(1.2)
    c.close('nami',1.5,-.3,0,34)
    yield* c.say('nami','Licht. Das mögen sie nicht. Noch mal, Momo!',{still:true})
    c.nami.pose(null)
  }
  const afterRaid:Scene=function*(c) {
    sound.music('stille')
    c.black(1)
    c.place(0,41,0)
    hero.momo.mood='weak'
    const yuna=c.actor('yuna',{x:-1.6,z:38,yaw:south-.4}),ren=c.actor('ren',{x:2.4,z:38.4,yaw:south+.5})
    yield* c.fade(0,1)
    yield* c.say('ren','Sind sie weg? Ich habe aufgepasst. Von innen.',{mood:'afraid'})
    yield* c.say('yuna','Zehn Splitter. Und jeder sitzt jetzt in einem alten Hüter und macht ihn rasend.',{mood:'sad'})
    yield* c.say('nami','Zehn Hüter. Und ich habe eine Brieftasche.')
    yield* c.say('yuna','Deine Mutter hatte auch nur die.',{mood:'stern'})
    yield* c.say('ren','Und das hier.',{to:'nami',pose:'offer',mood:'sad'})
    c.direct(false)
    c.close('ren',1.7,.5,-.25,38)
    sound.bell(880,.8,2.4)
    yield* c.say('ren','Die Mondsichel. Lag zehn Jahre in meiner Werkstatt. Sie gehörte Akane.',{still:true})
    c.close('nami',1.5,.35,0,34)
    yield* c.say('nami','Warum sagst du mir das erst jetzt?',{still:true})
    c.direct(true)
    yield* c.say('ren','Weil du mich dann so ansiehst. Genau so.',{pose:'behind'})
    yield* c.title('Neue Waffe','Mondsichel',3,'#ffe08a')
    yield* c.say('yuna','Oru tobt im Smaragdwald. Er war es, der uns jedes Jahr den Frühling geschickt hat.')
    yield* c.say('momo','(Momo versucht zu fliegen. Es wird ein Hüpfer.)')
    yield* c.say('nami','Schon gut. Dann laufen wir eben.')
    yuna.rest();ren.rest()
  }

  // =============================================================== Akt 2
  const windhaus:Scene=function*(c) {
    sound.music('stille')
    c.place(36,58.6,south)
    c.settle('sora',34.4,61.4,.5)
    c.cut([28,6,50],[36,4,70],48)
    c.glide([31,2.4,54],[36,3.4,72],4,42)
    yield* c.wait(2.6)
    yield* c.say('sora','Du hältst die Sichel wie deine Mutter.')
    yield* c.say('nami','Danke.')
    yield* c.say('sora','Das war kein Lob. Sie hielt sie falsch. Sie war nur schneller als alle, die es merkten.',{mood:'stern'})
    yield* c.say('nami','Sie kannten sie.')
    yield* c.say('sora','Neun Jahre Rücken an Rücken. Dann ging sie durch dieses Tor und drehte sich nicht um.',{mood:'sad'})
    const pick=yield* c.ask(['Mir hat sie auch nichts gesagt.','Bringen Sie mir bei, wie man es richtig hält.'])
    if(pick===0) yield* c.say('sora','Dann sind wir schon zwei. Komm rein.')
    else yield* c.say('sora','Das ist der erste kluge Satz heute. Komm rein.',{mood:'smile'})
    yield* c.say('sora','Nimm die hier. Zwei Klingen: Die eine fragt, die andere antwortet.',{pose:'offer'})
    yield* c.title('Neue Waffe','Zwillingswind',2.8,'#8af0ff')
    yield* c.say('sora','Tarou in den Weiden, Mizuchi im Moor. Für jeden fehlt dir etwas. Üb es hier, bevor es dir dort fehlt.')
    yield* c.fade(1,.7)
    c.clear()
    yield* c.title('Zweiter Akt','Was die Felder verschweigen',3.8)
    yield* c.fade(0,.8)
  }
  const third:Scene=function*(c) {
    sound.music('trauer')
    c.place(36,58.6,south)
    const sora=c.settle('sora',34.4,61.4,.5)
    yield* c.say('nami','Das Herz war nie ein Geschenk. Es hat die Drachen an die Menschen gebunden. Für einen Krieg.')
    yield* c.say('sora','Wir haben es Freundschaft genannt.',{mood:'sad'})
    yield* c.say('nami','Es war eine Leine.')
    hero.momo.mood='calm'
    yield* c.say('momo','(Momo sieht von einer zur anderen. Dann legt er sich auf Namis Füße.)')
    yield* c.say('sora','Und wer hat ihn heute angebunden?',{mood:'smile'})
    yield* c.say('nami','Niemand.')
    yield* c.say('sora','Yara und Kaida warten. Und die Schatten kommen inzwischen zu zwanzig. Wir haben zu tun.',{pose:'behind',mood:'stern'})
    sora.rest()
    yield* c.fade(1,.7)
    c.clear()
    yield* c.title('Dritter Akt','Glut und Koralle',3.6,'#ff9a6a')
    yield* c.fade(0,.8)
  }
  const fourth:Scene=function*(c) {
    sound.music('trauer')
    c.place(36,58.6,south)
    c.settle('sora',34.4,61.4,.5)
    yield* c.say('nami','Kagerou hat mich aus den Steinen gezogen. Warum rettet sie mich, wenn sie mich hasst?')
    yield* c.say('sora','Was hat sie gesagt?')
    yield* c.say('nami','„Zwei Schritte nach links.“')
    c.direct(false)
    c.close('sora',1.3,.3,0,30)
    yield* c.say('sora','…',{still:true,mood:'surprised'})
    yield* c.say('sora','Das sagen viele.',{still:true,mood:'stern'})
    c.direct(true)
    yield* c.say('nami','Sora?')
    yield* c.say('sora','Salz, Sturm und Schnee. Drei sind noch übrig, die wissen, warum es das Herz gibt. Frag sie.',{pose:'behind'})
    yield* c.fade(1,.7)
    c.clear()
    yield* c.title('Vierter Akt','Salz, Sturm und Schnee',3.6,'#a7d8ff')
    yield* c.fade(0,.8)
  }
  const fifth:Scene=function*(c) {
    sound.music('stille')
    c.place(36,58.6,south)
    c.settle('sora',34.4,61.4,.5)
    yield* c.say('nami','Sie wussten es.')
    yield* c.say('sora','Ich habe es geahnt. An dem Schnitt, der zu spät kommt. Den hat mir nur eine je gezeigt.',{mood:'sad'})
    yield* c.say('nami','Und Sie sagen nichts.')
    yield* c.say('sora','Hätte ich gesagt: „Vielleicht“? Du wärst nachts losgelaufen. Ohne Schuhe.')
    yield* c.say('nami','… Ohne Schuhe ist übertrieben.')
    yield* c.say('sora','Man sieht ihre Klinge nicht kommen. Man sieht nur den Faden davor. Den bringe ich dir bei.',{mood:'stern'})
    yield* c.fade(1,.7)
    c.clear()
    yield* c.title('Fünfter Akt','Die Klinge meiner Mutter',4,'#d98bff')
    yield* c.fade(0,.8)
  }
  const sixth:Scene=function*(c) {
    sound.music('hoffnung')
    c.place(4.2,41.2,1.4)
    const ren=c.settle('ren',7,42.2,-1.3),yuna=c.settle('yuna',2.4,38.4,south-.5)
    const akane=c.actor('akane',{x:2.2,z:43.4,yaw:.9})
    c.cut([-4,3,49],[6,1.4,41],44)
    c.glide([-1,2,47],[6,1.4,41],4,40)
    yield* c.wait(1.6)
    yield* c.say('yuna','Akane.',{mood:'sad'})
    yield* c.say('akane','Yuna. Du bist alt geworden.',{mood:'smile'})
    yield* c.say('yuna','Und du bist zehn Jahre zu spät zum Essen.',{mood:'smile'})
    yield* c.say('ren','Ich will ja nicht stören. Aber aus zwei Hälften von deinem Schwert kann ich ein ganzes für sie machen.',{to:'nami',pose:'hammer'})
    yield* c.say('akane','Dann mach es leichter. Sie hält zu fest.')
    yield* c.say('nami','Ich stehe neben dir.')
    for(let i=0;i<3;i++) {sound.thud(.35,220+i*40);sound.bell(1180+i*120,.5,1.2);c.shake(.05);yield* c.wait(.55)}
    ren.pose='offer'
    c.direct(false)
    c.close('ren',1.8,.5,-.2,40)
    yield* c.say('ren','Die Himmelsklinge. Ich habe nicht einmal geweint. Fast nicht.',{still:true,mood:'smile'})
    c.direct(true)
    yield* c.title('Neue Waffe','Himmelsklinge',3,'#bff3ff')
    yield* c.say('akane','Am Windhaus zeige ich dir noch etwas. Dafür brauchst du Momo. Und Mut. In dieser Reihenfolge.')
    yuna.rest();ren.rest();akane.rest()
    yield* c.fade(1,.7)
    c.clear()
    yield* c.title('Sechster Akt','Das Herz des Windes',4,'#ff9edb')
    yield* c.fade(0,.8)
  }

  // =============================================================== Vor den Hütern
  /** Ankunft in einer Arena: Blick hinein, ein paar Sätze, dann übernimmt der Hüter. */
  const arrive=(i:number,lines:(c:Cinema)=>Flow):Scene=>function*(c) {
    const s=regions[i]
    sound.music('stille')
    c.direct(false)
    c.nami.face(s)
    c.wide([s.x,5,s.z],7,2.6,50)
    c.show(s.name,s.arena,3.2,`#${s.color.toString(16).padStart(6,'0')}`)
    yield* c.wait(2.6)
    c.close('nami',1.6,.4,0,36)
    c.direct(true)
    yield* lines(c)
  }
  const before:Record<number,Scene>={
    0:arrive(0,function*(c) {
      yield* c.say('nami','In Yunas Geschichten war er kleiner.',{still:true})
      hero.momo.mood='fear'
      yield* c.say('momo','(Momo macht sich so flach, wie ein Drache kann.)')
      yield* c.say('nami','Er ist nicht böse. Schau, er zittert.')
    }),
    5:arrive(5,function*(c) {
      yield* c.say('nami','So viel Korn. Und keiner, der es isst.',{still:true})
      yield* c.say('nami','Das ist kein Feld. Das ist eine Wache.',{still:true})
    }),
    6:arrive(6,function*(c) {
      yield* c.say('nami','Siehst du die Laternen, Momo?',{still:true})
      hero.momo.mood='fear'
      yield* c.say('momo','(Momo sieht sie. Er sieht auch, dass sie blinzeln.)')
    }),
    1:arrive(1,function*(c) {
      yield* c.say('nami','Heiß. Alles hier ist verbrannt, und es brennt trotzdem weiter.',{still:true})
      yield* c.say('nami','Yara! Ich will nur den Splitter!',{still:true})
      yield* c.say('nami','Gut. Das hätte ich mir auch nicht geglaubt.',{still:true})
    }),
    7:arrive(7,function*(c) {
      yield* c.say('nami','Der Panzer da ist dicker als unser Tor.',{still:true})
      yield* c.say('momo','(Momo klopft mit der Pfote auf eine Muschel. Dann fester. Sie bricht.)')
      yield* c.say('nami','Verstanden. Fester.',{still:true})
    }),
    2:arrive(2,function*(c) {
      yield* c.say('nami','Hier hat jemand gebetet. Lange bevor das Wasser kam.',{still:true})
      yield* c.say('nami','Bleib dicht bei mir, Momo. Und trink nichts.',{still:true})
    }),
    8:arrive(8,function*(c) {
      yield* c.say('nami','Lang. Kurz, kurz. Lang.',{still:true})
      hero.momo.mood='joy'
      yield* c.say('momo','(Momos Schwanz schlägt mit. Er kann nichts dafür.)')
      yield* c.say('nami','Dann tanzen wir eben.',{still:true})
    }),
    3:arrive(3,function*(c) {
      yield* c.say('nami','Spuren. Tausende. Alle von einem.',{still:true})
      yield* c.say('nami','Vael! Bleib stehen! Ich bin auch eine Läuferin!',{still:true})
    }),
    9:arrive(9,function*(c) {
      const s=regions[9],k=c.actor('kagerou',{x:s.x,z:s.z+2,yaw:south})
      c.nami.face(k.position)
      yield* c.say('kagerou','Neun Splitter. Du bist weiter gekommen, als ich gehofft habe.')
      yield* c.say('nami','Gehofft oder befürchtet?')
      yield* c.say('kagerou','Gib sie mir. Geh nach Hause.')
      yield* c.say('nami','Nein.')
      yield* c.say('kagerou','Du fragst nicht einmal, warum.')
      yield* c.say('nami','Du würdest es nicht sagen. Das liegt in der Familie.')
      c.direct(false)
      c.close('kagerou',1.3,.15,-.03,28)
      sound.music('aus')
      yield* c.wait(1.8)
      yield* c.say('kagerou','Dann zieh.',{still:true})
      c.leave('kagerou')
    }),
    4:arrive(4,function*(c) {
      const p=hero.position,akane=c.actor('akane',{x:p.x+1.7,z:p.z+.4,yaw:0}),sora=c.actor('sora',{x:p.x-1.8,z:p.z+.6,yaw:0})
      yield* c.say('sora','Der ganze Himmel schaut uns an.',{mood:'stern'})
      yield* c.say('akane','Es setzt das Herz zusammen. Wenn es fertig ist, greift es nach Momo.',{mood:'stern'})
      hero.momo.mood='fear'
      yield* c.say('nami','Hinter mich, Momo.')
      hero.momo.mood='calm'
      yield* c.say('momo','(Momo geht nicht hinter sie. Er stellt sich neben sie.)')
      yield* c.say('nami','Auch gut.')
      akane.pose='guard';sora.pose='guard'
      yield* c.say('akane','Nami. Zwei Schritte nach links.',{mood:'smile'})
      yield* c.say('nami','Immer zwei Schritte nach links.')
    })
  }

  // =============================================================== Nach den Hütern
  const freed=(i:number,lines:(c:Cinema,s:P)=>Flow,shard=true):Scene=>function*(c) {
    const s=regions[i]
    c.black(1)
    c.place(s.x,s.z+8,0)
    sound.music('stille')
    c.wide([s.x,2,s.z],6,2.2,46)
    yield* c.wait(.3)
    yield* c.fade(0,1)
    if(shard) yield* receive(c,s)
    yield* lines(c,s)
    // Der Wind kehrt zurück.
    c.clear()
    c.direct(false)
    sound.music('hoffnung')
    sound.gust(5,1,620)
    wind(c,1,2.5)
    c.wide([s.x,16,s.z-60],10,4,52)
    c.glide([hero.position.x+3,9,hero.position.z+15],[s.x,20,s.z-60],5,56)
    c.show('Der Wind kehrt zurück',s.name,4,`#${s.color.toString(16).padStart(6,'0')}`)
    yield* c.wait(4.4)
  }
  const after:Record<number,Scene>={
    0:freed(0,function*(c,s) {
      yield* memory(c,function*() {
        const mother=c.actor('lauferin',{...at(s,.7,1.2),yaw:south},true),child=c.actor('klein',{...at(s,-.6,1.6),yaw:.9},true)
        c.direct(false)
        c.duo('klein','lauferin',3.2,.1,40)
        yield* c.say('klein','Und wenn der Ast bricht?',{still:true})
        mother.face(child.position)
        yield* c.say('lauferin','Dann trage ich dich.',{still:true,mood:'smile'})
        yield* c.say('klein','Und wenn du nicht da bist?',{still:true})
        yield* c.say('lauferin','Zwei Schritte nach links, Nami. Immer zwei Schritte nach links. Da ist der dicke Ast.',{still:true})
      })
      c.close('nami',1.4,.3,0,32)
      yield* c.say('nami','Das war hier. Ich war neun.',{still:true})
      yield* c.say('nami','Eine Woche später war sie weg.',{still:true})
      hero.momo.mood='joy'
      c.close('momo',2.6,.6,.3,42)
      yield* c.say('momo','(Momo schlägt mit den Flügeln. Diesmal hebt er ab.)',{still:true})
      yield* c.say('nami','Da bist du ja wieder.')
    }),
    5:freed(5,function*(c,s) {
      yield* memory(c,function*() {
        const farmer=c.actor('bauer',{...at(s,-1.2,1),yaw:1.4},true),soldier=c.actor('krieger',{...at(s,1.2,1),yaw:-1.4},true)
        farmer.face(soldier.position)
        c.direct(false)
        c.duo('bauer','krieger',3.6,.1,40)
        yield* c.say('krieger','Der Wind gehört jetzt dem Fürsten. Und die Drachen ziehen, was wir ihnen anbinden.',{still:true})
        yield* c.say('bauer','Und wer bringt die Ernte ein?',{still:true})
        yield* c.say('krieger','Niemand. Ihr kommt mit.',{still:true})
        yield* c.say('bauer','Dann passt der da auf, bis wir zurück sind. Hörst du, Tarou? Bis wir zurück sind.',{still:true,pose:'point'})
      })
      yield* c.say('nami','Siebzig Ernten hat er gewartet.')
      yield* c.say('nami','Sie haben Drachen in einen Krieg geschickt, Momo. Mit diesem Herz.')
    }),
    6:freed(6,function*(c,s) {
      yield* memory(c,function*() {
        c.actor('krieger',{...at(s,1,1),yaw:-2.6},true)
        c.actor('lauferin',{...at(s,-1.1,1.3),yaw:1.8},true)
        c.direct(false)
        c.duo('lauferin','krieger',3.4,.1,40)
        yield* c.say('krieger','Sag ihnen, wir haben es nicht gewusst.',{still:true,pose:'kneel'})
        yield* c.say('lauferin','Was nicht gewusst?',{still:true})
        yield* c.say('krieger','Dass die Drachen nicht freiwillig fliegen. Das Herz hält sie. An unseren Händen.',{still:true})
      })
      c.direct(true)
      yield* c.say('nami','Es bindet sie.')
      hero.momo.mood='sad'
      yield* c.say('momo','(Momo betrachtet Namis Hand. Er weicht nicht zurück.)')
      yield* c.say('nami','Dich auch? Und ich habe gedacht, du magst mich einfach.')
      yield* c.title('Neue Waffe','Nebelketten',2.8,'#9fe8cf')
    }),
    1:freed(1,function*(c,s) {
      yield* memory(c,function*() {
        c.actor('lauferin',{...at(s,0,2),yaw:0},true)
        c.anchor('yara',new T.Vector3(s.x,floor(s.x,s.z)+4.4,s.z-3))
        c.direct(false)
        c.close('lauferin',1.8,.5,.05,38)
        yield* c.say('lauferin','Eines Tages zerbreche ich es. Dann halte deinen Teil fest, Yara.',{still:true})
        yield* c.say('yara','Gegen wen?',{still:true})
        yield* c.say('lauferin','Gegen jeden. Auch gegen mich.',{still:true})
      })
      yield* c.say('nami','Sie war gar nicht wütend. Sie hat ein Versprechen gehalten.')
      yield* c.title('Neue Waffe','Glutfächer',2.8,'#ff9a6a')
    }),
    7:freed(7,function*(c,s) {
      yield* memory(c,function*() {
        c.actor('lauferin',{...at(s,0,2),yaw:0},true)
        c.anchor('kaida',new T.Vector3(s.x,floor(s.x,s.z)+4,s.z-3))
        c.direct(false)
        c.close('lauferin',1.8,-.5,.05,38)
        yield* c.say('kaida','Du verlangst, dass wir gegen dein eigenes Kind kämpfen.',{still:true})
        yield* c.say('lauferin','Ich verlange, dass ihr nicht zu fest zuschlagt.',{still:true,mood:'sad'})
      })
      yield* c.say('nami','Gegen dein eigenes …')
      yield* c.say('nami','Wessen Kind?')
      yield* c.title('Neue Waffe','Korallenspeer',2.8,'#ff9fb4')
    }),
    2:freed(2,function*(c,s) {
      yield* memory(c,function*() {
        c.actor('lauferin',{...at(s,-.6,2),yaw:.2},true)
        c.anchor('silu',new T.Vector3(s.x,floor(s.x,s.z)+4.6,s.z-3))
        c.direct(false)
        c.close('lauferin',1.8,.5,.05,38)
        yield* c.say('lauferin','Und wenn es ganz bleibt? Was will es?',{still:true})
        yield* c.say('silu','Was jedes Herz will. Einen Körper.',{still:true})
        yield* c.say('silu','Es nimmt immer den jüngsten.',{still:true})
      })
      yield* c.say('nami','Den jüngsten was?')
      yield* c.say('nami','Das Meer sagt auch immer nur die Hälfte.')
    }),
    8:freed(8,function*(c,s) {
      yield* memory(c,function*() {
        c.anchor('raiden',new T.Vector3(s.x,floor(s.x,s.z)+5,s.z-3))
        c.actor('lauferin',{...at(s,.6,2),yaw:-.2},true)
        c.direct(false)
        c.over('lauferin','raiden',44)
        yield* c.say('raiden','Ich habe es geschmiedet. Aus einem Drachen, der schlief. Man hat mir gesagt, er sei tot.',{still:true})
        c.close('lauferin',1.7,.4,.05,36)
        yield* c.say('lauferin','Kannst du es zerschlagen?',{still:true})
        yield* c.say('raiden','Ich? Nein. Dafür braucht es jemanden, der mehr zu verlieren hat.',{still:true})
      })
      yield* c.say('nami','Es war einmal ein Drache. Das ganze Ding.')
      yield* c.title('Neue Waffe','Donnerstab',2.8,'#b6a8ff')
    }),
    3:freed(3,function*(c,s) {
      yield* memory(c,function*() {
        c.actor('lauferin',{...at(s,0,2),yaw:0},true)
        c.anchor('vael',new T.Vector3(s.x,floor(s.x,s.z)+2.6,s.z-2.4))
        c.direct(false)
        c.over('lauferin','vael',42)
        yield* c.say('vael','In zehn Wintern öffnet Iri das Auge. Dann nimmt sich das Herz den jüngsten Drachen.',{still:true})
        c.close('lauferin',1.6,.35,.03,34)
        yield* c.say('lauferin','Zehn Winter reichen. Ich finde einen anderen Weg.',{still:true})
        yield* c.say('vael','Und deine Tochter?',{still:true})
        yield* c.say('lauferin','Sag ihr nichts. Sie würde mitkommen.',{still:true,mood:'sad'})
      })
      c.close('nami',1.3,.25,0,30)
      yield* c.say('nami','… Ja. Wäre ich.',{still:true})
      yield* c.title('Neue Waffe','Sternenbogen',2.8,'#c6d0ff')
    }),
    9:function*(c) {
      const s=regions[9]
      c.black(1)
      sound.music('trauer')
      c.place(s.x,s.z+5,0)
      const mother=c.actor('akane',{x:s.x,z:s.z+1.6,yaw:south})
      mother.pose='kneel'
      c.direct(false)
      c.duo('nami','akane',4,.2,40)
      yield* c.fade(0,1.4)
      yield* c.wait(1)
      c.close('akane',1.5,.3,.05,32)
      yield* c.say('akane','Du bist groß geworden.',{still:true,mood:'sad'})
      c.close('nami',1.3,.25,0,30)
      yield* c.say('nami','Das passiert in zehn Jahren.',{still:true})
      const pick=yield* c.ask(['Warum hast du nichts gesagt?','Du siehst müde aus.'])
      c.over('nami','akane',36)
      if(pick===0) {
        yield* c.say('akane','Weil du Ja gesagt hättest. Egal wozu.',{still:true})
        yield* c.say('nami','Du hättest mich fragen können.',{still:true})
        yield* c.say('akane','Ja.',{still:true,mood:'sad'})
      } else {
        yield* c.say('akane','Ich schlafe schlecht. Ohne Schatten findet einen der Schlaf nicht.',{still:true})
        yield* c.say('nami','Das ist der schlechteste Grund, den ich je gehört habe.',{still:true})
        yield* c.say('akane','Es ist auch nicht der wahre.',{still:true,mood:'sad'})
      }
      c.direct(true)
      yield* c.say('akane','Ist das Herz ganz, verbrennt es Momo. Also habe ich es zerbrochen. Der Wind war der Preis.',{pose:'kneel'})
      hero.momo.mood='sad'
      yield* c.say('momo','(Momo geht zu ihr. Er riecht an ihrem Halstuch. Es riecht nach Zuhause.)')
      yield* c.say('nami','Und ich habe dir neun Splitter zusammengetragen.')
      yield* c.say('akane','Du hast getan, was ich dir beigebracht habe. Du bist nicht stehen geblieben.',{mood:'smile'})
      mother.pose='offer'
      yield* c.title('Neue Waffe','Schattenodachi',3,'#d98bff')
      // Die Splitter reißen sich los.
      sound.music('gefahr')
      c.direct(false)
      c.shake(.4)
      c.mood(0xff9edb,.7,.5,1.5)
      c.cut([s.x+4,1.2,s.z+9],[s.x,6,s.z],50)
      for(let i=0;i<9;i++) {
        const u=i/9*PI*2
        c.tween(1.6+i*.12,k=>marks.shard(v.set(s.x+Math.sin(u+k*4)*(1.4+k*3),floor(s.x,s.z)+1.4+k*k*26,s.z+5+Math.cos(u+k*4)*(1.4+k*3)),2+k*4))
        sound.bell(880*2**(i/12),.6,1.4)
        yield* c.wait(.22)
      }
      yield* c.wait(1)
      marks.shard(null)
      c.close('akane',1.5,.3,.05,34)
      mother.pose='look'
      yield* c.say('akane','Iri. Es ruft sie zu sich. Alle neun.',{still:true,mood:'afraid'})
      c.close('nami',1.4,-.3,0,32)
      yield* c.say('nami','Dann holen wir sie zurück.',{still:true})
      yield* c.say('nami','Wir. Das gilt auch für dich.',{still:true})
    }
  }
  /** Nach dem zweiten Kampf in Akt 3 stürzt die Arena ein. */
  const collapse:Scene=function*(c) {
    const {x,z}=hero.position
    c.direct(false)
    sound.music('gefahr')
    c.shake(.7)
    sound.thud(1,44)
    c.wide([x,9,z-20],6,1.6,54)
    yield* c.wait(1)
    c.close('nami',1.6,.3,.1,38)
    yield* c.say('nami','Momo! Der Fels!',{still:true,auto:true})
    c.nami.pose('fall',.7)
    c.shake(1)
    sound.thud(1,38)
    yield* c.fade(1,.18,'#0a0510')
    c.clear()
    sound.music('stille')
    yield* c.wait(1.2)
    c.nami.pose('sit')
    c.actor('kagerou',{x:x+1.8,z:z-1.8,yaw:south+.6})
    c.over('nami','kagerou',38)
    yield* c.fade(0,1.4,'#0a0510')
    yield* c.say('kagerou','Zwei Schritte nach links. Immer zwei Schritte nach links.',{still:true})
    c.close('nami',1.3,.3,0,30)
    yield* c.say('nami','Was hast du gesagt?',{still:true})
    c.close('kagerou',1.4,.2,0,30)
    yield* c.wait(1.6)
    yield* c.fade(1,.14,'#1a0826')
    c.leave('kagerou')
    c.nami.pose(null)
    c.close('nami',1.5,-.3,0,34)
    yield* c.fade(0,.6,'#1a0826')
    yield* c.say('nami','Warte!',{still:true})
    yield* c.say('momo','(Momo schnuppert, wo sie stand. Dann wedelt er.)')
    yield* c.say('nami','Du kennst sie? Woher kennst du sie?')
  }
  /** Ende von Akt 4: Nami versteht, wozu das Herz einen Drachen braucht. */
  const truth:Scene=function*(c) {
    sound.music('trauer')
    c.direct(false)
    c.nami.pose('sit')
    hero.momo.mood='calm'
    c.wide([hero.position.x,1,hero.position.z-4],6,1.5,40)
    yield* c.wait(1.8)
    c.close('nami',1.4,.3,0,32)
    yield* c.say('nami','Den jüngsten Drachen.',{still:true})
    c.close('momo',2.3,.5,.3,38)
    yield* c.say('momo','(Momo kaut auf einem Schalband.)',{still:true})
    c.close('nami',1.3,-.25,0,30)
    yield* c.say('nami','Mit jedem Splitter bist du höher geflogen. Ich dachte, das ist gut.',{still:true})
    yield* c.say('nami','Es hat dich nicht geheilt. Es hat Maß genommen.',{still:true})
    hero.momo.mood='sad'
    yield* c.say('momo','(Er legt den Kopf in ihren Schoß.)',{still:true})
    yield* c.say('nami','Keiner bekommt dich. Kein Herz, kein Himmel, keine Maske.',{still:true})
    c.nami.pose(null)
  }

  // =============================================================== Schluss
  const ending:Scene=function*(c) {
    const s=regions[4]
    c.black(1)
    sound.music('stille')
    c.place(s.x,s.z+6,0)
    const akane=c.actor('akane',{x:s.x+3,z:s.z+7,yaw:-.6}),sora=c.actor('sora',{x:s.x-3.2,z:s.z+7.4,yaw:.6})
    c.direct(false)
    const heart=new T.Vector3(s.x,floor(s.x,s.z)+2.3,s.z+3.4)
    marks.shard(heart,3)
    marks.crystal.scale.setScalar(3.2)
    c.anchor('herz',heart)
    c.cut([s.x+4,1.6,s.z+10],[s.x,2,s.z+4],42)
    yield* c.fade(0,1.6)
    yield* c.wait(1.2)
    c.close('akane',1.6,.35,.03,34)
    yield* c.say('akane','Es ist ganz. Nami, geh weg davon. Es sucht noch.',{still:true,mood:'afraid'})
    hero.momo.mood='fear'
    c.close('momo',2.4,.5,.3,40)
    yield* c.say('momo','(Momo wird gezogen. Seine Krallen ziehen Linien in den Stein.)',{still:true})
    c.close('nami',1.3,.3,0,30)
    yield* c.say('nami','Es will jemanden. Gut.',{still:true})
    c.nami.walk(s.x,s.z+4.5,1.6,0)
    c.over('akane','nami',40)
    yield* c.say('akane','Nami. Nicht.',{still:true,pose:'reach'})
    yield* c.until(()=>!c.nami.walking,4)
    c.nami.pose('pull',.4)
    c.cut([s.x+2.2,1.7,s.z+4.6],[s.x,1.9,s.z+4],36)
    c.shake(.25)
    c.mood(0xbfffe6,.9,0,1.5)
    sound.shard()
    sound.hum(196,1)
    yield* c.say('nami','Du warst einmal ein Drache. Man hat dich nie gefragt.',{still:true})
    yield* c.say('nami','Also frage ich dich jetzt. Willst du los?',{still:true})
    yield* c.wait(1.4)
    // Loslassen
    sound.music('hoffnung')
    sound.gust(7,1.2,700)
    c.nami.pose('cheer',.3)
    c.tween(4.5,k=>{marks.shard(v.set(s.x+Math.sin(k*9)*k*5,heart.y+k*k*70,heart.z+Math.cos(k*9)*k*5),3+k*8)})
    c.cut([s.x+1.5,.6,s.z+8.6],[s.x,9,s.z+3],54)
    c.glide([s.x+1,.5,s.z+9],[s.x,60,s.z],4.5,60)
    wind(c,1,3)
    c.shake(.5)
    yield* c.wait(3.4)
    yield* c.fade(1,1.2,'#f4fffb')
    marks.shard(null)
    marks.crystal.scale.setScalar(1)
    c.nami.pose(null)
    c.mood(0xffffff,0,0,.1)
    yield* c.wait(.8)
    yield* c.fade(0,1.8,'#f4fffb')
    c.close('nami',1.6,.4,0,36)
    yield* c.say('nami','Momo?',{still:true})
    yield* c.say('nami','Es hält dich nichts mehr. Kein Herz. Keine Leine. Du kannst überallhin.',{still:true})
    c.wide([s.x,14,s.z-40],7,2,50)
    hero.momo.mood='calm'
    yield* c.say('momo','(Momo sieht lange in den Himmel. Alles darin ist offen.)',{still:true})
    hero.momo.mood='joy'
    c.close('momo',2.2,.4,.25,38)
    yield* c.say('momo','(Dann setzt er sich auf Namis Fuß.)',{still:true})
    c.close('nami',1.3,-.25,0,30)
    yield* c.say('nami','… Blöder Drache.',{still:true})
    akane.walk(s.x+1.2,s.z+5.2,1.8);sora.pose='cheer'
    c.duo('nami','akane',3.2,.1,38)
    yield* c.say('akane','Gehen wir nach Hause?',{still:true,mood:'smile'})
    yield* c.say('nami','Zu Fuß?',{still:true})
    yield* c.say('akane','Hast du es eilig?',{still:true,mood:'smile'})
    yield* c.fade(1,1.6)
    c.clear()
  }
  const epilog:Scene=function*(c) {
    c.black(1)
    c.clear()
    sound.music('dorf')
    tale.wind=1
    c.place(0,41,0)
    c.settle('yuna',-1.7,37.8,south-.35)
    const ren=c.settle('ren',3.2,37.6,south+.4),akane=c.settle('akane',1.7,41.6,-.4),sora=c.settle('sora',-2.9,40.8,.8)
    hero.momo.mood='joy'
    yield* c.title('Ein Jahr später','Das Blütenfest',3.6)
    c.cut([20,13,66],[0,5,20],50)
    c.glide([9,4,53],[0,4,20],7,44)
    yield* c.fade(0,2)
    yield* c.wait(3)
    yield* c.say('yuna','Du bist zu spät, Nami.',{mood:'smile'})
    yield* c.say('nami','Das Fest auch.')
    yield* c.say('ren','Meiner hat dieses Jahr drei Schwänze. Falls einer fragt.',{pose:'hips',mood:'smile'})
    yield* c.say('akane','Wie viele Schwänze hat er, Ren?',{mood:'smile'})
    yield* c.say('ren','Drei! Danke! Endlich!',{pose:'cheer',mood:'smile'})
    yield* c.say('sora','Sie hält die Teetasse immer noch falsch.',{to:'akane',mood:'smile'})
    c.direct(false)
    akane.gaze=null
    c.close('nami',1.6,.35,0,34)
    yield* c.say('nami','Hört ihr das?',{still:true})
    c.cut([4,1.2,48],[2,6,0],46)
    c.glide([4,5,56],[2,16,-20],7,54)
    sound.gust(6,1,640)
    yield* c.wait(3.4)
    ren.rest();sora.rest()
    yield* c.fade(1,2)
    c.clear()
    yield* c.title('Kazehana','Das Herz des Windes',4.5,'#ffb9cd')
    yield* c.title('Der Wind gehört niemandem.','Danke fürs Spielen.',5,'#bfffe6')
    yield* c.fade(0,2)
  }
  /** Kurzes Aufstehen nach einer Niederlage gegen einen Hüter. */
  const again=(i:number):Scene=>function*(c) {
    const s=regions[i]
    c.black(1)
    c.place(s.x,s.z+33,0)
    c.nami.pose('kneel')
    sound.music('stille')
    c.direct(false)
    c.close('nami',1.8,.5,-.2,40)
    yield* c.fade(0,.9)
    const words=['Noch mal.','Fast. Das war fast.','Aufstehen. Zwei Schritte nach links. Weiter.','Gut. Jetzt weiß ich, was er vorhat.']
    yield* c.say('nami',words[Math.floor(Math.random()*words.length)],{still:true,auto:true})
    c.nami.pose(null)
  }
  return {prolog,dragonCall,afterRaid,windhaus,third,fourth,fifth,sixth,before,after,collapse,truth,ending,epilog,again}
}
export type Scenes=ReturnType<typeof scenes>

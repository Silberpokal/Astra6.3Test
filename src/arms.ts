import { skill, skillNames, weaponNames } from './contracts'

/** Alles, was `battle.use` versteht und was in `battle.state.move` steht.
 *  In der Luft wird aus `light` von selbst `air`, aus `heavy` wird `plunge`. */
export type Move='light'|'heavy'|'roll'|'parry'|'call'|'air'|'plunge'|'skill'

/** Körpermotiv eines Schlags. Die Haltung dazu zeichnet poses.ts über `gesture()`. */
export type Motion='punch'|'kick'|'cut'|'spin'|'thrust'|'slam'|'rise'|'draw'|'whip'|'shot'|'fan'
/** Trefferform: Bogen vor Nami, gerade Bahn, Ring um sie, Einschlag in `reach` Metern, keine (nur Geschoss). */
export type Form='arc'|'line'|'ring'|'burst'|'none'
export type ShotKind='arrow'|'crescent'|'ember'|'star'|'gale'
export type Volley={kind:ShotKind,count:number,
  /** Fächer zwischen den Geschossen (rad). */
  fan:number,speed:number,radius:number,life:number,pierce?:boolean,homing?:number,power:number}
export type FieldKind='geyser'|'fire'|'star'|'shadow'|'thunder'|'mist'|'petal'|'quake'|'ghost'
/** Nachwirkung: `count` Einschläge in Blickrichtung, `step` Meter auseinander. */
export type Echo={kind:FieldKind,delay:number,every:number,count:number,step:number,radius:number,power:number}

export type Strike={
  name:string
  motion:Motion
  /** Dauer in Sekunden, `contact` als Anteil davon, `more` für weitere Treffer. */
  time:number
  contact:number
  more?:readonly number[]
  form:Form
  /** Meter ab Namis Mitte. */
  reach:number
  /** Bogen: halber Winkel. Bahn: halbe Breite. Einschlag: Radius. */
  spread:number
  /** Vielfaches der Waffenstärke je Treffer. */
  power:number
  poise:number
  /** Rückstoß in m/s, negativ zieht heran. */
  push:number
  /** Wie hoch leichte Ziele fliegen (m/s). */
  lift:number
  /** Schritt nach vorn bis zum Treffer in Metern. */
  lunge:number
  /** Ebene des Schnitts: 0 waagerecht, +π/2 von oben, −π/2 von unten. */
  tilt:number
  /** 1: von rechts nach links. */
  side:1|-1
  /** Führende Hand, 0 = beide. */
  hand:1|-1|0
  /** Ganze Drehungen des Körpers. */
  spin:number
  /** Satz des Körpers in Metern. */
  leap:number
  volley?:Volley
  echo?:Echo
}

type Options=Partial<Omit<Strike,'name'|'time'|'reach'>>
const strikes=(reach:number,common:Options={})=>(name:string,time:number,options:Options & {reach?:number}={}):Strike=>({
  motion:'cut',contact:.4,form:'arc',reach,spread:1.15,power:1,poise:9,push:2.2,lift:0,lunge:.7,tilt:.3,side:1,hand:1,
  spin:0,leap:0,...common,...options,name,time
})

export type Arm={
  name:string,style:string,power:number,reach:number,beat:number
  /** Schmiedepreis bei Ren und nötige Siege. */
  ore:number,price:number,seals:number
  finish:string
  /** Leichte Folge. */
  chain:readonly Strike[]
  /** Schwer nach 1, 2, 3 … leichten Schlägen. Nach der ganzen Folge kommt `final`. */
  branch:readonly Strike[]
  heavy:Strike
  /** Voll aufgeladener schwerer Angriff. */
  charged:Strike
  final:Strike
  air:readonly Strike[]
  plunge:Strike
  /** Farbe der Klinge, ihres Kerns und ihres dunklen Rands. */
  light:number,core:number,ink:number
  /** Grundton der Waffe in Hz. */
  tone:number
}

const fist=strikes(2.4,{motion:'punch',spread:.95,poise:6,lunge:.55,tilt:0})
const moon=strikes(3.6,{spread:1.45,poise:9,lunge:.6})
const bolt=strikes(4.2,{motion:'slam',spread:1.05,poise:24,push:4.5,contact:.5,hand:0})
const twin=strikes(4.4,{spread:1.25,poise:5,power:.52,hand:0,lunge:.9,push:1.6})
const blade=strikes(3.9,{spread:1.2,poise:10,lunge:1})
const fan=strikes(4.6,{motion:'fan',spread:.85,poise:6,hand:0,push:2.8})
const spear=strikes(5.4,{motion:'thrust',form:'line',spread:.62,poise:11,tilt:0,lunge:.8,push:3})
const chain=strikes(6.6,{motion:'whip',spread:1.3,poise:7,push:-2.4,lunge:.2,contact:.46})
const bow=strikes(3,{motion:'shot',form:'none',spread:1,poise:8,tilt:0,lunge:-.15,hand:0,contact:.46})
const odachi=strikes(5.2,{spread:1.5,poise:26,push:5,contact:.5,hand:0,lunge:1})
const arrow=(power=1,options:Partial<Volley>={}):Volley=>
  ({kind:'arrow',count:1,fan:0,speed:46,radius:.45,life:.85,power,homing:.35,...options})
const gale=(power=1,options:Partial<Volley>={}):Volley=>
  ({kind:'crescent',count:1,fan:0,speed:25,radius:1.15,life:.62,power,pierce:true,...options})
const ember=(power=1,options:Partial<Volley>={}):Volley=>
  ({kind:'ember',count:3,fan:.24,speed:19,radius:.62,life:.46,power,...options})

const tau=Math.PI*2,down=Math.PI/2

/** Reihenfolge wie `weaponNames`. */
export const arms:readonly Arm[]=[
  {name:weaponNames[0],style:'Schnelle Folge aus Faust und Tritt',power:9,reach:2.4,beat:.35,ore:0,price:0,seals:0,
    finish:'Quellwind · +40 Kraft',light:0xff6750,core:0xfff0c8,ink:0x8c1230,tone:196,
    chain:[fist('Gerade',.27),fist('Gegenhand',.27,{side:-1,hand:-1}),
      fist('Haken',.3,{spread:1.25,tilt:.15,power:1.15}),
      fist('Knie',.31,{motion:'rise',side:-1,hand:-1,lift:4,tilt:-1.1,power:1.2}),
      fist('Drehtritt',.42,{motion:'kick',form:'ring',reach:2.9,spin:1,power:1.9,poise:18,push:6,leap:.2})],
    heavy:fist('Windhand',.58,{contact:.55,form:'line',reach:3.6,spread:.9,power:2.4,poise:26,push:9,lunge:1.4,hand:0}),
    charged:fist('Drachenfaust',.62,{contact:.42,form:'line',reach:6.2,spread:1.2,power:5.2,poise:60,push:15,lunge:3.4,
      volley:{kind:'gale',count:1,fan:0,speed:27,radius:1.3,life:.4,power:1.6,pierce:true}}),
    branch:[fist('Ellbogen',.46,{contact:.44,reach:2.8,power:2.3,poise:34,push:5,lunge:2.6}),
      fist('Sichelfeger',.5,{motion:'kick',form:'ring',reach:3.1,spin:1,power:2.2,poise:22,push:3,tilt:-.1}),
      fist('Steigfaust',.54,{motion:'rise',lift:9,tilt:-down,power:2.6,poise:24,leap:.8}),
      fist('Hundert Hände',.82,{contact:.18,more:[.28,.38,.48,.58,.72],hand:0,power:.72,poise:8,push:1,lunge:1})],
    final:fist('Quellwind',.86,{contact:.52,form:'burst',reach:1.6,spread:3.8,power:4,poise:48,push:12,leap:.7,spin:1,hand:0}),
    air:[fist('Luftfaust',.3,{lift:2.5}),fist('Luftkick',.32,{motion:'kick',side:-1,hand:-1,power:1.3,lift:2.5}),
      fist('Hammer',.42,{motion:'slam',hand:0,tilt:down,power:2,poise:20,lift:-9})],
    plunge:fist('Falkentritt',.5,{motion:'kick',form:'burst',reach:.6,spread:3,power:2.6,poise:34,push:8})},

  {name:weaponNames[1],style:'Weite Bögen, fließende Drehungen',power:16,reach:3.6,beat:.43,ore:3,price:20,seals:0,
    finish:'Mondtau · +12 Leben',light:0x53f4e7,core:0xf6ffe8,ink:0x10548c,tone:262,
    chain:[moon('Neumond',.38,{tilt:.35}),moon('Halbmond',.38,{side:-1,tilt:.12}),moon('Anstieg',.42,{tilt:-.75,power:1.15,lift:3}),
      moon('Vollmond',.56,{motion:'spin',form:'ring',spin:1,power:1.7,poise:16,push:4.5,tilt:.1})],
    heavy:moon('Mondfall',.66,{motion:'slam',contact:.56,tilt:down,spread:.9,reach:4.1,power:2.15,poise:26,push:4,leap:.6,hand:0}),
    charged:moon('Gezeitenbogen',.7,{contact:.46,motion:'spin',form:'ring',reach:5.2,spin:2,more:[.62],power:2.3,poise:30,push:7,
      volley:gale(1.1,{count:8,fan:tau/8,life:.4,speed:17})}),
    branch:[moon('Sichelzug',.5,{side:-1,tilt:.05,power:1.9,poise:18,lunge:2.6}),
      moon('Aufgang',.58,{motion:'rise',tilt:-down,power:2.2,lift:9,leap:1,poise:20}),
      moon('Mondwurf',.62,{motion:'draw',side:-1,tilt:.1,power:1.5,volley:gale(1.4,{life:.75})})],
    final:moon('Mondtau',.95,{contact:.56,motion:'spin',form:'ring',reach:4.9,spin:2,more:[.36],power:2.1,poise:34,push:7,leap:.9,hand:0}),
    air:[moon('Luftbogen',.36),moon('Gegenbogen',.36,{side:-1,tilt:-.3}),moon('Mondrad',.5,{motion:'spin',form:'ring',spin:1,tilt:.9,power:1.8})],
    plunge:moon('Mondsturz',.52,{motion:'slam',form:'burst',reach:1.2,spread:3.6,tilt:down,power:2.4,poise:30,push:6,hand:0})},

  {name:weaponNames[2],style:'Schwere Wucht · bricht Haltung',power:32,reach:4.2,beat:.69,ore:4,price:40,seals:1,
    finish:'Donnerpause · bricht jede Haltung',light:0xffaf32,core:0xfff7cf,ink:0x6a2bd0,tone:98,
    chain:[bolt('Schwung',.62,{motion:'cut',tilt:.2,spread:1.4}),bolt('Rückschwung',.6,{motion:'cut',side:-1,tilt:-.2,spread:1.4}),
      bolt('Hammerschlag',.74,{contact:.54,form:'burst',reach:2.7,spread:2.5,tilt:down,power:1.65,poise:40,push:6,leap:.5,
        echo:{kind:'thunder',delay:.12,every:.1,count:1,step:0,radius:2.6,power:.4}})],
    heavy:bolt('Erdschlag',.98,{contact:.6,form:'burst',reach:2.8,spread:3.2,tilt:down,power:2.1,poise:52,push:7,leap:.7}),
    charged:bolt('Wolkenbruch',.92,{contact:.46,form:'burst',reach:3,spread:4.4,tilt:down,power:3.6,poise:95,push:10,leap:1.3,
      echo:{kind:'thunder',delay:.16,every:.13,count:4,step:2.4,radius:2.6,power:.9}}),
    branch:[bolt('Blitzstoß',.66,{motion:'thrust',contact:.45,form:'line',reach:5.4,spread:.8,power:1.6,poise:36,push:9,lunge:2.2,tilt:0}),
      bolt('Wirbelstab',1,{motion:'spin',form:'ring',reach:4.4,spin:3,contact:.28,more:[.48,.7],power:.95,poise:22,push:4,tilt:.05})],
    final:bolt('Donnerpause',1.12,{contact:.58,form:'burst',reach:2.8,spread:5,tilt:down,power:3,poise:130,push:9,leap:1.5,
      echo:{kind:'thunder',delay:.1,every:.07,count:5,step:0,radius:3.4,power:.45}}),
    air:[bolt('Luftschwung',.5,{motion:'cut',spread:1.5}),bolt('Donnerrad',.62,{motion:'spin',form:'ring',spin:1,tilt:1.1,power:1.5})],
    plunge:bolt('Einschlag',.6,{form:'burst',reach:1,spread:4.2,tilt:down,power:2.5,poise:70,push:9,
      echo:{kind:'thunder',delay:.1,every:.1,count:1,step:0,radius:4,power:.5}})},

  {name:weaponNames[3],style:'Zwei Klingen, viele Treffer, ständig in Bewegung',power:23,reach:4.4,beat:.38,ore:6,price:65,seals:3,
    finish:'Echowind · Drachenruf sofort bereit',light:0xff94ec,core:0xfff4ff,ink:0x2f6fe0,tone:330,
    chain:[twin('Schere',.32,{more:[.58]}),twin('Gegenschere',.32,{side:-1,more:[.58],tilt:-.3}),
      twin('Stich',.3,{motion:'thrust',form:'line',spread:.8,lunge:2,tilt:0,power:.9}),
      twin('Kreisel',.5,{motion:'spin',form:'ring',spin:2,contact:.26,more:[.46,.66],tilt:.15,power:.55}),
      twin('Kreuzschnitt',.46,{more:[.52],tilt:.8,power:1.05,poise:14,push:5})],
    heavy:twin('Windkreuz',.6,{contact:.52,tilt:.8,reach:5.4,more:[.6],power:1.1,poise:15,push:5,lunge:1.8,volley:gale(.7,{life:.5})}),
    charged:twin('Schwalbenflug',.72,{motion:'spin',contact:.2,more:[.32,.44,.56,.68],form:'ring',reach:4.6,spin:3,power:.85,poise:12,lunge:7,tilt:.1}),
    branch:[twin('Durchzug',.42,{contact:.42,form:'line',motion:'draw',spread:1.4,lunge:5.2,power:1.7,poise:16,tilt:.1}),
      twin('Doppelaufgang',.5,{motion:'rise',tilt:-1.2,lift:9,more:[.52],power:1,leap:1.1,poise:12}),
      twin('Klingenwurf',.56,{motion:'draw',power:.4,volley:gale(.75,{count:2,fan:.34,life:.7})}),
      twin('Zwillingsrad',.72,{motion:'spin',form:'ring',spin:3,contact:.2,more:[.36,.52,.68],tilt:1.1,power:.72,leap:.7})],
    final:twin('Echowind',1,{motion:'spin',contact:.22,more:[.32,.42,.52,.66],form:'ring',reach:5.6,spin:4,power:.85,poise:15,push:4,leap:1.2,
      volley:gale(.6,{count:6,fan:tau/6,life:.55})}),
    air:[twin('Luftschere',.3,{more:[.6]}),twin('Gegenschere',.3,{side:-1,more:[.6],tilt:-.5}),
      twin('Falterkreis',.5,{motion:'spin',form:'ring',spin:2,contact:.28,more:[.5,.7],tilt:.5})],
    plunge:twin('Schwalbensturz',.5,{motion:'thrust',form:'burst',reach:.8,spread:3.2,power:1.9,poise:24,push:6})},

  {name:weaponNames[4],style:'Ausgewogene Klinge · stark in der Luft',power:20,reach:3.9,beat:.42,ore:8,price:85,seals:4,
    finish:'Himmelsriss · drei Windklingen',light:0x8fd8ff,core:0xffffff,ink:0x1b52c8,tone:294,
    chain:[blade('Erster Schnitt',.36,{tilt:.7}),blade('Rückhand',.36,{side:-1,tilt:.05}),
      blade('Aufwärts',.4,{motion:'rise',tilt:-1.1,lift:6,power:1.15}),
      blade('Scheitelhieb',.52,{motion:'slam',contact:.46,tilt:down,spread:.8,reach:4.3,power:1.8,poise:20,push:5,leap:.4})],
    heavy:blade('Wolkenschnitt',.62,{contact:.54,tilt:.5,reach:4.6,power:2.2,poise:24,push:5,lunge:2,volley:gale(.8)}),
    charged:blade('Horizont',.66,{motion:'draw',contact:.38,tilt:0,reach:6.4,spread:1.7,power:3.8,poise:44,push:8,lunge:1,hand:0,
      volley:gale(1.6,{radius:2.2,speed:30,life:.8})}),
    branch:[blade('Stoß',.44,{motion:'thrust',form:'line',reach:5,spread:.6,tilt:0,power:2,poise:18,lunge:3}),
      blade('Himmelsleiter',.54,{motion:'rise',tilt:-down,lift:11,leap:1.6,power:1.9,poise:20}),
      blade('Kranich',.56,{motion:'spin',form:'ring',spin:1,reach:4.4,power:2.1,poise:22,push:5,tilt:.2})],
    final:blade('Himmelsriss',.92,{motion:'slam',contact:.5,tilt:down,spread:1,reach:5,power:3.1,poise:42,push:8,leap:1.3,hand:0,
      volley:gale(1.1,{count:3,fan:.32,life:.9,speed:28,radius:1.5})}),
    air:[blade('Flügel',.32,{tilt:.5,lift:2}),blade('Gegenflügel',.32,{side:-1,tilt:-.4,lift:2}),
      blade('Schraube',.44,{motion:'spin',form:'ring',spin:1,tilt:1.2,power:1.5,lift:3}),
      blade('Fallwind',.46,{motion:'slam',tilt:down,power:2.1,poise:24,lift:-12,volley:gale(.7)})],
    plunge:blade('Sternschnuppe',.52,{motion:'thrust',form:'burst',reach:1,spread:3.4,tilt:0,power:2.8,poise:36,push:8})},

  {name:weaponNames[5],style:'Glutwellen · Ziele brennen nach',power:15,reach:4.6,beat:.4,ore:8,price:95,seals:4,
    finish:'Phönixkreis · Feuerring',light:0xff7a2c,core:0xfff2a8,ink:0xa3122c,tone:220,
    chain:[fan('Funkenschlag',.36,{volley:ember(.32)}),fan('Gegenfächer',.36,{side:-1,volley:ember(.32)}),
      fan('Auffächern',.42,{motion:'rise',tilt:-.9,lift:4,power:1.2,volley:ember(.36,{count:5,fan:.2})}),
      fan('Glutwirbel',.56,{motion:'spin',form:'ring',spin:1,reach:4.2,power:1.6,poise:13,volley:ember(.4,{count:8,fan:tau/8,speed:13})})],
    heavy:fan('Feuerwalze',.64,{contact:.52,reach:3.8,power:1.5,poise:20,push:5,
      echo:{kind:'fire',delay:.08,every:.11,count:4,step:1.9,radius:1.9,power:.75}}),
    charged:fan('Sonnenwende',.72,{motion:'spin',contact:.42,form:'ring',reach:5,spin:2,power:2.2,poise:36,push:9,leap:.6,
      volley:ember(.8,{count:12,fan:tau/12,speed:17,life:.6}),echo:{kind:'fire',delay:.2,every:.3,count:3,step:0,radius:4.6,power:.6}}),
    branch:[fan('Hitzestoß',.46,{motion:'thrust',form:'line',reach:5.8,spread:.9,tilt:0,power:1.9,push:9,poise:18,lunge:.4}),
      fan('Aufwind',.54,{motion:'rise',tilt:-down,lift:10,leap:1.2,power:1.8,echo:{kind:'fire',delay:.1,every:.1,count:1,step:1.8,radius:2.2,power:.7}}),
      fan('Glutregen',.62,{motion:'slam',tilt:1.2,power:1.2,volley:ember(.55,{count:7,fan:.17,life:.7,speed:17})})],
    final:fan('Phönixkreis',1.02,{motion:'spin',contact:.5,form:'ring',reach:5.4,spin:3,more:[.32],power:2,poise:34,push:8,leap:1.4,
      echo:{kind:'fire',delay:.16,every:.4,count:4,step:0,radius:5.2,power:.7}}),
    air:[fan('Luftfächer',.36,{volley:ember(.35)}),fan('Gegenfächer',.36,{side:-1,volley:ember(.35)}),
      fan('Sonnenrad',.5,{motion:'spin',form:'ring',spin:1,tilt:1,power:1.5,volley:ember(.4,{count:6,fan:tau/6})})],
    plunge:fan('Kometfall',.54,{motion:'slam',form:'burst',reach:.8,spread:3.6,tilt:down,power:2.2,poise:28,push:7,
      echo:{kind:'fire',delay:.2,every:.35,count:2,step:0,radius:3.4,power:.6}})},

  {name:weaponNames[6],style:'Lange, gerade Stöße auf Abstand',power:21,reach:5.4,beat:.46,ore:9,price:110,seals:5,
    finish:'Springflut · Reihe aus Wassersäulen',light:0xff8fa6,core:0xfffbe9,ink:0x14808f,tone:247,
    chain:[spear('Stich',.36),spear('Nachstich',.34,{side:-1,power:1.05}),
      spear('Doppelstich',.46,{contact:.28,more:[.56],power:.78,lunge:1}),
      spear('Wellenschlag',.54,{motion:'cut',form:'arc',spread:1.5,tilt:.1,reach:5,power:1.6,poise:18,push:5})],
    heavy:spear('Harpune',.66,{contact:.52,reach:7,spread:.75,power:2.4,poise:30,push:7,lunge:2.6}),
    charged:spear('Brandungslauf',.62,{contact:.34,more:[.5,.66],reach:6,spread:1.2,power:1.7,poise:26,push:6,lunge:8.5,
      echo:{kind:'geyser',delay:.1,every:.09,count:4,step:2.2,radius:1.9,power:.6}}),
    branch:[spear('Fußfeger',.5,{motion:'spin',form:'ring',spin:1,tilt:-.1,reach:4.8,power:1.7,poise:24,push:3}),
      spear('Hebestoß',.54,{motion:'rise',form:'arc',tilt:-1.3,spread:.8,lift:10,power:2,poise:20,leap:.5}),
      spear('Stichregen',.86,{contact:.16,more:[.26,.36,.46,.56,.7],power:.62,poise:8,push:1.4,lunge:1.2})],
    final:spear('Springflut',1,{motion:'slam',contact:.54,form:'line',reach:6,spread:1.1,tilt:down,power:2.7,poise:40,push:8,leap:1.4,
      echo:{kind:'geyser',delay:.08,every:.1,count:6,step:2.1,radius:2.3,power:.85}}),
    air:[spear('Luftstich',.32,{tilt:.3}),spear('Nachstich',.32,{side:-1,tilt:.3}),
      spear('Speerrad',.5,{motion:'spin',form:'ring',spin:1,tilt:1.1,reach:4.8,power:1.6})],
    plunge:spear('Lotstich',.54,{form:'burst',reach:.6,spread:2.8,power:3,poise:40,push:7,
      echo:{kind:'geyser',delay:.06,every:.1,count:1,step:0,radius:3.2,power:.6}})},

  {name:weaponNames[7],style:'Ketten mit großer Reichweite · ziehen heran',power:17,reach:6.6,beat:.52,ore:10,price:125,seals:6,
    finish:'Nebelschlund · zieht alles zusammen',light:0x9fe8cf,core:0xf4fff5,ink:0x3b4d86,tone:175,
    chain:[chain('Peitsche',.44),chain('Gegenzug',.44,{side:-1,tilt:-.1}),chain('Überwurf',.5,{tilt:1.1,spread:.7,reach:7.2,power:1.3,poise:12}),
      chain('Kettenkreis',.66,{motion:'spin',form:'ring',spin:2,contact:.34,more:[.6],reach:6.4,power:.95,poise:11,tilt:.08})],
    heavy:chain('Ankerschlag',.74,{motion:'slam',contact:.56,form:'line',reach:7.6,spread:1,tilt:down,power:2.2,poise:32,push:-9,hand:0}),
    charged:chain('Fangnetz',.8,{motion:'spin',contact:.42,form:'ring',reach:8.4,spin:2,more:[.62],power:1.7,poise:28,push:-13,hand:0}),
    branch:[chain('Heranholen',.52,{motion:'thrust',form:'line',reach:8.4,spread:.85,tilt:0,power:1.5,push:-15,poise:20}),
      chain('Schlangenhub',.58,{motion:'rise',tilt:-1.3,spread:.8,lift:10,power:1.8,push:-3,poise:18}),
      chain('Doppelkreis',.78,{motion:'spin',form:'ring',spin:3,contact:.26,more:[.44,.64],reach:6.8,hand:0,power:1,tilt:.6})],
    final:chain('Nebelschlund',1.08,{motion:'spin',contact:.36,more:[.54],form:'ring',reach:8.6,spin:3,power:1.5,poise:30,push:-12,hand:0,leap:.6,
      echo:{kind:'mist',delay:.25,every:.28,count:4,step:0,radius:5,power:.75}}),
    air:[chain('Luftpeitsche',.42,{push:-5}),chain('Gegenzug',.42,{side:-1,push:-5}),
      chain('Wirbelkette',.6,{motion:'spin',form:'ring',spin:2,contact:.32,more:[.6],hand:0,tilt:.4})],
    plunge:chain('Ankerfall',.56,{motion:'slam',form:'burst',reach:.8,spread:4.4,tilt:down,power:2.1,poise:36,push:-6,hand:0})},

  {name:weaponNames[8],style:'Fernkampf · Pfeile aus Sternenlicht',power:18,reach:24,beat:.5,ore:12,price:150,seals:7,
    finish:'Sternenregen · Einschläge am Ziel',light:0xffe27a,core:0xffffff,ink:0x6a3fd8,tone:392,
    chain:[bow('Pfeil',.4,{volley:arrow()}),bow('Nachschuss',.34,{side:-1,volley:arrow(.95)}),
      bow('Zwillingspfeil',.44,{volley:arrow(.7,{count:2,fan:.07})}),
      bow('Rückschwung',.5,{motion:'cut',form:'arc',reach:3.2,spread:1.4,tilt:.2,power:1.1,push:7,lunge:-1.4,poise:14,volley:arrow(.6,{count:3,fan:.13})})],
    heavy:bow('Fächerschuss',.62,{contact:.54,volley:arrow(.8,{count:5,fan:.13,radius:.5}),poise:12}),
    charged:bow('Leitstern',.6,{contact:.34,lunge:-1.6,poise:56,push:11,volley:{kind:'star',count:1,fan:0,speed:62,radius:1.1,life:1,power:5,pierce:true,homing:.15}}),
    branch:[bow('Sprungschuss',.5,{motion:'kick',form:'arc',reach:2.8,power:1.2,push:8,leap:1.2,lunge:-3.2,volley:arrow(1.1)}),
      bow('Streuschuss',.54,{volley:arrow(.6,{count:7,fan:.16,life:.35,radius:.6}),push:6,poise:12}),
      bow('Suchende Pfeile',.6,{volley:arrow(.75,{count:4,fan:.5,homing:1,speed:30,life:1.4})})],
    final:bow('Sternenregen',.96,{contact:.5,leap:1.2,power:1,poise:22,
      echo:{kind:'star',delay:.35,every:.1,count:9,step:0,radius:2,power:.85}}),
    air:[bow('Luftpfeil',.34,{volley:arrow()}),bow('Nachschuss',.34,{side:-1,volley:arrow()}),
      bow('Pfeilhagel',.5,{volley:arrow(.7,{count:5,fan:.15}),poise:10})],
    plunge:bow('Sternsturz',.54,{motion:'kick',form:'burst',reach:.6,spread:3.2,power:2.2,poise:28,push:8})},

  {name:weaponNames[9],style:'Riesige Klinge · langsam, gewaltig, gnadenlos',power:44,reach:5.2,beat:.86,ore:14,price:190,seals:9,
    finish:'Schattenblüte · jeder Schnitt kommt zweimal',light:0xc46bff,core:0xffe9ff,ink:0x2b0a4a,tone:82,
    chain:[odachi('Waagschnitt',.72,{tilt:.1}),odachi('Rückkehr',.7,{side:-1,tilt:.25}),
      odachi('Schädelspalter',.9,{motion:'slam',contact:.56,form:'line',reach:5.8,spread:1.1,tilt:down,power:1.6,poise:44,push:7,leap:.6})],
    heavy:odachi('Schattenzug',.84,{motion:'draw',contact:.54,tilt:0,reach:6,spread:1.8,power:1.9,poise:44,push:7,lunge:3.4}),
    charged:odachi('Letztes Licht',.78,{motion:'draw',contact:.3,form:'line',reach:7,spread:1.7,tilt:.1,power:4.2,poise:90,push:6,lunge:9,
      echo:{kind:'shadow',delay:.42,every:.09,count:4,step:-2.3,radius:2.4,power:.55}}),
    branch:[odachi('Griffstoß',.5,{motion:'thrust',contact:.4,form:'line',reach:3.4,spread:.8,tilt:0,power:.9,poise:46,push:10,lunge:1.8}),
      odachi('Doppelkreis',1.08,{motion:'spin',form:'ring',spin:2,contact:.34,more:[.64],power:1.15,poise:30,push:6,tilt:.12})],
    final:odachi('Schattenblüte',1.2,{motion:'draw',contact:.52,tilt:.4,reach:6.8,spread:2.2,power:2.9,poise:80,push:8,lunge:2.4,spin:1,
      echo:{kind:'shadow',delay:.38,every:.12,count:5,step:0,radius:5.4,power:.5}}),
    air:[odachi('Luftschnitt',.56,{tilt:.6}),odachi('Schattenrad',.7,{motion:'spin',form:'ring',spin:1,tilt:1.2,power:1.5})],
    plunge:odachi('Nachtfall',.62,{motion:'slam',form:'burst',reach:1.4,spread:4.4,tilt:down,power:2.3,poise:62,push:9,
      echo:{kind:'shadow',delay:.35,every:.1,count:1,step:0,radius:4.6,power:.6}})}
]

export type Ability={id:number,name:string,info:string,
  /** Aktive Fähigkeiten gehören auf einen der vier Plätze; der Drachenruf hat die eigene Taste Q. */
  active:boolean,cost:number,cooldown:number,
  /** Dauer der Bewegung in Sekunden. */
  time:number,color:number}
const ability=(id:number,info:string,active=false,cost=0,cooldown=0,time=0,color=0x8fffe0):Ability=>
  ({id,name:skillNames[id],info,active,cost,cooldown,time,color})
/** Reihenfolge wie `skillNames`. */
export const abilities:readonly Ability[]=[
  ability(skill.call,'Q · Momo stößt einen Lichtstrahl aus. Reicht 19 Meter weit.',false,0,6,.9,0x53ffcb),
  ability(skill.afterimage,'Perfekt ausgewichen: Ein Nachbild bleibt stehen und platzt. Der nächste Treffer ist stärker.',false,0,0,0,0x66cdff),
  ability(skill.breath,'Einmal in zwei Minuten überlebst du einen tödlichen Treffer. Momos Ruf heilt.',false,0,120,0,0xffc354),
  ability(skill.doubleJump,'Ein zweiter Sprung in der Luft.'),
  ability(skill.parry,'Das Fenster der Parade wird größer. Jede Parade wirft eine Windklinge zurück.',false,0,0,0,0xbffff0),
  ability(skill.airCombo,'Ein Wirbel reißt dich und alles um dich nach oben.',true,24,8,1.05,0x9fe8ff),
  ability(skill.lance,'Momo und du werden zur Lanze. Durchstößt alles auf zwölf Metern.',true,30,10,.74,0x53ffcb),
  ability(skill.petals,'Fünf Sekunden lang schneiden Blüten alles in deiner Nähe. Treffer heilen.',true,34,16,.62,0xff9edb),
  ability(skill.quake,'Drei Bebenwellen. Bricht schwere Haltung.',true,34,14,.98,0xffa53d),
  ability(skill.thread,'Die Zeit läuft viereinhalb Sekunden lang auf einem Drittel. Du nicht.',true,40,26,.56,0xffe27a),
  ability(skill.stormstep,'Blitzschnell durch bis zu fünf Ziele. Dabei trifft dich nichts.',true,30,9,.9,0x9a8bff),
  ability(skill.heart,'Das Herz schlägt: gewaltiger Windstoß, danach neun Sekunden lang doppelte Kraft.',true,60,60,1.3,0xfff0b0)
]

/** Rang der Trefferserie, ab so vielen Treffern. */
export const ranks=[{from:0,name:''},{from:6,name:'Brise'},{from:14,name:'Böe'},{from:26,name:'Sturm'},{from:42,name:'Orkan'}] as const

import { hamlets } from './hamlets'

export const arms=[
  {name:'Fäuste',style:'Schnelle Folge',power:9,reach:2.4,beat:.35,ore:0,price:0,seals:0,
    finish:'Quellwind · +40 Kraft'},
  {name:'Mondsichel',style:'Bogenhieb',power:16,reach:3.6,beat:.43,ore:3,price:20,seals:0,
    finish:'Mondtau · +12 Leben'},
  {name:'Donnerstab',style:'Wucht · bricht frühe Zauber',power:32,reach:4.2,beat:.69,ore:4,price:40,seals:1,
    finish:'Donnerpause · unterbricht auch späte Zauber'},
  {name:'Zwillingswind',style:'Windschnitt · große Reichweite',power:23,reach:6,beat:.38,ore:6,price:65,seals:3,
    finish:'Echowind · Drachenruf sofort bereit'}
]

export const guardians=[
  {name:'Oru, der Wurzelkönig',hp:195,hint:'Verlass den Kreis der Wurzeln. Rolle durch die Welle.',
    memory:'Ein Schultag im Regen. Alle Kinder schreiben ihren Namen auf ein Boot aus Papier. Nur auf Momos Boot steht: „Zurück an den Himmel.“'},
  {name:'Yara, das Glutgefieder',hp:265,hint:'Weiche dem Sturzflug seitlich aus. Die Glut schlägt dort ein, wo du standest.',
    memory:'Das Feuer im Postamt. Deine Mutter rettet keinen einzigen Brief. Nur ein kleines grünes Ei, warm unter ihrem Mantel.'},
  {name:'Silu, der Gezeitenmantel',hp:335,hint:'Halte dich im Auge des Strudels auf. Die Flut kommt in Ringen.',
    memory:'Unter der Salzkruste liegt ein Meer aus Briefen. Jeder war an einen Drachen gerichtet. Kein einziger kam zurück.'},
  {name:'Vael, der Winterläufer',hp:420,hint:'Zwei Sprünge, eine Atempause. Spare Kraft für die zweite Spur.',
    memory:'Im Eis siehst du die Hüter schwören, nie wieder einen Boten durchzulassen. Sie fürchten nicht dich. Sie fürchten die Anschrift.'},
  {name:'Iri, das Himmelsauge',hp:600,hint:'Lies die Linien und die Lücke zwischen den Sternringen. Unter halber Kraft wechseln sie schneller.',
    memory:'Das Siegel fällt. Der Brief ist von deiner Mutter: „Momo, eines Tages wirst du den Wind tragen. Aber wer sagt, dass du dafür fortmusst? Zeichne den Heimweg auf die Rückseite.“'}
]

export type Move='light'|'heavy'|'roll'|'call'
export const keys={light:'J',heavy:'K',roll:'Rolle',call:'Q'}
export const lessons=[
  {name:'Drachenruf',info:'Q · Momo sendet einen Lichtstoß bis 19 m.',cost:0,seals:0,moves:['light','light','light']},
  {name:'Nachbild',info:'Eine perfekte Rolle füllt Kraft und verstärkt den nächsten Treffer.',cost:30,seals:1,moves:['roll','heavy']},
  {name:'Zweiter Atem',info:'Momos Ruf heilt dich außerdem um 18 Leben.',cost:55,seals:2,moves:['light','heavy','call']}
] as const
export const finale:readonly Move[]=[
  'light','light','light','heavy'
]

export const letters=[
  'Auf dem Umschlag steht Momos Name. Aber die Zeile darunter wechselt mit jedem Windstoß. Weck die drei Glocken. Ihr Klang macht die Tinte sichtbar.',
  '„An Momo, zuzustellen am Sternenfall.“ Vier Hüter haben die Straße dorthin versiegelt. Hol ihre Stimmen zurück. Und Nami … der Brief lag siebzehn Jahre im Fach deiner Mutter.',
  'Die vier Stimmen klingen jetzt wie eine. Hinter dem Sternenfall wartet der letzte Hüter. Lass Momo selbst entscheiden, was aus dem Brief wird.',
  'Momo drückt seine Pfote in die Tinte. Ein Abdruck fehlt noch: deiner. Zeichnest du das Dorf oder die ganze Welt auf die Rückseite?'
]
export const endings=[
  'Ein Dach und drei Glocken. Seit diesem Tag kehrt der Wind jeden Abend hierher zurück. Und mit ihm die Briefe aller Drachen, die den Heimweg vergessen hatten.',
  'Du zeichnest keinen Rand. Momo pustet das Blatt über den Pass. Wo es landet, steht am Morgen ein neues Postamt. Heute bringt Yuna dir den ersten Brief von unterwegs.'
]

function initial() {
  return {letter:false,bells:0,delivered:false,coins:0,ore:0,owned:1,weapon:0,training:0,mastery:0,stamps:0,
    tea:0,heart:0,visited:0,won:0,ending:0,best:0}
}
export type Save=ReturnType<typeof initial>
export const has=(mask:number,i:number)=>!!(mask & (1<<i))
export const count=(mask:number)=>mask.toString(2).replaceAll('0','').length
export const maxLife=(s:Save)=>100+20*s.heart
export const chapter=(s:Save)=>!s.letter?0:!s.delivered?1:s.won===31?4:(s.won&15)===15?3:2
const key='kazehana.windbrief.1'

function valid(value:unknown):value is Save {
  if(typeof value!=='object'||!value) return false
  for(const [name,base] of Object.entries(initial())){
    const field=Reflect.get(value,name)
    if(typeof field!==typeof base || (typeof field==='number' && (!Number.isSafeInteger(field)||field<0))) return false
  }
  const s=value as Save
  return s.weapon<arms.length && s.owned<2**arms.length && has(s.owned,0) && has(s.owned,s.weapon) &&
    s.stamps<2**hamlets.length && (s.mastery&s.owned)===s.mastery && (!s.mastery || s.training>0) &&
    s.bells<=7 && s.visited<=31 && s.won<=31 && (s.won&s.visited)===s.won &&
    s.training<=lessons.length && s.ending<=2 && s.heart<=3 && s.tea<=5 &&
    (!s.delivered || (s.letter && s.bells===7)) && (!s.won || s.delivered) &&
    (!has(s.won,4) || s.won===31) && (!s.ending || s.won===31)
}

export function campaign(warn:(text:string)=>void) {
  const state=initial()
  let writable=true
  function unavailable(e:unknown) {
    if(!(e instanceof DOMException || e instanceof SyntaxError || e instanceof RangeError)) throw e
    console.warn('Windbrief-Spielstand',e)
    writable=false
    warn('Spielstand nicht verfügbar · nur für diese Sitzung')
  }
  try {
    const raw=localStorage.getItem(key)
    if(raw!==null) {
      const data:unknown=JSON.parse(raw)
      const saved=data && typeof data==='object'?{mastery:0,stamps:0,...data}:data
      if(!valid(saved)) throw new RangeError('Ungültiger Spielstand. Original bleibt erhalten.')
      Object.assign(state,saved)
    }
  } catch(e) { unavailable(e) }
  function save() {
    if(!writable) return
    try { localStorage.setItem(key,JSON.stringify(state)) }
    catch(e) { unavailable(e) }
  }
  function bell(i:number) {
    if(has(state.bells,i)) return
    state.bells|=1<<i
    state.ore++
    state.coins+=10
    save()
  }
  function win(i:number) {
    if(has(state.won,i)) return
    state.won|=1<<i
    state.ore+=4
    state.coins+=60
    save()
  }
  function race(seconds:number) {
    const time=Math.round(seconds*10)
    if(!state.best || time<state.best) state.best=time
    state.coins+=25
    state.ore+=2
    save()
  }
  return {state,save,bell,win,race}
}
export type Campaign=ReturnType<typeof campaign>

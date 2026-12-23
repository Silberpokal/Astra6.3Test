import { ledger } from './extras/ledger'
import { everyBoss, regions, skillNames, weaponNames } from './contracts'

// Spielstand. Waffen und Schläge stehen in arms.ts, die Handlung in story.ts.
export { arms, type Move } from './arms'

/** Namen der Hüter. `hp` nutzt nur noch der alte Kampf, solange einem Boss die eigene Datei fehlt. */
export const guardians=regions.map(({boss},i)=>({name:boss as string,hp:[195,265,335,420,600,300,320,360,440,520][i]}))

function initial() {
  return {
    /** Befreite Hüter, vorhandene Waffen, gelernte Fähigkeiten: Bitmasken nach contracts.ts. */
    won:0,owned:1,skills:0,
    weapon:0,
    /** Belegung der vier Plätze, 4 Bit je Platz (combat.ts). */
    slots:0,
    /** Trainingsstufen 0–10 aus dem Windhaus: Schaden, Leben, Kraft. */
    power:0,vigor:0,focus:0,
    /** Vertrauen der Hüter: je Stufe +20 Leben. */
    heart:0,
    /** Station der Geschichte (Index in story/acts.ts). */
    scene:0,
    /** Bitmaske je Region: Begegnung vor dem Hüter erlebt. */
    met:0,
    /** Letzter sicherer Ort, ganze Meter. */
    x:0,z:40,
    /** Alte Lernstände; nur noch von combat.ts und resonance.ts gelesen. */
    training:0,mastery:0
  }
}
export type Save=ReturnType<typeof initial>
export const has=(mask:number,i:number)=>!!(mask & (1<<i))
export const count=(mask:number)=>mask.toString(2).replaceAll('0','').length
export const maxLife=(s:Save)=>100+20*s.heart+12*s.vigor

// Der alte Stand „kazehana.windbrief.1“ bleibt unberührt liegen. Er erzählt eine andere Geschichte.
const key='kazehana.herz.1'
const limits:Partial<Record<keyof Save,number>>={won:everyBoss,met:everyBoss,owned:(1<<weaponNames.length)-1,
  skills:(1<<skillNames.length)-1,weapon:weaponNames.length-1,power:10,vigor:10,focus:10,heart:10,scene:200,slots:0xffff}

function valid(value:unknown):value is Save {
  if(typeof value!=='object' || !value) return false
  for(const name of Object.keys(initial()) as (keyof Save)[]) {
    const field=Reflect.get(value,name)
    if(typeof field!=='number' || !Number.isFinite(field)) return false
    if(name==='x' || name==='z') continue
    if(!Number.isSafeInteger(field) || field<0 || field>(limits[name]??Infinity)) return false
  }
  const s=value as Save
  return has(s.owned,0) && has(s.owned,s.weapon)
}

/** `practice` = Übungsmodus (`?alles`): alle Waffen und Fähigkeiten, der echte Spielstand wird weder gelesen noch geschrieben. */
export function campaign(warn:(text:string)=>void,practice=false) {
  const state=initial()
  let writable=!practice,found=false
  function unavailable(e:unknown) {
    if(!(e instanceof DOMException || e instanceof SyntaxError || e instanceof RangeError)) throw e
    console.warn('Spielstand',e)
    writable=false
    warn('Spielstand nicht verfügbar · nur für diese Sitzung')
  }
  if(practice) Object.assign(state,{owned:limits.owned,skills:limits.skills,power:5,vigor:5,focus:5})
  else try {
    const raw=localStorage.getItem(key)
    if(raw!==null) {
      const data:unknown=JSON.parse(raw)
      const saved=data && typeof data==='object'?{...initial(),...data}:data
      if(!valid(saved)) throw new RangeError('Ungültiger Spielstand. Das Original bleibt erhalten.')
      Object.assign(state,saved)
      found=state.scene>0
    }
  } catch(e) { unavailable(e) }
  function save() {
    if(!writable) return
    try { localStorage.setItem(key,JSON.stringify(state)) }
    catch(e) { unavailable(e) }
  }
  return {state,save,
    /** Gibt es etwas fortzusetzen? */
    get begun(){return found || state.scene>0},
    /** Beginnt von vorn. Der bisherige Stand bleibt einmal als Sicherung liegen. */
    restart() {
      if(writable && state.scene>0) try {localStorage.setItem(`${key}.vorher`,JSON.stringify(state))} catch(e) {unavailable(e)}
      Object.assign(state,initial())
      ledger.clear()
      found=false
      save()
    },
    win(i:number) {state.won|=1<<i;save()},
    learn(i:number) {state.skills|=1<<i;save()},
    gain(i:number,wield=true) {
      state.owned|=1<<i
      if(wield) state.weapon=i
      save()
    },
    /** Merkt den Ort, an dem es nach dem Neuladen weitergeht. */
    rest(x:number,z:number) {state.x=Math.round(x);state.z=Math.round(z);save()}}
}
export type Campaign=ReturnType<typeof campaign>

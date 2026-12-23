import { emit } from '../contracts'

// Beutel und Merkzettel für alles neben der Handlung: Windperlen, Besitz und je Bereich ein eigener Abschnitt.
// Liegt getrennt vom Spielstand der Geschichte. Im Übungsmodus wird nichts gelesen oder geschrieben.

const key='kazehana.beutel.1',practice=new URLSearchParams(location.search).has('alles')
type Stored={pearls:number,items:string[],parts:Record<string,unknown>}
let pearls=practice?9999:0,timer=0
const items=new Set<string>(),parts:Record<string,unknown>={},live=new Map<string,object>()
const plain=(v:unknown):v is Record<string,unknown>=>typeof v==='object' && v!==null && !Array.isArray(v)
try {
  const raw=practice?null:JSON.parse(localStorage.getItem(key)??'null') as unknown
  if(plain(raw)) {
    const {pearls:n,items:own,parts:rest}=raw as Partial<Stored>
    if(typeof n==='number' && Number.isFinite(n)) pearls=Math.max(0,Math.min(999999,Math.floor(n)))
    if(Array.isArray(own)) for(const id of own) if(typeof id==='string') items.add(id)
    if(plain(rest)) Object.assign(parts,rest)
  }
} catch(error) {console.warn('Beutel',error)}

let gone=false
function write() {
  clearTimeout(timer);timer=0
  if(practice || gone) return
  for(const [name,part] of live) parts[name]=part
  try {localStorage.setItem(key,JSON.stringify({pearls,items:[...items],parts} satisfies Stored))} catch {/* voll oder gesperrt */}
}
addEventListener('pagehide',()=>{if(timer) write()})

export const ledger={
  practice,
  get pearls(){return pearls},
  /** Perlen gutschreiben. Wer sie sichtbar aufsammeln lässt, nimmt stattdessen `plugs.burst`. */
  earn(n:number) {
    n=Math.max(0,Math.round(n))
    if(!n) return
    pearls=Math.min(999999,pearls+n)
    emit('pearl:change',{n,total:pearls})
    this.save()
  },
  /** Bezahlen. false: Es reicht nicht, und nichts wurde abgezogen. */
  spend(n:number) {
    if(n>pearls) return false
    pearls-=n
    emit('pearl:change',{n:-n,total:pearls})
    this.save()
    return true
  },
  /** Besitz mit freier Kennung, z. B. `hut:stroh` oder `momo:schnee`. */
  has:(id:string)=>items.has(id),
  give(id:string) {items.add(id);this.save()},
  take(id:string) {items.delete(id);this.save()},
  get items(){return items as ReadonlySet<string>},
  /** Eigener Abschnitt eines Bereichs: ein lebendes Objekt aus JSON-Werten. Nach dem Ändern `save()` rufen. */
  section<S extends object>(name:string,initial:S):S {
    const old=live.get(name)
    if(old) return old as S
    const found=parts[name],part={...initial}
    // Nur Felder übernehmen, die noch dieselbe Art von Wert haben. Alte oder kaputte Stände schaden so nicht.
    if(plain(found)) for(const k of Object.keys(initial) as (keyof S & string)[]) {
      const v=found[k],was=initial[k]
      if(typeof v===typeof was && Array.isArray(v)===Array.isArray(was) && v!==null && (typeof v!=='number' || Number.isFinite(v))) part[k]=v as S[typeof k]
    }
    live.set(name,part)
    return part
  },
  save() {timer||=window.setTimeout(write,800)},
  /** Neues Spiel: alles weg. Danach lädt die Seite neu. */
  clear() {
    clearTimeout(timer);timer=0;gone=true
    if(!practice) try {localStorage.removeItem(key)} catch {/* gesperrt */}
  }
}

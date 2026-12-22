import { clamp } from '../geometry'

// Was jeder Clawd von Nami hält: −1 (nie wieder) … 1 (beste Freunde). Liegt getrennt vom Spielstand.
const key='kazehana.clawd.1',practice=new URLSearchParams(location.search).has('alles')
const known=new Map<string,number>()
try {
  if(!practice) for(const [id,v] of JSON.parse(localStorage.getItem(key)??'[]') as [string,number][]) if(Number.isFinite(v)) known.set(id,clamp(v,-1,1))
} catch {/* Ohne Speicher beginnt jede Freundschaft neu. */}
let timer=0
export const remember={
  of:(id:string)=>known.get(id)??0,
  set(id:string,value:number) {
    known.delete(id)
    known.set(id,Math.round(clamp(value,-1,1)*100)/100)
    if(known.size>240) known.delete(known.keys().next().value!)
    if(practice || timer) return
    timer=window.setTimeout(()=>{
      timer=0
      try {localStorage.setItem(key,JSON.stringify([...known]))} catch {/* voll oder gesperrt */}
    },1500)
  }
}

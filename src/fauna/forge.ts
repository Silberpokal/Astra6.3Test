import { roster } from './roster'

// Läuft als eigener Arbeiter: formt Tiere, ohne das Bild anzuhalten. Eine Art braucht je nach Fell 30 bis 200 ms.
export type Order={name:string}
export type Shape={position:Float32Array,normal:Float32Array,tint:Float32Array,ink:Float32Array,weave:Float32Array,joint:Float32Array,index:Uint32Array}
export type Parcel={name:string,shapes:[near:Shape,far:Shape]}

/** Nahe und ferne Fassung einer Art als blanke Zahlenfelder. */
export function shapes(name:string):[Shape,Shape] {
  const kind=roster.find(k=>k.name===name)!
  return [1,.5].map(q=>{
    const c=kind.sculpt(q).crease()
    return {position:new Float32Array(c.position),normal:new Float32Array(c.normal),tint:new Float32Array(c.tint),ink:new Float32Array(c.ink),
      weave:new Float32Array(c.weave),joint:new Float32Array(c.joint),index:new Uint32Array(c.index)}
  }) as [Shape,Shape]
}

if(typeof document==='undefined') {
  const port=self as unknown as {onmessage:((e:MessageEvent<Order>)=>void)|null,postMessage(m:Parcel,move:Transferable[]):void}
  port.onmessage=({data})=>{
    const parcel:Parcel={name:data.name,shapes:shapes(data.name)}
    port.postMessage(parcel,parcel.shapes.flatMap(s=>Object.values(s).map(a=>a.buffer as ArrayBuffer)))
  }
}

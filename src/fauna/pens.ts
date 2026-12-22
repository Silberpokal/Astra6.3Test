import * as T from 'three/webgpu'
import type { Order, Parcel, Shape } from './forge'
import { Stock } from './hide'
import type { Kind } from './kinds'
import { Skeleton } from './rig'

export type Pen={stock:Stock,rig:Skeleton}
const sizes={position:3,normal:3,tint:4,ink:4,weave:4,joint:1} as const

function geometry(s:Shape) {
  const g=new T.InstancedBufferGeometry()
  for(const [name,n] of Object.entries(sizes)) g.setAttribute(name,new T.BufferAttribute(s[name as keyof typeof sizes],n))
  g.setIndex(new T.BufferAttribute(s.index,1))
  return g
}

/** Vorrat aller Arten. Eine Art entsteht im Hintergrund, sobald ihre erste Herde in die Nähe rückt. */
export function pens(scene:T.Scene,limit:number) {
  const made=new Map<string,Pen>(),asked=new Set<string>(),parcels:Parcel[]=[]
  let worker:Worker|null=null
  function local(name:string) {
    // Ohne Arbeiter formt die Seite selbst; das kostet je Art einen kurzen Ruck.
    void import('./forge').then(({shapes})=>parcels.push({name,shapes:shapes(name)}))
  }
  function order(name:string) {
    if(asked.has(name)) return
    asked.add(name)
    if(!worker && typeof Worker!=='undefined') try {
      worker=new Worker(new URL('./forge.ts',import.meta.url),{type:'module'})
      worker.onmessage=(e:MessageEvent<Parcel>)=>{parcels.push(e.data)}
      worker.onerror=error=>{
        console.warn('Tiere: Arbeiter nicht verfügbar',error.message)
        worker=null
        for(const n of asked) if(!made.has(n)) local(n)
      }
    } catch {worker=null}
    if(worker) worker.postMessage({name} satisfies Order)
    else local(name)
  }
  return {
    made,
    /** Fertige Art oder nichts; bestellt sie nebenbei. */
    get(kind:Kind) {
      const pen=made.get(kind.name)
      if(!pen) order(kind.name)
      return pen
    },
    /** Höchstens eine gelieferte Art je Bild in die Szene setzen. */
    unpack(kinds:readonly Kind[]) {
      const parcel=parcels.shift()
      if(!parcel || made.has(parcel.name)) return
      const kind=kinds.find(k=>k.name===parcel.name)!,rig=new Skeleton(kind.joints)
      for(const l of kind.legs) rig.ik(l.joint)
      made.set(kind.name,{rig,stock:new Stock(scene,q=>({geometry:()=>geometry(parcel.shapes[q===1?0:1])}),limit)})
    }
  }
}

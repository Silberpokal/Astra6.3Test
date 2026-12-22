import * as T from 'three/webgpu'
import { stage } from './contracts'
import { begin, bones, claim, commit } from './fauna/hide'
import { herds, most } from './fauna/herds'
import { pens } from './fauna/pens'
import { Feet } from './fauna/rig'
import { roster } from './fauna/roster'
import { floor } from './terrain'
import { traveler } from './weather'

/**
 * Tiere der Welt. Arten stehen in fauna/roster.ts, Gruppen und Verhalten in fauna/herds.ts. Alle Tiere teilen
 * ein Material; ihre Formen entstehen in einem eigenen Arbeiter, damit kein Bild dafür stehen bleibt.
 */
export function fauna(scene:T.Scene) {
  Feet.floor=floor
  const stall=pens(scene,most),flocks=herds(kind=>!!stall.get(kind)),last=new T.Vector3().copy(traveler.value)
  let speed=0,still=0,drawn=false
  const api={
    /** Lebende Tiere und Gruppen je Zelle; Prüfungen finden sie unter `scene.userData.fauna`. */
    flocks,stall,
    update(dt:number,t:number) {
      const p=traveler.value,{mode}=stage
      if(dt>0) {
        const now=Math.hypot(p.x-last.x,p.z-last.z)/dt
        // Ein Windpfad ist kein Rennen.
        speed=T.MathUtils.damp(speed,now>60?0:now,8,dt)
        still=now<.4 && mode==='free'?still+dt:0
        last.copy(p)
      }
      stall.unpack(roster)
      const {live}=flocks
      flocks.update(t,p,mode==='boss' || mode==='title')
      if(!live.length && !drawn) return
      begin()
      for(const c of live) {
        c.update(dt,t,p,speed,still,live)
        const {beast:b,kind}=c,pen=stall.made.get(kind.name)
        if(!pen || b.presence<=0) continue
        const first=claim(pen.rig.n)
        if(first<0) break
        kind.pose(pen.rig,b,t)
        if(c.held) {
          const [,,ny,nz]=kind.joints[3],[,,hy,hz]=kind.joints[4]
          pen.rig.point(3,0,(ny+hy)*.5-kind.shape.length*.09,(nz+hz)*.5,c.throat)
        }
        pen.rig.bake(bones,first)
        // Ab 2 zählt der Leuchtwert als Blut im Fell (hide.ts).
        pen.stock.place(c.distance>(stage.shot?60:32),first,b.tone,b.wound?2+b.wound:b.glow,b.presence)
      }
      for(const {stock} of stall.made.values()) stock.flush()
      commit()
      drawn=live.length>0
    }
  }
  scene.userData.fauna=api
  return api
}

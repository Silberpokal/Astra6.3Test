import type * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import { dojoSite } from './contracts'
import { early } from './hamletBuildings'
import { hamlets, type Hamlet } from './hamlets'
import type { Built } from './landmarks/kit'
import { growHamlet } from './landmarks/towns'
import { windhaus } from './landmarks/windhaus'
import { ground } from './terrain'

/*
 * Windhaus und die Dörfer ab `early`. Ein Dorf entsteht über viele Bilder verteilt, sobald Nami näher als 420 m ist,
 * und wird jenseits von 560 m samt Kollision wieder freigegeben. Alle Dörfer teilen Leucht- und Stoffmaterial.
 */
const near=420,far=560

/** Steht im Umkreis r um (x,z) ein Dorf oder das Windhaus? */
export function nearLandmark(x:number,z:number,r:number):boolean {
  if(Math.hypot(x-dojoSite.x,z-dojoSite.z)<dojoSite.radius+r) return true
  return hamlets.some(h=>(h.x-x)**2+(h.z-z)**2<(h.radius+r)**2)
}

type Town={site:Hamlet,job:Generator<void,Built>|null,built:Built|null}

export function landmarks(scene:T.Scene,world:R.World) {
  const school=windhaus(scene,world)
  const towns:Town[]=hamlets.slice(early).map(site=>({site,job:null,built:null}))
  // Prüfungen finden den Bauzustand hier.
  scene.userData.towns=towns
  let check=0
  return {update(player:T.Vector3,t:number) {
    school.update(t,Math.hypot(player.x-dojoSite.x,player.z-dojoSite.z))
    const look=check--<=0
    if(look) check=12
    let busy=false
    for(const town of towns) {
      const {site}=town,d=Math.hypot(player.x-site.x,player.z-site.z)
      if(look) {
        if(d<near && !town.job && !town.built) town.job=growHamlet(scene,world,site,ground)
        if(d>far) {
          // Ein halber Bau räumt über sein `finally` auf.
          const {job,built}=town
          town.job=town.built=null
          job?.return(undefined as never)
          built?.dispose()
        }
      }
      if(town.job && !busy) {
        busy=true
        // Wer mit dem Windpfad mitten im Dorf ankommt, soll nicht auf die Häuser warten.
        const until=performance.now()+(d<90?45:4)
        try {
          while(town.job && performance.now()<until) {
            const step=town.job.next()
            if(!step.done) continue
            town.built=step.value
            town.job=null
          }
        } catch(error) {
          // Ein Fehler in einem Dorf darf die anderen nicht aufhalten.
          console.error('Dorf',site.name,error)
          town.job=null
          town.built={people:[],update() {},dispose() {}}
        }
      }
      town.built?.update(t,d)
    }
  }}
}

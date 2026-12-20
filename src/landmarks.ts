import type * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import { dojoSite } from './contracts'
import { windhaus } from './landmarks/windhaus'

/** Steht im Umkreis r ein freies Bauwerk? */
export function nearLandmark(_x:number,_z:number,_r:number):boolean {return false}

export function landmarks(scene:T.Scene,world:R.World) {
  const school=windhaus(scene,world)
  return {update(player:T.Vector3,t:number) {
    school.update(t,Math.hypot(player.x-dojoSite.x,player.z-dojoSite.z))
  }}
}

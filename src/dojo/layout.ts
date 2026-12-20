import { Vector3 } from 'three/webgpu'
import { dojoSite } from '../contracts'
import { hallFloor } from '../landmarks/windhaus'
import { floor } from '../terrain'

// Maße relativ zur Mitte des Windhauses: +x Osten, +z Süden, passend zu windhausPlan. Die Halle öffnet sich
// nach Norden zum Hof und zur Sonne, Wasser liegt im Ostgarten, Bambus im Westgarten.
export const spots={
  post:{x:-2.5,z:4.5},
  dummy:{x:2,z:4.3},
  stones:{x:5.35,z:4},
  boards:{x:0,z:8.42},
  ring:{x:0,z:-7.4},
  pool:{x:10.5,z:-5},
  falls:{x:10.5,z:.3},
  lane:{x:-10.5,z:-1}
} as const
export type Spot=keyof typeof spots
const inside:Partial<Record<Spot,number>>={post:.02,dummy:.02,stones:0,boards:0}

/** Bodenhöhe je Station: in der Halle der Holzboden (auf den Matten 2 cm höher), draußen das Gelände. */
export const level=(spot:Spot)=>{
  const mat=inside[spot]
  return mat===undefined?floor(dojoSite.x+spots[spot].x,dojoSite.z+spots[spot].z)+.04:hallFloor()+mat
}
/** Punkt an einer Station: dx/dz relativ zu ihr, dy über ihrem Boden. */
export function place(spot:Spot,dx=0,dy=0,dz=0,out=new Vector3()) {
  return out.set(dojoSite.x+spots[spot].x+dx,level(spot)+dy,dojoSite.z+spots[spot].z+dz)
}

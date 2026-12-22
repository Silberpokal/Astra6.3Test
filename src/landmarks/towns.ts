import type * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import type { Hamlet, HamletStyle } from '../hamlets'
import { Kit, type Built } from './kit'
import { stuff } from './stuff'
import { bell, forge, mill, silk, tea, type Town } from './towns-east'
import { coral, lanterns, reed, stars, storm } from './towns-west'

const towns:Record<HamletStyle,Town>={mill,silk,bell,tea,forge,star:stars,reed,coral,storm,lantern:lanterns}

/** Baut ein Dorf in Häppchen. Jedes `next()` setzt etwa ein Haus, am Ende steht alles in der Szene. */
export function* growHamlet(scene:T.Scene,world:R.World|null,site:Hamlet,land:(x:number,z:number)=>number):Generator<void,Built> {
  const kit=new Kit(site.x,site.z,land,Math.abs(site.x*7+site.z*13)+5)
  yield* towns[site.style](kit,site)
  yield
  return yield* kit.erect(scene,world,stuff(site.biome),{far:620,near:170})
}

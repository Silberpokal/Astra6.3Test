import type * as T from 'three/webgpu'
import type { Combat } from './combat'
import type { Hero } from './player'
import type { Campaign } from './campaign'
import type { foes } from './foes'

// Anschlussstelle. Der zuständige Chat ersetzt den Inhalt, nicht die Signatur.
export function storyline(_scene:T.Scene,_camera:T.PerspectiveCamera,_hero:Hero,_story:Campaign,_battle:Combat,
  _enemies:ReturnType<typeof foes>) {
  return {update(_dt:number,_t:number) {}}
}

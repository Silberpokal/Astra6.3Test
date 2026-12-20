import * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import { biome, waterAt } from './biomes'
import type { Combat } from './combat'
import { on, stage, type Target } from './contracts'
import { camps } from './foes/camps'
import { kinds } from './foes/index'
import { pack } from './foes/pack'
import { blocked } from './streaming'
import { floor } from './terrain'
import { traveler } from './weather'

// Der Wasserstand ändert sich nur von Biom zu Biom: je 4-m-Feld einmal bestimmen.
const tides=new Map<number,number>()
function water(x:number,z:number) {
  const i=Math.round(x/4),j=Math.round(z/4),key=i*65536+j
  let level=tides.get(key)
  if(level===undefined){
    if(tides.size>6000) tides.clear()
    tides.set(key,level=waterAt(i*4,j*4))
  }
  return level
}

/** Stärke je Biom, in der Reihenfolge der Akte. */
const tiers=[1,1.25,1.35,1.4,1.65,1.1,1.1,1.2,1.35,1.5]
const tier=(x:number,z:number)=>Math.max(Math.abs(x),Math.abs(z))<208?1:tiers[biome(x,z)]

/** Kreaturen der Welt. Arten stehen in foes/kinds, Verhalten in foes/foe.ts, Reviere in foes/camps.ts. */
export function foes(scene:T.Scene,world:R.World,battle:Combat) {
  const troop=pack(scene,world,battle,floor,traveler.value,{water,blocked,tier}),territory=camps(troop),{field}=troop
  on('player:down',()=>{clear()})
  on('boss:start',()=>{clear()})
  /** Überfall für die Geschichte. `kind` ist eine Kennung aus `kinds`; besiegt, wenn niemand mehr `alive` ist. */
  function spawn(kind:string,x:number,z:number,count=1):Target[] {
    return troop.spawn(kind,x,z,count)
  }
  function clear() {
    troop.clear()
    territory.hush()
  }
  let frames=0
  const warm=troop.warm()
  function update(dt:number,t:number) {
    // Alle Zeichenzustände während des Ladens anlegen, damit der erste Kampf nicht stockt.
    if(frames<5 && ++frames===5) warm()
    const {mode}=stage
    territory.update(mode==='boss' || mode==='training' || mode==='title' || mode==='cinematic')
    troop.update(dt,t)
  }
  return {update,spawn,clear,
    kinds:kinds.map(({id,name,role,biome})=>({id,name,role,biome})),
    /** Lebende Gegner aus `spawn`. */
    get staged() {return field.foes.filter(f=>f.staged && f.alive).length},
    /** Für Prüfungen: Feld und Lager. */
    field,territory}
}

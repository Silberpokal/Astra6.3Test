import type * as T from 'three/webgpu'
import { Sprout, type Grove } from './trees/kit'
import { atlas } from './trees/leaves'
import { crystals, plants, reach } from './trees/surface'
import { cinder } from './trees/asche'
import { thunder } from './trees/donner'
import { home } from './trees/heimat'
import { reef } from './trees/koralle'
import { marsh } from './trees/moor'
import { rime } from './trees/reif'
import { saline } from './trees/salz'
import { shade } from './trees/schatten'
import { emerald } from './trees/smaragd'
import { harvest } from './trees/sonne'
import { astral } from './trees/sterne'

/** Eine Baum-, Fels- oder Kristallart. Ursprung am Boden, Maße bei Skalierung 1. */
export type Growth={geometry:T.BufferGeometry,material:T.Material,
  /** Radius und Höhe des Kollisionszylinders; radius 0 = ohne Kollision. */
  radius:number,height:number,
  /** Relativer Anteil im Biom und Skalierungsbereich. */
  share:number,scale:readonly [number,number],
  /** Größte Steigung (Höhenunterschied auf 1,4 m), auf der die Art noch steht. */
  slope:number,
  /** Einfache Fassung für die Ferne. */
  far?:T.BufferGeometry,
  name?:string}
export { reach }

/** Reihenfolge wie `regions` in contracts.ts. */
const groves:Grove[]=[emerald,cinder,saline,rime,astral,harvest,marsh,reef,thunder,shade]
const cache=new Map<number,readonly Growth[]>()

function plant(index:number,{look,leaves,species}=groves[index]):Growth[] {
  const {map,tiles}=atlas(leaves),soft=plants(map,look),hard=crystals(look)
  return species(tiles).map((s,i)=>{
    const build=(far:boolean)=>{
      const b=new Sprout(index*101+i*7+3,far)
      b.height=s.tall??s.height
      b.sway=s.sway??.3
      s.grow(b)
      return b.geometry()
    }
    return {name:s.name,geometry:build(false),far:build(true),material:s.crystal?hard:soft,
      radius:s.radius,height:s.height,share:s.share,scale:s.scale,slope:s.slope}
  })
}

/** Arten eines Bioms 0..9. Beim ersten Aufruf erzeugt, danach zwischengespeichert. */
export function forest(biome:number):readonly Growth[] {
  if(!groves[biome]) return []
  let found=cache.get(biome)
  if(!found) cache.set(biome,found=plant(biome))
  return found
}
/** Bäume des Startplatzes: zwei Kirschen, zwei Zedern, sechs Ahorne in der Reihenfolge von `autumn`. */
export const homely=()=>plant(groves.length,home)

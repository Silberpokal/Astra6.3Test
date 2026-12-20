import type { Vector3 } from 'three/webgpu'
import type { Script } from './kit'

export type Stat='power'|'vigor'|'focus'
export interface Station {
  readonly id:string
  readonly name:string
  readonly stat:Stat
  /** Worum es geht, in drei Worten. */
  readonly detail:string
  /** Wo Nami steht, um zu beginnen. */
  readonly reach:{spot:Vector3,radius:number}
  /** true = Nami bewegt sich selbst mit ihren echten Regeln, die Kamera bleibt frei. */
  readonly free?:boolean
  /** Eine Übung. Ergebnis: gelungen oder nicht. */
  train(level:number):Script<boolean>
  /** Gerät schwingt, tropft, dreht nach; läuft immer, solange Nami in der Nähe ist. */
  update(dt:number,t:number):void
  /** Sofort in den Ruhezustand, auch mitten in einer Übung. */
  reset():void
}

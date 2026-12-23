import type * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import type { Campaign } from '../campaign'
import type { Clawds } from '../clawd'
import type { Combat } from '../combat'
import type { bosses } from '../bosses'
import type { foes } from '../foes'
import type { Hero } from '../player'
import type { sky } from '../sky'
import type { Prompt } from '../story/shared'
import type { storyline } from '../story'

// Steckleiste zwischen dem Spiel und allem, was neben der Handlung passiert. `game.ts` und `journal.ts` lesen hier,
// die Bereiche in `extras/` tragen sich ein. So muss kein Bereich die Dateien der anderen anfassen.

export type Realm={
  scene:T.Scene,world:R.World,camera:T.PerspectiveCamera,renderer:T.WebGPURenderer,hero:Hero,battle:Combat,story:Campaign
  plot:ReturnType<typeof storyline>,clawds:Clawds,enemies:ReturnType<typeof foes>,guardians:ReturnType<typeof bosses>
  light:ReturnType<typeof sky>,notify:(text:string)=>void
}
export type Extra={
  /** Jedes Bild. `dt` mit Zeitlupe, `real` ohne. Fehler hier halten nur diesen Bereich an. */
  update?(dt:number,t:number,real:number):void
  /** Was E gerade anbietet. Handlung und Clawds gehen vor, Tiere kommen danach. */
  readonly offer?:Prompt|null
  /** Taste (`KeyboardEvent.code`). true: verbraucht. Läuft nur im freien Spiel und im Bosskampf. */
  key?(code:string):boolean
}
/** Eigene Seite im Pausenmenü. `draw` füllt den leeren Bereich jedes Mal neu. */
export type Page={id:string,name:string,draw(body:HTMLElement,redraw:()=>void):void}
/** Zeichen auf der Karte. */
export type Pin={x:number,z:number,name:string,color:number}

export const plugs={
  extras:new Map<string,Extra>(),
  pages:[] as Page[],
  /** Jeder Bereich legt eine Funktion ab, die seine Zeichen nennt. */
  pins:[] as (()=>readonly Pin[])[],
  /** Wer gerade eine Beschäftigung führt (Rennen, Angeln, Foto …). Nur eine zur Zeit: `claim` und `release`. */
  busy:null as string|null,
  claim(name:string) {
    if(this.busy && this.busy!==name) return false
    this.busy=name
    return true
  },
  release(name:string) {if(this.busy===name) this.busy=null},
  /** Windperlen aus einem Punkt springen lassen; Nami sammelt sie ein. Gesetzt von `perlen.ts`. */
  burst:(_x:number,_y:number,_z:number,_n:number):void=>{},
  get offer():Prompt|null {
    for(const [name,e] of this.extras) {
      if(this.busy && this.busy!==name) continue
      const o=e.offer
      if(o) return o
    }
    return null
  },
  key(code:string) {
    for(const [name,e] of this.extras) if((!this.busy || this.busy===name) && e.key?.(code)) return true
    return false
  }
}

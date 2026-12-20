import type * as T from 'three/webgpu'
import type R from '@dimforge/rapier3d-compat'
import type { BossView, Defence, Target } from '../contracts'
import type { Combat } from '../combat'
import type { Sparks } from './shared-sparks'

/** Freier Kampfplatz um die Arenamitte. Aufbauten der Arena beginnen erst dahinter. */
export const fieldRadius=27

/**
 * Angekündigte Gefahrenfläche. `delay` Sekunden Vorwarnung, dann `hold` Sekunden Wirkung.
 * Bei `wave` ist `hold` die Laufzeit des Rings.
 */
export type Warning={delay:number,hold?:number,damage:number,push?:number,unblockable?:boolean,color?:number,
  /** Wird bei jedem Kontakt mit Nami gerufen. */
  touched?:(result:Defence)=>void
  /** Höhe der Wirkung in Metern über dem Boden. Ringe sind niedrig (0.9) und lassen sich überspringen. */
  height?:number
  /** Sekunden zwischen zwei Treffern, solange `hold` läuft. Ohne Angabe trifft die Fläche einmal. */
  every?:number
  /** Wird einmal gerufen, wenn die Vorwarnung endet. */
  struck?:()=>void
  /** Kein Funkenschlag, weil der Boss einen eigenen Effekt zeigt. */
  quiet?:boolean
  /** Nur Geschosse: Fallbeschleunigung in m/s². */
  fall?:number
  /** Nur Geschosse: Aufschlag am Boden. */
  landed?:(x:number,z:number)=>void}
export interface Hazards {
  circle(x:number,z:number,radius:number,w:Warning):void
  /** Ring, der von `from` nach `to` läuft. */
  wave(x:number,z:number,from:number,to:number,width:number,w:Warning):void
  /** Streifen ab (x,z) in Richtung `angle` (sin, cos); `width` ist die volle Breite. */
  line(x:number,z:number,angle:number,length:number,width:number,w:Warning):void
  /** Kegel; `spread` ist der halbe Öffnungswinkel. */
  cone(x:number,z:number,angle:number,radius:number,spread:number,w:Warning):void
  /**
   * Geschoss mit Flugbahn; `homing` 0..1. `delay` hält es vor dem Abflug in der Luft.
   * Pariert Nami, fliegt es zum Boss zurück und kostet ihn Haltung.
   */
  shot(from:T.Vector3,velocity:T.Vector3,radius:number,life:number,w:Warning,homing?:number):void
  clear():void
}
export type BossContext={
  scene:T.Scene,world:R.World,battle:Combat
  arena:{x:number,y:number,z:number,radius:number}
  /** Namis Füße, laufend aktuell. */
  player:T.Vector3
  view:BossView
  hazards:Hazards
  /** Funken, Splitter, Staub und Druckwellen in einem gemeinsamen Zeichenvorgang. */
  sparks:Sparks
  /** Boss, Nami und Momo sprechen kurz im Kampf. */
  say(text:string,speaker?:string):void
  /** Namenskarte im Auftritt, am besten kurz vor dem Brüllen. */
  card():void
  /** Zeitlupe für `seconds` echte Sekunden; danach läuft alles wieder normal. */
  slow(factor:number,seconds:number):void
}
export interface Boss extends Target {
  /**
   * Auftritt. t = Sekunden seit Beginn; setzt stage.shot. true = fertig.
   * Überspringt der Spieler, ruft der Rahmen einmal intro(999,0): Der Boss muss dann kampfbereit stehen.
   */
  intro(t:number,dt:number):boolean
  fight(dt:number,t:number):void
  /** Filmischer Phasenwechsel, nachdem `view.phase` gestiegen ist. Der Boss ist solange unverwundbar. */
  turn?(phase:number,t:number,dt:number):boolean
  /** Ende nach dem Sieg, wie intro. */
  outro(t:number,dt:number):boolean
  dispose():void
}
export type BossFactory=(context:BossContext)=>Boss

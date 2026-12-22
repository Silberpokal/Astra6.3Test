import { clamp, mix } from '../geometry'
import type { Clay } from './clay'
import { Feet, type Joint, type Leg, type Skeleton } from './rig'

export const damp=(a:number,b:number,rate:number,dt:number)=>mix(a,b,1-Math.exp(-rate*dt))
/** Kürzester Winkel von a nach b. */
export const turnTo=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))

/** Wie sich eine Art bewegt und verhält. Längen in Metern, Tempo in m/s. */
export type Ways={
  /** `ground` läuft, `hop` springt, `bird` läuft und fliegt, `air` schwebt immer. */
  move:'ground'|'hop'|'bird'|'air'
  walk:number,run:number
  /** Ruderschläge oder Sprünge je Sekunde. */
  beat?:number
  /** Gruppengröße von–bis und Abstand zueinander. */
  herd:readonly [number,number],space:number
  /** Ab hier weicht die Art Nami aus; 0 = zutraulich. */
  fear:number
  /** 0 scheu … 1 kommt von selbst näher, wenn Nami still steht. */
  curious:number
  /** Streifgebiet um den Wohnort. */
  range:number
  /** Flughöhe über Grund. */
  height?:readonly [number,number]
  /** Größte Steigung (Höhe je Meter). */
  slope:number
  /** Anteile der Beschäftigungen. */
  mood:Partial<Record<Mood,number>>
}
/** graze fressen, rest liegen, sit sitzen, roam ziehen, play spielen, watch wachen, drink trinken, show Art-eigene Geste. */
export type Mood='graze'|'rest'|'sit'|'roam'|'play'|'watch'|'drink'|'show'

export interface Kind {
  readonly name:string
  readonly biome:number
  readonly joints:readonly Joint[]
  readonly legs:readonly Leg[]
  readonly shape:Feet['shape']
  readonly size:readonly [number,number]
  /** Platzbedarf am Boden. */
  readonly radius:number
  readonly ways:Ways
  readonly shadow?:boolean
  /** Gehört zu Menschen: `yard` lebt auf der Weide am Dorf, `home` mitten darin. */
  readonly tame?:'yard'|'home'
  sculpt(q:number):Clay
  pose(k:Skeleton,a:Beast,t:number):void
}

/** Zustand eines Tiers. Alles, was die Haltung steuert, läuft gedämpft zwischen 0 und 1. */
export class Beast {
  x=0;y=0;z=0;yaw=0;vx=0;vz=0;vy=0;spin=0;speed=0
  scale=1;tone=1;glow=1;seed=0;presence=0
  graze=0;lie=0;sit=0;sleep=0;alert=0;fear=0;play=0;show=0
  /** Wohlbehagen beim Streicheln. */
  joy=0
  /** Am Kopf gehalten, Gegenwehr, eingeknickte Vorderbeine, Sturz auf die Seite, Erschlaffen, Treten, Blut im Fell: je 0..1. */
  grip=0;fight=0;fold=0;fall=0;limp=0;kick=0;wound=0
  /** Auf welcher Seite die Figur steht: 1 links, -1 rechts. */
  side=1
  /** Blickrichtung relativ zum Körper. */
  lookYaw=0;lookPitch=0
  /** 0 am Boden … 1 in der Luft; Flügelschlag: Phase und Kraft. */
  air=0;flap=0;effort=0;bank=0;climb=0
  /** Sprungphase 0..1, 0 = sitzt. */
  hop=0
  readonly tail=new Float32Array(8)
  readonly feet:Feet|null
  constructor(readonly kind:Kind) {
    this.feet=kind.legs.length?new Feet(kind.legs,kind.shape):null
  }
  settle(x:number,z:number,yaw:number) {
    this.x=x;this.z=z;this.yaw=yaw
    this.vx=this.vz=this.vy=this.spin=this.speed=0
    this.graze=this.lie=this.sit=this.sleep=this.alert=this.fear=this.play=this.show=this.joy=0
    this.grip=this.fight=this.fold=this.fall=this.limp=this.kick=this.wound=0
    this.lookYaw=this.lookPitch=this.air=this.effort=this.bank=this.climb=this.hop=0
    this.presence=0
    this.tail.fill(0)
    this.feet?.plant(x,z,yaw,this.scale)
    if(this.feet) this.y=this.feet.height
  }
  /** Schwanz und Nacken laufen der Drehung nach, jedes Glied etwas später. */
  trail(dt:number,t:number) {
    const sway=Math.sin(t*(1.1+this.seed*.5)+this.seed*40)*(.16+.3*this.play+.3*this.joy)*(1-this.limp)
    let lead=clamp(-this.spin*.28,-.6,.6)+sway*(1-.7*this.alert)
    for(let i=0;i<4;i++){
      this.tail[i]=damp(this.tail[i],lead,9-i*1.6,dt)
      lead=this.tail[i]
    }
    const rise=clamp(-this.climb*.1,-.4,.4)
    for(let i=4;i<8;i++) this.tail[i]=damp(this.tail[i],i===4?rise:this.tail[i-1],7,dt)
  }
}
/** Lidschlag: 1 offen … 0 zu. */
export function lid(t:number,seed:number,sleep:number) {
  const phase=(t+seed*31)%(3.1+seed*2.4)
  const blink=phase<.16?Math.abs(phase/.08-1):1
  return Math.max(.07,blink*(1-sleep))
}

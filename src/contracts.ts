import type { Vector3 } from 'three/webgpu'

// Gemeinsamer Vertrag aller Module. Änderungen nur durch die Projektleitung (siehe PLAN.md).

/** Biom i gehört zu Arena i und Boss i. Die Nummern sind überall dieselben. */
export const regions=[
  {name:'Smaragdwald',arena:'Mooshain',x:-460,z:-360,color:0x7fffb0,boss:'Oru, der Wurzelkönig'},
  {name:'Aschengrat',arena:'Glutkessel',x:980,z:-780,color:0xff6a32,boss:'Yara, das Glutgefieder'},
  {name:'Salzmeer',arena:'Salzkathedrale',x:1660,z:1250,color:0x70eaff,boss:'Silu, der Gezeitenmantel'},
  {name:'Reifgebirge',arena:'Frostorgel',x:-2100,z:1740,color:0xb1bcff,boss:'Vael, der Winterläufer'},
  {name:'Sternensteppe',arena:'Sternenfall',x:-1040,z:-3370,color:0xff9edb,boss:'Iri, das Himmelsauge'},
  {name:'Sonnenweiden',arena:'Goldthron',x:1240,z:-1750,color:0xffc543,boss:'Tarou, der Ährenkoloss'},
  {name:'Nebelmoor',arena:'Irrlichtgrab',x:-1150,z:-1050,color:0x8fe0b8,boss:'Mizuchi, die Moorschlange'},
  {name:'Korallenschlucht',arena:'Korallentor',x:300,z:1750,color:0xff7f9a,boss:'Kaida, die Panzerfaust'},
  {name:'Donnerhochland',arena:'Donneramboss',x:2350,z:-250,color:0x9a8bff,boss:'Raiden, der Sturmschmied'},
  {name:'Schattenblüte',arena:'Schattenpagode',x:-2350,z:-1100,color:0xd14bff,boss:'Kagerou, die Klinge ohne Schatten'}
] as const
/** Windhaus: gelaende ebnet den Platz und den Weg vom Dorf, bauwerke baut, windhaus bespielt. */
export const dojoSite={x:36,z:76,radius:13} as const
export const finalBoss=4
export const everyBoss=(1<<regions.length)-1

/** Reihenfolge der Geschichte. Innerhalb eines Akts ist die Reihenfolge frei. */
export const acts=[
  {name:'Der Tag ohne Wind',bosses:[0]},
  {name:'Was die Felder verschweigen',bosses:[5,6]},
  {name:'Glut und Koralle',bosses:[1,7]},
  {name:'Salz, Sturm und Schnee',bosses:[2,8,3]},
  {name:'Die Klinge meiner Mutter',bosses:[9]},
  {name:'Das Herz des Windes',bosses:[4]}
] as const

/** Waffen: Index = Bit in Save.owned. Werte und Modelle liegen in arms.ts. */
export const weaponNames=['Fäuste','Mondsichel','Donnerstab','Zwillingswind','Himmelsklinge','Glutfächer',
  'Korallenspeer','Nebelketten','Sternenbogen','Schattenodachi'] as const

/** Fähigkeiten: Index = Bit in Save.skills. Wirkung in combat.ts, Training in dojo.ts. */
export const skillNames=['Drachenruf','Nachbild','Zweiter Atem','Doppelsprung','Windparade','Luftwirbel',
  'Drachenlanze','Blütensturm','Erdenbrecher','Zeitfaden','Sturmschritt','Herz des Windes'] as const
export const skill={call:0,afterimage:1,breath:2,doubleJump:3,parry:4,airCombo:5,lance:6,petals:7,
  quake:8,thread:9,stormstep:10,heart:11} as const

export type Blow={
  damage:number
  /** Wirkung auf die Haltung. Bei gebrochener Haltung taumelt das Ziel. */
  poise:number
  from:Vector3
  /** Rückstoß in m/s. */
  push:number
  weapon:number
  finisher:boolean
  /** m/s nach oben für leichte Ziele, negativ schleudert zu Boden. */
  lift?:number
}
/** Alles, was Nami treffen kann: Kreaturen, Bosse, Trainingspuppen. Kampf greift nur hierüber zu. */
export interface Target {
  readonly name:string
  readonly position:Vector3
  readonly radius:number
  readonly height:number
  readonly alive:boolean
  /** Haltung gebrochen: Der nächste schwere Angriff wird zum Todesstoß. */
  readonly broken?:boolean
  hit(blow:Blow):void
}
export type Attack={damage:number,from:Vector3,push?:number,unblockable?:boolean}
export type Defence='hit'|'dodge'|'parry'|'immune'

/** Kamera einer Szene. `blend`: Sekunden bis zur vollen Überblendung, 0 = harter Schnitt. */
export type Shot={eye:Vector3,look:Vector3,fov:number,blend:number}
/** Ganzkörperpose außerhalb des Kampfs. `beat`: 0..1 innerhalb eines Bewegungszyklus. */
export type PoseName='kneel'|'meditate'|'punch'|'kick'|'squat'|'balance'|'pull'|'swing'|'block'|'sit'|'point'|'mourn'|'cheer'|'fall'|'streicheln'|'schlachten'
export type Pose={name:PoseName,beat:number,weight:number,/** Griffhöhe über dem Boden in Metern, für `streicheln` und `schlachten`. */high?:number}
export type BossView={index:number,name:string,title:string,hp:number,max:number,poise:number,
  phase:number,phases:number,cast:string,charge:number}
export type Mode='title'|'free'|'dialogue'|'cinematic'|'training'|'boss'

/** Laufender Zustand der Bühne. Schreibrechte stehen in PLAN.md. */
export const stage={
  mode:'free' as Mode,
  /** Simulation steht (Menü). */
  paused:false,
  boss:null as BossView|null,
  shot:null as Shot|null,
  pose:null as Pose|null,
  /** Zeitlupe bei Treffern und Szenen; 1 = normal. */
  slow:1,
  /** Kameraerschütterung in Metern, klingt in player.ts ab. */
  shake:0,
  /** Stimmung für Himmel und Licht, 0..1. Farbe als Hexwert. */
  mood:{color:0xffffff,strength:0,dark:0}
}

/** Nami darf sich frei bewegen und kämpfen. */
export const playable=()=>!stage.paused && (stage.mode==='free' || stage.mode==='boss')

export type Events={
  'boss:start':{index:number}
  'boss:phase':{index:number,phase:number}
  'boss:end':{index:number,result:'victory'|'defeat'|'retreat'}
  'foe:down':{kind:string,x:number,y:number,z:number}
  'player:down':{}
  'player:land':{speed:number}
  'skill:learned':{id:number}
  'weapon:gained':{id:number}
  'region:enter':{id:number}
  'story:step':{id:string}
  /** Neben der Handlung (`extras/`). `n` ist negativ beim Bezahlen. */
  'pearl:change':{n:number,total:number}
  'camp:clear':{x:number,z:number,count:number}
  'race:end':{id:string,time:number,/** 0 = keine, 1 Bronze, 2 Silber, 3 Gold */medal:number}
  'secret:open':{id:string}
  'stray:down':{id:string}
  'fish:caught':{id:string,size:number}
  'dish:eaten':{id:string}
  'quest:done':{id:string}
  'clawd:met':{id:string}
  'beast:met':{kind:string}
  'day:part':{part:'morgen'|'tag'|'abend'|'nacht'}
  /** Bitte einer anderen Stelle, etwas zu tun. */
  'ask:boss':{index:number}
  'ask:training':{id:number}
  'ask:warp':{x:number,z:number}
}
type Handler<K extends keyof Events>=(event:Events[K])=>void
const handlers=new Map<keyof Events,Set<Handler<never>>>()
export function on<K extends keyof Events>(name:K,handler:Handler<K>) {
  if(!handlers.has(name)) handlers.set(name,new Set())
  handlers.get(name)!.add(handler)
  return ()=>{handlers.get(name)!.delete(handler)}
}
export function emit<K extends keyof Events>(name:K,event:Events[K]) {
  for(const handler of handlers.get(name)??[]) (handler as Handler<K>)(event)
}

// Gemeinsamer Zustand von Handlung (story.ts), Regie (cinema.ts) und Anzeige (game.ts, journal.ts).

export type Goal={x:number,z:number,name:string,color:number,
  /** Absolute Höhe, z. B. für einen Ring in der Luft. Ohne Angabe steht das Zeichen am Boden. */
  y?:number}
export type Prompt={text:string,use:()=>void}

export const tale={
  /** Kapitelname und knapper Satz, was jetzt zählt. */
  act:'',line:'',
  goals:[] as Goal[],
  /** Was E gerade tut. */
  prompt:null as Prompt|null,
  /** Läuft gerade eine Szene? */
  filming:false,
  /** Anzeige und Hinweise ausblenden, ohne dass eine Szene läuft. Ergänzt von der Projektleitung, `game.ts` liest es. */
  quiet:false,
  /** Wind am Ort, 0..1; für Ton und Bild. */
  wind:1,
  /** Kurzer Tastenhinweis, `[J]` wird als Taste gezeichnet. Auf Touch gilt `tap`. */
  hint:null as {text:string,tap:string}|null,
  /** Orte, zu denen ein Windpfad führt: Nummer der Region, −1 = Blütenpass. */
  paths:[] as number[],
  /** Von story.ts gesetzt: Windpfad nehmen, Szene weiterdrücken, zum Titelbild. */
  ride:(_region:number):void=>{},
  press:():void=>{},
  title:():void=>{}
}

/** Touchgerät? Dann heißen Hinweise anders. */
export const touch=matchMedia('(pointer:coarse)')
export const hint=(text:string,tap:string)=>{tale.hint={text,tap}}

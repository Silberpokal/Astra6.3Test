import type { Kit, Script } from './kit'

// PLATZHALTER der Projektleitung, damit das Spiel startet, solange „windhaus“ pausiert.
// „windhaus“ ersetzt diese Datei durch die zehn Prüfungen. Bis dahin kennt das Haus keine.

export function exams(_k:Kit,_devices:unknown) {
  return {
    knows:(_id:number)=>false,
    *run(_id:number):Script<boolean> {return false},
    reset() {},
    update(_dt:number,_t:number) {}
  }
}

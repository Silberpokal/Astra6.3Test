# tiere

Stand: in Arbeit. Dieser erste Abschnitt sind Wünsche, die ich früh brauche.

## Wünsche

- **gelaende, `streaming.ts`:** Beim Verteilen von Bäumen und Felsen bitte deren Standorte abfragbar machen:

  ```ts
  /** Steht an dieser Stelle (mit r Metern Abstand) ein Baum, Fels oder Kristall? Nur für geladene Nahkacheln. */
  export function blocked(x:number,z:number,r:number):boolean
  ```

  Damit laufen Tiere um Stämme herum statt hindurch. `kreaturen` kann dieselbe Funktion nutzen. Fehlt der Export,
  läuft alles weiter, nur ohne Ausweichen. Ich frage ihn erst zur Laufzeit ab.
- **gelaende, `biomes.ts`:** `waterAt(x,z)` aus `notes/himmel.md` nutze ich ebenfalls, sobald es da ist: Tiere trinken und
  baden dort, Landtiere bleiben draußen.
- **bauwerke, `landmarks.ts`:** falls Orte in der freien Welt stehen, bitte `export function nearLandmark(x,z,r):boolean`.
  Dort entstehen dann keine Tiere.

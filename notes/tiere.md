# tiere

Stand 22.12.2026: angeschlossen, zwanzig Arten.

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

## Stand 22.12.2026

- `fauna.ts` schließt an, `fauna/herds.ts` verteilt und steuert (Zellen 74 m, sichtbar ab etwa 104 m, Freigabe 130 m, höchstens 14 Tiere),
  `fauna/pens.ts` und `fauna/forge.ts` formen die Arten in einem Worker. Ohne Worker formt die Seite selbst, mit kurzem Ruck.
- Neu: Glutfuchs, Ascheross, Salzantilope, Schneehase, Moorbüffel, Korallenziege, Wolpertinger. Sie nutzen die vorhandenen Baupläne.
- Keine Tiere im Blütenpass, am Windhaus, in Dörfern und Arenen; bei `boss` und `title` blenden sie aus.
- Geprüft (WebGL): Sonnenweiden, Aschengrat, Smaragdwald, Nebelmoor. Flucht vor Rennen klappt, 0,2 bis 1,4 ms je Bild auf der CPU.
- Ungetestet: WebGPU, der gebaute Stand mit Worker, die übrigen Biome, die nachträglich gemischten Arten je Biom.
- Offen: `life.ts` zeigt weiter seine alten einfachen Hasen und Füchse.

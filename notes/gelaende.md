# gelaende

Stand: 19.12.2026, Etappe 2. Höhen, Biome, Wasserstände, Dorfplätze, Windhausplatz und Wege gelten und bleiben so.

## In Etappe 2 geändert

- **Boden aus der Nähe (`soil.ts`)**: Die Streifen kamen aus einem gerichteten Rauschrelief, der Rippelstruktur und einer
  stark vergrößerten Lage desselben Musters. Jetzt gibt es zwei nahe Maßstäbe (2,9 m und 7,3 m), ein Relief aus der Struktur
  selbst und statt der Rippeln ein richtungsloses Sandmuster. Fels zeigt aus der Nähe Klüfte und Bruchstücke.
- **Bodenfarben (`soil.ts`)**: je Biom zwei klar getrennte Grundtöne und ein dritter Ton in Flecken. Sternensteppe,
  Donnerhochland, Schattenblüte und Aschengrat sind deutlich heller.
- **Verteilung (`streaming.ts`)**: Haine mit Lichtungen, einzelne Riesen, Jungwuchs und Geröll um die Großen. Mehr davon in
  Aschengrat, Salzmeer, Reifgebirge und Donnerhochland. Gras im Salzmeer von 420 auf 90 und im Schnee von 1100 auf 200
  Versuche je Kachel. Auf kleinen Stufen fällt der Jungwuchs in der Ferne zuerst weg, und Büsche ohne Kollision werden dünner.
- **Markante Formen (`biomes.ts`, `landmarks`)**: Aschengrat hat Vulkanschlote (30 bis 54 m) und lange Schichtstufen,
  Donnerhochland Tafelberge mit zwei senkrechten Stufen samt begehbarer Schutthalde und ebenfalls Schichtstufen.
  Sie entstehen erst nach den Wegen und halten Abstand: Arenen 170 m, Dörfer `radius`+48 m, Wege 13 m.

## Schnittstellen

| Export | Datei | Bedeutung |
| --- | --- | --- |
| `biome(x,z)` | `biomes.ts` | 0..9 nach `regions`. 295 m um eine Arena deren Biom, 120 m um ein Dorf `hamlet.biome` |
| `mixture(x,z)` | `biomes.ts` | Anteile aller zehn Biome, Summe 1. Das Feld wird wiederverwendet: sofort lesen oder kopieren |
| `wildHeight`, `ground`, `floor` | `biomes.ts`, `terrain.ts` | wie bisher. `ground` und `floor` sind genau die Dreiecke der Kollision (außen 2 m, im Pass 1 m Raster) |
| `waterAt(x,z)` | `biomes.ts` | Wasserstand oder `-Infinity`. Salzmeer 6,3 m, Moor 5,2 m, Koralle 12,6 m. Wasser steht dort, wo `waterAt > ground`; der Grund liegt höchstens 0,9 m tiefer |
| `route(x,z)` | `biomes.ts` | `{d,y}`: Abstand zur Wegmitte und Höhe des Wegs, über 46 m hinaus `d=Infinity`. Auch dieses Objekt wird wiederverwendet |
| `gates` | `biomes.ts` | die vier Ausgänge des Blütenpasses: West (−192,−12), Ost (192,20), Süd (−8,192), Nord (−4,−192) |
| `trail(x,z)` | `terrain.ts` | wie bisher, jetzt auch mit Passwegen und Windhausplatz (dort ≤ 0) |
| `blocked(x,z,r)` | `streaming.ts` | steht hier ein Stamm, Fels oder Kristall? Nur für geladene Nahkacheln (etwa 180 m um Nami) |
| `pending` | `streaming.ts` | offene Kacheln, 0 = Umgebung fertig geladen (von der Projektleitung ergänzt) |

Im Blütenpass (±192 m) liefert `waterAt` immer `-Infinity`. Dort ist Wasser, wo `ground < 0`.
`natural(x,z)` kennt die neuen Felsen nicht. Wer die echte Höhe braucht, nimmt `wildHeight` oder `ground`.

## Plätze und Wege

- Dörfer: bis `radius` auf den Zentimeter eben, danach über etwa 35 m ins Gelände überblendet.
- Arenen: bis 49 m eben. Höhen 0..9: 17, 34, 7, 64, 46, 24, 5, 20, 72, 36 m.
- Windhaus: x 22,6…49,4 und z 62,6…89,4 eben auf 17,0 m. Der Weg kommt bei x 36, z 62,4 an.
- Wege verbinden Pass, alle zehn Dörfer und alle zehn Arenen, nirgends steiler als etwa 19°.
- Täler und Hochebenen bleiben unter 120 m. Tafelberge enden spätestens bei 126 m, nur Gipfel reichen in das Wolkenband.

## Geprüft und ungetestet

Geprüft mit drei Bildern (WebGPU, 1280×720): ein Bogen aller zehn Biome im Prüfstand auf „Ultra“ und das echte Spiel
(`?debug&alles`) im Reifgebirge und im Nebelmoor. Keine Fehler in der Konsole, `npx tsc --noEmit` sauber.
Danach wurde nichts mehr geändert. Das dritte Bild war durch einen Fehler im Aufnahmeskript leer.

Ungetestet:

- `?webgl`, Handy, „Niedrig“ und „Sparsam“. Auf „Ultra“ waren es je Bild 1,3 bis 4,1 Millionen Dreiecke und
  220 bis 320 Zeichenaufrufe, am meisten im Smaragdwald. Bildraten wurden nicht gemessen.
- Ob man die Schutthalden der Tafelberge wirklich hinauflaufen kann und ob man an den neuen Klippen irgendwo hängen bleibt.
- Ob Ruinen oder Lager in Aschengrat und Donnerhochland jetzt an einer neuen Felskante stehen. Das Gelände kennt nur
  Arenen, Dörfer und Wege.
- Die letzten Änderungen an der Korallenschlucht (etwas weniger Labyrinthmuster) sind nicht im Bild geprüft.

Offen: Felsbögen in der Korallenschlucht aus dem ersten Auftrag sind nicht gebaut, sie standen nicht auf der Liste dieser Etappe.

## Wünsche

- `flora.ts` (pflanzen): Im Schnee und im Salz wachsen um Nami weiter grüne Büschel und Gänseblümchen. Sie kommen aus
  `meadow` mit `rate` .49 (Reifgebirge) und .39 (Salzmeer), nicht aus `streaming.ts`.
- `garden.ts`: `maples()` sollte Stellen mit `trail(x,z)<4` überspringen, sonst stehen Ahorne auf den Passwegen.

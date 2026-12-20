# kreaturen – Schnittstelle und Übergabe

Dateien: `src/foes.ts` (Anschluss), `src/foes/` (alles andere), `lab/foes*` (Prüfstand).

## Schnittstelle

`foes(scene,world,battle)` liefert:

- `spawn(kind,x,z,count=1) → Target[]` – inszenierter Überfall. Die Gegner steigen verteilt um (x,z) aus dem Boden oder Schatten,
  haben Nami sofort im Blick und kehren nicht in ein Lager zurück. Besiegt, wenn `gruppe.every(f=>!f.alive)`.
  In `dialogue` und `cinematic` bleiben sie sichtbar stehen und lauern; sie greifen erst in `free` an.
  Stämme, Felsen und tiefes Wasser weichen sie beim Auftauchen bis etwa 8 m aus.
- `clear()` – alle Gegner lösen sich auf, auch die Lager in der Nähe. Danach kommen Lager erst wieder, wenn Nami 150 m weiter ist.
- `kinds` – Liste `{id,name,role,biome}`; `biome` −1 heißt überall.
- `staged` – Zahl der noch lebenden inszenierten Gegner.
- `field`, `territory` – nur für Prüfungen (`window.kazehana.enemies` mit `?debug`).

Bei jedem Sieg: `emit('foe:down',{kind,x,y,z})`. Bei `player:down` und `boss:start` räumt sich alles von selbst weg.

## Arten

Leben und Haltung gelten für den ersten Akt. Höhere Biome vervielfachen Leben mit `tiers` in `src/foes.ts`
(Wald 1 · Weiden, Moor 1,1 · Koralle 1,2 · Asche 1,25 · Salz, Donner 1,35 · Reif 1,4 · Schatten 1,5 · Sterne 1,65), Schaden halb so stark.

| Kennung | Name | Rolle | Biom | Leben / Haltung | Angriffe (**fett** = nicht zu parieren, rot) |
| --- | --- | --- | --- | --- | --- |
| `fetzen` | Schattenfetzen | Schwarm, gut für den ersten Kampf | überall | 48 / 16 | Huschen, Kratzen |
| `klinge` | Schattenklinge | Duellant, weicht aus | überall | 190 / 76 | Schnitt → Rückschnitt, Stich, **Sichel** |
| `schuetze` | Schattenschütze | Fernkämpfer, verblasst nach hinten | überall | 115 / 44 | Pfeil, Dreierfächer, Bogenstoß |
| `pirscher` | Moospirscher | Anspringer | 0 | 125 / 46 | Sprung, Biss → Kralle |
| `brocken` | Wurzelbrocken | schwer, viel Haltung | 0, 6 | 420 / 165 | Hammer, Schwinger → Rückhand, **Wurzeln** |
| `spucker` | Glutspucker | Werfer | 1 | 160 / 60 | Glutwurf, Glutregen, **Feuerodem** |
| `bohrer` | Salzbohrer | gräbt; unter der Erde nicht zu treffen | 2 | 250 / 92 | **Durchbruch**, Schnapp ×2, Salzsplitter |
| `wolf` | Reifwolf | Rudeltier | 3 | 105 / 40 | Biss → Nachsetzen, Hatz |
| `manta` | Sternmanta | Flieger, stürzt bei gebrochener Haltung ab | 4 | 125 / 42 | Sturzflug, drei Suchsterne |
| `waechter` | Ährenwächter | Schild: von vorn fast kein Schaden | 5 | 200 / 92 | Stoß ×2, Schildstoß, **Mäher** |
| `kroete` | Laternenkröte | heilt und schützt andere | 6 | 225 / 80 | Laternensegen, Zunge (zieht heran), **Bauchplatscher**, Irrlichter |
| `krebs` | Korallenkrebs | gepanzert | 7 | 320 / 125 | Zange → Hieb, Ambossschlag, **Seitlauf** |
| `widder` | Donnerwidder | Stürmer, taumelt nach Aufprall auf Fels | 8 | 290 / 110 | **Ansturm**, Kopfstoß, Stampfen |
| `mantis` | Blütenmantis | Klingenfolge aus drei Schnitten | 9 | 235 / 90 | drei Schnitte, Sprungschnitt, **Blüte** |

## Kampfregeln

- Höchstens zwei greifen gleichzeitig an, nie im selben Augenblick. Wer hinter der Kamera steht, lässt den Sichtbaren meist den Vortritt.
- Jeder Angriff: Ausholen, Bodenfläche (bernstein = parierbar, rot schraffiert = ausweichen), 0,44 s vorher `battle.warn`.
  Die Fläche füllt sich bis zum Einschlag. Kurz vorher hält nur noch ein schwerer Treffer (Haltung ab 20) den Angriff auf.
- Parade: Der Gegner verliert Haltung und steht 1,25 s offen. Geschosse fliegen zum Schützen zurück. Stämme und Felsen halten Geschosse auf.
- Haltung gebrochen: 2,8 s Taumeln mit leuchtenden Rissen, `broken` ist wahr (Todesstoß mit K).
- `stage.slow` und `stage.shake` fasse ich nicht an.

## Lager

`src/foes/camps.ts`: Weltzellen von 84 m, etwa jede zweite bis dritte hat ein Lager, immer am selben Ort mit derselben Besetzung.
Ein Fünftel sind Schattentrupps. Nie im Blütenpass, 90 m um das Windhaus, 74 m um Arenen, 34 m um Dörfer, an Hängen oder im Wasser.
Sie erscheinen ab 76 m Entfernung und verschwinden ab 122 m, höchstens zwölf Gegner zugleich (`spawn` zählt nicht dagegen). Besiegte kommen nach neun Minuten wieder,
und nur, wenn Nami mindestens 55 m weg ist. In `dialogue` halten sie still, in `boss`, `training`, `cinematic`, `title` lösen sie sich auf.

## Formen und Aufwand

- Jede Form hat eine einfache Fassung mit denselben Punkten und Knochen, aber gröberer Dreiecksliste (`plain` in `sculpt.ts`).
  Beispiel Wolf: 15.121 → 4.495 Dreiecke. Umgeschaltet wird ab 26 m, auf „Mittel“ und „Niedrig“ ab 10 m, auf „Sparsam“ immer.
  Die Grafikstufe liest `pack.ts` an der Schattenauflösung der Sonne ab (`measure`); wer diese Werte in `quality.ts` ändert, ändert es mit.
- Formen wachsen im Voraus, höchstens etwa 3 ms je Bild: erst die Lager im Umkreis von rund 170 m, dann die Schatten, dann die Arten des
  Bioms (`soon` in `camps.ts`). Fehlt eine Form trotzdem, etwa bei `spawn` einer fremden Art, entsteht sie sofort (60–160 ms).

## Prüfstand

```
npx vite --config lab/foes.vite.ts                                   (Port 5305)
http://localhost:5305/lab/foes.html?live=wolf,wolf,widder            von Hand: WASD, J schlägt
node lab/foes.mjs bogen.jpg bilder=datei.js [webgl] [hang]           Bildbogen einzelner Posen
node lab/bewegung.mjs "http://localhost:5305/?debug" lab/foes-kampf.mjs <ordner> 960 540      kämpft im echten Spiel gegen jede Art
node lab/bewegung.mjs "http://localhost:5305/?debug" lab/foes-regeln.mjs <ordner> 960 540     Lager, Überfall, Dialog, Boss, Wiederkehr
node lab/bewegung.mjs "http://localhost:5305/?debug" lab/foes-portrait.mjs <ordner> 960 640   jede Art in ihrem Biom
```

Mit `&webgl` an der Adresse läuft dasselbe auf WebGL 2. `lab/bewegung.mjs` gehört „bewegung“.

## Geprüft am 19.12.2026

Windows-PC, Edge, Fenster 640×360 bis 1280×720, Qualität „Automatisch“. Keine echten Handys.

- Labor, WebGPU: alle 14 Arten mit jedem Angriff (Ausholen, Schlag, danach), Laufen, Zucken, Taumeln, Tod als Bildbogen angesehen.
- Echtes Spiel, WebGPU und WebGL 2: jede Art in ihrem Biom aus der Nähe; ein Testspieler hat mit den Fäusten jede Art in einem
  echten Lager besiegt. Nie griffen mehr als zwei zugleich an. Keine Fehler in der Konsole außer dem fehlenden Seitensymbol.
- Regeln im Spiel, beide Grafikwege: Treffer, Parade, Rolle, zurückgeworfener Pfeil, Todesstoß, Schild vorn und hinten, Heilung, Abtauchen,
  Überfall im Dialog, Verhalten bei Boss, Szene, Training und Niederlage, Wiederkehr nach neun Minuten.
- Lager: jedes der zehn Biome hat Lager mit seiner eigenen Art; Start, Windhaus und die geprüften Dörfer bleiben leer.
- Rechenzeit: zwölf kämpfende Gegner kosten 0,29 ms je Bild auf dem Hauptprozessor. Alle 14 Formen entstehen zusammen in etwa 1 s,
  je Art 60–160 ms. Die Grafikzeit war wegen paralleler Läufe nicht sauber messbar.
- Nach der Restliste (einfache Fassung, Vorbauen, Aufleuchten halb so deckend) nur noch: Typprüfung und ein Start auf WebGPU ohne Fehler,
  `spawn` und `clear` mit Wölfen; nah war die feine, fern die einfache Fassung aktiv.

## Offen

- Von Menschenhand gespielt hat es noch niemand: Schwierigkeit und Gefühl bitte im Spiel beurteilen. Stellschrauben: `hp`, `poise`,
  `windup`, `damage` je Art in `src/foes/kinds/`, dazu `tiers` in `src/foes.ts`.
- Auf Handys nicht gemessen.
- Nicht angesehen: wie die einfache Fassung aussieht und ob der Wechsel auffällt, ob das Vorbauen unterwegs wirklich ruckelfrei ist,
  und das gedämpfte Aufleuchten. Auf `?webgl` lief die Restliste noch nicht.

## Wünsche an andere

- `CREDITS.md`: Kreaturen, Geräusche und Effekte sind vollständig im Code erzeugt, keine fremden Vorlagen.
- „geschichte“: Überfälle bleiben bestehen, bis alle besiegt sind oder `clear()` gerufen wird, auch wenn Nami weit wegfliegt.

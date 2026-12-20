# kampf – Schnittstelle und Stand

Dateien: `arms.ts` (Waffen, Schläge, Fähigkeiten als Daten), `combat.ts` (Regeln), `choreography.ts` (Gesten),
`armory.ts` (Waffenmodelle), `resonance.ts` (Wirkungen), `strokes.ts` (Bänder und Splitter in zwei Stapeln),
`duelmagic.ts` (Zauber der alten Bosse, läuft aus). Testseite: `lab/combat.html`.

## Stand 19.12.2026

Fertig: zehn Waffen (je leichte Folge, Abzweig, schwer, aufgeladen, Schluss, Luft, Sturz), zwölf Fähigkeiten, Parade, Block,
Ausweichen, perfektes Ausweichen, Haltung brechen, Todesstoß, Luftfolge, Waffenwechsel in der Folge.

Geprüft in Edge (headless, Windows-PC) auf WebGPU **und** `?webgl`, mit einem Bot, der echte Tastenereignisse auslöst:
- Labor: alle 80 Schläge (10 Waffen × 8), acht aktive Fähigkeiten, Parade, Konter, Block, unblockbar, perfektes Ausweichen,
  Haltung brechen, Todesstoß, Zweiter Atem, Niederlage, Luftfolge, Wechsel.
- Echtes Spiel: jede Waffe und jede aktive Fähigkeit gegen `klinge`, `fetzen`, `brocken`; Abwehr gegen `klinge` und `schuetze`;
  alter Bosskampf (Nummer 1) bis zum Sieg; Oru bis in die zweite Phase bzw. bis kurz vor den Haltungsbruch.
- Rechenzeit der Kampfdateien im Kampf: zusammen etwa 0,3 ms je Bild (CPU-Profil). Bildzeit mit und ohne gezeichnete
  Wirkungen gleich, bei 1280×720 in „Niedrig“ und „Hoch“. **Absolute Bildraten sind nicht belastbar:** Andere Testbrowser
  lasteten die Grafikkarte währenddessen zu 99 % aus.

- Mit der neuen Bewegung (`player.ts` von 17:39) Labor und Spiel auf beiden Backends wiederholt, die Bildzeitmessung nicht. Die
  Parade ohne Windparade klappt jetzt auch im Spiel auf `?webgl`. Perfektes Ausweichen verfehlte der Bot dabei auf WebGPU einmal;
  drei Wiederholungen wurden alle als „Perfekt“ gewertet.
- Erster Einsatz jeder Waffe und Fähigkeit: auf WebGPU kein Stocken (längstes Bild 143 ms bei 40–60 ms je Bild), auf `?webgl`
  einmalig bis etwa 250 ms bei Schwert, Rolle und Ketten. Auch hier lief fremde Last auf der Grafikkarte.

Nicht geprüft: Klang nach Gehör, Touch und Gamepad, echtes Handy, Spielgefühl und Balance von Hand, die übrigen elf Gegnerarten,
die meisten Körperhaltungen auf `?webgl`. Fähigkeiten, Rolle und Parade hat „bewegung“ von der Seite angesehen.

Läufer: `node lab/combat.mjs <url> <schritte.mjs> <bildordner>`; Server: `npx vite --config lab/combat.vite.ts` (Port 5306).

## Eingabe: `battle.use(move, slot?) → boolean`

`Move='light'|'heavy'|'roll'|'parry'|'call'|'air'|'plunge'|'skill'`. `true` heißt: begonnen oder vorgemerkt.

| Taste | Aufruf |
| --- | --- |
| J, linke Maus | `use('light')` – in der Luft automatisch `air` |
| K, rechte Maus | `use('heavy')` – halten lädt auf; in der Luft automatisch `plunge`, bei gebrochener Haltung automatisch Todesstoß |
| C | `use('roll')` – bricht fast alles ab |
| X | `use('parry')` – halten geht in den Block über |
| Q | `use('call')` |
| 1–4 | `use('skill', 0…3)` – Platz, nicht Nummer der Fähigkeit |
| T | `battle.swap()` – nächste Waffe, Folge läuft weiter; gibt den Waffenindex zurück, danach speichern |

Nur beim Drücken rufen, kein Wiederholen. Der Puffer liegt im Kampf.

## „bewegung“ schreibt jeden Schritt, vor `battle.tick(step,p)`

`battle.intent`:
- `grounded:boolean` – steht Nami auf Boden? Solange das niemand setzt, gilt `true` und es gibt keine Luftangriffe.
- `flying:boolean` – reitet auf Momo. Dann nimmt der Kampf nichts an.
- `heavy:boolean` – K bzw. rechte Maus **gehalten** (lädt den schweren Angriff auf).
- `guard:boolean` – X **gehalten** (nach dem Paradefenster bleibt ein normaler Block).
- `dir:Vector3` – gewünschte Laufrichtung in Weltkoordinaten, Länge 0…1 (steuert Zielhilfe und Rolle).
- `yaw:number` – Blickrichtung der Kamera, wie `input.view.yaw`.

## „bewegung“ liest jeden Schritt, nach `battle.tick`

`battle.motion`:
- `steer` 0…1 – Anteil der Laufgeschwindigkeit, der während der Aktion bleibt.
- `lunge:Vector3` – Geschwindigkeit in m/s, die zur Laufbewegung dazukommt (Ausfallschritt, Rolle, Rückstoß, Sturmschritt).
  **Direkt auf die Verschiebung addieren, nicht dämpfen.** Auch die Rolle steckt darin.
- `lift` – ungleich 0: einmal `v.y=lift` setzen und danach `lift=0`.
- `hang` – Faktor auf die Schwerkraft (Luftfolge .1, normal 1).
- `fall` – größer 0: `v.y=-fall` (Sturzangriff).
- `facing:number|null` – dorthin schaut Nami, gleiche Zählung wie `direction` (`atan2(dx,-dz)`).
- `haste` – Faktor auf Lauftempo (Zeitfaden, Herz des Windes).

`battle.cancel()` – Sprung gedrückt? Gibt `true` zurück, wenn der Schlag abgebrochen werden durfte. Nur dann springen.

## `battle.state` (nur lesen)

- `move`, `progress` 0…1, `strike` (aktueller Schlag aus `arms.ts` oder `null`), `combo` (Nummer in der Folge),
  `finisher`, `execution` (Todesstoß), `load` 0…1 (Aufladung), `skill` (Nummer der laufenden Fähigkeit, sonst −1)
- `life`, `energy`, `maxEnergy`, `hurt` (Sekunden Rest), `guard` (Block steht), `riposte` (Sekunden Konter), `boost`
- `streak` Treffer in Serie, `streakTime` Rest in Sekunden, `rank` 0…4 (`ranks` in `arms.ts` hat die Namen)
- `notice`/`noticeTime` – kurzer Ruf für die Anzeige: „Perfekt“, „Parade“, „Haltung gebrochen“, Schlagname
- `result` wird bei Niederlage `defeat` (dazu `emit('player:down')`)
- `damage` – letzter Schaden. `flash` läuft **nur noch im alten Bosskampf**: Schadenszahlen stehen jetzt in der Welt.
- `index` = `stage.boss?.index ?? -1`. `battle.foe` = Position des anvisierten Ziels, `battle.target` = das Ziel oder `null`

## Fähigkeiten

`battle.knows(id)`, `battle.slots` (4 Nummern, −1 = leer), `battle.equip(slot,id)`, `battle.cooldowns[id]` (Sekunden Rest).
Texte, Kosten und Abklingzeit: `abilities` in `arms.ts`. Neue aktive Fähigkeiten rutschen von selbst auf einen freien Platz.
Freischaltung über `Save.skills`, Belegung in `Save.slots`; `Save.training>0` gilt weiter als Drachenruf.

## Ereignisse und Wirkungen

- `battle.watch(flash=>…)` meldet jeden Moment des Kampfs und gibt eine Funktion zum Abmelden zurück:
  `swing contact hit kill break parry block perfect dodge hurt burst shot fizzle warn skill charged step swap breath`.
  Dazu Ort, Winkel, Stärke, Waffe, Schlag, Schaden. `resonance.ts` lebt allein davon. Die Meldung ist ein
  wiederverwendetes Objekt: Werte sofort lesen, nicht aufheben.
- `battle.shots` (fliegende Geschosse) und `battle.fields` (wirkende Flächen) sind feste Listen; nur Einträge mit `on` gelten.
- `battle.frame(facing?)` führt Zeitlupe und Trefferstopp in echter Zeit. `tick`, `windTrails` und `resonance` rufen es selbst.
  `windTrails` gibt dabei Namis sichtbare Blickrichtung weiter: Ohne Ziel und ohne Laufwunsch schlägt sie dorthin, wohin sie
  schaut, auch nach Rückstoß, `hero.warp` oder `hero.face`.
- `battle.timing.now` ist austauschbar, damit Testseiten die Zeit von Hand stellen können.

## Haltungen aus `poses.ts` (für „bewegung“), Stand 19.12.2026

Alle 139 Schläge der zehn Waffen im Spiel von der Seite angesehen, je beim Ausholen, beim Treffer und beim Durchziehen (WebGPU).
Ausholen, Treffmoment, Schlagebene, Handwechsel und Drehungen passen zu `arms.ts`. Die sechs Abweichungen sind behoben:
„Knie“ und „Ellbogen“ (0), „Griffstoß“ (9) sowie die Stürze „Schwalbensturz“ (3), „Sternschnuppe“ (4) und „Lotstich“ (6).

- Die Waffe dreht `armory.ts`, nicht `poses.ts`. Wohin die Spitze beim Stoß zeigt, sagt `tip(strike)` in `choreography.ts`:
  `front`, `down` (Stürze) oder `back` (Griffstoß, Knauf voran). Die Lichtspur in `resonance.ts` nutzt dieselbe Angabe.
- Nur Stab und Speer gleiten beim Stoß durch die Hände, alle anderen Griffe bleiben in der Faust.
- **Nicht umbenennen ohne Absprache:** „Knie“, „Ellbogen“ und „Griffstoß“ erkennt `poses.ts` am Namen (`tricks`),
  „Griffstoß“ auch `tip()`.

## Für Gegner („kreaturen“, „bosse-a“, „bosse-b“, „windhaus“)

- Anmelden mit `battle.targets.add(target)`, abmelden mit `delete`. Treffer kommen als `target.hit(blow)`.
- Freiwillig: `readonly broken?:boolean` am Ziel (Haltung gebrochen, dann wird K zum **Todesstoß** mit `blow.finisher`;
  bei Bossen gilt sonst `stage.boss.poise<=0`) und `blow.lift?:number` (m/s nach oben für leichte Ziele, negativ schleudert zu Boden).
- `battle.wound(attack)`:
  - `dodge` in der Rolle, perfekt in den ersten .18 s (Zeitlupe, Kraft zurück)
  - `parry` im Fenster von .2 s, mit Windparade .31 s; der Angreifer bekommt von selbst Haltungsschaden
  - `immune` nach einem Treffer (.55 s), bei Todesstoß, in Szenen und Dialogen
  - `hit` auch beim Block: ein Fünftel des Schadens, dafür Kraft; ohne Kraft bricht die Deckung
  - `unblockable` lässt sich **nicht parieren und nicht blocken, aber mit Rolle ausweichen**
  - Drachenruf und Fähigkeiten laufen trotz normaler Treffer weiter (Schaden zählt), nur `unblockable` bricht sie ab
- `battle.warn(position, sekunden, unblockable?)` – Aufblitzen und Ton vor einem Angriff (weiß = parierbar, rot = ausweichen).
- Größenordnung Schaden: Einzeltreffer 9–45, Schlussangriff 40–130, Schaden über Zeit je nach Waffe 35–70 pro Sekunde, mit voller
  Trainingsstufe etwa das 1,6-Fache. Haltung: leicht 6–25, schwer 25–60, Schlussangriff 40–130.

## Alter Bosskampf (bleibt bis Etappe 3)

Wenn alle zehn Bosse in `roster` stehen, kann weg: `duel()` und `begin` in `combat.ts`, `duelmagic.ts`, die Variable `old`
in `resonance.ts`, `state.flash` und das Feld `#damage` in `index.html`, `style.css` und `game.ts`.

## Wünsche an andere

- **geschichte (`game.ts`):** Der Ortsname (`#place`) erscheint mitten im Kampf über `#notice`. Bitte nicht einblenden, solange
  `battle.state.tense>0`.
- **himmel (`quality.ts:58`):** Wechselt die Automatik die Stufe, meldet WebGPU im laufenden Spiel „Destroyed texture
  ShadowDepthTexture used in a submit“, in zwei Läufen 62- und 280-mal. Vermutlich durch die neue `shadow.mapSize` bei
  laufenden Bildern: Im Kampf tritt es auf, weil dort die Bildrate fällt. Kein Absturz, aber die betroffenen Bilder gehen verloren.
  Auf `?webgl` zeigt sich wohl dasselbe als „bindTexture: attempt to use a deleted object“ (56-mal in einem Lauf).
- **Projektleitung (Start):** Nach dem Ladebildschirm stockt das Spiel noch etwa 3 bis 6 s, auf WebGPU einmal 1,6 s ohne ein
  einziges Bild. Das kommt nicht aus dem Kampf. Den Ladebildschirm erst zu schließen, wenn die Bilder ruhig laufen, würde reichen.
- **kreaturen (`signs.ts`):** Das weiße Aufleuchten der Fläche im Moment des Einschlags (`marker.burst()`) ist auf hellem Boden
  sehr grell und überdeckt Namis Füße. Halbe Deckkraft würde reichen.
- **windhaus (`dojo/sculpt.ts:53`):** `toNonIndexed()` auf einem Körper ohne Index gibt beim Start 50 Warnungen.
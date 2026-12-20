# bewegung – Übergabe

Stand: 19.12.2026. Abschnitte 1–5 sind die Schnittstelle, 6 das Verhalten, 7 Wünsche an fremde Dateien,
8 was wie geprüft wurde und was offen ist, 9 die Testhilfe.

## 1. Knöpfe in `index.html` (für geschichte)

`controls.ts` hört auf das ganze Dokument. Knöpfe dürfen also später entstehen, verschwinden oder umziehen;
es zählt nur das Attribut. Auf Touch lösen sie beim **Aufsetzen** des Fingers aus, nicht beim Loslassen.

| Element | Attribut | Zweck | Sichtbar |
| --- | --- | --- | --- |
| Springen / Steigen | `data-key="Space"` | gehalten = höher | immer |
| Ausweichen / Sinken | `data-key="KeyC"` | am Boden Ausweichen | immer |
| Schlag | `data-action="KeyJ"` | größter Knopf, rechts unten | am Boden |
| Schwer | `data-action="KeyK"` | | am Boden |
| Parade | `data-action="KeyX"` | | am Boden |
| Drachenruf | `data-action="KeyQ"` | | am Boden, sobald gelernt |
| Fähigkeit 1–4 | `data-action="Digit1"` … `"Digit4"` | kleine Reihe | am Boden, sobald gelernt |
| Waffe | `data-action="KeyT"` | | am Boden, ab zwei Waffen |
| Momo | `id="fly"` (Text in `id="ride"`) | auf- und absteigen | immer |
| Ansprechen | `id="interact" data-action="KeyE"` | | wenn jemand da ist |
| Karte | `data-action="KeyM"` | | immer |
| Vollbild | `id="full"` | | immer |
| Stick | `<div id="pad"></div>` | Laufen, außen = Rennen | nur Touch |

- **Kein Rennen-Knopf:** Der Stick rennt, wenn er ganz ausgelenkt ist.
- **Stick:** Den Knauf legt `controls.ts` selbst als `#pad>i` an (Größe und Farbe inline). In CSS bitte nur Ort, Größe
  und Rand von `#pad`, keinen gemalten Punkt in der Mitte. Wer links unten neben den Stick greift, bekommt ihn
  unter den Daumen geschoben (`transform` inline, Klasse `held`).
- **Umsehen:** jeder Finger, der rechts auf das Spielbild setzt. Die Knopfgruppe bitte mit `pointer-events:none`
  und nur die Knöpfe mit `auto`, sonst schluckt die Fläche dazwischen das Umsehen.
- **Maße:** mindestens 52 px, Schlag 68 px, 10 px Abstand. Vorschlag: Schlag in der Ecke, Springen links davon, Ausweichen
  darüber, Schwer schräg oben. Hochformat 390×844 und Querformat 844×390, `env(safe-area-inset-*)`.
- `body.air` ist gesetzt, solange Nami auf Momo sitzt.

## 2. Was bei `commands.action(code)` ankommt (für geschichte)

`game.ts` setzt `hero.input.commands.action`. Es bekommt **jede** frische Taste als `KeyboardEvent.code`, dazu Maus,
Touch und Gamepad mit denselben Namen. Ausnahmen behandle ich selbst: `KeyF` (Momo), `KeyV` (Vollbild), Bewegung, Sprung.

| Code | Bedeutung | auch |
| --- | --- | --- |
| `KeyJ` | leichter Angriff | linke Maustaste, Gamepad X |
| `KeyK` | schwerer Angriff | rechte Maustaste, Gamepad Y |
| `KeyC` | Ausweichen, kommt **nur am Boden und im Sprung**, nicht auf Momo | Gamepad B |
| `KeyX` | Parade | mittlere Maustaste, Gamepad LB |
| `KeyQ` | Drachenruf | Gamepad LT+RB |
| `Digit1`–`Digit4` | Fähigkeiten | Gamepad LT + A/B/X/Y |
| `KeyT` | nächste Waffe | Mausrad ab, Gamepad Steuerkreuz rechts |
| `WeaponBack` | vorige Waffe | Mausrad auf, Gamepad Steuerkreuz links |
| `KeyE` | ansprechen | Gamepad RB |
| `KeyM` | Karte | Gamepad Ansicht |
| `KeyH` | Tee, falls es ihn noch gibt | Steuerkreuz unten |
| `Space` | kommt **nur**, wenn Nami gesperrt ist (Dialog, Szene): Weiter | Gamepad A, Sprungknopf |
| `Escape` | Menü | Gamepad Start |

`KeyR` hat keine Funktion. In Dialog und Szene blättert auch ein Klick oder Tipp aufs Bild weiter (kommt als `Space`).

## 3. `hero` (Ergebnis von `player()`)

Wie bisher: `animate` `warp` `position` `input` `flying`. Neu:

- `grounded:boolean`, `velocity:Vector3` (m/s, nur lesen), `facing:number` (0 = Norden/−Z, wie `input.view.yaw`).
- `face(yaw,instant?)`: dreht Nami hin. Ohne `instant` in etwa 0,2 s.
- `direct({x,z,speed}|null,face?)`: Nami läuft in Szenen selbst zum Punkt, danach Blick nach `face`. `directed` ist `true`, solange sie unterwegs ist.
- `wings:boolean` (Standard `true`): `false` sperrt das Aufsteigen. `fly(on)`: Auf- und Absteigen aus der Geschichte.
- `momo.mood`: `'calm'|'joy'|'fear'|'weak'|'roar'|'sad'`.
- `climbing:boolean`: zieht sich gerade an einer Kante hoch.
- `hands:{left,right}`: Handflächen als `Object3D`, um etwas hineinzulegen. `armed=false` blendet die Waffe aus.
- `input.tune.look` (Faktor, 1 = Standard) und `input.tune.invert` für das Menü. `input.state`: zuletzt gelesene Eingabe.
- `input.clear()`: alle gehaltenen Tasten und Finger loslassen. `warp()` ruft das selbst auf.
- `lens`: Innenleben der Kamera, nur zum Nachmessen in `lab/`.
- Wer `hero.position` selbst setzt (Training, Geschichte), versetzt sie sofort; Schwerkraft und Boden laufen danach weiter.
  In `stage.mode==='training'` steht die Physik still, der Ort gehört dann ganz dem Windhaus.

`emit('player:land',{speed})` kommt bei jeder Landung ab 2,5 m/s Aufprall: normaler Sprung etwa 9–12, hart ab 12,5, Abrollen ab 18,5.

## 4. Kamera (`stage.shot`, `stage.shake`)

- Neues `Shot`-Objekt = neue Einstellung, Überblendung in `blend` Sekunden, `0` = harter Schnitt.
- Dasselbe Objekt jedes Bild verändern = Kamerafahrt, es wird nicht neu überblendet.
- `null` = in 0,9 s weich zurück zur Spielkamera.
- `stage.shake`: Meter, am besten `stage.shake=Math.max(stage.shake,.3)`. Klingt mit etwa 5/s in echter Zeit ab.
- Auf schmalen Bildschirmen öffne ich `fov` von selbst, damit seitlich nichts abgeschnitten wird.

## 5. Posen (`stage.pose`)

`{name,beat,weight}`; `beat` läuft 0..1 durch einen Zyklus. Wechsel des Namens wird von selbst überblendet, `weight`
regelt den Anteil. Zweiseitige Übungen zeigen in der ersten Hälfte rechts, in der zweiten links.
Die Treffmomente stehen als `beats` in `poses.ts`: `punch`, `kick`, `block` .25 und .75 · `swing` .54 · `squat` .5 (tiefster Punkt).
Wer Ton oder Funken setzt, nimmt sie bitte von dort.

Im Kampf zeichnet `strike()` aus `motion`, `form`, `side`, `hand`, `tilt` und `spin`. Drei Schläge erkennt es am Namen:
„Knie“, „Ellbogen“, „Griffstoß“ (`tricks` in `poses.ts`). Wer sie in `arms.ts` umbenennt, muss die Liste mitziehen.

Wer `stage.pose` setzt, räumt sie auch weg. Fremde Posen bitte nicht löschen (siehe 7).

## 6. Verhalten

| | Wert |
| --- | --- |
| Laufen / Rennen | 5,1 / 8,9 m/s auf ebenem Boden; bergauf langsamer, bergab schneller, zu steil rutscht sie |
| Sprung | Tippen 1,1 m, halten 2,0 m, mit Doppelsprung 3,4 m. Absprung 9,7 m/s; Schwerkraft 23,5 im Steigen, 34 im Fallen, 52 nach frühem Loslassen |
| Verzeihen | bis 0,15 s nach der Kante noch springen, bis 0,15 s vor der Landung schon drücken |
| Doppelsprung | Salto, sobald `skill.doubleJump` gelernt ist |
| Kanten | 0,42–2,15 m zieht sie sich hoch; nicht an Baumstämmen und Hauswänden |
| Momo | 15,5 m/s, mit Shift 27–50 m/s, Decke 300 m (über hohen Bergen Boden + 110 m); fängt Nami auch im Fall auf |

- Physik läuft in festen Schritten von 1/60 s, das Bild wird dazwischen berechnet.
- **Kamera:** weicht Wänden, Dächern und Gelände aus, hebt sich am Hang über Gras und Blumen. Mit dem Rücken zur Wand
  schaut sie über den Hut nach vorn. Ist ein Ziel gewählt, rückt sie so weit ab, dass Ziel und Nami ins Bild passen.

## 7. Wünsche an fremde Dateien

Ich habe dort nichts geändert. Nach Wirkung für den Spieler sortiert:

1. **`src/quality.ts` / `src/sky.ts` / `src/water.ts` (himmel): WebGPU-Fehler beim Stufenwechsel.** Schaltet die Automatik
   die Qualität um, meldet WebGPU ab da laufend `Destroyed texture … used in a submit`, genannt werden `ShadowDepthTexture`
   und unbenannte Bildpuffer (RGBA16Float, z. B. 374×210). Das betroffene Bild fehlt dann; in meinen Aufnahmen waren
   einzelne Bilder ganz schwarz. Zu sehen nach etwa 12 s ohne Zutun auf WebGPU, 1280×720, Stufe „Mittel“ → „Niedrig“ → „Sparsam“.
   Vermutung, nicht bewiesen: `shadow.mapSize.setScalar()` und `mirror.resolutionScale` geben die alte Textur frei, während
   ein Durchgang sie noch gebunden hält. Auf WebGL 2 habe ich die Meldung nicht gesehen.
2. **`src/dojo/kit.ts:111` und `:100` (windhaus): löscht fremde Posen.** `if(!name && strength<.02) {stage.pose=null;return}`
   läuft jedes Bild, sobald das Windhaus geladen ist. Posen aus der Geschichte verschwinden dadurch sofort. Bitte nur
   löschen, wenn `stage.pose===pose`.
3. **`src/village.ts:179` (bauwerke): Dorfbewohner stehen riesig vor der Linse.** Das gemeinsame `matte` kennt keine
   Freistellung. Ein eigenes Material mit `maskNode` wie in `src/streaming.ts:103–105` (Linie Kamera–`traveler`) löst es.
4. **`src/architecture.ts:301` (bauwerke): Dorfdächer ohne Körper.** Häuser haben nur einen Wandkasten, der höher als die Wand
   ist. Man landet im Dach statt darauf. Die Dächer bitte als Trimesh wie in `src/hamletBuildings.ts:268`, den Kasten bis zur Traufe.
   Bis dahin hält die Kamera dort 1,5 m Abstand und Klettern ist gesperrt.
5. **`index.html` (geschichte):** kein Symbol verlinkt, der Browser fragt `favicon.ico` an und bekommt 404. Das ist die
   einzige Fehlerzeile in der Konsole beim Laden. `<link rel="icon" href="data:,">` genügt.
6. **`tools/check.mjs:103`:** drückt im Training noch `Space` für das Ausweichen, das ist jetzt `KeyC`.
7. **Erledigt:** Klinge und Lichtspur von „Griffstoß“ und den drei Stürzen richtet „kampf“ jetzt über `tip()` in
   `choreography.ts` aus (`armory.ts`, `resonance.ts`). Laut „kampf“ im Spiel angesehen: alle vier auf WebGPU, Sternschnuppe und Griffstoß auch auf `?webgl`.

Punkte 1 bis 6 übernimmt die Projektleitung.

## 8. Was geprüft ist und was nicht

Alles im echten Spiel auf diesem PC (Browser über `lab/bewegung.mjs`), keine echten Handys.

| Geprüft | Wo |
| --- | --- |
| Sprünge, Doppelsprung, Landungen, Abrollen, Klettern, Flug bis 300 m, alle 14 Posen, zehn Waffen, Fähigkeiten, Parade, Rolle: angesehen | WebGPU 1280×720 |
| Sprung, Landung, Klettern, Flug noch einmal durchgespielt, ohne Fehlermeldung, Bilder nicht ausgewertet | WebGL 2, 1280×720 |
| 400 zufällige Anläufe an Kanten, Wänden und Brücke: kein Hänger, kein Ortssprung | WebGPU, ohne Bild |
| 30, 60, 120, 144 und wechselnde Bilder/s: Endort gleich, im Flug bei wechselnder Rate bis 0,4 m anders. Ganz kurzes Tippen springt je nach Rate 0,97–1,14 m, weil Tasten einmal je Bild ankommen | WebGPU |
| Brücke: höchstens 8 cm Höhe je Bild beim Laufen, 13 cm beim Rennen, nie in der Luft | WebGPU, ohne Bild |
| Stick, Umsehen, Springen, Schlagen mit mehreren Fingern; Abbruch und Fensterwechsel lassen nichts hängen; kein Knopf verdeckt | 390×844 und 844×390, beide Grafikwege, nachgestellte Finger |
| Gamepad: Laufen, Rennen, Sprung, Kamera, Schlag, Rolle, Fähigkeit, Waffe, Momo | nachgestelltes Gerät |
| Kamera an Wänden, im Windhaus, am Hang, bei Gegnern, Oru und zwei alten Ersatzbossen; Szenenfahrt, Rückgabe, Beben | WebGPU |
| Knie, Ellbogen, Griffstoß und die drei Stürze mit Spitze nach unten: nur Körper und Arme angesehen | WebGPU 1280×720 |

**Nicht geprüft:** echtes Handy und echtes Gamepad, Mausfang mit echter Maus, Vollbild und Safe Areas, Leistung auf
schwachen Geräten, Kamera bei neun der zehn neuen Bosse (es gibt erst Oru), Sturz in tiefes Wasser.

**Bekannt:** Dorfbewohner und Laub können kurz vor der Linse stehen. Ganz dicht an einer Hauswand sieht man von Nami
nur den Hut.

## 9. Testhilfe

`lab/bewegung.mjs` spielt ein Skript im echten Spiel ab, mit Handuhr statt Echtzeit. Damit ist jede Bildrate einstellbar
und jedes Bild wiederholbar.

```
npx vite --config lab/bewegung.vite.ts
node lab/bewegung.mjs "http://localhost:5307/?debug" skript.mjs bilder 1280 720
node lab/bewegung.mjs "http://localhost:5307/?debug&webgl" skript.mjs bilder 390 844 touch
```

Das Skript exportiert `default async ({page,context,shot,state,hold,run,key,tile,sheet})=>…`. `run(sekunden,bildrate)` spielt
weiter, `tile(text,ausschnitt)` sammelt Bilder, `sheet(name,spalten,breite)` legt sie als Übersicht ab.
Achtung: Auf der Handuhr hält die Automatik das Spiel für sehr schnell und steigt auf. Vorher
`document.querySelector('select').selectedIndex=3` setzen, dann bleibt die Stufe fest.

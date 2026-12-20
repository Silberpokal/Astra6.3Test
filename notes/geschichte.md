# geschichte – Übergabe

Stand: früh, Abschnitte 1–3 sind verbindlich. Der Rest wächst.

## 1. Wann Nami was bekommt

Reihenfolge der Bosse innerhalb eines Akts ist frei. Jede Fähigkeit ist die Antwort auf den Boss daneben.
Ohne die Fähigkeit schickt die Geschichte Nami zuerst ins Windhaus (Momo stellt sich quer).

| Akt | Wann | Bekommt | Woher | Antwort auf |
| --- | --- | --- | --- | --- |
| 1 | Start | Waffe 0 Fäuste | – | – |
| 1 | mitten im Überfall | Fähigkeit 0 Drachenruf | Momo, Szene im Überfall | Schatten halten nur gegen Licht nicht stand |
| 1 | nach dem Überfall | Waffe 1 Mondsichel | Ren, gehörte Akane | Orus Wurzeln |
| 1 | – | **Boss 0 Oru** | danach: Momo kann wieder fliegen | |
| 2 | Aufnahme im Windhaus | Waffe 3 Zwillingswind | Sora | – |
| 2 | vor Tarou | Fähigkeit 3 Doppelsprung | Windhaus | Tarous Erntewellen laufen über den Boden |
| 2 | vor Mizuchi | Fähigkeit 1 Nachbild | Windhaus | Mizuchi stößt aus dem Nebel, man weicht im letzten Moment aus |
| 2 | **Boss 5 Tarou** | Vertrauen des Hüters (+Leben) | Tarou | |
| 2 | **Boss 6 Mizuchi** | Waffe 7 Nebelketten | Mizuchi | |
| 3 | Aktbeginn | Fähigkeit 7 Blütensturm | Windhaus | Schatten kommen zu zwanzig |
| 3 | vor Yara | Fähigkeit 5 Luftwirbel | Windhaus | Yara kämpft in der Luft |
| 3 | vor Kaida | Fähigkeit 8 Erdenbrecher | Windhaus | Kaidas Panzer bricht nur unter Wucht |
| 3 | **Boss 1 Yara** | Waffe 5 Glutfächer | Yara | |
| 3 | **Boss 7 Kaida** | Waffe 6 Korallenspeer | Kaida | |
| 4 | vor Silu | Fähigkeit 2 Zweiter Atem | Windhaus | Silus Flut zehrt am Leben |
| 4 | vor Raiden | Fähigkeit 4 Windparade | Windhaus | Raidens Hammer gibt man zurück |
| 4 | vor Vael | Fähigkeit 10 Sturmschritt | Windhaus | Vael ist schneller als jeder Schritt |
| 4 | **Boss 2 Silu** | Vertrauen des Hüters (+Leben) | Silu | |
| 4 | **Boss 8 Raiden** | Waffe 2 Donnerstab | Raiden | |
| 4 | **Boss 3 Vael** | Waffe 8 Sternenbogen | Vael | |
| 5 | vor Kagerou | Fähigkeit 9 Zeitfaden | Windhaus | Man sieht ihre Klinge sonst nicht |
| 5 | **Boss 9 Kagerou** | Waffe 9 Schattenodachi | Akane | |
| 6 | vor Iri | Waffe 4 Himmelsklinge | Ren schmiedet sie aus Akanes Klinge | – |
| 6 | vor Iri | Fähigkeit 6 Drachenlanze | Windhaus, **Akane lehrt**, nicht Sora | Iris Auge liegt hinter Sternringen |
| 6 | **Boss 4 Iri**, Beginn der letzten Phase | Fähigkeit 11 Herz des Windes | Szene/Zuruf im Kampf | das Ende |

Der Drachenruf und das Herz des Windes kommen **nicht** aus dem Windhaus. Alle anderen zehn schon.
`power` `vigor` `focus` (0–10) steigen nur im Windhaus (freies Training zwischen den Bossen).

## 2. Ablauf an den Nahtstellen

- **Windhaus:** Sora steht vor dem Haus. Ansprechen → kurze Szene mit dem Grund → `emit('ask:training',{id})`.
  Beim Abbruch einfach `mode='free'`; das Ziel bleibt stehen. Nach `skill:learned` speichert geschichte und Sora sagt einen Satz.
- **Boss:** Nami betritt die Arena (24 m um die Mitte) → Szene davor → `emit('ask:boss',{index})`. Auftritt, Kampf, Ende von bosse-a.
  `boss:end` mit `victory` → Szene danach mit Erinnerung, Belohnung, Speichern. `defeat` → kurze Szene, Nami steht am Arenarand
  (30 m Süd), Leben voll. `retreat` → nur ein Satz.
- Nach `boss:end` bitte Arena sofort freigeben und `stage.mode='free'` setzen, ich übernehme im selben Bild.
- **Wind als Anzeige der Geschichte:** Wo der Hüter noch rast, steht die Luft. Nach dem Sieg weht es dort wieder.

## 3. Figuren (für windhaus, bosse-b, bauwerke)

`src/story/cast.ts` liefert bewegliche Figuren im Stil von Nami: `figure('yuna'|'ren'|'sora'|'akane'|'kagerou'|…)`.
Wer Sora, Akane oder Kagerou braucht, nimmt sie bitte von dort, dann sehen sie überall gleich aus.
Geschichte stellt Yuna und Ren ins Dorf und Sora **vor** das Windhaus (blendet sie aus, solange `stage.mode==='training'`).

- **Yuna** 60, weißer Dutt mit Goldnadel, dunkelrotes Gewand, Brieftasche.
- **Ren** 24, rotes Stirnband, Lederschürze, Hammer am Gürtel, Schultern immer oben.
- **Sora** 45, dunkelblauer Hakama, kurzer grauer Zopf, Narbe über dem linken Auge, Holzschwert.
- **Akane** 44, Namis Gesicht, offenes schwarzes Haar mit weißer Strähne, verblichenes rotes Halstuch wie Nami.
- **Kagerou** = Akane unter schwarzviolettem Umhang, weiße Fuchsmaske mit rotem Strich, Odachi auf dem Rücken. Wirft keinen Schatten.

## 4. Wünsche

- **Projektleitung, `main.ts`:** `storyline(scene,camera,hero,story,battle,enemies)` – `enemies` aus `foes()` als sechsten Wert.
- **bewegung, `player.ts`:**
  1. `stage.shot`: neues Objekt = neue Einstellung (Überblendung in `blend` s, 0 = Schnitt). Dasselbe Objekt, das ich jedes Bild
     verändere = Kamerafahrt, also **nicht** neu überblenden. `null` = weich zurück zur Spielkamera.
  2. `hero.direct(goal:{x,z,speed}|null,face?:number)`: Nami läuft in Szenen (`mode` `cinematic`/`dialogue`) selbst zum Punkt und
     dreht sich danach zu `face` (gleiche Zählung wie `input.view.yaw`, 0 = Norden/−Z).
  3. `hero.wings:boolean` (Standard true): `false` sperrt das Aufsteigen. Im Prolog verliert Momo den Wind, erst Oru gibt ihn zurück.
     `hero.fly(on:boolean)`: Auf- und Absteigen aus der Geschichte heraus.
  4. `hero.momo:{mood:'calm'|'joy'|'fear'|'weak'|'roar'|'sad'}`: Momo antwortet mit dem Körper.
- **himmel, `weather.ts`:** `export const breeze=uniform(1)`; `windAt` und was sonst weht damit malnehmen. 0 = Windstille. Ich setze den Wert.
- **bauwerke, `village.ts`:** Yuna, Ren und Sora (die ersten drei Bewohner) bitte nicht mehr zeichnen, sie kommen als Figuren von mir.
  `villagers` als Positionen behalten.

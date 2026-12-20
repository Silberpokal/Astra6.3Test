# windhaus – Training

Stand: in Arbeit. Alle Maße relativ zu `dojoSite` (+x Osten, +z Süden), Meter.

## Platzaufteilung (Bitte an „bauwerke“ und „gelaende“)

Die Sonne steht im Norden, das Dorf liegt im Nordwesten. Deshalb: Halle im Süden, nach Norden offen,
Hof davor, Tor im Nordwesten.

| Fläche | x | z | wer |
| --- | --- | --- | --- |
| Halle, Boden eben, Nordseite offen, lichte Höhe ab 4 m | −7,5 … 7,5 | 2 … 10,5 | bauwerke |
| Rückwand innen frei, Platz für meine Tafeln 6 × 2 m, Mitte (0, 2,2 m hoch, z = Rückwand) | −3 … 3 | Rückwand | Wand bauwerke, Tafeln windhaus |
| Schlagpfosten | −5 | 6,5 | windhaus |
| Drehende Holzpuppe | 0 | 6,5 | windhaus |
| Hebesteine | 5 | 6,5 | windhaus |
| Übungskreis, Radius 3,6 | −1,5 | −4 | windhaus |
| Becken, Balancepfähle, Felsen und Wasserfall | 5 … 12 | −8 … 0 | windhaus |
| Schwertbahn mit Bambus | −11 … −8 | −5 … 3 | windhaus |
| Sprungpfosten am Nordrand bis auf den Wasserfallfelsen | −2 … 11 | −11 … −7 | windhaus |

In den Windhaus-Flächen bitte nichts Festes bauen; der Boden soll dort eben sein (±5 cm). Geräte, Wasser,
Felsen, Bambus, Pfosten und Sora baue ich selbst, samt Kollision.

## Was ich von „bewegung“ brauche (`stage.mode==='training'`)

- Ich setze `hero.position` jeden Schritt selbst. Dann keine Schwerkraft, keine Eingabe, kein Schieben.
- Blickrichtung: `hero.face(yaw)`; 0 = nach −z, wie `direction` in `player.ts`.
- `stage.pose`: `beat` läuft 0..1 je Zyklus. `punch` und `kick`: 0..0,5 rechts, 0,5..1 links, Treffer bei 0,25 und 0,75.
  `swing`: Ausholen bis 0,45, Schnitt 0,45..0,6, Auslauf. `squat`: 0 = steht mit Last auf Brusthöhe, 0,5 = ganz unten.
  `balance`: Standbein rechts, `beat` 0..1 = Neigung ganz links bis ganz rechts (0,5 = im Lot).
  `pull`: 0 = greifen, 1 = ganz hochgezogen. `block`: 0..0,5 rechts, 0,5..1 links. `fall`: 0 = stolpern, 1 = liegt.
- Kamera: `stage.shot` gilt ab dem Frame, in dem es gesetzt ist; ich verändere `eye`, `look` und `fov` jeden Frame.

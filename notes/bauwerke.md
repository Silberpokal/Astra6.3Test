# Bauwerke (Port 5303)

Stand: in Arbeit. Die Abschnitte „Dörfer“ und „Windhaus“ sind fest und dürfen schon benutzt werden.

## Dörfer (`src/hamlets.ts`)

Zehn Einträge, einer je Biom. Die ersten vier haben Position und `kind` behalten. Neu an jedem Eintrag:

- `style`: Bauweise (`mill silk bell tea forge star reed coral storm lantern`)
- `biome`: Index in `regions`
- `radius`: ebener Baugrund in Metern (38 oder 40)

`kind` bleibt auf `mill silk bell tea`, damit `messages[place.kind]` in `journal.ts` nicht bricht.
Für eigene Texte je Dorf bitte `style` nehmen.

Wunsch an **gelaende**:
1. Um jedes Dorf bis `radius` eben (höchstens 0,5 m Unterschied), danach über etwa 30 m ins Gelände überblenden.
2. `biome(x,z)` soll im Umkreis von etwa 120 m um ein Dorf `hamlet.biome` liefern. Wichtig für
   Mondweberei (Salzmeer), Siebenstern, Lichterschilf, Perlengrund, Sturmhorst und Tausendlicht:
   Dort liegt das Biom bisher auf anderen Werten.
3. Der Mittelpunkt ist die Ankunft bei der Schnellreise, dort steht nichts.

## Windhaus (`dojoSite`, x 36, z 76)

Maße in Weltkoordinaten. `src/landmarks/windhaus.ts` exportiert sie als `windhausPlan`, dazu
`hallFloor()` für die Höhe des Holzbodens.

| Teil | x | z | Höhe |
| --- | --- | --- | --- |
| Platz (eben, von gelaende) | 23…49 | 63…89 | `ground(36,76)` = h |
| Tor, Eingang von Norden | 36 (Durchgang 3,4 m) | 63,6 | h |
| Hof, offen | 29…43 | 64,5…72 | h |
| Stufen | 33,2…38,8 | 72…73,2 | h bis h+0,5 |
| Veranda | 29…43 | 73,2…75 | h+0,5 |
| Halle innen | 29,6…42,4 (12,8 m) | 75,2…84,6 (9,4 m) | Boden h+0,5, Balken h+4,9, First h+8 |
| Türöffnung zum Hof, immer offen | 32,8…39,2 | 75,1 | 3,2 m hoch |
| Übungsfläche (Matten, frei) | 32…40 | 77…83 | h+0,52 |

**Gebaut und im Spiel.** `import { windhausPlan, hallFloor } from './landmarks/windhaus'`. `windhausPlan` enthält alle Flächen
(`gate court steps veranda hall door mat boards east west`) in Weltkoordinaten.

- Für windhaus frei gehalten: Streifen Osten x 44…49 und Westen x 23…28, beide z 64…88. Aus dem Hof führen Öffnungen
  in der Mauer dorthin (z 67,1…69,9).
- Zwei freie Tafelplätze an der Südwand, Mitte x 32,1 und x 39,9, je 3,6 m breit, z 84,45 (`windhausPlan.boards`).
- Belegt sind im Hof nur die vorderen Ecken (Kiefer, Wasserbecken) und zwei Steinlaternen bei x 33,1 und 38,9, z 64,5;
  auf der Veranda die Trommel (x 30, z 74,1) und ein Teetisch (x 42,1, z 74,1).
- Waffenwand: Westwand (x 29,7, z 77…83). Altar mit Windrolle: Südwand, Mitte (z 84,5).
- Frei für Geräte und Puppen: Übungsfläche, Streifen vor der Ostwand (x 40,6…42,2, z 76…84) und der ganze Hof.
- Der Weg vom Dorf sollte bei x 36, z 62 ankommen (Wunsch an gelaende).

## Dörfer angeschlossen, Stand 22.12.2026

- `hamletBuildings.ts` baute bisher alle zehn Dörfer in vier alten Stilen. Jetzt baut es nur die ersten `early` = 4. Die anderen sechs
  (Funkenhall, Siebenstern, Lichterschilf, Perlengrund, Sturmhorst, Tausendlicht) kommen aus `landmarks/towns-*.ts`.
- `landmarks/towns.ts` enthält auch neue Fassungen der ersten vier. `early=0` würde sie einschalten (ungetestet; der Teedampf in `village.ts` hängt am alten Platz).
- Bau ab 420 m in Häppchen, Freigabe ab 560 m samt Kollision. `kit.erect` ist die Fassung in Schritten, `kit.raise` baut weiter sofort.
- Geprüft: alle sechs bauen ohne Fehler und geben jede Kollision frei; Perlengrund auch über den echten Weg.
- Offen: Einzelne Häppchen überschreiten 4 ms (gemessen bis 84 ms in Lichterschilf, 131 ms beim ersten Dorf überhaupt). Dort weitere `yield` setzen.
- Offen: In Perlengrund und Sturmhorst liegt die Mitte des nächsten Kollisionskörpers 5,8 bis 5,9 m vom Zentrum, also knapp unter 6 m.
- Offen: `built.people` (Bewohner der neuen Dörfer) nutzt noch niemand; `village.ts` stellt weiter seine eigenen Leute auf.
- Nicht im Bild angesehen.

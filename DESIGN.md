# Kazehana – Der letzte Windbrief

Ein begehbares Frühlingsbild in türkis, Jadegrün, Zinnober und Apricot. Vom
Blütenpass aus rahmen dunkle Äste, rosa Kronen und ein rotes Tor den Blick
über einen Bergsee. Auf der anderen Seite wächst eine gestaffelte Tempelburg
aus den Klippen. Hinter ihr lösen sich schneebedeckte Gipfel im Morgenlicht
auf. Die Silhouette der Burg und ein goldener Wegweiser führen durch das Tal.

Die junge Botin Nami trägt einen breiten Reisehut, einen indigoblauen
Mantel und zwei flatternde, rote Schalbänder. Ihr Gefährte Momo ist ein
kleiner, jadefarbener Wolkendrache mit goldenen Hörnchen und großen Ohren.
Ein Ruf lässt ihn unter ihr aufsteigen; zur Landung gleitet er sanft hinab.
Vögel, Schmetterlinge und aufgewirbelte Blüten machen Bewegung sichtbar.

In der Windpost wartet seit siebzehn Jahren ein Brief. Der Empfänger ist
Momo, die Anschrift ändert sich im Wind. Die drei Glocken machen die Tinte
sichtbar. Vier Hüter bewachen die Straße zum Sternenfall. Ihre Erinnerungen
erklären, was mit der Drachenpost geschah. Zuletzt entscheidet Nami, welchen
Heimweg sie auf die Rückseite zeichnet.

Der vorhandene Pass und die eigenen GLB-Figuren bleiben. Der PC bekommt
eine neue Spielschleife, Rapier, gestaffelte Vegetation, gerichtete Schatten
und einen TSL-Bildaufbau vom atmosphärischen Himmel bis zur Farbkorrektur.
Ziel: 60 Hz bei 1920 × 1200 auf dem hier erkannten Apple M3 Pro (14 GPU-Kerne).
Auf anderen Rechnern zählen gemessene Framezeiten statt Modellnamen.

1. Spielbarer Pass: Landschaft, Architektur, Figuren, Kamera, Steuerung und Physik.
2. Lebendige Welt: Wind, Wasser, Tiere, Glocken, Licht und visuelle Iteration.
3. PC-Abstimmung und Veröffentlichung: vier Profile, Diagnose, Tests und Pages.
4. Alpenglühen: schroffe Grate über Wolkenbänken, eine gemeinsame Sonne für
   Gegenlicht und Schatten, ein spiegelnder See mit bewegten Lichtbahnen.
5. Leben im Wind: Materialdetails und Bauteile bis an die Traufen, Blüten
   statt Flächen, Böen, nachlaufende Stoffe und gewichtete Flugbewegungen.
6. Goldtal: Vom rosa Pass öffnet sich im Osten ein langes goldgelbes
   Hochtal. Ahornkronen verlieren beim Durchfliegen rote Blätter. Am Nordufer
   geht das warme Streiflicht in blaue Gischt über. Oberhalb der Wolkenschicht
   öffnet sich der Blick auf die angrenzenden Regionen.
7. Windpost: Aus dem Pass wird ein Heimatdorf. Die Botin startet mit Momo
   und ihren Fäusten. Erkundung, Windstaffel, Schmiede und Windschule bereiten
   auf fünf Hüter vor. Zwei Epiloge und freier Flug nach der Zustellung.
8. Sternschluss: Vier Außenstellen der Windpost, vier meisterbare Stile und
   Übungen im Takt von Namis Bewegungen. Die Hüter zeigen ihre Absichten
   mit unterschiedlichen Gesten. Wind bewegt nicht nur die Baumkronen,
   sondern auch die kleinen Pflanzen zu Namis Füßen.

## Spielen

Node.js 22.12+ oder 24: nach einem frischen Klon `npm ci`, dann `npm run dev`.
Die ausgegebene localhost-Adresse in Chrome oder Edge öffnen. Die Modelle
liegen fertig im Projekt; Blender und externe Asset-Dienste sind nicht nötig.

- WASD bewegt Nami relativ zur Kamera, Shift beschleunigt. Mit gedrückter
  Maustaste ziehen oder zum Mausfang klicken (Esc löst ihn). Alternativ Pfeiltasten.
- F ruft Momo, setzt zur Landung an oder bricht sie ab. Leertaste steigt,
  C sinkt. Im Tiefflug beträgt das schnelle Tempo 24 m/s, über den Wolken
  bis zu 55 m/s. V schaltet Vollbild um, R bringt beide zur Windpost zurück.
- Standard-Gamepad: Sticks für Bewegung und Kamera, A für Momo, RT/LT für
  Höhe, RB für Tempo. Auf Touchscreens links steuern (am Rand beschleunigen),
  rechts die Kamera ziehen.
- E spricht am Boden mit der nächsten Person oder öffnet eine Herausforderung.
  Bei Yuna anfangen. Drei Glocken durch Annäherung aktivieren: Brücke, Burghof,
  Spitze des Ostturms. Zurück zu Yuna, Brief entziffern und bei Ren schmieden.
  Bei Sora die Folgen üben oder für Münzen und Erz durch sieben Ringe
  fliegen. Wer den Kurs nicht schafft, kann ihn wiederholen.
- M pausiert und öffnet das Reisebuch. Dort Wegpunkte auswählen, unter
  „Ausrüstung“ den Stil wechseln, Erinnerungen lesen oder zu entdeckten
  Schreinen und gestempelten Dorfplätzen reisen. Das
  Kartenblatt zeigt die Kampagnenregion, keine Begrenzung der Welt.
- J schlägt, K führt einen schweren Angriff aus (bei Mausfang auch linke bzw.
  rechte Maustaste). Leertaste am Boden: Rolle in Bewegungsrichtung. Q nach
  der ersten Lektion: Drachenruf. H trinkt Pflaumentee aus Yunas Laden.
  Controller: X/Y Angriff, B Rolle, LB Ruf, Start Interaktion, Zurück Reisebuch,
  linker Stick-Klick Tee. Menüs per Maus, Tastatur oder Touch bedienen.
- Im Kampf folgt die Kamera dem Hüter. Rote Flächen markieren seine nächste
  Attacke. Der Balken unter dem Namen zeigt die Vorbereitungszeit. Zwei
  Sekunden außerhalb des goldenen Rings oder R brechen den Kampf ab.
  Mooshain, Glutkessel, Salzkathedrale und Frostorgel lassen sich in beliebiger
  Reihenfolge abschließen. Danach Sternenfall und Rückkehr zu Yuna.
- Der Browser speichert Missionen, Entdeckungen, Inventar, Ausrüstung,
  Training, Meisterschaften, Poststempel und Epilog lokal pro Origin. Ältere
  Windbrief-Spielstände starten ohne Stempel und Meisterschaften.
  Beim Laden beginnt Nami wieder im Dorf,
  nicht mitten im Kampf. Ohne verfügbaren Speicher gilt die laufende Sitzung.
  Nach dem Epilog lassen sich die Duelle ohne neue Belohnung wiederholen.
- Goldtal: Vom Pass aus nach rechts über die Kirschbäume fliegen, dann dem
  Weg durch die goldenen Wiesen nach Norden folgen. In Kronenhöhe weicht
  das Laub zurück und löst sich in der Luftströmung hinter Momo.
- Jadeschlucht: Über den See rechts an der Burg vorbei dem Fluss und den
  Laternen folgen. Für das Gipfelpanorama über 77 Meter steigen.

## Schmiede und Windschule

Die Glocken geben zusammen 3 Erz und 30 Münzen. Sobald Yuna den Brief
entziffert hat, schmiedet Ren daraus die **Mondsichel** (3 Erz, 20 Münzen).
Nach einer Stimme gibt es den **Donnerstab** (4 Erz, 40 Münzen), nach drei
Stimmen den **Zwillingswind** (6 Erz, 65 Münzen). Neue Stücke werden direkt
ausgerüstet. Die vier Dorfposten A–D im Reisebuch sind Ährenwind,
Mondweberei, Reifklang und Teeblüte. Auf dem Platz landen und mit E den
Poststempel holen: pro Dorf einmal 2 Erz, 15 Münzen und Schnellreise.
Die Segelmühle, das Mondtor mit seinen Laternen, die schwingende Glocke
und der Teepavillon weisen von oben den Weg. An jeder Außenstelle leben
sieben Bewohner. Nach einem Sieg fliegt die Stimme des Hüters zu Nami;
die Belohnung ist bereits vor der Erinnerung gesichert.

Bei Sora die nächste Eingabe machen, wenn das Zeichen gold leuchtet.
Eine Pause oder eine falsche Eingabe setzt die Folge zurück. E, Abflug
oder Verlassen des Platzes beendet die Übung ohne Kosten. Die Lektionen
bauen aufeinander auf. Bezahlt wird erst nach der vollständigen Folge:

| Lektion | Folge | Voraussetzung | Wirkung |
| --- | --- | --- | --- |
| Drachenruf | J J J | kostenlos | Q ruft Momo |
| Nachbild | Rolle K | 1 Stimme, 30 Münzen | Perfekte Rolle gibt Kraft und verstärkt den nächsten Treffer |
| Zweiter Atem | J K Q | 2 Stimmen, 55 Münzen | Der Ruf heilt 18 Leben |

Nach dem Drachenruf kann Nami **für jeden ausgerüsteten Stil** die
Meisterprüfung J J J K ablegen. Der goldene Sternschluss verstärkt den
letzten Treffer und gibt bei den Fäusten 40 Kraft, bei der Mondsichel
12 Leben, unterbricht mit dem Donnerstab auch spät angesetzte Zauber oder
setzt mit Zwillingswind die Wartezeit des Drachenrufs zurück.

## Grafik und Prüfung

Das Regler-Symbol wechselt zwischen Automatik und vier festen Stufen.
Automatik beginnt bei WebGPU mit Ultra und bei WebGL 2 mit Mittel. Nach
zwei Messfenstern unter 55 FPS senkt sie das Profil. Ultra begrenzt die
Zeichenfläche auf 2,304 Megapixel, mit 2048er Schattenkarte, SSAO,
volumetrischen Sonnenstrahlen und FXAA. Die Spiegelkamera zeichnet je
nach Profil mit 20–40 % der Kantenlänge und lässt kleine Blüten und
Grashalme aus. Wasser, Schatten, Gegenlicht und Bergflanken beziehen
sich auf dieselbe Sonnenrichtung. Der 384 × 384 Meter große Kern geht in
nachgeladene 128-Meter-Kacheln mit 4/8/16-Meter-Raster über. Aktive Nahkacheln
und Rapier teilen ihre Dreiecke. Smaragdwald, Aschengrat, Salzmeer, Reifgebirge,
Sternensteppe und Sonnenweiden entstehen deterministisch ohne horizontale
Spielgrenze. Die Sichtweite bleibt begrenzt; bei großen Positionssprüngen
werden die nahen Kacheln synchron erzeugt. Zwischen 54 und 77 Metern integriert
der Shader die Wolkendichte bis zur sichtbaren Oberfläche in zwölf Schritten.
WebGL 2 behält die TSL-Materialien, Wolken,
Schatten, Bloom und Farbkorrektur, verzichtet aber auf SSAO und Lichtstrahlen.
Die fernen Schneegipfel entstehen aus einer lokal berechneten Himmelskarte.
Zehn Pflanzenformen folgen Wind und Bewegung in einem Raster um Nami.
Beim Höhenflug wird dieser Nahbewuchs ausgeblendet.
`?debug` öffnet die Diagnose, `?webgl&debug` erzwingt den zweiten Grafikpfad.

`npm run typecheck`, `npm run build`, danach `npm test`. Der Test startet
den Build unter einem Unterpfad und prüft Bewegung, Tierreaktion, Flug,
Landung, Kamerazug, Bildinhalt und Qualitätswechsel mit Playwright. Er
vergleicht Ausschnitte von Wiese und Wasser bei ruhender Kamera. Mit WebGPU
prüft er zusätzlich den Laubwirbel und einen Flug über 103 Meter Höhe. Der
Kampagnentest verkürzt Reisewege über die Diagnose, prüft Brief, Glocken,
Laden, Schmiede, Abbruch und Abschluss von Übungen, Meisterprüfung,
Zugangssperre, erstes Duell, Spielstandmigration, Poststempel, Schnellreise und einen
Flug über eine Kachelgrenze 36 km vom Pass entfernt. Fehlt
Chromium, einmal `npx playwright install chromium --only-shell` ausführen.

Referenz des kurzen Flugtests im Browser: Chromium headless, Metal auf Apple
M3 Pro, 1920 × 1200, WebGPU Ultra und WebGL 2 Mittel (intern 1431 × 894).
Die Messung dauert drei Sekunden im Starttal, nicht einen ganzen Bosskampf.
Die 36,3-km-Strecke wurde separat durch Positionsschritte simuliert, nicht
elf Minuten in Echtzeit geflogen. Touch wurde im Browser simuliert, ein
physischer Controller wurde nicht geprüft.

## GitHub Pages

Das Repository mit GitHub verbinden, unter **Settings → Pages → Source**
„GitHub Actions“ wählen und `main` pushen. Der Workflow prüft die Typen,
baut mit Vite und veröffentlicht `dist`. Ein erneuter Lauf ist auch über
„Run workflow“ möglich.

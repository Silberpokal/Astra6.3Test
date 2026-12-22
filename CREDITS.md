# Kazehana – Herkunft

- Nami und Momo sind eigene, parametrisch modellierte Figuren aus dem vorhandenen
  Projekt. `npm run models` erzeugt `public/companions.glb` mit glTF Transform (MIT)
  und Meshoptimizer (MIT), inklusive Gelenkhierarchie und EXT_meshopt_compression.
  Die Bewegungen entstehen zur Laufzeit, inklusive Augen, Drachenohren,
  Pfoten, verformter Flügelmembran und Schalbänder.
- Momos Körper mit Skelett, Flughaut und Wolkenflaum entsteht beim Start vollständig im Code (`src/momo.ts`).
- Gelände, Berge, Architektur, Pflanzen, Himmel, Wasser, Tiere und Blütensiegel sind
  eigene Geometrie, Shader und Vektorgrafik. Keine extern geladenen Assets.
- Das periodische Höhen- und Strömungsfeld für die Materialshader entsteht
  lokal in `src/weather.ts` aus sieben Oktaven und ihren Ableitungen. Die
  Spiegelung rendert Three.js aus der eigenen Spielwelt.
- Bäume, Felsen und Bodenpflanzen entstehen im Code (`src/trees/`). Blätter, Nadeln
  und Blüten malt `src/trees/leaves.ts` beim Start in lokale Canvas-Texturen.
- Die bereitgestellte Videoreferenz diente zur lokalen Analyse von Bildaufbau,
  Farben und Bewegung. Weder Einzelbilder noch Video, Audio oder fremde
  Spielmodelle sind Teil des Builds.
- Dorfbevölkerung, regionale Pflanzen und Kristalle,
  Arenaarchitektur, die fünf Hüter und Namis Ausrüstung sind eigene,
  parametrisch erzeugte Formen. Ihre Bewegung, die Kampfmarkierungen,
  Polarlichter und Flugringe entstehen zur Laufzeit. Das Reisebuch zeichnet
  die Karte lokal aus Biomen und Höhenfeld. Handlung und Dialoge sind original.
- Die elementaren Kampfspuren in `src/resonance.ts` bestehen aus selbst
  berechneten Kurven mit blickabhängiger Breite und instanzierten Kristallen.
- Die vier Stilsiegel der Schmiede sind eigene SVG-Pfade in `index.html`.
  Bewegungsfolgen, Leuchtspuren, Meistergesten und die Reaktionen der Hüter
  werden aus der Spielzeit und den jeweiligen Aktionsphasen berechnet.
- Die vier Außenstellen und Bewohner in `src/hamletBuildings.ts` und
  `src/village.ts`, die Pflanzen in `src/flora.ts` und die alpine Himmelskarte
  in `src/sky.ts` werden prozedural vor Ort erzeugt. Es werden keine
  externen Texturen oder Bewegungsdaten geladen.
- Die 14 Kreaturen samt Geräuschen und Effekten (`src/foes/`), die zehn Waffenmodelle
  (`src/armory.ts`) und Namis Posen (`src/poses.ts`) entstehen vollständig im Code,
  ohne fremde Vorlagen.
- Alle 29 Tierarten (`src/fauna/`) sind eigene, im Code geformte Körper mit eigenem Skelett. Gangarten,
  Streicheln und Schlachten, Messer, Bluttropfen und Lachen (`src/fauna/touch.ts`) entstehen zur Laufzeit,
  ohne fremde Modelle, Bewegungsdaten oder Texturen.
- Alle Klänge werden mit der Web Audio API gerechnet: Raum und Mischung in `src/acoustics.ts`; Tritte, Kampf,
  Flug, Umgebung, Tierstimmen und Oberfläche in `src/soundscape.ts`; Musik, Wind und Szenen in `src/chimes.ts`;
  Kreaturen in `src/foes/voice.ts`, Windhaus in `src/dojo/sound.ts`. Keine Aufnahmen.
- Clawd, das Maskottchen von Claude Code, gehört als Figur zu Anthropic. Das Spiel ist eine Fan-Hommage und kein
  offizielles Produkt. Modell, Bewegungen, Zeichen, Stimme und Laden (`src/clawd/`) sind selbst im Code erzeugt,
  ohne fremde Dateien.
- Three.js mit GLTFLoader und TSL (MIT), Rapier (Apache-2.0), lil-gui (MIT). Die Oberfläche
  nutzt lokale Systemschriften.

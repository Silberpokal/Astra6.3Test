# Pflanzen

Stand 20.12.2026. Den letzten Teil (Startplatz) hat die Projektleitung gebaut.

- `src/trees.ts`: `forest(biom)` liefert die Arten der zehn Biome, `homely()` die Bäume des Startplatzes.
- `src/trees/`: Baukasten (`kit`, `habits`, `leaves`, `surface`), je Biom eine Datei, `heimat.ts` für den Startplatz,
  `kraut.ts` für Gräser und Bodenpflanzen. Jede Art hat eine feine und eine einfache Fassung aus derselben Beschreibung.
- `src/flora.ts`: Unterwuchs je Biom. In Schnee und Salz wachsen keine grünen Büschel und Gänseblümchen mehr.
- `src/garden.ts`: Standorte am Startplatz sind die alten. Ahorne stehen nicht mehr auf Wegen und am Windhaus.
  `garden()` gibt zusätzlich `update(position)` zurück: verteilt die Bäume auf nah (fein, mit Schatten) und fern (einfach).
- `src/veil.ts`: Was zwischen Kamera und Nami steht, löst sich weich auf.

## Geprüft

Typen, Bau, Start auf WebGPU und WebGL 2 ohne Meldungen. Startplatz bei fester Stufe „Hoch“, 1280 × 720, WebGPU, ein PC:
39 ms je Bild, vorher 55 ms.

## Offen

- Handy und kleine Stufen nicht gemessen.
- Felsbögen in der Korallenschlucht fehlen noch (Gelände).

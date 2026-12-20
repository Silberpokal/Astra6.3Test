# Projektregeln

- Auf Deutsch kommunizieren. Ziel, Geschichte, Dateibesitz und Schnittstellen stehen in PLAN.md;
  die ursprüngliche Bildidee in DESIGN.md. Bei Widerspruch gilt PLAN.md.
- TypeScript strikt halten. Weltkoordinaten in Metern, Y nach oben, Zeit in Sekunden.
- Höhe und Kollisionen aus denselben Daten ableiten. Bewegung unabhängig von der Bildrate.
- WebGPU und WebGL 2 (`?webgl`) zusammen pflegen. Keine Pflichtabhängigkeit von externen Diensten.
- Instanzen, gemeinsame Ressourcen und begrenzte Auflösung vor teuren Effekten bevorzugen.
- Nur eigene oder lizenzierte Assets; Herkunft und Erzeugung in CREDITS.md dokumentieren.
- Desktop zuerst: Maus, Tastatur, Vollbild und skalierbare Fenster. Querformat,
  Safe Areas und Touch mitprüfen. Relative URLs für GitHub Pages.
- Auf Handy und PC flüssig spielbar; 60 FPS sind kein Muss. Auflösung und Effektkosten gemeinsam budgetieren. Bei
  Messungen Backend, Gerät, Fenstergröße und Qualitätsstufe notieren.
- Vor jedem Meilenstein-Commit `npm run typecheck` und `npm run build` ausführen.
  Bildänderungen im Browser prüfen; echte Gerätemessungen von Simulationen unterscheiden.

# Stand 22.12.2026

## Standbilder (behoben)

Ursache: WebGPU baute jeden neuen Shader in dem Bild, in dem er zuerst gebraucht wurde. Beim Betreten einer Arena waren es 21 auf
einmal. Jetzt entstehen alle im Hintergrund (`src/gentle.ts`), ein Körper erscheint, wenn seiner fertig ist.

- `shaders.ready` / `shaders.pending`: ist alles Sichtbare gebaut?
- Bosse: Das Modell entsteht hinter einer Schwarzblende (`act==='warm'` in `bosses/index.ts`), der Auftritt beginnt erst, wenn alles steht.
- Stufenwechsel der Grafik: Der alte Bildaufbau läuft weiter, bis der neue fertig ist (`render` in `effects.ts`).
- Ein Fehler in einem Teil hält nicht mehr das ganze Spiel an (`guard` in `main.ts`), er steht einmal in der Konsole.

## Handlung

- `src/story.ts`: Stationen, Ziele, Belohnungen, Niederlage, Reisen, Musik. `Save.scene` ist die Nummer der Station.
- `src/story/scenes.ts`: alle Szenen. `src/story/folk.ts`: Gespräche in den Dörfern. `src/story/marks.ts`: Lichtsäulen und Splitter.
- Regie (`cinema.ts`) sucht selbst einen Platz mit freier Sicht.

## Momo und der Flug

- `src/momo.ts`: Körper, Skelett und Bewegung des Drachen. `update(dt,t,Flight)` bekommt Tempo, Neigung, Sturz und Flügelschlag aus `player.ts`.
- `src/player.ts`: `surge` (Shift), `trick()` (Rolle mit J oder K), `swoop` (Sturzflug), `ease` (ruhiges Gleiten).
- Nami kommt aus `tools/models.mjs` (`npm run models`), im GLB ist Momo nur noch ein leeres Gelenk.

## Kamera

- `look` in `src/controls.ts`: Blick ohne Anschlag. Über den Scheitel hinaus wechselt er auf die andere Seite, `roll` und `swing` klingen in `follow` ab.
- `follow` in `src/player.ts`: Die Richtung kommt allein aus der Maus, nur der Standort weicht Boden, Wänden und Gegnern aus.
- Einzelne riesige Maussprünge des Browsers werden verworfen, in Szenen und Menüs dreht die Maus nichts.

## Ausprobieren

- `?alles`: Übungsmodus. Karte (M) öffnen, einen Hüter anklicken, in der Arena E drücken. G ruft Kreaturen.
- `?debug`: Diagnose; `kazehana.plot.jump(station,won,skills,owned)` springt in der Handlung, `kazehana.guardians.begin(nummer)` startet einen Hüter.
- `node lab/boss.mjs <nummer> bild.png bogen`: Bilderbogen eines Hüters.

## Ungetestet

Schwierigkeit und Fluggefühl von Hand, Bildrate auf echter Grafikkarte, Handy, Gamepad, Klang.

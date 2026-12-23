# Stand 22.12.2026

## Standbilder (behoben)

Ursache: WebGPU baute jeden neuen Shader in dem Bild, in dem er zuerst gebraucht wurde. Beim Betreten einer Arena waren es 21 auf
einmal. Jetzt entstehen alle im Hintergrund (`src/gentle.ts`), ein Körper erscheint, wenn seiner fertig ist.

- `shaders.ready` / `shaders.pending`: ist alles Sichtbare gebaut?
- Bosse: Das Modell entsteht hinter einer Schwarzblende (`act==='warm'` in `bosses/index.ts`), der Auftritt beginnt erst, wenn alles steht.
- Stufenwechsel der Grafik: Der alte Bildaufbau läuft weiter, bis der neue fertig ist (`render` in `effects.ts`).
- Ein Fehler in einem Teil hält nicht mehr das ganze Spiel an (`guard` in `main.ts`), er steht einmal in der Konsole.

## Ladebildschirm (`src/loading/`, Einstieg `src/boot.ts`)

- `play.ts`: Vorspiel in 2D, läuft in einem eigenen Faden (`worker.ts`), deshalb ruckelt es nicht, während die Welt entsteht. Zehn Spiele, sechs Orte, nie zweimal derselbe Anfang.
- Fortschritt ist echt: `loading.step(k)` beim Aufbau in `main.ts`, danach fertige Shader. `reveal` zeichnet erst alles ringsum, schaut einmal im Kreis und öffnet dann.
- `lab/vorspiel.html?spiel=turm&ort=schnee&zeit=6&stand=.5` zeigt ein Standbild. Mit `?debug` läuft es im Spiel nur mit `&vorspiel`.

## Handlung

- `src/story.ts`: Stationen, Ziele, Belohnungen, Niederlage, Reisen, Musik. `Save.scene` ist die Nummer der Station.
- `src/story/scenes.ts`: alle Szenen. `src/story/folk.ts`: Gespräche in den Dörfern. `src/story/marks.ts`: Lichtsäulen und Splitter.
- Regie (`cinema.ts`) sucht selbst einen Platz mit freier Sicht.

## Momo und der Flug

- `src/momo.ts`: Körper, Skelett und Bewegung des Drachen. `update(dt,t,Flight)` bekommt Tempo, Neigung, Sturz und Flügelschlag aus `player.ts`.
- `src/player.ts`: `surge` (Shift), `trick()` (Rolle mit J oder K), `swoop` (Sturzflug), `ease` (ruhiges Gleiten).
- Nami kommt aus `tools/models.mjs` (`npm run models`), im GLB ist Momo nur noch ein leeres Gelenk.

## Nami und das Laufen

- Nami bleibt die ursprüngliche Figur, nur weicher geformt. Gestalt, Gelenke und Gewichte: `tools/models.mjs`, danach `npm run models`. Oberfläche und Mienen (Laufen, Kampf, Treffer, Flug, Streicheln): `src/nami.ts`. Rock, Umhang, Bänder, Haar: `src/cloth.ts`.
- `hero.hands` sitzt in der Faust (+Y entlang der Klinge), `hero.speaking` bewegt den Mund, `hero.steps` zählt Fußaufsätze.
- Posen `streicheln` und `schlachten` nehmen `high` (Griffhöhe über dem Boden).
- Die Kapsel schwebt kniehoch und hält nur Wände ab. Den Boden findet `survey` in `src/player.ts` mit Strahlen; wer etwas Begehbares baut, braucht dafür einen Körper.
- Dächer in Dorf und Burg haben seit heute Körper aus denselben Ziegeln, die man sieht (`src/architecture.ts`).

## Clawds (`src/clawd/`)

- `skin.ts` Form, Haut und gerechnete Augen, ein Vorrat für alle; `body.ts` Bewegung, Gefühle, Treffer; `mind.ts` Verhalten; `swarm.ts` Mini-Clawds mit Taketombo; `touch.ts` Begegnungen; `index.ts` wer wo lebt.
- Tasten nahe an einem Clawd: E streicheln oder trösten, H grüßen, N mitnehmen, G hochheben, dann hochwerfen, U Fangen, L tanzen. Schläge laufen über `battle.targets`, nur wenn kein echter Gegner nah ist.
- Vertrauen je Clawd in `kazehana.clawd.1`, getrennt vom Spielstand, im Übungsmodus nicht gespeichert.
- Laden: `site.ts` Ort, `shop.ts` Bau, Auslage (`wares`) und Gespräch (`chat`). Kauf und Fähigkeiten fehlen absichtlich.
- `lab/clawd.html` zeigt nur das Modell (`?nah`, `?webgl`).

## Kamera

- `look` in `src/controls.ts`: rundum frei, nach oben 60 Grad, nach unten 77 Grad. Das Bild kippt nie.
- `follow` in `src/player.ts`: Die Kamera kreist um die Figur. Beim Blick nach oben sinkt sie und rutscht am Boden heran, die Figur bleibt immer im Bild.
- Einzelne riesige Maussprünge des Browsers werden verworfen, in Szenen und Menüs dreht die Maus nichts.

## Ausprobieren

- `?alles`: Übungsmodus. Karte (M) öffnen, einen Hüter anklicken, in der Arena E drücken. G ruft Kreaturen.
- `?debug`: Diagnose; `kazehana.plot.jump(station,won,skills,owned)` springt in der Handlung, `kazehana.guardians.begin(nummer)` startet einen Hüter.
- `node lab/boss.mjs <nummer> bild.png bogen`: Bilderbogen eines Hüters.

## Ungetestet

Schwierigkeit und Fluggefühl von Hand, Bildrate auf echter Grafikkarte, Handy, Gamepad, Klang.

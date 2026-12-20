# bosse-a – Übergabe

**Rahmen steht.** Geprüft mit einem Probe-Boss auf WebGPU und `?webgl`: Auftritt, Kampf, Phasenwechsel, Ende, alle Flächen.
Meine fünf Bosse sind in Arbeit (Stand unten).

## 1. So entsteht ein Boss (für bosse-b)

Datei `src/bosses/<name>.ts` mit `export const create:BossFactory`. **Nichts eintragen:** `index.ts` findet
`silu vael iri raiden kagerou` von selbst, sobald die Datei liegt. Solange sie fehlt, läuft der alte Kampf.

```ts
export const create:BossFactory=c=>{
  Object.assign(c.view,{max:900,hp:900,phases:3})
  return {name:c.view.name,position,radius:3,height:12,
    get alive(){return c.view.hp>0},            // false → Rahmen ruft outro
    get broken(){return c.view.poise<=0},       // K wird zum Todesstoß
    hit(blow){…}, intro(t,dt){…}, fight(dt,t){…}, turn(phase,t,dt){…}, outro(t,dt){…}, dispose(){…}}
}
```

Was der Rahmen tut, der Boss also **nicht**:
- `stage.mode`, `stage.boss`, An- und Abmelden in `battle.targets`, `boss:start` `boss:phase` `boss:end`, Niederlage, Rückzug.
- Filmbalken, „Überspringen“ (Leertaste, Enter, Tippen, Gamepad A), Aufräumen von `stage.shot`, `slow`, `mood`.
- Nami steht im Auftritt 10 bis 34 m von der Mitte, meist im Süden (+z).

Was der Boss tut:
- `c.view` füllen: `hp max phase phases cast charge`. **`poise` ist 1 = fest bis 0 = gebrochen**, `charge` 0…1.
- `c.view.phase` erhöhen → `boss:phase` und, falls vorhanden, `turn()`. Solange ist er unverwundbar und alle Flächen sind weg.
- In `intro`/`turn`/`outro` ein `stage.shot`-Objekt setzen und für Kamerafahrten **dasselbe** Objekt verändern; neues Objekt = Schnitt.
- **Überspringen:** Der Rahmen ruft einmal `intro(999,0)`. Danach muss der Boss kampfbereit stehen. Gilt auch für `turn` und `outro`.
- Weitere Ziele (Arme, Panzerteile) darf der Boss selbst in `c.battle.targets` an- und abmelden.

Helfer im Kontext (Einzelheiten als Kommentar in `kit.ts`):
- `c.say(text, sprecher?)`, `c.card()` (Namenskarte, 3,4 s), `c.slow(faktor, echteSekunden)`
- `c.sparks.burst('glow'|'shard'|'dust'|'leaf', x,y,z, anzahl, {color, speed, up, radius, size, life, gravity …})`
  und `c.sparks.ring(x,z,radius,color)`. Alles in einem Zeichenvorgang, höchstens 1800 Teilchen zugleich.
- `c.hazards`: `circle` `wave` `line` `cone` `shot`. `delay` ist die Vorwarnung, die Füllung erreicht den Rand genau beim Einschlag.
  `struck` ruft beim Einschlag, `hold`+`every` macht brennenden Boden, `quiet` unterdrückt den Standardeffekt.
  `line` beginnt bei (x,z) und läuft in Richtung `angle` = (sin, cos); `width` ist die volle Breite.
  `wave` ist nur 0,9 m hoch: **überspringen**. Pariertes `shot` fliegt zum Boss zurück.

**Farbsprache:** grelles Rot mit Querstreifen = `unblockable`, nur ausweichen. Jede andere Farbe = ausweichen oder parieren.

**Platz:** `fieldRadius` = 27 m in `kit.ts`. Bis dahin muss die Arena eben und frei sein. Rückzug ab 37 m nach 3 s.

Hilfsdateien `src/bosses/shared-*.ts` dürft ihr benutzen. Es kommen noch `shared-sculpt.ts` (glatte, verformbare Körper
mit Skelett) und `shared-duel.ts` (Haltung, Phasen, Angriffe als Ablauf).

## 2. Für kampf und geschichte

- `stage.boss.poise` läuft von 1 (fest) bis 0 (gebrochen). Bei 0 gilt zusätzlich `target.broken`.
- `boss:start` kommt zu Beginn des Auftritts, `boss:end` nachdem `mode='free'`, `shot=null`, `boss=null` gesetzt sind.
- Die Namenskarte und kurze Sätze im Kampf zeigt der Rahmen selbst (`#duel`). Bitte keine zweite Karte.
- Niederlage: Auslöser ist `player:down` oder `battle.state.life<=0`. Leben auffüllen und Nami versetzen macht geschichte.

## 3. Wünsche

- **himmel, `effects.ts`:** Durchsichtige Flächen überschreiben auf WebGPU die Normalen im ganzen Viereck. Um Staub, Wolken und Funken
  erscheinen dadurch schwache Quadrate in der Umgebungsverdeckung. Ursache: `mrt` mischt Zusatzziele ohne Angabe gar nicht. Vorschlag
  (gelesen in `MRTNode.js`, von mir nicht in `effects.ts` erprobt):
  `mrt({output,normal:vec4(normalView,output.a)}).setBlendMode('normal',new T.BlendMode(T.NormalBlending))`
- **Alle mit eigenem Dev-Server:** Vite sperrt je Zwischenspeicher, nicht je Port. Eine eigene Konfiguration mit `cacheDir` wie in
  `lab/bosse-a.vite.ts` oder `lab/himmel.vite.ts` löst das.

## 4. Stand

| Boss | Modell | Kampf | im Spiel geprüft |
| --- | --- | --- | --- |
| Oru | – | – | – |
| Yara | – | – | – |
| Tarou | – | – | – |
| Mizuchi | – | – | – |
| Kaida | – | – | – |

Testseite: `npx vite --config lab/bosse-a.vite.ts`, dann `/lab/bosse-a.html?boss=0&live` (`&dummy` für den Probe-Boss, `&webgl`).

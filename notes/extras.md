# Alles neben der Handlung (`src/extras/`)

- Jeder Bereich ist eine Datei (oder ein Unterordner) und gibt aus `name(realm)` ein `Extra` zurück: `update(dt,t,real)`, `offer` (Taste E), `key(code)`.
  Angeschlossen in `index.ts`. `realm` enthält Szene, Physik, Kamera, Nami, Kampf, Handlung, Clawds, Gegner, Hüter, Licht, `notify`.
- `ledger.ts`: Beutel. `ledger.pearls`, `earn(n)`, `spend(n)`, Besitz `has/give/take(id)`, eigener Speicherabschnitt `section(name,anfang)` + `save()`.
- `plugs.ts`: `plugs.burst(x,y,z,n)` lässt Perlen springen, `plugs.pages` = Reiter im Pausenmenü, `plugs.pins` = Zeichen auf der Karte,
  `plugs.claim(name)`/`release(name)` für Beschäftigungen, die Tasten und Nami für sich brauchen (`busy`).
- Ereignisse (`contracts.ts`): `pearl:change camp:clear race:end secret:open stray:down fish:caught dish:eaten quest:done clawd:met beast:met day:part`.
- Preise und Beute: Gegner 1–8 Perlen, Lager 9–21, Bogen in der Luft 6–10 (+5), Geheimnis 25–60, Rennen 20/40/80, Mini-Boss 60, Hüter-Revanche 80–150.
  Kleines im Laden 40–120, Besonderes 200–600. Schmiede 80/200/450.
- Freie Tasten: P (Foto), I, O, Y, Z. Belegt: WASD Leer C J K X T 1–4 Q F E B H N G U L M Esc V Shift. R bleibt frei von Belegung.

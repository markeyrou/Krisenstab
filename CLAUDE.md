# Krisenstab Europa – Hinweise für Claude

Rundenbasiertes Strategiespiel (Ukraine gegen Russland, abstrakt). Läuft als installierbare Web-App über GitHub Pages:
https://markeyrou.github.io/Krisenstab/ (großes K!). Markus hat sie auf dem Tablet zum Home-Bildschirm hinzugefügt;
jeder Push auf `main` aktualisiert die App automatisch, der Link bleibt gleich.

## Ablauf für Änderungen
1. Teile ändern in `quelle/teile/` (Spiellogik `*.js`, Oberfläche `ui-*.js/.css`, Zahlen in `daten-regeln.js`, Szenarien `szenario-*.js`).
2. Bauen: `cd quelle && python3 bau.py && python3 app.py` (erzeugt `quelle/spiel.html`, dann `index.html`, `sw.js`, `manifest.json` im Hauptordner).
3. Kurz prüfen: `node --check` der geänderten Teile; Balance mit `node pruefung/msim.js 40 [szenario]`; Regeltests `cd pruefung/pruef-regeln && node test-regeln.js`.
4. Commit und `git push` auf `main`. GitHub Pages braucht etwa 1 Minute.

## Regeln
- Bauplan: `quelle/BAUPLAN.md`, `quelle/BAUPLAN-AUSBAU.md`; Schnittstellen `quelle/API.md` (teils veraltet: Zangenangriff, kiZange/kiSchwach, regelAb.stufe).
- Logik fasst nie das DOM an, kein Math.random (Zufall über state.rng), keine externen Dateien.
- Ton (I1): abstrakt, Stärkepunkte statt Opferzahlen, nichts verherrlichen, keine realen Personen.
- Markus möchte sparsam arbeiten: keine Agenten-Schwärme, kleine gezielte Änderungen.

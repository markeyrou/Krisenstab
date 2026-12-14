# BEFUNDE pruef-regeln (Welle 5)

Grundlage: BAUPLAN C1–C8, BAUPLAN-AUSBAU I3, Zahlen aus `teile/daten-regeln.js` (maßgeblich, Stand 13.12.: GELD_JE_INDUSTRIE 0,7 · REKRUTEN_JE_BEVOELKERUNG 0,2 · BEFESTIGEN_GELD 12 · GARNISON 12 · Startgeld 80).
Tests: `node pruefung/pruef-regeln/test-regeln.js` (136 Prüfungen, 135 bestanden), `test-zusatz.js` (Ereignistakt, Zange, Drohnen-Zeitlinie), `test-berater.js` (Garnison im Berater). Foto: `bauen.png`.

## Befunde (nach Schwere)

### 1. [2] Geheimdienst-Effekt auf das ukrainische Geld wirkt nur 2 statt 3 Runden
- Stelle: `teile/geheimdienst.js` `gd_rundenende()` (zählt `state.effekte` am Rundenende herunter) im Zusammenspiel mit `kern_rundenbeginn` (ukrainisches Einkommen erst NACH dem Rundenende).
- Falsch: Ein Effekt `{art:'geld', seite:'ua', rest:3}` (Operation „Schlag auf Flottenstützpunkt“, Meldung „… für 3 Runden“) ist beim ersten ukrainischen Einkommen schon auf 2 heruntergezählt und wirkt nur auf 2 Einkommen. Russische Einkommens-, Raketen- und Angriffseffekte wirken korrekt 3 bzw. 2 Mal (sie fallen in `beendeRunde` vor dem Herunterzählen).
- Nachstellen: `test-regeln.js`, Prüfung „I3 Effekt ua-Geld rest 3“ → „nur 2“.
- Vorschlag: In `gd_rundenende` Effekte mit `seite:'ua'` und `art` `'geld'`/`'rekruten'` nicht herunterzählen, sondern in `gd_rundenbeginn` (läuft nach dem ukrainischen Einkommen); alternativ diese Effekte mit `rest + 1` anlegen.

### 2. [2] Berater rechnet die Garnison anders als das Gefecht – falsche Warnung „Region würde fallen“
- Stelle: `teile/berater.js` `ber_verteidigung()` Z. 82: `if (hier.length === 0) summe = REGELN.GARNISON;` – `teile/gefecht.js` Z. 130: `Math.max(summe, REGELN.GARNISON)` (Garnison als Untergrenze auch MIT Einheiten).
- Falsch: Seit GARNISON 12 (statt 4) ist das ein großer Unterschied. Beispiel: Luhansk mit 1 Artillerie Stärke 3, russische Infanterie 6 in Woronesch: Gefecht D = 12, V = 1,0 „Patt“; Berater D = 3, `bedrohung('luhansk') = 3` („würde fallen“). Betrifft jede Region mit Verteidigungssumme < 12 (jede allein stehende Artillerie, Infanterie < 4, Panzer < 6).
- Nachstellen: `node pruefung/pruef-regeln/test-berater.js`.
- Vorschlag: In `ber_verteidigung` `summe = Math.max(summe, REGELN.GARNISON)` (oder `verteidigungsWert(id)` aus gefecht.js nutzen, das auch Ausbau-Faktoren enthält). Zusätzlich in `gefechtPrognose` (gefecht.js Z. ~232) bei `vt.summe < GARNISON` einen Teil „Garnison hält mindestens 12“ ausgeben – heute steht dort „Verteidigung 12,0: 1 Einheit“, unerklärlich für den Spieler.

### 3. [3] Sanktionen: 4 Runden weniger Einkommen, aber nur 3 Runden Moralverlust
- Stelle: `teile/gegner.js` `ge_rundenende()` prüft `state.ru.sanktionenRest > 0` NACH `wirtschaft_rundenbeginn('ru')`, das den Zähler schon gesenkt hat.
- Nachstellen: `test-regeln.js`, INFO-Zeile „Sanktionen: russische Moral −1 in 3 Runden (Einkommen in 4)“.
- Vorschlag: in `wirtschaft_rundenbeginn('ru')` vor dem Herunterzählen `state.ru.sanktionenWirkten = sanktionenRest > 0` setzen und in `ge_rundenende` statt `sanktionenRest > 0` abfragen.

### 4. [3] Flankenregel: Anleitung erklärt nur noch den Zangenangriff, die Flanke durch einen zweiten Angriff fehlt
- Stelle: `teile/daten-texte.js` ANLEITUNG „Angreifen“ Z. 58 (jetzt nur Zange). Code `gefecht.js` `gef_flankeAktiv` gibt ×1,25 weiterhin auch, wenn das Ziel in dieser Runde schon aus einer anderen Region angegriffen wurde (BAUPLAN C1) – das nutzt vor allem die KI (sie plant nur Einzelangriffe je Region, `ki.js` kennt keine Zange).
- Nachstellen: `test-regeln.js` Prüfungen „C1 … Flanke“ (alle bestanden: aus derselben Region kein Bonus, aus anderer ×1,25; Zange + Flanke stapeln nicht, A = 30 statt 37,5).
- Vorschlag: zweiten Satz ergänzen: „Auch ein zweiter Angriff aus einer anderen Richtung in derselben Runde ist 25 % stärker – das gilt auch für Russland.“

### 5. [3] Berater nutzt feste Preise statt `kosten()`
- Stelle: `teile/berater.js` Z. 153 (`REGELN.BEFESTIGEN_GELD`), Z. 161 (`REGELN.AUFFUELLEN_GELD`), Z. 164/167.
- Falsch: In „Donbass 2014“ kostet Befestigen 10 (regelAb), Berater schlägt es erst ab 12 Geld vor; mit „Reparaturwerke“ kostet Auffüllen 3/Punkt. Laut API.md sollen Preise über `kosten()` laufen.
- Vorschlag: `kosten('befestigen',{}).geld`, `kosten('auffuellen',{einheitId, punkte:1}).geld` verwenden.

### 6. [3] Bauen-Dialog: „Fängt 40 % der Raketen je Stufe ab“ ignoriert Abfang-Boni
- Stelle: `teile/ui-bauen.js` Z. 130. Tatsächliche Chance = `ausbauWert('abfang','ua', Stufe×40)`; mit Stinger, Abfangdrohnen, Spionageabwehr usw. höher, schon bei Stufe 0 > 0 % (geprüft: Stinger → 4 % bei Stufe 0).
- Vorschlag: Chance der Region nach dem Ausbau anzeigen: `ausbauWert('abfang','ua',(r.flugabwehr+1)*REGELN.FLUGABWEHR_CHANCE)`.

### 7. [3] Drohnen-Zweig weicht von AUSBAU I3 ab; 3 von 7 Drohnen-Techniken in 24-Runden-Szenarien unerreichbar
- Stelle: `teile/daten-forschung.js`. I3: Aufklärung → FPV → Mittelstrecke → Langstrecke. Daten: Langstrecke braucht nur Aufklärung; Mittelstrecke (2025-11), Glasfaser (2025-01), Abfangdrohnen (2025-06) liegen hinter dem Ende von „Invasion 2022“ (Jan. 2024) und „Gegenoffensive“ (Nov. 2023). Damit ist die Operation „Schlag auf Nachschublager“ dort nur über HIMARS erreichbar.
- Wohl historisch gewollt; dann im Forschungsdialog „nur in der langen Kampagne“ kennzeichnen, sonst wirkt der Zweig unfertig.

### 8. [3] Bauplan-Text veraltet bzw. Zusatzregeln undokumentiert
- BAUPLAN C1 „Garnison 4“, C3 „× 0,5“, „× 0,1“, „Befestigen 15 Geld“ – Daten: 12 / 0,7 / 0,2 / 12. Anleitung und Anzeige lesen korrekt aus REGELN (Foto `bauen.png`: 12 Geld, Einkommen +53 = round(67×0,7)+round(30/5)).
- Zusatzregel `MORAL_ERHOLUNG` (+1 Moral je Runde ohne Gebietsverlust bis 60) steht weder im Bauplan noch in der Anleitung.
- `daten-texte.js` Z. 21: Ersatzwert `befestigen … 15` veraltet (nur Rückfall).
- Vorschlag: Bauplan C nachziehen; einen Satz zur Moralerholung in die Anleitung.

### 9. [3] Wertung: Siegstufen und Noten uneinheitlich
- `szenario-invasion2022.js`: „Schwerer Stand“ (16–19 Regionen) ist `art:'sieg'`, in `szenario-gegenoffensive.js` die entsprechende Stufe `niederlage`. `wertung.js` setzt bei jeder Niederlage Note D unabhängig von den Punkten (BAUPLAN C8: Note nach Szenario-Schwellen). Kein Fehler im Code, aber für den Spieler widersprüchlich (Sieg trotz 7 verlorener Regionen).

## In Ordnung (belegt in test-regeln.js)
C1: A/D-Formeln aller Typen mit Erfahrung, Gelände (1,0/1,25/1,4/1,5), Befestigung 0–3, Moralfaktor nur UA (≥70 ×1,1, <30 ×0,9), Garnison 12, Stufengrenzen 2,0/1,3/0,8, 400 Zufallsgefechte (Zufall 0,85–1,15, V=A/D, Verluste nach Tabelle, alle 4 Stufen), Verluste reihum ab stärkster, Einkesselung, Rückzugsziel (wenigste Feindnachbarn, volle Region übersprungen), Einrücken max. 4, Erfahrung +1, Flanke/Zange ohne Doppelung, Leeren am Rundenbeginn. C2: Panzer 2 / Inf 1 Region, nicht durch Feindgebiet, Stapelgrenze inkl. Bestellungen. Sperrgebiet 2014 (Angriff, Grundtext, Geheimdienstziele, Befestigen 10). C3: Einkommen, Fabrik/Schaden, alle Preise, Lieferzeiten 1/2/2, Auffüllen-Sperre, Max-Stufen, Mobilisierung alle 4 Runden, Startgeld 128/80/64. C4: alle 4 Aktionen mit Schwellen, Lwiw-Ersatz, Sanktionen 4 Einkommen ×0,8, 1 Aktion je Runde, Unterstützung am Rundenende (+2/±0/−1/+4/−10/−2, Bereich 0–100). C5: alle Moralposten, Kyjiw −25/−8. C6: Abfang 80 % bei Stufe 2 (300 Läufe), Schaden genau 3 Einkommen. C7: max. 2 je Ereignis, Abstand ≥ 5, im Schnitt 12,0 Ereignisse in 23 Rundenbeginnen. C8: Kyjiw-Niederlage nach 3. Rundenende, Moral 0, Sofortsieg bei 25, Stufen, Punkteformel. I3: Drohnenmalus 6 %/Stufe, anteilig nur Panzer, russische Störsender halbieren, Eloka halbiert, ru-Drohnenstufe folgt Zeitlinie (Juni 2023 → 1, Aug. 2024 → 2), Forschungsabschluss, Frühestens-Sperren, Westhilfe-Lieferung und Diplomatie-Verbrauch, ru-Moral 0 → keine Angriffe, Geheimdienst-Punkte, 2014 ohne Raketen.

## Nicht geprüft
Ausgewogenheit der Zahlen (pruef-balance), KI-Entscheidungsqualität (pruef-ki), Kampagnen-Boni 2015–2021 im Einzelnen, Darstellung der Zange in der Gefechtsvorschau im Browser (Integrator baut parallel).

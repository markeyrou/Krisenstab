# KRISENSTAB EUROPA – Bauplan (Spielbeschreibung + Architektur-Vertrag), verbindlich für alle Agenten

Auftraggeber: Markus. Sein Urteil über die Vorversion: „zu kompliziert, zu kleine Schrift, ausgedachte Länder“. Sein Wunsch: echte Länder, einfach, groß, gute Grafik, „wie Hearts of Iron, aber erst einmal leicht“. Er spielt die Ukraine: Russland greift an – wohin schicke ich meine Soldaten, wie baue ich meine Wirtschaft auf?

## A. Leitlinien (wichtiger als jedes Detail)
1. **Einfach.** Ein neuer Spieler versteht in 60 Sekunden, was zu tun ist. Wenige, große Knöpfe. Pro Bildschirm eine Hauptsache. Keine Tabellenwüsten, kein Fachjargon.
2. **Groß.** Grundschrift 18 px, nichts unter 15 px, wichtige Zahlen ≥ 22 px, Knöpfe ≥ 52 px hoch.
3. **Die Karte ist das Spiel.** Fast alles passiert durch Antippen der Karte. Panels sind klein und kontextbezogen.
4. **Sieht gut aus.** Dunkle, edle Strategiekarte mit echten Grenzen, klare Farben je Seite, weiche Animationen (Truppenbewegung, Gefecht, Frontlinie).
5. **Respektvoll.** Es geht um einen realen Krieg. Alles abstrakt (Zahlen, Symbole, Karte): keine Gewaltdarstellung, keine realen Personen, keine Opferzahlen, keine Häme, keine Propaganda einer Seite. Auf dem Startbildschirm steht: „Stark vereinfachtes Strategiespiel, keine genaue Abbildung des realen Krieges.“
6. Sprache im Spiel: Deutsch, echte Umlaute, „deutsche Anführungszeichen“, Minus als „−“. Ortsnamen in der hier verwendeten Schreibung (Kyjiw, Charkiw, Odessa …).

## B. Das Spiel in Kürze
- Rundenbasiert. 1 Runde = 1 Monat. Szenario „Invasion 2022“ beginnt Ende Februar 2022 und dauert 24 Runden. Zweites Szenario „Gegenoffensive“ (Spieler greift an). Weitere Szenarien müssen rein über Daten ergänzbar sein.
- Karte: Europa mit echten Ländergrenzen als Hintergrund. Gespielt wird auf **33 Regionen**: 25 ukrainische (Oblaste, Kyjiw Stadt+Oblast zusammen, Krim mit Sewastopol), 6 russische Grenzregionen (Brjansk, Kursk, Belgorod, Woronesch, Rostow, Krasnodar), 2 belarussische (Brest, Homel, im Szenario russisches Aufmarschgebiet).
- Zwei Seiten: `ua` (Spieler) und `ru` (KI). Jede Region hat eine Kontrolle (`ua`/`ru`).
- **Einheiten** stehen in Regionen (höchstens 4 je Seite und Region). Drei Typen: Infanterie (hält), Panzer (greift an, 2 Felder weit), Artillerie (starker Angriff, schwach allein). Stärke 1–10, Erfahrung 0–3.
- **Pro Runde** darf jede eigene Einheit genau eines: in eine benachbarte eigene Region ziehen ODER eine benachbarte gegnerische Region angreifen. Dazu kauft der Spieler mit Geld und Rekruten: Einheit aufstellen, auffüllen, Region befestigen, Flugabwehr, Fabrik. Dazu 1 Diplomatie-Aktion je Runde (Hilfe des Westens).
- Vier Kennzahlen oben: **Geld, Rekruten, Moral, Unterstützung des Westens**.
- Danach „Runde beenden“: Russland zieht (KI), Raketenangriffe treffen Infrastruktur, dann Lagebericht.
- Ende: nach 24 Runden Wertung nach gehaltenen Regionen; sofortige Niederlage bei Moral 0 oder wenn Kyjiw 3 Rundenenden in Folge russisch kontrolliert ist; sofortiger Sieg, wenn alle 25 ukrainischen Regionen ukrainisch kontrolliert sind.

## C. Regeln mit Zahlen
Alle Zahlen stehen als Daten in `teile/daten-regeln.js` (`REGELN`, liegt vor – LESEN). Logik liest Zahlen nur von dort; nie Zahlen im Code doppeln.
### C1. Gefecht (Angriff auf eine gegnerische Region)
- Angriffswert A = Σ über angreifende Einheiten (Stärke × Angriff[Typ] × (1 + 0,1 × Erfahrung)) × Flanke × Zufall.
  Flanke = 1,25, wenn dieselbe Region in dieser Runde schon von einer ANDEREN Region aus angegriffen wurde (merken in `state.regionen[id].angegriffenVon`, am Rundenbeginn leeren).
- Verteidigungswert D = (Σ Stärke × Verteidigung[Typ] × (1 + 0,1 × Erfahrung), ohne Einheiten mindestens Garnison 4) × Gelände × (1 + 0,2 × Befestigung) × Moralfaktor × Zufall.
  Gelände: ebene 1,0 · wald 1,25 · stadt 1,4 · engpass 1,5. Moralfaktor nur für `ua` als Verteidiger: Moral ≥ 70 → 1,1; Moral < 30 → 0,9.
- Zufall je Seite 0,85–1,15 aus dem Seed-Generator. Die Prognose für die Anzeige rechnet ohne Zufall.
- Verhältnis V = A / D → Ergebnis: V ≥ 2,0 „Durchbruch“ (Verteidiger −4, Angreifer −1, Region erobert) · V ≥ 1,3 „Sieg“ (−3 / −2, erobert) · V ≥ 0,8 „Patt“ (−2 / −2) · sonst „Abgewehrt“ (Verteidiger −1, Angreifer −3).
- Verluste sind Stärkepunkte, reihum beginnend bei der stärksten Einheit; Stärke 0 = aufgelöst.
- Eroberung: überlebende Verteidiger weichen in eine benachbarte Region eigener Kontrolle mit freiem Platz aus (die mit den wenigsten gegnerisch kontrollierten Nachbarn); gibt es keine, sind sie eingekesselt und aufgelöst. Kontrolle wechselt, Befestigung der Region → 0, alle Angreifer rücken ein (bis Stapelgrenze 4), siegreiche Angreifer Erfahrung +1 (max. 3). Bei „Abgewehrt“ erhalten die Verteidiger Erfahrung +1.
- Jede beteiligte Einheit ist danach `fertig` (für diese Runde verbraucht).
### C2. Bewegung
Infanterie und Artillerie 1 Region, Panzer bis 2 Regionen, nur durch und in Regionen eigener Kontrolle, Stapelgrenze 4 im Ziel.
### C3. Wirtschaft (Zahlen in REGELN)
- Einkommen je Runde: Geld = round(Σ effektive Industrie kontrollierter Regionen × 0,5) + Hilfsgeld (round(Unterstützung / 5)); Rekruten = round(Σ Bevölkerung kontrollierter Regionen × 0,1). Effektive Industrie = Industrie + gebaute Fabriken − Schaden (mind. 0).
- Kaufen: Infanterie 20 Geld + 3 Rekruten (da in 1 Runde), Panzer 40 + 2 (2 Runden), Artillerie 30 + 2 (1 Runde); neue Einheit Stärke 6, erscheint in der gewählten eigenen Region. Auffüllen 4 Geld + 1 Rekrut je Stärkepunkt (nicht, wenn die Einheit diese Runde gekämpft hat). Befestigen 15 Geld (Stufe +1, max. 3). Flugabwehr 20 Geld (Stufe +1, max. 2). Fabrik 30 Geld (Industrie +1 nach 2 Runden, max. +2 je Region). Mobilisierung: +15 Rekruten, Moral −5, frühestens alle 4 Runden.
### C4. Diplomatie – 1 Aktion je Runde
`rede` (Unterstützung +6, nur solange Kyjiw gehalten) · `geld` (ab Unterstützung 25: +30 Geld, Unterstützung −5) · `waffen` (ab 35: nächste Runde eine Panzer- oder Artillerie-Einheit Stärke 5 in Lwiw – ist Lwiw verloren, in der westlichsten eigenen Region; Unterstützung −8) · `sanktionen` (ab 50: russisches Einkommen −20 % für 4 Runden, Unterstützung −6).
Unterstützung am Rundenende: Runde 1–6 je +2; ab Runde 12 je −1; je befreiter Region +4; Kyjiw fällt −10; je eroberter Region auf russischem/belarussischem Gebiet −2. Bereich 0–100.
### C5. Moral (0–100)
Je verlorener Region −4, je befreiter +5, je abgewehrtem russischen Angriff +1 (max. +3 je Runde), je Raketentreffer −1, Kyjiw fällt −25 und danach −8 je Runde in russischer Hand.
### C6. Russland (KI)
Eigenes Geld und Rekruten (Einkommen nach Schwierigkeit), füllt auf und stellt Einheiten in russisch kontrollierten Regionen mit Land `ru` auf. Greift an, wenn die Prognose V ≥ Schwelle (leicht 1,5 · normal 1,25 · schwer 1,1), bevorzugt die Ziele des Szenarios. Verlegt Reserven Richtung Front. Lässt keine Frontregion leer, wenn vermeidbar. Raketen: je Runde 1–2 Angriffe auf ukrainisch kontrollierte Regionen (gewichtet nach Industrie); Abfangchance = Flugabwehrstufe × 40 %; Treffer: Schaden +1 für 3 Runden, Moral −1.
### C7. Ereignisse
Etwa jede zweite Runde eine Entscheidung mit 2 Optionen (Daten in `daten-ereignisse.js`), höchstens 2-mal je Ereignis, frühestens nach 5 Runden wieder.
### C8. Ende und Wertung
Stufen nach Anzahl ukrainisch kontrollierter ukrainischer Regionen am Ende (Schwellen je Szenario in den Szenariodaten). Punkte = Regionen × 10 + Moral + Unterstützung + gewonnene Gefechte × 2; Note S/A/B/C/D nach Szenario-Schwellen.

## D. Technik (verbindlich)
- EINE HTML-Datei, gebaut vom Master aus `/home/claude/europa/teile/`. Alles JS in einem klassischen `<script>` mit `'use strict'`. Vanilla JS (ES2020), keine Bibliotheken, keine externen Ressourcen, keine Netzwerkzugriffe.
- Nie `Math.random()` (Zufall nur über den Seed-Generator in `state.rng`; rein kosmetische Animationen dürfen Zeit verwenden). Kein `alert/confirm/prompt`. `localStorage` nur in try/catch, das Spiel läuft komplett ohne. Keine Konsolenfehler/-warnungen.
- Die Seite läuft später in einem abgesicherten eingebetteten Rahmen: keine Downloads, keine Navigation, kein `window.open`, Formulare mit `preventDefault()`, Ton erst nach einem Klick.
- Ein zentrales Objekt `state` (jederzeit `JSON.stringify`-fähig: keine Funktionen, kein undefined/NaN). **Logik verändert nur `state` und fasst `document`/`window` nie an** (läuft in Node für Simulationen). **Darstellung liest `state` nur** und ruft für Änderungen Logikfunktionen auf, danach `render()`.
- Bezeichner deutsch ohne Umlaute. Kommentare deutsch, kurz. Jeder Agent legt global nur die ihm zugewiesenen Namen an; eigene Hilfen tragen sein Präfix (steht im Auftrag). CSS-Klassen/IDs ebenfalls mit Präfix.
- Nur echte Staaten-/Regions-ids akzeptieren (`Object.prototype.hasOwnProperty` bzw. Listenprüfung, nie blindes `OBJ[id]`).
- Vollständig, lauffähig, kein TODO, keine Platzhalter.

## E. Daten (liegen vor, LESEN)
- `teile/daten-regeln.js`: `REGELN` (alle Zahlen), `TYPEN` (Einheitentypen), `GELAENDE`, `SCHWIERIGKEITEN`, `DIPLO_AKTIONEN`.
- `teile/daten-regionen.js`: `REGION_IDS`, `REGIONEN[id] = { id, name, land:'ua'|'ru'|'by', nachbarn:[ids], gelaende, industrie, bevoelkerung, hauptort }`.
- `teile/daten-szenarien.js`: `SZENARIEN = [ { id, name, kurz, beschreibung, startText, rundenMax, startJahr, startMonat, start:{ua:{geld,rekruten,moral,unterstuetzung}, ru:{geld,rekruten}}, kontrolleRu:[regionIds], befestigung:{regionId:stufe}, einheiten:[{seite,typ,name,staerke,erfahrung,region}], ziele:[{region,gewicht}], siegstufen:[{ab, stufe, titel, art:'sieg'|'niederlage'}], noten:{S,A,B,C} } ]`. (Vorläufiger Entwurf des Masters; die Szenario-Agenten liefern die endgültigen Inhalte im selben Format.)
- Aus Welle 1 (entstehen parallel): `daten-geo.js` (`GEO = { viewBox, theater, regionen:{id:{d, mitte:[x,y]}}, laender:[{id,name,d,mitte,gross}] }`), `daten-geo-details.js` (`GEO_DETAILS = { fluesse, orte, meere, laenderNamen }`), `daten-ereignisse.js` (`EREIGNISSE`), `daten-texte.js` (`ANLEITUNG`, `TUTORIAL`, `PARTNER`, `ENDTEXTE`, `HINWEIS_START`, `LADETIPPS`), `stil-basis.css` + `STIL.md`, `symbole.js` (`SYMBOLE`, `symbol(name, groesse, klasse)`), `ton.js` (`ton(name)`), `UX.md` (Bedienkonzept).

## F. state
```js
state = {
  version: 2, bildschirm: 'start',            // 'start' | 'spiel' | 'ende'
  dialog: null,                               // null | { art: 'anleitung'|'menue'|'speichern'|'einstellungen'|'statistik'|'diplomatie'|'kaufen'|'gefecht'|'beenden'|…, … }
  einstellungen: { ton: false, schrift: 'mittel', animation: true },   // schrift: 'mittel' | 'gross' | 'riesig'
  // ab neuesSpiel():
  szenarioId, seed, rng, schwierigkeit,        // 'leicht' | 'normal' | 'schwer'
  runde: 1, rundenMax: 24, phase: 'spieler',   // 'ereignis' | 'spieler' | 'bericht'
  ua: { geld, rekruten, moral, unterstuetzung, diploFrei: true, letzteMobilisierung: -99 },
  ru: { geld, rekruten, sanktionenRest: 0 },
  regionen: { [id]: { kontrolle: 'ua'|'ru', befestigung: 0, flugabwehr: 0, fabriken: 0, schaden: 0, schadenRest: 0, angegriffenVon: [] } },
  einheiten: [ { id: 'e1', seite, typ, name, staerke, erfahrung, region, fertig: false, gekaempft: false } ],
  naechsteNr: 1,
  bau: [ { seite, art: 'einheit'|'fabrik', typ, region, fertigRunde, name } ],
  auswahl: { region: null, einheiten: [], modus: null },   // modus: null | 'bewegen' | 'angreifen'
  kyjiwVerlorenSeit: 0,
  ereignis: null,          // { id, titel, text, optionen:[{label, effekte, folgen:[Strings]}], gewaehlt:null }
  ereignisLog: {},
  meldung: null,           // { text, art:'gut'|'schlecht'|'neutral' }  Ergebnis der letzten Spieleraktion
  gefecht: null,           // Ergebnis des letzten Spieler-Gefechts für die Anzeige (Format G)
  bericht: null,           // { runde, schritte:[…], zeilen:[{art,text}], vorher:{geld,rekruten,moral,unterstuetzung,regionen}, nachher:{…} }
  log: [], verlauf: [],    // log: {runde, art:'spieler'|'gegner'|'ereignis'|'system', text} · verlauf: {runde, geld, moral, unterstuetzung, regionenUa, staerkeUa, staerkeRu}
  zaehler: { gefechteGewonnen: 0, gefechteVerloren: 0, abgewehrt: 0, befreit: 0, verloren: 0, einheitenVerloren: 0, einheitenZerschlagen: 0 },
  rundenMerker: { verloren: [], befreit: [], abgewehrt: 0, treffer: 0, fremdErobert: 0 },   // nur für die laufende Runde
  tutorial: { aktiv: true, schritt: 0 },
  ergebnis: null           // { art:'sieg'|'niederlage', stufe, titel, grund, punkte, note, teile:[{text,punkte}] }
};
```
**Format G (Gefechtsergebnis, auch in `bericht.schritte`):** `{ typ:'gefecht', angreifer:'ua'|'ru', von:[regionIds], ziel, A, D, V, stufe:'durchbruch'|'sieg'|'patt'|'abgewehrt', erobert:bool, verlusteAngreifer, verlusteVerteidiger, aufgeloest:[einheitNamen], rueckzugNach:regionId|null, eingekesselt:bool, text }`.
Weitere Schritte: `{ typ:'bewegung', seite, einheiten:[ids], von, nach }`, `{ typ:'rakete', ziel, abgefangen:bool, text }`, `{ typ:'verstaerkung', seite, region, text }`.

## G. Logik-Schnittstelle (exakte globale Namen; Besitzer in Klammern)
**kern.js (Agent kern, Präfix `kern_`)**: `let state = null;` · `mulberry32(z)`→`[wert, neuerZustand]` · `rngNaechste()`, `rngGanz(min,max)`, `rngChance(prozent)`, `rngWahl(liste)`, `seedAusEingabe(e)` · `erzeugeStartState()` (nur zurückgeben) · `neuesSpiel(szenarioId, schwierigkeit, seedEingabe)` · `beendeRunde()` · `schliesseBericht()` · `zurueckZumStart()` · `clampAll()` · `logge(art, text)` · `datumText(runde)`→„März 2022“ · `rundeText()`→„Runde 3 von 24 · April 2022“ · `oeffneDialog(art, daten)`, `schliesseDialog()`, `setzeEinstellung(name, wert)` · `istRegion(id)`, `szenario()` · `nachbarn(id)` · `einheit(id)` · `einheitenIn(regionId, seite)` · `istFront(regionId)` (grenzt an gegnerisch kontrollierte Region) · `regionenVon(seite)` · `anzahlUaRegionen()` (ukrainisch kontrollierte Regionen mit Land `ua`) · `staerkeSumme(seite)` · `waehleRegion(id)` (setzt Auswahl; alle nicht fertigen eigenen Einheiten der Region sind vorgewählt; Modus null) · `waehleEinheit(id)` (an/aus) · `setzeModus(modus)` · `auswahlLeeren()`.
Ablauf `beendeRunde()` (nur Phase 'spieler'): Bericht anlegen (vorher) → `wirtschaft_rundenbeginn('ru')` → `ki_raketen()` → `ki_zug()` → `diplomatie_rundenende()` → `wertung_rundenende()` → `pruefeEnde()` → Bericht (nachher), Phase 'bericht'.
Ablauf `schliesseBericht()`: mit Ergebnis → Bildschirm 'ende'; sonst Runde +1 → Rundenbeginn: `rundenMerker` leeren, `angegriffenVon` leeren, Schaden-Laufzeiten, `wirtschaft_rundenbeginn('ua')`, alle Einheiten `fertig=false, gekaempft=false`, `diploFrei=true`, `meldung=null`, `ereignis_ziehe()` (setzt Phase 'ereignis' oder 'spieler'), `autosave()`. `neuesSpiel` führt denselben Rundenbeginn für Runde 1 aus, aber OHNE Einkommen und ohne Ereignis.
**gefecht.js (Agent gefecht, `gef_`)**: `gefechtPrognose(einheitenIds, zielId)`→`{ A, D, V, stufe, einschaetzung:'sehr gut'|'gut'|'offen'|'riskant'|'aussichtslos', teile:[Strings] }` · `loeseGefecht(einheitenIds, zielId)`→Format G (verändert state, pflegt `zaehler` und `rundenMerker`) · `rueckzugsZiel(regionId, seite)` · `verteidigungsWert(zielId)` · `angriffsWert(einheitenIds, zielId)`.
**befehle.js (Agent gefecht, `bef_`)** – jede Funktion prüft selbst und liefert `{ ok, text }`, setzt `state.meldung`, loggt: `bewegungsZiele(einheitenIds)`→[ids] · `angriffsZiele(einheitenIds)`→[ids] · `befehlBewegen(einheitenIds, zielId)` · `befehlAngreifen(einheitenIds, zielId)` (setzt `state.gefecht`) · `befehlAuffuellen(einheitId, punkte)` · `befehlBefestigen(regionId)` · `befehlFlugabwehr(regionId)` · `befehlFabrik(regionId)` · `befehlAufstellen(typ, regionId)` · `befehlMobilisieren()` · `befehlStatus(art, daten)`→`{ erlaubt, grund, kosten:{geld,rekruten} }` mit art ∈ `'bewegen'|'angreifen'|'auffuellen'|'befestigen'|'flugabwehr'|'fabrik'|'aufstellen'|'mobilisieren'`.
**wirtschaft.js (Agent wirtschaft, `wi_`)**: `effektiveIndustrie(regionId)` · `einkommen(seite)`→`{ geld, rekruten, teile:[{text, wert}] }` · `wirtschaft_rundenbeginn(seite)` (Einkommen gutschreiben, fertige Bauten/Einheiten ausliefern, bei `ru` zusätzlich Schwierigkeit/Sanktionen) · `kosten(art, daten)`→`{geld, rekruten}`.
**diplomatie.js (Agent wirtschaft, `dip_`)**: `diploStatus(aktionId)`→`{erlaubt, grund}` · `diploAktion(aktionId)`→`{ok, text}` · `diplomatie_rundenende()`.
**ki.js (Agent ki, `ki_`)**: `ki_raketen()` · `ki_zug()` (Verstärken, Angriffe, Verlegen; jeder Schritt in `state.bericht.schritte`, ein verständlicher Satz in `bericht.zeilen` und im Log).
**ereignisse.js (Agent ereignisse, `er_`)**: `ereignis_ziehe()` · `waehleEreignisOption(index)` · `wendeEffekteAn(effekte)` · `effektText(effekt)`. Effekt-Format: `{typ:'ua', feld:'geld'|'rekruten'|'moral'|'unterstuetzung', d}` · `{typ:'ru', feld:'geld'|'rekruten', d}` · `{typ:'region', region:id|'zufallUa'|'front'|'hauptstadt', feld:'befestigung'|'flugabwehr'|'schaden', d}` · `{typ:'einheit', einheitTyp, staerke, region:id|'hauptstadt'|'west'}`.
**wertung.js (Agent ereignisse, `wer_`)**: `wertung_rundenende()` (Moral nach C5, Kyjiw-Zähler, Verlaufseintrag, `zaehler`) · `pruefeEnde()` · `berechnePunkte()`→`{punkte, note, teile}`.
**speicher.js (Agent speicher, `sp_`)**: `speicherExport()`→Text · `pruefeSpielstand(obj)`→`{ok, fehler}` · `speicherImport(text)`→`{ok, fehler}` · `speicherSlots()`→[{nr, belegt, text}] · `speichereSlot(nr)` · `ladeSlot(nr)` · `autosave()` · `hatAutosave()` · `ladeAutosave()`. Schlüssel `krisenstab-europa-*`. Alles ohne localStorage fehlerfrei (dann nur Export/Import als Text).
**berater.js (Agent berater, `ber_`)**: `beraterTipp()`→`{ text, wichtig:bool, region:id|null }` (ein Satz: Was sollte der Spieler JETZT tun? Aus dem state abgeleitet: bedrohte Regionen, ungenutzte Einheiten, Geld übrig, schwache Front …) · `bedrohung(regionId)`→0–3.
**pruefstand.js (Agent pruefstand, `pr_`)**: `runSelfTests()` · `autoSpielerZug()` (vernünftiger Automatik-Spieler: spielt die komplette Spielerphase einer Runde über die Befehls-Funktionen; für Simulation und Balancing) · `simuliere(anzahl, schwierigkeit, szenarioId)`→Statistik.

## H. Werkzeuge
- Statusmeldungen (PFLICHT, der Auftraggeber sieht sie live auf seinem Leitstand): `echo "$(date +%s)|<kurzer deutscher Satz, was du gerade tust>" >> /home/claude/europa/status/<agent>.log` – sofort als allererste Aktion, dann bei jedem echten Zwischenschritt (6–12 Meldungen, konkret: „Rückzugslogik fertig, teste Einkesselung“ statt „arbeite“), am Ende `FERTIG: <Ergebnis in einem Satz>`. Kein `|` im Text.
- Chrome ist knapp (2 CPU-Kerne, viele Agenten gleichzeitig). Browser NUR über: `/home/claude/europa/werkzeug/foto.sh <seite.html> <bild.png> [breite] [hoehe] ["js vor dem Foto"]` (Bildschirmfoto + Konsolenmeldungen) oder für eigene Playwright-Skripte `/home/claude/europa/werkzeug/mit-chrome.sh node meinskript.js` (Vorlage: `werkzeug/foto.js`). Sparsam einsetzen, Fotos mit dem Read-Werkzeug ansehen.
- Logik in Node laden: `node /home/claude/europa/werkzeug/lade.js` zeigt, welche Teil-Dateien vorhanden sind; `const K = require('/home/claude/europa/werkzeug/lade.js').lade([zusatzdateien])` lädt alle vorhandenen Daten- und Logikdateien in einen Kontext und gibt Zugriff auf die globalen Namen. Fehlt ein Modul eines anderen Agenten noch, schreibe dir einen kleinen Stub in deinen Testordner und übergib ihn als Zusatzdatei.
- Gesamtdatei bauen: `python3 /home/claude/europa/bau.py` → `/home/claude/europa/spiel.html`.
- Nur eigene Dateien in `teile/` anlegen/ändern. Tests nach `/home/claude/europa/pruefung/<agent>/`. `node --check` für jede JS-Datei.
- Abschlussbericht an den Master: höchstens 10 Zeilen – Dateien, was geprüft ist (mit Zahlen), Entscheidungen, Offenes. Ehrlich.

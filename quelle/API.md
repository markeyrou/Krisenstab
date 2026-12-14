# KRISENSTAB EUROPA – gültige Logik-Schnittstelle (Stand Integration, geprüft in Node)
Alle Namen sind global. Logik fasst kein DOM an; Oberfläche ruft eine Funktion und danach `render()`. Rückgaben `{ok,text}` setzen zusätzlich `state.meldung = {text, art:'gut'|'schlecht'|'neutral'}`.

## Ablauf (kern.js)
- `neuesSpiel(szenarioId, schwierigkeit, seedEingabe)` → `true|false` · `neuesSpiel('invasion2022','normal','')` (leerer Seed = Uhrzeit). Szenarien: `SZENARIEN[i].id` (`invasion2022`, `gegenoffensive`, `donbass2014`, `invasion2022voll`).
- `beendeRunde()` → `true|false` (nur `state.phase==='spieler'`); danach `state.phase==='bericht'`, Daten in `state.bericht`.
- `schliesseBericht()` → `true|false`; danach neue Runde (`phase` `'ereignis'` oder `'spieler'`) oder `state.bildschirm==='ende'` mit `state.ergebnis`.
- `zurueckZumStart()` → `true` · `erzeugeStartState()` → Startzustand (nur Rückgabe) · `clampAll()`.
- `state.bericht = { runde, schritte:[…], zeilen:[{art,text}], vorher:{geld,rekruten,moral,unterstuetzung,regionen}, nachher:{…} }`. Schritte: Gefecht (Format G), `{typ:'bewegung',seite,einheiten:[ids],von,nach,text}`, `{typ:'rakete',ziel,abgefangen,text}`, `{typ:'verstaerkung',seite,region,text}`.
- `state.ergebnis = { art:'sieg'|'niederlage', stufe, titel, grund, punkte, note:'S'…'D', teile:[{text,punkte}] }`. Stufen-ids: `befreiung`, `grosserSieg`, `standgehalten`, `schwer`, `verloren`, `moral`, `hauptstadt`.
- Hält der Spieler bei `beendeRunde()` alle 25 ukrainischen Regionen, zieht Russland nicht mehr (sofortiger Sieg).

## Abfragen (kern.js)
`istRegion(id)`→bool · `szenario()`→Szenariodaten|null · `nachbarn(id)`→[ids] · `einheit(id)`→Einheit|null · `einheitenIn(regionId, seite?)`→[Einheiten] · `istFront(regionId)`→bool · `regionenVon('ua'|'ru')`→[ids] · `anzahlUaRegionen()`→0–25 · `staerkeSumme(seite)`→Zahl · `datumText(runde?)`→`'März 2022'` · `rundeText()`→`'Runde 3 von 24 · April 2022'` · `logge(art, text)` (`art`: spieler|gegner|ereignis|system).
Einheit: `{ id:'e7', seite, typ:'inf'|'pz'|'art', name, staerke 1–10, erfahrung 0–3, region, fertig, gekaempft }`. Region im state: `state.regionen[id] = { kontrolle, befestigung 0–3, flugabwehr 0–2, fabriken 0–2, schaden, schadenRest, angegriffenVon:[ids] }`.

## Auswahl, Dialoge, Einstellungen (kern.js) – alle → bool
`waehleRegion(id)` (alle nicht fertigen eigenen Einheiten vorgewählt, Modus null; ungültige id leert die Auswahl) · `waehleEinheit(id)` (an/aus) · `setzeModus(null|'bewegen'|'angreifen')` · `auswahlLeeren()` · `oeffneDialog(art, daten?)` → `state.dialog = {art, …daten}` · `schliesseDialog()` · `setzeEinstellung('ton'|'animation', bool)` / `setzeEinstellung('schrift','mittel'|'gross'|'riesig')`.
Beispiel: `waehleRegion('charkiw'); setzeModus('angreifen'); const ziele = angriffsZiele(state.auswahl.einheiten);`

## Befehle (befehle.js) – jede prüft selbst → `{ ok, text }`
- `bewegungsZiele(einheitenIds)`→[regionIds] · `angriffsZiele(einheitenIds)`→[regionIds] (gemeinsame Ziele ALLER genannten Einheiten; Sperrgebiet fehlt).
- `befehlBewegen(ids, zielId)` · `befehlAngreifen(ids, zielId)` (setzt `state.gefecht`, Format G) · `befehlAuffuellen(einheitId, punkte?)` (ohne `punkte`: so viel wie möglich) · `befehlBefestigen(regionId)` · `befehlFlugabwehr(regionId)` · `befehlFabrik(regionId)` · `befehlAufstellen(typ, regionId)` · `befehlMobilisieren()`.
- `befehlStatus(art, daten)` → `{ erlaubt, grund, kosten:{geld,rekruten} }` (bei `'auffuellen'` zusätzlich `punkte`). `art`/`daten`: `'bewegen'|'angreifen'` `{einheiten:[ids], ziel}` · `'auffuellen'` `{einheit, punkte?}` · `'befestigen'|'flugabwehr'|'fabrik'` `{region}` · `'aufstellen'` `{typ, region?}` · `'mobilisieren'`. Beispiel: `befehlStatus('aufstellen', {typ:'pz', region:'lwiw'})` → `{erlaubt:false, grund:'Nicht genug Geld: 40 nötig, 12 vorhanden.', kosten:{geld:40,rekruten:2}}`.
- Sperrgebiet (Szenariofeld `sperrgebiet`): Grund beginnt mit `'Sperrgebiet in diesem Szenario'`.

## Gefecht (gefecht.js)
- `gefechtPrognose(einheitenIds, zielId)` → `{ A, D, V, stufe:'durchbruch'|'sieg'|'patt'|'abgewehrt', einschaetzung:'sehr gut'|'gut'|'offen'|'riskant'|'aussichtslos', teile:[Sätze] }` (ohne Zufall, ändert nichts; `teile` enthält auch die Texte der Ausbau-Module).
- `loeseGefecht(einheitenIds, zielId)` → Format G oder `null` (nicht direkt aus der Oberfläche rufen, dafür `befehlAngreifen`).
- Format G: `{ typ:'gefecht', angreifer, von:[ids], ziel, A, D, V, stufe, erobert, verlusteAngreifer, verlusteVerteidiger, aufgeloest:[Namen], rueckzugNach:id|null, eingekesselt, text, flanke:bool, einheiten:[ids der Angreifer] }`.
- `angriffsWert(ids, zielId)`→Zahl · `verteidigungsWert(zielId)`→Zahl · `rueckzugsZiel(regionId, seite)`→id|null. Verteidiger werden durch ein Gefecht nicht `fertig`, aber `gekaempft` (kein Auffüllen in der Runde).

## Wirtschaft und Diplomatie
- `einkommen('ua'|'ru')` → `{ geld, rekruten, teile:[{text, wert, art:'geld'|'rekruten'}] }` (nächste Gutschrift, inkl. Ausbau-Wirkungen als Teil „Besondere Wirkungen“) · `effektiveIndustrie(regionId)`→Zahl · `kosten(art, daten)` → `{geld, rekruten}` mit `art` `'aufstellen'{typ}`, `'auffuellen'{einheitId, punkte}`, `'befestigen'`, `'flugabwehr'`, `'fabrik'` (Preise laufen durch `ausbauWert`, nicht selbst aus REGELN rechnen).
- `diploStatus(aktionId)` → `{erlaubt, grund}` · `diploAktion(aktionId)` → `{ok, text}` · Aktionen in `DIPLO_AKTIONEN` (`rede`, `geld`, `waffen`, `sanktionen`); 1 je Runde (`state.ua.diploFrei`). Beispiel: `if (diploStatus('rede').erlaubt) diploAktion('rede');`
- Bestellungen stehen in `state.bau = [{seite, art:'einheit'|'fabrik', typ, region, fertigRunde, name}]`.

## Ereignisse, Wertung, Berater
- Phase `'ereignis'`: `state.ereignis = { id, titel, text, optionen:[{label, effekte, folgen:[Texte]}], gewaehlt:null }` → `waehleEreignisOption(index)` → `{ok, text}`, danach Phase `'spieler'`. `effektText(effekt)`→Text · `wendeEffekteAn(effekte)`→[Texte].
- `berechnePunkte()` → `{ punkte, note, teile:[{text,punkte}] }` · `pruefeEnde()` (ruft der Kern).
- `beraterTipp()` → `{ text, wichtig, region:id|null }` · `bedrohung(regionId)` → 0–3 (0 kein Gegner nebenan · 1 Angriff würde abgewehrt · 2 offen · 3 Region würde fallen).
- `tutorialSchritt()`, `tutorialWeiter()`, `tutorialBeenden()`, `tutorialNeu()`, `tutorialPruefe()` (tutorial.js, Zustand in `state.tutorial`).

## Speichern (speicher.js) – läuft auch ohne localStorage
`speicherExport()`→Text (`''` ohne laufendes Spiel) · `speicherImport(text)` → `{ok, fehler, text}` (lädt bei `ok` sofort in `state`) · `pruefeSpielstand(obj)` → `{ok, fehler, liste}` · `speicherSlots()` → `[{nr 1–3, belegt, text, verfuegbar}]` · `speichereSlot(nr)` / `ladeSlot(nr)` / `ladeAutosave()` → `{ok, fehler, text}` · `autosave()` (ruft der Kern je Rundenbeginn) · `hatAutosave()`→bool.

## Ausbau (ausbau.js und Module)
- Der Kern ruft: `ausbauRufe('init')` in `neuesSpiel` vor dem ersten Rundenbeginn · `'rundenbeginn'` nach dem Einkommen der Ukraine (nicht in Runde 1) · `'rundenende'` nach dem russischen Zug.
- `ausbauFaktor(art, k)`: `art 'angriff'` → `k.seite` = Angreifer, `k.einheiten` = angreifende Einheiten; `art 'verteidigung'` → `k.seite` = Verteidiger, `k.einheiten` = Verteidiger. Immer dabei: `k.ziel`, `k.von:[ids]`, `k.angreiferSeite`, `k.angreifer:[…]`, `k.verteidiger:[…]`. Einheiten sind die Objekte aus `state.einheiten` (nur lesen).
- `ausbauWert(name, seite, wert)` wird durchgereicht für: `'geld'`, `'rekruten'` (beide Seiten, in `einkommen`) · `'kosten:einheit'`, `'kosten:auffuellen'` (Preis je Stärkepunkt), `'kosten:befestigen'` (Seite `ua`) · `'abfang'` (Prozent je Rakete, Startwert Flugabwehrstufe × 40, Seite `ua`) · `'raketen'` (Anzahl je Runde, Seite `ru`) · `'kiSchwelle'` (Seite `ru`).
- Forschung: `hatTech(id)`, `forschungStatus(id)`→`{zustand, grund, rest}`, `forschungStarte(id)`→`{ok,text}`, `forschungPunkteJeRunde()`, Daten `TECHS`.
- Geheimdienst: `operationZiele(id)`→[ids], `operationStatus(id, zielId)`→`{erlaubt, grund, chance, punkte}`, `operationAusfuehren(id, zielId)`→`{ok, erfolg, text}`, `aufgeklaert(regionId)`, `geheimPunkteJeRunde()`, Daten `OPERATIONEN`.
- Westhilfe: `systemStatus(id)`→`{zustand, grund}`, `systemAnfragen(id)`→`{ok,text}`, `systemeGeliefert()`, Daten `SYSTEME`. Gegner: `ruMoral()`, `ruDrohnenstufe()`, `gegnerStatus()`. Chronik: `chronikText(jahr, monat)`. Kampagne: `kampagneMoeglich()`, `kampagneEntscheidungen()`, `kampagneStarte2022(wahl[])`.

## Prüfstand
`runSelfTests()` → `{bestanden, gesamt, ergebnisse}` · `autoSpielerZug()` → `{befehle, abgelehnt, arten, ablehnungen}` (spielt die Spielerphase, beendet die Runde nicht) · `simuliere(anzahl, schwierigkeit, szenarioId, {modus:'auto'|'zufall'})` → Statistik.

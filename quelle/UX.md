# KRISENSTAB EUROPA – Bedienkonzept (verbindlich für alle Oberflächen-Agenten)

Klickbares Muster: `pruefung/ux-konzept/drahtmodell.html` (Zustände über „Drahtmodell ▾“, Taste `#` blendet je Knopf die Logikfunktion ein). Bei Widerspruch gilt dieses Dokument.

## 1. Grundsätze
1. **Eine Regel trägt alles: erst Region antippen, dann sagen, was dort geschehen soll.** Kein Knopf verlangt Vorwissen.
2. Die Karte füllt den Bildschirm. Fest sichtbar sind nur: Kopfleiste (oben), Befehlszeile (unten). Alles andere erscheint nach Auswahl oder als Dialog.
3. **Höchstens 5 Knöpfe gleichzeitig** im unteren Block (Auswahl-Zeile + Befehlszeile zusammen). Pro Dialog genau **ein** hervorgehobener Hauptknopf (`ks-knopf-haupt`), er liegt rechts bzw. unten und hört auf Enter.
4. Gesperrte Knöpfe bleiben sichtbar (gestrichelt, `aria-disabled="true"`), der Grund steht als Text daneben oder im Knopf an Stelle des Preises (`befehlStatus(...).grund`, `diploStatus`, `forschungStatus`, `operationStatus`, `systemStatus`). Nie verschwinden lassen.
5. Jede Spieleraktion antwortet sofort mit einem Satz in `#ks-meldung` (`state.meldung`, unten mittig über der Karte, 4 s, bleibt bis zur nächsten Aktion lesbar). Keine Bestätigungsfragen außer „Spiel beenden?“.
6. Größen: Grundschrift 18 px, nichts unter 15 px, Zahlen in Kopfleiste/Marken/Vorschau ≥ 22 px, Knöpfe ≥ 52 px hoch, Hauptknöpfe 60–64 px. Schriftgröße `mittel/gross/riesig` = 18/20/23 px auf `html`, alles in `rem`.

## 2. Aufbau des Spielbildschirms (Gerüst `teile/geruest.html`)
| Bereich | Inhalt |
|---|---|
| `#ks-leiste` (≈ 64 px) | 4 Kennzahlen als Knöpfe: **Geld** `50 +39` · **Rekruten** `15 +6` · **Moral** `70 von 100` · **Westen** `30 von 100` (Symbol, Zahl 24 px, Wort 15 px; unter 30 Moral bzw. 25 Westen Warnrahmen). Rechts: „Februar 2022“ fett, darunter „Runde 1 von 24“; ganz rechts Knopf **„Menü“**. Tipp auf Kennzahl → `oeffneDialog('kennzahl',{feld})`: ein Satz Bedeutung + `einkommen('ua').teile`. |
| `#ks-karte` | Karte. Rechts oben drei Knöpfe „+“, „−“, „⌂“ (ganze Karte). Startansicht = `GEO.theater`. |
| Auswahl-Zeile (`#ks-panel` Teil 1) | Nur wenn `state.auswahl.region` gesetzt ist: links Name + eine Infozeile, Mitte Einheitenmarken, rechts höchstens 2 Knöpfe. Inhalt siehe 3. |
| Befehlszeile (`#ks-berater` + `#ks-panel` Teil 2) | Links der Berater-Satz, rechts fest: **„Bauen“**, **„Stab“**, **„Runde beenden“** (Hauptknopf, 64 px, zweite Zeile klein: „12 Einheiten noch frei“ / „alle Einheiten fertig“). |

- **Berater**: genau ein Satz aus `beraterTipp()`, beginnt mit „Berater:“; bei `wichtig` heller Rahmen. Antippen → `waehleRegion(tipp.region)` und Karte dorthin schwenken; die Region ist auf der Karte gestrichelt markiert, solange nichts gewählt ist.
- Umsetzung: `#ks-panel` liefert zwei Kinder (`.ks-auswahl`, `.ks-fest`); per Grid stehen `#ks-berater` und `.ks-fest` in einer Zeile, `.ks-auswahl` darüber.

## 3. Karte und Auswahl
**Karte zeichnen:** ukrainisch kontrolliert = Farbe UA · russisch = Farbe RU · besetzte ukrainische Region = RU-Farbe **schraffiert** · Frontlinie leuchtet. Je Region mit Einheiten **eine Stapelmarke** (mind. 48×36 px, unabhängig vom Zoom): Summe der Stärke als Zahl 22 px, darüber 1–4 Punkte = Anzahl Einheiten, heller Eckpunkt = „hier kann noch jemand handeln“, abgedunkelt = alle fertig. Regionsnamen bei Standardzoom nur für Kyjiw, Frontregionen mit Einheiten, Gewähltes und Ziele; ab doppeltem Zoom alle.

| Zustand | Auswahl-Zeile zeigt | Knöpfe → Funktion |
|---|---|---|
| nichts gewählt | (Zeile fehlt) | Antippen einer Region → `waehleRegion(id)`. Dieselbe Region oder leere Karte antippen / Esc → `auswahlLeeren()` |
| **eigene Region** | „Charkiw“ · „Großstadt · Befestigung 1 · Flugabwehr 0 · Bedrohung: hoch“ (`bedrohung(id)` → keine/gering/mittel/hoch). Marken aller eigenen Einheiten; nicht fertige sind **vorgewählt** (dicker heller Rahmen, „✓ gewählt“) | Marke antippen → `waehleEinheit(id)` (an/aus) · **„Bewegen“** → `setzeModus('bewegen')` · **„Angreifen“** → `setzeModus('angreifen')`. Sperrgrund als Infozeile: „Alle Einheiten hier haben schon gehandelt.“ / „Kein Gegner nebenan.“ |
| **Modus Bewegen** | „Bewegen: 2 Einheiten aus Charkiw“ · „Tippe eine leuchtende Region an. Die Einheiten ziehen sofort.“ | Ziele `bewegungsZiele(auswahl.einheiten)` pulsieren mit „➜“. **1 Tipp** → `befehlBewegen(auswahl.einheiten, ziel)`, danach `auswahlLeeren()`. **„Abbrechen“** (Esc) → `setzeModus(null)` |
| **Modus Angreifen** | „Angreifen: 3 Einheiten aus Donezk“ · „Tippe eine markierte gegnerische Region an. Du siehst erst die Vorschau.“ | Ziele `angriffsZiele(...)` pulsieren mit Fadenkreuz. Tipp → `oeffneDialog('gefecht',{ziel})`. **„Abbrechen“** → `setzeModus(null)` |
| **gegnerische Region** | „Belgorod“ · „Russisch kontrolliert · Offenes Land · Befestigung 0“ · „Angriff möglich von: Charkiw, Sumy“; gegnerische Marken (dunkel, nicht antippbar; Stärken nur genau, wenn `aufgeklaert(id)` oder Nachbar einer eigenen Region, sonst „?“) | bis zu 2 Knöpfe **„Von Charkiw angreifen“** → `waehleRegion(von); setzeModus('angreifen'); oeffneDialog('gefecht',{ziel})` (Nachbarn mit bereiten Einheiten, stärkster zuerst) |

- **Abkürzung:** Ist eine eigene Region mit gewählten Einheiten aktiv, öffnet der Tipp auf eine gegnerische Nachbarregion sofort die Gefechtsvorschau (auch ohne „Angreifen“). Mögliche Ziele sind dafür dezent gestrichelt umrandet.
- Marke einer Einheit (mind. 150×84 px, Handy 92×84): Typ-Symbol, **Stärke 27 px**, Name, Zustand („✓ gewählt“/„nicht gewählt“/„fertig“), Sterne = Erfahrung. Fertige Einheiten gestrichelt und blass.
- Einheit bewegt sich mit weicher Fahrt (300–500 ms) von Mitte zu Mitte; bei `einstellungen.animation === false` sofort.

## 4. Angreifen: Vorschau → Ergebnis (Dialog `'gefecht'`, unten angedockt, Karte bleibt sichtbar)
**Vorschau** (`gefechtPrognose(auswahl.einheiten, ziel)`), Titel „Angriff auf Luhansk“:
1. **„Einschätzung: gut“** (27 px) + ein Satz: sehr gut „Sehr gute Aussichten. Ein Durchbruch ist wahrscheinlich.“ · gut „Gute Aussichten. Du gewinnst wahrscheinlich.“ · offen „Offen. Es kann auch ein Patt werden.“ · riskant „Riskant. Der Angriff bleibt wahrscheinlich stecken.“ · aussichtslos „Aussichtslos. Der Angriff würde abgewehrt.“
2. **Ein Balken** mit vier beschrifteten Zonen „Abgewehrt | Patt | Sieg | Durchbruch“ (Grenzen aus `REGELN.STUFEN`, Skala V 0–3), Zeiger bei V, darunter ein blasser Streifen für die Zufallsspanne. Keine Rohzahlen A/D/V.
3. „**Erwartet: Sieg.** Gegner −3 Stärke, du −2 Stärke. Die Region wird erobert.“
4. Eigene Marken (an/aus → `waehleEinheit`, Vorschau rechnet neu), Zeile „Verteidiger: …“, höchstens 3 Gründe aus `prognose.teile` („Großstadt: Verteidigung +40 %“). Bei Land `ru`/`by`: Hinweis „Achtung: Gebiet außerhalb der Ukraine. Eine Eroberung kostet 2 Unterstützung des Westens.“
5. Knöpfe: **„Abbrechen“** (Esc) → `schliesseDialog(); setzeModus(null)` · **„Angriff“** (Haupt, Enter) → `befehlAngreifen(auswahl.einheiten, ziel)`.

**Ergebnis** (`state.gefecht`): kurze Kartenanimation (Pfeil, Aufleuchten, ≤ 1 s), dann im selben Dialog: Stufe als Wort 36 px („Durchbruch“/„Sieg“/„Patt“/„Abgewehrt“), `gefecht.text`, zwei Kästen „Deine Verluste −2 Stärke“ / „Verluste des Gegners −3 Stärke“, ggf. „Aufgelöst: …“, „Der Gegner weicht nach … aus.“ Ein Knopf **„Weiter“** (Enter/Esc) → `schliesseDialog(); auswahlLeeren()`.

## 5. Bauen (Dialog `'kaufen'`, Taste B) – ein Menü mit Preisen
Knopf „Bauen“ mit gewählter eigener Region → `oeffneDialog('kaufen',{region})`; ohne → nur Meldung „Tippe zuerst eine eigene Region an. Dann baust du dort.“ Titel „Bauen in Charkiw“, darunter „Du hast 50 Geld und 15 Rekruten.“ Vier Abschnitte, große Kacheln (Name, ein Satz, Preis fett; gesperrt: Grund statt Preis). Der Dialog bleibt nach einem Kauf offen; Fuß: **„Fertig“**.
| Abschnitt | Kachel · Text · Preis | Funktion |
|---|---|---|
| Neue Einheit aufstellen | „Infanterie“ 20 Geld · 3 Rekruten · „Panzer“ 40 · 2 („Kommt in 2 Runden.“) · „Artillerie“ 30 · 2 – Text aus `TYPEN[typ].text` | `befehlAufstellen(typ, region)` |
| Region ausbauen | „Befestigen“ „Stufe 1 → 2. Verteidigung +20 % je Stufe.“ 15 Geld · „Flugabwehr“ „Stufe 0 → 1. Fängt 40 % der Raketen je Stufe ab.“ 20 Geld · „Fabrik“ „Industrie +1 nach 2 Runden.“ 30 Geld | `befehlBefestigen` / `befehlFlugabwehr` / `befehlFabrik(region)` |
| Einheiten auffüllen | je Einheit eine Zeile „92. Brigade · Stärke 7 → 10 · 12 Geld · 3 Rekruten“ + Knopf „Auffüllen“ (immer so weit wie bezahlbar, kein Regler) | `befehlAuffuellen(einheitId, punkte)` |
| Mehr Rekruten | „Mobilisierung · +15 Rekruten, Moral −5. Höchstens alle 4 Runden.“ + Knopf „Mobilisieren“ | `befehlMobilisieren()` |
Alle Preise und Sperren aus `befehlStatus(art, daten)`; keine Zahl im Oberflächen-Code.

## 6. Stab (Dialog `'stab'`, Taste S) – Sammelmenü für Partner, Forschung, Geheimdienst
Knopf „Stab“ trägt einen hellen Punkt, solange dort etwas offen ist (Bitte frei, keine Forschung aktiv, Operation bezahlbar). Der Dialog zeigt **3 große Karten**, jede mit einer Statuszeile; Tasten D/F/G öffnen das Ziel direkt. Fehlt ein Ausbau-Modul (`typeof`-Prüfung), fehlt seine Karte.
| Karte | Statuszeile (Beispiel) | öffnet |
|---|---|---|
| **„Partner“** (D) | „1 Bitte frei · Unterstützung 30“ / „Für diese Runde erledigt“ | `oeffneDialog('partner')` |
| **„Forschung“** (F) | „FPV-Drohnen: noch 2 Runden“ / „Nichts in Arbeit“ | `oeffneDialog('forschung')` |
| **„Geheimdienst“** (G) | „6 Punkte · 2 Operationen möglich“ | `oeffneDialog('geheimdienst')` |

- **Partner** (ersetzt Diplomatie): Kopf „Eine Bitte je Runde. Unterstützung des Westens: 30 von 100.“ Abschnitt „Allgemein“: 3 Karten aus `DIPLO_AKTIONEN` (Rede, Finanzhilfe, Sanktionen; Name, `text`, unten „Wählen“ oder Grund „Erst ab Unterstützung 50.“) → `diploAktion(id)`. Abschnitt „Systeme“: Karten aus `SYSTEME`, sortiert anfragbar → unterwegs („kommt in 2 Runden“) → gesperrt („frühestens Juni 2022“ / „ab Unterstützung 45“); Gelieferte als eine Schlusszeile „Geliefert: …“ → `systemAnfragen(id)`. Nach der Wahl schließt der Dialog, das Ergebnis steht in der Meldung. Ohne `westhilfe.js`: alle 4 `DIPLO_AKTIONEN` als Karten.
- **Forschung**: Kopf „+3 Punkte je Runde“ (`forschungPunkteJeRunde()`) und die aktive Forschung mit Fortschrittsbalken. Drei Spalten „Drohnen“, „Abwehr“, „Industrie“; je Technologie eine Karte in Reihenfolge der Voraussetzungen: Name, `text`, Zustand aus `forschungStatus(id)`: „✓ fertig“ · Balken „läuft, noch 2 Runden“ · Knopf „Erforschen (12 Punkte)“ · gesperrt mit Grund → `forschungStarte(id)`.
- **Geheimdienst**: Kopf „6 Punkte, +2 je Runde“ (`geheimPunkteJeRunde()`). Operationen als Karten: Name, `text`, „Kosten 4 Punkte“, Erfolgsaussicht in Worten + Prozent („gut, 70 %“), Nebenwirkung in einem Satz. Karte antippen: Ziel `keins` → Bestätigungszeile in der Karte („Ausführen“/„Abbrechen“); sonst schließt der Dialog, `operationZiele(id)` pulsieren, Befehlszeile zeigt „Fernschlag: Tippe eine markierte Region an.“ + „Abbrechen“ (Zielwahl ist Anzeigezustand `UI.sicht.zielwahl`, kein `state`). Tipp auf Ziel → kleiner Dialog mit `operationStatus(id, ziel)` und **„Ausführen“** → `operationAusfuehren(id, ziel)`; Ergebnis als Meldung und im Lagebericht. Sprache nüchtern, nur Kategorien und Wirkungen (Ausbau I1).

## 7. Ereignis, Rundenende, Lagebericht
- **Ereignis** (`phase === 'ereignis'`, nicht schließbar): Titel, Zeile „Entscheidung · März 2022“, Text (höchstens 3 Sätze), **2 große Options-Kacheln** nebeneinander: Beschriftung fett, darunter die Folgen vorab (`effektText`, z. B. „Geld +25“) → `waehleEreignisOption(i)`. Danach schließt die Karte; das Ergebnis steht in der Meldung. Kein Hauptknopf, Enter wählt nichts.
- **„Runde beenden“** (Enter) → Ansicht merkt sich Kontrolle und Einheitenorte (Anzeige-Kopie), dann `beendeRunde()`. Keine Rückfrage; die zweite Knopfzeile und der Berater warnen vorher.
- **Gegnerzug** (`UI.sicht.gegnerzugLaeuft`): `bericht.schritte` werden nacheinander auf der Karte gespielt, je Schritt ≈ 1,5 s, Karte schwenkt zum Ziel: Rakete (Bahn + „Treffer“/„Abgefangen“), Bewegung (Marke fährt), Gefecht (Pfeil von → Ziel, Stufenwort über der Region, Region färbt sich erst jetzt um), Verstärkung („+“). Auswahl-Zeile fehlt; Befehlszeile zeigt „Russland zieht · Schritt 2 von 5“ + Text des Schritts und nur den Knopf **„Überspringen“** (Enter/Esc). Bei `animation === false` oder ohne Schritte direkt zum Bericht.
- **Lagebericht** (Dialog `'bericht'`, nicht schließbar), Titel „Lagebericht · Februar 2022“: (1) **3–6 Zeilen** aus `bericht.zeilen` mit Symbol nach `art`, Wichtigstes zuerst, Rest ins Protokoll; (2) **Vorher → Nachher** der 4 Kennzahlen als Kästen „Moral 70 → 61 · −9“, darunter „Regionen: 23 → 20 von 25. Einkommen zum nächsten Monat: +38 Geld, +6 Rekruten.“ (`einkommen('ua')`); (3) abgesetzt die Chronik-Zeile `chronikText(jahr, monat)` („In der Realität: …“), falls vorhanden. Knöpfe: „Zug noch einmal zeigen“ (ruhig) · **„Weiter“** bzw. bei `state.ergebnis` **„Zum Ergebnis“** (Enter) → `schliesseBericht()`.

## 8. Start, Menü, Ende
- **Start** (eine Seite, kein Assistent): „KRISENSTAB EUROPA“, ein Satz, Rahmen mit `HINWEIS_START`. **„Weiterspielen · Runde 5, Juni 2022“** (nur bei `hatAutosave()`) → `ladeAutosave()`. „1. Szenario“: Kacheln aus `SZENARIEN` (Name, `kurz`, „24 Runden“). „2. Schwierigkeit“: „Leicht | Normal | Schwer“ (Normal vorgewählt) + `SCHWIERIGKEITEN[id].text`. **„Spiel starten“** (Haupt, Enter) → `neuesSpiel(szenarioId, schwierigkeit, seedEingabe)`. Darunter ruhig: „Laden“, „Anleitung“, „Einstellungen“; eingeklappt „Startwert eingeben (optional)“.
- **Menü** (Dialog `'menue'`, Taste M), 6 Knöpfe im Raster 2×3 + **„Zurück zum Spiel“** (Esc):

| Knopf | Inhalt des Dialogs | Funktionen |
|---|---|---|
| „Speichern“ | `oeffneDialog('speichern',{modus:'speichern'})`: 3 Plätze „Platz 1 · Runde 5 · Juni 2022“ + „Hier speichern“; „Als Text sichern“ (Textfeld zum Kopieren, kein Download) | `speicherSlots()`, `speichereSlot(nr)`, `speicherExport()` |
| „Laden“ | derselbe Dialog mit `modus:'laden'`: „Automatische Sicherung“, 3 Plätze + „Laden“, „Aus Text laden“ | `ladeAutosave()`, `ladeSlot(nr)`, `speicherImport(text)` |
| „Einstellungen“ | „Schriftgröße: Mittel / Groß / Riesig“ (wirkt sofort), „Ton: An / Aus“, „Animationen: An / Aus“ | `setzeEinstellung('schrift'/'ton'/'animation', wert)` |
| „Anleitung“ | `ANLEITUNG` seitenweise („Anleitung · 2 von 6: …“), „Zurück“/„Weiter“, „Tutorial neu starten“ | nur Anzeige |
| „Statistik“ | 4 Zahlen (Regionen, Gefechte gewonnen, Angriffe abgewehrt, Regionen befreit), ein Liniendiagramm aus `state.verlauf`, Protokoll (`state.log`, neueste zuerst) | nur Anzeige |
| „Spiel beenden“ | „Spiel beenden? … Der Stand vom Beginn dieser Runde bleibt automatisch gesichert.“ · „Weiterspielen“ / **„Ja, beenden“** | `zurueckZumStart()` |
- **Ende** (`state.ergebnis`): Zeile „Invasion 2022 · Sieg“, Titel 41 px (`ergebnis.titel`), `grund`, ein Absatz aus `ENDTEXTE[stufe]`; **Note** als großer Buchstabe im Kasten, daneben „312 Punkte“ und die 4 Zeilen aus `ergebnis.teile`; kleine Endkarte + Verlauf. Knöpfe: **„Noch einmal spielen“** (Enter) → `neuesSpiel(...)` · „Statistik“ · „Zum Start“ → `zurueckZumStart()`. Bei `kampagneMoeglich()` ist stattdessen **„Weiter ins Jahr 2022“** der Hauptknopf → Dialog `'kampagne'`: je Seite eine Entscheidung aus `kampagneEntscheidungen()` mit 2 Kacheln, am Ende `kampagneStarte2022(wahl)`.

## 9. Tutorial-Sprechblasen (`TUTORIAL`, `state.tutorial`)
Eine Blase zur Zeit (heller Kasten, Pfeil zum Anker, höchstens 400 px breit): Titel + „3 von 8“, Text, Knopf **„Weiter“** nur bei `warteAuf === 'weiter'`, sonst schaltet die Handlung selbst weiter; immer ruhig **„Tutorial beenden“**. Die Blase sperrt nichts und verdeckt nie ihren Anker; bei offenem Dialog ist sie ausgeblendet (Ausnahme Schritt `bericht`).
Anker: `willkommen`, `region` → frei oben auf der Karte · `bewegen` → Knopf „Bewegen“ · `angriff` → „Angreifen“ · `kaufen` → „Bauen“ · `diplomatie` → „Stab“ (im Stab-Dialog weiter an der Karte „Partner“) · `rundeBeenden` → „Runde beenden“ · `bericht` → über dem Lagebericht.

## 10. Handy (Hochformat 390 px) – gleiche Logik, andere Anordnung
- Kopf zweizeilig: Zeile 1 Datum/Runde + „Menü“; Zeile 2 die 4 Kennzahlen gleich breit (Zahl 24 px, Wort 15 px, ohne Symbol und ohne Zuwachs).
- Unterer Block = **Bottom-Sheet** mit runden Ecken und Griff. Zugeklappt: Berater-Satz + Zeile „Bauen | Stab | Runde beenden“. Mit Auswahl ersetzt die Auswahl-Zeile den Berater: Name/Info, Marken in einer Reihe (wischbar), „Bewegen | Angreifen“ je halbe Breite. Griff antippen oder nach unten wischen klappt auf die Namenszeile zusammen.
- Dialoge sind Sheets von unten (höchstens 88 % Höhe, Inhalt scrollt, Fuß mit Knöpfen bleibt stehen); Gefechtsvorschau höchstens 66 %, die Karte schwenkt das Ziel in den freien Teil. Kacheln und Karten einspaltig; Forschung: Zweige als 3 Umschalter oben.
- Karte: 1 Finger wischen = verschieben, 2 Finger kneifen = zoomen, Tippen (< 8 px Bewegung) = wählen. Startansicht füllt die Kartenhöhe und zeigt die Front; „⌂“ zeigt alles.

## 11. Tastatur und Maus
| Taste | Wirkung |
|---|---|
| Enter | Hauptknopf der obersten Ebene: „Runde beenden“ / „Angriff“ / „Weiter“ / „Überspringen“ / „Spiel starten“. Nicht im Modus Bewegen/Angreifen, nicht im Ereignis. |
| Esc | oberste Ebene schließen: Dialog → Modus → Auswahl; im Gegnerzug „Überspringen“ |
| B · S · M | Bauen · Stab · Menü (nur ohne offenen Dialog, Phase `spieler`) |
| D · F · G | Partner · Forschung · Geheimdienst direkt |
| + · − | Karte zoomen; Mausrad zoomt zum Zeiger, Ziehen verschiebt |
Tasten gelten nicht in Textfeldern; Tastenhinweise stehen klein im Knopf (am Handy ausgeblendet). Alle Knöpfe sind echte `<button>`, Fokus sichtbar, Dialog fängt den Fokus.

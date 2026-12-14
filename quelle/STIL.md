# STIL – so benutzt du `teile/stil-basis.css` („Stabskarte bei Nacht“)
Ansehen: `pruefung/art-direction/stilprobe.html` zeigt jeden Baustein mit fertigem HTML zum Abschreiben.

## Grundregeln
- Farben, Abstände, Radien, Schatten NUR über `var(--ks-…)`. Keine eigenen Hex-Werte, keine eigenen Schriftarten.
- Schriftgrößen nur in `rem` über `--ks-s-klein` (0.85, kleinste erlaubte) · `--ks-s-normal` (1) · `--ks-s-gross` (1.25, wichtige Zahlen mindestens so) · `--ks-s-zahl` (1.5) · `--ks-s-titel` (1.7) · `--ks-s-riesig` (2.6). `html[data-schrift]` skaliert alles mit.
- Abstände `--ks-a1 … --ks-a7` (0.25 / 0.5 / 0.75 / 1 / 1.5 / 2 / 3 rem). Radien `--ks-r1` Marke · `--ks-r2` Knopf · `--ks-r3` Kachel · `--ks-r4` Dialog.
- Eigene Klassen tragen DEIN Präfix. `ks-`-Klassen benutzen, nicht überschreiben. Fehlt etwas: mit Variablen selbst bauen.
- Gold ist knapp: pro Bildschirm EIN `ks-knopf-haupt` (der nächste sinnvolle Schritt). Gold sonst nur für Auswahl, Sterne, Tipp.
- Text: `--ks-text` (normal), `--ks-text-2` (Nebentext), `--ks-text-3` (leise, gesperrt). Titel in Serifenschrift über `ks-titel`.

## Bausteine
| Baustein | Klassen |
|---|---|
| Knopf | `ks-knopf` + `ks-knopf-haupt` / `-ruhig` / `-gefahr` · `-gross` · `-rund` (nur Symbol, mit `aria-label`) · `-block` · `-zweizeilig` mit `<span class="ks-knopf-neben">15 Geld</span>` · gesperrt: `disabled` oder `aria-disabled="true"` (Grund in `ks-knopf-neben` schreiben) |
| Kachel / Panel | `ks-kachel` (liegt flach) · `ks-panel` (schwebt über der Karte) · `ks-kachel-kopf`, `ks-kachel-titel` |
| Auswahl | `button.ks-wahl` mit `ks-wahl-titel`, `ks-wahl-text`, gewählt: `aria-pressed="true"` · Umschalter: `div.ks-segment > button[aria-pressed]` · Eingabe: `ks-eingabe` |
| Kennzahl | `ks-kennzahl` > `ks-kennzahl-symbol` + `ks-kennzahl-zahl` (darin optional `ks-kennzahl-delta ks-plus/ks-minus`) + `ks-kennzahl-wort` + optional `ks-balken` · kritisch: `ks-kennzahl-warnung` · Behälter `ks-leiste` |
| Balken | `<span class="ks-balken" style="--ks-wert:62"></span>` (0–100) · `-hoch` · Farbe `-ua` `-ru` `-gut` `-schlecht` · Kräftevergleich `-duell` (links Ukraine, Rest Russland) |
| Chip | `ks-chip` + `-ua` `-ru` `-gold` `-gut` `-schlecht` `-leer` |
| Dialog | `ks-schicht` (oder `ks-dialog-schicht` vom UI-Kern) > `ks-dialog` (`-breit`) > `ks-dialog-kopf` (h2 + `ks-dialog-zu`) + `ks-dialog-inhalt` + `ks-dialog-fuss`. Am Handy automatisch von unten. |
| Meldung | fest im Layout: `ks-meldung` + `-gut` `-schlecht` `-neutral` `-tipp` · schwebend: `ks-toast` + `-gut` `-schlecht` `-neutral` |
| Text | `ks-titel-riesig` `ks-titel` `ks-untertitel` `ks-text` `ks-klein` `ks-leise` `ks-zahl` `ks-zahl-gross` `ks-plus` `ks-minus` `ks-farbe-ua` `ks-farbe-ru` `ks-gold` `ks-sr` (nur für Vorleser) |
| Anordnung | `ks-reihe` (`-eng`, `-weit`) · `ks-stapel` (`-weit`) · `ks-raster` · `ks-fuellt` · `hr.ks-trenner` |

## Einheiten-Marke
HTML (Panel, Dialoge):
`<span class="ks-marke ks-marke-ua"><span class="ks-marke-symbol">…symbol('inf')…</span><span class="ks-marke-staerke">8</span><span class="ks-marke-sterne" data-erfahrung="2"></span></span>`
- Seite `ks-marke-ua` (blau, goldener Rand) / `ks-marke-ru` (rot, heller Rand). Zustände: `ks-marke-gewaehlt` · `ks-marke-fertig` (grau, wenn `fertig`) · `ks-marke-schwach` (Stärke ≤ 3) · `ks-marke-klein`. Stapelzähler: `<span class="ks-marke-anzahl">×3</span>`.
- Zeile im Panel: `button.ks-marke-zeile[aria-pressed]` > Marke + `ks-marke-name` + `ks-marke-info`.
SVG (auf der Karte), Maße wählst du, Farben kommen aus den Klassen:
`<g class="ks-smarke ks-smarke-ua">` mit `rect.ks-smarke-schatten`, `rect.ks-smarke-koerper`, `rect.ks-smarke-fuss` (dunkler Streifen für Sterne), `rect.ks-smarke-feld` (nur bei schwach sichtbar, hinter der Zahl), `g.ks-smarke-symbol`, `text.ks-smarke-zahl`, `text.ks-smarke-sterne`. Zustände `ks-smarke-ru` `-gewaehlt` `-fertig` `-schwach`. Vorlage: `spMarkeSvg()` in der Stilprobe (46 × 34 Karteneinheiten).

## Karte (SVG)
- Meer: Der Behälter bekommt `ks-karte` oder `ks-kartenflaeche` (Textur über `--ks-meer-textur`); im SVG KEIN Meeres-Rechteck zeichnen.
- Flächen: `ks-k-land` (neutrales Land) · `ks-k-region` + `ks-k-ua` / `ks-k-ru` (+ `ks-k-ru-heimat` für russisches und belarussisches Gebiet).
- Obenauf als eigene Pfade mit `fill:none`: `ks-k-gewaehlt` (weiß) · `ks-k-ziel-bewegen` (grün, laufende Striche) · `ks-k-ziel-angriff` (orange). Dazu Fläche `ks-k-schimmer` (`-angriff`).
- Front: denselben Pfad zweimal, erst `ks-k-front-schein`, dann `ks-k-front`. Pfeile: `ks-k-pfeil` (`-angriff`). Flüsse `ks-k-fluss`, Orte `ks-k-ort`.
- Schrift: `ks-k-name` (Region, mit dunklem Rand) · `ks-k-landname` (Großbuchstaben, gesperrt) · `ks-k-meername` (kursiv). `font-size` im SVG so wählen, dass am Bildschirm mindestens 15 px herauskommen.
- Palette: `--ks-ua` `--ks-ua-hell` `--ks-ru` `--ks-neutral` `--ks-meer` `--ks-grenze` `--ks-front` `--ks-auswahl` `--ks-ziel-bewegen` `--ks-ziel-angriff`; für Marken `--ks-ua-marke` / `--ks-ru-marke`.

## Gerüst
`ks-app`, `ks-bildschirm`, `ks-spiel`, `ks-leiste`, `ks-kartenflaeche`, `ks-kontext`, `ks-berater`, `ks-meldungsplatz` haben ein Grundlayout: Leiste oben, Karte füllt den Rest, Kontext-Panel schwebt rechts unten (Handy: unten über die ganze Breite), Tipp links unten, Meldung oben Mitte. Leere Behälter verschwinden von selbst. `[hidden]` gewinnt immer.

## Tun
- Knöpfe mindestens 52 px hoch lassen (`--ks-knopf-hoehe`), genug Abstand (`--ks-a3`) dazwischen.
- Zahlen: `−` statt `-`, Vorzeichen mit `ks-plus` / `ks-minus` färben UND schreiben (nie nur Farbe).
- Symbole aus `symbol()` erben die Textfarbe; Größe in px angeben (Kennzahl 30, Knopf 24, Chip 18).
- Animation aus: `html[data-animation="aus"]` setzen; `prefers-reduced-motion` ist schon berücksichtigt.
- Fokus sichtbar lassen (weißer Ring kommt von selbst). Antippbares ist `button`.

## Lassen
- Keine Schrift unter 0.85rem, keine `px`-Schriftgrößen, keine Großbuchstaben-Etiketten im Panel.
- Kein zweites Gold, kein Neon, keine neuen Farbtöne für „noch einen Zustand“.
- Kein Text direkt auf `--ks-ua-marke` / `--ks-ru-marke` außer Weiß. Kein `--ks-text-3` für Wichtiges.
- Keine Tabellen mit vielen Spalten; lieber `ks-marke-zeile`, Chips und eine große Zahl.
- Keine Schatten oder Verläufe erfinden: `--ks-schatten-1/2/3` und `--ks-kante` reichen.
- `outline: none` ohne Ersatz, `opacity` zum Ausgrauen von Text und `!important` sind tabu.
